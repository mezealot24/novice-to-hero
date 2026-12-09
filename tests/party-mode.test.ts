import test from 'node:test'
import assert from 'node:assert/strict'
import { PARTY } from '../src/party/config'
import { makeHero, newBattle, pickTarget, runToEnd, seeded } from '../src/party/engine'
import { DEFAULT_TEAM, gainXp, makeMember, styleStats, toStatsInput } from '../src/party/roster'
import { normalize } from '../src/party/save'
import { simRun } from '../src/party/run'
import { STAT_RULES } from '../src/data/meta'

const winRate = (team: () => ReturnType<typeof DEFAULT_TEAM>, dg = 'd2', n = 100) => {
  let w = 0
  for (let s = 1; s <= n; s++) if (simRun(team(), dg, seeded(s)).over === 'clear') w++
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

test('D1 is a warm-up for a fresh team', () => {
  assert.ok(winRate(DEFAULT_TEAM, 'd1', 30) >= 0.95)
})

test('roles matter on D2 (start Lv): tank + healer + dps clears, no healer / 3 dps mostly fail', () => {
  const full = winRate(DEFAULT_TEAM)
  const noHeal = winRate(() => [makeMember('a', 'dwarf', 'swordsman'), makeMember('b', 'orc', 'thief'), makeMember('c', 'elf', 'mage')])
  const dps = winRate(() => [makeMember('a', 'elf', 'mage'), makeMember('b', 'orc', 'thief'), makeMember('c', 'elf', 'archer')])
  console.log(`D2 clear rate @Lv${PARTY.startBaseLv}: tank/heal/mage ${full}, no healer ${noHeal}, 3 dps ${dps}`)
  assert.ok(full >= 0.7, `balanced team ${full}`)
  assert.ok(noHeal <= 0.3 && dps <= 0.1, `no healer ${noHeal}, 3 dps ${dps}`)
})
