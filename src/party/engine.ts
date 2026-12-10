// ===== Party battle engine (docs/design/party-mode-v1.md §4.2, Concept B). Pure TS: no Phaser, seeded RNG. =====
// N heroes vs N monsters on one turn gauge. Roles come from mechanics, not stats: threat decides who monsters hit,
// the tank taunts and shrugs hits off, the healer heals / shields, Thief / Mage break a boss's charged attack,
// and the boss's charged attack hits the whole party. Reuses the solo game's formulas (hitChance, afterDef, hit base)
// and monster data (statMonster), never BattleScene.
import { afterDef, BATTLE, hitChance, MONSTERS, PLAYER, type MonsterDef, type MonsterKind, type MonSkill, type Stats } from '../data/game-data'
import { monCritRate } from '../data/battle-rules'
import { hitBase } from '../data/skill-math'
import { scaleOf, skillMul, slamScaleOf, statMonster } from '../data/mon-stats'
import { RACES } from '../data/meta'
import { JOBS } from '../data/jobs'
import { PARTY, PARTY_KITS, type PartyKit } from './config'
import { memberStats, type PartyMember } from './roster'

export type Rng = () => number
/** Small seeded RNG (mulberry32): the sim and tests replay the same fight from a seed. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Base {
  uid: number
  name: string
  icon: string
  maxHp: number
  hp: number
  shield: number
  speed: number
  gauge: number
  dead: boolean
  turns: number
}
export interface Hero extends Base {
  side: 'hero'
  member: PartyMember
  kit: PartyKit
  st: Stats
  skillIn: number // own turns until the class skill is up again
  dmgMul: number // run buffs (shrine)
  defending: boolean // 🛡 ตั้งรับ: takes PARTY.defendCut less until its next turn
  shieldIn: number // healer: own turns until the party shield is up again
}
export interface Mon extends Base {
  side: 'mon'
  kind: MonsterKind
  def: MonsterDef
  boss: boolean
  charging: boolean
  chargeIn: number
  threat: Map<number, number> // hero uid -> threat
  tauntBy: number // hero uid, 0 = none
  tauntTurns: number
  phase: number // boss phases entered
  dmgMul: number
  summoned: boolean
}
export type Fighter = Hero | Mon

export type EvKind = 'ready' | 'hit' | 'miss' | 'heal' | 'shield' | 'taunt' | 'charge' | 'slam' | 'break' | 'down' | 'summon' | 'phase' | 'skill'
export interface Ev {
  k: EvKind
  src: number
  dst?: number
  n?: number
  crit?: boolean
  text: string
}

export interface Battle {
  heroes: Hero[]
  mons: Mon[]
  rng: Rng
  tick: number
  turnLimit: number // party rounds (one round = one base-speed hero turn)
  result?: 'win' | 'lose' | 'timeout'
  nextUid: number
  xp: number // EXP of the monsters killed so far
  manual: boolean // the player picks each hero's command (Q 2026-12-10: FF / TS Online style)
  waitFor: number // hero uid whose command the battle waits for, 0 = none
}

const heroSpeed = (st: Stats) => BATTLE.heroSpeed * (Math.max(0.6, st.aspd) / PLAYER.aspd)
const kitOf = (m: PartyMember) => PARTY_KITS[m.job]

export function makeHero(member: PartyMember, uid: number): Hero {
  const st = memberStats(member)
  return {
    side: 'hero', uid, member, kit: kitOf(member), st,
    name: member.name, icon: `${RACES[member.race].icon}${JOBS[member.job].icon}`,
    maxHp: Math.round(st.maxHp), hp: Math.round(st.maxHp), shield: 0,
    speed: heroSpeed(st), gauge: 0, dead: false, turns: 0,
    skillIn: kitOf(member).skill.every, shieldIn: 1, dmgMul: 1, defending: false,
  }
}

/** One monster at a level, scaled for a party (PARTY.monHp / monDmg). */
export function makeMon(kind: MonsterKind, lv: number, uid: number, rng: Rng): Mon {
  const def = statMonster(MONSTERS[kind], lv)
  const hp = Math.max(1, Math.round(def.hp * (def.ai === 'boss' ? PARTY.bossHp : PARTY.monHp)))
  return {
    side: 'mon', uid, kind, def, name: def.name, icon: def.tex,
    maxHp: hp, hp, shield: 0, speed: def.speed ?? BATTLE.monSpeed[kind] ?? 10, gauge: Math.floor(rng() * PARTY.monStartGauge), dead: false, turns: 0,
    boss: def.ai === 'boss', charging: false, chargeIn: def.chargeEvery ?? BATTLE.slamEvery,
    threat: new Map(), tauntBy: 0, tauntTurns: 0, phase: 0, dmgMul: PARTY.monDmg, summoned: false,
  }
}

