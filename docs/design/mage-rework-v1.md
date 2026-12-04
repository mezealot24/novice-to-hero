# 🔮 Mage Line Rework (Skill 1 · Medusa Mana Barrier · Elemental Skill 2 × Ult Fusion · VFX · Awakening & Passive Constellation) v1

> **Status:** `approved-v1` (Design Spec Locked — Ready for Phased Implementation) · **Stack:** `Phaser 3.90.0 + TypeScript (strict) + Vite single-file`  
> **ขอบเขต:** รีเวิร์คสาย **🔮 Mage (Class 1)**, **🌩️ Wizard / 📖 Sage (Class 2)**, และ **🌌 High Wizard / 🎓 Professor (Class 3 Awakening)** ทั้งระบบสกิล 1, Medusa Mana Barrier, สกิล 2 มินิธาตุ + คอมโบ Ult 3×3, Pixel-Art VFX เฉพาะสาย, และการย้ายขึ้น PoE Passive Constellation + Awakening Ring  
> **ไฟล์อ้างอิงในโค้ดเบส:** `src/data/jobs.ts`, `src/data/jobs2.ts`, `src/data/jobs3.ts`, `src/data/skill2.ts`, `src/data/skill-math.ts`, `src/data/skill-registry.ts`, `src/data/stats.ts`, `src/data/tree.ts`, `src/data/trees/mage.ts`, `src/data/trees2/wizard.ts`, `src/data/trees2/sage.ts`, `src/data/trees3/highwizard.ts`, `src/data/trees3/professor.ts`, `src/data/passive-tree.ts`, `src/data/hero-skill-book.ts`, `src/save.ts`, `src/gfx/pixelfx.ts`, `src/scenes/BattleScene.ts`, `src/admin/skill-groups.ts`

---

## §0. สรุปสั้น (So What & 4-Pillar Loop)

### ปัญหาในเวอร์ชันปัจจุบันที่ต้องแก้
1. **Skill 1 (`ลูกไฟระเบิด`) ไม่มีสายต่อใน Skill Web (`0` branch ใต้ `s1`):** ใน `src/data/tree.ts:230-232` แขนง `mage_l`, `mage_f`, `mage_i` ผูกอยู่ใต้ `ult` ทั้งหมด ทำให้ปุ่ม `s1` เป็นท่าโปรยไฟแบน ๆ ที่ไม่มีทางเลือกสายการเล่น
2. **`mg_mshield` (1:1 active) อ่อนเกินและกินช่อง Skill 2:** ใน `src/scenes/BattleScene.ts:6104-6108` `Mana Shield` ใช้สูตร `1 Mana : 1 Dmg` และเป็นสกิลกดใช้มี CD 5 ทำให้ Wizard / High Wizard ตัวบางจนโดนตบตายตั้งแต่ห้อง 1 D10 (ตามบันทึก `docs/design/awakening-last-four-v1.md:46`)
3. **ยังไม่มี Pixel-Art VFX เฉพาะตัวของสายเมจ:** ยังไม่มี `src/gfx/fx/mage/` และ `src/battle/mage-vfx.ts` — สกิลเมจยังยืม stock effects จาก `src/vendor/pixelfx` ผ่าน `src/gfx/pixelfx.ts:16-32`
4. **ยังไม่ได้ย้ายขึ้น PoE Passive Constellation (`src/data/passive-tree.ts`):** มีแค่ `thief`, `swordsman`, `cleric` (`src/data/passive-tree.ts:97-101`), ส่วน `mage` ยังใช้ `jobTalents` / `job2Talents` แบบเก่า และ `trees3/highwizard.ts` ยังยืมโหนด/stat key ของคลาสอื่น (`j3Banding`, `j3EarthDrive`, `j3Inspire`)

### สถาปัตยกรรมใหม่: 4-Pillar Mage Combat Loop
```text
[Passive: 🐍 Mana Barrier (Medusa)] ── รับดาเมจแทน HP ด้วย Efficiency 2.0–5.0+ Dmg/Mana (Floor 15% Mana)
        ▲
        │ (สาย A ดูด Mana เติมเกราะ / สาย B เร่ง AoE & Tempo)
[Skill 1: ✨ ศรมนต์ (Arcane Barrage)] ── ร่ายทันที 3 ดอก · แตก 2 สายใต้ mage_s1p (Debuff+Mana / AoE)
        │
[Skill 2: 🔥/⚡/❄️ มินิธาตุ 3 สกิล (Primer)] ── วางเชื้อ Ember / Conductive / Frost Exposure
        │
[Ult: 🔥/⚡/❄️ มหาเวทธาตุ (Detonator)] ── จุดคอมโบ 3×3 (Mono Overcharge หรือ Cross-Element Fusion)
```

---

## §1. Save Compatibility & Node-ID Audit (`src/save.ts`, `src/data/tree.ts`)

ปฏิบัติตามกฎ `AGENTS.md` อย่างเคร่งครัด: **รักษา backward compatibility ของ save และไม่ลบหรือ rename shipped ID โดยไม่จำเป็น**

### 1.1 Migration Flag ใน `SaveData` (`src/save.ts`)
- เพิ่ม field `mageRework?: number` (ค่าคงที่ `MAGE_REWORK_VER = 1` ใน `src/save.ts`)
- เมื่อโหลดเซฟที่ `save.job === 'mage'` และ `(save.mageRework ?? 0) < MAGE_REWORK_VER`:
  1. รีเซ็ตและคืนแต้ม 1 ครั้งฟรี (`jobTree`, `job2Tree`, `job3Tree`, `jobTalents`, `job2Talents`, `passiveNodes`)
  2. Strip ID เก่าของ Skill 2 ที่ไม่อยู่ใน `SKILL2` ชุดใหม่ (`mg_mshield`, `mg_mshield_p`, `mg_mshield_x`, `mg_nova`, `mg_nova_p`, `mg_nova_x`, `mg_arcane`, `mg_arcane_p`, `mg_arcane_x`) ออกจาก `save.jobTree` พร้อมคืนแต้ม skill points ครบจำนวนที่เคยลง
  3. ตั้ง `save.mageRework = MAGE_REWORK_VER` และแสดงสรุปการคืนแต้มครั้งเดียวในเมือง

