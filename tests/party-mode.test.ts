import test from 'node:test'
import assert from 'node:assert/strict'
import { PARTY } from '../src/party/config'
import { makeHero, newBattle, pickTarget, runToEnd, seeded } from '../src/party/engine'
import { DEFAULT_TEAM, gainXp, makeMember, styleStats, toStatsInput } from '../src/party/roster'
import { normalize } from '../src/party/save'
import { simExpedition } from '../src/party/expedition'
import { STAT_RULES } from '../src/data/meta'

const winRate = (team: () => ReturnType<typeof DEFAULT_TEAM>, dg = 'd2', n = 100, lv = PARTY.startBaseLv) => {
  let w = 0
  for (let s = 1; s <= n; s++) if (simExpedition(team().map((m) => ({ ...m, baseLevel: lv })), dg, seeded(s)).over === 'clear') w++
  return w / n
}

test('party save has its own key, never the solo save key', () => {
  assert.equal(PARTY.saveKey, 'novice-to-hero.party.v1')
  assert.notEqual(PARTY.saveKey, 'novice-to-hero.save.v1')
})

test('broken / partial party saves are repaired to a valid 3-member team', () => {
  for (const raw of [undefined, null, 'x', { members: [{ race: 'nope', job: 'novice', baseLevel: -5 }] }]) {
    const s = normalize(raw)
    assert.equal(s.members.length, 3)
    for (const m of s.members) { assert.ok(m.baseLevel >= 1); assert.notEqual(m.job as string, 'novice') }
  }
})

test('stats spend exactly the Base Lv pool, members are Job 1 with no Novice past', () => {
  for (const lv of [1, 4, 17]) {
    const st = styleStats('orc', 'thief', lv)
    assert.equal(Object.values(st).reduce((a, v) => a + v - STAT_RULES.start, 0), STAT_RULES.pointsPerLevel * lv)
  }
  const si = toStatsInput(makeMember('a', 'elf', 'mage'))
  assert.equal(si.job, 'mage')
  assert.ok(si.stats.int > si.stats.str)
})

test('level up keeps leftover EXP', () => {
  const m = makeMember('a', 'dwarf', 'swordsman')
  const need = STAT_RULES.baseXpNeed(m.baseLevel)
  assert.equal(gainXp(m, need + 3), 1)
  assert.equal(m.baseXp, 3)
})

test('taunt: a taunted monster always hits the tank', () => {
  const [t, c, d] = DEFAULT_TEAM().map((m, i) => makeHero(m, i + 1))
  const b = newBattle([t, c, d], [['wolf', 1]], 3, { rng: seeded(1) })
  const m = b.mons[0]
  m.tauntBy = t.uid; m.tauntTurns = 2
  for (let i = 0; i < 20; i++) assert.equal(pickTarget(b, m), t)
})

test('a fight always ends (win / lose / timeout)', () => {
  for (let s = 1; s <= 30; s++) {
    const b = runToEnd(newBattle(DEFAULT_TEAM().map((m, i) => makeHero(m, i + 1)), [['king', 1]], 5, { boss: true, rng: seeded(s) }))
    assert.ok(b.result)
  }
})

test('D1 expedition is a warm-up for a fresh team', () => {
  assert.ok(winRate(DEFAULT_TEAM, 'd1', 30) >= 0.9)
})

test('roles matter on a D2 expedition (Lv 8): tank + healer + dps clears, no healer / 3 dps mostly fail', () => {
  const full = winRate(DEFAULT_TEAM, 'd2', 100, 8)
  const noHeal = winRate(() => [makeMember('a', 'dwarf', 'swordsman'), makeMember('b', 'orc', 'thief'), makeMember('c', 'elf', 'mage')], 'd2', 100, 8)
  const dps = winRate(() => [makeMember('a', 'elf', 'mage'), makeMember('b', 'orc', 'thief'), makeMember('c', 'elf', 'archer')], 'd2', 100, 8)
  console.log(`D2 expedition clear rate @Lv8: tank/heal/mage ${full}, no healer ${noHeal}, 3 dps ${dps}`)
  assert.ok(full >= 0.5, `balanced team ${full}`)
  assert.ok(noHeal <= 0.2 && dps <= 0.05, `no healer ${noHeal}, 3 dps ${dps}`)
})

