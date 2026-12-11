// Q 2026-12-10 solo forge feedback: class sets were "too strict" (Lich Seal needed D5 for 4 pieces while Warblood / Dawn Faith
// needed D3), and combined (🧬 cb_) items dropped out of every set. Pins the pace of every class zone set + combined set counting.
import test from 'node:test'
import assert from 'node:assert/strict'
import { itemById, type Item } from '../src/data/meta'
import { COMBINE_ITEMS } from '../src/data/combine-items'
import { setBonuses, setById, setSourceIds, setsCountedBy } from '../src/data/sets'

const dn = (it: Item) => Number((it.craft?.dg ?? '').replace(/^d/, '')) || 99
/** Earliest dungeon by which a hero can wear `need` crafted pieces of the set at once (6 places: 2 acc). */
function paceOf(setId: string, job: string, need: number, job2 = false): number {
  const set = setById(setId)!
  // class-1 = no 2nd-job piece; job2 = any one 2nd job of the class (a set may hold both branches' pieces, as it does)
  const pool = set.memberIds!.map(itemById).filter((it) => it.craft && !it.unique && !it.req && (job2 || !it.j2) && (!it.jobs || it.jobs.includes(job as never)))
  for (let d = 1; d <= 14; d++) {
    const cap: Record<string, number> = { weapon: 1, offhand: 1, armor: 1, head: 1, acc: 2 }
    let n = 0
    for (const it of pool.filter((x) => dn(x) <= d)) if (cap[it.slot]-- > 0) n++
    if (n >= need) return d
  }
  return 99
}

test('every class D1-D5 zone set: 4 crafted pieces wearable by D3, before the 2nd job', () => {
  const zone: Record<string, string> = { swordsman: 'warblood', thief: 'night_prowler', cleric: 'dawn_faith', mage: 'lich_seal', archer: 'wildstalker' }
  for (const [job, id] of Object.entries(zone)) assert.ok(paceOf(id, job, 4) <= 3, `${id} (${job}) 4pc at D${paceOf(id, job, 4)}`)
})

test('every class D6-D10 zone set keeps the same pace (4 crafted pieces by D9)', () => {
  const zone: Record<string, string> = { swordsman: 'twin_banner', thief: 'twin_shade', cleric: 'twin_seraph', mage: 'elemental_quartet', archer: 'dual_trail' }
  for (const [job, id] of Object.entries(zone)) assert.ok(paceOf(id, job, 4, true) <= 9, `${id} (${job}) 4pc at D${paceOf(id, job, 4, true)}`)
})

test('🧬 combined items count as their source pieces for sets, each piece once', () => {
  const staff = itemById('cb_tormentstaff')
  assert.deepEqual(setSourceIds(staff), ['c_sealstaff', 'c_sealorb'])
  assert.deepEqual(setsCountedBy(staff).map((x) => [x.set.id, x.pieces]), [['lich_seal', 2]])
  // combining staff + orb keeps the Lich Seal count: hood + coat + combined staff = 4
  const sum = setBonuses([itemById('c_jellhood'), itemById('c_jellcoat'), staff])
  assert.equal(sum.active.find((a) => a.set.id === 'lich_seal')?.count, 4)
  // re-forged orb worn next to the combined staff: the orb is still one piece
  const dup = setBonuses([itemById('c_jellhood'), staff, itemById('c_sealorb')])
  assert.equal(dup.active.find((a) => a.set.id === 'lich_seal')?.count, 3)
  // Mythic follows its tier-2 piece down + its D10+ piece's own setId
  const myth = itemById('cb_m_executioner')
  assert.deepEqual(setSourceIds(myth), ['c_herosword', 'c_alphaclaw', 'ac_collector_blade'])
  assert.deepEqual(setsCountedBy(myth).map((x) => x.set.id).sort(), ['mjollnir_tempest', 'moonshadow', 'warblood'])
  // every combined item keeps at least one set when a piece had one
  for (const it of COMBINE_ITEMS) {
    const pieceSets = setSourceIds(it).some((id) => setsCountedBy(itemById(id)).length > 0)
    if (pieceSets) assert.ok(setsCountedBy(it).length > 0, `${it.id} counts for a set`)
  }
})
