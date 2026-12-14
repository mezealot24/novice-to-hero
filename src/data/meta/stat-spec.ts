import type { Job2Id } from "../jobs2";
import type { JobId } from "../jobs";

// ---------- base stats (Q's spec, 2026-11-02): 7 stats, points from Base Level ----------
export type BaseStat = "str" | "vit" | "wis" | "dex" | "int" | "luk" | "agi";
// Stat spec v1 (design/stat-system-v1.md, approved by Q 2026-11-02). Flat values grow per point;
// % values use x/(x+K) so they never reach 100%. heroStats() below applies exactly these.
export const PER_POINT = {
	str: { atk: 2, pskill: 0.005 },
	dex: { hit: 1, minPct: 0.005 },
	vit: { maxHp: 25 /* Q 2026-11-21: 10 -> 25 (end-game HP could not take end-game damage) */, maxHpPct: 0.005, def: 0.5, regen: 0.02, counterK: 300 },
	int: { matk: 2, maxRes: 3 },
	wis: {
		healAmp: 0.01,
		shieldAmp: 0.01,
		mdefK: 150,
		resRegen: 0.05,
		tenacityK: 200,
	},
	agi: {
		aspdPct: 0.015,
		flee: 1,
		comboK: 360 /* Q 2026-11-04 combo rework: was 120 (AGI 64 = 34% -> 15%) */,
	},
	off: {
		swordDexCounter: 0.002,
		archerStrUlt: 0.01,
		clericDexSpear: 0.003,
		mageLukSpellCrit: 0.01 / 6,
		mageLukSkillCrit: 0.01 / 10 /* Q 2026-11-19: Mage LUK also gives skillCrit (skills need skillCrit to crit) */,
		mageLukSkillCritCap: 0.15,
	},
	luk: {
		spear: 0.005,
		spearCap: 0.25,
		/* Cleric: +0.5% light spear chance per LUK per turn, cap 25% */ crit:
			0.01 / 3,
		/* Q: every 3 LUK = +1% crit (only stat that gives crit) */ dodgeK: 600,
		/* lucky dodge LUK/(LUK+K): Q 2026-11-04 nerf 300 -> 600 (LUK 50 = 7.7%, 100 = 14%, 200 = 25% cap; gear adds on top) */ legendPer: 0.0007,
		legendCap: 0.15,
		/* พร v2: base 6% + LUK, cap 15% */ dropPct: 0.005,
		dropCap: 0.5,
		eventPer: 0.005,
		eventCap: 0.3,
		critShield: 0.002 /* Q 2026-11-21 "แบบ RO": every LUK point -0.2 pt monster crit chance (1% per 5 LUK, linear), cap COMBO.critShieldCap */,
	},
};
// What each stat does is in data/statInfo.ts (generic + current class only, numbers from PER_POINT).
export const BASE_STATS: { id: BaseStat; name: string; role: string }[] = [
	{ id: "str", name: "STR", role: "พลังกาย" },
	{ id: "vit", name: "VIT", role: "ความอึด" },
	{ id: "wis", name: "WIS", role: "ใจแข็ง" },
	{ id: "dex", name: "DEX", role: "ความแม่น" },
	{ id: "int", name: "INT", role: "เวทมนตร์" },
	{ id: "luk", name: "LUK", role: "ดวง" },
	{ id: "agi", name: "AGI", role: "ความเร็ว" },
];
export const RESOURCES = {
	mana: {
		name: "Mana",
		color: 0x5aa0ff,
		desc: "ฟื้นเองตามเวลา (INT ช่วยให้ฟื้นไวขึ้น)",
	},
	rage: {
		name: "Rage",
		color: 0xff5a4e,
		desc: "ได้จากการตีและโดนตี ค่อยๆ ลดเมื่อไม่สู้",
	},
	energy: { name: "Energy", color: 0xf2d24b, desc: "ถังเล็ก ฟื้นไวคงที่" },
} as const;
export const STAT_RULES = {
	start: 1, // every stat starts here (before race bonus)
	max: 999, // Uncapped/soft-cap friendly: allows players to invest freely beyond legacy 99
	pointsPerLevel: 5, // Q 2026-12-14: 5 per Base Lv (was 3); monsters keep their own MON_STAT.pointsPerLv
	xpBase: 25,
	xpStep: 15, // live-tunable (data/tunables.ts progression)
	baseXpNeed: (lv: number): number =>
		STAT_RULES.xpBase + STAT_RULES.xpStep * (lv - 1), // account EXP to go from lv to lv+1
	maxBaseLevel: 99,
	hitPerBaseLv: 1, // Q 2026-11-22 RO Hit = Base Lv + DEX: hero Hit + this x Base Lv (monsters already get Lv in their Hit)
};