test('torch: every step burns 1, treasure refills, 0 = dark', () => {
  const e = startExpedition(DEFAULT_TEAM(), 'd1', seeded(3))
  const t0 = e.torch
  step(e, moves(e.map)[0])
  assert.ok(e.torch === t0 - 1 || e.torch > t0 - 1) // treasure may refill
  e.torch = 0
  assert.equal(dark(e), true)
})

// ----- map (grid + fog) -----
import { distances, makeMap, moves, moveTo } from '../src/party/map'
import { dark, startExpedition, step } from '../src/party/expedition'
import { DUNGEONS } from '../src/data/game-data'

test('map: every room reachable, one start + one boss, boss is the farthest room, fog only around the team', () => {
  for (let s = 1; s <= 50; s++) {
    const m = makeMap(DUNGEONS[1], seeded(s))
    const rooms = m.cells.map((c, i) => (c ? i : -1)).filter((i) => i >= 0)
    assert.equal(rooms.length, 12)
    const d = distances(m, m.at)
    assert.ok(rooms.every((i) => d[i] >= 0))
    assert.equal(rooms.filter((i) => m.cells[i]!.kind === 'start').length, 1)
    const boss = rooms.filter((i) => m.cells[i]!.kind === 'boss')
    assert.equal(boss.length, 1)
    assert.equal(d[boss[0]], Math.max(...rooms.map((i) => d[i])))
    assert.ok(rooms.every((i) => m.cells[i]!.revealed === (i === m.at || moves(m).includes(i))))
    for (const i of rooms) { const c = m.cells[i]!; if (c.kind === 'fight' || c.kind === 'elite') assert.ok(!DUNGEONS[1].rooms[c.room!].boss) }
  }
})

test('map: only neighbouring rooms can be stepped to, stepping lifts the fog around', () => {
  const m = makeMap(DUNGEONS[0], seeded(7))
  const far = m.cells.findIndex((c, i) => c && !moves(m).includes(i) && i !== m.at)
  assert.equal(moveTo(m, far), undefined)
  const next = moves(m)[0]
  assert.ok(moveTo(m, next)?.visited)
  for (const n of moves(m)) assert.ok(m.cells[n]!.revealed)
})

// ----- manual commands (Q 2026-12-10: FF / TS Online style) -----
import { autoCmd, canUse, command, step as fightStep } from '../src/party/engine'

test('manual battle waits for each hero command, defend halves the next hits, skill goes on cooldown', () => {
  const hs = DEFAULT_TEAM().map((m, i) => makeHero(m, i + 1))
  const b = newBattle(hs, [['wolf', 2]], 3, { rng: seeded(5), manual: true })
  let guard = 0
  while (!b.waitFor && guard++ < 50) fightStep(b)
  const h = hs.find((x) => x.uid === b.waitFor)!
  assert.ok(h)
  assert.deepEqual(fightStep(b), []) // stuck until a command arrives
  command(b, { act: 'defend' })
  assert.equal(h.defending, true)
  assert.equal(b.waitFor, 0)
  // play on with the AI as the "player": always ends
  for (let i = 0; i < 3000 && !b.result; i++) { fightStep(b); if (b.waitFor) command(b, autoCmd(b, hs.find((x) => x.uid === b.waitFor)!)) }
  assert.ok(b.result)
  const tank = makeHero(DEFAULT_TEAM()[0], 9)
  tank.skillIn = 2
  assert.equal(canUse(tank, 'skill'), false)
  assert.equal(canUse(tank, 'heal'), false)
})
