// ===== One expedition: walk the fogged grid with a torch, open rooms, fight. Pure (the scene only draws it). =====
import { DUNGEONS, MONSTERS, type DungeonDef } from '../data/game-data'
import { roomLevel } from '../data/mon-stats'
import { PARTY_MAP } from './config'
import { alive, makeHero, newBattle, runToEnd, type Battle, type Hero, type Rng } from './engine'
import { distances, makeMap, moves, moveTo, type Cell, type PartyMap } from './map'
import { gainXp, type PartyMember } from './roster'

export interface Expedition {
  dg: DungeonDef
  map: PartyMap
  heroes: Hero[]
  rng: Rng
  torch: number
  xp: number
  over?: 'clear' | 'wipe' | 'timeout'
}

/** What stepping into a room did. `battle` = a fight to play now (call afterFight with it). */
export interface RoomOutcome {
  cell: Cell
  text: string
  battle?: Battle
}

export const dark = (e: Expedition) => e.torch <= 0

export function startExpedition(members: PartyMember[], dungeonId: string, rng: Rng): Expedition {
  const dg = DUNGEONS.find((d) => d.id === dungeonId) ?? DUNGEONS[0]
  return { dg, map: makeMap(dg, rng), heroes: members.map((m, i) => makeHero(m, i + 1)), rng, torch: PARTY_MAP.torchStart, xp: 0 }
}

function fight(e: Expedition, c: Cell): Battle {
  const rd = e.dg.rooms[c.room ?? 0]
  const elite = c.kind === 'elite'
  const lv = roomLevel(e.dg.level ?? [1, 1], e.dg.rooms, c.room ?? 0) + (elite ? PARTY_MAP.ev.eliteLv : 0)
  return newBattle(e.heroes, rd.spawn, lv, { turnLimit: rd.turnLimit, boss: rd.boss, rng: e.rng, extra: elite ? PARTY_MAP.ev.eliteExtra : undefined, monDmg: dark(e) ? PARTY_MAP.darkDmg : 1 })
}

/** Step to a neighbouring room: burns 1 torch, then the room's event happens (once). undefined = not a legal step. */
export function step(e: Expedition, to: number): RoomOutcome | undefined {
  if (e.over) return undefined
  const c = moveTo(e.map, to)
  if (!c) return undefined
  e.torch = Math.max(0, e.torch - 1)
  if (c.done) return { cell: c, text: 'ห้องนี้ผ่านมาแล้ว' }
  const E = PARTY_MAP.ev
  switch (c.kind) {
    case 'fight': case 'elite': case 'boss':
      return { cell: c, text: c.kind === 'boss' ? `👑 ${e.dg.boss}!` : c.kind === 'elite' ? '💀 ห้องอันตราย!' : '⚔️ เจอมอน!', battle: fight(e, c) }
    case 'treasure': {
      c.done = true
      e.torch = Math.min(PARTY_MAP.torchMax, e.torch + E.treasureTorch)
      const xp = Math.round(waveXp(e) * E.treasureXp)
      e.xp += xp
      return { cell: c, text: `🎁 หีบสมบัติ: 🔦 +${E.treasureTorch} · EXP +${xp}` }
    }
    case 'rest':
      c.done = true
      for (const h of e.heroes) { if (h.dead) { h.dead = false; h.hp = 0 } h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * E.restHeal)) }
      return { cell: c, text: `🔥 กองไฟ: ทุกคนฟื้น HP ${Math.round(E.restHeal * 100)}%` }
    case 'shrine':
      c.done = true
      for (const h of e.heroes) h.dmgMul += E.shrineDmg
      return { cell: c, text: `⛩️ ศาลเจ้า: ดาเมจทีม +${Math.round(E.shrineDmg * 100)}% ทั้งรอบนี้` }
    case 'trap':
      c.done = true
      for (const h of alive(e.heroes)) h.hp = Math.max(1, h.hp - Math.round(h.maxHp * E.trapPct))
      return { cell: c, text: `🪤 กับดัก! ทุกคนเสีย HP ${Math.round(E.trapPct * 100)}%` }
    default:
      c.done = true
      return { cell: c, text: 'ห้องว่าง' }
  }
}

/** EXP of the dungeon's first wave (treasure EXP is a share of it). */
const waveXp = (e: Expedition) => (e.dg.rooms[0]?.spawn ?? []).reduce((a, [k, n]) => a + n * MONSTERS[k].xp, 0)

/** After a room's fight. A lost fight ends the run; a won boss fight clears the dungeon. */
export function afterFight(e: Expedition, out: RoomOutcome): void {
  const b = out.battle
  if (!b) return
  e.xp += Math.round(b.xp * (dark(e) ? PARTY_MAP.darkXp : 1))
  if (b.result !== 'win') { e.over = b.result === 'timeout' ? 'timeout' : 'wipe'; return }
  out.cell.done = true
  if (out.cell.kind === 'boss') e.over = 'clear'
  for (const h of e.heroes) h.shield = 0
}

/** Pay the run's EXP to every member (full share each, doc §4.5). Returns Base Lv gained per member. */
export const payExpedition = (e: Expedition, members: PartyMember[]): number[] => members.map((m) => gainXp(m, e.xp))

/** Next step toward room `target` (shortest path over rooms). */
export function stepToward(e: Expedition, target: number): number {
  const d = distances(e.map, target)
  return moves(e.map).sort((a, b) => d[a] - d[b])[0]
}

/** Headless bot (sim / tests): explore the nearest unopened room while the torch lasts (keeping enough to reach the boss),
 *  then walk to the boss. */
export function simExpedition(members: PartyMember[], dungeonId: string, rng: Rng): Expedition {
  const e = startExpedition(members, dungeonId, rng)
  const boss = e.map.cells.findIndex((c) => c?.kind === 'boss')
  for (let guard = 0; guard < 200 && !e.over; guard++) {
    const d = distances(e.map, e.map.at), toBoss = distances(e.map, boss)
    const open = e.map.cells.map((c, i) => (c && !c.done && c.kind !== 'boss' ? i : -1)).filter((i) => i >= 0)
      .filter((i) => d[i] + toBoss[i] <= e.torch).sort((a, b) => d[a] - d[b])
    const out = step(e, stepToward(e, open[0] ?? boss))
    if (out?.battle) { runToEnd(out.battle); afterFight(e, out) }
  }
  if (!e.over) e.over = 'timeout'
  return e
}
