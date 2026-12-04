// 🌟 Mage Awakening ring (Phase 3): grows when the hero reaches the 3rd job (High Wizard / Professor).
// Two outer clusters, each only allocatable while its 3rd job is active (PassiveNode.awaken):
//   🌌 High Wizard (north, past elemental / arcane outer wheels) · 🎓 Professor (south, past manabastion / battle outer wheels).
// Each = 3 minors + 2 notables + 1 keystone + 1 💎 jewel socket.
// Node IDs are save data (`SaveData.passiveNodes`): never rename or remove a shipped ID.
import type { PassiveNode } from '../passive-tree'

const HW = ['highwizard'] as const
const PF = ['professor'] as const
const SOCKET_DESC = () => 'ใส่ Jewel 1 เม็ด: ได้ค่าทุกบรรทัดของ Jewel (สร้าง Jewel จากการ์ดที่แท็บการ์ด)'

export const MAGE_AWAKEN_NODES: readonly PassiveNode[] = [
  // ========== 🌌 HIGH WIZARD CLUSTER (north) ==========
  {
    id: 'aw_hw_m1', job: 'mage', kind: 'minor', sector: 'awaken', awaken: HW,
    x: -205, y: -450, edges: ['mg_n_outer_nw', 'aw_hw_n1'],
    icon: '🔥', name: 'ประกายไฮวิซาร์ด',
    desc: () => 'M.ATK +12 · เจาะเกราะเวท +3%',
    mod: () => ({ matk: 12, magPen: 0.03 }),
    tags: ['elemental', 'arcane'],
  },
  {
    id: 'aw_hw_m2', job: 'mage', kind: 'minor', sector: 'awaken', awaken: HW,
    x: 235, y: -455, edges: ['mg_n_outer_ne', 'aw_hw_n2'],
    icon: '💧', name: 'บ่อมานาไฮวิซาร์ด',
    desc: () => 'Max Mana +25 · ประสิทธิภาพปราการมานา +0.20 Dmg/Mana',
    mod: () => ({ maxRes: 25, mgBarrierEffAdd: 0.2 }),
    tags: ['mana', 'arcane'],
  },
  {
    id: 'aw_hw_n1', job: 'mage', kind: 'notable', sector: 'awaken', awaken: HW,
    x: -120, y: -525, edges: ['aw_hw_m1', 'aw_hw_m3'],
    icon: '🕳️', name: 'แรงโน้มถ่วงฉีกมิติ',
    desc: () => 'Event Horizon ทะลุ M.DEF +10% · ดาเมจ Fusion +15% · Amplify แรงขึ้น +5%',
    mod: () => ({ j3Pierce: 0.1, mgFusionAmp: 0.15, j3HwAmp: 0.05 }),
    tags: ['elemental', 'fusion', 'ult'],
  },
  {
    id: 'aw_hw_n2', job: 'mage', kind: 'notable', sector: 'awaken', awaken: HW,
    x: 125, y: -525, edges: ['aw_hw_m2', 'aw_hw_m3'],
    icon: '💠', name: 'ปราการดูดวิญญาณ',
    desc: () => 'Event Horizon ดูด +3 Mana/ตัว · ประสิทธิภาพปราการมานา +0.35 · M.DEF +5%',
    mod: () => ({ j3HwDrain: 3, mgBarrierEffAdd: 0.35, mdef: 0.05 }),
    tags: ['mana', 'ult'],
  },
  {
    id: 'aw_hw_m3', job: 'mage', kind: 'minor', sector: 'awaken', awaken: HW,
    x: 0, y: -580, edges: ['aw_hw_n1', 'aw_hw_n2', 'aw_hw_k', 'aw_hw_sock'],
    icon: '🌌', name: 'แกนไฮวิซาร์ดตื่นรู้',
    desc: () => 'Event Horizon แรง +15% · Max Mana +25',
    mod: () => ({ u3Pow: 0.15, maxRes: 25 }),
    tags: ['elemental', 'ult'],
  },
  {
    id: 'aw_hw_k', job: 'mage', kind: 'keystone', sector: 'awaken', awaken: HW,
    x: 0, y: -665, edges: ['aw_hw_m3'],
    icon: '🪐', name: 'Singularity Sovereign',
    upside: 'Event Horizon +1 ระลอก · แรง +15% · Recognized Spell ทอย Max Roll เสมอ · ดูด Mana เข้าปราการ +50%',
    downside: 'คูลดาวน์ Ult +1 เทิร์น',
    desc: () => 'Event Horizon +1 ระลอก · แรง +15% · Recognized Spell ทอย Max Roll เสมอ · ดูด Mana เข้าปราการ +50% | ข้อเสีย: คูลดาวน์ Ult +1 เทิร์น',
    mod: () => ({ mgSingularity: 1, u3Pow: 0.15, swUltCdAdd: 1 }),
    tags: ['elemental', 'mana', 'ult'],
  },
  {
    id: 'aw_hw_sock', job: 'mage', kind: 'socket', sector: 'awaken', awaken: HW,
    x: 0, y: -490, edges: ['aw_hw_m3'],
    icon: '💎', name: 'ช่อง Jewel ตื่นรู้ (High Wizard)',
    desc: SOCKET_DESC,
    mod: () => ({}),
    tags: ['jewel'],
  },

  // ========== 🎓 PROFESSOR CLUSTER (south) ==========
  {
    id: 'aw_pf_m1', job: 'mage', kind: 'minor', sector: 'awaken', awaken: PF,
    x: 225, y: 450, edges: ['mg_n_outer_se', 'aw_pf_n1'],
    icon: '💧', name: 'ธารมานาศาสตราจารย์',
    desc: () => 'Max Mana +25 · ฟื้น Mana +3/เทิร์น',
    mod: () => ({ maxRes: 25, resRegen: 1 }),
    tags: ['mana', 'battle'],
  },
  {
    id: 'aw_pf_m2', job: 'mage', kind: 'minor', sector: 'awaken', awaken: PF,
    x: -195, y: 465, edges: ['mg_n_outer_sw', 'aw_pf_n2'],
    icon: '📖', name: 'ตำราศาสตราจารย์',
    desc: () => 'M.ATK +10 · คริเวท +3%',
    mod: () => ({ matk: 10, spellCrit: 0.03 }),
    tags: ['battle', 'arcane'],
  },
  {
    id: 'aw_pf_n1', job: 'mage', kind: 'notable', sector: 'awaken', awaken: PF,
    x: 125, y: 525, edges: ['aw_pf_m1', 'aw_pf_m3'],
    icon: '🔁', name: 'ทวิอาคมสะท้อน',
    desc: () => 'Double Casting ยิงซ้ำแรง +15% · Soul Change +1 ขั้น · Max HP +100',
    mod: () => ({ j3PfDcMul: 0.15, j3PfSoulChange: 1, maxHp: 100 }),
    tags: ['mana', 'battle'],
  },
  {
    id: 'aw_pf_n2', job: 'mage', kind: 'notable', sector: 'awaken', awaken: PF,
    x: -125, y: 525, edges: ['aw_pf_m2', 'aw_pf_m3'],
    icon: '⚗️', name: 'เร่งปฏิกิริยาธาตุ',
    desc: () => 'ปฏิกิริยาคริคืน Mana +3 · ตราธาตุนาน +1 เทิร์น · ดาเมจคริ Auto/On-Hit +15%',
    mod: () => ({ j3PfCritMana: 3, j3PfMarkTurns: 1, procCritMul: 0.15 }),
    tags: ['battle', 'elemental'],
  },
  {
    id: 'aw_pf_m3', job: 'mage', kind: 'minor', sector: 'awaken', awaken: PF,
    x: 0, y: 580, edges: ['aw_pf_n1', 'aw_pf_n2', 'aw_pf_k', 'aw_pf_sock'],
    icon: '🎓', name: 'แกนศาสตราจารย์ตื่นรู้',
    desc: () => 'Soul Burst แรง +15% · ความเร็วโจมตี +0.06',
    mod: () => ({ u3Pow: 0.15, aspd: 0.06 }),
    tags: ['battle', 'ult'],
  },
  {
    id: 'aw_pf_k', job: 'mage', kind: 'keystone', sector: 'awaken', awaken: PF,
    x: 0, y: 665, edges: ['aw_pf_m3'],
    icon: '🔺', name: 'Grand Alchemist',
    upside: 'โอกาส +50% ที่ตราธาตุไม่หายหลังจุดปฏิกิริยา · Convergence แรง +30% · Primer สกิล 2 นับเป็น 2 ชั้น',
    downside: 'ตีปกติกายภาพ −20%',
    desc: () => 'โอกาส +50% ที่ตราธาตุไม่หายหลังจุดปฏิกิริยา · Convergence แรง +30% · Primer สกิล 2 นับเป็น 2 ชั้น | ข้อเสีย: ตีปกติกายภาพ −20%',
    mod: () => ({ mgAlchemist: 1, basicDmg: -0.2 }),
    tags: ['battle', 'elemental', 'ult'],
  },
  {
    id: 'aw_pf_sock', job: 'mage', kind: 'socket', sector: 'awaken', awaken: PF,
    x: 0, y: 490, edges: ['aw_pf_m3'],
    icon: '💎', name: 'ช่อง Jewel ตื่นรู้ (Professor)',
    desc: SOCKET_DESC,
    mod: () => ({}),
    tags: ['jewel'],
  },
]
