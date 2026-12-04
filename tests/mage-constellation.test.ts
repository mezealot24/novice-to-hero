// PoE-style Class-Line Passive Constellation & Awakening Rework tests for Mage-Line
// (Mage / Wizard / Sage / High Wizard / Professor — docs/design/mage-rework-v1.md §6).
import test from 'node:test'
import assert from 'node:assert/strict'
import { PLAYER } from '../src/data/game-data'
import { JOBS } from '../src/data/jobs'
import { JOB3_K, heroPower } from '../src/data/power'
import { heroStats, type StatsInput } from '../src/data/meta'
import { STAT_RULES } from '../src/data/meta/stat-spec'
import { activeJewels, makeJewel, socketJewel } from '../src/data/jewels'
import {
  allocatePassive,
  canAllocatePassive,
  canRefundPassive,
  hasPassiveTree,
  normalizePassiveNodes,
  passiveCtxFor,
  passiveEarnedFor,
  passiveMods,
  passiveNodeById,
  passiveSpent,
  passiveTreeOf,
  refundPassive,
  trimPassiveNodesToBudget,
  type PassiveCtx,
} from '../src/data/passive-tree'
import { passiveEntriesForJob, PASSIVE_JOBS, PASSIVE_TUNING } from '../src/data/passive-registry'
import { MAGE_AWAKEN_NODES } from '../src/data/passives/mage-awaken'
import {
  archmageOverload,
  KIT3,
  mageBarrierParams,
  mageBarrierSoak,
  mageEquilMul,
  resolveMageFusion,
  soulBurst,
  ultCooldown,
} from '../src/data/skill-math'
import { BRANCHES, TREE, TREE3 } from '../src/data/tree'
import { addCard, newSave } from '../src/save'

const near = (a: number, b: number, msg = '') => assert.ok(Math.abs(a - b) < 1e-9, `${msg} ${a} != ${b}`)

const mgInput = (over: Partial<StatsInput> = {}): StatsInput => ({
  race: 'human',
  job: 'mage',
  jobLevel: 40,
  stats: { str: 10, vit: 20, wis: 40, dex: 15, int: 60, luk: 15, agi: 15 },
  equipped: {},
  skills: { smash: 1, firstaid: 0, tough: 0, focus: 0, power: 0, iron: 0 },
  passiveNodes: [],
  ...over,
})

function pathTo(target: string): string[] {
  const tree = passiveTreeOf('mage')!
  const prev = new Map<string, string>()
  const seen = new Set([tree.originId])
  const q = [tree.originId]
  while (q.length) {
    const cur = q.shift()!
    if (cur === target) break
    for (const nb of passiveNodeById('mage', cur)!.edges) {
      if (seen.has(nb)) continue
      seen.add(nb)
      prev.set(nb, cur)
      q.push(nb)
    }
  }
  const out: string[] = []
  for (let c: string | undefined = target; c && c !== tree.originId; c = prev.get(c)) out.unshift(c)
  return out
}

const CONTEXTS: (PassiveCtx | undefined)[] = [
  undefined,
  {},
  { job2: 'wizard' },
  { job2: 'sage' },
  { job2: 'wizard', job3: 'highwizard' },
  { job2: 'sage', job3: 'professor' },
]