### 1.2 ตาราง Audit Node & Skill IDs

| ID / Symbol | สถานะใหม่ | ไฟล์ที่เกี่ยวข้อง | หมายเหตุ Save Compatibility |
|---|---|---|---|
| `mage_s1p`, `mage_ultp` | **Keep (ข้อความใหม่)** | `src/data/tree.ts` | คง ID เดิม — `mage_s1p` เปลี่ยนชื่อแสดงผลเป็น `✨ ศรมนต์` |
| `mage_core1`, `mage_core3`, `mage_core5` | **Keep** | `src/data/trees/mage.ts` | คง ID เดิม (`mage_core5` ออร่าเวทขยายผลให้ครอบคลุม `ศรมนต์` + Ult) |
| `mage_core4` | **Repurpose (Keep ID)** | `src/data/trees/mage.ts` | เดิม `🕯️ มนต์ถดถอย` → เปลี่ยนเป็น **`🐍 ปราการมานา (Mana Barrier)`** (ย้าย `มนต์ถดถอย` ไปอยู่ `mage_a2`) |
| `mage_a1..mage_a4` ★ | **New (S1 Branch A)** | `src/data/trees/mage.ts`, `src/data/tree.ts` | สาย 🐍 **ศรสูบวิญญาณ** (Debuff + Mana), `ATTACH['mage_a'] = 's1'` |
| `mage_b1..mage_b4` ★ | **New (S1 Branch B)** | `src/data/trees/mage.ts`, `src/data/tree.ts` | สาย 🌠 **พายุศรดารา** (AoE + Tempo), `ATTACH['mage_b'] = 's1'` |
| `mage_l1..l4`, `mage_f1..f4`, `mage_i1..i4` | **Keep** | `src/data/trees/mage.ts`, `src/data/tree.ts` | คงอยู่ใต้ `ult` (`ATTACH` เดิม) — ใช้ร่วมกับระบบ Fusion ได้ทันที |
| `mg_mshield`, `mg_nova`, `mg_arcane` | **Deprecated / Replaced** | `src/data/skill2.ts`, `src/data/hero-skill-book.ts`, `src/data/skill-registry.ts` | แทนที่ด้วย `mg_cinder`, `mg_orb`, `mg_frostbomb` + strip/refund ใน `save.ts` |
| `mg_cinder`, `mg_orb`, `mg_frostbomb` | **New (Skill 2)** | `src/data/skill2.ts`, `src/data/skill-math.ts`, `src/data/hero-skill-book.ts` | 3 มินิธาตุ Primer (`+_p` / `+_x` auto-generated โดย `tree.ts`) |
| `mg_t0a..mg_t3c`, `wz_t*`, `sg_t*` | **Retired-Preserve-ID** (Phase 3) | `src/data/trees/mage.ts`, `trees2/wizard.ts`, `trees2/sage.ts` | เมื่อเปิด `hasPassiveTree('mage')` ใน Phase 3 คง ID เดิมไว้ในไฟล์ แต่ไม่ถูกใช้งาน |
| `ลูกไฟระเบิด` (`BattleScene.mageFire`) | **Deprecated** | `src/data/jobs.ts`, `src/data/skill-math.ts`, `src/scenes/BattleScene.ts` | ยกเลิก `mageFire()` และ `MAGE_CAST.fireMul` (คง `MAGE_SPELL.autoMul` fallback หากจำเป็นหรือ migrate ไป `MAGE_S1`) |

---

## §2. Passive ใหม่: 🐍 Mana Barrier (Medusa — Dota 2 Style)

### 2.1 กติกาหลักและการคำนวณ (`src/data/skill-math.ts`)
ย้าย `mg_mshield` ออกจาก Skill 2 มาเป็น **Core Passive ประจำสาย Mage** (ทำงานให้ `mage`, `wizard`, `sage`, `highwizard`, `professor` ทุกตัวที่มี `job === 'mage'` และ `job.resource === 'mana'`)

#### Pure Helper Specification
```ts
export interface MageBarrierSoak {
  absorbed: number
  manaSpent: number
  remDmg: number
  broke: boolean
}

export function mageBarrierSoak(
  dmg: number,
  res: number,
  maxRes: number,
  absorbPct: number,
  dmgPerMana: number,
  floorPct: number,
): MageBarrierSoak
```
- **Guard & Inputs:**
  - `floorMana = Math.floor(Math.max(0, maxRes) * Math.max(0, floorPct))`
  - `availMana = Math.max(0, Math.floor(res) - floorMana)`
  - หาก `dmg <= 0 || availMana <= 0 || absorbPct <= 0 || dmgPerMana <= 0` → คืน `{ absorbed: 0, manaSpent: 0, remDmg: dmg, broke: res > 0 && availMana === 0 }`
- **Absorption Math:**
  - `wantAbsorb = dmg * Math.min(0.85, Math.max(0, absorbPct))`
  - `maxAbsorbByMana = availMana * dmgPerMana`
  - `absorbed = Math.min(wantAbsorb, maxAbsorbByMana)`
  - `manaSpent = Math.min(availMana, Math.ceil(absorbed / dmgPerMana))`
  - `remDmg = Math.max(0, Math.round(dmg - absorbed))`
  - `broke = (availMana - manaSpent) <= 0`

### 2.2 ตารางสเกลตัวเลข (`MAGE_BARRIER` ใน `src/data/skill-math.ts`)