export function newBattle(heroes: Hero[], spawn: [MonsterKind, number][], lv: number, o: { turnLimit?: number; boss?: boolean; rng: Rng; extra?: number; monDmg?: number; manual?: boolean }): Battle {
  const b: Battle = { heroes, mons: [], rng: o.rng, tick: 0, turnLimit: o.turnLimit ?? (o.boss ? BATTLE.bossTurnLimit : BATTLE.turnLimit), nextUid: 100, xp: 0, manual: !!o.manual, waitFor: 0 }
  const list = spawn.flatMap(([k, n]) => Array.from({ length: n }, () => k))
  if (!o.boss && list.length) for (let i = 0; i < (o.extra ?? PARTY.extraPerWave); i++) list.push(list[0])
  for (const k of list) { const m = makeMon(k, lv, b.nextUid++, b.rng); m.dmgMul *= o.monDmg ?? 1; b.mons.push(m) }
  for (const h of heroes) h.gauge = Math.floor(b.rng() * PARTY.heroStartGauge)
  return b
}

export const alive = <T extends Fighter>(xs: T[]) => xs.filter((x) => !x.dead)
/** Party rounds used so far (one round = one base-speed hero turn). */
export const roundOf = (b: Battle) => Math.floor((b.tick * BATTLE.heroSpeed) / 100)

// ---------- damage ----------
function crit(b: Battle, st: Stats) { return b.rng() < Math.max(0, st.crit) }

/** A hero hits a monster. mul = skill multiplier. Returns damage dealt (0 = missed). */
function heroHit(b: Battle, h: Hero, m: Mon, mul: number, magic: boolean, ev: Ev[], tag: string): number {
  const c = !magic && crit(b, h.st)
  if (!magic && !c && b.rng() > hitChance(h.st.hit, m.def.flee ?? 5)) { ev.push({ k: 'miss', src: h.uid, dst: m.uid, text: `${h.name} ${tag} พลาด` }); return 0 }
  if (!magic && m.def.luckyDodge && b.rng() < m.def.luckyDodge) { ev.push({ k: 'miss', src: h.uid, dst: m.uid, text: `${m.name} หลบ!` }); return 0 }
  const hb = hitBase(h.st, magic)
  const raw = (c ? hb.hi * h.st.critMul : hb.lo + (hb.hi - hb.lo) * b.rng()) * mul * h.dmgMul
  const n = Math.max(1, Math.round(magic ? raw * (1 - (m.def.mdef ?? 0)) : afterDef(raw, m.def.def ?? 0)))
  dealToMon(b, h, m, n, ev, tag, c)
  return n
}

function dealToMon(b: Battle, h: Hero, m: Mon, n: number, ev: Ev[], tag: string, c = false) {
  let left = n
  if (m.shield > 0) { const s = Math.min(m.shield, left); m.shield -= s; left -= s }
  m.hp -= left
  m.threat.set(h.uid, (m.threat.get(h.uid) ?? 0) + n * h.kit.threatMul)
  ev.push({ k: 'hit', src: h.uid, dst: m.uid, n, crit: c, text: `${h.name} ${tag} → ${m.name} ${n}${c ? ' CRIT' : ''}` })
  if (m.hp <= 0) {
    m.hp = 0; m.dead = true; m.charging = false
    b.xp += m.summoned ? 0 : m.def.xp
    ev.push({ k: 'down', src: h.uid, dst: m.uid, text: `${m.name} ล้ม` })
  } else enterPhases(b, m, ev)
}

