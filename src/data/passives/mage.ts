// 🔮 Mage-Line PoE Passive Constellation (Phase 3: Mage / Wizard / Sage / High Wizard / Professor).
// 85 nodes: 1 origin + 38 minors + 22 notables + 6 keystones across 4 sectors + Inner Ring Highway + 4 Outer Bridges + 4 Outer Wheels
// + 4 💎 jewel sockets (one past each bridge) + 14 🌟 Awakening ring nodes (mage-awaken.ts: High Wizard / Professor, 3rd job only).
// Replaces the legacy Mage / Wizard / Sage talents (mg_t* · wz_t* · sg_t*): their effects live on nodes here.
// Node IDs are save data (`SaveData.passiveNodes`): never rename or remove a shipped ID.
import type { PassiveCtx, PassiveKind, PassiveNode, PassiveSector, PassiveTreeDef } from '../passive-tree'
import type { Stats } from '../stats'
import { MAGE_AWAKEN_NODES } from './mage-awaken'

type Mod = Partial<Stats>
type Variant = readonly [desc: string, mod: Mod]
const SOCKET_DESC = 'ใส่ Jewel 1 เม็ด: ได้ค่าทุกบรรทัดของ Jewel (สร้าง Jewel จากการ์ดที่แท็บการ์ด)'

const fixed = (
  id: string, kind: PassiveKind, sector: PassiveSector, x: number, y: number, edges: readonly string[],
  icon: string, name: string, tags: readonly string[], text: string, mod: Mod,
): PassiveNode => ({ id, job: 'mage', kind, sector, x, y, edges, icon, name, desc: () => text, mod: () => ({ ...mod }), tags })

const adaptive = (
  id: string, sector: PassiveSector, x: number, y: number, edges: readonly string[],
  icon: string, name: string, tags: readonly string[], v: { base: Variant; wizard: Variant; sage: Variant },
): PassiveNode => {
  const pick = (ctx?: PassiveCtx): Variant => (ctx?.job2 === 'wizard' ? v.wizard : ctx?.job2 === 'sage' ? v.sage : v.base)
  return { id, job: 'mage', kind: 'notable', sector, x, y, edges, icon, name, desc: (ctx) => pick(ctx)[0], mod: (ctx) => ({ ...pick(ctx)[1] }), tags }
}

const keystone = (
  id: string, sector: PassiveSector, x: number, y: number, edges: readonly string[],
  icon: string, name: string, tags: readonly string[], upside: string, downside: string, mod: Mod,
): PassiveNode => ({ ...fixed(id, 'keystone', sector, x, y, edges, icon, name, tags, `${upside} | ข้อเสีย: ${downside}`, mod), upside, downside })

const socket = (
  id: string, sector: PassiveSector, x: number, y: number, edges: readonly string[],
  icon: string, name: string, tags: readonly string[],
): PassiveNode => fixed(id, 'socket', sector, x, y, edges, icon, name, tags, SOCKET_DESC, {})

