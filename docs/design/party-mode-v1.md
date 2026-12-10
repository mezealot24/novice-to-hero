# Party Mode v1: จัดทีม 3 คน ตะลุยดันเจี้ยน (design, ยังไม่มีโค้ด)

Q 2026-12-08: "แยกทำระบบปาร์ตี้ออกมา มีแท้ง / dps / support ตะลุยด่าน · ตัด Novice ต้นเกมออก · มาถึงให้จัดทีม เลือกสายแบบ PoE · ปั้นบิ้วอิสระ แต่มี style STR AGI DEX INT LUK ตามเผ่า"

สถานะ: **Q 2026-12-09 เปลี่ยนใจ: ทำเป็น mode แยกใน repo นี้ก่อน** (`src/party/`, เซฟ `novice-to-hero.party.v1`) · §3.1 (repo ใหม่) พักไว้ · การตัดสินใจล่าสุดอยู่ §8

---

## 0. TL;DR

- แนะนำ **Concept B: Party Engine** = โหมดใหม่ใน repo เดิม, ทีม 3 คน (คนละ build เต็ม), engine turn-based ตัวใหม่แบบ pure TS (ไม่ fork `BattleScene.ts` 8.9k บรรทัด), save slot แยกของตัวเอง
- บทบาทเกิดจาก **กลไก** ไม่ใช่ stat: Threat/Taunt, Heal/Shield, Buff/Debuff และบอสมีท่าที่ "บังคับให้ต้องมีบทบาท" (tank buster, AoE pulse, cleave, cast ที่ต้อง break)
- มาถึงปุ๊บสร้างทีม: เลือกเผ่า → เลือกสาย (5 class) → ลงสเตตัสอิสระ โดยเผ่าให้ "สไตล์" (โบนัส + growth + preset แนะนำ) → ไม่มี Novice
- เริ่ม P0 ด้วย engine + sim แบบ headless (รันใน node ได้ ไม่ต้องเปิด Playwright) เพื่อพิสูจน์ว่า "ไม่มีแท้ง/ฮีลแล้วแพ้บอส มีครบแล้วชนะ" ก่อนลงทุน UI

---

## 1. ของที่มีอยู่แล้ว (reuse map)

