// Mage-line pixel-art VFX helpers (effects live in src/gfx/fx/mage, baked by src/gfx/pixelfx.ts).
// Decoration only: nothing here breaks battle state if skipped. All presentation numbers live in MAGE_FX.
import Phaser from 'phaser'
import {
  ARCANE_VIOLET,
  CINDER_FIRE,
  HEX_PLUM,
  FROST_CRYSTAL,
  ORB_VOLT,
  OVERLOAD_PLASMA,
  SIPHON_EMERALD,
  STARFALL_GOLD,
  SUPERCONDUCT_CYAN,
  VAPOR_ROSE,
  ZAP_YELLOW,
  loopPfx,
  playPfx,
} from '../gfx/pixelfx'
import type { MageFusionId, ProfReaction } from '../data/skill-math'

type Palette = (string | number)[]

export interface MageVfxTarget {
  x: number
  y: number
  displayHeight: number
}

export interface MageLoopHandle {
  stop(): void
}

export const MAGE_FX = {
  barrier: { scale: 1.5, speed: 1.5, depth: 9002, yOff: -46, loopAlpha: 0.55 },
  // ✨ ศรมนต์: sigil at the staff, a magic missile that weaves along a curved path (arcs alternate per bolt), a rune burst on impact
  bolt: { scale: 1.9, speed: 1.3, depth: 9004, flyMs: 200, chest: 0.45, arcs: [-34, 24, -16], weave: 7, sigilScale: 1.6, burstScale: 1.8 },
  siphon: { depth: 9005, orbSpeedMs: 170, scale: 1.1, snakeScale: 1.5, arc: -28, popScale: 0.8, snakeSigil: 2.2 },
  fork: { scale: 1.3, flyMs: 140, arc: -22, burstScale: 1.1 }, // ✴️ ศรแตกแขนง splinter to the next monster
  flux: { scale: 1.5, speed: 1.6, otherScale: 1.2, otherDelayMs: 110 }, // 🌀 Flux detonation (lib mana-burst)
  hex: { scale: 1.25 }, // 🕯️ มนต์ถดถอย curse sigil on the target
  tempo: { scale: 2.6, yOff: -40 }, // ⏩ จังหวะเวท full charge: big gold sigil at the Mage
  starfall: { depth: 9006, dimAlpha: 0.38, dimFadeMs: 140, dimDepth: -50, dropMs: 165, burstScale: 1.5, shockScale: 1.15, shockMs: 150 },
  cinder: { scale: 1.55, speed: 1.45, depth: 9003 },
  orbLoop: { scale: 1.45, speed: 1.25, depth: 9005, bobPx: 7 },
  orbZap: { scale: 1.15, speed: 1.75, depth: 9005 },
  frostBomb: { scale: 1.45, starScale: 1.8, speed: 1.4, depth: 9004 },
  frostCore: { scale: 1.35, speed: 1.15, depth: 9004 },
  fusion: { scale: 1.65, speed: 1.35, depth: 9006 },
  horizon: { scale: 1.8, speed: 1.2, depth: 9005, dimAlpha: 0.42, dimDepth: -50 },
  reaction: { scale: 1.45, convScale: 1.75, speed: 1.45, depth: 9005 },
} as const

function targetChestY(t: MageVfxTarget, chest = MAGE_FX.bolt.chest): number {
  return t.y - t.displayHeight * chest
}

function makeLoopHandle(scene: Phaser.Scene, spr: Phaser.GameObjects.Sprite | undefined, extraTween?: Phaser.Tweens.Tween): MageLoopHandle {
  let stopped = false
  return {
    stop() {
      if (stopped) return
      stopped = true
      if (extraTween) extraTween.stop()
      if (spr && spr.active) {
        scene.tweens.killTweensOf(spr)
        spr.destroy()
      }
    },
  }
}

/** 🐍 Medusa Mana Barrier hit ripple (cracked crimson alert when Mana hits safety floor). */
export function manaBarrierRippleFx(scene: Phaser.Scene, heroX: number, groundY: number, broke = false) {
  const c = MAGE_FX.barrier
  playPfx(scene, broke ? 'manaBarrierCrack' : 'manaBarrierRipple', heroX, groundY + c.yOff, {
    scale: c.scale,
    speed: c.speed,
    depth: c.depth,
  })
}

