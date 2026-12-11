// ===== Party dungeon map (Q 2026-12-10: grid of room blocks + fog, Darkest Dungeon-like). Pure, seeded. =====
// A dungeon is a small grid; only some cells are rooms (connected). The team starts on one edge, the boss waits on the
// farthest room. Each room hides one event, seen only once the team stands next to it (fog). Fights reuse the
// dungeon's own wave rooms (DungeonDef.rooms), so every dungeon's monsters / levels come from the solo data.
import type { DungeonDef } from '../data/game-data'
import { PARTY_MAP, type CellKind } from './config'
import type { Rng } from './engine'

export interface Cell {
  x: number
  y: number
  kind: CellKind
  /** fight / elite / boss: index into DungeonDef.rooms */
  room?: number
  revealed: boolean
  visited: boolean
  /** event already used up (fight won, chest opened ...) */
  done: boolean
}

export interface PartyMap {
  cols: number
  rows: number
  cells: (Cell | null)[] // row-major, null = solid rock
  at: number // index of the cell the team stands on
}

export const idx = (m: Pick<PartyMap, 'cols'>, x: number, y: number) => y * m.cols + x
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

export function neighbours(m: PartyMap, i: number): number[] {
  const x = i % m.cols, y = Math.floor(i / m.cols)
  const out: number[] = []
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy
    if (nx >= 0 && ny >= 0 && nx < m.cols && ny < m.rows && m.cells[idx(m, nx, ny)]) out.push(idx(m, nx, ny))
  }
  return out
}

/** Steps from `from` to every room (BFS over open cells); -1 = unreachable. */
export function distances(m: PartyMap, from: number): number[] {
  const d = m.cells.map(() => -1)
  d[from] = 0
  const q = [from]
  while (q.length) {
    const c = q.shift()!
    for (const n of neighbours(m, c)) if (d[n] < 0) { d[n] = d[c] + 1; q.push(n) }
  }
  return d
}

function pickWeighted<K extends string>(w: Record<K, number>, rng: Rng): K {
  const ks = Object.keys(w) as K[]
  let r = rng() * ks.reduce((a, k) => a + w[k], 0)
  for (const k of ks) { r -= w[k]; if (r <= 0) return k }
  return ks[ks.length - 1]
}

/** Carve a connected set of rooms by random walk, start on the left edge, boss on the farthest room. */
export function makeMap(dg: DungeonDef, rng: Rng, o: { cols?: number; rows?: number; rooms?: number } = {}): PartyMap {
  const cols = o.cols ?? PARTY_MAP.cols, rows = o.rows ?? PARTY_MAP.rows
  const want = Math.min(cols * rows, o.rooms ?? PARTY_MAP.rooms)
  const m: PartyMap = { cols, rows, cells: Array.from({ length: cols * rows }, () => null), at: 0 }
  const open = (i: number): Cell => ({ x: i % cols, y: Math.floor(i / cols), kind: 'empty', revealed: false, visited: false, done: false })
  const start = idx(m, 0, Math.floor(rng() * rows))
  m.cells[start] = open(start)
  let n = 1, cur = start
  while (n < want) {
    // walk from a random open room most of the time (branches), else keep going (corridors)
    if (rng() < PARTY_MAP.branch) { const os = m.cells.map((c, i) => (c ? i : -1)).filter((i) => i >= 0); cur = os[Math.floor(rng() * os.length)] }
    const x = cur % cols, y = Math.floor(cur / cols)
    const [dx, dy] = DIRS[Math.floor(rng() * DIRS.length)]
    const nx = x + dx, ny = y + dy
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue
    cur = idx(m, nx, ny)
    if (!m.cells[cur]) { m.cells[cur] = open(cur); n++ }
  }
  // boss on the farthest room; the rest roll their events
  const d = distances(m, start)
  const boss = d.indexOf(Math.max(...d))
  const waves = dg.rooms.map((r, i) => (r.boss || r.mini ? -1 : i)).filter((i) => i >= 0)
  const bossRoom = dg.rooms.findIndex((r) => r.boss)
  m.cells.forEach((c, i) => {
    if (!c) return
    if (i === start) { c.kind = 'start'; c.done = true; return }
    if (i === boss) { c.kind = 'boss'; c.room = bossRoom; return }
    c.kind = pickWeighted(PARTY_MAP.weights, rng)
    if (c.kind === 'fight' || c.kind === 'elite') c.room = waves[Math.min(waves.length - 1, Math.floor((d[i] / Math.max(1, d[boss])) * waves.length))] // deeper = later waves
  })
  m.at = start
  enter(m, start)
  return m
}

/** Stand on a room: it is visited, it and its neighbours lose their fog. */
function enter(m: PartyMap, i: number) {
  const c = m.cells[i]!
  c.visited = c.revealed = true
  for (const n of neighbours(m, i)) m.cells[n]!.revealed = true
}

/** Rooms the team can step to now: next to where it stands. */
export const moves = (m: PartyMap): number[] => neighbours(m, m.at)

/** Step to a neighbouring room. Returns the room, or undefined if it is not a legal step. */
export function moveTo(m: PartyMap, i: number): Cell | undefined {
  if (!moves(m).includes(i)) return undefined
  m.at = i
  enter(m, i)
  return m.cells[i]!
}
