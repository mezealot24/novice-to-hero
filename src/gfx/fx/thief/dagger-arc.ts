// Thief basic hit Double Slash (ฟันคู่): one wide, flat horizontal crescent swept from behind the hero round to the front,
// like a dagger cut seen from slightly above (a ring around the waist). A darker afterimage rides just outside it and a
// few sparks fly off the leading end. One cut per effect: BattleScene plays it once per slash (the 2nd one flipped).
import { Lights, P, Particles, Rng, WHITE, fit } from '../../../vendor/pixelfx/core/index.js'
import { type Blade, type PainterLike, drawBlade } from './_blade'
import { THIEF_STEEL } from './dagger-cross'

export interface DaggerArcOpts {
  palette?: string[]
  seed?: number
}

export const meta = {
  name: 'Dagger arc',
  desc: 'A wide flat horizontal crescent swept from back to front with a dark afterimage and sparks off the leading end.',
  tags: ['thief', 'dagger', 'slash', 'horizontal', 'one-shot'],
  size: [176, 72] as number[],
  origin: [88, 36] as number[],
  duration: 0.36,
  loop: false,
  fps: 20,
  bg: 'dark',
  options: { palette: THIEF_STEEL, seed: 11 },
}

// back-high -> bowed low through the front -> forward: the near half of a flat ellipse
const CUT: Blade = { a: [-78, -10], c: [-4, 40], b: [80, -6], w: 9, t0: 0, reveal: 0.06, hold: 0.05, life: 0.2 }
const GHOST: Blade = { a: [-74, -14], c: [-6, 46], b: [76, -12], w: 12, t0: 0.02, reveal: 0.07, hold: 0.03, life: 0.2 }

export function create(o: DaggerArcOpts = {}) {
  const C = fit(o.palette ?? THIEF_STEEL, 8)
  const R = new Rng(o.seed ?? 11)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => Infinity, sparks: [C[7], C[6], C[5], C[3]] })
  for (let i = 0; i < 10; i++) {
    const sp = R.range(60, 150), a = R.range(-0.9, 0.5)
    ps.spawn(P.SPARK, CUT.b[0] * 0.92, CUT.b[1] + R.range(-3, 3), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.1, 0.2), WHITE, 1, CUT.reveal * 0.85 + R.range(0, 0.03))
  }
  lights.add(40, 4, 44, C[4], 0.35, 0.16)
  let t = 0
  return {
    update(dt: number) {
      t += dt
      ps.update(dt)
      lights.update(dt)
    },
    draw(p: PainterLike) {
      drawBlade(p, GHOST, t, C, { ghost: true, alpha: 0.7 })
      drawBlade(p, CUT, t, C)
      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