/** 🐍 Medusa Mana Barrier ambient hex rune halo around the Mage while active above floor. */
export function manaBarrierLoop(scene: Phaser.Scene, heroX: number, groundY: number): MageLoopHandle {
  const c = MAGE_FX.barrier
  const spr = loopPfx(scene, 'manaBarrierLoop', heroX, groundY + c.yOff, {
    scale: c.scale,
    speed: 1.0,
    depth: c.depth,
    alpha: c.loopAlpha,
  })
  return makeLoopHandle(scene, spr)
}

export interface MissileFlight {
  scale: number
  speed: number
  depth: number
  flyMs: number
  arc: number // px the curve bows off the straight line (negative = up)
  weave?: number // px it wriggles across the curve, dying out at both ends
  side?: 1 | -1
}

/** Flies one ✨ magic missile (arcaneBolt) from (fromX, fromY) to (tx, ty) on a bowed, weaving path; resolves on arrival. */
export function flyMissile(scene: Phaser.Scene, fromX: number, fromY: number, tx: number, ty: number, palette: Palette, f: MissileFlight): Promise<void> {
  const spr = loopPfx(scene, 'arcaneBolt', fromX, fromY, { scale: f.scale, speed: f.speed, depth: f.depth, palette })
  if (!spr) return Promise.resolve()
  // quadratic Bezier (the control point sits off the midpoint, so each missile swoops in on its own arc)
  // plus a weave across it that dies out at both ends: the missile wriggles as it homes in
  const cx = (fromX + tx) / 2, cy = (fromY + ty) / 2 + f.arc
  const len = Math.hypot(tx - fromX, ty - fromY) || 1, nx = -(ty - fromY) / len, ny = (tx - fromX) / len
  const weave = (f.weave ?? 0) * (f.side ?? 1)
  const at = (u: number) => {
    const v = 1 - u, wv = Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI) * weave
    return { x: v * v * fromX + 2 * v * u * cx + u * u * tx + nx * wv, y: v * v * fromY + 2 * v * u * cy + u * u * ty + ny * wv }
  }
  const aim = (u: number) => {
    const a = at(Math.max(0, u - 0.02)), b = at(Math.min(1, u + 0.02))
    return Math.atan2(b.y - a.y, b.x - a.x)
  }
  spr.setRotation(aim(0))
  const path = { u: 0 }
  return new Promise((resolve) => {
    scene.tweens.add({
      targets: path,
      u: 1,
      duration: f.flyMs,
      ease: 'Sine.easeIn',
      onUpdate: () => {
        if (!spr.active) return
        const p = at(path.u)
        spr.setPosition(p.x, p.y).setRotation(aim(path.u))
      },
      onComplete: () => {
        if (spr.active) spr.destroy()
        resolve()
      },
    })
  })
}

const tonePalette = (tone: 'base' | 'siphon' | 'starfall'): Palette => (tone === 'starfall' ? STARFALL_GOLD : tone === 'siphon' ? SIPHON_EMERALD : ARCANE_VIOLET)

/** ✨ ศรมนต์: an arcane sigil flares at the staff tip, a magic missile weaves to the target chest, a rune burst on impact; resolves on impact. */
export async function arcaneBarrageFx(
  scene: Phaser.Scene,
  fromX: number,
  fromY: number,
  target: MageVfxTarget,
  tone: 'base' | 'siphon' | 'starfall' = 'base',
  idx = 0,
): Promise<void> {
  const c = MAGE_FX.bolt
  const palette = tonePalette(tone)
  const tx = target.x
  const ty = targetChestY(target) + ((idx % 3) - 1) * 8
  playPfx(scene, 'arcaneSigil', fromX, fromY, { scale: c.sigilScale, speed: c.speed, depth: c.depth, palette })
  await flyMissile(scene, fromX, fromY, tx, ty, palette, {
    scale: c.scale, speed: c.speed, depth: c.depth, flyMs: c.flyMs, arc: c.arcs[idx % c.arcs.length], weave: c.weave, side: idx % 2 ? -1 : 1,
  })
  playPfx(scene, 'arcaneBurst', tx, ty, { scale: c.burstScale, speed: c.speed, depth: c.depth, palette })
}

