// ===== ใยชั้น 3: 🌌 High Wizard (Wizard Awakening · Mystical Amplification + Event Horizon) (docs/design/mage-rework-v1.md §6.1) =====
// 3 branches x 4 nodes (tier 1-3 + ★). Ids are save data: never rename. Caps / shared numbers live in KIT3.
// ⚔️ ตำนาน = legacy: the more points the hero put in the 2nd-job web (ใยชั้น 2), the more these give (hero-stats.ts reads branch points).
import { node, type ClassTree } from '../tree-types'
import { KIT3 } from '../skill-math'

const P = KIT3.highwizard, C = KIT3.common
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`

export const tree3: ClassTree = {
  branches: [
    { id: 'hw_l', job: 'mage', job2: 'wizard', name: 'ตำนาน', icon: '⚔️', blurb: 'แต้มในสายธาตุที่ลงมากสุดของใยชั้น 2 ยิ่งเยอะยิ่งแรง' },
    { id: 'hw_g', job: 'mage', job2: 'wizard', name: 'แรงโน้มถ่วง', icon: '🌌', blurb: 'Event Horizon: ดูด Mana · ทะลุ M.DEF · ดูด Primer · ระลอกเพิ่ม' },
    { id: 'hw_a', job: 'mage', job2: 'wizard', name: 'ขยายเวท', icon: '🔮', blurb: 'Comet Opener · Arcane Aegis · Recognized Spell · White Imprison' },
  ],
  nodes: [
    node('hw_l1', 'hw_l', 1, '☄️', 'คัมภีร์บรรพชน', 3, (lv) => `มหาเวทธาตุ / Event Horizon +${pct(0.005 * lv)} ต่อแต้มในสายธาตุที่ลงมากสุด (สูงสุด +${pct(P.leg.crossCap)})`, (lv) => ({ j3LegCross: 0.005 * lv })),
    node('hw_l2', 'hw_l', 2, '🛡️', 'ผนึกบรรพชน', 3, (lv) => `M.DEF +${pct(0.002 * lv)} ต่อแต้มในสายธาตุที่ลงมากสุด (สูงสุด +${pct(P.leg.guardCap)})`, (lv) => ({ j3LegGuard: 0.002 * lv })),
    node('hw_l3', 'hw_l', 3, '❤️', 'กายบรรพชน', 3, (lv) => `HP สูงสุด +${pct(0.003 * lv)} ต่อแต้มในสายธาตุที่ลงมากสุด (สูงสุด +${pct(P.leg.hpCap)})`, (lv) => ({ j3LegHp: 0.003 * lv })),
    node('hw_l4', 'hw_l', 4, '👑', 'สืบสาน', 1, () => `สายของ variant ≥ ${P.heirNeed} แต้ม: ❄️ Absolute Zero +${P.varA.heirHits} ฮิตอีก · ⚡ Jupitel Overdrive ลูกสุดท้ายมึน (บอส: ผลักเกจ x2)`, () => ({ j3Heir: 1 })),
    node('hw_g1', 'hw_g', 1, '💧', 'Soul Drain', 3, (lv) => `Event Horizon โดน 1 ตัว = Mana +${lv * 3} (บวกฐาน +${P.gravDrainBase})`, (lv) => ({ j3HwDrain: 3 * lv })),
    node('hw_g2', 'hw_g', 2, '🌅', 'พรหลังศึก', 3, (lv) => `Ult จบ → ${C.afterTurns} เทิร์น ดาเมจ +${lv * 5}%`, (lv) => ({ j3AfterBless: 0.05 * lv })),
    node('hw_g3', 'hw_g', 3, '🕳️', 'Ganbantein', 2, (lv) => `Event Horizon ข้าม M.DEF เพิ่ม ${lv * 15}% (รวม ${Math.round((P.gravPierce + 0.15 * lv) * 100)}%)`, (lv) => ({ j3Pierce: 0.15 * lv })),
    node('hw_g4', 'hw_g', 4, '🪐', 'หลุมดำ', 1, () => 'Event Horizon บดเพิ่มอีก 1 ระลอก', () => ({ j3GospelField: 1 })),
    node('hw_a1', 'hw_a', 1, '☄️', 'Comet Opener', 3, (lv) => `เทิร์นแรกของไฟต์ ลงเสาเวททุกตัว ${(P.openerMul * lv).toFixed(2)}x Pm + แปะ Primer ธาตุนั้นทันที`, (lv) => ({ j3HwOpener: P.openerMul * lv })),
    node('hw_a2', 'hw_a', 2, '🛡️', 'Arcane Aegis', 3, (lv) => `ปราการมานา +${(P.aegisEffPer * lv).toFixed(1)} Dmg/Mana · ดาเมจที่ปราการรับสะสมเป็น Amplify สูงสุด +${Math.round(P.aegisAmpMax * 100)}%`, (lv) => ({ j3HwAegis: P.aegisEffPer * lv })),
    node('hw_a3', 'hw_a', 3, '🔮', 'Amplify เข้มข้น', 3, (lv) => `Amplify แรงขึ้น +${lv * 5}% (รวม ${Math.round((P.amp + 0.05 * lv) * 100)}%) · Recognized Spell โอกาส ${lv >= 3 ? 100 : lv * 33}% ทอย Max Roll (${P.recognizedRollMul}x)`, (lv) => ({ j3HwAmp: 0.05 * lv, j3HwMaxRoll: lv >= 3 ? 1 : 0.33 * lv })),
    node('hw_a4', 'hw_a', 4, '💎', 'White Imprison', 1, () => `1 ครั้ง/ไฟต์ HP < ${Math.round(P.imprisonHpAt * 100)}% หรือปราการแตะพื้น: กันดาเมจ ${Math.round(P.imprisonDr * 100)}% ${P.imprisonTurns} เทิร์น + ฟื้น ${Math.round(P.imprisonManaPct * 100)}% Max Mana + ระเบิดคลื่น ${P.imprisonNovaMul}x Pm`, () => ({ j3HwImprison: 1 })),
  ],
  talents: [],
}
