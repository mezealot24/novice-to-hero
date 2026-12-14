// Thief-line pixel-art VFX helpers (effects live in src/gfx/fx/thief, baked by src/gfx/pixelfx.ts).
// Decoration only: nothing here is awaited by battle logic. All presentation numbers are in THIEF_FX below.
import type Phaser from 'phaser'
import { MOB_LILAC, ROGUE_GOLD, loopPfx, playPfx } from '../gfx/pixelfx'
import { IMPLODE_T } from '../gfx/fx/thief/knife-storm'

type Palette = (string | number)[]

export interface VfxTarget {
  x: number
  y: number
  displayHeight: number
}

/** scale / speed (animation timeScale) / depth per effect; chest = fraction of the sprite height the hit lands at. */
export const THIEF_FX = {
  cross: { scale: 1.3, speed: 1.5, depth: 9003 },
  shadow: { scale: 1.4, speed: 1.3, depth: 9004, chest: 0.45 },
  backstab: { scale: 1.7, speed: 1.1, depth: 9004, chest: 0.5 },
  venom: { scale: 1.4, speed: 1.4, depth: 9003, chest: 0.4, dx: -40 },
  smoke: { scale: 1.5, speed: 1.2, depth: 9005 },
  /** Rogue 🌪️ พายุมีด. storm: the whirling ring over the monsters (y = ground) · knife: one thrown dagger in flight ·
   *  knifeHit / lastHit: the gold cross where a knife lands (the last knife of the storm lands bigger) ·
   *  dim: the backdrop darkens while the storm is up (alpha, fade ms) */
  storm: { scale: 1.9, speed: 1.15, depth: 9004 },
  knife: { scale: 1.5, speed: 1, depth: 9006, chest: 0.45 },
  knifeHit: { scale: 0.95, speed: 1.6, depth: 9005 },
  lastHit: { scale: 2.1, speed: 1.2, depth: 9006 },
  dim: { alpha: 0.38, fadeMs: 140, depth: -50 }, // depth: over the backdrop (-70..) but under every sprite (depth = its y)
  /** Thief-line basic attack Double Slash (Q 2026-12-14: ง้าง 1.5 > ฟัน > ง้าง 0.75 > ฟัน). beat = fraction of
   *  BATTLE.stepMs; windups = how many beats each wind-up holds before its cut (the damage lands on the cut frame);
   *  cutMs = the snap of each cut · afterMs = the pause after a cut so it reads · lungePx = the body step into each cut.
   *  Poses are offsets from the rest stance (see RigPose): deep = dagger drawn back to the far shoulder + crouch,
   *  short = a quick re-cock, cut = dagger swept forward-low, body leaning into it. arc = the horizontal slash trail. */
  doubleSlash: {
    beat: 0.25,
    windups: [1.5, 0.75] as readonly number[],
    cutMs: 70,
    afterMs: 60,
    lungePx: 10,
    deep: { wx: -19, wy: -5, wAngle: -140, bx: -3, bAngle: -9, sx: 1.06, sy: 0.9 },
    short: { wx: -12, wy: -4, wAngle: -110, bx: -2, bAngle: -6, sx: 1.04, sy: 0.94 },
    cuts: [
      { wx: 5, wy: 3, wAngle: 70, bx: 3, bAngle: 8, sx: 1.1, sy: 0.92 },
      { wx: 6, wy: 1, wAngle: 85, bx: 4, bAngle: 9, sx: 1.12, sy: 0.9 },
    ],
    arc: { scale: 1.25, speed: 1.3, depth: 9003, dx: -28, dy: -34 },
  },
  /** per-hit nudge so repeated hits do not stack exactly (indexed by n % length) */
  hitOffsets: [[0, 0], [-6, 5], [6, -5], [-3, -8]] as [number, number][],
} as const

export type ThiefTone = 'thief' | 'rogue' | 'mobster'

const off = (n: number) => THIEF_FX.hitOffsets[Math.abs(n) % THIEF_FX.hitOffsets.length]

