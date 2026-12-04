// Skill tree data shapes, shared by data/tree.ts (rules + helpers) and data/trees/<job>.ts (content).
// Kept separate so class files can import `node` without a circular import.
import type { Stats } from './game-data'
import type { JobId } from './jobs'

export type WebLine = 's1' | 's2' | 'ult' | 'core' | 'job2' | 'job3'
/** line: which column group of the skill web the branch sits in (set by data/tree.ts for class branches). */
export interface TreeBranch { id: string; job: JobId; name: string; icon: string; blurb: string; line?: WebLine; job2?: string; job3?: string } // job2: ใยชั้น 2 branch (data/trees2/) · job3: ใยชั้น 3 branch (data/trees3/)
export interface TreeNode {
  id: string; branch: string; tier: 0 | 1 | 2 | 3 | 4; name: string; icon: string; max: number
  desc: (lv: number) => string; mod: (lv: number) => Partial<Stats>
  parent?: string // skill web: needs >= 1 point in this node first (filled in by data/tree.ts)
  parentLv?: number // ...or at least this many (Thief: ทักษะ 2 roots need D.Strike 5/5)
  exclusiveGroup?: string // mutually exclusive group: picking any node in this group locks the rest until reset
  kind?: 'pow' | 's2root' | 's2plus' | 's2star' | 'pow2' | 'pow3' // generated web nodes (data/tree.ts); undefined = class tree node
  s2?: string // Skill 2 id for the s2* kinds
}

/** Talent: 4 rows that open at Job Lv 5/10/20/30 (TALENT_RULES.rowsAt); pick 1 of the row's 3 options.
 *  Costs Talent Points (own pool, 1 TP per 5 Job Lv, see TALENT_RULES): 1 TP per rank, rank 1..max (max 2 = stronger numbers).
 *  Free reset/swap in town refunds TP. Usually changes how a skill behaves: give it a Stats flag in `mod` and read it in BattleScene. */
export interface TalentDef {
  id: string; row: 1 | 2 | 3 | 4; name: string; icon: string; max: 1 | 2
  desc: (rank: number) => string; mod: (rank: number) => Partial<Stats>
}
/** One class's content, in data/trees/<job>.ts. */
export interface ClassTree { branches: TreeBranch[]; nodes: TreeNode[]; talents: TalentDef[]; s2Gate?: TreeNode } // s2Gate: node every ทักษะ 2 root hangs under (max it first)

export const talent = (id: string, row: TalentDef['row'], icon: string, name: string, max: TalentDef['max'], desc: (rank: number) => string, mod: (rank: number) => Partial<Stats>): TalentDef =>
  ({ id, row, icon, name, max, desc, mod })

export const node = (id: string, branch: string, tier: TreeNode['tier'], icon: string, name: string, max: number, desc: (lv: number) => string, mod: (lv: number) => Partial<Stats>): TreeNode =>
  ({ id, branch, tier, icon, name, max, desc, mod })


/** Per-level table value (lv 1..n). Between two levels (v83 stretched nodes, design/skill-web-v1.md) it is the straight line
 *  between them (0 below Lv 1), so whole levels read the table exactly as before. lv <= 0 reads Lv 1 (old behaviour). */
export const lvAt = (a: readonly number[], lv: number): number => {
  if (!a.length) return 0
  if (lv <= 0) return a[0]
  const x = Math.min(a.length, lv), i = Math.floor(x)
  if (i >= a.length) return a[a.length - 1]
  const lo = i > 0 ? a[i - 1] : 0
  return lo + (a[i] - lo) * (x - i)
}

/** v119 talent rank helper: rank 1 -> a, rank 2 -> b. */
export const rk = (r: number, a: number, b: number) => (r >= 2 ? b : a)
