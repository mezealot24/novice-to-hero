// ===== Party mode (docs/design/party-mode-v1.md). Every party-only number lives here, never in the solo game's data. =====
// The party engine reads the shared monster / dungeon / race / class data, but none of these knobs change the solo game.
import type { BaseStat } from '../data/meta'
import type { JobId } from '../data/jobs'

export type PartyJob = Exclude<JobId, 'novice'>
export type Role = 'tank' | 'healer' | 'dps'

/** Role kit of one class line in party mode: a short, party-only version of the class (doc §4.2). */
export interface PartyKit {
  role: Role
  /** basic attack is magic (M.ATK) instead of physical (P.ATK) */
  magic: boolean
  basicMul: number
  /** threat made per point of damage / healing (tank x3) */
  threatMul: number
  /** the class skill: used every `every` own turns (or earlier when its trigger fires) */
  skill: { name: string; icon: string; every: number; mul: number }
  /** share of every hit this hero takes that it shrugs off (tank stance) */
  guardDr?: number
  /** Swordsman: taunt lasts this many monster turns */
  tauntTurns?: number
  /** Cleric: heal / shield sizes (x M.ATK, x (1 + healAmp / shieldAmp)) */
  heal?: { at: number; mul: number; pctMaxHp: number; shieldMul: number; shieldEvery: number }
  /** Thief / Mage: chance a skill hit breaks a monster's cast (charged attack) */
  breakChance?: number
  /** skill hits every monster */
  aoe?: boolean
  /** Thief: chance of one extra basic hit */
  doubleHit?: number
}

export const PARTY_KITS: Record<PartyJob, PartyKit> = {
  swordsman: { role: 'tank', magic: false, basicMul: 1, threatMul: 3, guardDr: 0.2, tauntTurns: 2,
    skill: { name: 'ยั่วยุ', icon: '🛡️', every: 3, mul: 0.8 } },
  cleric: { role: 'healer', magic: true, basicMul: 0.7, threatMul: 1,
    heal: { at: 0.6, mul: 1.6, pctMaxHp: 0.08, shieldMul: 1.2, shieldEvery: 4 },
    skill: { name: 'ฟื้นฟู', icon: '✨', every: 1, mul: 0 } },
  thief: { role: 'dps', magic: false, basicMul: 1, threatMul: 1, doubleHit: 0.3, breakChance: 1,
    skill: { name: 'ตัดจังหวะ', icon: '🗡️', every: 3, mul: 1.6 } },
  archer: { role: 'dps', magic: false, basicMul: 1, threatMul: 1, aoe: true,
    skill: { name: 'ฝนธนู', icon: '🏹', every: 3, mul: 0.75 } },
  mage: { role: 'dps', magic: true, basicMul: 0.8, threatMul: 1, aoe: true, breakChance: 0.5,
    skill: { name: 'ลูกไฟ', icon: '🔥', every: 2, mul: 0.9 } },
}

/** Stat weights used to spend a member's points (M0 has no manual allocation yet). Race style adds on top (races.ts growth). */
export const CLASS_STYLE: Record<PartyJob, Partial<Record<BaseStat, number>>> = {
  swordsman: { vit: 5, str: 4, dex: 1 },
  cleric: { wis: 4, int: 4, vit: 2 },
  thief: { agi: 4, str: 3, dex: 2, luk: 1 },
  archer: { dex: 5, str: 3, agi: 2 },
  mage: { int: 6, dex: 2, wis: 2 },
}

export const PARTY = {
  saveKey: 'novice-to-hero.party.v1',
  size: 3,
  startBaseLv: 6, // job 1 from the start (no Novice): Lv 6 + D1 warm-up EXP is about where D2 needs the team
  /** x race growth weight when spending points "in the race's style" */
  raceStyleWeight: 2,
  /** monsters were tuned for one hero: party HP normaliser + one extra monster per wave (doc §4.6) */
  // 2026-12-10 sim (node, grid expedition bot, 200 seeds, D2 @Lv 8): tank+heal+mage 66% · no healer 6% · 3 dps 0% (tests/party-mode.test.ts)
  monHp: 1.3,
  bossHp: 0.9, // bosses already carry their own HP scale (mon-stats monHpScale): a smaller party normaliser
  monDmg: 2,
  extraPerWave: 1,
  /** boss charged attack hits every hero for this share of a solo slam */
  slamAoe: 0.6,
  /** monster target pick: every hero always has this much base threat (so 0-threat heroes can still be hit) */
  baseThreat: 30,
  /** healing makes this much threat (x the healer's threatMul) */
  healThreat: 0.5,
  /** taunt adds this much flat threat on top of locking targets */
  tauntThreat: 50,
  /** 🛡 ตั้งรับ (defend command): damage taken until the hero's next turn x (1 - this) */
  defendCut: 0.5,
  /** monster summon skills stop at this many monsters on the field */
  maxMons: 6,
  /** turn order: speed x (1 + random 0..this) */
  speedJitter: 0.15,
  /** M0 dungeons, unlocked in order (D3+ needs gear: party M1) */
  dungeons: ['d1', 'd2'] as string[],
}

// ----- map (Q 2026-12-10: grid + fog, src/party/map.ts) -----
export type CellKind = 'start' | 'fight' | 'elite' | 'treasure' | 'rest' | 'shrine' | 'trap' | 'empty' | 'boss'
export const PARTY_MAP = {
  cols: 5,
  rows: 4,
  rooms: 12,
  /** random walk: chance to jump to a random carved room (more branches) instead of going on (longer corridors) */
  branch: 0.35,
  /** what a room (not start / boss) hides */
  /** 🔦 torch (Q 2026-12-10): every step costs 1; at 0 it is dark: monsters hit harder but give more EXP */
  torchStart: 8,
  torchMax: 12,
  darkDmg: 1.3,
  darkXp: 1.5,
  /** what each event does */
  ev: { treasureTorch: 3, treasureXp: 0.5 /* x the dungeon's first wave EXP */, restHeal: 0.4, trapPct: 0.15, shrineDmg: 0.1, eliteLv: 2, eliteExtra: 2 },
  weights: { fight: 5, elite: 1, treasure: 1.5, rest: 1, shrine: 1, trap: 1, empty: 1.5 } as Record<Exclude<CellKind, 'start' | 'boss'>, number>,
}

// ----- scene pacing (src/party/PartyScene.ts) -----
export const PARTY_UI = {
  actMs: 520, // one action of a round on screen
  autoActMs: 300, // ... when Auto is on
  endPauseMs: 700, // after the last hit, before the result / map
  retreatXp: 1, // share of the run's EXP kept when the team walks out
}
