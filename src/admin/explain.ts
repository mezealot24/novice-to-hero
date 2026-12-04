// Pure Thai explanations for every tunable field in the Balance Engine ("ปรับแล้วได้อะไร" + increase/decrease effects + formula hints).
import { HARD_PASSIVES, HARD_SKILLS, MONSTERS, type MonsterKind } from '../data/game-data'
import { passiveEntryMeta } from '../data/passive-registry'
import type { TableId } from '../data/tunables'
import {
  DUNGEON_LABEL, TABLE_EXPLAIN,
  type FieldExplain, type TableExplain,
} from './explain/labels'
import { BATTLE_STATIC } from './explain/battle'
import {
  explainArchetype, explainCombo, explainHard, explainHardPassive, explainHardSkill, explainMonStat,
  KIT_EXPLAIN, PROGRESSION_MAP, SKILL_SCALE_MAP,
} from './explain/combo-kit'
import { explainMonsterField } from './explain/monsters'
import { explainSkillTable } from './explain/skills'

export { TABLE_EXPLAIN }
export type { FieldExplain, TableExplain }

// ---------- Public API ----------
export function explainField(t: TableId, path: string, ctx?: { native?: boolean; defaultLabel?: string }): FieldExplain {
  switch (t) {
    case 'monsters': return explainMonsterField(path, !!ctx?.native, ctx?.defaultLabel)
    case 'battle': {
      if (BATTLE_STATIC[path]) return { ...BATTLE_STATIC[path], label: ctx?.defaultLabel ?? BATTLE_STATIC[path].label }
      if (path.startsWith('monSpeed.')) {
        const k = path.slice('monSpeed.'.length) as MonsterKind
        const name = MONSTERS[k]?.name ?? k
        return {
          label: `ความเร็ว · ${name}`,
          effect: 'เพิ่ม = มอนตัวนี้เกจเทิร์นวิ่งเร็วขึ้น ออกเทิร์นถี่ขึ้น (ค่าอ้างอิงกลางฮีโร่ = 10)',
          detail: 'มอนทุกตัว (v126: D1–5 ด้วย) ใช้ค่า speed จาก AGI × speedMul แทน ค่านี้เป็น fallback เท่านั้น',
        }
      }
      if (path.startsWith('monBuff.')) {
        const [, kind, idxStr] = path.split('.')
        const dg = `D${Number(idxStr) + 1}`
        const dgName = DUNGEON_LABEL[dg.toLowerCase()] ?? dg
        if (kind === 'turns') return { label: `คูณเทิร์นจำกัดของดัน · ${dgName}`, effect: 'เพิ่ม = ยืดเวลาเทิร์นจำกัดของห้องในดันเจี้ยนนี้ให้สู้ได้นานขึ้น' }
      }
      return { label: ctx?.defaultLabel ?? path, effect: 'ตัวคูณระบบต่อสู้ (BATTLE)' }
    }
    case 'combo': return explainCombo(path)
    case 'hard': return explainHard(path)
    case 'hardSkills': return explainHardSkill(path)
    case 'hardPassives': return explainHardPassive(path)
    case 'monStat': return explainMonStat(path)
    case 'archetypes': return explainArchetype(path)
    case 'skillScale': return SKILL_SCALE_MAP[path] ?? { label: path, effect: 'ค่าสเกลสกิลมอน' }
    case 'progression': return PROGRESSION_MAP[path] ?? { label: path, effect: 'ค่าความก้าวหน้าและ EXP' }
    case 'kit': return { ...(KIT_EXPLAIN[path] ?? { label: path, effect: 'ตัวคูณคิทคลาสหลัก' }), label: ctx?.defaultLabel ?? KIT_EXPLAIN[path]?.label ?? path }
    case 'skills': return explainSkillTable(path, ctx?.defaultLabel)
    case 'passives': {
      const dot = path.indexOf('.')
      const entryKey = dot >= 0 ? path.slice(0, dot) : path
      const statKey = dot >= 0 ? path.slice(dot + 1) : ''
      const m = passiveEntryMeta(entryKey)
      if (!m) return { label: ctx?.defaultLabel ?? path, effect: `ค่าพลังโหนดผังดาว (${statKey || entryKey})` }
      const ctxTag = m.ctxKey ? ` [${m.ctxKey}]` : m.awaken?.length ? ` [🌟 ${m.awaken.join('/')}]` : ''
      return {
        label: `${m.icon} ${m.name}${ctxTag} · ${statKey}`,
        effect: `ปรับค่า ${statKey} ของโหนด ${m.name} (${m.kind} · ${m.sector})`,
        detail: m.desc,
      }
    }
  }
}

