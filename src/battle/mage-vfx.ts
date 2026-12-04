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
  /** Skill 2 Primers cast flow: sigil at the staff tip, then the element travels to where it lands. */
  s2: {
    staffDx: 44, staffDy: -70, // staff tip relative to the hero's feet
    sigilScale: 1.5, sigilSpeed: 1.3, depth: 9004,
    leadMs: 170, // the sigil opens this long before the element leaves the staff
    fireballScale: 0.9, fireballSpeed: 1.6, fireballMs: 190, fireballArc: 26,
    orbRiseMs: 230, orbFadeMs: 260,
    lobMs: 300, lobArc: 70,
  },
  /** Primer ring under a primed monster (loop) + its pop when the Primer triggers / is consumed. */
  primer: { scale: 1.6, speed: 1.1, popScale: 1.7, popSpeed: 1.3, alpha: 0.95, popGapMs: 450 },
  /** Elemental wards on the hero (passives). */
  ward: { scale: 1.45, speed: 1.1, depth: 9001, loopAlpha: 1, flareScale: 1.5, flareSpeed: 1.4, lashMs: 150 },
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


// ===================== Skill 2 Primers: cast flow =====================

export type S2Element = 'fire' | 'volt' | 'frost'
const SIGIL_ID = { fire: 'sigilFire', volt: 'sigilVolt', frost: 'sigilFrost' } as const
const ELEM_HEX = { fire: 0xff7a3c, volt: 0xffe94a, frost: 0x9fe3ff } as const

/** Staff tip of the hero standing at (heroX, groundY). */
export function staffTip(heroX: number, groundY: number) {
  return { x: heroX + MAGE_FX.s2.staffDx, y: groundY + MAGE_FX.s2.staffDy }
}

/** Opens the element's casting sigil at the staff tip. Resolves after MAGE_FX.s2.leadMs (the element leaves then). */
export function s2CastSigilFx(scene: Phaser.Scene, heroX: number, groundY: number, el: S2Element): Promise<void> {
  const c = MAGE_FX.s2
  const tip = staffTip(heroX, groundY)
  playPfx(scene, SIGIL_ID[el], tip.x, tip.y, { scale: c.sigilScale, speed: c.sigilSpeed, depth: c.depth })
  const glow = scene.add.circle(tip.x, tip.y, 6, ELEM_HEX[el], 0.9).setDepth(c.depth + 1).setBlendMode(Phaser.BlendModes.ADD)
  scene.tweens.add({ targets: glow, scale: 2.6, alpha: 0, duration: c.leadMs + 120, ease: 'Quad.easeOut', onComplete: () => glow.destroy() })
  return new Promise((r) => scene.time.delayedCall(c.leadMs, r))
}

/** 🔥 mg_cinder: a fireball arcs from the staff to the target's feet; resolves on landing (the pillar erupts there). */
export function s2FireballFx(scene: Phaser.Scene, heroX: number, groundY: number, targetX: number, delayMs = 0): Promise<void> {
  const c = MAGE_FX.s2
  const from = staffTip(heroX, groundY)
  return new Promise((resolve) => {
    scene.time.delayedCall(delayMs, () => {
      const spr = loopPfx(scene, 'fireball', from.x, from.y, { scale: c.fireballScale, speed: c.fireballSpeed, depth: c.depth })
      if (!spr) return resolve()
      const toY = groundY - 14
      const st = { u: 0 }
      let px = from.x, py = from.y
      scene.tweens.add({
        targets: st, u: 1, duration: c.fireballMs, ease: 'Quad.easeIn',
        onUpdate: () => {
          const u = st.u
          const x = from.x + (targetX - from.x) * u
          const y = from.y + (toY - from.y) * u - Math.sin(u * Math.PI) * c.fireballArc
          spr.setPosition(x, y).setRotation(Math.atan2(y - py, x - px))
          px = x; py = y
        },
        onComplete: () => { spr.destroy(); resolve() },
      })
    })
  })
}