| พารามิเตอร์ | Base (Rank 0 — Innate) | `mage_core4` Rank 1..5 (Stretched) | WIS Bonus | Keystone `Medusa's Aegis` (Phase 3) |
|---|---|---|---|---|
| **Absorb Share (`absorbPct`)** | `25%` (`0.25`) | `+5%/rank` → สูงสุด **`50%`** (`0.50`) | — | `+25%` → สูงสุด **`75%`** (`0.75`) |
| **Efficiency (`dmgPerMana`)** | `2.0` Dmg / 1 Mana | `+0.30/rank` → **`3.5`** ที่ Rank 5 | `+0.015` / WIS เหนือค่าเริ่ม (cap `+1.5` ที่ +100 WIS) | `+1.0` (รวมได้สูงสุด `6.0` Dmg/Mana) |
| **Mana Safety Floor (`floorPct`)** | `15%` Max Mana | `15%` (คงไว้ไม่ให้ล็อกเทิร์น) | — | **`0%`** (ดูดจนหมดหลอดได้) |
| **Downside (Keystone เท่านั้น)** | ไม่มี | ไม่มี | — | `Max HP -30%` |

### 2.3 ลำดับการหักดาเมจใน `BattleScene.hurtHeroCore` (`src/scenes/BattleScene.ts:6085-6126`)
1. `DEF / M.DEF / DR` ลดดาเมจปกติ (รวม `Energy Coat / Arcane Aegis`)
2. `this.kyrie` (ถ้ามี)
3. `this.shield` (บาเรียจาก Ult น้ำแข็ง / `Glacial Aegis` / `Flame Ward`) — **คงลำดับนี้ไว้** เพื่อให้ `barrierBoom` และ `glacialNova()` ยังแตกทำงานตามปกติ
4. **🐍 `Medusa Mana Barrier`** — รับดาเมจส่วนที่ทะลุ `this.shield` มาแล้ว (`n`) ลดเข้า `this.res` แสดงข้อความลอย `🐍 -${manaSpent} MP (กัน ${Math.round(absorbed)})` สี `#4ee2c0`
5. `this.castBreak(n)` + หักเข้า `this.hp` (ทำให้ Mana Barrier ช่วยลดโอกาส **ร่ายแตก** ของ Base Mage โดยตรง!)

---

## §3. Skill 1 Rework: ✨ ศรมนต์ (Arcane Barrage) + 2 Branches

### 3.1 พื้นฐานของสกิล (`JOBS.mage.auto` ใน `src/data/jobs.ts` & `MAGE_S1` ใน `src/data/skill-math.ts`)
- **ชื่อ / ไอคอน:** `✨ ศรมนต์` (แทน `🔥 ลูกไฟระเบิด` ซึ่ง Deprecate)
- **ค่าร่าย:** `6 Mana` (`cost: 6`) · **จังหวะ:** ร่ายทันที (Instant, ไม่ติดชาร์จ, ไม่แตก)
- **รูปแบบการยิง:** ยิง `3` ดอก (Base) ใส่เป้าหมายสำคัญ (**บอส > ตัวที่กำลังชาร์จร่าย > ตัวหน้า** — หากเป้าตายกลางชุด ดอกที่เหลือเปลี่ยนเป้าไปตัวถัดไปที่ยังมีชีวิตอัตโนมัติ)
- **ดาเมจต่อดอก:** `0.42x` (`1.26x` รวม 3 ดอก) ใช้สูตรสเกล `mageAutoRatio(st)` (**`90% M.ATK + 10% P.ATK`**) × `(1 + st.s1Pow + auraNow)` × `(overflow ? st.mgOverflow : 1)`
- **กฎคริ:** ใช้กติกาสกิลเวทของเกม (`skillCrit + spellCrit`) · ถือเป็น `magic = true` และเป็น non-elemental Arcane hit (จึงไม่ทับสถานะธาตุของ Skill 2 / Ult)

### 3.2 แขนง A: 🐍 ศรสูบวิญญาณ (`mage_a` — Debuff + Mana Sustain)
ผูกใต้ `mage_s1p` (`ATTACH['mage_a'] = 's1'`) — สร้างลูปเลี้ยง `Medusa Mana Barrier` และกดดันบอส

| Node ID | Tier (Max) | ชื่อ & ไอคอน | เอฟเฟกต์ต่อ Lv (old 1..3 / ★ 1 · stretched Lv 5) | Stat Key (`Stats`) |
|---|---|---|---|---|
| `mage_a1` | T1 (3→5) | 💧 **สูบมานา** | ศรมนต์โดนเป้าคืน `+1.0 / 1.5 / 2.0` Mana ต่อดอก (`+50%` เมื่อโดนบอสหรือมอนกำลังชาร์จ) | `mgS1Mana` (`0.5`..`2.0`) |
| `mage_a2` | T2 (3→5) | 🕯️ **มนต์ถดถอย** | ศรมนต์แปะ **อ่อนแรง** `-8% / -14% / -20%` (3 เทิร์น) + **M.DEF Shred** `-4% / -6% / -8%` ต่อชั้น (ซ้อนได้ 3 ชั้น, นาน 3 เทิร์น) | `mgHex`, `mgShred` |
| `mage_a3` | T3 (3→5) | 🔮 **ศรตัดอาคม** | ศรมนต์แรงขึ้น `+6% / +9% / +12%` ต่อชนิด Debuff บนเป้า (นับสูงสุด 4 ชนิด) + ดันเกจตัวกำลังชาร์จ `-5 / -8 / -12` ต่อชุด | `mgS1VsDebuff`, `mgS1CastPush` |
| `mage_a4` ★ | T4 (1) | 🐍 **งูเวทกลืนมานา** | ดอกสุดท้ายของศรมนต์ชิ่งใส่มอนที่เหลือทุกตัว ดูด **`+3` Mana/ตัว** กลับเข้าตัวเมจ (เกินหลอดแปลงเป็น `Soul Shield` ชั่วคราวใน Professor / โล่เวท 1 เทิร์น) + บวกดาเมจ **`+8%` ของ Max Mana** (สูงสุด ×2 ตามจำนวน Debuff) | `mgS1SnakeStar: 1` |

### 3.3 แขนง B: 🌠 พายุศรดารา (`mage_b` — AoE + Tempo)
ผูกใต้ `mage_s1p` (`ATTACH['mage_b'] = 's1'`) — เน้นเคลียร์เวฟไวและเร่งรอบ Skill 2

