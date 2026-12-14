import Phaser from 'phaser'
import { TILE } from '../data/game-data'

// Placeholder art drawn in code: no image files to load, and nothing borrowed from RO.
// Swap any key here for a real sprite sheet later; the game only refers to texture keys.

import { drawD7 } from './tex/d7'
import { drawD8 } from './tex/d8'
import { drawD9 } from './tex/d9'
import { drawD10 } from './tex/d10'
import { drawD11 } from './tex/d11'
import { drawD12 } from './tex/d12'
import { drawD13 } from './tex/d13'
import { drawD14 } from './tex/d14'

type G = Phaser.GameObjects.Graphics
/** v78 D7-D10 packs (gfx/tex/dN.ts): draw one texture under `key`, w x h px. */
export type MakeFn = (key: string, w: number, h: number, draw: (g: G) => void) => void
/** Two round eyes at (x1, y) and (x2, y). */
export type EyesFn = (g: G, x1: number, x2: number, y: number, c?: number, r?: number) => G

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false)
  draw(g)
  g.generateTexture(key, w, h)
  g.destroy()
}

// tiny seeded rng so the floor looks the same every run
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

export function makeTextures(scene: Phaser.Scene) {
  // --- floor: 4 grass variants
  for (let v = 0; v < 4; v++) {
    const r = rng(11 + v * 97)
    make(scene, `grass${v}`, TILE, TILE, (g) => {
      g.fillStyle(v % 2 ? 0x4f8a4b : 0x52904d).fillRect(0, 0, TILE, TILE)
      for (let i = 0; i < 9; i++) {
        const x = r() * TILE, y = r() * TILE
        g.fillStyle(r() > 0.5 ? 0x5fa257 : 0x447a40).fillRect(x, y, 2, 5)
      }
      if (v === 3) { g.fillStyle(0xf4e6c8).fillCircle(14, 30, 2.5); g.fillStyle(0xf2b84b).fillCircle(14, 30, 1) }
    })
  }

  // --- wall: mossy stone block
  make(scene, 'wall', TILE, TILE, (g) => {
    g.fillStyle(0x2c3150).fillRect(0, 0, TILE, TILE)
    g.fillStyle(0x3b4268).fillRect(2, 2, TILE / 2 - 3, TILE / 2 - 3).fillRect(TILE / 2 + 1, 2, TILE / 2 - 3, TILE / 2 - 3)
    g.fillStyle(0x363d60).fillRect(2, TILE / 2 + 1, TILE - 4, TILE / 2 - 3)
    g.fillStyle(0x4f8a4b, 0.6).fillRect(0, TILE - 5, TILE, 5)
  })

  // --- door: closed bars / open archway
  make(scene, 'door_closed', TILE, TILE, (g) => {
    g.fillStyle(0x1b1f3a).fillRect(0, 0, TILE, TILE)
    g.fillStyle(0x8d7244)
    for (let x = 6; x < TILE; x += 10) g.fillRect(x, 0, 4, TILE)
    g.fillStyle(0xb99a62).fillRect(0, 16, TILE, 4)
  })
  make(scene, 'door_open', TILE, TILE, (g) => {
    g.fillStyle(0x0b0d1a).fillRect(0, 0, TILE, TILE)
    g.fillStyle(0xf2b84b, 0.25).fillRect(0, TILE - 10, TILE, 10)
  })

  // --- soft shadow under units
  make(scene, 'shadow', 64, 20, (g) => {
    g.fillStyle(0x000000, 0.28).fillEllipse(32, 10, 60, 16)
  })

  // --- Novice: brown hair, cream tunic, little knife (faces right)
  make(scene, 'novice', 40, 48, (g) => {
    g.fillStyle(0x2b2238).fillRoundedRect(11, 37, 7, 9, 2).fillRoundedRect(22, 37, 7, 9, 2) // boots
    g.fillStyle(0xe7d3aa).fillRoundedRect(9, 22, 22, 18, 6) // tunic
    g.fillStyle(0x8d7244).fillRect(9, 32, 22, 3) // belt
    g.fillStyle(0xc9c9d6).fillRect(31, 26, 8, 3) // knife blade
    g.fillStyle(0x6b4b2a).fillRect(28, 25, 4, 5) // knife grip
    g.fillStyle(0xf3c9a0).fillCircle(20, 15, 11) // head
    g.fillStyle(0x6b3f22).fillEllipse(18, 7, 24, 12).fillTriangle(8, 8, 14, 4, 9, 18) // hair
    g.fillStyle(0x2b2238).fillCircle(24, 16, 1.8).fillCircle(17, 16, 1.8) // eyes
    g.fillStyle(0xe58f8f, 0.7).fillCircle(27, 20, 2) // cheek
  })

  // --- Swordsman line: modular parts (HeroRig in BattleScene) + composite textures (UI / portraits)
  const drawSwordsmanBody = (g: G) => {
    g.fillStyle(0x2b2238).fillRoundedRect(15, 41, 7, 10, 2).fillRoundedRect(26, 41, 7, 10, 2) // boots
    g.fillStyle(0x9eb8e2).fillRoundedRect(13, 26, 22, 18, 6) // bright tunic for clean costume tinting
    g.fillStyle(0xd2e3ff).fillTriangle(17, 27, 31, 27, 24, 36) // chest highlight
    g.fillStyle(0x4a5578).fillRect(13, 36, 22, 3) // belt
    g.fillStyle(0xf2b84b).fillRect(22, 35, 4, 5) // buckle
    g.fillStyle(0xd6e1f4).fillRoundedRect(10, 25, 9, 6, 3).fillRoundedRect(29, 25, 9, 6, 3) // pauldrons
    g.fillStyle(0x7a8bb0).fillRect(10, 30, 8, 1.5).fillRect(30, 30, 8, 1.5)
    g.fillStyle(0xf3c9a0).fillCircle(24, 19, 11) // head
    g.fillStyle(0x6b3f22).fillEllipse(22, 11, 24, 12).fillTriangle(12, 12, 18, 8, 13, 22) // hair
    g.fillStyle(0x4a78c8).fillRect(13, 11, 22, 4).fillTriangle(13, 12, 4, 10, 11, 15).fillTriangle(13, 14, 6, 19, 12, 17) // headband + tail
    g.fillStyle(0x2b2238).fillCircle(28, 20, 1.8).fillCircle(21, 20, 1.8) // eyes
    g.fillStyle(0x2b2238).fillRect(19, 16, 4, 1.2).fillRect(26, 16, 4, 1.2) // determined brows
    g.fillStyle(0xe58f8f, 0.7).fillCircle(31, 24, 2) // cheek
  }
  const drawSword = (g: G, ox: number, oy: number) => {
    g.fillStyle(0xf2b84b).fillRect(ox + 5, oy + 34, 4, 3).fillRect(ox + 2, oy + 27, 11, 3) // pommel + crossguard
    g.fillStyle(0x6b4b2a).fillRect(ox + 5.5, oy + 29, 3, 6) // grip
    g.fillStyle(0xe8f0ff).fillRect(ox + 4, oy + 4, 6, 23).fillTriangle(ox + 4, oy + 4, ox + 10, oy + 4, ox + 7, oy) // blade
    g.fillStyle(0x9fb2d4).fillRect(ox + 4, oy + 4, 2.2, 23) // fuller shadow
  }
  const drawBuckler = (g: G, ox: number, oy: number) => {
    g.fillStyle(0xd8e2f4).fillRoundedRect(ox, oy, 16, 20, 6)
    g.fillStyle(0x4a5f8c).fillRoundedRect(ox + 2, oy + 2, 12, 16, 4)
    g.fillStyle(0xf2b84b).fillCircle(ox + 8, oy + 10, 3)
  }
  const drawPeco = (g: G, ox: number, oy: number) => {
    g.fillStyle(0xd97b2a).fillRect(ox + 23, oy + 34, 4, 12).fillRect(ox + 36, oy + 34, 4, 12) // legs
    g.fillStyle(0xf2b84b).fillTriangle(ox + 22, oy + 47, ox + 26, oy + 44, ox + 30, oy + 47) // left claw
      .fillTriangle(ox + 35, oy + 47, ox + 39, oy + 44, ox + 44, oy + 47) // right claw
    g.fillStyle(0xc97b24).fillTriangle(ox + 15, oy + 26, ox + 2, oy + 15, ox + 7, oy + 24) // tail upper
      .fillTriangle(ox + 15, oy + 29, ox + 1, oy + 22, ox + 8, oy + 30) // tail mid
    g.fillStyle(0xfff2cf).fillTriangle(ox + 9, oy + 20, ox + 2, oy + 15, ox + 6, oy + 21) // cream tail tip
    g.fillStyle(0xe8a838).fillEllipse(ox + 31, oy + 29, 36, 20) // plump body
    g.fillStyle(0xfff2cf).fillEllipse(ox + 32, oy + 33, 26, 11) // belly fluff
    g.fillStyle(0x8d3a2a).fillRoundedRect(ox + 20, oy + 18, 19, 7, 3) // saddle leather
    g.fillStyle(0xf2b84b).fillRect(ox + 20, oy + 23, 19, 2) // gold trim
    g.fillStyle(0xd48e28).fillRoundedRect(ox + 23, oy + 22, 18, 11, 5) // folded wing
    g.fillStyle(0xf5c85c).fillTriangle(ox + 25, oy + 25, ox + 38, oy + 24, ox + 31, oy + 30)
    g.fillStyle(0xf0b844).fillTriangle(ox + 39, oy + 25, ox + 47, oy + 12, ox + 55, oy + 15)
      .fillTriangle(ox + 39, oy + 25, ox + 47, oy + 29, ox + 55, oy + 15) // neck
    g.fillStyle(0xf5c85c).fillCircle(ox + 52, oy + 13, 8) // head
    g.fillStyle(0xe55934).fillTriangle(ox + 49, oy + 7, ox + 46, oy + 1, ox + 52, oy + 5)
      .fillTriangle(ox + 52, oy + 6, ox + 52, oy + 0, ox + 56, oy + 6) // crest
    g.fillStyle(0xf2b84b).fillTriangle(ox + 58, oy + 10, ox + 67, oy + 14, ox + 58, oy + 16) // upper beak
    g.fillStyle(0xd97b2a).fillTriangle(ox + 58, oy + 15, ox + 64, oy + 16, ox + 58, oy + 18) // lower beak
    g.fillStyle(0x1b1f3a).fillCircle(ox + 55, oy + 12, 1.9)
    g.fillStyle(0xffffff).fillCircle(ox + 55.6, oy + 11.4, 0.7)
  }
  const drawKnightBody = (g: G, ox: number, oy: number) => {
    g.fillStyle(0x4a5578).fillRoundedRect(ox + 16, oy + 33, 8, 11, 2).fillRoundedRect(ox + 25, oy + 33, 8, 10, 2) // stirrup legs
    g.fillStyle(0xc8d4ea).fillRoundedRect(ox + 17, oy + 35, 6, 8, 2) // steel greave
    g.fillStyle(0xe2eaf8).fillRoundedRect(ox + 12, oy + 18, 24, 19, 6) // bright plate torso for costume tinting
    g.fillStyle(0xffffff, 0.7).fillTriangle(ox + 16, oy + 20, ox + 32, oy + 20, ox + 24, oy + 30) // breastplate sheen
    g.fillStyle(0x4a6aa8).fillRect(ox + 12, oy + 31, 24, 3) // royal waist sash
    g.fillStyle(0xf2b84b).fillRect(ox + 22, oy + 30, 5, 5) // gold clasp
    g.fillStyle(0xd8e2f4).fillRoundedRect(ox + 8, oy + 17, 11, 8, 3).fillRoundedRect(ox + 29, oy + 17, 11, 8, 3) // knight pauldrons
    g.fillStyle(0xf2b84b).fillRect(ox + 8, oy + 17, 11, 2).fillRect(ox + 29, oy + 17, 11, 2)
    g.fillStyle(0xd94a4a).fillTriangle(ox + 22, oy + 5, ox + 6, oy + 2, ox + 16, oy + 11) // helmet plume
      .fillTriangle(ox + 20, oy + 7, ox + 10, oy + 9, ox + 18, oy + 13)
    g.fillStyle(0xd8e2f4).fillCircle(ox + 24, oy + 13, 10) // helmet dome
    g.fillStyle(0xf3c9a0).fillRect(ox + 18, oy + 12, 13, 8) // open visor face
    g.fillStyle(0xf2b84b).fillRect(ox + 15, oy + 8, 18, 3) // gold brow guard
    g.fillStyle(0x1b1f3a).fillCircle(ox + 22, oy + 15, 1.6).fillCircle(ox + 28, oy + 15, 1.6) // eyes
  }
  const drawKiteShield = (g: G, ox: number, oy: number) => {
    g.fillStyle(0xe6edf8).fillRoundedRect(ox, oy, 20, 17, 4).fillTriangle(ox, oy + 14, ox + 20, oy + 14, ox + 10, oy + 26)
    g.fillStyle(0x4a6aa8).fillRoundedRect(ox + 2, oy + 2, 16, 13, 3).fillTriangle(ox + 2, oy + 13, ox + 18, oy + 13, ox + 10, oy + 23)
    g.fillStyle(0xf2b84b).fillRect(ox + 9, oy + 5, 2, 14).fillRect(ox + 5, oy + 9, 10, 2) // cross crest
  }
  const drawLance = (g: G, ox: number, oy: number, halberd = false) => {
    if (halberd) {
      g.fillStyle(0x4a3520).fillRect(ox, oy + 10, 38, 3)
      g.fillStyle(0xd94a4a).fillTriangle(ox + 32, oy + 13, ox + 24, oy + 21, ox + 36, oy + 16) // red tassel
      g.fillStyle(0xc9d6eb).fillTriangle(ox + 34, oy + 3, ox + 46, oy + 10, ox + 32, oy + 11) // halberd axe upper
      g.fillStyle(0xf0f4ff).fillTriangle(ox + 37, oy + 8, ox + 55, oy + 11.5, ox + 37, oy + 15) // spearhead
      g.fillStyle(0x9fb2d4).fillTriangle(ox + 37, oy + 11.5, ox + 55, oy + 11.5, ox + 37, oy + 15)
      return
    }
    g.fillStyle(0x6b4b2a).fillRect(ox, oy + 8, 24, 3) // shaft
    g.fillStyle(0xf2b84b).fillTriangle(ox + 18, oy + 4, ox + 26, oy + 9.5, ox + 18, oy + 15) // vamplate guard
    g.fillStyle(0xeef4ff).fillTriangle(ox + 25, oy + 5, ox + 49, oy + 9.5, ox + 25, oy + 14) // lance tip
    g.fillStyle(0x9fb2d4).fillTriangle(ox + 25, oy + 9.5, ox + 49, oy + 9.5, ox + 25, oy + 14) // underside bevel
  }

  make(scene, 'body_swordsman', 48, 52, drawSwordsmanBody)
  make(scene, 'wpn_sword', 28, 38, (g) => drawSword(g, 0, 0))
  make(scene, 'shd_buckler', 18, 22, (g) => drawBuckler(g, 1, 1))
  make(scene, 'hero_swordsman', 48, 52, (g) => {
    drawSwordsmanBody(g)
    drawSword(g, 28, 2)
  })

  make(scene, 'mount_peco', 68, 48, (g) => drawPeco(g, 0, 0))
  make(scene, 'body_knight', 48, 46, (g) => drawKnightBody(g, 0, 0))
  make(scene, 'wpn_lance', 50, 18, (g) => drawLance(g, 0, 0, false))
  make(scene, 'wpn_halberd', 56, 22, (g) => drawLance(g, 0, 0, true))
  make(scene, 'shd_kite', 20, 26, (g) => drawKiteShield(g, 0, 0))
  make(scene, 'hero_knight', 68, 64, (g) => {
    drawPeco(g, 0, 16)
    drawKnightBody(g, 6, 1)
    drawKiteShield(g, 26, 23)
    drawLance(g, 19, 24, false)
  })

  // --- base classes: same little body, new outfit + weapon (original designs)
  const body = (g: G, tunic: number, trim: number) => {
    g.translateCanvas(4, 6) // room for hats / weapons above and right of the 40x48 body
    g.fillStyle(0x2b2238).fillRoundedRect(11, 37, 7, 9, 2).fillRoundedRect(22, 37, 7, 9, 2)
    g.fillStyle(tunic).fillRoundedRect(9, 22, 22, 18, 6)
    g.fillStyle(trim).fillRect(9, 32, 22, 3)
    g.fillStyle(0xf3c9a0).fillCircle(20, 15, 11)
    g.fillStyle(0x2b2238).fillCircle(24, 16, 1.8).fillCircle(17, 16, 1.8)
    g.fillStyle(0xe58f8f, 0.7).fillCircle(27, 20, 2)
  }
  const hair = (g: G, c = 0x6b3f22) => g.fillStyle(c).fillEllipse(18, 7, 24, 12).fillTriangle(8, 8, 14, 4, 9, 18)
  make(scene, 'hero_archer', 48, 52, (g) => {
    body(g, 0x6aa86a, 0x3d6e3d); hair(g, 0x9a6a32)
    g.fillStyle(0x3d6e3d).fillTriangle(6, 8, 30, 4, 22, -2) // feather cap
    g.lineStyle(3, 0x8d5a2b).beginPath(); g.arc(30, 26, 13, -1.3, 1.3); g.strokePath()
    g.lineStyle(1, 0xf6eedc).lineBetween(33, 13, 33, 39)
  })
  make(scene, 'hero_mage', 48, 52, (g) => {
    body(g, 0x7b5cc4, 0xf2b84b)
    g.fillStyle(0x7b5cc4).fillRoundedRect(7, 28, 26, 14, 4) // robe
    g.fillStyle(0x5a3f9a).fillTriangle(6, 8, 34, 8, 22, -6).fillRect(4, 6, 32, 4) // hat
    g.fillStyle(0x8d5a2b).fillRect(34, 10, 3, 34); g.fillStyle(0x7fd7ff).fillCircle(35.5, 9, 4) // staff
  })
  make(scene, 'hero_cleric', 48, 52, (g) => {
    body(g, 0xf2efe6, 0xf2b84b); hair(g, 0xe0c070)
    g.fillStyle(0xf2b84b).fillRect(18, 23, 4, 12).fillRect(15, 26, 10, 3) // cross on robe
    g.fillStyle(0x8d7244).fillRect(31, 22, 3, 14); g.fillStyle(0xd9dbe6).fillCircle(32.5, 21, 5) // mace
  })
  const drawThiefBody = (g: G) => {
    body(g, 0x4a4a5e, 0x2b2238); hair(g, 0x2b2238)
    g.fillStyle(0xd94a4a).fillRect(8, 6, 24, 5).fillTriangle(8, 6, 2, 14, 8, 11) // bandana
    g.fillStyle(0x2b2238, 0.8).fillRect(12, 18, 16, 6) // mask
  }
  make(scene, 'hero_thief', 48, 52, (g) => {
    drawThiefBody(g)
    g.fillStyle(0xc9c9d6).fillTriangle(31, 24, 40, 27, 31, 30); g.fillStyle(0x6b4b2a).fillRect(28, 25, 4, 5)
  })
  // BattleScene rig: the same thief without the dagger + the dagger on its own layer (pointing up, grip at 0.25 / 0.84
  // like wpn_sword) so Double Slash can draw it back over the shoulder. Rest angle 90 = the composite's forward grip.
  make(scene, 'body_thief', 48, 52, drawThiefBody)
  make(scene, 'wpn_dagger', 28, 18, (g) => {
    g.fillStyle(0xc9c9d6).fillTriangle(4, 13, 10, 13, 7, 3) // blade
    g.fillStyle(0xf0f0fa).fillTriangle(7, 13, 10, 13, 7, 4) // lit edge
    g.fillStyle(0x8a8aa0).fillRect(3, 12.5, 8, 1.5) // guard
    g.fillStyle(0x6b4b2a).fillRect(4.5, 14, 5, 4) // grip
  })

  // --- Jellop: round green slime
  make(scene, 'jellop', 40, 34, (g) => {
    g.fillStyle(0x2f8f4e).fillEllipse(20, 21, 38, 26)
    g.fillStyle(0x52c46f).fillEllipse(20, 19, 34, 24)
    g.fillStyle(0xffffff, 0.55).fillEllipse(12, 12, 9, 5)
    g.fillStyle(0x14301c).fillCircle(15, 20, 2.4).fillCircle(26, 20, 2.4)
    g.fillStyle(0x14301c).fillRect(18, 25, 5, 1.5)
  })

  // --- Wolf: grey, side view (faces right)
  make(scene, 'wolf', 52, 36, (g) => {
    g.fillStyle(0x5e6478).fillTriangle(2, 14, 10, 18, 4, 24) // tail
    g.fillStyle(0x4a4f63).fillRect(12, 26, 5, 9).fillRect(32, 26, 5, 9) // legs
    g.fillStyle(0x7a8197).fillEllipse(24, 21, 32, 16) // body
    g.fillStyle(0x7a8197).fillCircle(40, 15, 9) // head
    g.fillStyle(0x7a8197).fillTriangle(34, 9, 38, 0, 41, 8).fillTriangle(41, 8, 45, 0, 47, 10) // ears
    g.fillStyle(0xb7bccb).fillEllipse(46, 18, 10, 6) // snout
    g.fillStyle(0x1b1f3a).fillCircle(51, 17, 1.6) // nose
    g.fillStyle(0xf2b84b).fillCircle(42, 13, 1.8) // eye
  })

  // --- Event monsters (data/events.ts): golden jellop, mimic chest, mimic king ---
  make(scene, 'goldjellop', 40, 34, (g) => {
    g.fillStyle(0xb8860b).fillEllipse(20, 21, 38, 26)
    g.fillStyle(0xf2c94c).fillEllipse(20, 19, 34, 24)
    g.fillStyle(0xffffff, 0.75).fillEllipse(12, 12, 9, 5)
    g.fillStyle(0xfff4b0).fillCircle(31, 9, 1.6).fillCircle(6, 15, 1.2)
    g.fillStyle(0x4a3500).fillCircle(15, 20, 2.4).fillCircle(26, 20, 2.4)
    g.fillStyle(0x4a3500).fillRect(18, 25, 5, 1.5)
  })
  const chest = (g: G, w: number, h: number, crown: boolean) => {
    const top = crown ? h * 0.22 : 0, lid = top + (h - top) * 0.38
    g.fillStyle(0x5a3a1e).fillRect(0, lid, w, h - lid) // box
    g.fillStyle(0x7a4f28).fillRect(2, lid + 2, w - 4, h - lid - 4)
    g.fillStyle(0x8a5a2e).fillRect(0, top, w, lid - top - 4) // lid (open a bit)
    g.fillStyle(0xd4a017).fillRect(0, lid - 6, w, 3).fillRect(0, h - 4, w, 3).fillRect(w / 2 - 3, lid - 6, 6, h - lid + 2) // gold bands
    g.fillStyle(0x2a0a0a).fillRect(4, lid - 4, w - 8, 8) // mouth
    g.fillStyle(0xf6eedc)
    for (let x = 6; x < w - 8; x += 7) { g.fillTriangle(x, lid - 4, x + 5, lid - 4, x + 2.5, lid + 1); g.fillTriangle(x + 2, lid + 4, x + 7, lid + 4, x + 4.5, lid - 1) } // teeth
    g.fillStyle(0xd6336c).fillEllipse(w / 2, lid + 3, w * 0.3, 4) // tongue
    g.fillStyle(0xffe066).fillCircle(w * 0.3, top + (lid - top) * 0.45, 2.5).fillCircle(w * 0.7, top + (lid - top) * 0.45, 2.5) // eyes
    if (crown) {
      g.fillStyle(0xf2b84b).fillRect(w * 0.25, top - 6, w * 0.5, 7)
      g.fillTriangle(w * 0.25, top - 6, w * 0.33, top - 6, w * 0.29, 0).fillTriangle(w * 0.46, top - 6, w * 0.54, top - 6, w * 0.5, 0).fillTriangle(w * 0.67, top - 6, w * 0.75, top - 6, w * 0.71, 0)
      g.fillStyle(0xd6336c).fillCircle(w * 0.5, top - 3, 2)
    }
  }
  make(scene, 'mimic', 44, 36, (g) => chest(g, 44, 36, false))
  make(scene, 'mimicking', 92, 90, (g) => chest(g, 92, 90, true))

  // --- Jellop King: big slime with a crown
  make(scene, 'king', 100, 90, (g) => {
    g.fillStyle(0x2f8f4e).fillEllipse(50, 58, 96, 62)
    g.fillStyle(0x52c46f).fillEllipse(50, 55, 88, 58)
    g.fillStyle(0xffffff, 0.5).fillEllipse(30, 40, 18, 9)
    g.fillStyle(0x14301c).fillCircle(38, 55, 4.5).fillCircle(62, 55, 4.5)
    g.fillStyle(0x14301c).fillRect(43, 67, 14, 3)
    g.fillStyle(0xf2b84b).fillRect(32, 22, 36, 9)
    g.fillTriangle(32, 22, 38, 6, 44, 22).fillTriangle(44, 22, 50, 2, 56, 22).fillTriangle(56, 22, 62, 6, 68, 22)
    g.fillStyle(0xe5484d).fillCircle(50, 26, 3)
  })


  // --- Dungeon 2 (ป่าหมาป่าเงา)
  make(scene, 'bat', 48, 30, (g) => {
    g.fillStyle(0x3a2f5a).fillTriangle(0, 8, 20, 12, 10, 26).fillTriangle(48, 8, 28, 12, 38, 26) // wings
    g.fillStyle(0x52447a).fillEllipse(24, 16, 16, 18)
    g.fillStyle(0x52447a).fillTriangle(17, 9, 19, 0, 22, 8).fillTriangle(26, 8, 29, 0, 31, 9) // ears
    g.fillStyle(0xff5a6a).fillCircle(20, 15, 2).fillCircle(28, 15, 2)
    g.fillStyle(0xf6eedc).fillTriangle(21, 21, 23, 21, 22, 24).fillTriangle(25, 21, 27, 21, 26, 24)
  })
  make(scene, 'shroom', 40, 44, (g) => {
    g.fillStyle(0xe8dcc0).fillRoundedRect(13, 22, 14, 20, 5) // stem
    g.fillStyle(0x7a3fa0).fillEllipse(20, 16, 38, 26) // cap
    g.fillStyle(0xd9b8ff).fillCircle(10, 12, 3).fillCircle(22, 7, 3.5).fillCircle(30, 15, 2.5)
    g.fillStyle(0x2b2238).fillCircle(17, 31, 1.8).fillCircle(24, 31, 1.8)
  })
  make(scene, 'boar', 60, 40, (g) => {
    g.fillStyle(0x4a2f22).fillRect(14, 30, 6, 10).fillRect(38, 30, 6, 10) // legs
    g.fillStyle(0x7a4f32).fillEllipse(28, 24, 44, 24) // body
    g.fillStyle(0x5a3a26).fillTriangle(12, 12, 40, 12, 26, 4) // bristles
    g.fillStyle(0x8d5e3c).fillCircle(48, 22, 10) // head
    g.fillStyle(0xc9a07a).fillEllipse(56, 26, 9, 8) // snout
    g.fillStyle(0xdfe6f2).fillTriangle(52, 30, 58, 30, 50, 20) // iron tusk
    g.fillStyle(0xff5a4e).fillCircle(50, 17, 1.8)
    g.fillStyle(0x9aa0b4).fillRoundedRect(16, 14, 22, 8, 3) // iron plate
  })
  const wolfShape = (g: G, body: number, dark: number, eye: number) => {
    g.fillStyle(dark).fillTriangle(2, 14, 10, 18, 4, 24)
    g.fillStyle(dark).fillRect(12, 26, 5, 9).fillRect(32, 26, 5, 9)
    g.fillStyle(body).fillEllipse(24, 21, 32, 16)
    g.fillStyle(body).fillCircle(40, 15, 9)
    g.fillStyle(body).fillTriangle(34, 9, 38, 0, 41, 8).fillTriangle(41, 8, 45, 0, 47, 10)
    g.fillStyle(dark).fillEllipse(46, 18, 10, 6)
    g.fillStyle(0x0b0d1a).fillCircle(51, 17, 1.6)
    g.fillStyle(eye).fillCircle(42, 13, 1.8)
  }
  make(scene, 'shadowwolf', 52, 36, (g) => wolfShape(g, 0x3a3f5a, 0x262a40, 0x7fd7ff))
  make(scene, 'alpha', 104, 72, (g) => {
    g.scaleCanvas(2, 2)
    wolfShape(g, 0x2e3250, 0x1b1f3a, 0xff5a4e)
    g.fillStyle(0xc9c9d6).fillTriangle(20, 13, 26, 9, 30, 14) // scar / silver mane
  })

  // --- Dungeon 3 (ซากป้อมวีรชน): original designs, all face left toward the hero
  make(scene, 'skeleton', 40, 52, (g) => {
    g.fillStyle(0xe8e4d4).fillRect(14, 36, 4, 14).fillRect(22, 36, 4, 14) // legs
    g.fillStyle(0xe8e4d4).fillRect(18, 18, 4, 20) // spine
    for (let y = 20; y < 34; y += 4) g.fillRect(12, y, 16, 2) // ribs
    g.fillStyle(0xf2efe4).fillCircle(20, 11, 9)
    g.fillStyle(0x1b1f3a).fillCircle(16, 11, 2.4).fillCircle(23, 11, 2.4).fillRect(17, 16, 6, 1.5)
    g.fillStyle(0x6a5a3a).fillRoundedRect(2, 20, 11, 16, 3); g.fillStyle(0x9a8a5a).fillCircle(7.5, 28, 2.5) // shield
    g.fillStyle(0xc9c9d6).fillRect(29, 10, 3, 24) // spear
  })
  make(scene, 'wisp', 40, 44, (g) => {
    g.fillStyle(0x3a6aff, 0.35).fillCircle(20, 26, 17)
    g.fillStyle(0x5aa0ff).fillTriangle(8, 28, 20, 0, 32, 28)
    g.fillStyle(0x9fd0ff).fillCircle(20, 28, 11)
    g.fillStyle(0xeaf6ff).fillCircle(20, 30, 6)
    g.fillStyle(0x14172b).fillCircle(16, 28, 1.8).fillCircle(23, 28, 1.8)
  })
  make(scene, 'gargoyle', 60, 52, (g) => {
    g.fillStyle(0x5a5e70).fillTriangle(30, 18, 2, 4, 10, 30).fillTriangle(30, 18, 58, 4, 50, 30) // wings
    g.fillStyle(0x7a7e90).fillRoundedRect(16, 18, 28, 26, 8) // body
    g.fillStyle(0x6a6e80).fillRect(18, 42, 8, 10).fillRect(34, 42, 8, 10)
    g.fillStyle(0x8a8ea0).fillCircle(30, 15, 10)
    g.fillStyle(0x8a8ea0).fillTriangle(21, 10, 22, 0, 27, 7).fillTriangle(33, 7, 38, 0, 39, 10) // horns
    g.fillStyle(0xff8c42).fillCircle(26, 14, 2).fillCircle(34, 14, 2)
  })
  // humanoid mini bosses: 56x72 body, scaled up as bosses in battle
  const duelBody = (g: G, coat: number, trim: number, skin = 0xf3c9a0) => {
    g.fillStyle(0x2b2238).fillRoundedRect(20, 58, 7, 13, 2).fillRoundedRect(31, 58, 7, 13, 2)
    g.fillStyle(coat).fillRoundedRect(16, 30, 26, 30, 7)
    g.fillStyle(trim).fillRect(16, 46, 26, 3)
    g.fillStyle(skin).fillCircle(29, 20, 12)
    g.fillStyle(0x2b2238).fillCircle(24, 21, 1.9).fillCircle(31, 21, 1.9)
  }
  make(scene, 'duelist', 56, 72, (g) => {
    duelBody(g, 0x5a7ab8, 0xe8e8f4)
    g.fillStyle(0xeef0ff).fillEllipse(31, 11, 26, 12).fillTriangle(40, 10, 54, 18, 42, 22) // silver hair + ponytail
    g.fillStyle(0xe8e8f4).fillTriangle(16, 30, 26, 30, 21, 40) // collar
    g.fillStyle(0xdfe6f2).fillRect(0, 39, 20, 2); g.fillStyle(0xf2b84b).fillCircle(20, 40, 3) // rapier
  })
  make(scene, 'gunner', 64, 72, (g) => {
    duelBody(g, 0x3a3f5a, 0xff6fb5)
    g.fillStyle(0x4ab0ff).fillEllipse(29, 11, 26, 12)
    g.fillStyle(0x4ab0ff).fillRect(38, 14, 4, 34).fillRect(16, 14, 4, 30) // long braids
    g.fillStyle(0xff6fb5).fillCircle(40, 48, 2.5).fillCircle(18, 44, 2.5)
    g.fillStyle(0x6a8a5a).fillRoundedRect(4, 22, 40, 11, 4); g.fillStyle(0xd94a4a).fillTriangle(0, 27, 6, 21, 6, 33) // rocket tube
    g.fillStyle(0xf2b84b).fillRect(46, 25, 6, 5)
  })
  make(scene, 'drainer', 60, 76, (g) => {
    duelBody(g, 0x5a1a2a, 0xc9a050, 0xd9c0b0)
    g.fillStyle(0x5a1a2a).fillTriangle(12, 72, 46, 72, 29, 34) // long robe
    g.fillStyle(0x2b2238).fillEllipse(29, 10, 26, 11)
    g.fillStyle(0xc9a050).fillRect(20, 30, 18, 4) // mantle
    g.fillStyle(0x1b1f3a).fillEllipse(46, 26, 14, 9).fillTriangle(50, 24, 58, 20, 52, 28); g.fillStyle(0xff3a3a).fillCircle(43, 25, 1.5) // raven
    g.fillStyle(0xff3a5a, 0.85).fillCircle(9, 42, 6); g.fillStyle(0xd9c0b0).fillRect(10, 40, 8, 4) // glowing hand
  })
  make(scene, 'hunter', 104, 72, (g) => {
    g.scaleCanvas(2, 2)
    wolfShape(g, 0x7a3a3a, 0x4a1f22, 0xffe08a)
    g.fillStyle(0x2b2238).fillRect(20, 18, 14, 3) // collar strap
    g.fillStyle(0xd94a4a).fillTriangle(38, 20, 44, 20, 41, 26) // bloody jaw
  })
  make(scene, 'deathknight', 96, 100, (g) => {
    g.fillStyle(0x1b1f3a).fillRoundedRect(30, 78, 14, 22, 3).fillRoundedRect(52, 78, 14, 22, 3)
    g.fillStyle(0x3a3f5a).fillRoundedRect(22, 38, 52, 44, 10) // armor
    g.fillStyle(0x5a1a2a).fillTriangle(22, 44, 74, 44, 48, 96) // tabard
    g.fillStyle(0x5a5e70).fillCircle(26, 40, 10).fillCircle(70, 40, 10) // pauldrons
    g.fillStyle(0x4a4f63).fillRoundedRect(32, 8, 32, 32, 8) // helmet
    g.fillStyle(0x0b0d1a).fillRect(36, 20, 24, 6)
    g.fillStyle(0xff3a3a).fillCircle(42, 23, 2.5).fillCircle(53, 23, 2.5)
    g.fillStyle(0x6a6e80).fillTriangle(32, 10, 26, 0, 38, 8).fillTriangle(64, 10, 70, 0, 58, 8) // horns
    g.fillStyle(0xbfc4d4).fillRect(4, 30, 6, 56); g.fillStyle(0x7a3fa0).fillRect(0, 26, 14, 5) // greatsword
  })

  // --- Dungeon 4 (บึงพิษมรกต) + Dungeon 5 (บัลลังก์อเวจี): original designs, all face left toward the hero
  const eyes = (g: G, x1: number, x2: number, y: number, c = 0x14172b, r = 2) => g.fillStyle(c).fillCircle(x1, y, r).fillCircle(x2, y, r)
  make(scene, 'toad', 48, 36, (g) => {
    g.fillStyle(0x3f7a3a).fillEllipse(24, 24, 40, 22)
    g.fillStyle(0x9ad04a).fillCircle(14, 22, 3).fillCircle(30, 18, 3.5).fillCircle(34, 27, 2.5) // warts
    g.fillStyle(0x3f7a3a).fillCircle(12, 12, 7).fillCircle(26, 11, 7)
    eyes(g, 11, 25, 11, 0xff3a6a, 2.6)
    g.fillStyle(0x2a5a28).fillRect(4, 30, 10, 5).fillRect(32, 30, 10, 5)
    g.fillStyle(0xd94a8a).fillRect(4, 22, 9, 2) // tongue
  })
  make(scene, 'lizardshaman', 44, 56, (g) => {
    g.fillStyle(0x4a8a5a).fillTriangle(30, 44, 44, 52, 34, 36) // tail
    g.fillStyle(0x6a3a8a).fillRoundedRect(12, 22, 22, 26, 6) // robe
    g.fillStyle(0x4a8a5a).fillEllipse(18, 14, 24, 14) // head + snout
    eyes(g, 14, 22, 11, 0xf2d24b, 2)
    g.fillStyle(0xe8e4d4).fillTriangle(16, 2, 22, 8, 26, 0) // bone headdress
    g.fillStyle(0x8a6a3a).fillRect(4, 10, 3, 42); g.fillStyle(0x6fd08c).fillCircle(5.5, 9, 5) // staff + glowing orb
  })
  // support monsters (Q 2026-11-04)
  make(scene, 'dewsprite', 36, 42, (g) => {
    g.fillStyle(0x9fe3ff, 0.45).fillEllipse(8, 16, 14, 22).fillEllipse(28, 16, 14, 22) // wings
    g.fillStyle(0x6fd08c).fillTriangle(10, 40, 18, 18, 26, 40) // leaf dress
    g.fillStyle(0xf6eedc).fillCircle(18, 14, 8)
    g.fillStyle(0x6fd08c).fillEllipse(18, 7, 18, 7) // leaf hat
    eyes(g, 15, 21, 14, 0x14172b, 1.6)
    g.fillStyle(0x9fe3ff).fillCircle(31, 30, 3.5); g.fillStyle(0xeaf6ff).fillCircle(30, 29, 1.2) // dew drop
  })
  make(scene, 'bonepriest', 44, 56, (g) => {
    g.fillStyle(0x3a2a4a).fillTriangle(10, 54, 22, 18, 34, 54) // robe
    g.fillStyle(0xd8c070).fillRect(20, 26, 4, 22).fillRect(15, 32, 14, 3) // holy sign
    g.fillStyle(0xf2efe4).fillCircle(22, 14, 9)
    g.fillStyle(0x3a2a4a).fillTriangle(10, 14, 22, 0, 34, 14) // hood
    eyes(g, 18, 26, 15, 0x9fe3ff, 2.2)
    g.fillStyle(0xe8e4d4).fillRect(38, 8, 3, 46); g.fillStyle(0x9fe3ff).fillCircle(39.5, 7, 4.5) // bone staff
  })
  make(scene, 'hornet', 46, 36, (g) => {
    g.fillStyle(0xdfe6f2, 0.7).fillEllipse(26, 8, 18, 12).fillEllipse(34, 10, 14, 10) // wings
    g.fillStyle(0xf2b84b).fillEllipse(30, 22, 22, 14)
    g.fillStyle(0x14172b).fillRect(26, 15, 3, 14).fillRect(33, 15, 3, 14) // stripes
    g.fillStyle(0x14172b).fillTriangle(40, 22, 46, 20, 46, 26) // stinger (back)
    g.fillStyle(0xf2b84b).fillCircle(14, 20, 7); eyes(g, 10, 15, 18, 0xff3a3a, 2)
    g.fillStyle(0x14172b).fillTriangle(6, 24, 10, 22, 8, 30) // mandible
  })
  make(scene, 'turtleguard', 56, 52, (g) => {
    g.fillStyle(0x5a7a3a).fillRect(18, 40, 8, 12).fillRect(34, 40, 8, 12)
    g.fillStyle(0x6a5a3a).fillEllipse(32, 28, 40, 34) // shell
    g.fillStyle(0x8a7a4a); for (const [x, y] of [[26, 22], [38, 22], [32, 33]]) g.fillCircle(x, y, 5)
    g.fillStyle(0x5a7a3a).fillCircle(12, 20, 8); eyes(g, 9, 14, 18)
    g.fillStyle(0x9aa0b4).fillRoundedRect(0, 22, 14, 26, 4); g.fillStyle(0xc9c9d6).fillCircle(7, 35, 3) // tower shield
  })
  make(scene, 'bloater', 50, 46, (g) => {
    g.fillStyle(0x8aa03a).fillCircle(26, 26, 19)
    g.fillStyle(0xd0e070, 0.8).fillCircle(20, 20, 6)
    g.fillStyle(0xb04a3a).fillCircle(34, 32, 3).fillCircle(16, 34, 2.5).fillCircle(36, 18, 2) // boils
    eyes(g, 14, 24, 22, 0xff7a3a, 2.4)
    g.fillStyle(0x6a7a2a).fillRect(14, 42, 7, 4).fillRect(30, 42, 7, 4)
  })
  make(scene, 'spiderling', 40, 26, (g) => {
    g.lineStyle(2, 0x2b2238); for (let i = 0; i < 4; i++) { g.lineBetween(14 + i * 5, 14, 6 + i * 6, 25); g.lineBetween(14 + i * 5, 14, 22 + i * 5, 25) }
    g.fillStyle(0x4a2a5a).fillEllipse(24, 13, 20, 14)
    g.fillStyle(0x6fd08c).fillTriangle(22, 9, 28, 9, 25, 15) // venom mark
    g.fillStyle(0x4a2a5a).fillCircle(10, 13, 6); eyes(g, 8, 12, 12, 0xff3a3a, 1.5)
  })
  make(scene, 'venomqueen', 72, 76, (g) => {
    g.lineStyle(4, 0x2b2238); for (let i = 0; i < 4; i++) { g.lineBetween(36, 52, 6 + i * 6, 74); g.lineBetween(40, 52, 50 + i * 6, 74) }
    g.fillStyle(0x3a1a4a).fillEllipse(48, 54, 36, 26) // abdomen
    g.fillStyle(0x6fd08c).fillTriangle(44, 46, 54, 46, 49, 60)
    duelBody(g, 0x5a2a6a, 0x6fd08c, 0xd0b0e0)
    g.fillStyle(0x2b2238).fillEllipse(29, 10, 28, 12).fillTriangle(16, 10, 10, 40, 22, 14) // long hair
    g.fillStyle(0xf2b84b).fillTriangle(22, 6, 26, 0, 30, 6).fillTriangle(30, 6, 34, 0, 38, 6) // crown
  })
  make(scene, 'frostgiant', 84, 96, (g) => {
    g.fillStyle(0x7a9ac0).fillRoundedRect(24, 70, 14, 26, 4).fillRoundedRect(48, 70, 14, 26, 4)
    g.fillStyle(0x9fc0e0).fillRoundedRect(16, 30, 54, 44, 14) // body
    g.fillStyle(0xdff2ff).fillTriangle(18, 32, 26, 14, 34, 32).fillTriangle(52, 32, 60, 12, 68, 32) // ice spikes
    g.fillStyle(0xbfe0f6).fillCircle(42, 22, 14); eyes(g, 36, 46, 21, 0x3a6aff, 3)
    g.fillStyle(0xe8f4ff).fillRect(32, 30, 20, 6) // frost beard
    g.fillStyle(0x7a9ac0).fillRoundedRect(0, 38, 22, 34, 6); g.fillStyle(0xdff2ff).fillRoundedRect(0, 62, 24, 22, 6) // club arm
  })
  make(scene, 'hydra', 110, 104, (g) => {
    g.fillStyle(0x2a6a4a).fillEllipse(66, 78, 70, 40) // body
    g.fillStyle(0x1f5a3a).fillRoundedRect(44, 90, 14, 14, 4).fillRoundedRect(76, 90, 14, 14, 4)
    g.fillStyle(0x2a6a4a).fillTriangle(96, 76, 110, 96, 92, 90) // tail
    const head = (x: number, y: number) => {
      g.fillStyle(0x2a6a4a).fillEllipse(x, y, 26, 16)
      g.fillStyle(0x9ad04a).fillTriangle(x + 4, y - 8, x + 10, y - 16, x + 12, y - 6)
      g.fillStyle(0xf2d24b).fillCircle(x - 4, y - 3, 2.4)
      g.fillStyle(0xe8e4d4).fillTriangle(x - 13, y + 2, x - 9, y + 2, x - 11, y + 7)
    }
    g.lineStyle(12, 0x2a6a4a); g.lineBetween(56, 66, 22, 30); g.lineBetween(64, 62, 52, 16); g.lineBetween(72, 66, 84, 32)
    head(20, 28); head(50, 14); head(82, 30)
    g.fillStyle(0x6fd08c, 0.8).fillCircle(6, 34, 4) // dripping venom
  })
  make(scene, 'hellknight', 52, 60, (g) => {
    g.fillStyle(0x2b1a2a).fillRect(18, 44, 7, 16).fillRect(30, 44, 7, 16)
    g.fillStyle(0x5a1a2a).fillRoundedRect(14, 20, 28, 28, 6)
    g.fillStyle(0x3a2a3a).fillCircle(28, 13, 10); g.fillStyle(0xff5a2a).fillRect(21, 12, 14, 3) // visor glow
    g.fillStyle(0xff8c42).fillTriangle(20, 4, 24, -2, 26, 6).fillTriangle(30, 6, 32, -2, 36, 4) // flame horns
    g.fillStyle(0x8a8ea0).fillRect(2, 8, 5, 40); g.fillStyle(0xff5a2a).fillRect(0, 6, 9, 4) // flame sword
  })
  make(scene, 'hexwitch', 46, 60, (g) => {
    g.fillStyle(0x3a1a4a).fillTriangle(8, 60, 38, 60, 23, 22) // robe
    g.fillStyle(0xc0d0b0).fillCircle(23, 20, 8); eyes(g, 20, 26, 19, 0xff3a6a, 1.8)
    g.fillStyle(0x2b1a3a).fillTriangle(10, 16, 36, 16, 26, -2).fillRect(6, 14, 34, 4) // hat
    g.fillStyle(0xd94a8a, 0.85).fillCircle(5, 34, 5); g.fillStyle(0xc0d0b0).fillRect(6, 32, 8, 3) // hex in hand
  })
  make(scene, 'imp', 40, 40, (g) => {
    g.fillStyle(0x8a1a1a).fillTriangle(26, 14, 40, 4, 36, 20).fillTriangle(14, 14, 6, 2, 10, 18) // wings
    g.fillStyle(0xd94a2a).fillCircle(20, 22, 11)
    g.fillStyle(0xf2b84b).fillTriangle(12, 12, 14, 4, 17, 12).fillTriangle(23, 12, 26, 4, 28, 12)
    eyes(g, 16, 23, 20, 0xfff0b8, 2)
    g.fillStyle(0x14172b).fillRect(15, 27, 9, 2)
    g.fillStyle(0xffb347).fillCircle(32, 34, 5); g.fillStyle(0x14172b).fillRect(31, 26, 2, 5) // bomb
  })
  make(scene, 'necropriest', 46, 62, (g) => {
    g.fillStyle(0x1b1f3a).fillTriangle(8, 62, 38, 62, 23, 20)
    g.fillStyle(0x2b2238).fillCircle(23, 18, 11) // hood
    g.fillStyle(0xe8e4d4).fillCircle(22, 20, 6); eyes(g, 20, 24, 19, 0x6fd08c, 1.4)
    g.fillStyle(0x8a8ea0).fillRect(4, 12, 3, 48); g.fillStyle(0xe8e4d4).fillCircle(5.5, 10, 5); eyes(g, 4, 7, 10, 0x14172b, 1) // skull staff
  })
  make(scene, 'wraith', 44, 52, (g) => {
    g.fillStyle(0xc9e0ff, 0.35).fillEllipse(22, 30, 40, 46)
    g.fillStyle(0xdfe6f2).fillTriangle(6, 50, 38, 50, 22, 8)
    g.fillStyle(0xffffff, 0.8).fillTriangle(14, 34, 22, 14, 20, 40) // glass shine
    eyes(g, 18, 25, 22, 0x5a7ab8, 2.2)
  })
  make(scene, 'shard', 32, 36, (g) => {
    g.fillStyle(0xc9e0ff).fillTriangle(16, 0, 2, 30, 28, 34)
    g.fillStyle(0xffffff, 0.8).fillTriangle(16, 4, 10, 26, 16, 24)
    eyes(g, 13, 19, 22, 0x5a7ab8, 1.6)
  })
  make(scene, 'mirage', 60, 76, (g) => {
    g.fillStyle(0xc9e0ff, 0.3).fillCircle(30, 36, 30)
    duelBody(g, 0xa0b8e0, 0xffffff, 0xe8f0ff)
    g.fillStyle(0xffffff).fillEllipse(29, 10, 26, 10)
    g.fillStyle(0xdfe6f2).fillRoundedRect(2, 26, 12, 18, 3); g.fillStyle(0x9fe3ff).fillRoundedRect(4, 28, 8, 14, 2) // hand mirror
    g.fillStyle(0xffffff).fillTriangle(44, 20, 58, 14, 50, 30).fillTriangle(46, 40, 60, 38, 50, 50) // floating shards
  })
  make(scene, 'warlord', 72, 84, (g) => {
    g.fillStyle(0x2b2238).fillRoundedRect(24, 64, 10, 20, 2).fillRoundedRect(40, 64, 10, 20, 2)
    g.fillStyle(0x8a3a2a).fillRoundedRect(18, 30, 38, 38, 8)
    g.fillStyle(0x5a5e70).fillCircle(20, 32, 9).fillCircle(54, 32, 9) // pauldrons
    g.fillStyle(0xc9906a).fillCircle(37, 20, 12); eyes(g, 33, 40, 19, 0xff3a3a, 2)
    g.fillStyle(0x3a2a2a).fillRect(26, 6, 22, 6); g.fillStyle(0xe8e4d4).fillTriangle(26, 8, 18, -2, 28, 4).fillTriangle(48, 8, 56, -2, 46, 4) // horned helm
    g.fillStyle(0x6a4a2a).fillRect(6, 12, 4, 60); g.fillStyle(0xbfc4d4).fillTriangle(8, 10, -4, 20, 8, 32).fillTriangle(10, 10, 22, 20, 10, 30) // double axe
  })
  make(scene, 'lich', 104, 108, (g) => {
    g.fillStyle(0x6a1a3a, 0.35).fillCircle(52, 54, 50)
    g.fillStyle(0x1b0f22).fillTriangle(16, 108, 88, 108, 52, 30) // robe
    g.fillStyle(0x3a1a4a).fillRect(30, 60, 44, 6)
    g.fillStyle(0xe8e4d4).fillCircle(52, 30, 16); eyes(g, 46, 58, 29, 0x9f7bff, 3.4)
    g.fillStyle(0x14172b).fillRect(46, 38, 12, 3)
    g.fillStyle(0xf2b84b).fillTriangle(38, 18, 42, 2, 46, 16).fillTriangle(48, 14, 52, -2, 56, 14).fillTriangle(58, 16, 62, 2, 66, 18) // crown
    g.fillStyle(0x8a8ea0).fillRect(8, 20, 5, 86); g.fillStyle(0x9f7bff).fillCircle(10.5, 16, 9); g.fillStyle(0xffffff, 0.7).fillCircle(8, 13, 3) // staff
    g.fillStyle(0xe8e4d4).fillCircle(90, 64, 4).fillCircle(96, 50, 3) // floating skulls
  })

  // ----- Dungeon 6: สุสานทรายกษัตริย์ (all face left, toward the hero) -----
  make(scene, 'mummy', 46, 62, (g) => {
    g.fillStyle(0x8a7a5a).fillRect(14, 46, 7, 16).fillRect(25, 46, 7, 16) // legs
    g.fillStyle(0xd8cca8).fillRoundedRect(10, 20, 26, 30, 6) // body wraps
    g.fillStyle(0xb8a880).fillRect(10, 26, 26, 2).fillRect(10, 34, 26, 2).fillRect(10, 42, 26, 2)
    g.fillStyle(0xd8cca8).fillRect(0, 24, 12, 6) // arm reaching out
    g.fillStyle(0xe4d8b4).fillCircle(23, 13, 10); g.fillStyle(0xb8a880).fillRect(13, 10, 20, 2).fillRect(13, 16, 20, 2)
    eyes(g, 19, 27, 13, 0x6aff9a, 2)
    g.fillStyle(0xd8cca8).fillRect(30, 50, 10, 3) // loose wrap
  })
  make(scene, 'jackal', 50, 38, (g) => {
    g.fillStyle(0xb07a3a).fillEllipse(28, 22, 34, 16) // body
    g.fillStyle(0x8a5a2a).fillRect(16, 26, 4, 12).fillRect(36, 26, 4, 12).fillRect(24, 28, 4, 10)
    g.fillStyle(0xc08a4a).fillCircle(12, 15, 8).fillTriangle(0, 18, 8, 12, 8, 22) // head + snout
    g.fillStyle(0x6a4a2a).fillTriangle(10, 8, 12, -2, 16, 8).fillTriangle(15, 8, 19, 0, 20, 10) // ears
    eyes(g, 9, 14, 13, 0xffd84a, 1.6)
    g.fillStyle(0x8a5a2a).fillTriangle(44, 18, 50, 8, 48, 22) // tail
  })
  make(scene, 'sandscorp', 56, 40, (g) => {
    g.fillStyle(0xc0502a).fillEllipse(28, 28, 30, 14) // body
    g.fillStyle(0x8a3a1a).fillRect(14, 32, 3, 8).fillRect(22, 33, 3, 7).fillRect(32, 33, 3, 7).fillRect(40, 32, 3, 8)
    g.fillStyle(0xd8603a).fillCircle(44, 20, 5).fillCircle(48, 12, 4).fillCircle(46, 5, 4) // tail curl
    g.fillStyle(0xffd84a).fillTriangle(40, 2, 44, 6, 36, 8) // stinger
    g.fillStyle(0xc0502a).fillCircle(8, 24, 6).fillCircle(8, 34, 5) // pincers
    g.fillStyle(0x14172b).fillTriangle(0, 22, 6, 24, 0, 27).fillTriangle(0, 32, 6, 34, 0, 37)
    eyes(g, 16, 20, 24, 0xfff0b8, 1.6)
  })
  make(scene, 'dunewraith', 46, 56, (g) => {
    g.fillStyle(0xe8c878, 0.35).fillCircle(23, 26, 22)
    g.fillStyle(0xd8b060, 0.85).fillTriangle(6, 56, 40, 56, 23, 16) // swirling sand body
    g.fillStyle(0xc09040).fillTriangle(10, 48, 30, 40, 20, 56).fillTriangle(28, 50, 40, 36, 36, 56)
    g.fillStyle(0x6a4a2a).fillCircle(23, 16, 10) // hood
    eyes(g, 19, 26, 16, 0xfff07a, 2.2)
    g.fillStyle(0xfff0b8, 0.8).fillCircle(4, 20, 2).fillCircle(40, 10, 2).fillCircle(8, 6, 1.5) // grains
  })
  make(scene, 'scarab', 56, 44, (g) => {
    g.fillStyle(0x5a3a1a).fillRect(10, 32, 4, 10).fillRect(24, 34, 4, 10).fillRect(38, 32, 4, 10)
    g.fillStyle(0x3a7a6a).fillEllipse(30, 24, 42, 30) // shell
    g.fillStyle(0xd88a3a).fillEllipse(30, 22, 38, 24); g.fillStyle(0x3a7a6a).fillRect(29, 10, 2, 24) // copper shell + seam
    g.fillStyle(0xffd84a, 0.7).fillCircle(22, 16, 3).fillCircle(38, 16, 3)
    g.fillStyle(0x5a3a1a).fillCircle(8, 24, 8) // head
    g.fillStyle(0x3a2a1a).fillTriangle(0, 14, 6, 20, 4, 12).fillTriangle(0, 34, 6, 28, 4, 36) // mandibles
    eyes(g, 6, 9, 22, 0x9ff0d8, 1.6)
  })
  make(scene, 'sunpriest', 46, 62, (g) => {
    g.fillStyle(0xf2b84b, 0.3).fillCircle(23, 14, 16) // dim sun halo
    g.fillStyle(0x6a3a5a).fillTriangle(8, 62, 38, 62, 23, 22) // robe
    g.fillStyle(0xf2b84b).fillRect(16, 34, 14, 3)
    g.fillStyle(0xb08a6a).fillCircle(23, 18, 8); eyes(g, 20, 26, 18, 0x14172b, 1.6)
    g.fillStyle(0xf2b84b).fillTriangle(15, 12, 23, 0, 31, 12) // headdress
    g.fillStyle(0x8a6a3a).fillRect(4, 14, 3, 46); g.fillStyle(0xffe08a).fillCircle(5.5, 12, 5) // sun staff
  })
  make(scene, 'sphinx', 96, 84, (g) => {
    g.fillStyle(0xf2d27a, 0.25).fillCircle(48, 42, 42)
    g.fillStyle(0xc89a4a).fillRoundedRect(30, 40, 60, 30, 12) // lion body (lying)
    g.fillStyle(0xa87a3a).fillRect(20, 62, 22, 8).fillRect(70, 62, 18, 8) // paws
    g.fillStyle(0x6a4ad0).fillTriangle(50, 40, 92, 20, 84, 46) // wing
    g.fillStyle(0xd8aa5a).fillCircle(28, 30, 15) // head
    g.fillStyle(0x3a5ab0).fillTriangle(12, 30, 28, 12, 44, 30).fillRect(14, 30, 6, 20).fillRect(36, 30, 6, 20) // nemes headcloth
    g.fillStyle(0xf2d27a).fillRect(14, 34, 6, 2).fillRect(36, 34, 6, 2)
    eyes(g, 23, 32, 29, 0x5affe0, 2.6)
    g.fillStyle(0xf2d27a).fillTriangle(24, 12, 28, 2, 32, 12) // uraeus
  })
  make(scene, 'jackallord', 72, 86, (g) => {
    g.fillStyle(0x2b2238).fillRoundedRect(26, 66, 9, 20, 2).fillRoundedRect(40, 66, 9, 20, 2)
    g.fillStyle(0x3a2a1a).fillRoundedRect(20, 32, 34, 38, 8) // dark body
    g.fillStyle(0xf2b84b).fillRect(20, 44, 34, 4) // gold belt
    g.fillStyle(0x1a1410).fillCircle(37, 22, 11).fillTriangle(22, 26, 30, 18, 30, 28) // jackal head + snout
    g.fillStyle(0x1a1410).fillTriangle(32, 14, 34, -2, 40, 12).fillTriangle(40, 12, 46, 0, 46, 16) // tall ears
    g.fillStyle(0xf2b84b).fillRect(30, 28, 14, 3) // collar
    eyes(g, 32, 38, 20, 0xffb35a, 2)
    g.fillStyle(0xe8e4d4).fillRect(2, 30, 22, 3).fillRect(54, 40, 18, 3) // two blades
    g.fillStyle(0xf2b84b).fillRect(22, 28, 3, 8).fillRect(52, 38, 3, 8)
  })
  make(scene, 'pharaoh', 104, 110, (g) => {
    g.fillStyle(0xf2b84b, 0.25).fillCircle(52, 54, 52)
    g.fillStyle(0xe8d9b0).fillTriangle(18, 110, 86, 110, 52, 36) // wrapped robe
    g.fillStyle(0xf2b84b).fillRect(30, 70, 44, 6).fillRect(36, 86, 32, 5) // gold bands
    g.fillStyle(0x3a5ab0).fillTriangle(30, 44, 52, 14, 74, 44).fillRect(32, 42, 10, 26).fillRect(62, 42, 10, 26) // nemes
    g.fillStyle(0xf2b84b).fillRect(32, 48, 10, 3).fillRect(62, 48, 10, 3).fillRect(32, 56, 10, 3).fillRect(62, 56, 10, 3)
    g.fillStyle(0xc8a878).fillCircle(52, 40, 13) // face
    eyes(g, 47, 57, 39, 0xff6a2a, 3)
    g.fillStyle(0x3a2a1a).fillRect(49, 50, 6, 10) // beard
    g.fillStyle(0xf2b84b).fillTriangle(48, 18, 52, 4, 56, 18) // uraeus crown
    g.fillStyle(0x8a6a3a).fillRect(8, 24, 5, 84); g.fillStyle(0xf2b84b).fillCircle(10.5, 20, 9); g.fillStyle(0xffffff, 0.7).fillCircle(8, 17, 3) // sun staff
    g.fillStyle(0xf2b84b).fillTriangle(86, 60, 100, 50, 96, 70) // crook
  })

  // ----- D7-D10 (v78): one file per dungeon, gfx/tex/dN.ts -----
  const mk: MakeFn = (key, w, h, draw) => make(scene, key, w, h, draw)
  drawD7(mk, eyes); drawD8(mk, eyes); drawD9(mk, eyes); drawD10(mk, eyes); drawD11(mk, eyes); drawD12(mk, eyes); drawD13(mk, eyes); drawD14(mk, eyes)

  // --- particles / pickups
  make(scene, 'dot', 8, 8, (g) => { g.fillStyle(0xffffff).fillCircle(4, 4, 4) })
  make(scene, 'coin', 14, 14, (g) => {
    g.fillStyle(0x8d6a1f).fillCircle(7, 7, 7)
    g.fillStyle(0xf2b84b).fillCircle(7, 7, 5.5)
    g.fillStyle(0xfff0b8).fillRect(5, 4, 2, 6)
  })

  // --- slash arc & Swordsman / Knight VFX textures (tintable at runtime)
  make(scene, 'slash', 120, 120, (g) => {
    g.lineStyle(10, 0xffffff, 0.9)
    g.beginPath(); g.arc(60, 60, 44, -1.05, 1.05); g.strokePath()
    g.lineStyle(4, 0xfff0b8, 0.9)
    g.beginPath(); g.arc(60, 60, 54, -0.8, 0.8); g.strokePath()
  })
  make(scene, 'aura_gold', 68, 22, (g) => {
    g.fillStyle(0xffffff, 0.16).fillEllipse(34, 11, 62, 16)
    g.lineStyle(2, 0xffffff, 0.75).strokeEllipse(34, 11, 60, 14)
    g.lineStyle(1.5, 0xffffff, 0.45).strokeEllipse(34, 11, 44, 10)
  })
  make(scene, 'vfx_spear', 48, 14, (g) => {
    g.fillStyle(0x8d7244).fillRect(0, 5.5, 28, 3)
    g.fillStyle(0xf2b84b).fillTriangle(24, 2, 31, 7, 24, 12)
    g.fillStyle(0xffffff).fillTriangle(30, 3, 48, 7, 30, 11)
  })
  make(scene, 'vfx_crescent', 140, 140, (g) => {
    g.lineStyle(14, 0xffffff, 0.92).beginPath(); g.arc(62, 70, 52, -1.25, 1.25); g.strokePath()
    g.lineStyle(6, 0xffffff, 0.55).beginPath(); g.arc(54, 70, 60, -1.0, 1.0); g.strokePath()
    g.lineStyle(3, 0xffffff, 0.95).beginPath(); g.arc(68, 70, 44, -0.95, 0.95); g.strokePath()
  })
  make(scene, 'vfx_thrust', 96, 28, (g) => {
    g.fillStyle(0xffffff, 0.45).fillTriangle(6, 8, 94, 14, 6, 20)
    g.fillStyle(0xffffff, 0.92).fillTriangle(18, 11, 96, 14, 18, 17)
    g.lineStyle(2, 0xffffff, 0.8).strokeEllipse(14, 14, 12, 22).strokeEllipse(34, 14, 8, 16)
  })
  make(scene, 'vfx_hex', 64, 64, (g) => {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3 - Math.PI / 6
      return new Phaser.Math.Vector2(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26)
    })
    g.fillStyle(0xffffff, 0.22).fillPoints(pts, true)
    g.lineStyle(3, 0xffffff, 0.9).strokePoints(pts, true)
  })
  make(scene, 'vfx_feather', 12, 6, (g) => {
    g.fillStyle(0xffffff).fillEllipse(6, 3, 11, 4.5)
    g.lineStyle(1, 0xd97b2a, 0.85).lineBetween(1, 3, 11, 3)
  })
}
