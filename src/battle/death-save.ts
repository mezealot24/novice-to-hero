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

/** Revive VFX: holy pixelfx (src/vendor/pixelfx/fx/holy) in a phoenix-flame palette, so it never reads like the Cleric
 *  🌄 รุ่งอรุณ / ⚖️ พิพากษา gold light (Q 2026-12-04: no pillar, no gold). A flame bolt drops on the hero (smite), flame feathers
 *  scatter, an ember ring spreads at the feet, then an orange flash. Presentation only. */
const PHOENIX = ['#2a0a06', '#5c1408', '#9a2a0c', '#d4501a', '#f08a2a', '#ffc14a', '#ffe9a0', '#ffffff']
const PHOENIX_FEATHER = ['#5c1408', '#9a2a0c', '#d4501a', '#f08a2a', '#ffc14a', '#fff3d0']
export const REVIVE_FX = {
  smite: { scale: 1.4, speed: 1.6, palette: PHOENIX },
  feathers: { dy: -50, scale: 1.6, speed: 1.3, palette: PHOENIX_FEATHER },
  healRing: { scale: 1.3, speed: 1.4, palette: PHOENIX },
  /** pixelfx bakes to preload: same ids + palettes as the plays above */
  preload: [
    { id: 'smite', palette: PHOENIX },
    { id: 'feathers', palette: PHOENIX_FEATHER },
    { id: 'healRing', palette: PHOENIX },
  ] as const,
  flashMs: 300,
  flashRgb: [255, 150, 60] as const,
  heroGlow: 0xffa040,
  heroGlowMs: 220,
}
