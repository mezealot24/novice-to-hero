// 🔥 Cinder Pillar (Skill 2: mg_cinder): rising pixel fire column from a glowing ember bed at ground y = 0.
import { Lights, P, Particles, Rng, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { CINDER_FIRE } from './_pal'

export interface CinderPillarOpts {
  palette?: string[]
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  disc(cx: number, cy: number, r: number, c: number, a: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
  glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k?: number): void
}

export const meta = {
  name: 'Cinder pillar',
  desc: 'A searing fire column erupts from a glowing ember floor bed with rising cinder sparks.',
  tags: ['mage', 'fire', 'pillar', 'primer', 'one-shot'],
  size: [104, 148] as number[],
  origin: [52, 136] as number[],
  duration: 0.65,
  loop: false,
  fps: 20,
  bg: 'dark',
  options: { palette: CINDER_FIRE, seed: 31 },
}

export function create(o: CinderPillarOpts = {}) {
  const C = fit(o.palette ?? CINDER_FIRE, 8) as number[]
  const R = new Rng(o.seed ?? 31)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => 2, sparks: [C[7], C[6], C[5], C[4]] })

  for (let i = 0; i < 28; i++) {
    ps.spawn(
      P.SPARK,
      R.range(-16, 16),
      -R.range(2, 20),
      R.range(-36, 36),
      -R.range(85, 195),
      R.range(0.18, 0.36),
      i % 4 === 0 ? WHITE : C[6],
      1,
      0.04 + R.range(0, 0.14),
    )
  }
  lights.add(0, -34, 48, C[4], 0.75, 0.38)
  let t = 0

  return {
    update(dt: number) {
      t += dt
      ps.update(dt)
      lights.update(dt)
    },
    draw(p: Painter) {
      const rise = ease.outExpo(seg(t, 0, 0.16))
      const fade = 1 - smooth(0.32, 0.62, t)
      if (fade > 0.02) {
        // glowing ember bed along the floor
        const bedRx = 28 * (0.4 + 0.6 * rise)
        for (let k = -2; k <= 2; k++) {
          p.disc(k * 9, -2, 10 - Math.abs(k) * 1.5, k === 0 ? C[5] : C[3], fade * 0.55)
        }
        for (let x = -bedRx; x <= bedRx; x += 2) {
          p.dot(x, -1, Math.abs(x) < 10 ? C[6] : C[4], fade * 0.9)
        }

        // blazing fire column
        const colH = 112 * rise
        for (let y = 0; y <= colH; y += 2) {
          const u = y / Math.max(1, colH)
          const sway = Math.sin(u * 8 - t * 24) * (2.5 + u * 3)
          const halfW = (17 * (1 - u * 0.65) + 3 * Math.sin(u * 14 - t * 30)) * (0.55 + 0.45 * fade)
          for (let x = -Math.ceil(halfW); x <= Math.ceil(halfW); x++) {
            const v = Math.abs(x) / Math.max(1, halfW)
            const c = v < 0.28 && u < 0.7 ? C[7] : v < 0.58 ? C[5] : v < 0.85 ? C[4] : C[2]
            p.dot(x + sway, -y, c, fade * (1 - u * 0.42))
          }
        }
        p.glowLine(0, -4, 0, -colH * 0.85, 16, C[4], 0.42 * fade)
        p.glow(0, -10, 30, C[5], 0.35 * fade)
      }
      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