/** A monster's raw hit lands on a hero: Hit vs Flee (physical), DEF / M.DEF, tank stance, shield. */
function monHit(b: Battle, m: Mon, h: Hero, raw: number, magic: boolean, ev: Ev[], tag: string, canFlee = true) {
  if (!magic && canFlee && b.rng() > hitChance(m.def.hit ?? 15, h.st.flee)) { ev.push({ k: 'miss', src: m.uid, dst: h.uid, text: `${h.name} หลบ ${tag}` }); return }
  const cr = b.rng() < monCritRate(m.def.crit ?? 0, h.st.critShield) ? BATTLE.monCritMul : 1
  let n = (magic ? raw * cr * (1 - h.st.mdef) : afterDef(raw * cr, h.st.def)) * (1 - (h.kit.guardDr ?? 0)) * (h.defending ? 1 - PARTY.defendCut : 1)
  n = Math.max(1, Math.round(n))
  dealToHero(b, m, h, n, ev, tag, cr > 1)
  if (m.def.lifesteal && !m.dead) m.hp = Math.min(m.maxHp, m.hp + Math.round(n * m.def.lifesteal))
}

function dealToHero(b: Battle, m: Mon, h: Hero, n: number, ev: Ev[], tag: string, c = false) {
  let left = n
  if (h.shield > 0) { const s = Math.min(h.shield, left); h.shield -= s; left -= s }
  h.hp -= left
  ev.push({ k: 'hit', src: m.uid, dst: h.uid, n, crit: c, text: `${m.name} ${tag} → ${h.name} ${n}${c ? ' CRIT' : ''}` })
  if (h.hp <= 0) {
    h.hp = 0; h.dead = true; h.shield = 0
    ev.push({ k: 'down', src: m.uid, dst: h.uid, text: `${h.name} หมดแรง!` })
    for (const x of b.mons) { x.threat.delete(h.uid); if (x.tauntBy === h.uid) { x.tauntBy = 0; x.tauntTurns = 0 } }
  }
}

// ---------- monsters ----------
/** Who a monster hits: its taunter, else the boss takes the top threat, others pick weighted by threat (+ base). */
export function pickTarget(b: Battle, m: Mon): Hero | undefined {
  const hs = alive(b.heroes)
  if (!hs.length) return undefined
  if (m.tauntTurns > 0) { const t = hs.find((h) => h.uid === m.tauntBy); if (t) return t }
  const w = hs.map((h) => PARTY.baseThreat + (m.threat.get(h.uid) ?? 0))
  if (m.boss) return hs[w.indexOf(Math.max(...w))]
  let r = b.rng() * w.reduce((a, x) => a + x, 0)
  for (let i = 0; i < hs.length; i++) { r -= w[i]; if (r <= 0) return hs[i] }
  return hs[hs.length - 1]
}

function enterPhases(b: Battle, m: Mon, ev: Ev[]) {
  const ph = m.def.phases ?? []
  while (m.phase < ph.length && m.hp <= m.maxHp * ph[m.phase].at) {
    const p = ph[m.phase++]
    ev.push({ k: 'phase', src: m.uid, text: `${m.name}: ${p.name}` })
    if (p.shield) m.shield += Math.round(m.maxHp * p.shield)
    if (p.heal) m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * p.heal))
    if (p.dmg) m.dmgMul *= p.dmg
    if (p.speed) m.speed *= p.speed
    if (p.summon) summon(b, m, p.summon[0], p.summon[1], ev)
  }
  // boss summon at half HP (MonsterDef.summon), once
  if (m.def.summon && !m.summoned && m.boss && m.hp <= m.maxHp / 2 && !b.mons.some((x) => x.summoned && x.uid > m.uid && x.icon === MONSTERS[m.def.summon!].tex)) {
    summon(b, m, m.def.summon, 2, ev)
  }
}

