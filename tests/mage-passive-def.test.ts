import test from 'node:test'
import assert from 'node:assert/strict'
import { addStaticPurge, glacialBarrierMax, glacialDue, glacialNovaMul, icdReady, MAGE_DEF, mageDefPower, moltenThornsMul, moltenWardGain, staticCounterMul, staticDodgeCharges, staticPurgeSpeedMul, staticShockChance } from '../src/data/skill-math'
import { STAT_RULES } from '../src/data/meta/stat-spec'
import { tree } from '../src/data/trees/mage'
import { lockReason, TREE } from '../src/data/tree'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`)

test('rank 0 is a no-op for every mage passive', () => {
  assert.equal(staticCounterMul(0), 0)
  assert.equal(staticShockChance(0), 0)
  assert.equal(staticShockChance(0, 0.25, 0.8), 0)
  assert.equal(moltenThornsMul(0), 0)
  assert.equal(moltenWardGain(0, 100, 1000, 0), 0)
  assert.equal(glacialBarrierMax(0, 1000, 100), 0)
  assert.equal(glacialNovaMul(0), 0)
  assert.equal(glacialDue(0, 3), false)
})

test('doc formulas at rank 1 and 5', () => {
  near(staticCounterMul(1), 0.65); near(staticCounterMul(5), 1.45)
  near(staticShockChance(1), 0.38); near(staticShockChance(5), 0.70)
  near(moltenThornsMul(1), 0.55); near(moltenThornsMul(5), 1.15)
  near(glacialNovaMul(1), 0.6); near(glacialNovaMul(5), 1.2)
  assert.equal(glacialBarrierMax(1, 1000, 100), 120) // 1000x8% + 100x40%
  assert.equal(glacialBarrierMax(5, 1000, 100), 600)
})

test('rank is clamped to 0..5', () => {
  near(staticCounterMul(99), staticCounterMul(5))
  assert.equal(glacialBarrierMax(-3, 1000, 100), 0)
})

test('Flame Ward: 8% M.ATK per rank, whole shield capped at 35% max HP', () => {
  assert.equal(moltenWardGain(2, 100, 1000, 0), 16)
  assert.equal(moltenWardGain(5, 100, 1000, 330), 20) // room left = 350 - 330
  assert.equal(moltenWardGain(5, 100, 1000, 350), 0)
  assert.equal(moltenWardGain(5, 100, 1000, 900), 0) // never negative
})

test('barrier re-raises every N hero turns, never on turn 0', () => {
  const n = MAGE_DEF.glacial.every
  assert.equal(glacialDue(3, 0), false)
  assert.equal(glacialDue(3, n), true)
  assert.equal(glacialDue(3, n + 1), false)
  assert.equal(glacialDue(3, n * 2), true)
})

test('internal cooldown in hero turns', () => {
  assert.equal(icdReady(5, -Infinity, 3), true)
  assert.equal(icdReady(5, 4, 3), false)
  assert.equal(icdReady(7, 4, 3), true)
})

test('⚡ dodges by count: sure dodges per wave, 0 at rank 0, never decreasing, clamped', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(staticDodgeCharges), [0, 1, 1, 2, 2, 3])
  assert.equal(staticDodgeCharges(99), 3); assert.equal(staticDodgeCharges(-2), 0)
  assert.ok(tree.nodes.find((x) => x.id === 'mage_bar_l')!.desc(5).includes('หลบแน่นอน 3 ครั้ง'))
})

test('mageDefPower: zero stats = identity (old behaviour)', () => {
  const p = mageDefPower(0, 0, 0)
  assert.deepEqual(p, { dmg: 1, shield: 1, shockAdd: 0 })
  assert.equal(staticCounterMul(3, p.dmg), staticCounterMul(3))
  assert.equal(glacialBarrierMax(3, 1000, 100, p.shield), glacialBarrierMax(3, 1000, 100))
})

test('mageDefPower: monotonic and bounded', () => {
  const S = MAGE_DEF.scale
  let prev = mageDefPower(0, 0, 0)
  for (const v of [10, 50, 150, 500, 5000]) {
    const p = mageDefPower(v, v, 0)
    assert.ok(p.dmg > prev.dmg && p.shield > prev.shield && p.shockAdd > prev.shockAdd)
    prev = p
  }
  const huge = mageDefPower(1e6, 1e6, 1e6)
  assert.ok(huge.dmg <= 1 + S.intMax + S.lvMax + 1e-9)
  assert.ok(huge.shield <= 1 + S.wisMax + S.lvMax + 1e-9)
  assert.ok(huge.shockAdd <= S.shockWisMax + 1e-9)
  near(mageDefPower(150, 0, 0).dmg, 1 + S.intMax / 2) // stat == K -> half of max
})

test('mageDefPower: INT only moves dmg, WIS only moves shield/shock', () => {
  const i = mageDefPower(200, 0, 0), w = mageDefPower(0, 200, 0)
  assert.ok(i.dmg > 1); assert.equal(i.shield, 1); assert.equal(i.shockAdd, 0)
  assert.equal(w.dmg, 1); assert.ok(w.shield > 1); assert.ok(w.shockAdd > 0)
})

test('mageDefPower: Base Lv gives a flat bonus to dmg + shield, full at max level', () => {
  const S = MAGE_DEF.scale
  const p = mageDefPower(0, 0, STAT_RULES.maxBaseLevel)
  near(p.dmg, 1 + S.lvMax); near(p.shield, 1 + S.lvMax); assert.equal(p.shockAdd, 0)
  near(mageDefPower(0, 0, 999).dmg, 1 + S.lvMax) // clamped
})

test('mageDefPower: negatives clamp to 0', () => {
  assert.deepEqual(mageDefPower(-50, -50, -5), { dmg: 1, shield: 1, shockAdd: 0 })
})

test('scaling: shock chance never above the cap, rank 0 stays 0 with any stats', () => {
  const p = mageDefPower(1e6, 1e6, 99)
  assert.ok(staticShockChance(5, 10) <= MAGE_DEF.scale.shockCap)
  near(staticShockChance(5, 10), MAGE_DEF.scale.shockCap)
  assert.ok(staticShockChance(5, p.shockAdd) <= MAGE_DEF.scale.shockCap)
  assert.equal(staticCounterMul(0, p.dmg), 0)
  assert.equal(staticShockChance(0, p.shockAdd), 0)
  assert.equal(moltenThornsMul(0, p.dmg), 0)
  assert.equal(glacialNovaMul(0, p.dmg), 0)
  assert.equal(glacialBarrierMax(0, 1000, 100, p.shield), 0)
  assert.equal(moltenWardGain(0, 100, 1000, 0, p.shield), 0)
})

test('scaling: scaled values grow, Flame Ward still respects the shield cap', () => {
  const p = mageDefPower(300, 300, 50)
  assert.ok(staticCounterMul(3, p.dmg) > staticCounterMul(3))
  assert.ok(moltenThornsMul(3, p.dmg) > moltenThornsMul(3))
  assert.ok(glacialNovaMul(3, p.dmg) > glacialNovaMul(3))
  assert.ok(glacialBarrierMax(3, 1000, 100, p.shield) > glacialBarrierMax(3, 1000, 100))
  assert.ok(moltenWardGain(3, 100, 1000, 0, p.shield) > moltenWardGain(3, 100, 1000, 0))
  assert.equal(moltenWardGain(5, 100000, 1000, 340, p.shield), 10) // room left = 350 - 340
})

test('elemental barrier passives sit as mutually-exclusive children under mage_core4 and are stripped from Ult T1', () => {
  assert.ok(!TREE.some((x) => x.branch === 'mage_def'), 'no separate mage_def branch')
  const rows = [
    ['mage_bar_l', 'mgStatic', null, 0],
    ['mage_bar_f', 'mgMolten', 'guard', 0.03],
    ['mage_bar_i', 'mgGlacial', 'mdef', 0.05],
  ] as const
  for (const [id, key, stat, per] of rows) {
    const nd = TREE.find((x) => x.id === id)!
    assert.ok(nd && nd.branch === 'mage_core' && nd.tier === 1 && nd.max === 5, `${id} is a stretched T1 barrier child (5 levels)`)
    assert.equal(nd.parent, 'mage_core4')
    assert.equal(nd.exclusiveGroup, 'mage_barrier')
    assert.ok(tree.nodes.some((x) => x.id === id))
    for (let lv = 1; lv <= 5; lv++) {
      const m = nd.mod(lv)
      assert.equal(m[key], lv, `${id} Lv ${lv} -> rank ${lv}`)
      if (stat) near(m[stat]!, per * lv)
      else assert.equal(m.luckyDodge ?? 0, 0, `${id}: ⚡ dodges by count, not by lucky %`)
    }
    assert.equal(nd.mod(0)[key] ?? 0, 0)
    assert.ok(nd.desc(5).includes('🛡️'), `${id} text mentions the armor`)
  }
  assert.equal(TREE.find((x) => x.id === 'mage_bar_i')!.mod(5).def, MAGE_DEF.glacial.defPer * 5)

  // Ult T1 nodes no longer carry defensive barriers
  const l1 = TREE.find((x) => x.id === 'mage_l1')!.mod(5)
  assert.equal(l1.mgStatic ?? 0, 0)
  assert.ok((l1.lightHits ?? 0) > 0)
  const f1 = TREE.find((x) => x.id === 'mage_f1')!.mod(5)
  assert.equal(f1.mgMolten ?? 0, 0)
  assert.equal(f1.guard ?? 0, 0)
  assert.ok((f1.burnCap ?? 0) > 0)
  const i1 = TREE.find((x) => x.id === 'mage_i1')!.mod(5)
  assert.equal(i1.mgGlacial ?? 0, 0)
  assert.equal(i1.mdef ?? 0, 0)
  assert.equal(i1.def ?? 0, 0)
  assert.ok((i1.chillSlow ?? 0) > 0)
})

test('mage_bar_* children require mage_core4 parent and enforce choosing only 1 element', () => {
  const barL = TREE.find((x) => x.id === 'mage_bar_l')!
  const barF = TREE.find((x) => x.id === 'mage_bar_f')!
  const barI = TREE.find((x) => x.id === 'mage_bar_i')!

  // Locked without parent mage_core4
  assert.match(lockReason({}, 'mage', barL), /ปราการมานา/)
  assert.match(lockReason({}, 'mage', barF), /ปราการมานา/)
  assert.match(lockReason({}, 'mage', barI), /ปราการมานา/)

  // All 3 unlock once mage_core4 >= 1
  assert.equal(lockReason({ mage_core4: 1 }, 'mage', barL), '')
  assert.equal(lockReason({ mage_core4: 1 }, 'mage', barF), '')
  assert.equal(lockReason({ mage_core4: 1 }, 'mage', barI), '')

  // Picking one allows levelling itself, while locking the other two
  assert.equal(lockReason({ mage_core4: 1, mage_bar_l: 1 }, 'mage', barL), '')
  assert.match(lockReason({ mage_core4: 1, mage_bar_l: 1 }, 'mage', barF), /เลือก "อาภรณ์อัสนี" ไปแล้ว/)
  assert.match(lockReason({ mage_core4: 1, mage_bar_l: 1 }, 'mage', barI), /เลือก "อาภรณ์อัสนี" ไปแล้ว/)

  assert.equal(lockReason({ mage_core4: 1, mage_bar_f: 2 }, 'mage', barF), '')
  assert.match(lockReason({ mage_core4: 1, mage_bar_f: 2 }, 'mage', barL), /เลือก "เกราะเพลิงผลาญ" ไปแล้ว/)
  assert.match(lockReason({ mage_core4: 1, mage_bar_f: 2 }, 'mage', barI), /เลือก "เกราะเพลิงผลาญ" ไปแล้ว/)

  assert.equal(lockReason({ mage_core4: 1, mage_bar_i: 3 }, 'mage', barI), '')
  assert.match(lockReason({ mage_core4: 1, mage_bar_i: 3 }, 'mage', barL), /เลือก "เกราะน้ำแข็งนิรันดร์" ไปแล้ว/)
  assert.match(lockReason({ mage_core4: 1, mage_bar_i: 3 }, 'mage', barF), /เลือก "เกราะน้ำแข็งนิรันดร์" ไปแล้ว/)
})

test('⚡ Static Mirage Purge: each level increases damage and chance, Counter Rate scales chance up to cap', () => {
  for (let lv = 1; lv < 5; lv++) {
    assert.ok(staticCounterMul(lv + 1) > staticCounterMul(lv), `damage grows Lv ${lv} -> ${lv + 1}`)
    assert.ok(staticShockChance(lv + 1) > staticShockChance(lv), `purge chance grows Lv ${lv} -> ${lv + 1}`)
  }
  const base = staticShockChance(2)
  const withCtr = staticShockChance(2, 0, 0.4)
  near(withCtr, base + 0.4 * MAGE_DEF.scale.shockCounterMul)
  assert.ok(withCtr > base)
  assert.equal(staticShockChance(2, 0, -0.5), base) // negative counter rate clamps to 0
  near(staticShockChance(5, 0.25, 1.5), MAGE_DEF.scale.shockCap) // capped at shockCap
  assert.equal(staticShockChance(0, 0.25, 1.5), 0) // rank 0 stays 0
})

test('⚡ Static Mirage Purge: 99% slow speed multiplier, 2-turn duration, and tooltip copy', () => {
  near(MAGE_DEF.static.purgeSlow, 0.99)
  assert.equal(MAGE_DEF.static.purgeTurns, 2)
  assert.equal(staticPurgeSpeedMul(undefined), 1)
  assert.equal(staticPurgeSpeedMul(0), 1)
  near(staticPurgeSpeedMul(2), 0.01)
  near(staticPurgeSpeedMul(1), 0.01)
  assert.equal(addStaticPurge(undefined), 2)
  assert.equal(addStaticPurge(1, 2), 2)
  assert.equal(addStaticPurge(3, 2), 3) // never shortens an active purge

  const barL = TREE.find((x) => x.id === 'mage_bar_l')!
  const d1 = barL.desc(1)
  const d5 = barL.desc(5)
  assert.ok(d1.includes('Purge') && d1.includes('99%') && d1.includes('2 เทิร์น') && d1.includes('Counter Rate'))
  assert.ok(d5.includes('145%') && d5.includes('70%'))
})

