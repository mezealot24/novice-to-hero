// 🌌 High Wizard Event Horizon (docs/design/mage-rework-v1.md §5):
// Black-void singularity with violet-gold accretion disc pulling particles inward, followed by a gravity slam wave.
import { Lights, P, Particles, Rng, TAU, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { VOID_HORIZON } from './_pal'

export interface EventHorizonOpts {
  palette?: string[]
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  circle(cx: number, cy: number, r: number, c: number, a?: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
  glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k?: number): void
  ring(cx: number, cy: number, r: number, w: number, c: number, a?: number): void
}

export const meta = {
  name: 'Event horizon',
  desc: 'Swirling black-void singularity with gold accretion rim that pulls particles inward then crushes the ground.',
  tags: ['mage', 'highwizard', 'gravity', 'void', 'ultimate', 'one-shot'],
  size: [264, 176] as number[],
  origin: [132, 148] as number[],
  duration: 0.95,
  loop: false,
  fps: 20,
  bg: 'dark',
  options: { palette: VOID_HORIZON, seed: 89 },
}

const SLAM_T = 0.54
const CY = -64

export function create(o: EventHorizonOpts = {}) {
  const C = fit(o.palette ?? VOID_HORIZON, 8) as number[]
  const R = new Rng(o.seed ?? 89)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => 2, sparks: [C[7], C[6], C[5], C[4]] })

  // inward-drawn sparks before collapse
  for (let i = 0; i < 24; i++) {
    const a = R.range(0, TAU), dist = R.range(48, 92)
    const sx = Math.cos(a) * dist, sy = CY + Math.sin(a) * dist * 0.48
    ps.spawn(P.SPARK, sx, sy, -sx * 2.2, -sy * 2.2 + CY * 2.2, R.range(0.18, 0.34), i % 3 === 0 ? C[6] : C[4], 1, R.range(0.04, 0.25))
  }
  // gravity slam shock sparks
  for (let i = 0; i < 32; i++) {
    const a = R.range(0, TAU), sp = R.range(80, 190)
    ps.spawn(P.SPARK, R.range(-8, 8), -4, Math.cos(a) * sp, Math.sin(a) * sp * 0.32 - 30, R.range(0.16, 0.3), i % 4 === 0 ? WHITE : C[6], 1, SLAM_T + R.range(0, 0.04))
  }
  lights.add(0, CY, 76, C[4], 0.7, 0.5)
  let t = 0, slammed = false

  return {
    update(dt: number) {
      t += dt
      if (!slammed && t >= SLAM_T) {
        slammed = true
        lights.add(0, -10, 82, C[6], 0.9, 0.32)
      }
      ps.update(dt)
      lights.update(dt)
    },
    draw(p: Painter) {
      const open = ease.outBack(seg(t, 0, 0.14))
      const close = 1 - smooth(SLAM_T + 0.05, SLAM_T + 0.26, t)
      const coreScale = open * close

      if (coreScale > 0.02) {
        const pull = 1 - 0.55 * ease.inCubic(seg(t, 0.15, SLAM_T))
        // accretion disc ellipses
        for (let r = 0; r < 3; r++) {
          const rx = (68 - r * 14) * coreScale * pull
          const ry = rx * 0.3
          const spin = t * (8 + r * 3)
          for (let i = 0; i < 72; i++) {
            const th = (i / 72) * TAU + spin
            const c = i % 5 === 0 ? C[6] : r === 0 ? C[4] : C[5]
            p.dot(Math.cos(th) * rx, CY + Math.sin(th) * ry, c, coreScale * (0.65 + 0.3 * Math.sin(th)))
          }
        }
        // black-void core + gold photon ring
        const rCore = 15 * coreScale * (t > SLAM_T ? 1.3 : 1)
        p.circle(0, CY, rCore, C[0], 0.98)
        p.ring(0, CY, rCore + 2, 2, C[6], coreScale * 0.95)
        p.glow(0, CY, rCore + 18, C[4], 0.38 * coreScale)
      }

      // downward gravity crush + ground shock ring at SLAM_T
      const slam = seg(t, SLAM_T - 0.02, SLAM_T + 0.03) * (1 - smooth(SLAM_T + 0.1, 0.9, t))
      if (slam > 0.02) {
        p.glowLine(0, CY, 0, -2, 14, C[5], 0.7 * slam)
        p.glowLine(0, CY, 0, -2, 4, C[6], 0.9 * slam)
      }
      const rk = ease.outQuart(seg(t, SLAM_T, 0.92)), rf = 1 - smooth(SLAM_T + 0.12, 0.92, t)
      if (rk > 0 && rf > 0.02) {
        const rx = 18 + 104 * rk
        for (let i = 0; i < 120; i++) {
          const th = (i / 120) * TAU
          p.dot(Math.cos(th) * rx, -2 + Math.sin(th) * rx * 0.22, i % 4 === 0 ? C[6] : C[4], rf)
        }
        p.ring(0, -14, 16 + 70 * rk, 2, C[5], rf * 0.5)
      }

      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