test('Mage constellation graph invariants: 85 nodes, bounds, >=62px spacing, symmetry, full connectivity', () => {
  assert.equal(hasPassiveTree('mage'), true)
  const tree = passiveTreeOf('mage')!
  assert.equal(tree.job, 'mage')
  assert.equal(tree.originId, 'mg_origin')
  assert.deepEqual(tree.quadrants, ['elemental', 'arcane', 'manabastion', 'battle'])
  assert.equal(tree.filters.length, 5)

  const nodes = tree.nodes
  assert.equal(nodes.length, 85)
  const counts = { origin: 0, minor: 0, notable: 0, keystone: 0, socket: 0 }
  const ids = new Set<string>()
  const names = new Set<string>()
  for (const n of nodes) {
    assert.ok(!ids.has(n.id), `duplicate id: ${n.id}`)
    assert.ok(!names.has(n.name), `duplicate name: ${n.name}`)
    ids.add(n.id)
    names.add(n.name)
    assert.equal(n.job, 'mage', n.id)
    assert.ok(/^(mg|aw)_/.test(n.id), `${n.id} prefix`)
    counts[n.kind]++
    assert.ok(n.x >= -520 && n.x <= 520, `${n.id}.x=${n.x}`)
    const yCap = n.awaken ? 700 : 390
    assert.ok(n.y >= -yCap && n.y <= yCap, `${n.id}.y=${n.y}`)
    assert.ok(n.tags.length > 0, `${n.id} has tags`)
    if (n.kind === 'keystone') {
      assert.ok(n.upside && n.upside.trim().length > 0, `${n.id} keystone upside`)
      assert.ok(n.downside && n.downside.trim().length > 0, `${n.id} keystone downside`)
      const m = n.mod({})
      assert.ok(
        Object.values(m).some((v) => typeof v === 'number' && v < 0) ||
          'mgEquil' in m ||
          'mgNoMono' in m ||
          'resRegenCut' in m ||
          'swUltCdAdd' in m,
        `${n.id} keystone has real downside`,
      )
    }
  }
  assert.deepEqual(counts, { origin: 1, minor: 38 + 6, notable: 22 + 4, keystone: 6 + 2, socket: 4 + 2 })

  for (const f of tree.filters) {
    assert.ok(f.label.length <= 6, `filter label too wide: ${f.label}`)
    assert.ok(nodes.filter((n) => n.tags.includes(f.tag)).length >= 3, `filter ${f.tag}`)
  }

  let minDist = Infinity
  let closest = ''
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y)
      if (d < minDist) { minDist = d; closest = `${nodes[i].id} <-> ${nodes[j].id}` }
    }
  }
  assert.ok(minDist >= 62, `min node spacing ${minDist.toFixed(1)}px < 62px (${closest})`)

  for (const n of nodes) {
    for (const nb of n.edges) {
      const other = passiveNodeById('mage', nb)
      assert.ok(other, `missing neighbor ${nb}`)
      assert.ok(other.edges.includes(n.id), `asymmetric edge ${n.id} <-> ${nb}`)
    }
  }

  const visited = new Set<string>([tree.originId])
  const queue = [tree.originId]
  while (queue.length > 0) {
    const cur = queue.shift()!
    for (const nb of passiveNodeById('mage', cur)!.edges) {
      if (!visited.has(nb)) {
        visited.add(nb)
        queue.push(nb)
      }
    }
  }
  assert.equal(visited.size, 85, 'all 85 nodes connected')
})

