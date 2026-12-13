import test from 'node:test'
import assert from 'node:assert/strict'
import { countsForHitPerk, countsForTurnHud, hitProcsDue, settleHitCharge, type HitCtx } from '../src/battle/hit-count'
import { PERKS_V2, PROC_RULES } from '../src/data/perks'

const hit: HitCtx = { dot: false, maidenSplit: false }

/** Mini model of the scene: each landed hit charges, the flush fires what is due. */
function sim(hitsPerFlush: number[], every: number, canFire: (flush: number) => boolean = () => true) {
  let charge = 0, procs = 0
  hitsPerFlush.forEach((n, f) => {
    charge += n
    const due = hitProcsDue(charge, every, PROC_RULES.hitFireCap)
    let fired = 0
    for (let k = 0; k < due; k++) { if (!canFire(f)) break; fired++ }
    procs += fired
    charge = settleHitCharge(charge, fired, every)
  })
  return { charge, procs }
}

test('case 1: a light-spear volley hitting 3 monsters = 3 hits (was 0: only basic swings counted)', () => {
  assert.equal(countsForHitPerk(hit), true) // spear / skill / splash hits all go through the same path now
  assert.deepEqual(sim([3, 1], 4), { charge: 0, procs: 1 }) // 3 spear hits + 1 swing = ฟ้าตามฮิต fires
})

test('case 1b: one swing that hits 2 monsters (cleave) or 3 times (Thief) counts every hit', () => {
  assert.deepEqual(sim([2, 2], 4).procs, 1)
  assert.deepEqual(sim([3, 3, 3, 3], 4).procs, 3)
})

test('case 2: the 4th hit kills the last monster -> the proc is kept and fires on the next hit (was lost)', () => {
  const r = sim([1, 1, 1, 1, 1], 4, (f) => f !== 3) // flush 3 = no monster left
  assert.equal(r.procs, 1)
})

test('case 2b: Mage short of Mana keeps one proc pending, never banks more than one', () => {
  const r = sim([4, 4, 4], 4, () => false)
  assert.equal(r.charge, 4)
  assert.equal(r.procs, 0)
})

test('case 2c: a huge volley fires at most hitFireCap procs, surplus beyond one pending is dropped', () => {
  const r = sim([40], 4)
  assert.equal(r.procs, PROC_RULES.hitFireCap)
  assert.ok(r.charge <= 4)
})

test('case 3: a hit soaked by a shield still counts (HUD + perk) - the scene calls noteHit before returning', () => {
  assert.equal(countsForTurnHud(hit, true), true)
  assert.equal(countsForHitPerk(hit), true)
})

test('Q 2026-12-14: every hit counts except DoT (parry is never noted by the scene)', () => {
  assert.equal(countsForHitPerk(hit), true, 'perk / ally / shield hits all count')
  assert.equal(countsForHitPerk({ ...hit, dot: true }), false, 'DoT')
  assert.equal(countsForTurnHud({ ...hit, dot: true }, true), false, 'DoT')
  assert.equal(countsForHitPerk({ ...hit, maidenSplit: true }), false, 'Maiden share of a boss hit is not a 2nd hit')
  assert.equal(countsForTurnHud({ ...hit, maidenSplit: true }, true), false)
  assert.equal(countsForTurnHud(hit, false), false, 'HUD counts the hero turn only')
})

test('perk hits feeding perks stay bounded: a zap per proc decays, never runs away', () => {
  // ฟ้าตามฮิต Lv2 (every 3): each zap = 1 hit that lands in the next flush
  let charge = 0, pending = 9, total = 0
  for (let f = 0; f < 20; f++) {
    charge += pending
    const due = hitProcsDue(charge, 3, PROC_RULES.hitFireCap)
    total += due; charge = settleHitCharge(charge, due, 3); pending = due
  }
  assert.ok(total <= 6, `procs ${total}`)
})

test('every "hits" perk has an every value for both levels', () => {
  for (const p of PERKS_V2) if (p.proc?.on === 'hits') assert.equal(p.proc.every?.length, 2, p.id)
})
