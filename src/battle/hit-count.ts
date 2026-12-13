/** Hit counting for the solo battle (Q 2026-12-14 combo / hit-count audit).
 *
 *  Two counters read the same "a hit landed" event:
 *  - the HUD Hits/Turn counter (every direct hit in the hero turn, perk hits included)
 *  - the "every N hits" perk charge (ฟ้าตามฮิต, ลูกไฟ, หนามตามฮิต, ฮิตฟื้นกาย)
 *
 *  A hit = one direct hit on one monster. A volley that hits 3 monsters is 3 hits; a hit fully soaked by a shield,
 *  or blocked by parry / immortal, still landed and counts. DoT ticks, reflected damage, allies and the perk effects
 *  themselves never feed the perk charge (a lightning perk would otherwise feed itself). */

export interface HitCtx {
  dot: boolean
  /** allies / summons hitting (their hits are not the hero's) */
  allyHitting: boolean
  /** >0 while a perk card effect runs (its zaps / fireballs must not charge the perks again) */
  procDepth: number
  /** the Maiden share of a boss hit: the boss part already counts that hit once */
  maidenSplit: boolean
}

/** Does this landed hit show on the HUD Hits/Turn counter? */
export function countsForTurnHud(c: HitCtx, inHeroTurn: boolean): boolean {
  return inHeroTurn && !c.dot && !c.maidenSplit
}

/** Does this landed hit charge the "every N hits" perks? */
export function countsForHitPerk(c: HitCtx): boolean {
  return !c.dot && !c.maidenSplit && !c.allyHitting && c.procDepth === 0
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