test('Mage Awakening ring: 14 nodes, High Wizard (north) / Professor (south), gated & reachable', () => {
  assert.equal(MAGE_AWAKEN_NODES.length, 14)
  for (const j3 of ['highwizard', 'professor'] as const) {
    const c = MAGE_AWAKEN_NODES.filter((n) => n.awaken?.includes(j3))
    const k = (kind: string) => c.filter((n) => n.kind === kind).length
    assert.deepEqual([c.length, k('minor'), k('notable'), k('keystone'), k('socket')], [7, 3, 2, 1, 1], j3)
  }

  const WIZARD: PassiveCtx = { job2: 'wizard' }
  const HIGHWIZ: PassiveCtx = { job2: 'wizard', job3: 'highwizard' }
  const PROF: PassiveCtx = { job2: 'sage', job3: 'professor' }

  const hwPath = pathTo('aw_hw_m1')
  const hwEntry = hwPath.pop()!
  const preHw = hwPath.reduce((acc, id) => allocatePassive('mage', acc, id, 99, HIGHWIZ), [] as string[])
  assert.equal(canAllocatePassive('mage', preHw, hwEntry, 99, WIZARD), false)
  assert.equal(canAllocatePassive('mage', preHw, hwEntry, 99, PROF), false)
  assert.equal(canAllocatePassive('mage', preHw, hwEntry, 99, HIGHWIZ), true)

  for (const [k, sock] of [['aw_hw_k', 'aw_hw_sock'], ['aw_pf_k', 'aw_pf_sock']] as const) {
    const p = pathTo(k)
    const baseCost = p.filter((id) => !passiveNodeById('mage', id)!.awaken).length
    assert.ok(baseCost <= 25, `${k}: baseCost ${baseCost}`)
    assert.ok(p.length - baseCost <= 4, `${k}: clusterCost ${p.length - baseCost}`)
    assert.equal(passiveNodeById('mage', sock)!.edges.length, 1)
  }

  // Jewel socket only active while matching 3rd job is active
  const s = newSave()
  s.job = 'mage'; s.jobLevel = 40; s.job2 = 'wizard'; s.job2Level = 50; s.job3 = 'highwizard'; s.job3Level = 30
  for (let i = 0; i < 3; i++) addCard(s, 'card_wolf')
  const r = makeJewel(s, ['card_wolf', 'card_wolf', 'card_wolf'], () => 0)
  assert.ok(r.ok); if (!r.ok) return
  assert.ok(socketJewel(s, 'aw_hw_sock', r.jewel.id))
  s.passiveNodes = pathTo('aw_hw_sock').reduce((acc, id) => allocatePassive('mage', acc, id, 99, HIGHWIZ), [] as string[])
  assert.equal(activeJewels(s).length, 1)
  s.job2 = 'sage' // parks High Wizard
  assert.equal(activeJewels(s).length, 0)
})

test('Mage constellation mods & PASSIVE_TUNING registration valid across all contexts', () => {
  assert.ok(PASSIVE_JOBS.includes('mage'))
  const entries = passiveEntriesForJob('mage')
  assert.ok(entries.length >= 85)
  for (const e of entries) {
    assert.ok(e.entryKey in PASSIVE_TUNING || e.statKeys.length === 0, e.entryKey)
  }

  for (const n of passiveTreeOf('mage')!.nodes) {
    for (const ctx of CONTEXTS) {
      const m = n.mod(ctx)
      for (const [k, v] of Object.entries(m)) {
        assert.ok(k in PLAYER, `unknown Stat key ${k} on ${n.id}`)
        assert.equal(typeof v, 'number', `${n.id}.${k}`)
        assert.ok(Number.isFinite(v), `${n.id}.${k} finite`)
      }
      assert.ok(n.desc(ctx).length > 4, `${n.id} desc`)
    }
  }
})