| Node ID | Tier (Max) | ชื่อ & ไอคอน | เอฟเฟกต์ต่อ Lv (old 1..3 / ★ 1 · stretched Lv 5) | Stat Key (`Stats`) |
|---|---|---|---|---|
| `mage_b1` | T1 (3→5) | ✴️ **ศรแตกแขนง** | ศรมนต์แตกสะเก็ด (Fork) โดนตัวข้างเคียง **`25% / 35% / 45%`** ดาเมจ · ที่ Lv สูงสุดเพิ่ม **`+1` ดอก** | `mgS1Fork`, `mgS1Bolts` |
| `mage_b2` | T2 (3→5) | 🌀 **คลื่น Flux** | ศรมนต์แปะ **`Flux`** 2 เทิร์น — ยิงซ้ำใส่ตัวที่มี Flux จุดระเบิดคลื่น **`0.25x / 0.35x / 0.45x Pm`** ใส่ทุกตัว (สูงสุด 1 ครั้ง/เทิร์น) | `mgS1Flux` |
| `mage_b3` | T3 (3→5) | ⏩ **จังหวะเวท** | ศรมนต์โดน `≥ 2` ตัว (รวม Fork/Flux) สะสม 1 **Arcane Charge** (ครบ 3 ชาร์จ: ศรมนต์รอบถัดไป **`+2` ดอก** และ **ลด CD Skill 2 `-1` เทิร์น**) | `mgS1Tempo` |
| `mage_b4` ★ | T4 (1) | 🌠 **ฝนดาราจักร** | เปลี่ยนศรมนต์เป็นฝนดารา **6 ดอก** กระจายใส่มอนทุกตัว (ย้ายเป้าเมื่อตาย) · ทุกดอกที่ **คริเวท** ระเบิดช็อกเวฟ **`0.35x Pm`** ใส่ตัวข้างเคียง | `mgS1Starfall: 1` |

### 3.4 การสืบทอดสู่ 📖 Sage / 🎓 Professor (`job2 === 'sage'`)
เนื่องจาก Sage ใช้ Passive `ศาสตราวุธธาตุ` (`SAGE_S1`) จ่าย Mana เคลือบตีปกติ + ออก `Auto Spell`:
- เมื่อ `Auto Spell` ทำงาน:
  - **สาย A (`mage_a*`):** เงื่อนไขสูบมานา (`mgS1Mana`) และแปะ `มนต์ถดถอย / M.DEF Shred` (`mgHex`, `mgShred`) ทำงานกับเป้าหมายของ Auto Spell ในอัตราสัดส่วน `60%` (หรือเต็มเมื่อ `mgS1SnakeStar` ทำงาน 1 ครั้ง/เทิร์น)
  - **สาย B (`mage_b*`):** `Auto Spell` แตกสะเก็ด `Fork` (`mgS1Fork`) และจุด `Flux` (`mgS1Flux`) ใส่ตัวข้างเคียงได้ ทำให้ Sage สาย Auto Spell เคลียร์กลุ่มมอนได้ลื่นขึ้น

---

## §4. Skill 2 Rework: 3 มินิธาตุ (Primers) & ตารางคอมโบ Ult 3×3

ทุก Skill 2 ในหมวดนี้ยังคงทำงานแบบ **Instant Free Action** ต้นเทิร์นฮีโร่ (`BattleScene.castSkill2()`) เพื่อให้สามารถเปิด Primer ทันทีในเทิร์นเดียวกับที่เริ่มชาร์จ Ult ได้

### 4.1 ข้อมูล Skill 2 ทั้ง 3 สกิล (`src/data/skill2.ts`, `src/data/skill-math.ts`)

| ID / ชื่อ | Cost / CD | เอฟเฟกต์หลัก (Base) | `+` Node (`s2Lv` 0..3 / 5 rank) | `★` Star Node (`s2Star = 1`) | Primer ที่แปะบนมอน |
|---|---|---|---|---|---|
| `mg_cinder`<br>🔥 **เสาเพลิงปะทุ**<br>*(Cinder Pillar)* | `20 Mana`<br>`CD 3` | เสาไฟฟาด `2` ตัวหน้า (3 ตัวถ้ามีบอส+ลูกน้อง) `0.85x Pm` + แปะ **Burn 2 stack** | ดาเมจ `0.85 + 0.12*lv` (`1.21x` ที่ Lv 5) · ไฟสวนของ Ember `+0.10x/lv` | **เพลิงจุดชนวน:** เป้าที่มี `Burn ≥ 3` ระเบิด Mini-Ablaze (`0.90x Pm`, ไม่กิน stack) + ลาม Burn `+1` ใส่ตัวข้าง ๆ | **`🔥 Ember` (2 เทิร์น):** มอนที่ติด Ember เวลาโจมตีฮีโร่จะโดนไฟลวกสวน `0.40x Pm` + Burn `+1` |
| `mg_orb`<br>⚡ **ลูกแก้วอัสนี**<br>*(Lightning Orb)* | `18 Mana`<br>`CD 3` | ชิ่งสายฟ้า `3` ฮิต (บอส/ตัวร่ายก่อน, ชิ่งซ้ำตัวเดียวได้ถ้าเหลือ 1 ตัว) ฮิตละ `0.55x Pm` | ฮิตละ `0.55 + 0.08*lv` (`0.79x` ที่ Lv 5) · `Conductive` Spell Crit `+12% + 3%/lv` | **พายุประจุ:** ลูกแก้วลอยค้าง `2` เทิร์น — **ทุกครั้งที่ร่าย `ศรมนต์ (S1)` หรือเวทใด ๆ ลูกแก้วชิ่งสายฟ้าฟรี `1` ฮิต (`0.45x Pm`)** | **`⚡ Conductive` (2 เทิร์น):** โดน Spell Crit แรงขึ้น/โอกาส `+12%` และเมื่อโดนคริเวท คืน `+2 Mana` ให้เมจ (1/ตัว/เทิร์น) |
| `mg_frostbomb`<br>❄️ **ระเบิดผลึกน้ำแข็ง**<br>*(Frost Bomb)* | `22 Mana`<br>`CD 3` | คลื่นผลึกใส่ทุกตัว `0.75x Pm` + **Chill 2 เทิร์น** + ดันเกจบอส `-15` + ฮีโร่ได้ **Steady Cast** (ร่าย Ult รอบถัดไปไม่แตก) | ดาเมจ `0.75 + 0.12*lv` (`1.11x` ที่ Lv 5) · `Exposure` รับเวทแรง `+15% + 3%/lv` | **ไทม์บอมบ์น้ำแข็ง:** วางผลึกหน่วง `1` เทิร์น → **ระเบิดอัตโนมัติต้นเทิร์นฮีโร่ถัดไป (`0.95x Pm` AoE + Freeze มอน / `-25` เกจบอส + โล่ `0.8x M.ATK`)** ตรงจังหวะที่ Ult ลงพอดี! | **`❄️ Frost Exposure` (2 เทิร์น):** รับดาเมจเวทแรงขึ้น `+15%..+24%` |

