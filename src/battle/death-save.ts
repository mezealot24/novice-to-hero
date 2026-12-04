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

/** Revive VFX (Q 2026-12-04): pixelfx holy/resurrection — light pours down on the hero, wings of light + halo, one wingbeat,
 *  feathers scatter. Its own look, not the Cleric 🌄 รุ่งอรุณ / ⚖️ พิพากษา pillar. Presentation only. */
export const REVIVE_FX = {
  resurrection: { scale: 2, speed: 2 },
  /** pixelfx bakes to preload (battle start when the hero has a revive, or when one is gained) */
  preload: ['resurrection'] as const,
  flashMs: 300,
  flashRgb: [255, 243, 200] as const,
  heroGlow: 0xfff3c8,
  heroGlowMs: 220,
}