/** 📈 Job bonus stat (Q 2026-11-08, design/job-bonus-stat-v1.md): +1 to each listed stat every `every` Job Lv.
 *  Derived from levels only (no save field). Base class and 2nd job bonuses stack; Job3 uses JOB3_BONUS. */
export const JOB_BONUS = { every: 10 };
export const JOB3_BONUS = { every: 10, perStep: 2 };
export const JOB_BONUS_STATS: Record<JobId, readonly BaseStat[]> = {
	novice: [],
	swordsman: ["str", "vit"],
	archer: ["dex", "agi"],
	mage: ["int", "wis"],
	cleric: ["int", "wis"],
	thief: ["agi", "str"],
};
export const JOB2_BONUS_STATS: Record<Job2Id, readonly BaseStat[]> = {
	berserker: ["str", "vit", "agi"],
	knight: ["str", "vit", "dex"],
	rogue: ["agi", "str", "dex"],
	mobster: ["str", "luk", "agi"],
	crusader: ["str", "vit", "int"],
	monk: ["str", "agi", "vit"],
	wizard: ["int", "wis", "dex"],
	sage: ["int", "wis", "vit"],
	beastmaster: ["dex", "vit", "luk"],
	innovator: ["dex", "int", "agi"],
};
/** 🎁 2nd job change bonus (Q 2026-11-20): a one-off flat HP + a few base stats by class, on as long as the 2nd job is.
 *  Derived from save.job2 (no save field); base stats count as "+N อาชีพ" (jobBonusBase), HP goes in before % HP. */
export const JOB2_CHANGE_BONUS: Record<Job2Id, { maxHp: number; base: Partial<Record<BaseStat, number>> }> = {
	berserker: { maxHp: 150, base: { str: 3, vit: 2 } },
	knight: { maxHp: 220, base: { vit: 3, str: 2 } },
	rogue: { maxHp: 100, base: { agi: 3, dex: 2 } },
	mobster: { maxHp: 110, base: { luk: 3, str: 2 } },
	crusader: { maxHp: 200, base: { vit: 3, int: 2 } },
	monk: { maxHp: 160, base: { str: 2, agi: 2, vit: 1 } },
	wizard: { maxHp: 80, base: { int: 3, wis: 2 } },
	sage: { maxHp: 100, base: { int: 2, wis: 2, vit: 1 } },
	beastmaster: { maxHp: 120, base: { dex: 2, vit: 2, luk: 1 } },
	innovator: { maxHp: 100, base: { dex: 3, int: 2 } },
};
export const JOB3_BONUS_STATS: Record<'paladin' | 'lordknight' | 'champion' | 'warlord' | 'professor' | 'stalker' | 'kingpin' | 'highwizard' | 'mechanic', readonly BaseStat[]> = {
	paladin: ["str", "vit", "int"],
	lordknight: ["str", "vit", "dex"],
	champion: ["str", "agi", "wis"],
	warlord: ["str", "vit", "agi"],
	professor: ["int", "dex", "wis"],
	stalker: ["agi", "str", "luk"],
	kingpin: ["str", "agi", "int"],
	highwizard: ["int", "wis", "dex"],
	mechanic: ["dex", "luk", "agi"],
};

// ---------- job + skills (Novice only for now; job change = M3) ----------
// Base Lv and Job Lv are separate (RO / Eden Eternal): Base Lv gives stat points, Job Lv gives skill points.
export const JOB_RULES = {
	maxJobLevel: 10,
	xpBase: 20,
	xpStep: 10,
	jobXpNeed: (lv: number): number =>
		JOB_RULES.xpBase + JOB_RULES.xpStep * (lv - 1),
	changeAt: 10,
};
export const BASE_NAME: Record<BaseStat, string> = {
	str: "STR",
	vit: "VIT",
	wis: "WIS",
	dex: "DEX",
	int: "INT",
	luk: "LUK",
	agi: "AGI",
};