export function explainTableGroup(t: TableId, key: string): { title: string; desc?: string } {
  if (t === 'passives') {
    const m = passiveEntryMeta(key)
    if (m) {
      const ctxTag = m.ctxKey ? ` (${m.ctxKey})` : m.awaken?.length ? ` (🌟 ${m.awaken.join('/')})` : ''
      return { title: `${m.icon} ${m.name}${ctxTag} · ${m.kind}`, desc: m.desc }
    }
  }
  if (t === 'hardSkills') {
    const sk = HARD_SKILLS[Number(key)]
    if (sk) return { title: `${key} · ${sk.name} (${sk.kind})`, desc: `สกิลสุ่มโหมด Hard สำหรับมินิบอสและบอส` }
  }
  if (t === 'hardPassives') {
    const hp = HARD_PASSIVES[Number(key)]
    if (hp) return { title: `${key} · ${hp.name}`, desc: `พาสซีฟสุ่มโหมด Hard (บอสดัน 3+ สุ่มติด 2 อย่าง)` }
  }
  const MAP: Partial<Record<TableId, Record<string, { title: string; desc?: string }>>> = {
    battle: {
      monSpeed: { title: '⚡ monSpeed · ความเร็วมอนรายตัว', desc: 'ความเร็วเทิร์นเกจพื้นฐานเทียบกับ heroSpeed (10)' },
      monBuff: { title: '🏰 monBuff · ตัวคูณเทิร์นทั้งดันเจี้ยน D1–D5', desc: 'ยืดเทิร์นจำกัดทั้งดัน (0 = D1 .. 4 = D5) · HP/ATK ย้ายไปอยู่ใน bodyMul ของมอนแล้ว (v126)' },
      duel: { title: '🎯 duel · กิมมิก Celeste (มินิบอส D3)', desc: 'ค่ากลางสคริปต์ Into Arena, Riposte, Grandado Espada' },
      toxicSkin: { title: '🧪 toxicSkin · พาสซีฟผิวพิษ (มินิบอส)', desc: 'ลดดาเมจ ต้านดีบัฟ ลดคริ และสะท้อนพิษใส่คนตี' },
      iceSkin: { title: '❄️ iceSkin · หนามน้ำแข็ง (Frost Giant)', desc: 'ตีโดนแล้วลดดาเมจฮีโร่' },
      vengeance: { title: '🛡️ vengeance · โล่แห่งความแค้น (Death Knight)', desc: 'แปลงดาเมจเป็นโล่และปล่อย DoT กายภาพทุกเทิร์น' },
      bulletTime: { title: '⏱️ bulletTime · ยิงรัว (Gunner)', desc: 'นับถอยหลังและกระหน่ำยิงเมื่อเลือดต่ำกว่าเกณฑ์' },
      maiden: { title: '👻 maiden · เรียกเมเดน (Karvos)', desc: 'เงื่อนไขเรียกเมเดน สัดส่วนดาเมจที่ส่งให้เมเดน และโควตาเทิร์นจำกัดเพิ่มเติม' },
      web: { title: '🕸️ web · สถานะใยพันตัว', desc: 'สัดส่วนการลด AGI ของมอน/ฮีโร่ที่ติดใยแมงมุม' },
    },
    combo: {
      ignore: { title: '🚫 ignore · มอนเมินคอมโบฮีโร่ (%)', desc: 'หักลบโอกาสคอมโบของผู้เล่นแยกตามระดับมอน' },
      basicDR: { title: '🛡️ basicDR · มอนลดดาเมจตีปกติ/สวนกลับ', desc: 'ลดความแรงตีปกติและสวนกลับแยกตามระดับมอน' },
      comboDR: { title: '🛡️ comboDR · มอนลดดาเมจฮิตคอมโบแถม', desc: 'ลดความแรงเฉพาะฮิตคอมโบที่แถมเพิ่ม' },
      ignoreCounter: { title: '🚫 ignoreCounter · มอนเมินสวนกลับฮีโร่ (%)', desc: 'หักลบโอกาสสวนกลับของผู้เล่นแยกตามระดับมอน' },
      counterDR: { title: '🛡️ counterDR · มอนลดดาเมจฮิตสวนกลับ', desc: 'ลดความแรงเมื่อฮีโร่ตีสวนกลับ' },
    },
    hard: {
      recLv: { title: '📏 recLv · Base Lv แนะนำต่อดัน D1–D5', desc: 'จุดเริ่มต้นการไต่ระดับความยากของโหมด Hard' },
      curve: { title: '📈 curve · กราฟความเก่งมอน Hard (D1–D5)', desc: '0 = Lv อ้างอิง · 1 = HP บอสอ้างอิง · 2 = ATK บอสอ้างอิง' },
    },
    monStat: {
      monStat: { title: '📐 monStat · สูตรสเตตัสมอน (ทุกดัน)', desc: 'สัดส่วนแต้ม stat, levelBase, ตัวคูณ body และเพดาน' },
      hell: { title: '😈 hell · HP บอส MVP โหมดนรก', desc: 'ตัวคูณ HP บอส MVP นรก + เพดานเทียบบอสโหมดยากห้องเดียวกัน' },
    },
    skillScale: {
      fx: { title: '💫 fx · สกิลพิเศษในเฟส / Blood Razor', desc: 'ตัวคูณเพิ่มเติมตาม WIS (เฟสบอส) และ INT (Blood Razor)' },
      lv: { title: '⭐ lv · โบนัสเมื่อมอนมีเลเวลสกิล (+Lv)', desc: 'สเกลความแรง ฮิต จำนวนสแต็ก และเทิร์นเมื่อสกิล > Lv1' },
    },
    progression: {
      stat: { title: '📊 stat · Base Lv & แต้ม Stat', desc: 'แต้มต่อเลเวลและโค้ง Account EXP' },
      job: { title: '🎭 job · Job Lv & โค้ง Job EXP', desc: 'ความเร็วในการอัป Job Lv เพื่อเปลี่ยนอาชีพ' },
      run: { title: '🏃 run · EXP และฮีลในรอบดันเจี้ยน', desc: 'ค่าประสบการณ์ในรันและการฟื้นเลือดหลังจบห้อง' },
      days: { title: '☀️ days · ระบบวันในดันเจี้ยน (D2+)', desc: 'จำนวนวันต่อดัน เวฟเสียงสะท้อน (มอนดันเก่า) ศึกท้ายวัน และอีเวนต์คืนกองไฟ' },
    },
    kit: {
      cast: { title: '🔮 cast · ระบบร่ายเวท (Mage)', desc: 'โอกาสร่ายแตก คืน Mana และลูกไฟพื้นฐาน' },
      monCast: { title: '🔮 monCast · บอสร่ายเวท (ร่ายแตก)', desc: 'โอกาสตีบอส/มินิบอสที่กำลังร่ายแล้วร่ายแตก ต้านตามระดับ เกจถอย และร่ายถัดไปไม่แตก' },
      cleric: { title: '✝️ cleric · ตัวคูณและโล่หลัก (Cleric)', desc: 'ค่าร่าย Ult, ฮีล, แสงตก, โล่ และเพดานโล่พระ' },
      clericTree: { title: '🕸️ clericTree · ใยแมงมุมพระ (รุ่งอรุณ / แก่นศรัทธา)', desc: 'ตัวเลขโนดในสกิลทรีของนักบวช' },
      swordCore: { title: '🛡️ swordCore · แก่นป้องกัน (Swordsman web)', desc: 'VIT / P.DEF / M.DEF / ฟื้น HP ของโนดแก่นนักดาบ ต่อ Lv เดิม' },
      swordS1Tree: { title: '⚔️ swordS1Tree · ใยดาบสยบมนตร์ (Swordsman web)', desc: 'โนดตั้งรับสยบ / สยบมนตร์ ใต้ทักษะ 1 ต่อ Lv เดิม' },
      swordUltTree: { title: '🗡️ swordUltTree · ใยดาบพิพากษา (Swordsman web)', desc: 'โนดดาบตื่นพิทักษ์ / คมพิพากษา ใต้ Ult ต่อ Lv เดิม' },
      mageCore: { title: '💪 mageCore · กายสู่เวท (Mage)', desc: 'STR แปลงเป็นฟื้น Mana และ M.ATK' },
      mageS1: { title: '✨ mageS1 · ศรมนต์ (Mage ทักษะ 1)', desc: 'จำนวนดอก ตัวคูณ สูบมานา จังหวะเวท ฝนดาราจักร และงูเวทกลืนมานา' },
      mageBarrier: { title: '🐍 mageBarrier · ปราการมานา (Medusa)', desc: 'สัดส่วนรับดาเมจแทน HP ประสิทธิภาพ Dmg/Mana โบนัส WIS และพื้นขั้นต่ำ Mana' },
      thiefShadow: { title: '👤 thiefShadow · เกจเงา / ร่างเงา (Thief)', desc: 'หลบ / DOUBLE / เงาพริ้ว เติมเกจ เต็มแล้วเข้าร่างเงา คริแน่ + ทักษะ 1 ฟรี' },
      thiefMark: { title: '🔻 thiefMark · หมายหัว + Malice (Thief)', desc: 'ตีตัวที่หมายสะสม Malice เต็มแล้วปล่อยคริแรง' },
      thiefSteal: { title: '💰 thiefSteal · ล้วงกระเป๋า (Thief ทักษะ 2)', desc: 'ของที่ขโมยได้ตาม stat เด่นของมอน' },
      poison: { title: '☠️ poison · พิษสายโจร (Thief / Rogue / Mafia)', desc: 'ดาเมจพิษต่อ stack ตาม P.ATK, INT, เพดาน stack และพิษที่เหลือหลังทวงหนี้' },
    },
    skills: {
      crit: { title: '💥 crit · ตัวคูณความแรงคริแยกสกิลคลาสหลัก', desc: '1 = ปกติ, 0.5 = โบนัสคริครึ่ง, 0 = ไม่คริ' },
      job: { title: '🎭 job · ค่าร่าย/คูลดาวน์สกิลคลาส 1', desc: 'ค่าร่ายและคูลดาวน์ใน JOBS' },
      skill2: { title: '2️⃣ skill2 · ค่าร่าย/คูลดาวน์ทักษะ 2 (ทั้ง 15 ท่า)', desc: 'cost และ cd ของทักษะ 2' },
      s2p: { title: '📈 s2p · สูตรทักษะ 2 (base + per × Lv "+")', desc: 'ปรับฐานและอัตราเพิ่มต่อเลเวลของทักษะ 2' },
      s2n: { title: '🔢 s2n · ค่าคงที่เฉพาะทักษะ 2', desc: 'จำนวนเทิร์น สแต็ก บัฟสเตตัส และโบนัสเสริม' },
      sword: { title: '⚔️ sword · ดาบพิพากษา (Ult นักดาบ)', desc: 'Mana, คลื่นดาบ, คำพิพากษา, ปลุกดาบ + STR ราย Lv, เคลือบดาบสวรรค์' },
      swordS1: { title: '🤐 swordS1 · ดาบสยบมนตร์ (สกิล 1 นักดาบ / Knight)', desc: 'ค่า Mana คูลดาวน์ และจำนวนเทิร์นใบ้ของสกิล 1 เป้าเดี่ยว' },
      mage: { title: '🔮 mage · ตัวเลขเฉพาะ Mage', desc: 'บาเรีย M.ATK หลังปล่อยเวท' },
      job2: { title: '🌟 job2 · ค่าร่าย/คูลดาวน์ 10 อาชีพขั้น 2', desc: 'cost/cd ของทักษะ 3 และ cd ของ Ult วิวัฒน์' },
      kit3: { title: '🐉 kit3 · ตัวเลข Awakening (อาชีพขั้น 3)', desc: 'Lord Knight / Warlord: signature, Ult, ร่างแปลงสกิล 3 (A/B), มรดก, ทายาท' },
      kit2: { title: '🛠️ kit2 · พารามิเตอร์สกิล/พาสซีฟ/ทรี 10 อาชีพขั้น 2', desc: 'ตัวคูณทั้งหมดของทั้ง 10 อาชีพขั้น 2' },
    },
  }
  return MAP[t]?.[key] ?? { title: key }
}