const NODES: readonly PassiveNode[] = [
  // ========== CENTER ORIGIN (1) ==========
  fixed('mg_origin', 'origin', 'core', 0, 0, ['mg_m_elem1', 'mg_m_arc1', 'mg_m_mana1', 'mg_m_bat1'], '🔮', 'หัวใจจอมเวท', ['elemental', 'arcane', 'mana', 'battle'], 'จุดเริ่มต้นสายอาชีพจอมเวท (ฟรี · ไม่เสียแต้ม) — เชื่อมออกสู่ 4 เขตพลัง: ธาตุ & ร่ายใหญ่ · ศรมนต์ & คริเวท · ปราการมานา · ศาสตราวุธปราชญ์', {}),

  // ========== INNER RING HIGHWAY (8 minors) ==========
  fixed('mg_m_elem1', 'minor', 'elemental', -85, -75, ['mg_origin', 'mg_m_ring_n', 'mg_m_ring_w', 'mg_n_elem_disc', 'mg_m_elem2'], '🔥', 'ประกายธาตุแรก', ['elemental'], 'M.ATK +6 · พลังธาตุ +3%', { matk: 6, elemDmg: 0.03 }),
  fixed('mg_m_arc1', 'minor', 'arcane', 85, -75, ['mg_origin', 'mg_m_ring_n', 'mg_m_ring_e', 'mg_n_quickcast', 'mg_m_arc2'], '✨', 'ศรเวทเริ่มต้น', ['arcane'], 'ศรมนต์แรง +5% · สกิลคริ +2%', { s1Pow: 0.05, skillCrit: 0.02 }),
  fixed('mg_m_mana1', 'minor', 'manabastion', 85, 75, ['mg_origin', 'mg_m_ring_e', 'mg_m_ring_s', 'mg_n_mana_well', 'mg_m_mana2'], '💠', 'ปราการเบื้องต้น', ['mana'], 'Max Mana +12 · ประสิทธิภาพปราการ +0.10 Dmg/Mana', { maxRes: 12, mgBarrierEffAdd: 0.1 }),
  fixed('mg_m_bat1', 'minor', 'battle', -85, 75, ['mg_origin', 'mg_m_ring_s', 'mg_m_ring_w', 'mg_n_sage_blade', 'mg_m_bat2'], '📖', 'คมศาสตราวุธ', ['battle'], 'P.ATK +5 · M.ATK +5', { atk: 5, matk: 5 }),
  fixed('mg_m_ring_n', 'minor', 'core', 0, -95, ['mg_m_elem1', 'mg_m_arc1', 'mg_n_fusion_spark', 'mg_n_spell_focus'], '🌀', 'วงแหวนธาตุอาคม', ['elemental', 'arcane'], 'M.ATK +5 · เวทคริ +2% (ทางเชื่อม ธาตุ ↔ ศรมนต์)', { matk: 5, spellCrit: 0.02 }),
  fixed('mg_m_ring_e', 'minor', 'core', 115, 0, ['mg_m_arc1', 'mg_m_mana1'], '🌀', 'วงแหวนอาคมมานา', ['arcane', 'mana'], 'Max Mana +10 · สกิลคริ +2% (ทางเชื่อม ศรมนต์ ↔ ปราการ)', { maxRes: 10, skillCrit: 0.02 }),
  fixed('mg_m_ring_s', 'minor', 'core', 0, 95, ['mg_m_mana1', 'mg_m_bat1', 'mg_n_aegis_pulse', 'mg_n_sage_tempo'], '🌀', 'วงแหวนปราการปราชญ์', ['mana', 'battle'], 'Max HP +45 · ฟื้น Mana +1.5/เทิร์น (ทางเชื่อม ปราการ ↔ ปราชญ์)', { maxHp: 45, resRegen: 0.5 }),
  fixed('mg_m_ring_w', 'minor', 'core', -115, 0, ['mg_m_bat1', 'mg_m_elem1'], '🌀', 'วงแหวนปราชญ์ธาตุ', ['battle', 'elemental'], 'P.ATK +4 · พลังธาตุ +3% (ทางเชื่อม ปราชญ์ ↔ ธาตุ)', { atk: 4, elemDmg: 0.03 }),

  // ========== 4 OUTER CROSS-BUILD BRIDGES (4 minors) ==========
  fixed('mg_m_bridge_n', 'minor', 'elemental', 0, -195, ['mg_n_fusion_spark', 'mg_n_spell_focus', 'mg_k_equil'], '🌉', 'สะพานผสานธาตุ', ['elemental', 'arcane', 'fusion'], 'ดาเมจ Fusion +8% · เจาะเวท +3%', { mgFusionAmp: 0.08, magPen: 0.03 }),
  fixed('mg_m_bridge_e', 'minor', 'arcane', 305, 0, ['mg_m_arc3', 'mg_k_archmage', 'mg_m_mana3', 'mg_n_adapt_barrier'], '🌉', 'สะพานอาคมปราการ', ['arcane', 'mana'], 'Max Mana +18 · M.DEF +3%', { maxRes: 18, mdef: 0.03 }),
  fixed('mg_m_bridge_s', 'minor', 'manabastion', 0, 200, ['mg_n_aegis_pulse', 'mg_k_medusa', 'mg_n_sage_tempo', 'mg_m_bat4'], '🌉', 'สะพานมานาศาสตรา', ['mana', 'battle'], 'ฟื้น Mana +3/เทิร์น · P.DEF +5', { resRegen: 1, def: 5 }),
  fixed('mg_m_bridge_w', 'minor', 'battle', -305, 0, ['mg_m_elem3', 'mg_n_meteor_craft', 'mg_m_bat3'], '🌉', 'สะพานศาสตราธาตุ', ['battle', 'elemental'], 'M.ATK +8 · พลังธาตุ +4%', { matk: 8, elemDmg: 0.04 }),

  // ========== 🔥 ELEMENTAL (NW): Elements, Big Casts, Fusion ==========
  fixed('mg_n_elem_disc', 'notable', 'elemental', -175, -75, ['mg_m_elem1', 'mg_m_elem2', 'mg_m_elem3'], '🔥', 'ลูกศิษย์ธาตุ', ['elemental', 'ult'], 'Ult +12% · ไฟซ้อนจาก Ult +1 · เริ่มเวฟได้บาเรีย 1.2x M.ATK', { mgUltAmp: 0.12, mgFireStack: 1, mgWaveBarrier: 1.2 }),
  fixed('mg_m_elem2', 'minor', 'elemental', -145, -155, ['mg_m_elem1', 'mg_n_elem_disc', 'mg_n_fusion_spark', 'mg_n_adapt_ult'], '☄️', 'เชื้อไฟสวรรค์', ['elemental', 'ult'], 'Ult +6% · M.ATK +7', { ultPow: 0.06, matk: 7 }),
  fixed('mg_n_fusion_spark', 'notable', 'elemental', -75, -180, ['mg_m_ring_n', 'mg_m_elem2', 'mg_m_bridge_n', 'mg_k_equil'], '⚗️', 'ประกายปฏิกิริยา', ['elemental', 'fusion'], 'ดาเมจ Fusion +15% · พลังธาตุ +8%', { mgFusionAmp: 0.15, elemDmg: 0.08 }),
  fixed('mg_m_elem3', 'minor', 'elemental', -260, -85, ['mg_n_elem_disc', 'mg_n_meteor_craft', 'mg_m_bridge_w'], '⚡', 'กระแสไหลเวียน', ['elemental'], 'เจาะเกราะเวท +4% · พลังธาตุ +4%', { magPen: 0.04, elemDmg: 0.04 }),
  fixed('mg_n_meteor_craft', 'notable', 'elemental', -340, -135, ['mg_m_elem3', 'mg_m_bridge_w', 'mg_k_wheel'], '🌠', 'คลังมหาเวท', ['elemental', 'ult'], 'Ult และ Ult วิวัฒน์แรง +12% · บาเรีย Ult น้ำแข็ง +0.30x M.ATK', { ultPow: 0.12, ult2Pow: 0.12, iceBarrier: 0.3 }),
  adaptive('mg_n_adapt_ult', 'elemental', -230, -195, ['mg_m_elem2', 'mg_k_wheel', 'mg_k_equil'], '🌩️', 'วิถีมหาเวท', ['elemental', 'ult'], {
    base: ['ปรับตามสาย 🔮 Mage: Ult +14% · M.ATK +10 · บาเรีย Ult น้ำแข็ง +0.25x M.ATK', { ultPow: 0.14, matk: 10, iceBarrier: 0.25 }],
    wizard: ['ปรับตามสาย 🌩️ Wizard: Meteor Storm +15%/ลูก · LoV +15%/ฮิต · Storm Gust +15%/ฮิต', { j2MeteorMul: 0.15, j2LovMul: 0.15, j2GustMul: 0.15 }],
    sage: ['ปรับตามสาย 📖 Sage: Dispell + Spell Breaker แรง +20% · Endow แรง +8% · เจาะเวท +6%', { ult2Pow: 0.2, j2EndowAmp: 0.08, magPen: 0.06 }],
  }),
  keystone('mg_k_wheel', 'elemental', -345, -225, ['mg_n_meteor_craft', 'mg_n_adapt_ult'], '🔄', 'Prismatic Wheel', ['elemental', 'fusion', 'ult'],
    'เปิดวงล้อธาตุ (Ult หมุน ⚡→🔥→❄️) · คูลดาวน์ Ult −1 · ดาเมจ Fusion +25%',
    'Max Mana −20 · งดโบนัส Mono Overcharge',
    { elemWheel: 1, mgUltCd: -1, mgFusionAmp: 0.25, maxRes: -20, mgNoMono: 1 }),
  keystone('mg_k_equil', 'elemental', -75, -260, ['mg_n_fusion_spark', 'mg_n_adapt_ult', 'mg_m_bridge_n'], '♾️', 'Elemental Equilibrium', ['elemental', 'fusion'],
    'ร่ายธาตุ/อาร์เคนคนละชนิดกับสกิลก่อนหน้าแรงขึ้น +30% · ดาเมจ Fusion +15%',
    'ร่ายธาตุเดิมติดกันเบาลง −15%',
    { mgEquil: 1, mgFusionAmp: 0.15 }),
  fixed('mg_m_elem4', 'minor', 'elemental', -420, -155, ['mg_n_meteor_craft', 'mg_n_twin_cast', 'mg_m_elem5'], '❄️', 'ผลึกหนา', ['elemental', 'ult'], 'Ult วิวัฒน์ +6% · บาเรีย Ult น้ำแข็ง +0.15x M.ATK', { ult2Pow: 0.06, iceBarrier: 0.15 }),
  fixed('mg_m_elem5', 'minor', 'elemental', -440, -235, ['mg_m_elem4', 'mg_k_wheel', 'mg_n_twin_cast'], '🔥', 'เผาลึก', ['elemental'], 'เพดานเผา +2 stack · เผาแรง +2% M.ATK', { burnCap: 2, burnTick: 0.02 }),
  fixed('mg_n_twin_cast', 'notable', 'elemental', -495, -195, ['mg_m_elem4', 'mg_m_elem5'], '👯', 'ร่ายคู่สะท้อน', ['elemental', 'ult'], 'Ult ร่ายซ้ำครั้งที่ 2 (65% ต่อครั้ง) · คูลดาวน์ Ult +1 เทิร์น', { mgDoubleCast: 0.65, mgUltCd: 1 }),
  fixed('mg_m_elem6', 'minor', 'elemental', -255, -285, ['mg_n_adapt_ult', 'mg_k_wheel', 'mg_n_outer_nw'], '⚡', 'ช็อตลึก', ['elemental'], 'พลังธาตุ +6% · เวทคริ +3%', { elemDmg: 0.06, spellCrit: 0.03 }),
  fixed('mg_m_elem7', 'minor', 'elemental', -165, -325, ['mg_k_equil', 'mg_m_elem6', 'mg_n_outer_nw'], '🔮', 'ศูนย์รวมธาตุ', ['elemental', 'ult'], 'ทักษะ 3 แรง +10% · M.ATK +8', { s3Pow: 0.1, matk: 8 }),
  adaptive('mg_n_outer_nw', 'elemental', -245, -360, ['mg_m_elem6', 'mg_m_elem7', 'aw_hw_m1'], '🌋', 'เจ้าแห่งมหาธาตุ', ['elemental', 'ult'], {
    base: ['ปรับตามสาย 🔮 Mage: Ult +15% · ดาเมจ Fusion +15% · M.ATK +12', { ultPow: 0.15, mgFusionAmp: 0.15, matk: 12 }],
    wizard: ['ปรับตามสาย 🌩️ Wizard: Storm Gust +20% · มหาเวทธาตุ +15% · คูลดาวน์ Ult −1', { s3Pow: 0.2, ult2Pow: 0.15, mgUltCd: -1 }],
    sage: ['ปรับตามสาย 📖 Sage: Endow +10% · นาน +2 เทิร์น · พลังธาตุ +12%', { j2EndowAmp: 0.1, j2EndowTurns: 2, elemDmg: 0.12 }],
  }),

  // ========== ✨ ARCANE (NE): ศรมนต์, Spell Crit, M.PEN ==========
  fixed('mg_n_quickcast', 'notable', 'arcane', 175, -75, ['mg_m_arc1', 'mg_m_arc2', 'mg_m_arc3'], '💨', 'ร่ายไว', ['arcane'], 'ศรมนต์แรง +18% · สกิลคริ +4%', { s1Pow: 0.18, skillCrit: 0.04 }),
  fixed('mg_m_arc2', 'minor', 'arcane', 145, -155, ['mg_m_arc1', 'mg_n_quickcast', 'mg_n_spell_focus', 'mg_n_adapt_crit'], '🎯', 'เวทแม่นยำ', ['arcane'], 'เวทคริ +3% · สกิลคริ +3%', { spellCrit: 0.03, skillCrit: 0.03 }),
  fixed('mg_n_spell_focus', 'notable', 'arcane', 80, -180, ['mg_m_ring_n', 'mg_m_arc2', 'mg_m_bridge_n', 'mg_m_arc4'], '👁️', 'สมาธิสูง', ['arcane', 'ult'], 'คูลดาวน์ Ult −1 · ร่าย Ult คืน +15 Mana · เจาะเวท +6%', { mgUltCd: -1, mgUltMana: 15, magPen: 0.06 }),
  fixed('mg_m_arc3', 'minor', 'arcane', 260, -85, ['mg_n_quickcast', 'mg_n_adapt_crit', 'mg_m_bridge_e', 'mg_k_archmage'], '✨', 'พริบตาหลบหลีก', ['arcane'], 'หลบ 1 ครั้งแรกของทุกเวฟแน่นอน · ความเร็วโจมตี +0.05', { waveDodge: 1, aspd: 0.05 }),
  adaptive('mg_n_adapt_crit', 'arcane', 255, -165, ['mg_m_arc2', 'mg_m_arc3', 'mg_k_glass'], '💥', 'ปรมาจารย์คริเวท', ['arcane'], {
    base: ['ปรับตามสาย 🔮 Mage: เวทคริ +6% · ดาเมจคริ +15% · M.ATK +10', { spellCrit: 0.06, critMul: 0.15, matk: 10 }],
    wizard: ['ปรับตามสาย 🌩️ Wizard: เวทคริ +7% · LoV มึน +4% · M.ATK +10', { spellCrit: 0.07, j2LovStun: 0.04, matk: 10 }],
    sage: ['ปรับตามสาย 📖 Sage: ดาเมจคริ On-Hit/Auto Spell +22% · เวทคริ +5%', { procCritMul: 0.22, spellCrit: 0.05 }],
  }),
  fixed('mg_m_arc4', 'minor', 'arcane', 165, -245, ['mg_n_spell_focus', 'mg_m_arc2', 'mg_k_glass'], '🔮', 'เจาะทะลวงมนตรา', ['arcane'], 'เจาะเกราะเวท +5% · M.ATK +8', { magPen: 0.05, matk: 8 }),
  keystone('mg_k_glass', 'arcane', 275, -245, ['mg_m_arc4', 'mg_n_adapt_crit'], '🔮', 'Arcane Glass', ['arcane'],
    'M.ATK +18% · เวทคริ +10% · เจาะเกราะเวท +12%',
    'P.DEF −30% · Max HP −15%',
    { mgMatkPct: 0.18, spellCrit: 0.1, magPen: 0.12, mgDefCut: 0.3, mgHpPct: -0.15 }),
  fixed('mg_m_arc5', 'minor', 'arcane', 205, -330, ['mg_m_arc4', 'mg_k_glass', 'mg_n_outer_ne'], '🌊', 'กระแสล้น', ['arcane'], 'ศรมนต์แรง +8% · Max Mana +12', { s1Pow: 0.08, maxRes: 12 }),
  fixed('mg_m_arc6', 'minor', 'arcane', 350, -300, ['mg_k_glass', 'mg_n_outer_ne', 'mg_m_mana8'], '✨', 'ปลายคทาคม', ['arcane'], 'ดาเมจคริ +12% · สกิลคริ +4%', { critMul: 0.12, skillCrit: 0.04 }),
  adaptive('mg_n_outer_ne', 'arcane', 285, -365, ['mg_m_arc5', 'mg_m_arc6', 'aw_hw_m2'], '🌠', 'พลังล้นทะลัก', ['arcane'], {
    base: ['ปรับตามสาย 🔮 Mage: ต้นเทิร์น Mana ≥ 90% → ศรมนต์ 1.7x · ศรมนต์แรง +10%', { mgOverflow: 1.7, s1Pow: 0.1 }],
    wizard: ['ปรับตามสาย 🌩️ Wizard: Mana ≥ 90% ศรมนต์ 1.6x · M.ATK +14 · เวทคริ +5%', { mgOverflow: 1.6, matk: 14, spellCrit: 0.05 }],
    sage: ['ปรับตามสาย 📖 Sage: ศาสตราวุธธาตุ +18% · Auto Spell +6% · สกิลคริ +5%', { s1Pow: 0.18, j2AutoChance: 0.06, skillCrit: 0.05 }],
  }),

  // ========== 🐍 MANA BASTION (SE + east wheel): Medusa Barrier, Max Mana, Regen ==========
  keystone('mg_k_archmage', 'manabastion', 355, -125, ['mg_m_arc3', 'mg_m_bridge_e'], '⚡', 'Archmage Overload', ['mana', 'arcane', 'ult'],
    'สกิลที่ใช้ Mana จ่ายแพงขึ้น +50% แต่บวก Flat Magic Damage +25% ของ Mana ที่จ่าย',
    'ฟื้น Mana −20%',
    { mgArchmage: 1, resRegenCut: 0.2 }),
  fixed('mg_n_mana_well', 'notable', 'manabastion', 175, 75, ['mg_m_mana1', 'mg_m_mana2', 'mg_m_mana3'], '🏺', 'คลังมานาลึก', ['mana'], 'Max Mana +35 · ฟื้น Mana +3/เทิร์น', { maxRes: 35, resRegen: 1 }),
  fixed('mg_m_mana2', 'minor', 'manabastion', 145, 155, ['mg_m_mana1', 'mg_n_mana_well', 'mg_n_aegis_pulse', 'mg_n_emergency'], '🔷', 'เกราะจิตใจ', ['mana'], 'M.DEF +4% · Max Mana +15', { mdef: 0.04, maxRes: 15 }),
  fixed('mg_n_aegis_pulse', 'notable', 'manabastion', 80, 180, ['mg_m_ring_s', 'mg_m_mana2', 'mg_m_bridge_s', 'mg_k_medusa'], '🛡️', 'ชีพจรมานา', ['mana'], 'ดูดซับปราการ +6% · ประสิทธิภาพปราการ +0.35 Dmg/Mana · โล่แรง +8%', { mgBarrierAbsorbAdd: 0.06, mgBarrierEffAdd: 0.35, shieldAmp: 0.08 }),
  fixed('mg_m_mana3', 'minor', 'manabastion', 260, 85, ['mg_n_mana_well', 'mg_m_bridge_e', 'mg_n_adapt_barrier'], '💧', 'หยดมานา', ['mana'], 'ฟื้น Mana +3/เทิร์น · ต้านทาน +4%', { resRegen: 1, tenacity: 0.04 }),
  adaptive('mg_n_adapt_barrier', 'manabastion', 355, 125, ['mg_m_mana3', 'mg_m_bridge_e', 'mg_n_emergency'], '🧱', 'ปราการต้านเวท', ['mana'], {
    base: ['ปรับตามสาย 🔮 Mage: ประสิทธิภาพปราการ +0.40 · M.DEF +5% · Max HP +65', { mgBarrierEffAdd: 0.4, mdef: 0.05, maxHp: 65 }],
    wizard: ['ปรับตามสาย 🌩️ Wizard: ประสิทธิภาพปราการ +0.45 · M.DEF +6% · Max HP +75', { mgBarrierEffAdd: 0.45, mdef: 0.06, maxHp: 75 }],
    sage: ['ปรับตามสาย 📖 Sage: Magic Rod ดูด +4 Mana · M.DEF +6% · Max HP +70', { j2MagicRod: 4, mdef: 0.06, maxHp: 70 }],
  }),
  fixed('mg_n_emergency', 'notable', 'manabastion', 240, 195, ['mg_m_mana2', 'mg_n_adapt_barrier', 'mg_k_medusa'], '💠', 'มานาฉุกเฉิน', ['mana'], 'HP < 30% ครั้งแรก → ฟื้น Mana เต็ม + บาเรีย 2x M.ATK · M.DEF +4%', { mgEmergency: 2, mdef: 0.04 }),
  keystone('mg_k_medusa', 'manabastion', 75, 260, ['mg_n_aegis_pulse', 'mg_n_emergency', 'mg_m_bridge_s'], '💠', 'Aegis of Mana', ['mana'],
    'ปราการมานาดูดซับ +25% (สูงสุด 75%) · ประสิทธิภาพ +1.0 Dmg/Mana · ดูดจนเหลือพื้น 0%',
    'Max HP −30%',
    { mgMedusaKeystone: 1, mgHpPct: -0.3 }),
  fixed('mg_m_mana8', 'minor', 'manabastion', 425, -215, ['mg_m_arc6', 'mg_k_archmage', 'mg_n_ward_boom'], '💥', 'สะเก็ดบาเรีย', ['mana'], 'บาเรียแตก: ระเบิด 1.0x M.ATK · Max Mana +15', { barrierBoom: 1.0, maxRes: 15 }),
  fixed('mg_m_mana9', 'minor', 'manabastion', 435, -125, ['mg_k_archmage', 'mg_m_bridge_e', 'mg_n_ward_boom'], '🪨', 'จิตนิ่ง', ['mana'], 'ต้านทาน +6% · M.DEF +4%', { tenacity: 0.06, mdef: 0.04 }),
  fixed('mg_n_ward_boom', 'notable', 'manabastion', 495, -175, ['mg_m_mana8', 'mg_m_mana9'], '💣', 'บาเรียระเบิด', ['mana'], 'บาเรียแตก → ระเบิด 1.6x M.ATK + ผลักเทิร์น · Max Mana +20 · บาเรีย −10%', { barrierBoom: 1.6, maxRes: 20, mgBarrierCut: 0.1 }),
  fixed('mg_m_mana4', 'minor', 'manabastion', 435, 125, ['mg_n_adapt_barrier', 'mg_m_bridge_e', 'mg_n_fortress'], '❤️', 'กายทนอาคม', ['mana'], 'Max HP +75 · P.DEF +6', { maxHp: 75, def: 6 }),
  fixed('mg_m_mana5', 'minor', 'manabastion', 420, 215, ['mg_n_adapt_barrier', 'mg_n_emergency', 'mg_n_fortress'], '🛡️', 'ม่านเวทหนา', ['mana'], 'โล่แรง +10% · ดูดซับปราการ +4%', { shieldAmp: 0.1, mgBarrierAbsorbAdd: 0.04 }),
  fixed('mg_n_fortress', 'notable', 'manabastion', 495, 175, ['mg_m_mana4', 'mg_m_mana5'], '🏰', 'ปราการนิรันดร์', ['mana'], 'ประสิทธิภาพปราการ +0.50 Dmg/Mana · ดูดซับ +6% · Max HP +110 · P.DEF +10', { mgBarrierEffAdd: 0.5, mgBarrierAbsorbAdd: 0.06, maxHp: 110, def: 10 }),
  fixed('mg_m_mana6', 'minor', 'manabastion', 285, 275, ['mg_n_emergency', 'mg_m_mana5', 'mg_n_outer_se'], '💧', 'น้ำพุอาคม', ['mana'], 'Max Mana +20 · ฟื้น Mana +3/เทิร์น', { maxRes: 20, resRegen: 1 }),
  fixed('mg_m_mana7', 'minor', 'manabastion', 165, 315, ['mg_k_medusa', 'mg_m_mana6', 'mg_n_outer_se'], '🌀', 'เกราะสะท้อนมนต์', ['mana'], 'M.DEF +5% · โล่แรง +6%', { mdef: 0.05, shieldAmp: 0.06 }),
  adaptive('mg_n_outer_se', 'manabastion', 255, 355, ['mg_m_mana6', 'mg_m_mana7', 'aw_pf_m1'], '💠', 'หัวใจปราการมานา', ['mana'], {
    base: ['ปรับตามสาย 🔮 Mage: Max Mana +35 · ประสิทธิภาพปราการ +0.45 · ฟื้น Mana +4.5/เทิร์น', { maxRes: 35, mgBarrierEffAdd: 0.45, resRegen: 1.5 }],
    wizard: ['ปรับตามสาย 🌩️ Wizard: Max Mana +35 · ประสิทธิภาพปราการ +0.50 · M.DEF +6%', { maxRes: 35, mgBarrierEffAdd: 0.5, mdef: 0.06 }],
    sage: ['ปรับตามสาย 📖 Sage: Max Mana +35 · Magic Rod ดูด +5 · M.DEF +6%', { maxRes: 35, j2MagicRod: 5, mdef: 0.06 }],
  }),

  // ========== 📖 BATTLE / SAGE HYBRID (SW): P.ATK/M.ATK, ASPD, Auto Spell, On-Hit ==========
  fixed('mg_n_sage_blade', 'notable', 'battle', -175, 75, ['mg_m_bat1', 'mg_m_bat2', 'mg_m_bat3'], '⚔️', 'นักรบตำรา', ['battle'], 'P.ATK +9 · M.ATK +9 · ความเร็วโจมตี +0.06', { atk: 9, matk: 9, aspd: 0.06 }),
  fixed('mg_m_bat2', 'minor', 'battle', -145, 155, ['mg_m_bat1', 'mg_n_sage_blade', 'mg_n_sage_tempo', 'mg_n_spell_strike'], '💨', 'ฟันร่ายฉับไว', ['battle'], 'ความเร็วโจมตี +0.07 · HIT +8', { aspd: 0.07, hit: 8 }),
  fixed('mg_n_sage_tempo', 'notable', 'battle', -80, 180, ['mg_m_ring_s', 'mg_m_bat2', 'mg_m_bridge_s', 'mg_m_bat4'], '📖', 'ศาสตราวุธฉับพลัน', ['battle'], 'คอมโบ +5% · ดาเมจคอมโบ +10% · Auto Spell +6%', { combo: 0.05, comboDmg: 0.1, j2AutoChance: 0.06 }),
  fixed('mg_m_bat3', 'minor', 'battle', -260, 85, ['mg_n_sage_blade', 'mg_m_bridge_w', 'mg_n_spell_strike'], '🎯', 'คมเวทประชิด', ['battle'], 'P.ATK +6 · ดูดเลือด +2%', { atk: 6, lifesteal: 0.02 }),
  fixed('mg_n_spell_strike', 'notable', 'battle', -255, 180, ['mg_m_bat2', 'mg_m_bat3', 'mg_k_spellblade'], '✴️', 'ระเบิดพลังเสริม', ['battle'], 'ดาเมจคริ On-Hit/Auto Spell +22% · ตีปกติแรง +10%', { procCritMul: 0.22, basicDmg: 0.1 }),
  fixed('mg_m_bat4', 'minor', 'battle', -160, 250, ['mg_n_sage_tempo', 'mg_m_bridge_s', 'mg_k_spellblade'], '⚡', 'กระตุ้นอาคม', ['battle'], 'สกิลคริ +4% · เวทคริ +4%', { skillCrit: 0.04, spellCrit: 0.04 }),
  keystone('mg_k_spellblade', 'battle', -295, 255, ['mg_n_spell_strike', 'mg_m_bat4'], '⚔️', 'Spellblade Conduit', ['battle', 'arcane'],
    'แปลง 30% ของ M.ATK → P.ATK (สูงสุด +300) · Auto Spell และ On-Hit ใช้ค่าคริสูงสุด (Skill/Spell Crit)',
    'ดาเมจเวทจาก Ult และ Ult วิวัฒน์ −20%',
    { mgSpellblade: 1, ultPow: -0.2, ult2Pow: -0.2 }),
  fixed('mg_m_bat5', 'minor', 'battle', -365, 135, ['mg_m_bridge_w', 'mg_n_spell_strike', 'mg_n_perks_edge'], '🔥', 'เพลิงแฝงคม', ['battle', 'elemental'], 'Fire Bolt +10% · P.ATK +6', { j2FireDmg: 0.1, atk: 6 }),
  fixed('mg_m_bat6', 'minor', 'battle', -415, 215, ['mg_m_bat5', 'mg_k_spellblade', 'mg_n_perks_edge'], '❄️', 'น้ำแข็งแฝงคม', ['battle', 'elemental'], 'Permafrost +12% · Chain Lightning +10%', { j2IceDmg: 0.12, j2LightDmg: 0.1 }),
  fixed('mg_n_perks_edge', 'notable', 'battle', -480, 170, ['mg_m_bat5', 'mg_m_bat6'], '🌩️', 'ตรีธาตุประจัญบาน', ['battle', 'elemental'], 'Auto Spell แรง +15% · Fire/Lightning/Ice On-Hit แรง +12%', { j2AutoMul: 0.15, j2FireDmg: 0.12, j2LightDmg: 0.12, j2IceDmg: 0.12 }),
  fixed('mg_m_bat7', 'minor', 'battle', -240, 335, ['mg_k_spellblade', 'mg_m_bat4', 'mg_n_outer_sw'], '❤️', 'กายนักปราชญ์', ['battle'], 'Max HP +75 · P.DEF +6', { maxHp: 75, def: 6 }),
  fixed('mg_m_bat8', 'minor', 'battle', -120, 330, ['mg_m_bat4', 'mg_m_bridge_s', 'mg_n_outer_sw'], '💨', 'ก้าวพริ้วปราชญ์', ['battle'], 'ความเร็วโจมตี +0.08 · FLEE +6', { aspd: 0.08, flee: 6 }),
  adaptive('mg_n_outer_sw', 'battle', -185, 380, ['mg_m_bat7', 'mg_m_bat8', 'aw_pf_m2'], '📜', 'ปราชญ์ผู้หยั่งรู้', ['battle', 'arcane'], {
    base: ['ปรับตามสาย 🔮 Mage: ศรมนต์แรง +15% · ความเร็วโจมตี +0.08 · M.ATK +10', { s1Pow: 0.15, aspd: 0.08, matk: 10 }],
    wizard: ['ปรับตามสาย 🌩️ Wizard: ความเร็วโจมตี +0.10 · Max Mana +25 · M.ATK +12', { aspd: 0.1, maxRes: 25, matk: 12 }],
    sage: ['ปรับตามสาย 📖 Sage: Auto Spell +8% · ทักษะ 3 แรง +20% · Endow +8%', { j2AutoChance: 0.08, s3Pow: 0.2, j2EndowAmp: 0.08 }],
  }),

  // ========== 💎 JEWEL SOCKETS (one past each bridge) ==========
  socket('mg_sock_n', 'elemental', 0, -300, ['mg_m_bridge_n'], '💎', 'ช่อง Jewel เหนือ (ธาตุ)', ['jewel']),
  socket('mg_sock_e', 'arcane', 400, 0, ['mg_m_bridge_e'], '💎', 'ช่อง Jewel ตะวันออก (ศรมนต์)', ['jewel']),
  socket('mg_sock_s', 'manabastion', 0, 305, ['mg_m_bridge_s'], '💎', 'ช่อง Jewel ใต้ (ปราการมานา)', ['jewel']),
  socket('mg_sock_w', 'battle', -400, 0, ['mg_m_bridge_w'], '💎', 'ช่อง Jewel ตะวันตก (ปราชญ์)', ['jewel']),
]

export const MAGE_PASSIVE_TREE: PassiveTreeDef = {
  job: 'mage',
  title: 'กลุ่มดาวพาสซีฟสายจอมเวท (Mage Constellation)',
  originId: 'mg_origin',
  quadrants: ['elemental', 'arcane', 'manabastion', 'battle'],
  filters: [
    { tag: 'elemental', icon: '🔥', label: 'ธาตุ' },
    { tag: 'arcane', icon: '✨', label: 'ศรมนต์' },
    { tag: 'mana', icon: '🐍', label: 'ปราการ' },
    { tag: 'battle', icon: '📖', label: 'ปราชญ์' },
    { tag: 'ult', icon: '💥', label: 'Ult' },
  ],
  nodes: [...NODES, ...MAGE_AWAKEN_NODES],
}