function summon(b: Battle, m: Mon, kind: MonsterKind, n: number, ev: Ev[]) {
  for (let i = 0; i < n; i++) {
    const s = makeMon(kind, m.def.lv ?? 1, b.nextUid++, b.rng)
    s.summoned = true
    b.mons.push(s)
  }
  ev.push({ k: 'summon', src: m.uid, n, text: `${m.name} เรียก ${MONSTERS[kind].name} x${n}` })
}

const monAtk = (m: Mon, magic: boolean) => ((magic ? m.def.matk ?? m.def.dmg : m.def.dmg) * BATTLE.monDmgMul * m.dmgMul)

function monSkill(b: Battle, m: Mon, sk: MonSkill, ev: Ev[]): boolean {
  const pow = sk.pow
  switch (sk.kind) {
    case 'heal': {
      const t = alive(b.mons).filter((x) => (sk.self ? x === m : true) && x.hp < x.maxHp).sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0]
      if (!t) return false
      const n = Math.round(t.maxHp * (pow ?? 0.15))
      t.hp = Math.min(t.maxHp, t.hp + n)
      ev.push({ k: 'heal', src: m.uid, dst: t.uid, n, text: `${m.name} ${sk.name} +${n}` })
      return true
    }
    case 'shield': {
      const n = Math.round(m.maxHp * (pow ?? 0.1))
      m.shield += n
      ev.push({ k: 'shield', src: m.uid, dst: m.uid, n, text: `${m.name} ${sk.name} 🛡${n}` })
      return true
    }
    case 'summon':
      if (!sk.summon || alive(b.mons).length >= PARTY.maxMons) return false
      summon(b, m, sk.summon[0], sk.summon[1], ev)
      return true
    case 'bolt': case 'strike': {
      const t = pickTarget(b, m)
      if (!t) return false
      const magic = sk.kind === 'bolt' || !!sk.magic
      ev.push({ k: 'skill', src: m.uid, dst: t.uid, text: `${m.name} ${sk.name}` })
      for (let i = 0; i < (sk.hits ?? 1); i++) if (!t.dead) monHit(b, m, t, monAtk(m, magic) * (pow ?? 1.3) * skillMul(m.def, scaleOf(sk)), magic, ev, sk.name, sk.kind === 'strike')
      return true
    }
    default:
      return false // curse / warcry / haste / revive: not in party M0, the monster attacks instead
  }
}

function monTurn(b: Battle, m: Mon, ev: Ev[]) {
  m.turns++
  if (m.tauntTurns > 0) m.tauntTurns--
  // charged attack: telegraph, then hits the whole party next turn (Thief / Mage can break it in between)
  if (m.charging) {
    m.charging = false
    const magic = !!m.def.slamMagic
    const raw = (monAtk(m, magic) + 8 * BATTLE.monDmgMul) * (m.def.slamMul ?? 1.6) * skillMul(m.def, slamScaleOf(m.def)) * PARTY.slamAoe
    ev.push({ k: 'slam', src: m.uid, text: `💥 ${m.name} ${m.def.slamName ?? 'ท่าร่าย'}!` })
    for (const h of alive(b.heroes)) monHit(b, m, h, raw, magic, ev, 'ท่าใหญ่', !magic)
    return
  }
  if (m.def.charge && --m.chargeIn <= 0) {
    m.chargeIn = m.def.chargeEvery ?? BATTLE.slamEvery
    m.charging = true
    ev.push({ k: 'charge', src: m.uid, text: `⏳ ${m.name} กำลังร่าย ${m.def.slamName ?? ''}` })
    return
  }
  for (const sk of m.def.skills ?? []) if (m.turns % Math.max(1, sk.every) === 0 && monSkill(b, m, sk.pick ? sk.pick[Math.floor(b.rng() * sk.pick.length)] : sk, ev)) return
  const t = pickTarget(b, m)
  if (!t) return
  const magic = !!m.def.magic
  for (let i = 0; i < (m.def.shots ?? 1); i++) if (!t.dead) monHit(b, m, t, monAtk(m, magic), magic, ev, 'โจมตี')
}