/** ✴️ ศรแตกแขนง: a smaller missile splinters off the struck monster into the next one and pops there. Decoration only. */
export function arcaneForkFx(scene: Phaser.Scene, from: MageVfxTarget, to: MageVfxTarget, tone: 'base' | 'siphon' | 'starfall' = 'base') {
  const c = MAGE_FX.fork, b = MAGE_FX.bolt, palette = tonePalette(tone)
  const fx = from.x, fy = targetChestY(from), tx = to.x, ty = targetChestY(to)
  void flyMissile(scene, fx, fy, tx, ty, palette, { scale: c.scale, speed: b.speed, depth: b.depth, flyMs: c.flyMs, arc: c.arc }).then(() => {
    playPfx(scene, 'arcaneBurst', tx, ty, { scale: c.burstScale, speed: b.speed, depth: b.depth, palette })
  })
}

/** 🌀 คลื่น Flux: the lib's mana burst erupts at the Flux-marked monster, the others pop a rune burst a beat later. */
export function fluxBurstFx(scene: Phaser.Scene, origin: MageVfxTarget, others: MageVfxTarget[]) {
  const c = MAGE_FX.flux, b = MAGE_FX.bolt
  playPfx(scene, 'manaBurst', origin.x, origin.y, { scale: c.scale, speed: c.speed, depth: b.depth + 1 })
  others.forEach((o) => {
    if (o === origin) return
    scene.time.delayedCall(c.otherDelayMs, () => playPfx(scene, 'arcaneBurst', o.x, targetChestY(o), { scale: c.otherScale, speed: b.speed, depth: b.depth }))
  })
}

/** 🕯️ มนต์ถดถอย: a plum curse sigil snaps open on the monster's chest when Hex / Shred lands. */
export function hexSigilFx(scene: Phaser.Scene, target: MageVfxTarget) {
  playPfx(scene, 'arcaneSigil', target.x, targetChestY(target), { scale: MAGE_FX.hex.scale, speed: MAGE_FX.bolt.speed, depth: MAGE_FX.bolt.depth + 1, palette: HEX_PLUM })
}

/** ⏩ จังหวะเวท full charge: a big gold sigil flares round the Mage before the empowered barrage. */
export function tempoSigilFx(scene: Phaser.Scene, heroX: number, groundY: number) {
  const c = MAGE_FX.tempo
  playPfx(scene, 'arcaneSigil', heroX, groundY + c.yOff, { scale: c.scale, speed: 1.1, depth: MAGE_FX.bolt.depth, palette: STARFALL_GOLD })
}

/** 💧 สูบมานา / 🐍 งูเวท: emerald soul missiles fly back from the struck monsters into the Mage (the serpent ★ adds a sigil). */
export function siphonTetherFx(
  scene: Phaser.Scene,
  targets: MageVfxTarget[],
  heroX: number,
  groundY: number,
  isSnake = false,
) {
  if (!targets.length) return
  const c = MAGE_FX.siphon, b = MAGE_FX.bolt
  const destX = heroX
  const destY = groundY + MAGE_FX.barrier.yOff
  if (isSnake) playPfx(scene, 'arcaneSigil', destX, destY, { scale: c.snakeSigil, speed: 1.2, depth: c.depth, palette: SIPHON_EMERALD })
  targets.forEach((t, idx) => {
    void flyMissile(scene, t.x, targetChestY(t), destX, destY, SIPHON_EMERALD, {
      scale: isSnake ? c.snakeScale : c.scale, speed: b.speed, depth: c.depth, flyMs: c.orbSpeedMs + idx * 20, arc: c.arc * (idx % 2 ? -0.6 : 1),
    }).then(() => playPfx(scene, 'arcaneBurst', destX, destY, { scale: c.popScale, speed: b.speed, depth: c.depth, palette: SIPHON_EMERALD }))
  })
}

