// 🔮 Mage skill tree + talents. Owned by the mage design thread; edit freely, only this file.
// Spec: design/skill-tree-mage.md. Node ids are save data: never rename or remove a shipped id.
// Element nodes only matter on runs with that ult element (BattleScene reads them inside the element's code).
import { lvAt, node as n, talent as t, type ClassTree } from '../tree-types'
import { STAT_RULES } from '../meta/stat-spec'
import { MAGE_BARRIER, MAGE_DEF as D, MAGE_PASSIVE, MAGE_S1, glacialNovaMul, mageBarrierParams, mageS1CastPush, mageS1FluxMul, mageS1ForkShare, mageS1HexWeak, mageS1ManaGain, mageS1ShredPer, mageS1TempoAmp, mageS1VsDebuff, moltenThornsMul, staticCounterMul, staticDodgeCharges, staticShockChance } from '../skill-math'

const pc = (x: number) => `${Math.round(x * 100)}%`
/** Passive rank 0-5 from a T1 node level. Class nodes are written per OLD level (max 3); data/tree.ts stretches them to 5 and calls us with lv x 3/5, so this is the shown level. */
const pr = (lv: number) => Math.round((lv * D.maxRank) / 3)

export const tree: ClassTree = {
  branches: [
    { id: 'mage_core', job: 'mage', name: 'ปราการมานา', icon: '💠', blurb: 'ปราการมานา · เลือกบาเรียได้ 1 ธาตุ' },
    { id: 'mage_a', job: 'mage', name: 'ศรสูบวิญญาณ', icon: '🐍', blurb: 'สูบมานา + ดีบัฟ + เลี้ยงปราการ' },
    { id: 'mage_b', job: 'mage', name: 'พายุศรดารา', icon: '🌠', blurb: 'แตกสะเก็ด + Flux + เร่งรอบ' },
    { id: 'mage_l', job: 'mage', name: 'สายฟ้า', icon: '⚡', blurb: 'เป้าเดียว ฮิตเยอะ ฆ่าบอส' },
    { id: 'mage_f', job: 'mage', name: 'ไฟ', icon: '🔥', blurb: 'เผาซ้อน · ลามไปตัวอื่น' },
    { id: 'mage_i', job: 'mage', name: 'น้ำแข็ง', icon: '❄️', blurb: 'ช้า · บาเรียหนา · หักบอส' },
  ],
  nodes: [
    n('mage_core4', 'mage_core', 0, '💠', 'ปราการมานา', 3, (lv) => { const p = mageBarrierParams(pr(lv), STAT_RULES.start); return `Passive: Mana รับดาเมจแทน HP ${pc(p.absorbPct)} (${p.dmgPerMana.toFixed(1)} Dmg/Mana · WIS เสริมสูงสุด +${MAGE_BARRIER.wisEffCap.toFixed(1)} · เหลือพื้น ${pc(p.floorPct)} Max Mana)` }, (lv) => ({ mgBarrierRank: pr(lv) })),
    {
      ...n('mage_bar_l', 'mage_core', 1, '⚡', 'อาภรณ์อัสนี', 3,
        (lv) => `เลือกได้ 1 ธาตุ · 🛡️ อาภรณ์อัสนี: เริ่มทุกเวฟ หลบแน่นอน ${staticDodgeCharges(pr(lv))} ครั้ง · โดนตี/หลบสำเร็จ ช็อตสวน ${pc(staticCounterMul(pr(lv)))} ของเวท · ${pc(staticShockChance(pr(lv)))} Purge (ช้าลง ${pc(D.static.purgeSlow)} + ล้างบัฟทั้งหมด ${D.static.purgeTurns} เทิร์น · ${D.static.icdTurns} ครั้ง/เทิร์น) · โอกาสสเกลตาม Counter Rate (+${pc(D.scale.shockCounterMul)} ของ Counter) / WIS · ดาเมจสเกลตาม INT/Base Lv`,
        (lv) => ({ mgStatic: pr(lv) })),
      parent: 'mage_core4',
      exclusiveGroup: 'mage_barrier',
    },
    {
      ...n('mage_bar_f', 'mage_core', 1, '🔥', 'เกราะเพลิงผลาญ', 3,
        (lv) => `เลือกได้ 1 ธาตุ · 🛡️ เกราะเพลิงผลาญ: ลดดาเมจ ${pc(D.molten.guardPer * pr(lv))} · โดนตี สะท้อนไฟ ${pc(moltenThornsMul(pr(lv)))} ของเวท + เผา ${D.molten.burnStacks} stack · เผาศัตรูได้เกราะ ${pc(D.molten.wardPer * pr(lv))} M.ATK (รวมไม่เกิน ${pc(D.molten.wardCap)} HP) · สเกลตาม INT/WIS/Base Lv`,
        (lv) => ({ guard: D.molten.guardPer * pr(lv), mgMolten: pr(lv) })),
      parent: 'mage_core4',
      exclusiveGroup: 'mage_barrier',
    },
    {
      ...n('mage_bar_i', 'mage_core', 1, '❄️', 'เกราะน้ำแข็งนิรันดร์', 3,
        (lv) => `เลือกได้ 1 ธาตุ · 🛡️ เกราะน้ำแข็งนิรันดร์: M.DEF +${pc(D.glacial.mdefPer * pr(lv))} · P.DEF +${D.glacial.defPer * pr(lv)} · บาเรียน้ำแข็ง ${pc(D.glacial.barrierHpPer * pr(lv))} HP + ${pc(D.glacial.barrierMatkPer * pr(lv))} M.ATK ทุก ${D.glacial.every} เทิร์น · ศัตรูที่ตีโดนบาเรียติดหนาว · บาเรียแตก = ระเบิด ${pc(glacialNovaMul(pr(lv)))} + แช่แข็ง · สเกลตาม INT/WIS/Base Lv`,
        (lv) => ({ mdef: D.glacial.mdefPer * pr(lv), def: D.glacial.defPer * pr(lv), mgGlacial: pr(lv) })),
      parent: 'mage_core4',
      exclusiveGroup: 'mage_barrier',
    },
    // Branch A: 🐍 ศรสูบวิญญาณ (under mage_s1p)
    n('mage_a1', 'mage_a', 1, '💧', 'สูบมานา', 3, (lv) => `ศรมนต์โดนเป้าคืน +${Number(mageS1ManaGain(lv).toFixed(1))} Mana ต่อดอก (+50% เมื่อโดนบอสหรือตัวกำลังร่าย)`, (lv) => ({ mgS1Mana: mageS1ManaGain(lv) })),
    n('mage_a2', 'mage_a', 2, '🕯️', 'มนต์ถดถอย', 3, (lv) => `Debuff: ศรมนต์แปะอ่อนแรง −${pc(mageS1HexWeak(lv))} (${MAGE_PASSIVE.hex.turns} เทิร์น) + M.DEF Shred −${pc(mageS1ShredPer(lv))}/ชั้น (ซ้อน ${MAGE_S1.shredMaxStacks} ชั้น, ${MAGE_S1.shredTurns} เทิร์น)`, (lv) => ({ mgHex: mageS1HexWeak(lv), mgShred: mageS1ShredPer(lv) })),
    n('mage_a3', 'mage_a', 3, '🔮', 'ศรตัดอาคม', 3, (lv) => `ศรมนต์แรงขึ้น +${pc(mageS1VsDebuff(lv))} ต่อชนิดดีบัฟบนเป้า (สูงสุด ${MAGE_S1.vsDebuffMaxKinds} ชนิด) + ดันเกจตัวกำลังร่าย −${mageS1CastPush(lv)} ต่อชุด`, (lv) => ({ mgS1VsDebuff: mageS1VsDebuff(lv), mgS1CastPush: mageS1CastPush(lv) })),
    n('mage_a4', 'mage_a', 4, '🐍', 'งูเวทกลืนมานา', 1, () => `ดอกสุดท้ายชิ่งใส่มอนที่เหลือทุกตัว ดูด +${MAGE_S1.snakeManaPerMon} Mana/ตัว (เกินหลอดเป็นโล่เวท) + บวกดาเมจ +${pc(MAGE_S1.snakeMaxManaPct)} Max Mana (สูงสุด ×2 ตามดีบัฟ)`, () => ({ mgS1SnakeStar: 1 })),
    // Branch B: 🌠 พายุศรดารา (under mage_s1p)
    n('mage_b1', 'mage_b', 1, '✴️', 'ศรแตกแขนง', 3, (lv) => `ศรมนต์แตกสะเก็ดโดนตัวข้างเคียง ${pc(mageS1ForkShare(lv))} ดาเมจ${lv >= 3 ? ' · +1 ดอก' : ''}`, (lv) => ({ mgS1Fork: mageS1ForkShare(lv), mgS1Bolts: lv >= 3 ? 1 : 0 })),
    n('mage_b2', 'mage_b', 2, '🌀', 'คลื่น Flux', 3, (lv) => `ศรมนต์แปะ Flux ${MAGE_S1.fluxTurns} เทิร์น · ยิงซ้ำตัวที่มี Flux จุดคลื่น ${mageS1FluxMul(lv).toFixed(2)}x Pm ใส่ทุกตัว (1/เทิร์น)`, (lv) => ({ mgS1Flux: mageS1FluxMul(lv) })),
    n('mage_b3', 'mage_b', 3, '⏩', 'จังหวะเวท', 3, (lv) => `ศรมนต์โดน ≥ 2 ตัวสะสม 1 Charge · ครบ ${MAGE_S1.tempoNeed} ชาร์จ: รอบถัดไป +${MAGE_S1.tempoExtraBolts} ดอก แรง +${pc(mageS1TempoAmp(lv))} และลด CD สกิล 2 −${MAGE_S1.tempoS2CdCut} เทิร์น`, (lv) => ({ mgS1Tempo: mageS1TempoAmp(lv) })),
    n('mage_b4', 'mage_b', 4, '🌠', 'ฝนดาราจักร', 1, () => `ศรมนต์เป็นฝนดารา ${MAGE_S1.starfallBolts} ดอกกระจายทุกตัว · ทุกดอกที่คริเวทระเบิดช็อกเวฟ ${MAGE_S1.starfallShockMul.toFixed(2)}x Pm ใส่ตัวข้าง`, () => ({ mgS1Starfall: 1 })),
    n('mage_l1', 'mage_l', 1, '⚡', 'กระแสแรง', 3,
      (lv) => `ult สายฟ้า +${lv} ฮิต`,
      (lv) => ({ lightHits: lv })),
    n('mage_l2', 'mage_l', 2, '🌩️', 'ฟ้าแตกแขนง', 3, (lv) => `ทุกฮิตสายฟ้า ${lv * 8}% แตกเป็นฮิตเพิ่มใส่ตัวสุ่ม`, (lv) => ({ lightChain: 0.08 * lv })),
    n('mage_l3', 'mage_l', 3, '✴️', 'ประจุ', 3, (lv) => { const r = lvAt([1, 2, 3], lv); return `ทุกครั้งที่สร้างดาเมจสายฟ้า: สะสมประจุ +${2 + r}% คริเวท/ฮิต (สูงสุด 5 ขั้น) · ครบ 5 ขั้น: คริเวทแรง +${r * 20}% แล้วนับใหม่` }, (lv) => ({ lightChargeLv: lvAt([1, 2, 3], lv) })),
    n('mage_l4', 'mage_l', 4, '🔱', 'ฟ้าลิขิต', 1, () => 'ทุกฮิตสายฟ้าทอย 2 ครั้ง เอาค่าสูง · ฮิต ≥1x คืน Mana 3', () => ({ lightLuck: 1, overload: 3 })),
    n('mage_f1', 'mage_f', 1, '🌲', 'เชื้อเพลิง', 3,
      (lv) => `เพดานเผา +${lv * 2} stack`,
      (lv) => ({ burnCap: 2 * lv })),
    n('mage_f2', 'mage_f', 2, '🔥', 'ศรมนต์ติดเชื้อ', 3, (lv) => `ศรมนต์ (สายไฟ) ติดเผา ${lv} stack`, (lv) => ({ autoBurn: lv })),
    n('mage_f3', 'mage_f', 3, '♨️', 'เปลวร้อน', 3, (lv) => `เผาแรงขึ้น +${lv}% M.ATK ต่อ stack`, (lv) => ({ burnTick: 0.01 * lv })),
    n('mage_f4', 'mage_f', 4, '☄️', 'เถ้าลุกลาม', 1, () => `เผาครบ ${MAGE_PASSIVE.ablaze.stacksNeeded} stack: ระเบิด ${pc(MAGE_PASSIVE.ablaze.hpPct)} Max HP+${MAGE_PASSIVE.ablaze.matkMul}x M.ATK (ลด ${MAGE_PASSIVE.ablaze.consumeStacks} stack · ลาม +${MAGE_PASSIVE.ablaze.spreadStacks} · Mana +${MAGE_PASSIVE.ablaze.manaGain}) · มอนเผาตาย: ลามครึ่งหนึ่ง + Mana +${MAGE_PASSIVE.ablaze.manaGain}`, () => ({ fireSpread: 1 })),
    n('mage_i1', 'mage_i', 1, '🧊', 'หนาวลึก', 3,
      (lv) => `มอนที่ช้าอยู่ ช้าลงอีก ${lv * 5}%`,
      (lv) => ({ chillSlow: 0.05 * lv })),
    n('mage_i2', 'mage_i', 2, '💠', 'เปราะ', 3, (lv) => `มอนที่ช้าอยู่รับดาเมจ +${lv * 6}%`, (lv) => ({ brittle: 0.06 * lv })),
    n('mage_i3', 'mage_i', 3, '🛡️', 'เกราะน้ำแข็ง', 3, (lv) => `บาเรีย ult น้ำแข็ง +${+(lv * 0.3).toFixed(2)}x M.ATK`, (lv) => ({ iceBarrier: 0.3 * lv })),
    n('mage_i4', 'mage_i', 4, '❄️', 'ผลึกแตก', 1, () => 'แช่แข็งแล้วแตก 1.5x (ตัวอื่น 0.75x)', () => ({ shatter: 1 })),
  ],
  talents: [
    // row 1 (Job Lv 5): ธาตุถนัด
    t('mg_t0a', 1, '⚡', 'ลูกศิษย์สายฟ้า', 2, (r) => r === 1 ? 'พรเลเวลอัปครั้งแรกมี Lightning Bolt เสมอ · ult สายฟ้า +10%' : 'พรแรกมี Lightning Bolt · ult สายฟ้า +20% · Bolt +1 ฮิต', (r) => ({ mgFirstCard: 1, mgLightAmp: 0.1 * r, boltHits: r === 2 ? 1 : 0 })),
    t('mg_t0b', 1, '🔥', 'ลูกศิษย์เปลวไฟ', 2, (r) => r === 1 ? 'พรเลเวลอัปครั้งแรกมี "ลูกไฟ" เสมอ · ult ไฟ +10%' : 'พรแรกมี "ลูกไฟ" · ult ไฟ +20% · ult เผา +1 stack', (r) => ({ mgFirstCard: 2, mgFireAmp: 0.1 * r, mgFireStack: r === 2 ? 1 : 0 })),
    t('mg_t0c', 1, '❄️', 'ลูกศิษย์น้ำแข็ง', 2, (r) => `เริ่มทุกเวฟด้วยบาเรีย ${r === 1 ? '1' : '1.6'}x M.ATK · ult น้ำแข็ง +${r * 10}%`, (r) => ({ mgWaveBarrier: r === 1 ? 1 : 1.6, mgIceAmp: 0.1 * r })),
    // row 2 (Job Lv 10): สไตล์ Mana
    t('mg_t1a', 2, '🏺', 'คลังมานา', 2, (r) => `Max Mana +${r === 1 ? 25 : 45} · ฟื้น Mana −20%`, (r) => ({ maxRes: r === 1 ? 25 : 45, resRegenCut: 0.2 })), // v21: was ปราการมานา (Mana Shield removed)
    t('mg_t1b', 2, '💨', 'ร่ายไว', 2, (r) => `ศรมนต์ (สกิลออโต้) แรง +${r === 1 ? 12 : 20}% · ฟื้น Mana −10%`, (r) => ({ s1Pow: r === 1 ? 0.12 : 0.2, resRegenCut: 0.1 })), // 2026-11-13: auto cost is 5 now, so the old "cost -7/-13" does nothing; the talent trades Mana regen for fire power instead
    t('mg_t1c', 2, '🔄', 'วงล้อธาตุ', 2, (r) => `ธาตุ ult หมุนเองทุกครั้งที่ร่าย ⚡→🔥→❄️ · ult +${r * 10}%`, (r) => ({ elemWheel: 1, mgUltAmp: 0.1 * r })),
    // row 3 (Job Lv 20): รอดตอนคับขัน
    t('mg_t2a', 3, '💥', 'บาเรียระเบิด', 2, (r) => r === 1 ? 'บาเรียแตก → ระเบิด 1x M.ATK ใส่ทุกตัว · บาเรีย −20%' : 'บาเรียแตก → ระเบิด 1.6x ใส่ทุกตัว + ผลักเทิร์น · บาเรีย −20%', (r) => ({ barrierBoom: r === 1 ? 1 : 1.6, mgBarrierCut: 0.2 })),
    t('mg_t2b', 3, '✨', 'พริบตา', 2, (r) => `หลบ ${r} ครั้งแรกของทุกเวฟแน่นอน · HP −15`, (r) => ({ waveDodge: r, maxHp: -15 })),
    t('mg_t2c', 3, '🔷', 'มานาฉุกเฉิน', 2, (r) => r === 1 ? 'HP < 30% ครั้งแรก → Mana เต็ม · Max Mana −8' : 'HP < 30% ครั้งแรก → Mana เต็ม + บาเรีย 2x M.ATK · Max Mana −8', (r) => ({ mgEmergency: r, maxRes: -8 })),
    // row 4 (Job Lv 30): สไตล์ ult
    t('mg_t3a', 4, '👯', 'ร่ายคู่', 2, (r) => `ult ร่าย 2 ครั้ง ครั้งละ ${r === 1 ? 60 : 70}% · คูลดาวน์ +1`, (r) => ({ mgDoubleCast: r === 1 ? 0.6 : 0.7, mgUltCd: 1 })),
    t('mg_t3b', 4, '⏩', 'สมาธิสูง', 2, (r) => r === 1 ? 'คูลดาวน์ ult −1 · ult −15%' : 'คูลดาวน์ ult −1 · ร่าย ult ได้ Mana 20 · ult −15%', (r) => ({ mgUltCd: -1, mgUltAmp: -0.15, mgUltMana: r === 2 ? 20 : 0 })),
    t('mg_t3c', 4, '🌊', 'พลังล้น', 2, (r) => `ต้นเทิร์น Mana ≥ 90% → สกิลออโต้ ${r === 1 ? '1.5' : '1.8'}x`, (r) => ({ mgOverflow: r === 1 ? 1.5 : 1.8 })),
  ],
}
