/**
 * Hero death saves (ตายเกิด): which one catches a knock-out, in this order.
 *  1. holy       ★ คืนชีพ (Priest web flag clRevive, once per run)
 *  2. ignorePain Berserker ★ ไม่รู้สึกเจ็บ (j2IgnorePain, Rage job only, once per fight): stays at 1 HP
 *  3. revive     revive charges (ขนนกฟีนิกซ์ perk, passive ไม่ยอมล้ม / เทวทูตคุ้มครอง, Lich card, เพลิงอมตะ, rift boon)
 * BattleScene.deathSave() applies the pick; every damage path (monster hits, DoT, reflect, true damage) calls it.
 */
export type DeathSave = 'holy' | 'ignorePain' | 'revive'

export interface DeathSaveCtx {
  hp: number
  holyRevive: number // st.clRevive
  holyUsed: boolean
  ignorePain: number // st.j2IgnorePain
  ignorePainUsed: boolean
  rageJob: boolean
  revive: number // st.revive: charges left this run
}

export function pickDeathSave(c: DeathSaveCtx): DeathSave | null {
  if (c.hp > 0) return null
  if (c.holyRevive > 0 && !c.holyUsed) return 'holy'
  if (c.ignorePain > 0 && !c.ignorePainUsed && c.rageJob) return 'ignorePain'
  if (c.revive > 0) return 'revive'
  return null
}

/** HP after a revive charge: the higher of the default and the stacked tree share, at most max HP, at least 1. */
export function reviveHpOf(maxHp: number, share: number, dflt: number): number {
  return Math.max(1, Math.round(maxHp * Math.min(1, Math.max(dflt, share))))
}

/** Holy pixelfx (src/vendor/pixelfx/fx/holy) played on every revive so a comeback reads clearly (Q 2026-12-04).
 *  Presentation only: pillar of light on the hero, feather burst, heal ring at the feet, a gold flash. */
export const REVIVE_FX = {
  pfx: ['pillar', 'feathers', 'healRing'] as const,
  pillar: { scale: 1.6, speed: 1.6 },
  feathers: { dy: -50, scale: 1.5, speed: 1.3 },
  healRing: { scale: 1.2, speed: 1.4 },
  flashMs: 300,
  flashRgb: [255, 243, 170] as const,
  heroGlow: 0xfff3a0,
  heroGlowMs: 220,
}
