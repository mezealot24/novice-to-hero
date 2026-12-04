// ✨ ศรมนต์ (Arcane Barrage): a magic missile in flight, point at (0, 0) = the orb's centre, flying right.
// A round arcane orb (white heart, three sparks turning round it) trailing a twisting ribbon that shows its bright
// face and dark back by turns, with star motes shed behind. Head, ribbon and sparks follow pixelfx's
// projectiles/magic-missile (its motes and stars after Sprite Fusion's open-source
// energy bolt, https://www.spritefusion.com/pixel-art-vfx/energy, MIT License, Copyright (c) 2026 Hugo Duprez).
// Supports palette variants: ARCANE_VIOLET (base), SIPHON_EMERALD (branch A), STARFALL_GOLD (branch B).
import { Rng, TAU, WHITE, cycle, fit } from '../../../vendor/pixelfx/core/index.js'
import { ARCANE_VIOLET } from './_pal'
import type { MagePainter } from './_painter'

export interface ArcaneBoltOpts {
  palette?: string[]
  seed?: number
}

const D = 0.3, TAIL = 44

export const meta = {
  name: 'Arcane magic missile',
  desc: 'A round arcane orb with sparks turning round it, trailing a twisting ribbon and star motes (after pixelfx magic-missile).',
  tags: ['mage', 'arcane', 'projectile', 'missile', 'directional', 'loop'],
  size: [80, 40] as number[],
  origin: [62, 20] as number[],
  duration: D,
  loop: true,
  fps: 30,
  bg: 'dark',
  options: { palette: ARCANE_VIOLET, seed: 13 },
}

export function draw(p: MagePainter, t: number, o: ArcaneBoltOpts): void {
  const C = fit(o.palette ?? ARCANE_VIOLET, 8) as number[]
  const ph = t / D, seed = o.seed ?? 13
  const bx = -2 // where the orb meets the ribbon

  // the light it throws
  p.glowLine(-TAIL * 0.7, 0, 0, 0, 6, C[4], 0.16)
  p.glow(-3, 0, 11, C[4], 0.2)

  // the twisting ribbon: a strip whose width swings through zero as it turns, bright face / dark back by turns,
  // a gentle wave along it, thinning and dithering out towards the tail
  for (let d = 0; d < TAIL; d += 0.5) {
    const u = d / TAIL, x = bx - d
    const tw = Math.sin(d * 0.15 - ph * TAU * 2), face = tw > 0
    const w = (3.4 * (1 - u) ** 0.8) * Math.abs(tw) + 0.5
    const cy = Math.sin(d * 0.11 - ph * TAU) * 2.2 * u
    const k = (1 - u) ** 1.1
    if (k < 0.04) continue
    for (let s = -w; s <= w; s += 0.5) {
      const edge = Math.abs(s) > w - 0.8
      const c = face ? (edge ? C[6] : u < 0.3 ? C[6] : C[5]) : edge ? C[4] : C[2]
      p.dot(x, cy + s, c, k > 0.4 ? 1 : k / 0.4)
    }
    if (u < 0.12) p.dot(x, cy, WHITE, 1)
  }

  // star motes shed off the ribbon, drifting out and twinkling away
  cycle(t, D, 7, seed, (g: Rng) => g.range(0.12, 0.22), (age: number, life: number, r: Rng) => {
    const u = age / life
    const x = bx - r.range(2, 30) - u * 10
    const y = r.sign() * (r.range(1, 4) + u * r.range(4, 9))
    const c = u < 0.35 ? WHITE : C[6]
    p.dot(x, y, c, 1 - u)
    if (r.chance(0.4) && u < 0.6) {
      p.dot(x + 1, y, C[5], 1 - u); p.dot(x - 1, y, C[5], 1 - u); p.dot(x, y + 1, C[5], 1 - u); p.dot(x, y - 1, C[5], 1 - u)
    }
  })

  // the head, as pixelfx's magic missile draws it: a round orb (dark rim, bright body, white heart up-left),
  // three sparks turning round it on a squashed ring, a wide soft glow and a tight bright one
  const r = 4
  p.glow(0, 0, 16, C[4], 0.5)
  p.circle(0, 0, r + 1.4, C[3])
  p.circle(0, 0, r + 0.4, C[5])
  p.circle(-0.4, -0.4, r * 0.55, WHITE)
  for (let i = 0; i < 3; i++) {
    const a = ph * TAU * 2 + (i * TAU) / 3
    p.dot(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3) * 0.6, i ? C[6] : WHITE)
  }
  p.glow(0, 0, 6, C[6], 0.45)
}