/** 🌠 crit shockwave: a gold missile leaps from the crit target to a neighbour and bursts. */
export function starfallShockFx(scene: Phaser.Scene, from: MageVfxTarget, to: MageVfxTarget) {
  const c = MAGE_FX.starfall, b = MAGE_FX.bolt
  const tx = to.x, ty = targetChestY(to)
  void flyMissile(scene, from.x, targetChestY(from), tx, ty, STARFALL_GOLD, { scale: 1.2, speed: b.speed, depth: c.depth, flyMs: c.shockMs, arc: -26 })
    .then(() => playPfx(scene, 'arcaneBurst', tx, ty, { scale: c.shockScale, speed: b.speed, depth: c.depth, palette: STARFALL_GOLD }))
}

/** 🌠 Branch B ★ ฝนดาราจักร: dims the backdrop and rains diagonal astral bolts onto targets. */
export function starfallBarrageFx(scene: Phaser.Scene, targets: MageVfxTarget[]) {
  if (!targets.length) return
  const c = MAGE_FX.starfall
  const cam = scene.cameras.main
  const dim = scene.add.rectangle(cam.centerX, cam.centerY, cam.width + 80, cam.height + 80, 0x05030e, 0).setDepth(c.dimDepth)
  scene.tweens.add({
    targets: dim,
    alpha: c.dimAlpha,
    duration: c.dimFadeMs,
    yoyo: true,
    hold: 260,
    onComplete: () => dim.destroy(),
  })

  targets.forEach((t, idx) => {
    const tx = t.x
    const ty = targetChestY(t)
    const sx = tx - 140
    const sy = ty - 220
    const ang = Math.atan2(ty - sy, tx - sx)
    const spr = loopPfx(scene, 'arcaneBolt', sx, sy, {
      scale: 1.55,
      speed: 1.5,
      depth: c.depth,
      palette: STARFALL_GOLD,
    })
    if (!spr) return
    spr.setRotation(ang)
    scene.tweens.add({
      targets: spr,
      x: tx,
      y: ty,
      duration: c.dropMs,
      delay: idx * 35,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (spr.active) spr.destroy()
        playPfx(scene, 'arcaneBurst', tx, ty, { scale: c.burstScale, speed: 1.5, depth: c.depth, palette: STARFALL_GOLD })
      },
    })
  })
}

/** 🔥 Skill 2 `mg_cinder`: erupting fire column + smoldering ground ember bed. */
export function cinderPillarFx(scene: Phaser.Scene, targetX: number, groundY: number) {
  const c = MAGE_FX.cinder
  playPfx(scene, 'cinderPillar', targetX, groundY, {
    scale: c.scale,
    speed: c.speed,
    depth: c.depth,
  })
  const bed = scene.add.ellipse(targetX, groundY - 2, 74, 14, 0xff5a28, 0.48).setDepth(c.depth - 1)
  scene.tweens.add({
    targets: bed,
    alpha: 0,
    scaleX: 1.15,
    duration: 1200,
    ease: 'Quad.easeOut',
    onComplete: () => bed.destroy(),
  })
}