test('Core & Awakening Keystones apply real upsides and downsides without double-counting', () => {
  const base = heroStats(mgInput())

  // 1. Medusa's Aegis: -30% Max HP, mgMedusaKeystone = 1, zero double-count on absorb/eff
  const medPath = pathTo('mg_k_medusa')
  const medBaseOnly = heroStats(mgInput({ passiveNodes: medPath.slice(0, -1) }))
  const med = heroStats(mgInput({ passiveNodes: medPath }))
  assert.equal(med.mgMedusaKeystone, 1)
  near(med.mgBarrierAbsorbAdd, medBaseOnly.mgBarrierAbsorbAdd)
  near(med.mgBarrierEffAdd, medBaseOnly.mgBarrierEffAdd)
  assert.equal(med.maxHp, Math.round(medBaseOnly.maxHp * 0.7))
  const bpMed = mageBarrierParams(5, STAT_RULES.start + 100, med.mgMedusaKeystone > 0, 0, 0)
  near(bpMed.absorbPct, 0.75)
  near(bpMed.dmgPerMana, 6.0)
  near(bpMed.floorPct, 0)

  // 2. Archmage Overload: +50% cost, +25% paid flat bonus, -20% Mana regen
  const archPath = pathTo('mg_k_archmage')
  const archBase = heroStats(mgInput({ passiveNodes: archPath.slice(0, -1) }))
  const arch = heroStats(mgInput({ passiveNodes: archPath }))
  assert.equal(arch.mgArchmage, 1)
  near(arch.resRegenCut - archBase.resRegenCut, 0.2)
  assert.deepEqual(archmageOverload(true, 20), { cost: 30, flatBonus: 8 })
  assert.deepEqual(archmageOverload(false, 20), { cost: 20, flatBonus: 0 })

  // 3. Elemental Equilibrium: +30% diff, -15% repeat
  near(mageEquilMul(true, 'fire', 'ice'), 1.3)
  near(mageEquilMul(true, 'arcane', 'fire'), 1.3)
  near(mageEquilMul(true, 'fire', 'fire'), 0.85)
  near(mageEquilMul(false, 'fire', 'fire'), 1.0)

  // 4. Arcane Glass: +18% M.ATK, +10% spellCrit, +12% magPen, -30% P.DEF, -15% Max HP
  const glassPath = pathTo('mg_k_glass')
  const bareGear = heroStats(mgInput({ equipped: { weapon: 'w_staff', armor: 'a_robe' }, passiveNodes: glassPath.slice(0, -1) }))
  const glass = heroStats(mgInput({
    equipped: { weapon: 'w_staff', armor: 'a_robe' },
    passiveNodes: glassPath,
  }))
  assert.ok(glass.matk > bareGear.matk)
  near(glass.spellCrit - bareGear.spellCrit, 0.1)
  near(glass.magPen - bareGear.magPen, 0.12)
  assert.equal(glass.def, Math.round(bareGear.def * 0.7))
  assert.equal(glass.maxHp, Math.round(bareGear.maxHp * 0.85))

  // 5. Spellblade Conduit: 30% M.ATK -> P.ATK (cap 300), Ult -20%
  const sbPath = pathTo('mg_k_spellblade')
  const sbBase = heroStats(mgInput({ passiveNodes: sbPath.slice(0, -1) }))
  const sb = heroStats(mgInput({ passiveNodes: sbPath }))
  assert.equal(sb.mgSpellblade, 1)
  assert.equal(sb.atk - sbBase.atk, Math.min(300, Math.round(sb.matk * 0.3)))
  near(sb.ultPow - sbBase.ultPow, -0.2)
  near(sb.ult2Pow - sbBase.ult2Pow, -0.2)

  // 6. Prismatic Wheel: elemWheel, Ult CD -1, +25% Fusion, Max Mana -20, noMono
  const whPath = pathTo('mg_k_wheel')
  const whBase = heroStats(mgInput({ passiveNodes: whPath.slice(0, -1) }))
  const wh = heroStats(mgInput({ passiveNodes: whPath }))
  assert.equal(wh.elemWheel, 1)
  assert.equal(wh.maxRes, whBase.maxRes - 20)
  assert.equal(ultCooldown(JOBS.mage, wh), ultCooldown(JOBS.mage, whBase) - 1)
  assert.equal(resolveMageFusion('ember', 'fire', { fusionAmp: wh.mgFusionAmp, noMono: wh.mgNoMono > 0 }), null)
  const melt = resolveMageFusion('ember', 'ice', { fusionAmp: wh.mgFusionAmp, noMono: wh.mgNoMono > 0 })!
  near(melt.ultHitMul, 1 + 0.35 * (1 + wh.mgFusionAmp))
})

