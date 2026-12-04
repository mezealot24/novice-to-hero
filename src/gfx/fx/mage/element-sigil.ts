// 🔥⚡❄️ Element sigil (Skill 2 Primers cast tell): a front-facing casting circle that snaps open at the staff tip,
// with the element's glyph in the middle (flame / bolt / snowflake), a rotating rune ring and a spark spray.
// One palette per element (CINDER_FIRE / ORB_VOLT / FROST_CRYSTAL); `glyph` picks the shape.
import { Lights, P, Particles, Rng, TAU, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { CINDER_FIRE } from './_pal'

export type SigilGlyph = 'fire' | 'volt' | 'frost'

export interface ElementSigilOpts {
  palette?: string[]
  glyph?: SigilGlyph
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  poly(pts: number[][], c: number, a?: number): void
  ring(cx: number, cy: number, r: number, w: number, c: number, a?: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
}

export const meta = {
  name: 'Element sigil',
  desc: 'Front-facing casting circle with a flame, bolt or snowflake glyph, rotating runes and a spark spray.',
  tags: ['mage', 'sigil', 'cast', 'primer', 'one-shot'],
  size: [96, 96] as number[],
  origin: [48, 48] as number[],
  duration: 0.55,
  loop: false,
  fps: 20,
  bg: 'dark',
  options: { palette: CINDER_FIRE, glyph: 'fire', seed: 7 },
}

/** Glyph outline in a unit box (radius ~1), drawn as line segments. */
function glyphLines(g: SigilGlyph): number[][][] {
  if (g === 'volt') return [[[-0.25, -0.95], [0.3, -0.15]], [[0.3, -0.15], [-0.2, 0.05]], [[-0.2, 0.05], [0.25, 0.95]]]
  if (g === 'frost') {
    const out: number[][][] = []
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a)
      out.push([[0, 0], [ca * 0.95, sa * 0.95]])
      const bx = ca * 0.55, by = sa * 0.55
      out.push([[bx, by], [bx + Math.cos(a + 0.7) * 0.3, by + Math.sin(a + 0.7) * 0.3]])
      out.push([[bx, by], [bx + Math.cos(a - 0.7) * 0.3, by + Math.sin(a - 0.7) * 0.3]])
    }
    return out
  }
  // fire: three tongues rising from a bowl
  return [
    [[-0.6, 0.6], [-0.75, -0.1]], [[-0.75, -0.1], [-0.35, 0.15]], [[-0.35, 0.15], [-0.15, -0.95]],
    [[-0.15, -0.95], [0.2, -0.2]], [[0.2, -0.2], [0.45, -0.55]], [[0.45, -0.55], [0.7, 0.6]], [[-0.6, 0.6], [0.7, 0.6]],
  ]
}

export function create(o: ElementSigilOpts = {}) {
  const C = fit(o.palette ?? CINDER_FIRE, 8) as number[]
  const glyph: SigilGlyph = o.glyph ?? 'fire'
  const R = new Rng(o.seed ?? 7)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => Infinity, sparks: [C[7], C[6], C[5], C[4]] })
  for (let i = 0; i < 18; i++) {
    const a = R.range(0, TAU), sp = R.range(50, 120)
    const vy = glyph === 'fire' ? -R.range(20, 70) : 0 // fire sparks drift up
    ps.spawn(P.SPARK, Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * sp, Math.sin(a) * sp + vy, R.range(0.14, 0.3), i % 5 === 0 ? WHITE : C[6], 1, 0.12 + R.range(0, 0.12))
  }
  lights.add(0, 0, 44, C[5], 0.6, 0.3)
  const lines = glyphLines(glyph)
  let t = 0

  return {
    update(dt: number) {
      t += dt
      ps.update(dt)
      lights.update(dt)
    },
    draw(p: Painter) {
      const open = ease.outBack(seg(t, 0, 0.16))
      const fade = 1 - smooth(0.32, 0.55, t)
      if (fade > 0.02 && open > 0) {
        const r = 30 * open
        p.glow(0, 0, 30, C[4], 0.3 * fade)
        p.ring(0, 0, r, 2, C[5], fade * 0.95)
        p.ring(0, 0, r * 0.72, 1, C[4], fade * 0.75)
        // rotating rune ticks between the two rings
        const rot = t * 5
        for (let i = 0; i < 8; i++) {
          const a = rot + (i / 8) * TAU, rr = r * 0.86
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr
          p.dot(x, y, i % 2 ? C[7] : C[6], fade)
          p.dot(x + Math.cos(a + Math.PI / 2), y + Math.sin(a + Math.PI / 2), C[5], fade * 0.8)
        }
        // element glyph: draws in, then burns white
        const draw = ease.outCubic(seg(t, 0.06, 0.24))
        const gs = r * 0.55, hot = 1 - smooth(0.14, 0.3, t)
        for (const [[x0, y0], [x1, y1]] of lines) {
          const xe = x0 + (x1 - x0) * draw, ye = y0 + (y1 - y0) * draw
          p.line(x0 * gs, y0 * gs, xe * gs, ye * gs, hot > 0.5 ? WHITE : C[7], fade)
          p.line(x0 * gs + 1, y0 * gs, xe * gs + 1, ye * gs, C[5], fade * 0.7)
        }
        // outward shock ring at the snap
        const sk = ease.outQuart(seg(t, 0.1, 0.4)), sf = 1 - smooth(0.2, 0.42, t)
        if (sf > 0.02) p.ring(0, 0, 30 + 16 * sk, 1, C[6], sf * 0.6)
      }
      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