### 4.2 ตารางคอมโบ 3×3: Skill 2 (Primer) × Ult (Detonator)
เมื่อ **Ult** (หรือ `Grand Cross / Gravitation` / `Spell` ที่ระบุ) ลงโดนเป้าหมายที่มี Primer จาก Skill 2 อยู่ (`primer.turns > 0`) ระบบจะเรียก pure helper `resolveMageFusion(primer, ultElement, stats)` ใน `src/data/skill-math.ts`:

| Skill 2 Primer ↓ \ Ult → | 🔥 Ult ไฟ (`Hellfire` / `Meteor Storm`) | ⚡ Ult สายฟ้า (`Lightning` / `Lord of Vermilion`) | ❄️ Ult น้ำแข็ง (`Blizzard` / `Storm Gust`) |
|---|---|---|---|
| **🔥 Ember** | **🔥 INFERNO OVERCHARGE** *(Mono)*<br>• Ult แปะ Burn `×2` stack<br>• ดาเมจไฟ & Ablaze แรงขึ้น **`+35%`** | **💥 OVERLOAD** *(Fusion)*<br>• ระเบิดพลาสม่า AoE **`0.90x Pm`** ข้าม M.DEF **`40%`**<br>• ดันเกจทุกตัว **`-20`** + ตัดร่ายตัวกำลังชาร์จ | **♨️ VAPORIZE / MELT** *(Fusion)*<br>• ฮิต Ult บนเป้าติด Ember คูณ **`×1.35`**<br>• ม่านไอน้ำ: มอนติด Blind/Weaken **`-15%`** 2 เทิร์น |
| **⚡ Conductive** | **💥 OVERLOAD** *(Fusion)*<br>• ระเบิดพลาสม่า AoE **`0.90x Pm`** ข้าม M.DEF **`40%`**<br>• โอกาส Stun **`35%`** (บอส: ดันเกจ **`-20`** + ตัดร่าย) | **⚡ TEMPEST OVERCHARGE** *(Mono)*<br>• Ult สายฟ้าเพิ่ม **`+2 ฮิต`** (LoV `+2` ฮิต)<br>• ประจุคริ (`mage_l3`) เต็ม `5/5` ทันที + คริคืน `+3 Mana`/ฮิต | **🧲 SUPERCONDUCT** *(Fusion)*<br>• ลด **M.DEF ทั้งแถว `-25%`** นาน 2 เทิร์น<br>• สายฟ้าชิ่ง **`0.60x Pm`** ใส่ทุกตัวที่ติด Chill + คืน `+10 Mana` |
| **❄️ Frost Exposure** | **♨️ MELT** *(Fusion)*<br>• ฮิต Ult บนเป้าติด Exposure คูณ **`×1.40`**<br>• เจาะ M.DEF **`+15%`** + รีเฟรช Burn 3 เทิร์น | **🧲 SUPERCONDUCT** *(Fusion)*<br>• สายฟ้าชิ่ง **`0.60x Pm`** ใส่ทุกตัวที่ติด Chill<br>• ลด **M.DEF ทั้งแถว `-25%`** + คืน `+10 Mana` | **❄️ ABSOLUTE ZERO** *(Mono)*<br>• จุด **Shatter ทั้งแถว `×1.50`** ทันที (ไม่ล้าง Chill)<br>• บาเรีย Ult น้ำแข็งหนาขึ้น **`+50%`** |

### 4.3 การทำงานร่วมกับระบบอื่น
- **🔄 Talent / Keystone `วงล้อธาตุ` (`elemWheel`):** Ult หมุนธาตุ ⚡→🔥→❄️ ทุกครั้งที่ร่าย ทำให้ผู้เล่นที่ใช้ Skill 2 ธาตุเดียวสามารถจุดทั้ง **Mono Overcharge** และ **Cross-Element Fusion** วนครบทั้งลูปได้อัตโนมัติ
- **🌌 High Wizard (`Awakening`):** เมื่อ `Gravitation Field` / `Event Horizon` ลงหลัง Ult จะ **ดูด Primer ที่ยังไม่ถูกใช้บนสนามเข้ามาจุด Singularity Fusion** ซ้ำอีก 1 ครั้ง (ส่วนที่เหลือจาก Ult)
- **🎓 Professor (`Awakening`):** Primer จาก Skill 2 (`🔥 Ember` / `⚡ Conductive` / `❄️ Frost Exposure`) **นับเป็น `ProfMark`** ให้ระบบปฏิกิริยาธาตุใน `trees3/professor.ts` ด้วย ทำให้ Professor เปิด Primer จาก Skill 2 เพื่อเร่ง **`🔺 สมการตรีธาตุ (Trinity Convergence)`** ได้เร็วขึ้น

---

