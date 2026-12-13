/** Hit counting for the solo battle (Q 2026-12-14 combo / hit-count audit).
 *
 *  Two counters read the same "a hit landed" event:
 *  - the HUD Hits/Turn counter (every direct hit in the hero turn, perk hits included)
 *  - the "every N hits" perk charge (ฟ้าตามฮิต, ลูกไฟ, หนามตามฮิต, ฮิตฟื้นกาย)
 *
 *  Q 2026-12-14: count every hit, no exceptions (shield-soaked hits, perk hits like zaps / fireballs, allies all count).
 *  Only DoT ticks (incl. reflected damage) and hits blocked by parry / immortal don't count.
 *  A volley that hits 3 monsters is 3 hits. Perk hits feed the next flush (never the one that fired them), and
 *  PROC_RULES.hitFireCap bounds each flush, so a lightning perk can't chain itself forever. */

export interface HitCtx {
  dot: boolean
  /** the Maiden share of a boss hit: the boss part already counts that hit once */
  maidenSplit: boolean
}

/** Does this landed hit show on the HUD Hits/Turn counter? */
export function countsForTurnHud(c: HitCtx, inHeroTurn: boolean): boolean {
  return inHeroTurn && !c.dot && !c.maidenSplit
}

/** Does this landed hit charge the "every N hits" perks? */
export function countsForHitPerk(c: HitCtx): boolean {
  return !c.dot && !c.maidenSplit
}

/** Procs due after adding `hits` to a perk's charge (capped per flush so one huge volley can't chain-fire forever). */
export function hitProcsDue(charge: number, every: number, cap: number): number {
  if (every <= 0) return 0
  return Math.max(0, Math.min(cap, Math.floor(charge / every)))
}

/** Charge left after `fired` procs. At most one proc stays pending: a proc that could not fire
 *  (last monster died on that hit, Mage short of Mana) fires on the next hit instead of being lost. */
export function settleHitCharge(charge: number, fired: number, every: number): number {
  if (every <= 0) return 0
  return Math.max(0, Math.min(charge - fired * every, every))
}