test('High Wizard Awakening rework: IDs preserved, D10 survivability via Mana Barrier + Arcane Aegis, Hero Power in band', () => {
  const hwNodes = TREE3.filter((n) => n.id.startsWith('hw_'))
  assert.equal(hwNodes.length, 12)
  assert.deepEqual(hwNodes.map((n) => n.id), [
    'hw_l1', 'hw_l2', 'hw_l3', 'hw_l4',
    'hw_g1', 'hw_g2', 'hw_g3', 'hw_g4',
    'hw_a1', 'hw_a2', 'hw_a3', 'hw_a4',
  ])

  const hwSave = newSave('t', 'human')
  Object.assign(hwSave, {
    job: 'mage', jobLevel: 40,
    job2: 'wizard', job2Level: 50,
    job3: 'highwizard', job3Level: 30,
    job3Trial: { highwizard: 1 },
    stats: { str: 10, vit: 30, wis: 70, dex: 20, int: 90, luk: 20, agi: 15 },
    jobTree: { mage_core4: 5, mage_bar_i: 5 },
    job3Tree: { hw_a1: 3, hw_a2: 3, hw_a3: 3, hw_a4: 1 },
    passiveNodes: [...new Set([...pathTo('aw_hw_n2'), ...pathTo('mg_n_aegis_pulse')])],
  })
  const st = heroStats(hwSave)
  assert.equal(st.j3Hw, 1)
  assert.ok(st.j3HwOpener > 0)
  assert.ok(st.j3HwAegis > 0)
  near(st.j3HwMaxRoll, 1)
  assert.equal(st.j3HwImprison, 1)
  assert.equal(JOB3_K.highwizard, JOB3_K.lordknight)
  assert.ok(heroPower(hwSave) > 100)

  // D10 Room 1 opening burst survivability check (charging with 1.5x Mystical Guard Mana Barrier efficiency):
  const bp = mageBarrierParams(st.mgBarrierRank, 70, false, st.mgBarrierAbsorbAdd, st.mgBarrierEffAdd + st.j3HwAegis)
  const soakCharging = mageBarrierSoak(600, st.maxRes, st.maxRes, bp.absorbPct, bp.dmgPerMana * KIT3.highwizard.chargeBarrierEffMul, bp.floorPct)
  assert.ok(soakCharging.absorbed >= 300, `Expected >= 300 absorbed on 600 D10 hit, got ${soakCharging.absorbed}`)
  assert.ok(soakCharging.remDmg <= 300, `Expected <= 300 HP damage left, got ${soakCharging.remDmg}`)
})

test('Professor Soul Burst 30%/50% safety floor + Soul Barrier & BFS refund integrity', () => {
  const s = soulBurst({ j3PfForesight: 0 }, 200, 200)
  assert.equal(s.left, 60)
  assert.equal(s.burnt, 140)
  assert.ok(s.barrier > 0)

  const f = soulBurst({ j3PfForesight: 1 }, 200, 200)
  assert.equal(f.left, 100)
  assert.equal(f.burnt, 100)

  const allocated = pathTo('aw_pf_k').reduce((acc, id) => allocatePassive('mage', acc, id, 99, { job2: 'sage', job3: 'professor' }), [] as string[])
  assert.equal(canRefundPassive('mage', allocated, 'aw_pf_m3', { job2: 'sage', job3: 'professor' }), false)
  assert.equal(canRefundPassive('mage', allocated, 'aw_pf_k', { job2: 'sage', job3: 'professor' }), true)
  const trimmed = trimPassiveNodesToBudget('mage', allocated, 5, { job2: 'sage', job3: 'professor' })
  assert.equal(passiveSpent('mage', trimmed, { job2: 'sage', job3: 'professor' }), 5)
  assert.deepEqual(normalizePassiveNodes('mage', trimmed, { job2: 'sage' }), normalizePassiveNodes('mage', trimmed, { job2: 'sage' }))
})

test('zero third-party Medusa/เมดูซ่า/Dota text in Mage constellation or Mage skill web', () => {
  const forbidden = /medusa|เมดูซ่า|dota/i
  for (const n of passiveTreeOf('mage').nodes) {
    assert.equal(forbidden.test(n.name), false, `constellation name ${n.id}: ${n.name}`)
    assert.equal(forbidden.test(n.desc({ job2: 'wizard', job3: 'highwizard' })), false, `constellation desc ${n.id}`)
    assert.equal(forbidden.test(n.desc({ job2: 'sage', job3: 'professor' })), false, `constellation sage desc ${n.id}`)
  }
  const mgBranches = new Set(BRANCHES.filter((b) => b.job === 'mage').map((b) => b.id))
  for (const n of TREE.filter((x) => mgBranches.has(x.branch))) {
    assert.equal(forbidden.test(n.name), false, `tree name ${n.id}: ${n.name}`)
    assert.equal(forbidden.test(n.desc(n.max)), false, `tree desc ${n.id}`)
  }
})