## §5. Custom Pixel-Art VFX Specification (`src/gfx/fx/mage/` & `src/battle/mage-vfx.ts`)

สร้าง pipeline เดียวกับ `src/battle/thief-vfx.ts` และ `src/gfx/fx/thief/*` — **Pure procedural pixel-art baking** ผ่าน `src/gfx/pixelfx.ts` เพื่อรักษาความเข้ากันได้กับ `vite-plugin-singlefile` 100%

| Module (`src/gfx/fx/mage/*.ts`) | Wrapper (`mage-vfx.ts`) | Visual Design & Palette | Depth & Battle Trigger |
|---|---|---|---|
| `mana-barrier.ts` | `manaBarrierRippleFx` / `manaBarrierLoop` | รูนหกเหลี่ยมสีฟ้า-มรกต (`#14404a → #4ee2c0 → #e8fffb`) รอบตัวเมจ · โดนตีเกิดคลื่น Hex Ripple + ละอองมานาแตก · ตก Floor ขึ้นรูนร้าว | `depth: 9002` (คลุมตัวเมจ), เรียกใน `BattleScene.hurtHeroCore` |
| `arcane-bolt.ts` | `arcaneBarrageFx` / `siphonTetherFx` / `starfallBarrageFx` | • **Base:** ศรโค้งฟ้า-ม่วงพุ่งจากคทา<br>• **สาย A:** ศรม่วง-เขียวมรกต + **Soul Siphon Tether** เส้นพลังงานไหลย้อนกลับเข้าเมจ (★ งูเวทวิ่งชิ่งทุกตัวแล้วบินกลับ)<br>• **สาย B:** ศรฟ้า-ทองแตกสะเก็ด Fork (★ Dim ฉากหลัง `alpha: 0.38` + ฝนดาราเฉียงทั้งสนาม) | `depth: 9004–9006`, เรียกใน `mageArcaneS1()` |
| `cinder-pillar.ts` | `cinderPillarFx` | เสาไฟพิกเซลพุ่งจากพื้น + แนวถ่านไฟเรืองแดง-ส้มใต้ฝั่งมอน + สะเก็ดถ่านลอย 2 เทิร์น | `depth: 9003`, เรียกใน `castSkill2('mg_cinder')` |
| `lightning-orb.ts` | `lightningOrbLoop` / `orbZapFx` | ลูกแก้วไฟฟ้าหมุนวนเหนือสนาม (`#ffe94a` / `#ffffff`) ปล่อย `chain-arc` ทุกครั้งที่ `★` โปรคตาม S1 | `depth: 9005`, เรียกใน `castSkill2('mg_orb')` และ `mageArcaneS1()` |
| `frost-bomb.ts` | `frostBombFx` / `frostCoreLoop` | ผลึกน้ำแข็งผุดจากพื้น + (★) ลูกแก้วน้ำแข็งขยายตัว 1 เทิร์นก่อนแตกเป็นสะเก็ด AoE | `depth: 9004`, เรียกใน `castSkill2('mg_frostbomb')` |
| `elemental-fusion.ts` | `fusionBurstFx` | เอฟเฟกต์คอมโบ 3×3 แยกสี: ♨️ ไอน้ำส้ม-ชมพู / 💥 พลาสม่าแดง-ม่วง / 🧲 คลื่นน้ำแข็ง-ฟ้า / ✨ Overcharge ทอง พร้อม Callout ชื่อปฏิกิริยา | `depth: 9006`, เรียกเมื่อ `resolveMageFusion` ติด |
| `event-horizon.ts` | `eventHorizonFx` | Dim ฉากหลัง → หลุมดำม่วง-ดำขอบทองหมุนดูดอนุภาคเข้ากลางสนามแล้วอัดคลื่นแรงโน้มถ่วงลงพื้น + Camera Shake | `depth: 9005`, เรียกใน High Wizard `Gravitation / Event Horizon` |
| `reaction-burst.ts` | `profReactionFx` | ไอคอนตราธาตุลอยเหนือมอน + แสงสามเหลี่ยมปริซึมเมื่อ Professor จุด **Convergence** | `depth: 9005`, เรียกในปฏิกิริยา Professor |

---

## §6. Awakening Rework & Mage PoE Passive Constellation

### §6.1 High Wizard (`src/data/jobs3.ts`, `src/data/trees3/highwizard.ts`)
แก้ปัญหา "ตายห้อง 1 D10" และแทนที่โหนดที่ยืมจากคลาสอื่น (`j3Banding`, `j3EarthDrive`, `j3Inspire`) ด้วยกลไก High Wizard / Warlock เต็มตัวโดย **คง ID เดิม (`hw_l1..l4`, `hw_g1..g4`, `hw_a1..a4`) ครบทุกตัว**:

- **Signature ใหม่ `Mystical Amplification` (อัปเกรด):**
  - ระหว่างชาร์จเวทใหญ่ (`Storm Gust` / `มหาเวทธาตุ`): **ประสิทธิภาพ Mana Barrier (`dmgPerMana`) เพิ่ม `+50%`** + ยิง **`✨ ศรมนต์` 1 ชุดฟรี** คุ้มกันตัวเองทันทีตอนเริ่มร่าย
  - หลังปล่อยเวทชาร์จ: ได้ **Amplify** เวทถัดไปแรงขึ้น **`+25%`** (คงเดิมที่ 2 เทิร์น)
- **Ult 2 ใหม่ `Event Horizon` (อัปเกรดจาก `Gravitation Field`):**
  - ลงหลังมหาเวทธาตุ: บดทุกตัว `0.85x Pm` ข้าม M.DEF `35%` + ผลักเกจบอส + **ดูด Mana จากมอนที่โดนเข้า Mana Barrier** + **ดูด Primer จาก Skill 2 บนสนามมาจุด Fusion ซ้ำ**