| ส่วน | อยู่ที่ | ใช้ซ้ำได้? | หมายเหตุ |
|---|---|---|---|
| คำนวณ Stats จาก build | `src/data/meta/hero-stats.ts` `heroStats(StatsInput)` | ✅ ตรง ๆ | pure function, เรียกทีละสมาชิกได้เลย (race, stats, job/job2/job3, tree, passiveNodes, jewels, gear) |
| เผ่า 7 เผ่า + growth ทุก 5 Job Lv | `src/data/meta/races.ts` | ✅ | ใช้เป็น "สไตล์" ของบิ้ว (§4.3) ไม่ต้องเพิ่มเผ่า |
| สเตตัส | `stat-spec.ts` `BaseStat` = STR VIT WIS DEX INT LUK AGI | ✅ | Q พูดถึง 5 ตัว แต่เกมมี 7 (VIT/WIS ด้วย) → ใช้ 7 ตามเดิม |
| Class / Job2 / Awakening | `jobs.ts` (5 class + novice), `jobs2.ts` (10), `jobs3.ts` (10) | ✅ data, ⚠️ kit | ชื่อ/ไอคอน/focus ใช้ได้ แต่ "ท่า" ผูกอยู่ใน BattleScene (§1.1) |
| Passive constellation (PoE) | `passive-tree.ts` + `passives/*` | ✅ | มีของ Swordsman, Thief, Mage, Cleric · **Archer ยังไม่มี** |
| Jewels / Cards / Gear / Forge | `jewels.ts`, `cards.ts`, `class-gear.ts`, `craft.ts` ... | ✅ | ผ่าน `heroStats` อยู่แล้ว · แชร์คลังกับตัวหลักหรือไม่ = คำถามเปิด |
| มอนสเตอร์ + ดันเจี้ยน D1-D15 | `monsters.ts`, `mon-stats.ts`, `dungeon-defs.ts`, `dungeons/*` | ✅ | ห้อง/คลื่น/บอสใช้ได้ทั้งหมด |
| Hard / Hell / mutators / affix | `hard-mode.ts`, `hell.ts`, `mutators.ts` | ✅ ภายหลัง | P3 |
| Game mode abstraction | `modes.ts` `GameMode.buildRun → RunConfig` | ✅ | เพิ่ม `party` เป็น mode ใหม่ได้ (เพิ่ม id, ไม่แก้ของเดิม) |
| Ally (taunt / share / heal / shield) | `src/battle/allies.ts` | 🟡 ไอเดีย | `tauntTarget`, `guardHit` คือ prototype ของ threat/guard ที่ต้องการ |
| Monster skills / cast / break | `mon-cast.ts`, `mon-skill-scale.ts` `formulaDamage` | ✅ | cast ที่ break ได้ (#152) = กลไกที่ทีมต้องตอบ |
| Hero sprite rig | `src/battle/hero-rig.ts` | ✅ | วาด 3 ตัวได้ |
| Turn limit กันยืนแท้งค์ | `battle-rules.ts` `turnLimit: 20` | ✅ | = enrage / DPS check ของปาร์ตี้ |

### 1.1 จุดที่ใช้ซ้ำไม่ได้ตรง ๆ

- **`BattleScene.ts` (8,911 บรรทัด) ออกแบบมาสำหรับฮีโร่ 1 ตัว**: `this.st.` 866 จุด, `this.hp`, ทรัพยากร (mana/rage/malice) และท่าทุกคลาสเป็น field ของ scene ตรง ๆ, `strike()` ผสมสูตรของทุกคลาสไว้ในฟังก์ชันเดียว → ทำให้เป็น N ฮีโร่ = เขียนใหม่เกือบทั้งไฟล์
- **สูตรดาเมจหลัก (DEF, Hit/Flee, crit) อยู่ใน scene** ไม่ใช่ pure function → ต้องแยกออกมาเป็น `src/battle/core-math.ts` ก่อน (ได้ประโยชน์กับเกมหลักด้วย: test ได้)
- **Novice** ผูกกับ race growth ("Novice steps stay after job change") และ `smashCdLeft` → โหมดปาร์ตี้แค่ไม่ใช้ ไม่ต้องลบของเดิม

---

## 2. Concepts

### A. Squad Allies (ฮีโร่หลัก 1 + เพื่อนร่วมทีม 2 แบบ Ally)
ใช้ตัวหลักของเซฟเดิมเป็นหัวหน้า เพื่อนอีก 2 คนเป็น `AllyDef` (แท้ง taunt/share, ฮีลเลอร์ heal/shield) แบบเดียวกับสัตว์เลี้ยง Beastmaster
- ✅ เร็วสุด (S) ใช้ BattleScene เดิม, ทุกคลาสเก็บท่าเต็ม
- ✅ ไม่ต้องมีเซฟใหม่
- ❌ เพื่อน **ปั้นบิ้วไม่ได้** (สเกลจาก stat หัวหน้า) → ไม่ตรงโจทย์ "ปั้นบิ้วอิสระ" + "ตัด Novice"
- ❌ ยังเป็นเกมคนเดียวที่มีลูกน้อง ไม่ใช่ "จัดทีม"

### B. Party Engine (แนะนำ)
โหมดใหม่ ทีม 3 คนเต็ม build, engine turn-queue ตัวใหม่ `src/party/engine.ts` (pure TS, ไม่มี Phaser) + `PartyBattleScene` บาง ๆ วาดผล, ท่าของแต่ละสายเป็น **role kit** ใน data
- ✅ ตรงโจทย์ครบ: จัดทีม, บทบาทชัด, บิ้วอิสระ, ไม่มี Novice
- ✅ engine pure → sim ใน node / vitest ได้ ไม่ต้องรัน bot Playwright หนัก ๆ บนเครื่อง Q
- ✅ ไม่แตะเกมหลัก (เสี่ยง regression ต่ำ)
- ❌ ท่าของคลาสในโหมดปาร์ตี้ = เวอร์ชันย่อ (3 ท่า + ult ต่อสาย) ไม่ใช่ 1:1 กับเกมหลัก
- ❌ มี 2 engine ต้องบาลานซ์แยก (ตัวเลขอยู่ `src/data/party.ts` + admin ภายหลัง)
- ขนาด: L (แบ่ง 4 phase, §6)

### C. BattleScene → N heroes (refactor engine เดิม)
แปลง scene เดิมให้รองรับ `heroes[]` แล้วใช้กับทั้งเกมหลักและปาร์ตี้
- ✅ ท่าทุกคลาส/ทุก job เหมือนเกมหลัก 100%
- ❌ ใหญ่สุด (XL) แตะ 866+ จุดในไฟล์ที่ Q กำลังบาลานซ์อยู่ทุกวัน → regression เกมหลักสูง
- ❌ ท่าที่ออกแบบมาสำหรับ "คนเดียวสู้" (lifesteal, ตายเกิด, Mana Barrier) ต้องคิดใหม่อยู่ดีเมื่อมีฮีลเลอร์

| | A Squad Allies | **B Party Engine** | C Refactor |
|---|---|---|---|
| ตรงโจทย์ | 🟡 | ✅ | ✅ |
| ขนาดงาน | S | L | XL |
| เสี่ยงเกมหลักพัง | ต่ำ | ต่ำ | สูง |
| ท่าคลาสครบ | ✅ | 🟡 ย่อ | ✅ |
| test แบบ headless | ❌ | ✅ | ❌ |

---

## 3. "แยก" แปลว่าอะไร (คำถามเปิดหลัก)

| ทางเลือก | ✅ | ❌ |
|---|---|---|
| **โหมดใหม่ใน repo เดิม + save slot แยก** (แนะนำ) | reuse data ทั้งหมด (มอน, ดัน, ไอเทม, เผ่า, passive), deploy/cloud/admin เดิม, ปรับบาลานซ์ data แล้วได้ทั้ง 2 โหมด | bundle ใหญ่ขึ้น, ต้องระวัง import วน |
| โหมดใหม่ใน repo เดิม + **แชร์คลัง** (zeny/ของ/การ์ด) กับตัวหลัก | ผู้เล่นเก่ามีของใช้ทันที | economy 2 โหมดตีกัน (farm โหมดง่ายไปใช้โหมดยาก), เซฟหลักต้องเพิ่ม field |
| repo / เกมใหม่ | อิสระเต็มที่ เปลี่ยน stack ได้ | ต้อง copy data แล้ว data แยกทางกัน, deploy/login ใหม่หมด |

### 3.1 Q เลือก: repo / เกมใหม่ (2026-12-08)

- **ยกอะไรไปบ้าง**: snapshot ของ `src/data/*` ที่ไม่ import Phaser (มอน, ดันเจี้ยน, เผ่า, jobs 1-3, passive trees, jewels, cards, gear, `heroStats`) ไปไว้ใน `src/data/` ของ repo ใหม่ · ยก `save.ts` guarded read/write helper ไปด้วย
- **ไม่ยก**: `BattleScene.ts`, Novice, admin, server worker (ค่อยทำใหม่ทีหลังถ้าต้องใช้)
- **data แยกทางกัน**: หลังยกแล้ว บาลานซ์ของเกมหลักจะไม่ไหลไปเกมปาร์ตี้อัตโนมัติ (ยอมรับได้ เพราะ role kit ต้องจูนใหม่อยู่ดี) · ถ้าต้องการ sync ภายหลังค่อยทำ script export data
- **stack เริ่มต้น**: TS strict + Vite + Phaser 3.90 แบบเดิม (ทีมคุ้นเคย, ยก rig/ui ได้) · engine เป็น pure TS ตาม Concept B จึงเปลี่ยน renderer ภายหลังได้
- **เซฟ**: เป็นของเกมใหม่ทั้งหมด ใช้ `PartySave` ตาม §4.5 เป็นเซฟหลักได้เลย (ไม่ต้องกลัวชน key เกมเดิม)
- **โปรเจกต์ Claude**: แนะนำแยกเป็นโปรเจกต์ใหม่แบบเดียวกับงาน Godot ให้โปรเจกต์นี้เป็นเกมเว็บหลักอย่างเดียว

---

## 4. MVP ที่แนะนำ (Concept B)

### 4.1 ทีม
- **3 คน** (แท้ง / dps / support เป็น "ช่องแนะนำ" ไม่บังคับ, ใส่ dps 3 ได้แต่ UI เตือน)
  - ทำไม 3: จอ side-scroll วางได้สบาย, turn queue ไม่ยืด, เข้ากับ 3 บทบาทพอดี · 4 คนค่อยเพิ่มทีหลัง (เพิ่ม slot ได้ไม่กระทบเซฟ)
- แถว **หน้า/หลัง**: มอนระยะประชิดตีแถวหน้าก่อน, ยิง/เวทเลือกได้ทุกคน

### 4.2 บทบาท = กลไกใน auto engine

| กลไก | ทำงานยังไง | ใครมี (MVP job1) |
|---|---|---|
| **Threat** | ทุกการกระทำสร้าง threat (ดาเมจ x1, ฮีล x0.5, ท่าแท้ง x3) · มอนเลือกเป้าแบบ weighted ตาม threat (บอสเลือก top threat) | ทุกคน |
| **Taunt** | ล็อกเป้ามอน N เทิร์น (ต่อยอด `tauntTurns` เดิม) | Swordsman |
| **Guard** | รับแทนเพื่อน X% เมื่อเพื่อน HP < 40% (ต่อยอด `guardHit`) | Swordsman, (Crusader ใน P2) |
| **Heal / Shield** | AI ฮีลคน HP% ต่ำสุดเมื่อ < 60%, shield ก่อนท่าบอสที่ telegraph | Cleric |
| **Buff / Debuff** | aura ทีม 1 อัน + debuff มอน (Armor Break, Mark) | Cleric, Archer, Thief |
| **Break** | หยุด cast บอส (ระบบ cast ที่ break ได้ #152) | Thief, Mage |

**บอสต้องบังคับบทบาท (ความยากจากกลไก ไม่ใช่เป่า stat):**
- 🔨 *Tank Buster*: ตีแรงใส่เป้าปัจจุบัน → ถ้าเป้าไม่ใช่แท้ง = ตาย
- 🌊 *Pulse*: AoE ทั้งทีมทุก N เทิร์น → ต้องมีฮีล/shield
- 🌀 *Cleave*: ตีเป้า + คนข้าง ๆ → จัดแถวมีผล
- ⏳ *Cast*: ต้อง break ไม่งั้นเกือบล้างทีม
- ⌛ *Enrage* = `turnLimit` เดิม → DPS check

### 4.3 สร้างทีม (ไม่มี Novice)
1. ต่อสมาชิก: **เผ่า** (7 เผ่าเดิม) → **สาย** (5 class, ป้าย role: 🛡️ Swordsman · ➕ Cleric · ⚔️ Thief / Archer / Mage) → เริ่มที่ **Job1 Lv 1, Base Lv 1** ทันที
2. **ลงสเตตัสอิสระ** ทั้ง 7 ตัว; เผ่าให้ "สไตล์":
   - โบนัส + growth ของเผ่าเหมือนเกมหลัก
   - ปุ่ม **"ลงตามสไตล์เผ่า"** = preset แนะนำต่อ (เผ่า x สาย) เช่น Dwarf+Swordsman → VIT/STR, Elf+Mage → INT/AGI · กดแล้วแก้ต่อเองได้
   - เพราะไม่มีช่วง Novice ให้ race step ชดเชย +2 steps ตอนสร้าง (กันเผ่าอ่อนกว่าเกมหลัก)
3. **Passive constellation แบบ PoE**: จุดเริ่มตามสาย (ของเดิม 4 สาย) · Archer ใช้ preset ชั่วคราวจนกว่าจะมี tree
4. Job2 / Awakening ปลดตาม Job Lv เหมือนเกมหลัก (P2/P3)

### 4.4 ผู้เล่นคุมอะไร
- ต่อสู้ auto ทั้งหมด (เหมือนเกมหลัก)
- ปุ่ม **Ult 3 ปุ่ม** (ต่อคน) + toggle auto ult (ใช้ setting `autoUlt` เดิม)
- **Focus target** 1 ปุ่ม: สั่ง dps ตีตัวที่เลือก
- ระหว่างคลื่น: การ์ดเลือก 1 ใน 3 (perk) แจก **ให้คนใดคนหนึ่ง** ในทีม

### 4.5 Save (ไม่แตะ key เดิม)
- localStorage key ใหม่ `novice-to-hero.party.v1` (ใช้ helper guarded read/write แบบ `save.ts`) → เซฟหลัก `novice-to-hero.save.v1` ไม่เปลี่ยนเลย
- โครงร่าง:
  ```ts
  interface PartySave {
    v: 1
    members: PartyMember[]            // 1..3 (เพิ่มเป็น 4 ได้)
    formation?: string[]              // member id ตามลำดับแถว
    zeny: number; mats?: Record<string, number>; owned: string[]
    clearsBy?: Record<string, number>; hardClearsBy?: Record<string, number>
  }
  // ใช้ field เดียวกับ StatsInput ให้ heroStats() กินได้ตรง ๆ
  interface PartyMember extends StatsInput {
    id: string; name: string
    baseLevel: number; baseXp: number; jobLevel: number; jobXp: number
    statPoints: number; skillPoints: number
  }
  ```
- XP: ทุกคนได้ XP เต็ม (ไม่หาร) ให้ 3 คนโตพร้อมกัน
- ถ้า Q เลือก "แชร์คลัง" → เปลี่ยนเป็น optional `party?: PartySave` ใน SaveData แทน (เพิ่ม field อย่างเดียว)

### 4.6 สเกลมอน
- มอนเดิมจูนไว้สำหรับฮีโร่ 1 ตัว · ทีม 3 คนต้อง **normalize** ไม่ใช่เพิ่มความยาก: HP มอน x `PARTY.hpMul` (เริ่มที่ ~2.2) + คลื่นละ +1 ตัว · ความยากจริงมาจากท่าบอส §4.2
- ตัวเลขทั้งหมดอยู่ `src/data/party.ts` (ไม่ hardcode ใน scene)

---

## 5. ความเสี่ยง

| ความเสี่ยง | ลดยังไง |
|---|---|
| ท่าคลาสโหมดปาร์ตี้ "ไม่เหมือน" เกมหลัก ผู้เล่นงง | ใช้ชื่อ/ไอคอนท่าเดิม แต่ตัวเลขใน `party.ts`; บอกชัดใน UI ว่าเป็นเวอร์ชันปาร์ตี้ |
| สูตรดาเมจ 2 ชุดเพี้ยนกัน | P0 แยก `core-math.ts` (DEF, Hit/Flee, crit) ให้ทั้ง 2 engine เรียกตัวเดียว |
| ฮีลเลอร์ทำให้ไม่มีวันตาย (ยืนแท้งค์) | `turnLimit` + heal ลดลงตาม threat/ Pulse บอส |
| auto AI ฮีล/แท้งโง่ | กฎง่าย + test sim เป็นตัวตัดสิน ก่อนทำ UI |
| Archer ไม่มี passive tree | P1 ใช้ preset, tree จริงอยู่ในงาน "Mage/Archer constellations" ที่ค้างอยู่ |
| Cloud sync / admin / server validator ยังไม่รู้จัก party save | P3; ระหว่างนั้น party เซฟ local อย่างเดียว (บอกผู้เล่น) |
| มือถือวาด 3 ฮีโร่ + มอนหลายตัว | rig เดิมเบา, ลด VFX ใน party scene |

---

## 6. Phase plan

| Phase | ส่งมอบ | Gate |
|---|---|---|
| **P0** engine + sim | `core-math.ts` แยกจาก BattleScene (ไม่เปลี่ยนตัวเลข) · `src/party/engine.ts` turn queue N vs N, threat/taunt/guard/heal/buff · role kit 5 สาย (job1) · `src/data/party.ts` · test sim D1-D3 | sim: ทีมไม่มีแท้ง/ฮีลแพ้บอส D3 ≥ 70%, ทีมครบชนะ ≥ 70% · เกมหลัก test เดิมผ่านหมด |
| **P1** เล่นได้ | ปุ่มเข้าโหมดใน Hub · หน้าสร้างทีม (เผ่า/สาย/สเตตัส + preset สไตล์เผ่า) · `PartyBattleScene` วาด 3 ฮีโร่ · save slot ใหม่ · D1-D5 | Q เล่นจบ D5 ได้, รู้สึกว่าแท้ง/ฮีลมีความหมาย |
| **P2** ลึกขึ้น | Job2 role kit 10 สาย · passive tree + jewels ต่อสมาชิก · gear/forge · D6-D10 · ท่าบอส 4 แบบ | |
| **P3** endgame | Awakening · D11-D15 · Hard/Hell · cloud sync · admin keys `party.*` · (ทีม 4 คน?) | |

---

## 7. คำถามเปิดสำหรับ Q

1. ~~"แยก" แบบไหน~~ → **repo / เกมใหม่** (Q 2026-12-08) · ชื่อ repo / ชื่อเกม?
2. ทีม **3 คน** พอไหม หรืออยากได้ 4 ตั้งแต่แรก (กระทบ P0 นิดเดียว)

ไอเดียที่คุยไว้แต่ **ไม่อยู่ใน v1**: Castle-Fight auto battler (ตึกปล่อยยูนิต + unit cap + pop weight + anti-stall), Slotbound roguelite → เก็บไว้เป็นทิศทางถัดไป

---

## 8. Q grill 2026-12-10 → M0 ที่ทำแล้ว (PR #188)

| คำถาม | Q เลือก | ใช้ที่ไหน |
|---|---|---|
| แยกยังไง | mode แยกใน repo นี้ (โฟลเดอร์ + เซฟของตัวเอง, ยกออกได้ทีหลัง) | `src/party/*`, `PARTY.saveKey` |
| แผนที่ | ตาราง + หมอก (แนว Darkest Dungeon) เดินทีละช่อง แต่ละช่องสุ่ม event | `map.ts` 5x4, 12 ห้อง, บอสห้องไกลสุด |
| ราคาการเดิน | 🔦 ไฟฉาย: 1 ก้าว = 1, หมด = มืด (มอนแรง x1.3, EXP x1.5), หีบเติม | `expedition.ts`, `PARTY_MAP` |
| การต่อสู้ | สั่งเองทุกเทิร์น แบบ **ครบรอบ** (TS Online / Cross Gate): สั่งครบทีม แล้วทุกตัวเล่น 1 ครั้งตามความเร็ว | `engine.ts playRound()` |

- Event ในห้อง: ⚔️ มอน · 💀 ห้องอันตราย (Lv +2, มอน +2) · 🎁 หีบ (🔦+3, EXP) · 🔥 กองไฟ (ฟื้น 40%, ชุบ) · ⛩️ ศาลเจ้า (ดาเมจทีม +10%) · 🪤 กับดัก (-15% HP) · ห้องว่าง · 👑 บอส
- คำสั่ง: ⚔️ โจมตี · ท่าประจำสาย (ยั่วยุ / ตัดจังหวะ / ฝนธนู / ลูกไฟ) · ✨ ฮีล · 🌟 โล่ทีม · 🛡 ตั้งรับ (-50% ถึงตาถัดไป) · 🤖 Auto รอบนี้ · ⏩ Auto ต่อเนื่อง
- บอสประกาศ ⏳ ร่ายล่วงหน้า 1 รอบ → Thief / Mage ที่เร็วกว่าตัดได้, ไม่งั้นท่าใหญ่โดนทั้งทีม
- Sim gate (`tests/party-mode.test.ts`, บอทเดินสำรวจ): D2 @Lv8 แท็งก์+ฮีล+เมจ ~75% · ไม่มีฮีล ~10% · dps 3 ตัว 0%

### ยังไม่ทำ (M1+)
- ลงสเตตัสเอง (ตอนนี้ลงตาม "สไตล์เผ่า" อัตโนมัติ), แถวหน้า/หลัง, เกียร์ / passive / jewel ต่อสมาชิก
- บอสท่า Tank Buster (ตอนนี้ D2 ยังไม่บังคับต้องมีแท็งก์), D3+ (ต้องมีเกียร์), Job2
- Cloud sync ของเซฟปาร์ตี้ (ตอนนี้ local อย่างเดียว)