/** ⚡ mg_orb: the Lightning Orb leaves the staff and rises to where it zaps from. Call the handle's stop() after the zaps. */
export function s2OrbRiseFx(scene: Phaser.Scene, heroX: number, groundY: number, orbX: number, orbY: number): { ready: Promise<void>; stop(): void } {
  const c = MAGE_FX.s2, L = MAGE_FX.orbLoop
  const from = staffTip(heroX, groundY)
  const spr = loopPfx(scene, 'lightningOrb', from.x, from.y, { scale: L.scale * 0.5, speed: L.speed, depth: L.depth })
  if (!spr) return { ready: Promise.resolve(), stop() {} }
  const ready = new Promise<void>((r) => {
    scene.tweens.add({ targets: spr, x: orbX, y: orbY, scale: L.scale, duration: c.orbRiseMs, ease: 'Cubic.easeOut', onComplete: () => r() })
  })
  return {
    ready,
    stop() {
      if (!spr.active) return
      scene.tweens.killTweensOf(spr)
      scene.tweens.add({ targets: spr, alpha: 0, scale: L.scale * 0.4, duration: c.orbFadeMs, ease: 'Quad.easeIn', onComplete: () => spr.destroy() })
    },
  }
}

/** ❄️ mg_frostbomb: a frost crystal is lobbed from the staff and lands at (x, groundY); resolves on landing. */
export function s2FrostLobFx(scene: Phaser.Scene, heroX: number, groundY: number, x: number): Promise<void> {
  const c = MAGE_FX.s2, F = MAGE_FX.frostCore
  const from = staffTip(heroX, groundY)
  // frostCore's origin is its floor point: offset so the crystal itself sits on the flight path
  const lift = 60
  const spr = loopPfx(scene, 'frostCore', from.x, from.y + lift, { scale: F.scale * 0.85, speed: F.speed, depth: c.depth })
  if (!spr) return Promise.resolve()
  const st = { u: 0 }
  return new Promise((resolve) => {
    scene.tweens.add({
      targets: st, u: 1, duration: c.lobMs, ease: 'Sine.easeIn',
      onUpdate: () => {
        const u = st.u
        spr.setPosition(from.x + (x - from.x) * u, from.y + (groundY - 20 - from.y) * u - Math.sin(u * Math.PI) * c.lobArc + lift * (1 - u * 0.4))
        spr.setRotation(u * 3)
      },
      onComplete: () => { spr.destroy(); resolve() },
    })
  })
}

// ===================== Skill 2 Primers: mark on the monster =====================

export type PrimerFxKind = 'ember' | 'conductive' | 'frost'
const MARK_ID = { ember: 'primerEmber', conductive: 'primerVolt', frost: 'primerFrost' } as const
const POP_ID = { ember: 'primerPopEmber', conductive: 'primerPopVolt', frost: 'primerPopFrost' } as const

/** Something with a position and a depth that the mark follows (the monster sprite). */
export interface MageFollowTarget { x: number; y: number; depth: number; active: boolean }

export interface PrimerMarkHandle extends MageLoopHandle { kind: PrimerFxKind }

/** Ground ring under a primed monster; follows its sprite every frame and removes itself when the sprite goes. */
export function primerMarkLoop(scene: Phaser.Scene, target: MageFollowTarget, kind: PrimerFxKind): PrimerMarkHandle {
  const c = MAGE_FX.primer
  const spr = loopPfx(scene, MARK_ID[kind], target.x, target.y, { scale: c.scale, speed: c.speed, depth: target.depth - 0.5, alpha: c.alpha })
  const follow = () => {
    if (!spr || !spr.active) return
    if (!target.active) { handle.stop(); return }
    spr.setPosition(target.x, target.y).setDepth(target.depth - 0.5)
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, follow)
  if (spr) { spr.setScale(c.scale * 0.3); scene.tweens.add({ targets: spr, scale: c.scale, duration: 160, ease: 'Back.easeOut' }) }
  let stopped = false
  const handle: PrimerMarkHandle = {
    kind,
    stop() {
      if (stopped) return
      stopped = true
      scene.events.off(Phaser.Scenes.Events.UPDATE, follow)
      if (spr && spr.active) { scene.tweens.killTweensOf(spr); spr.destroy() }
    },
  }
  return handle
}

/** The Primer just did something (applied / retaliated / gave Mana / amplified / was consumed): its ring flares. */
export function primerPopFx(scene: Phaser.Scene, x: number, groundY: number, kind: PrimerFxKind) {
  const c = MAGE_FX.primer
  playPfx(scene, POP_ID[kind], x, groundY, { scale: c.popScale, speed: c.popSpeed, depth: MAGE_FX.s2.depth })
}