// ---------- heroes ----------
const lowestHp = (b: Battle) => alive(b.heroes).sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0]
/** Thief / Mage aim at a casting monster first, everyone else at the lowest-HP monster (focus fire). */
function heroTarget(b: Battle, h: Hero): Mon | undefined {
  const ms = alive(b.mons)
  if (h.kit.breakChance) { const c = ms.find((m) => m.charging); if (c) return c }
  return ms.sort((a, c) => a.hp - c.hp)[0]
}

function tryBreak(b: Battle, h: Hero, m: Mon, ev: Ev[]) {
  if (!m.dead && m.charging && h.kit.breakChance && b.rng() < h.kit.breakChance) {
    m.charging = false
    ev.push({ k: 'break', src: h.uid, dst: m.uid, text: `✋ ${h.name} ตัดจังหวะ! ${m.name} ร่ายไม่สำเร็จ` })
  }
}

/** What a hero does on its turn: picked by the player (manual battles) or by autoCmd(). */
export type Act = 'attack' | 'skill' | 'heal' | 'shield' | 'defend'
export interface Cmd { act: Act; target?: number }

/** Can this hero use this command now (class + cooldown)? */
export function canUse(h: Hero, act: Act): boolean {
  switch (act) {
    case 'attack': case 'defend': return true
    case 'skill': return h.kit.skill.mul > 0 && h.skillIn <= 0
    case 'heal': return !!h.kit.heal
    case 'shield': return !!h.kit.heal && h.shieldIn <= 0
  }
}

/** The built-in AI (auto battle, monsters' view of a bot team, the sim). */
export function autoCmd(b: Battle, h: Hero): Cmd {
  const H = h.kit.heal
  if (H) {
    const low = lowestHp(b)
    if (low && low.hp < low.maxHp * H.at) return { act: 'heal', target: low.uid }
    const casting = alive(b.mons).some((m) => m.charging)
    if (canUse(h, 'shield') || (casting && !alive(b.heroes).every((x) => x.shield > 0))) return { act: 'shield' }
  }
  const t = heroTarget(b, h)
  if (!t) return { act: 'defend' }
  if (canUse(h, 'skill') || (h.kit.skill.mul > 0 && !!h.kit.breakChance && t.charging)) return { act: 'skill', target: t.uid }
  return { act: 'attack', target: t.uid }
}

const monById = (b: Battle, uid?: number) => alive(b.mons).find((m) => m.uid === uid)
const heroById = (b: Battle, uid?: number) => alive(b.heroes).find((x) => x.uid === uid)

