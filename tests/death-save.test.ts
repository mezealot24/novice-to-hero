// Hero death saves (ตายเกิด): ★ คืนชีพ / Berserker ★ ไม่รู้สึกเจ็บ / ขนนกฟีนิกซ์ + every revive source.
// Run: node tools/test.mjs death-save
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pickDeathSave, reviveHpOf, type DeathSaveCtx } from '../src/battle/death-save'
import { BATTLE } from '../src/data/battle-rules'
import { heroStats } from '../src/data/meta'
import { passiveTreeOf } from '../src/data/passive-tree'
import { cardById } from '../src/data/cards'
import { curseById } from '../src/data/taint'
import { GENERAL_PERKS } from '../src/data/perks'

const ctx = (o: Partial<DeathSaveCtx> = {}): DeathSaveCtx => ({
  hp: 0, holyRevive: 0, holyUsed: false, ignorePain: 0, ignorePainUsed: false, rageJob: false, revive: 0, ...o,
})

test('alive hero needs no save', () => {
  assert.equal(pickDeathSave(ctx({ hp: 1, revive: 1, ignorePain: 1, rageJob: true, holyRevive: 1 })), null)
})

test('no source: the hero falls', () => {
  assert.equal(pickDeathSave(ctx()), null)
  assert.equal(pickDeathSave(ctx({ hp: -50 })), null)
})

test('Phoenix-style revive charges work on any lethal hit', () => {
  assert.equal(pickDeathSave(ctx({ revive: 1 })), 'revive')
  assert.equal(pickDeathSave(ctx({ hp: -999, revive: 2 })), 'revive')
})

test('Berserker ไม่รู้สึกเจ็บ: once, only on a Rage job, before the revive charges', () => {
  assert.equal(pickDeathSave(ctx({ ignorePain: 1, rageJob: true })), 'ignorePain')
  assert.equal(pickDeathSave(ctx({ ignorePain: 1, rageJob: true, revive: 1 })), 'ignorePain', 'keeps the feather for later')
  assert.equal(pickDeathSave(ctx({ ignorePain: 1, rageJob: true, ignorePainUsed: true, revive: 1 })), 'revive')
  assert.equal(pickDeathSave(ctx({ ignorePain: 1, rageJob: false })), null)
})

test('★ คืนชีพ comes first and only once', () => {
  assert.equal(pickDeathSave(ctx({ holyRevive: 1, revive: 1, ignorePain: 1, rageJob: true })), 'holy')
  assert.equal(pickDeathSave(ctx({ holyRevive: 1, holyUsed: true, revive: 1 })), 'revive')
})

test('revive HP: default 30%, a higher tree share wins, never above max HP', () => {
  assert.equal(BATTLE.reviveHp, 0.3)
  assert.equal(reviveHpOf(1000, 0, BATTLE.reviveHp), 300)
  assert.equal(reviveHpOf(1000, 0.5, BATTLE.reviveHp), 500)
  assert.equal(reviveHpOf(1000, 0.9, BATTLE.reviveHp), 900, 'tree 0.5 + rift 0.4 stack')
  assert.equal(reviveHpOf(1000, 1.6, BATTLE.reviveHp), 1000, 'stacked shares cap at full HP')
  assert.equal(reviveHpOf(3, 0, BATTLE.reviveHp), 1, 'always back with at least 1 HP')
})

// ---- the bug: hurtHero (every monster hit) skipped ★ ไม่รู้สึกเจ็บ; only DoT / reflect / true damage could trigger it ----
const src = readFileSync('src/scenes/BattleScene.ts', 'utf8')
const body = (sig: RegExp) => {
  const at = src.search(sig)
  assert.ok(at >= 0, `missing ${sig}`)
  const next = src.slice(at + 1).search(/\n  (private|async|public|protected) /)
  return src.slice(at, at + 1 + next)
}

test('every knock-out path goes through one deathSave()', () => {
  assert.match(body(/\n  private hurtHeroCore\(/), /this\.deathSave\(\)/, 'monster hits')
  assert.match(body(/\n  private knockedOut\(/), /this\.deathSave\(\)/, 'DoT / reflect / true damage')
  assert.equal((src.match(/this\.st\.revive--/g) ?? []).length, 1, 'revive charges are spent in one place')
  assert.equal((src.match(/this\.ignorePainUsed = true/g) ?? []).length, 1, 'ไม่รู้สึกเจ็บ triggers in one place')
  assert.match(body(/\n  private deathSave\(/), /pickDeathSave\(/)
})

// ---- every revive source really reaches the battle stats ----
const base = { race: 'human', stats: { str: 1, agi: 1, vit: 1, int: 1, dex: 1, luk: 1, wis: 1 }, equipped: {}, skills: {}, baseLevel: 50, jobLevel: 50 } as never

test('passive notables ไม่ยอมล้ม (Swordsman) / เทวทูตคุ้มครอง (Cleric) give a revive', () => {
  for (const [job, id, hp] of [['swordsman', 'sw_n_undying', 0.5], ['cleric', 'cl_n_angel', 0.4]] as const) {
    const all = passiveTreeOf(job)!.nodes.map((n) => n.id)
    const on = heroStats({ ...(base as object), job, passiveNodes: all } as never)
    const off = heroStats({ ...(base as object), job, passiveNodes: all.filter((x) => x !== id) } as never)
    assert.equal(on.revive - off.revive, 1, `${id} revive`)
    assert.ok(Math.abs(on.reviveHp - off.reviveHp - hp) < 1e-9, `${id} reviveHp`)
  }
})

test('Phoenix feather perk, Lich card and เพลิงอมตะ taint carry revive: 1', () => {
  const feather = GENERAL_PERKS.find((p) => p.id === 'c_revive')!
  assert.equal(feather.max, 1)
  assert.equal(feather.mod![0].revive, 1)
  assert.equal(cardById('card_lich')!.mod.revive, 1)
  assert.equal(curseById('phoenix')!.mod.revive, 1)
})

test('every revive plays the holy ตายเกิด VFX, in its own phoenix palette (not the Cleric dawn gold)', async () => {
  const { REVIVE_FX } = await import('../src/battle/death-save')
  const pf = readFileSync('src/gfx/pixelfx.ts', 'utf8')
  for (const e of REVIVE_FX.preload) {
    assert.match(pf, new RegExp(`\\n  ${e.id}: \\{ mod: (smite|featherBurst|healAoe)\\b`), `${e.id} is a holy pixelfx`)
    assert.ok(e.palette.length >= 6, `${e.id} has a palette`)
  }
  assert.deepEqual(REVIVE_FX.preload.map((e) => e.id), ['smite', 'feathers', 'healRing'])
  const ds = body(/\n  private deathSave\(/)
  assert.match(ds.slice(ds.indexOf("pick === 'revive'")), /this\.reviveFx\(\)/, 'revive charges')
  assert.match(body(/\n  private holyRevive\(/), /this\.reviveFx\(\)/, '★ คืนชีพ')
  const fx = body(/\n  private reviveFx\(/)
  assert.doesNotMatch(fx, /'pillar'/, 'the pillar of light belongs to พิพากษา / dawn')
  for (const id of ['smite', 'feathers', 'healRing']) assert.match(fx, new RegExp(`playPfx\\(this, '${id}'[^\\n]*F\\.${id}\\)`))
})
