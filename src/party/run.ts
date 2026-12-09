// A party dungeon run: rooms in order, HP carried between rooms, EXP paid to every member at the end.
// M0 walks the dungeon's rooms in a line; the map / event layer (design §Q map style) plugs in here later.
import { DUNGEONS, type DungeonDef } from '../data/game-data'
import { roomLevel } from '../data/mon-stats'
import { PARTY } from './config'
import { alive, makeHero, newBattle, runToEnd, type Battle, type Hero, type Rng } from './engine'
import { gainXp, type PartyMember } from './roster'

export interface PartyRun {
  dg: DungeonDef
  room: number
  heroes: Hero[]
  rng: Rng
  xp: number
  over?: 'clear' | 'wipe' | 'timeout'
}

export function startRun(members: PartyMember[], dungeonId: string, rng: Rng): PartyRun {
  const dg = DUNGEONS.find((d) => d.id === dungeonId) ?? DUNGEONS[0]
  return { dg, room: 0, heroes: members.map((m, i) => makeHero(m, i + 1)), rng, xp: 0 }
}

/** The fight of the current room (mini duels are not in party M0: they fall back to the room's spawn). */
export function roomBattle(r: PartyRun): Battle {
  const rd = r.dg.rooms[r.room]
  const lv = roomLevel(r.dg.level ?? [1, 1], r.dg.rooms, r.room)
  return newBattle(r.heroes, rd.spawn, lv, { turnLimit: rd.turnLimit, boss: rd.boss, rng: r.rng })
}

/** After a room's fight: bank EXP, rest (heal / get back up), move on, or end the run. */
export function afterRoom(r: PartyRun, b: Battle): void {
  r.xp += b.xp
  if (b.result !== 'win') { r.over = b.result === 'timeout' ? 'timeout' : 'wipe'; return }
  r.room++
  if (r.room >= r.dg.rooms.length) { r.over = 'clear'; return }
  for (const h of r.heroes) {
    if (h.dead) { h.dead = false; h.hp = Math.round(h.maxHp * PARTY.reviveHp) } else h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * PARTY.restHeal))
    h.shield = 0
  }
}

/** Pay the run's EXP to every member (full share each, doc §4.5). Returns Base Lv gained per member. */
export function payRun(r: PartyRun, members: PartyMember[]): number[] {
  return members.map((m) => gainXp(m, r.xp))
}

/** Headless: play a whole run (sim / tests). */
export function simRun(members: PartyMember[], dungeonId: string, rng: Rng): PartyRun {
  const r = startRun(members, dungeonId, rng)
  while (!r.over) afterRoom(r, runToEnd(roomBattle(r)))
  return r
}

export const partyAlive = (r: PartyRun) => alive(r.heroes).length