/** ฟันไขว้คู่: every Thief-line melee hit (the lunge's own slash). Mobster cuts in lilac. `n` = hit counter (varies it). */
export function daggerCrossFx(scene: Phaser.Scene, x: number, y: number, n = 0, tone: ThiefTone = 'thief') {
  const c = THIEF_FX.cross, [dx, dy] = off(n)
  const palette: Palette | undefined = tone === 'mobster' ? MOB_LILAC : undefined
  playPfx(scene, 'daggerCross', x + dx, y + dy, { scale: c.scale, speed: c.speed, depth: c.depth, flip: n % 2 === 1, palette })
}

/** Double Slash: one wide horizontal cut around the hero's waist. `n` = cut index (the 2nd sweeps back, flipped).
 *  (x, y) = the target's foot point. Mobster cuts in lilac. */
export function daggerArcFx(scene: Phaser.Scene, x: number, y: number, n = 0, tone: ThiefTone = 'thief') {
  const c = THIEF_FX.doubleSlash.arc
  const palette: Palette | undefined = tone === 'mobster' ? MOB_LILAC : undefined
  playPfx(scene, 'daggerArc', x + c.dx, y + c.dy, { scale: c.scale, speed: c.speed, depth: c.depth, flip: n % 2 === 1, palette })
}

/** เงาพริ้ว: one shadow cut per ult hit (Thief / Rogue พายุมีด / Mobster ทวงหนี้). */
export function shadowSlashFx(scene: Phaser.Scene, t: VfxTarget, n = 0) {
  const c = THIEF_FX.shadow, [dx, dy] = off(n)
  playPfx(scene, 'shadowSlash', t.x + dx, t.y - t.displayHeight * c.chest + dy, { scale: c.scale, speed: c.speed, depth: c.depth, flip: n % 2 === 1 })
}

/** Rogue 🗡️ Back Stab: a big gold shadow cut (the sure crit). */
export function backstabFx(scene: Phaser.Scene, t: VfxTarget) {
  const c = THIEF_FX.backstab
  playPfx(scene, 'shadowSlash', t.x, t.y - t.displayHeight * c.chest, { scale: c.scale, speed: c.speed, depth: c.depth, palette: ROGUE_GOLD })
}

/** Poison stab (Skill 1 · แผลเหวอะ): the thrust ends in the target's body and venom bursts there. */
export function venomStabFx(scene: Phaser.Scene, t: VfxTarget) {
  const c = THIEF_FX.venom
  playPfx(scene, 'venomStab', t.x + c.dx, t.y - t.displayHeight * c.chest, { scale: c.scale, speed: c.speed, depth: c.depth })
}

/** ระเบิดควัน: smoke around the hero's feet. */
export function smokeBombFx(scene: Phaser.Scene, x: number, groundY: number) {
  const c = THIEF_FX.smoke
  playPfx(scene, 'smokeBomb', x, groundY, { scale: c.scale, speed: c.speed, depth: c.depth })
}

/** Rogue 🌪️ พายุมีด: the whirling knife ring over the monsters. Returns real ms until the ring collapses (sync the throws to it). */
export function knifeStormFx(scene: Phaser.Scene, x: number, groundY: number): number {
  const c = THIEF_FX.storm
  playPfx(scene, 'knifeStorm', x, groundY, { scale: c.scale, speed: c.speed, depth: c.depth })
  return (IMPLODE_T * 1000) / c.speed
}

/** One thrown dagger at (x, y) = its tip, pointing along `angle` (radians). Caller moves + destroys it. */
export function flyingKnife(scene: Phaser.Scene, x: number, y: number, angle: number): Phaser.GameObjects.Sprite | undefined {
  const c = THIEF_FX.knife
  const spr = loopPfx(scene, 'flyingKnife', x, y, { scale: c.scale, speed: c.speed, depth: c.depth })
  spr?.setRotation(angle)
  return spr
}

/** Where a storm knife lands: a gold dagger cross on the target's body (`last` = the storm's final knife, big). */
export function knifeLandFx(scene: Phaser.Scene, t: VfxTarget, n = 0, last = false) {
  const c = last ? THIEF_FX.lastHit : THIEF_FX.knifeHit, [dx, dy] = off(n)
  playPfx(scene, 'daggerCross', t.x + dx, t.y - t.displayHeight * THIEF_FX.knife.chest + dy, { scale: c.scale, speed: c.speed, depth: c.depth, flip: n % 2 === 1, palette: ROGUE_GOLD })
}