- **โหนด `hw_a` ที่ปรับใหม่ (Preserve IDs):**
  - `hw_a1` (`🔥 Fire Pillar` → **`☄️ Comet Opener`**): เทิร์นแรกของไฟต์ลงเสาเวทธาตุตามธาตุที่เลือก (`0.55x * lv Pm`) + แปะ Primer ธาตุนั้นทันที (`j3HwOpener`)
  - `hw_a2` (`🧥 Energy Coat` → **`🐍 Arcane Aegis`**): เพิ่ม Mana Barrier Efficiency `+0.3 * lv` Dmg/Mana · ดาเมจที่ Barrier รับสะสมเป็น Amplify Stack สูงสุด `+15%` (`j3HwAegis`)
  - `hw_a3` (`🔮 Amplify เข้มข้น`): Amplify เวทแรงขึ้น `+5% * lv` + **Recognized Spell** โอกาส `33% * lv` (100% ที่ Lv 3) ที่เวทขณะ Amplify จะทอย **Max Roll (`1.1x`) เสมอ** (`j3HwAmp`, `j3HwMaxRoll`)
  - `hw_a4` ★ (`🧱 Safety Wall` → **`💎 White Imprison`**): 1 ครั้ง/ไฟต์ เมื่อ HP `< 35%` หรือ Mana Barrier ตก Floor: เข้าผลึกอมตะกันดาเมจ `85%` นาน `1` เทิร์น + ฟื้น **`40%` Max Mana** + ระเบิดคลื่นเวท `1.5x Pm` รอบตัวเมื่อผลึกแตก (`j3HwImprison`)
- **Skill 3 Variants (`JOB3.highwizard.variants`):**
  - Variant A — **`❄️ Absolute Zero` (`Frost Nova` เดิม):** Storm Gust `+1` ฮิต + เป้าติด Chill/Freeze โดนแรงขึ้น `+30%` + แตกสะเก็ด Shatter ชิ่ง `50%` ใส่ตัวข้าง ๆ
  - Variant B — **`⚡ Jupitel Overdrive` (`Jupitel Thunder` เดิม):** ลูกบอลสายฟ้า `7` ลูกใส่บอส/ตัวหน้า `0.75x Pm` ผลักเกจทุกลูก + ทุก `2` ฮิตเรียก **`✨ ศรมนต์`** ยิงซ้ำฟรี `1` ดอก

### §6.2 Professor (`src/data/jobs3.ts`, `src/data/trees3/professor.ts`)
- **แก้จุดตาย `Soul Burst` vs Medusa Mana Barrier:**
  - ปรับ `Soul Burst` ใน `BattleScene` และ `KIT3.professor`: เผา Mana **ส่วนที่เกิน `30%` Max Mana** เท่านั้น (ไม่เผาหมดจนเกราะ Medusa ดับ) และเปลี่ยน `35%` ของ Mana ที่เผาเป็น **Soul Barrier** 2 เทิร์น
- **เชื่อม Skill 1 & Skill 2:**
  - ศรมนต์สาย A (`mage_a*`) เติม Mana ล้นเข้า `pf_p1` (**Soul Change**) กลายเป็นโล่เวทอัตโนมัติ
  - `Elemental Field` (Variant B) ทับซ้อนกับ `Skill 2 Primer` ทำให้เกิด **`Grand Resonance`**: ปฏิกิริยาธาตุมีโอกาส **คริเวท +25%** และดาเมจปฏิกิริยาแรงขึ้น **`+20%`**

### §6.3 Mage PoE Passive Constellation (`src/data/passives/mage.ts` + `src/data/passives/mage-awaken.ts`)
สร้างใน Phase 3 ตามแพทเทิร์น `src/data/passives/cleric.ts` (`85` โหนด = `1` origin + `38` minors + `22` notables + `6` keystones + `4` jewel sockets + `14` Awakening ring nodes):

- **4 Sectors (`PassiveSector` เพิ่มใน `src/data/passive-tree.ts`):**
  1. `elemental` (NW — **ธาตุ & ร่ายใหญ่**): ความแรงธาตุ, ชาร์จ, Fusion damage, Cast Speed / Steady Cast
  2. `arcane` (NE — **ศรมนต์ & คริเวท**): Skill 1 dmg, Spell Crit, Crit Multiplier, M.DEF Pen, Debuff duration
  3. `manabastion` (SE — **ปราการมานา Medusa**): Max Mana, Mana Regen, Mana Barrier absorb/efficiency, Soul Shield
  4. `battle` (SW — **ศาสตราวุธปราชญ์ / Sage Hybrid**): P.ATK/M.ATK, ASPD, Auto Spell chance, On-hit scaling, Magic Rod
- **6 Core Keystones (Upside + Explicit Downside):**
  1. **🐍 Medusa's Aegis (`mg_k_medusa`):** Mana Barrier absorb `+25%` (cap `75%`), Efficiency `+1.0` Dmg/Mana, ดูด Mana ได้จนถึง `0%` Floor | *ข้อเสีย: `Max HP -30%`*
  2. **⚡ Archmage Overload (`mg_k_archmage`):** สกิลที่ใช้ Mana จ่ายแพงขึ้น `+50%` แต่บวก Flat Magic Damage **`+25%` ของ Mana ที่จ่าย** | *ข้อเสีย: `Mana Regen -20%`*
  3. **♾️ Elemental Equilibrium (`mg_k_equil`):** ร่ายธาตุ/อาร์เคนคนละชนิดกับสกิลก่อนหน้าแรงขึ้น **`+30%`** (ดันสาย Fusion & วงล้อธาตุ) | *ข้อเสีย: ร่ายชนิดเดิมติดกันเบาลง `-15%`*
  4. **🔮 Arcane Glass (`mg_k_glass`):** `M.ATK +18%`, `Spell Crit +10%`, `M.PEN +12%` | *ข้อเสีย: `P.DEF -30%`, `Max HP -15%`*
  5. **⚔️ Spellblade Conduit (`mg_k_spellblade`):** แปลง `30% M.ATK → P.ATK` (cap) + Auto Spell & On-Hit ใช้ `Skill Crit` สูงสุดได้ | *ข้อเสีย: ดาเมจเวทจาก Ult ลดลง `-20%`*
  6. **🔄 Prismatic Wheel (`mg_k_wheel`):** เปิด/เสริม `วงล้อธาตุ` Ult หมุน ⚡→🔥→❄️ พร้อมลด CD Ult `-1` และ Fusion แรงขึ้น `+25%` | *ข้อเสีย: `Max Mana -20` และงดโบนัส Mono Overcharge*
