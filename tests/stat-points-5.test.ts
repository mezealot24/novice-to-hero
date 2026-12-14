import test from 'node:test'
import assert from 'node:assert/strict'
import { STAT_RULES } from '../src/data/meta'
import { checkSave } from '../server/src/sanity'

const mem: Record<string, string> = {}
;(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v }, removeItem: (k: string) => { delete mem[k] },
}
const { migrateStat5, newSave } = await import('../src/save')

test('Q 2026-12-14: 5 stat points per Base Lv, new save starts with one level worth', () => {
  assert.equal(STAT_RULES.pointsPerLevel, 5)
  const s = newSave('t', 'human')
  assert.equal(s.statPoints, 5)
  assert.equal(s.stat5, 1)
  migrateStat5(s) // new saves are already on 5: nothing extra
  assert.equal(s.statPoints, 5)
})

test('old save gets +2 per Base Lv once (old Lv 40 == new Lv 40)', () => {
  const s = newSave('t', 'human')
  const old = { ...s, baseLevel: 40, statPoints: 10, stat5: undefined }
  migrateStat5(old); migrateStat5(old)
  assert.equal(old.statPoints, 10 + 2 * 40)
  assert.equal(old.stat5, 1)
})

test('server sanity: a full-spent Lv 99 on 5/Lv is not flagged, one point over the slack is', () => {
  const s = newSave('t', 'human')
  const total = 7 * STAT_RULES.start + 5 * 99
  const ok = { ...s, baseLevel: 99, statPoints: total - 7 * STAT_RULES.start, stats: { ...s.stats, str: 1, agi: 1, vit: 1, int: 1, dex: 1, luk: 1, wis: 1 } }
  assert.equal(checkSave(null, ok, 0).filter((f) => f.rule === 'stats').length, 0)
  const bad = { ...ok, statPoints: ok.statPoints + 31 }
  assert.ok(checkSave(null, bad, 0).some((f) => f.rule === 'stats'))
})