/** ⚡ Skill 2 `mg_orb` ★: hovering golden lightning orb above the monster row. */
export function lightningOrbLoop(scene: Phaser.Scene, x: number, y: number): MageLoopHandle {
  const c = MAGE_FX.orbLoop
  const spr = loopPfx(scene, 'lightningOrb', x, y, {
    scale: c.scale,
    speed: c.speed,
    depth: c.depth,
  })
  const bob = spr
    ? scene.tweens.add({
        targets: spr,
        y: y - c.bobPx,
        duration: 540,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    : undefined
  return makeLoopHandle(scene, spr, bob)
}

/** ⚡ Skill 2 `mg_orb`: electric arc snapping from orb position down onto a struck monster. */
export function orbZapFx(scene: Phaser.Scene, orbX: number, orbY: number, target: MageVfxTarget) {
  const c = MAGE_FX.orbZap
  const tx = target.x
  const ty = targetChestY(target)
  const g = scene.add.graphics().setDepth(c.depth)
  const midX = (orbX + tx) * 0.5 + Phaser.Math.Between(-16, 16)
  const midY = (orbY + ty) * 0.5 + Phaser.Math.Between(-10, 10)
  g.lineStyle(3, 0xffe94a, 0.95)
  g.beginPath()
  g.moveTo(orbX, orbY)
  g.lineTo(midX, midY)
  g.lineTo(tx, ty)
  g.strokePath()
  g.lineStyle(1.5, 0xffffff, 0.95)
  g.beginPath()
  g.moveTo(orbX, orbY)
  g.lineTo(midX, midY)
  g.lineTo(tx, ty)
  g.strokePath()
  scene.tweens.add({
    targets: g,
    alpha: 0,
    duration: 160,
    onComplete: () => g.destroy(),
  })
  playPfx(scene, 'zapYellow', tx, target.y, { scale: c.scale, speed: c.speed, depth: c.depth })
}

/** ❄️ Skill 2 `mg_frostbomb`: frost crystal eruption (larger AoE burst on ★ time-bomb detonation). */
export function frostBombFx(scene: Phaser.Scene, x: number, groundY: number, isStarDetonate = false) {
  const c = MAGE_FX.frostBomb
  playPfx(scene, 'frostBomb', x, groundY, {
    scale: isStarDetonate ? c.starScale : c.scale,
    speed: c.speed,
    depth: c.depth,
  })
  if (isStarDetonate) {
    scene.cameras.main.flash(110, 159, 227, 255)
  }
}

/** ❄️ Skill 2 `mg_frostbomb` ★: pulsing delayed crystal core hovering for 1 turn before detonation. */
export function frostCoreLoop(scene: Phaser.Scene, x: number, groundY: number): MageLoopHandle {
  const c = MAGE_FX.frostCore
  const spr = loopPfx(scene, 'frostCore', x, groundY, {
    scale: c.scale,
    speed: c.speed,
    depth: c.depth,
  })
  const grow = spr
    ? scene.tweens.add({
        targets: spr,
        scale: c.scale * 1.18,
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    : undefined
  return makeLoopHandle(scene, spr, grow)
}

const FUSION_PALETTE: Record<MageFusionId, Palette> = {
  melt: VAPOR_ROSE,
  overload: OVERLOAD_PLASMA,
  superconduct: SUPERCONDUCT_CYAN,
  inferno_overcharge: CINDER_FIRE,
  tempest_overcharge: ORB_VOLT,
  absolute_zero: FROST_CRYSTAL,
}

/** ⚗️ 3x3 Elemental Fusion explosion matching the triggered reaction palette. */
export function fusionBurstFx(scene: Phaser.Scene, x: number, groundY: number, fusionId: MageFusionId) {
  const c = MAGE_FX.fusion
  playPfx(scene, 'elementalFusion', x, groundY, {
    scale: c.scale,
    speed: c.speed,
    depth: c.depth,
    palette: FUSION_PALETTE[fusionId],
  })
}

/** 🌌 High Wizard Event Horizon: dims backdrop, spins black-void singularity, shakes camera on slam. */
export function eventHorizonFx(scene: Phaser.Scene, x: number, groundY: number) {
  const c = MAGE_FX.horizon
  const cam = scene.cameras.main
  const dim = scene.add.rectangle(cam.centerX, cam.centerY, cam.width + 80, cam.height + 80, 0x05020e, 0).setDepth(c.dimDepth)
  scene.tweens.add({
    targets: dim,
    alpha: c.dimAlpha,
    duration: 160,
    yoyo: true,
    hold: 460,
    onComplete: () => dim.destroy(),
  })
  playPfx(scene, 'eventHorizon', x, groundY, {
    scale: c.scale,
    speed: c.speed,
    depth: c.depth,
  })
  scene.cameras.main.shake(260, 0.015)
}

const REACTION_PALETTE: Record<ProfReaction, Palette> = {
  vaporize: VAPOR_ROSE,
  overload: OVERLOAD_PLASMA,
  superconduct: SUPERCONDUCT_CYAN,
}

/** 🎓 Professor elemental reaction sigil or Trinity Convergence prism. */
export function profReactionFx(scene: Phaser.Scene, x: number, y: number, kind: ProfReaction | 'convergence') {
  const c = MAGE_FX.reaction
  if (kind === 'convergence') {
    playPfx(scene, 'profConvergence', x, y, {
      scale: c.convScale,
      speed: c.speed,
      depth: c.depth,
    })
    return
  }
  playPfx(scene, 'profReaction', x, y, {
    scale: c.scale,
    speed: c.speed,
    depth: c.depth,
    palette: REACTION_PALETTE[kind],
  })
}

export { ZAP_YELLOW }
