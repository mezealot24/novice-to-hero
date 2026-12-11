// Party mode save: its own localStorage key, never the solo save (src/save.ts KEY). Guarded like save.ts:
// private windows / sandboxed hosts throw on localStorage, and a broken blob must never crash the title screen.
import { RACES, type RaceId } from '../data/meta'
import { PARTY, PARTY_KITS, type PartyJob } from './config'
import { DEFAULT_TEAM, type PartyMember } from './roster'

export interface PartySave {
  v: 1
  members: PartyMember[]
  clears: Record<string, number>
}

const isRace = (x: unknown): x is RaceId => typeof x === 'string' && x in RACES
const isJob = (x: unknown): x is PartyJob => typeof x === 'string' && x in PARTY_KITS
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d)

/** Repair whatever was stored (old / hand-edited / partial) into a valid save. */
export function normalize(raw: unknown): PartySave {
  const def = DEFAULT_TEAM()
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<PartySave>
  const list = Array.isArray(r.members) ? r.members : []
  const members = def.map((d, i) => {
    const m = (list[i] ?? {}) as Partial<PartyMember>
    return {
      id: d.id,
      name: typeof m.name === 'string' && m.name ? m.name.slice(0, 16) : d.name,
      race: isRace(m.race) ? m.race : d.race,
      job: isJob(m.job) ? m.job : d.job,
      baseLevel: Math.max(1, Math.floor(num(m.baseLevel, d.baseLevel))),
      baseXp: Math.max(0, num(m.baseXp, 0)),
    }
  })
  const clears: Record<string, number> = {}
  if (r.clears && typeof r.clears === 'object') for (const [k, v] of Object.entries(r.clears)) clears[k] = Math.max(0, Math.floor(num(v, 0)))
  return { v: 1, members: members.slice(0, PARTY.size), clears }
}

export function loadParty(): PartySave {
  try {
    const raw = localStorage.getItem(PARTY.saveKey)
    return normalize(raw ? JSON.parse(raw) : undefined)
  } catch {
    return normalize(undefined)
  }
}

export function saveParty(s: PartySave): void {
  try { localStorage.setItem(PARTY.saveKey, JSON.stringify(s)) } catch { /* storage off: party progress lives for this session only */ }
}