/** ⚡ Conductive crit: a Mana mote flies from the monster back to the hero's staff. */
export function conductiveManaFx(scene: Phaser.Scene, from: MageVfxTarget, heroX: number, groundY: number) {
  const tip = staffTip(heroX, groundY)
  const m = scene.add.circle(from.x, targetChestY(from), 5, 0x7fd7ff, 1).setDepth(MAGE_FX.s2.depth + 1).setBlendMode(Phaser.BlendModes.ADD)
  scene.tweens.add({ targets: m, x: tip.x, y: tip.y, scale: 0.5, duration: 320, ease: 'Cubic.easeIn', onComplete: () => m.destroy() })
}

// ===================== Elemental wards on the hero =====================

export type WardFxKind = 'static' | 'molten' | 'glacial'
const WARD_ID = { static: 'wardStatic', molten: 'wardMolten', glacial: 'wardGlacial' } as const
const FLARE_ID = { static: 'wardFlareStatic', molten: 'wardFlareMolten', glacial: 'wardFlareGlacial' } as const

/**
 * A ward that shows while isOn() holds (polled every frame, so no call site has to track shield / rank changes).
 * glacial: the shell crystallises (raise) when it turns on and shatters when it turns off.
 */
export function elementWardLoop(scene: Phaser.Scene, heroX: number, groundY: number, kind: WardFxKind, isOn: () => boolean): MageLoopHandle {
  const c = MAGE_FX.ward
  let spr: Phaser.GameObjects.Sprite | undefined
  let on = false
  const tick = () => {
    const want = isOn()
    if (want === on) return
    on = want
    if (want) {
      spr = loopPfx(scene, WARD_ID[kind], heroX, groundY, { scale: c.scale, speed: c.speed, depth: c.depth, alpha: c.loopAlpha })
      if (kind === 'glacial') playPfx(scene, 'wardGlacialRaise', heroX, groundY, { scale: c.scale, speed: c.speed, depth: c.depth + 1 })
    } else {
      if (spr && spr.active) spr.destroy()
      spr = undefined
      if (kind === 'glacial') playPfx(scene, 'wardGlacialShatter', heroX, groundY, { scale: c.scale, speed: c.speed, depth: c.depth + 1 })
    }
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick)
  tick()
  let stopped = false
  return {
    stop() {
      if (stopped) return
      stopped = true
      scene.events.off(Phaser.Scenes.Events.UPDATE, tick)
      if (spr && spr.active) spr.destroy()
      spr = undefined
    },
  }
}

/** The ward fires back: a flare on the hero + an element lash from the hero to the attacker. */
export function wardRetaliateFx(scene: Phaser.Scene, heroX: number, groundY: number, kind: WardFxKind, target?: MageVfxTarget) {
  const c = MAGE_FX.ward
  playPfx(scene, FLARE_ID[kind], heroX, groundY, { scale: c.flareScale, speed: c.flareSpeed, depth: c.depth + 1 })
  if (!target || kind === 'glacial') return
  const sx = heroX + 10, sy = groundY - 44
  const tx = target.x, ty = targetChestY(target)
  const g = scene.add.graphics().setDepth(c.depth + 2)
  const col = kind === 'static' ? 0xffe94a : 0xff7a3c
  const n = 6
  const pts: number[][] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const jit = i === 0 || i === n ? 0 : kind === 'static' ? Phaser.Math.Between(-12, 12) : Math.sin(u * Math.PI) * -18
    pts.push([sx + (tx - sx) * u, sy + (ty - sy) * u + jit])
  }
  const stroke = (w: number, color: number, a: number) => {
    g.lineStyle(w, color, a)
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1])
    g.strokePath()
  }
  stroke(kind === 'static' ? 3 : 5, col, 0.9)
  stroke(kind === 'static' ? 1.5 : 2, 0xffffff, 0.9)
  scene.tweens.add({ targets: g, alpha: 0, duration: c.lashMs + 80, ease: 'Quad.easeIn', onComplete: () => g.destroy() })
}

/** 🔥 Flame Ward / ❄️ re-raise etc.: a quick flare of the ward on the hero, no lash. */
export function wardFlareFx(scene: Phaser.Scene, heroX: number, groundY: number, kind: WardFxKind) {
  wardRetaliateFx(scene, heroX, groundY, kind)
}
