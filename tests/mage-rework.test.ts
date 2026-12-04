import test from 'node:test'
import assert from 'node:assert/strict'
import { PLAYER, type Stats } from '../src/data/game-data'
import { JOBS } from '../src/data/jobs'
import { STAT_RULES } from '../src/data/meta/stat-spec'
import {
  autoInfo,
  MAGE_BARRIER,
  MAGE_S1,
  mageBarrierParams,
  mageBarrierSoak,
  mageS1BoltCount,
  mageS1DebuffAmp,
  mageS1SnakeBonusDmg,
  resolveMageFusion,
  S2CAP,
  S2N,
  skill2Info,
  type MagePrimer,
  type MageUltElement,
} from '../src/data/skill-math'
import { SKILL2, skill2ById, skill2Of } from '../src/data/skill2'
import { HERO_SKILL_BOOK, isHeroSkillId } from '../src/data/hero-skill-book'
import { BRANCHES, class1Cap, nodesOf, setClass1Tier, TREE } from '../src/data/tree'
import { MAGE_REWORK_VER, migrateMageRework, newSave, type SaveData } from '../src/save'

const st = (over: Partial<Stats> = {}): Stats => ({ ...PLAYER, ...over })
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`)

// ===== 1. Medusa Mana Barrier =====
test('Medusa Mana Barrier: flat 98% absorb at every Rank, Dmg/Mana scales 2.0 -> 6.0 (Rank 0..5) + WIS + Keystone', () => {
  for (let r = 0; r <= MAGE_BARRIER.maxRank; r++) near(mageBarrierParams(r, STAT_RULES.start).absorbPct, 0.98)
  near(mageBarrierParams(1, STAT_RULES.start).dmgPerMana, 2.8)
  near(mageBarrierParams(3, STAT_RULES.start).dmgPerMana, 4.4)

  const r0 = mageBarrierParams(0, STAT_RULES.start)
  near(r0.dmgPerMana, 2.0)
  near(r0.floorPct, 0.15)

  const r5 = mageBarrierParams(5, STAT_RULES.start)
  near(r5.dmgPerMana, 6.0)
  near(r5.floorPct, 0.15)

  // WIS: +0.02 per point above start, cap +4.0 at +200 WIS (Rank 5: 8.0 at +100, 10.0 at +200 and beyond)
  near(mageBarrierParams(5, STAT_RULES.start + 100).dmgPerMana, 8.0)
  near(mageBarrierParams(5, STAT_RULES.start + 200).dmgPerMana, 10.0)
  near(mageBarrierParams(5, STAT_RULES.start + 999).dmgPerMana, 10.0)

  // Keystone Medusa's Aegis: absorb stays 98%, +1.0 eff, 0% floor
  const ks = mageBarrierParams(5, STAT_RULES.start + 100, true)
  near(ks.absorbPct, 0.98)
  near(ks.dmgPerMana, 9.0)
  near(ks.floorPct, 0)
})

test('mageBarrierSoak absorbs up to absorbPct while respecting Mana pool & 15% safety floor', () => {
  // Plenty of Mana: 100 dmg, 50% absorb, 2.5 Dmg/Mana -> absorbs 50, spends ceil(50/2.5)=20 MP, 50 HP dmg left
  const s1 = mageBarrierSoak(100, 100, 100, 0.5, 2.5, 0.15)
  assert.deepEqual(s1, { absorbed: 50, manaSpent: 20, remDmg: 50, broke: false })

  // Limited Mana above 15% floor: maxRes 100 -> floor 15, res 25 -> avail 10 MP * 2.0 = 20 max absorb
  const s2 = mageBarrierSoak(100, 25, 100, 0.5, 2.0, 0.15)
  assert.deepEqual(s2, { absorbed: 20, manaSpent: 10, remDmg: 80, broke: true })

  // Already at/below 15% floor: 0 absorbed, 0 spent, full damage passes through
  const s3 = mageBarrierSoak(100, 15, 100, 0.5, 2.0, 0.15)
  assert.deepEqual(s3, { absorbed: 0, manaSpent: 0, remDmg: 100, broke: true })

  // Zero damage or zero Mana edge guards
  assert.deepEqual(mageBarrierSoak(0, 100, 100, 0.5, 2.0, 0.15), { absorbed: 0, manaSpent: 0, remDmg: 0, broke: false })
  assert.deepEqual(mageBarrierSoak(100, 0, 100, 0.5, 2.0, 0.15), { absorbed: 0, manaSpent: 0, remDmg: 100, broke: false })

  // Live numbers: 98% absorb, Rank 0 (2 Dmg/Mana): 100 dmg -> 98 soaked for 49 MP, 2 dmg to HP
  const sLive = mageBarrierSoak(100, 500, 500, mageBarrierParams(0, STAT_RULES.start).absorbPct, 2.0, 0.15)
  assert.deepEqual(sLive, { absorbed: 98, manaSpent: 49, remDmg: 2, broke: false })
})

test('mage_core4 preserves shipped ID and feeds mgBarrierRank 0..5', () => {
  const n = TREE.find((x) => x.id === 'mage_core4')!
  assert.ok(n)
  assert.equal(n.branch, 'mage_core')
  assert.equal(n.tier, 0)
  assert.equal(n.mod(0).mgBarrierRank ?? 0, 0)
  assert.equal(n.mod(5).mgBarrierRank, MAGE_BARRIER.maxRank)
})

// ===== 2. Skill 1 (✨ ศรมนต์) + Branches A & B =====
test('JOBS.mage.auto is ศรมนต์ (6 Mana) and attaches Branches A & B under mage_s1p', () => {
  assert.equal(JOBS.mage.auto.name, 'ศรมนต์')
  assert.equal(JOBS.mage.auto.icon, '✨')
  assert.equal(JOBS.mage.auto.cost, MAGE_S1.cost)

  const s1Branches = BRANCHES.filter((b) => b.job === 'mage' && b.line === 's1').map((b) => b.id)
  assert.ok(s1Branches.includes('mage_a') && s1Branches.includes('mage_b'))

  const aNodes = nodesOf('mage_a')
  const bNodes = nodesOf('mage_b')
  assert.deepEqual(aNodes.map((x) => x.id), ['mage_a1', 'mage_a2', 'mage_a3', 'mage_a4'])
  assert.deepEqual(bNodes.map((x) => x.id), ['mage_b1', 'mage_b2', 'mage_b3', 'mage_b4'])
  assert.equal(aNodes[0].parent, 'mage_s1p')
  assert.equal(bNodes[0].parent, 'mage_s1p')
  assert.equal(aNodes[3].tier, 4)
  assert.equal(bNodes[3].tier, 4)
  assert.equal(aNodes[3].max, 1)
  assert.equal(bNodes[3].max, 1)
})

test('Branch B1 (mage_b1) grants +1 bolt at Lv 5 and keeps clean percentage text when stretched & scaled', () => {
  const b1 = TREE.find((x) => x.id === 'mage_b1')!
  try {
    setClass1Tier(1)
    assert.equal(b1.max, 5)
    assert.equal(b1.mod(4).mgS1Bolts, 0)
    assert.equal(b1.mod(5).mgS1Bolts, 1)
    near(b1.mod(5).mgS1Fork!, 0.45)
    assert.ok(b1.desc(1).includes('21%'))
    assert.ok(b1.desc(5).includes('45%'))

    setClass1Tier(3)
    assert.equal(b1.max, class1Cap(3))
    assert.equal(b1.mod(15).mgS1Bolts, 1)
    assert.ok(b1.mod(15).mgS1Fork! > b1.mod(5).mgS1Fork!)
  } finally {
    setClass1Tier(1)
  }
})

test('Skill 1 helpers: bolt count, debuff amp, snake Max Mana bonus, and autoInfo', () => {
  assert.equal(mageS1BoltCount(st()), 3)
  assert.equal(mageS1BoltCount(st({ mgS1Bolts: 1 })), 4)
  assert.equal(mageS1BoltCount(st({ mgS1Starfall: 1 })), 6)
  assert.equal(mageS1BoltCount(st({ mgS1Starfall: 1 }), true), 8)

  near(mageS1DebuffAmp(st({ mgS1VsDebuff: 0.12 }), 2), 0.24)
  near(mageS1DebuffAmp(st({ mgS1VsDebuff: 0.12 }), 10), 0.48) // capped at 4 kinds

  assert.equal(mageS1SnakeBonusDmg(200, 0), 16) // 8% of 200
  assert.equal(mageS1SnakeBonusDmg(200, 4), 32) // x2 at 4 debuffs

  const rows = autoInfo('mage', st({ mgS1Mana: 2, mgS1Fork: 0.45, mgS1Starfall: 1 }))
  assert.ok(rows.some((r) => r.label.includes('ศรมนต์ 6 ดอก')))
  assert.ok(rows.some((r) => r.label.includes('สูบมานา')))
  assert.ok(rows.some((r) => r.label.includes('ศรแตกแขนง')))
  assert.ok(rows.some((r) => r.label.includes('ฝนดาราจักร')))
})

// ===== 3. Skill 2 Primers + 3×3 Fusion Matrix =====
test('Mage Skill 2 is replaced cleanly by 3 mini-element Primers in SKILL2 and HERO_SKILL_BOOK', () => {
  const ids = skill2Of('mage').map((x) => x.id)
  assert.deepEqual(ids, ['mg_cinder', 'mg_orb', 'mg_frostbomb'])
  for (const oldId of ['mg_mshield', 'mg_nova', 'mg_arcane']) {
    assert.equal(skill2ById(oldId), undefined)
    assert.equal(isHeroSkillId(oldId), false)
  }
  for (const id of ids) {
    assert.ok(isHeroSkillId(id))
    assert.ok(HERO_SKILL_BOOK[id].steps.length > 0)
    const rows = skill2Info(SKILL2.find((s) => s.id === id)!, st({ s2Lv: 3, s2Star: 1 }))
    assert.ok(rows.length >= 3)
  }
  assert.ok(S2N.orbCrit(10) <= S2CAP.orbCrit)
  assert.ok(S2N.frostExp(10) <= S2CAP.frostExp)
})

test('resolveMageFusion covers all 9 Primer × Ult combinations plus modifiers', () => {
  const primers: MagePrimer[] = ['ember', 'conductive', 'frost']
  const ults: MageUltElement[] = ['fire', 'lightning', 'ice']
  for (const p of primers) {
    for (const u of ults) {
      const f = resolveMageFusion(p, u)
      assert.ok(f, `${p} x ${u} resolves`)
    }
  }
  // Mono Overcharges
  const inf = resolveMageFusion('ember', 'fire')!
  assert.equal(inf.id, 'inferno_overcharge')
  assert.equal(inf.isMono, true)
  assert.equal(inf.burnStackMul, 2)
  near(inf.ultHitMul, 1.35)

  const tmp = resolveMageFusion('conductive', 'lightning')!
  assert.equal(tmp.id, 'tempest_overcharge')
  assert.equal(tmp.isMono, true)
  assert.equal(tmp.extraLightHits, 2)
  assert.equal(tmp.fillLightCharge, true)
  assert.equal(tmp.critMana, 3)

  const abs = resolveMageFusion('frost', 'ice')!
  assert.equal(abs.id, 'absolute_zero')
  assert.equal(abs.isMono, true)
  near(abs.shatterMul, 1.5)
  near(abs.barrierAdd, 0.5)

  // Cross Fusions
  const ov1 = resolveMageFusion('ember', 'lightning')!
  assert.equal(ov1.id, 'overload')
  assert.equal(ov1.isMono, false)
  near(ov1.aoeMul, 0.9)
  near(ov1.mdefPierce, 0.4)
  assert.equal(ov1.gaugePush, 20)
  assert.equal(ov1.cutCast, true)

  const ov2 = resolveMageFusion('conductive', 'fire')!
  assert.equal(ov2.id, 'overload')
  near(ov2.stunChance, 0.35)

  const m1 = resolveMageFusion('ember', 'ice')!
  assert.equal(m1.id, 'melt')
  near(m1.ultHitMul, 1.35)
  near(m1.weakenPct, 0.15)
  assert.equal(m1.weakenTurns, 2)

  const m2 = resolveMageFusion('frost', 'fire')!
  assert.equal(m2.id, 'melt')
  near(m2.ultHitMul, 1.4)
  near(m2.mdefPierce, 0.15)
  assert.equal(m2.refreshBurnTurns, 3)

  const sc1 = resolveMageFusion('conductive', 'ice')!
  const sc2 = resolveMageFusion('frost', 'lightning')!
  for (const sc of [sc1, sc2]) {
    assert.equal(sc.id, 'superconduct')
    near(sc.mdefShred, 0.25)
    assert.equal(sc.mdefShredTurns, 2)
    near(sc.aoeMul, 0.6)
    assert.equal(sc.manaGain, 10)
  }

  // Null / Arcane / Prismatic Wheel options
  assert.equal(resolveMageFusion(null, 'fire'), null)
  assert.equal(resolveMageFusion('ember', 'arcane'), null)
  assert.equal(resolveMageFusion('ember', 'fire', { noMono: true }), null)
  const boosted = resolveMageFusion('ember', 'lightning', { fusionAmp: 0.25 })!
  near(boosted.aoeMul, 0.9 * 1.25)
})

// ===== 4. Save Migration =====
test('migrateMageRework refunds Class 1/2/3 + legacy Skill 2 + crossSpent idempotently', () => {
  const s: SaveData = {
    ...newSave('มด', 'human'),
    mageRework: undefined,
    job: 'mage',
    job2: 'wizard',
    job3: 'highwizard',
    skillPoints: 1,
    job2Points: 2,
    job3Points: 3,
    jobTree: { mage_s1p: 5, mg_mshield: 1, mg_mshield_p: 3, mg_mshield_x: 1 },
    job2Tree: { wz_m1: 4 },
    job3Tree: { hw_a1: 2 },
    crossSpent: { j2In1: 2, j3In1: 1, j3In2: 1 },
    jobTalents: { '1': { id: 'mg_t0a', rank: 2 } },
    job2Talents: { '1': { id: 'wz_t1a', rank: 1 } },
    passiveNodes: ['origin'],
    jewelSock: { sock1: 'j1' },
  }

  migrateMageRework(s)
  assert.equal(s.mageRework, MAGE_REWORK_VER)
  assert.deepEqual(s.jobTree, {})
  assert.deepEqual(s.job2Tree, {})
  assert.deepEqual(s.job3Tree, {})
  assert.deepEqual(s.jobTalents, {})
  assert.deepEqual(s.job2Talents, {})
  assert.deepEqual(s.passiveNodes, [])
  assert.deepEqual(s.jewelSock, {})
  // Class 1 total = 10 -> 2 to j2, 1 to j3, 7 native to skillPoints (1 + 7 = 8)
  // Class 2 total = 4 -> 1 to j3, 3 native to job2Points (2 + 2 + 3 = 7)
  // Class 3 total = 2 -> 2 native to job3Points (3 + 1 + 1 + 2 = 7)
  assert.equal(s.skillPoints, 8)
  assert.equal(s.job2Points, 7)
  assert.equal(s.job3Points, 7)
  assert.deepEqual(s.mageReworkRefund, { skill: 7, job2: 3, job3: 2 })

  // Idempotent on second call
  migrateMageRework(s)
  assert.equal(s.skillPoints, 8)
  assert.equal(s.job2Points, 7)
  assert.equal(s.job3Points, 7)
})

test('migrateMageRework ignores non-Mage saves and handles corrupt data safely', () => {
  const thiefSave: SaveData = {
    ...newSave('โจร', 'human'),
    mageRework: undefined,
    job: 'thief',
    jobTree: { thief_s1p: 5 },
    skillPoints: 2,
  }
  migrateMageRework(thiefSave)
  assert.equal(thiefSave.mageRework, MAGE_REWORK_VER)
  assert.deepEqual(thiefSave.jobTree, { thief_s1p: 5 })
  assert.equal(thiefSave.skillPoints, 2)

  const corruptMage = {
    ...newSave('บั๊ก', 'human'),
    mageRework: undefined,
    job: 'mage',
    jobTree: { mage_s1p: 'bad', mg_nova: Number.NaN, mg_arcane: 2 },
    job3Tree: ['not', 'an', 'object'],
  } as unknown as SaveData
  migrateMageRework(corruptMage)
  assert.equal(corruptMage.mageRework, MAGE_REWORK_VER)
  assert.equal(corruptMage.skillPoints, 2)
  assert.deepEqual(corruptMage.jobTree, {})
  assert.deepEqual(corruptMage.job3Tree, {})
})

test('migrateMageRework v2 upgrades mageRework=1 saves and refunds deprecated mage_core1/3/5 + mage_core4 points', () => {
  const s: SaveData = {
    ...newSave('จอมเวท', 'human'),
    mageRework: 1,
    job: 'mage',
    skillPoints: 3,
    jobTree: { mage_core1: 5, mage_core3: 3, mage_core5: 2, mage_core4: 5 },
  }
  migrateMageRework(s)
  assert.equal(s.mageRework, MAGE_REWORK_VER)
  assert.deepEqual(s.jobTree, {})
  assert.equal(s.skillPoints, 18)
  assert.deepEqual(s.mageReworkRefund, { skill: 15, job2: 0, job3: 0 })

  // Idempotent
  migrateMageRework(s)
  assert.equal(s.skillPoints, 18)
})
