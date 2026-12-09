// Party members: build, stat spending and level-ups. Pure (no Phaser), so the sim and tests use it as is.
import { heroStats, RACES, STAT_RULES, type BaseStat, type RaceId, type SkillId, type StatsInput } from '../data/meta'
import type { Stats } from '../data/stats'
import { CLASS_STYLE, PARTY, type PartyJob } from './config'

export interface PartyMember {
  id: string
  name: string
  race: RaceId
  job: PartyJob
  baseLevel: number
  baseXp: number
}

const STATS: BaseStat[] = ['str', 'vit', 'wis', 'dex', 'int', 'luk', 'agi']
const NO_SKILLS: Record<SkillId, number> = { smash: 0, firstaid: 0, tough: 0, focus: 0, power: 0, iron: 0, swift: 0 }

/** Spend the member's whole stat pool (3 per Base Lv) by class weights + the race's growth ("race style"), largest remainder. */
export function styleStats(race: RaceId, job: PartyJob, baseLevel: number): Record<BaseStat, number> {
  const w: Record<BaseStat, number> = { str: 0, vit: 0, wis: 0, dex: 0, int: 0, luk: 0, agi: 0 }
  for (const k of STATS) w[k] = (CLASS_STYLE[job][k] ?? 0) + Math.max(0, RACES[race].growth[k] ?? 0) * PARTY.raceStyleWeight
  const total = STATS.reduce((a, k) => a + w[k], 0) || 1
  const pool = STAT_RULES.pointsPerLevel * Math.max(1, Math.floor(baseLevel))
  const out = {} as Record<BaseStat, number>
  const rem: [BaseStat, number][] = []
  let used = 0
  for (const k of STATS) {
    const exact = (pool * w[k]) / total
    out[k] = STAT_RULES.start + Math.floor(exact)
    used += Math.floor(exact)
    rem.push([k, exact - Math.floor(exact)])
  }
  rem.sort((a, b) => b[1] - a[1])
  for (let i = 0; used < pool; i++, used++) out[rem[i % rem.length][0]]++
  return out
}

/** Same shape heroStats() reads for the solo hero: a party member is a Job 1 hero with no Novice past (doc §4.3). */
export function toStatsInput(m: PartyMember): StatsInput {
  return { race: m.race, job: m.job, jobLevel: 1, baseLevel: m.baseLevel, stats: styleStats(m.race, m.job, m.baseLevel), equipped: {}, skills: { ...NO_SKILLS } }
}

export const memberStats = (m: PartyMember): Stats => heroStats(toStatsInput(m))

export function makeMember(id: string, race: RaceId, job: PartyJob, name = id): PartyMember {
  return { id, name, race, job, baseLevel: PARTY.startBaseLv, baseXp: 0 }
}

/** Add EXP; returns how many Base Lv were gained. Race EXP bonus (human +10%) applies. */
export function gainXp(m: PartyMember, xp: number): number {
  let n = 0
  m.baseXp += Math.round(xp * (RACES[m.race].expMul ?? 1))
  while (m.baseLevel < STAT_RULES.maxBaseLevel && m.baseXp >= STAT_RULES.baseXpNeed(m.baseLevel)) {
    m.baseXp -= STAT_RULES.baseXpNeed(m.baseLevel)
    m.baseLevel++
    n++
  }
  return n
}

export const DEFAULT_TEAM = (): PartyMember[] => [
  makeMember('p1', 'dwarf', 'swordsman', 'แท็งก์'),
  makeMember('p2', 'human', 'cleric', 'ฮีลเลอร์'),
  makeMember('p3', 'elf', 'mage', 'จอมเวท'),
]