- **🌟 14-Node Awakening Ring (`src/data/passives/mage-awaken.ts`):**
  - **North — 🌌 High Wizard (`['highwizard']`):** 3 Minors + 2 Notables + 1 Jewel Socket + Keystone **`Singularity Sovereign`** (*Event Horizon +1 ระลอก, Recognized Spell Max Roll เสมอ, ดูด Mana เข้า Barrier +50% | ข้อเสีย: CD Ult +1 เทิร์น*)
  - **South — 🎓 Professor (`['professor']`):** 3 Minors + 2 Notables + 1 Jewel Socket + Keystone **`Grand Alchemist`** (*โอกาส 50% ที่ตราธาตุไม่หายหลังจุดปฏิกิริยา, Convergence แรงขึ้น +30%, Primer นับเป็น 2 ชั้น | ข้อเสีย: ตีปกติกายภาพ -20%*)

### 6.4 แผนย้าย Retired Talents (`mg_t*`, `wz_t*`, `sg_t*`) สู่ Passive Constellation
- `mg_t0a/b/c` (ลูกศิษย์ธาตุ / Wave Barrier) → กระจายเข้า Notables ใน sector `elemental` & `manabastion`
- `mg_t1a/b/c` (คลังมานา / ร่ายไว / วงล้อธาตุ) → `manabastion` minor/notable & Keystone `Prismatic Wheel`
- `mg_t2a/b/c` (บาเรียระเบิด / พริบตา / มานาฉุกเฉิน) → Notables ป้องกันตัวใน `manabastion` & `arcane`
- `mg_t3a/b/c` (ร่ายคู่ / สมาธิสูง / พลังล้น) → Notables ระดับสูงใน `elemental` & `arcane`
- `wz_t*` & `sg_t*` → ปรับเป็นโหนด Adaptive (แบบ `adaptive()` ใน `cleric.ts`) ระหว่าง Wizard / Sage

---

## §7. Phased Implementation Roadmap & Verification Checklist

แบ่งลงมือทำเป็น **3 เฟส** เพื่อคุมขอบเขต, type safety, และ balance regression ให้ตรวจผ่านทีละขั้น:

### Phase 1: Core Kit + Combat Math + Save Migration
- **Files:** `src/data/jobs.ts`, `src/data/skill2.ts`, `src/data/skill-math.ts`, `src/data/stats.ts`, `src/data/tree.ts`, `src/data/trees/mage.ts`, `src/data/skill-registry.ts`, `src/data/hero-skill-book.ts`, `src/save.ts`, `src/scenes/BattleScene.ts`, `tests/mage-rework.test.ts`
- **Deliverables:**
  1. `mageBarrierSoak()` + hook ใน `BattleScene.hurtHeroCore()` + repoint `mage_core4`
  2. `MAGE_S1` (`✨ ศรมนต์`) + `mage_a1..a4` & `mage_b1..b4` + `BattleScene.mageArcaneS1()` + Sage inheritance
  3. 3 Skill 2 Primers (`mg_cinder`, `mg_orb`, `mg_frostbomb`) + `resolveMageFusion()` 3×3 matrix ใน `BattleScene` + sync `hero-skill-book.ts` & `skill-registry.ts`
  4. `mageRework: 1` save migration ใน `src/save.ts`
  5. Unit tests ครบทุก pure formula (`mageBarrierSoak`, `MAGE_S1` branches, `resolveMageFusion` 9 คู่, save migration)

### Phase 2: Custom Pixel-Art VFX
- **Files:** `src/gfx/fx/mage/*.ts`, `src/battle/mage-vfx.ts`, `src/gfx/pixelfx.ts`, `src/scenes/BattleScene.ts`
- **Deliverables:**
  1. สร้าง 8 procedural pixel-art FX modules ใน `src/gfx/fx/mage/` และลงทะเบียนใน `pixelfx.ts`
  2. ผูก helper ใน `src/battle/mage-vfx.ts` เข้า `BattleScene.ts` (Mana Barrier ripple, ศรมนต์สาย A tether / สาย B starfall, Skill 2 primers, 3×3 fusion callouts/bursts, High Wizard Event Horizon, Professor reactions)

### Phase 3: Awakening Rework + Mage PoE Passive Constellation
- **Files:** `src/data/jobs3.ts`, `src/data/trees3/highwizard.ts`, `src/data/trees3/professor.ts`, `src/data/passive-tree.ts`, `src/data/passives/mage.ts`, `src/data/passives/mage-awaken.ts`, `src/data/skill-math.ts`, `src/scenes/BattleScene.ts`, `tests/mage-constellation.test.ts`
- **Deliverables:**
  1. Rework `High Wizard` & `Professor` hooks + update `trees3/highwizard.ts` (preserve IDs) + `Soul Burst` barrier floor
  2. Implement `MAGE_PASSIVE_TREE` (85 nodes, 4 sockets, 6 core keystones, 14 awakening ring nodes) และเปิด `mage` ใน `passive-tree.ts`
  3. ทดสอบสมดุล D10/D14 (แก้ปัญหา High Wizard ตายห้อง 1 D10 โดยยังคง Hero Power progression สมดุลกับอีก 9 อาชีพ)

### Verification Gates (ทุกเฟสก่อนปิดงาน)
1. `npm run typecheck` (`tsc --noEmit`) — **0 errors**, ห้ามใช้ `any`
2. `npm test` — test suite เดิมทั้งหมด + unit tests ใหม่ผ่าน 100%
3. `npm run build` — ตรวจว่า Vite single-file bundle (`dist/index.html`) build ผ่านโดยไม่มี asset path ขาด