/** Play a hero's command. A target that died in the meantime falls back to the AI's pick. */
export function doCmd(b: Battle, h: Hero, c: Cmd, ev: Ev[]) {
  h.defending = false
  const K = h.kit.skill
  switch (c.act) {
    case 'defend':
      h.defending = true
      ev.push({ k: 'skill', src: h.uid, text: `${h.name} 🛡 ตั้งรับ` })
      return
    case 'heal': {
      const H = h.kit.heal!, low = heroById(b, c.target) ?? lowestHp(b)
      if (!low) return
      const n = Math.round((hitBase(h.st, true).hi * H.mul + low.maxHp * H.pctMaxHp) * (1 + h.st.healAmp))
      low.hp = Math.min(low.maxHp, low.hp + n)
      for (const m of alive(b.mons)) m.threat.set(h.uid, (m.threat.get(h.uid) ?? 0) + n * PARTY.healThreat)
      ev.push({ k: 'heal', src: h.uid, dst: low.uid, n, text: `${h.name} ✨ ฟื้นฟู → ${low.name} +${n}` })
      return
    }
    case 'shield': {
      h.shieldIn = h.kit.heal!.shieldEvery
      const n = Math.round(hitBase(h.st, true).hi * h.kit.heal!.shieldMul * (1 + h.st.shieldAmp))
      for (const x of alive(b.heroes)) x.shield = Math.max(x.shield, n)
      ev.push({ k: 'shield', src: h.uid, n, text: `${h.name} 🌟 พรแสง: โล่ทั้งทีม ${n}` })
      return
    }
    case 'skill': {
      const t = monById(b, c.target) ?? heroTarget(b, h)
      if (!t) return
      h.skillIn = K.every
      if (h.kit.tauntTurns) {
        for (const m of alive(b.mons)) { m.tauntBy = h.uid; m.tauntTurns = h.kit.tauntTurns; m.threat.set(h.uid, (m.threat.get(h.uid) ?? 0) + PARTY.tauntThreat) }
        ev.push({ k: 'taunt', src: h.uid, text: `${h.name} ${K.icon} ${K.name}! มอนทุกตัวหันมาหา` })
        heroHit(b, h, t, K.mul, h.kit.magic, ev, K.name)
        return
      }
      ev.push({ k: 'skill', src: h.uid, dst: t.uid, text: `${h.name} ${K.icon} ${K.name}` })
      for (const m of h.kit.aoe ? alive(b.mons) : [t]) if (heroHit(b, h, m, K.mul, h.kit.magic, ev, K.name) > 0) tryBreak(b, h, m, ev)
      return
    }
    case 'attack': {
      const t = monById(b, c.target) ?? heroTarget(b, h)
      if (!t) return
      heroHit(b, h, t, h.kit.basicMul, h.kit.magic, ev, 'โจมตี')
      if (h.kit.doubleHit && !t.dead && b.rng() < h.kit.doubleHit) heroHit(b, h, t, h.kit.basicMul, h.kit.magic, ev, 'ซ้ำ')
    }
  }
}

/** Start of a hero's turn: cooldowns tick. */
function heroTurnStart(h: Hero) {
  h.turns++
  h.skillIn--
  h.shieldIn--
}

// ---------- loop ----------
function settle(b: Battle) {
  if (!alive(b.mons).length) b.result = 'win'
  else if (!alive(b.heroes).length) b.result = 'lose'
  else if (roundOf(b) >= b.turnLimit) b.result = 'timeout'
}

/** Advance to the next action and play it. Returns what happened (empty once the fight is over). */
export function step(b: Battle): Ev[] {
  if (b.result || b.waitFor) return []
  const all: Fighter[] = [...alive(b.heroes), ...alive(b.mons)]
  // fill gauges until someone reaches 100 (fewest ticks), ties: heroes first, then by uid
  let need = Infinity
  for (const f of all) need = Math.min(need, Math.max(0, Math.ceil((100 - f.gauge) / f.speed)))
  b.tick += need
  for (const f of all) f.gauge += f.speed * need
  const actor = all.filter((f) => f.gauge >= 100).sort((a, c) => c.gauge - a.gauge || (a.side === c.side ? a.uid - c.uid : a.side === 'hero' ? -1 : 1))[0]
  actor.gauge -= 100
  const ev: Ev[] = []
  if (actor.side === 'hero') {
    heroTurnStart(actor)
    if (b.manual) { b.waitFor = actor.uid; return [{ k: 'ready', src: actor.uid, text: `ตาของ ${actor.name}` }] }
    doCmd(b, actor, autoCmd(b, actor), ev)
  } else monTurn(b, actor, ev)
  settle(b)
  return ev
}

/** Manual battles: play the command of the hero the battle waits for. */
export function command(b: Battle, c: Cmd): Ev[] {
  const h = heroById(b, b.waitFor)
  b.waitFor = 0
  if (!h || b.result) return []
  const ev: Ev[] = []
  doCmd(b, h, canUse(h, c.act) ? c : autoCmd(b, h), ev)
  settle(b)
  return ev
}

export function runToEnd(b: Battle, maxSteps = 5000): Battle {
  for (let i = 0; i < maxSteps && !b.result; i++) { step(b); if (b.waitFor) { const h = heroById(b, b.waitFor)!; command(b, autoCmd(b, h)) } }
  if (!b.result) b.result = 'timeout'
  return b
}
