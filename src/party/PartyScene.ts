// ===== Party mode screen (Q 2026-12-10): team -> fogged grid map with a torch -> round-based battles (TS Online style).
// All rules live in src/party/*.ts (pure); this scene only draws them and turns taps into commands.
// Reads / writes only the party save (src/party/save.ts), never the solo save.
import Phaser from 'phaser'
import { COLORS, DUNGEONS, FONT_NUM, H, W } from '../data/game-data'
import { RACE_IDS, RACES, type RaceId } from '../data/meta'
import { JOBS } from '../data/jobs'
import { fitHeroScale } from '../gfx/hero-visual'
import { backdrop, button, go, panel, toast, txt, UI, type Btn } from '../ui'
import { PARTY, PARTY_KITS, PARTY_MAP, PARTY_UI, type CellKind, type PartyJob, type Role } from './config'
import { alive, autoCmd, canUse, playRound, type Act, type Action, type Battle, type Cmd, type Ev, type Fighter, type Hero, type Mon } from './engine'
import { afterFight, dark, payExpedition, startExpedition, step, type Expedition, type RoomOutcome } from './expedition'
import { moves } from './map'
import { memberStats } from './roster'
import { loadParty, saveParty, type PartySave } from './save'

const JOB_IDS = Object.keys(PARTY_KITS) as PartyJob[]
const ROLE_TAG: Record<Role, string> = { tank: '🛡️ แท็งก์', healer: '➕ ฮีลเลอร์', dps: '⚔️ DPS' }
const CELL_ICON: Record<CellKind, string> = { start: '🚪', fight: '⚔️', elite: '💀', treasure: '🎁', rest: '🔥', shrine: '⛩️', trap: '🪤', empty: '·', boss: '👑' }
const cycle = <T>(xs: readonly T[], x: T, d: number): T => xs[(xs.indexOf(x) + d + xs.length) % xs.length]

type Screen = 'team' | 'map' | 'battle' | 'result'

interface Unit { f: Fighter; spr: Phaser.GameObjects.Image; bar: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; x: number; y: number; hit: Phaser.GameObjects.Zone }

export class PartyScene extends Phaser.Scene {
  private save!: PartySave
  private exp?: Expedition
  private room?: RoomOutcome
  private layer!: Phaser.GameObjects.Container
  private log: string[] = []
  // battle state
  private units = new Map<number, Unit>()
  private cmds = new Map<number, Cmd>()
  private picking = 0 // hero uid being commanded
  private pendingAct?: Act
  private autoAll = false
  private busy = false
  private roundText?: Phaser.GameObjects.Text
  private actText?: Phaser.GameObjects.Text
  private menu?: Phaser.GameObjects.Container
  private result?: { title: string; lines: string[] }

  constructor() { super('party') }

  create() {
    backdrop(this, false)
    this.save = loadParty()
    this.exp = undefined
    this.layer = this.add.container(0, 0)
    this.show('team')
  }

  private show(s: Screen) {
    this.layer.removeAll(true)
    this.units.clear()
    this.menu = undefined
    if (s === 'team') this.drawTeam()
    else if (s === 'map') this.drawMap()
    else if (s === 'battle') this.drawBattle()
    else this.drawResult()
  }

  private add2<T extends Phaser.GameObjects.GameObject>(o: T): T { this.layer.add(o); return o }
  private header(title: string, back?: () => void) {
    this.add2(txt(this, W / 2, 18, title, 24, UI.gold, true).setOrigin(0.5, 0))
    if (back) this.add2(button(this, 64, 32, 104, 40, '‹ กลับ', back, { fill: 0x474c72, color: UI.text, size: 16 }))
  }

  // ---------------- team ----------------
  private drawTeam() {
    this.header('👥 โหมดปาร์ตี้ (ทดลอง)', () => go(this, 'title'))
    this.add2(txt(this, W / 2, 56, 'จัดทีม 3 คน: เลือกเผ่า + สาย · สเตตัสลงให้ตาม "สไตล์เผ่า" · เซฟแยกจากตัวหลัก', 15, UI.sub).setOrigin(0.5, 0))
    const cw = 290, top = 86
    this.save.members.forEach((m, i) => {
      const x = 30 + i * (cw + 15)
      this.add2(panel(this, x, top, cw, 330, UI.panelHi))
      const st = memberStats(m), kit = PARTY_KITS[m.job]
      const spr = this.add2(this.add.image(x + 70, top + 110, JOBS[m.job].tex))
      spr.setScale(fitHeroScale(spr.width, spr.height, 2.4, 110))
      this.add2(txt(this, x + 140, top + 18, m.name, 20, UI.text, true))
      this.add2(txt(this, x + 140, top + 46, `Lv ${m.baseLevel}`, 16, UI.gold))
      this.add2(txt(this, x + 140, top + 70, ROLE_TAG[kit.role], 16, kit.role === 'dps' ? UI.red : kit.role === 'tank' ? UI.gem : UI.green))
      this.add2(txt(this, x + 140, top + 94, `${kit.skill.icon} ${kit.skill.name}`, 14, UI.sub))
      const row = (y: number, label: string, onDec: () => void, onInc: () => void) => {
        this.add2(button(this, x + 30, y, 40, 36, '◀', onDec, { fill: 0x474c72, color: UI.text, size: 16 }))
        this.add2(txt(this, x + cw / 2, y, label, 17, UI.text, true).setOrigin(0.5))
        this.add2(button(this, x + cw - 30, y, 40, 36, '▶', onInc, { fill: 0x474c72, color: UI.text, size: 16 }))
      }
      const setRace = (d: number) => { m.race = cycle(RACE_IDS, m.race, d) as RaceId; saveParty(this.save); this.show('team') }
      const setJob = (d: number) => { m.job = cycle(JOB_IDS, m.job, d); saveParty(this.save); this.show('team') }
      row(top + 190, `${RACES[m.race].icon} ${RACES[m.race].name}`, () => setRace(-1), () => setRace(1))
      row(top + 234, `${JOBS[m.job].icon} ${JOBS[m.job].name}`, () => setJob(-1), () => setJob(1))
      this.add2(txt(this, x + 18, top + 262, [
        `HP ${Math.round(st.maxHp)}  ATK ${Math.round(st.atk)}  MATK ${Math.round(st.matk)}`,
        `DEF ${Math.round(st.def)}  Hit ${Math.round(st.hit)}  Flee ${Math.round(st.flee)}`,
      ].join('\n'), 14, UI.sub))
    })
    const roles = this.save.members.map((m) => PARTY_KITS[m.job].role)
    const warn = [!roles.includes('tank') && 'ไม่มีแท็งก์: มอนจะไล่ตีคนตัวบาง', !roles.includes('healer') && 'ไม่มีฮีลเลอร์: ฟื้น HP ได้แค่กองไฟ'].filter(Boolean).join(' · ')
    if (warn) this.add2(txt(this, W / 2, top + 340, `⚠️ ${warn}`, 15, UI.red).setOrigin(0.5, 0))
    PARTY.dungeons.forEach((id, i) => {
      const dg = DUNGEONS.find((d) => d.id === id)!
      const prev = PARTY.dungeons[i - 1], open = !prev || (this.save.clears[prev] ?? 0) > 0
      const clears = this.save.clears[id] ?? 0
      const b = this.add2(button(this, W / 2 + (i - (PARTY.dungeons.length - 1) / 2) * 300, H - 60, 280, 56,
        open ? `${dg.name}${clears ? ` ✓${clears}` : ''}\nLv ${dg.level?.[0]}-${dg.level?.[1]}` : `🔒 ${dg.name}`, () => this.startRun(id), { size: 16 }))
      if (!open) b.setEnabled(false)
    })
  }

  private startRun(id: string) {
    this.exp = startExpedition(this.save.members, id, Math.random)
    this.log = [`เข้าสู่ ${this.exp.dg.name} · 🔦 ${this.exp.torch}`]
    this.show('map')
  }

  // ---------------- map ----------------
  private drawMap() {
    const e = this.exp!
    this.header(`🗺️ ${e.dg.name}`)
    const cs = 88, ox = 36, oy = 76, m = e.map
    const can = new Set(moves(m))
    this.add2(panel(this, ox - 12, oy - 12, m.cols * cs + 24, m.rows * cs + 24, UI.panelInner))
    m.cells.forEach((c, i) => {
      if (!c) return
      const x = ox + c.x * cs, y = oy + c.y * cs, here = i === m.at
      const g = this.add2(this.add.graphics())
      const fill = !c.revealed ? 0x0b0d16 : c.visited ? 0x2a3050 : 0x1c2038
      g.fillStyle(fill, 1).fillRoundedRect(x + 4, y + 4, cs - 8, cs - 8, 10)
      if (here) g.lineStyle(3, COLORS.gold, 1).strokeRoundedRect(x + 4, y + 4, cs - 8, cs - 8, 10)
      else if (can.has(i)) g.lineStyle(2, 0x6fd08c, 0.9).strokeRoundedRect(x + 4, y + 4, cs - 8, cs - 8, 10)
      // corridors to visible neighbours
      for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
        const n = m.cells[(c.y + dy) * m.cols + c.x + dx]
        if (n && c.x + dx < m.cols && (c.revealed || n.revealed)) g.fillStyle(0x3d476e, 1).fillRect(x + cs / 2 - 6 + dx * (cs / 2 - 2), y + cs / 2 - 6 + dy * (cs / 2 - 2), dx ? 12 : 12, 12)
      }
      const icon = !c.revealed ? '' : c.kind === 'boss' || c.visited ? CELL_ICON[c.kind] : '❓'
      this.add2(txt(this, x + cs / 2, y + cs / 2, here ? '🧑‍🤝‍🧑' : icon, here ? 30 : 28, UI.text).setOrigin(0.5).setAlpha(c.done && !here && c.kind !== 'start' ? 0.4 : 1))
      if (can.has(i)) this.add2(this.add.zone(x + cs / 2, y + cs / 2, cs, cs).setInteractive({ useHandCursor: true }).on('pointerup', () => this.walk(i)))
    })
    // side panel: torch, team, log
    const px = ox + m.cols * cs + 36, pw = W - px - 24
    this.add2(panel(this, px, oy - 12, pw, 380, UI.panelHi))
    this.add2(txt(this, px + 16, oy, `🔦 ไฟฉาย ${e.torch}/${PARTY_MAP.torchMax}${dark(e) ? '  🌑 มืด! มอนแรงขึ้น' : ''}`, 18, dark(e) ? UI.red : UI.gold, true))
    this.add2(txt(this, px + 16, oy + 28, `EXP สะสม ${e.xp}`, 15, UI.sub))
    e.heroes.forEach((h, k) => {
      const y = oy + 64 + k * 46
      this.add2(txt(this, px + 16, y, `${h.icon} ${h.name}`, 15, h.dead ? UI.red : UI.text))
      this.add2(this.hpBar(px + 16, y + 22, pw - 32, h))
    })
    this.add2(txt(this, px + 16, oy + 210, this.log.slice(-5).join('\n'), 14, UI.text).setWordWrapWidth(pw - 32))
    this.add2(txt(this, ox, oy + m.rows * cs + 18, 'แตะห้องขอบเขียวเพื่อเดิน · ❓ = ยังไม่รู้ว่ามีอะไร · 👑 บอส', 14, UI.sub))
    this.add2(button(this, px + pw / 2, H - 50, pw - 20, 48, '🏃 ถอนตัว (เก็บ EXP)', () => this.endRun('retreat'), { fill: 0x5a5f8a, color: UI.text, size: 17 }))
  }

  private hpBar(x: number, y: number, w: number, f: Fighter) {
    const g = this.add.graphics()
    g.fillStyle(0x0e101c, 1).fillRoundedRect(x, y, w, 10, 4)
    g.fillStyle(f.side === 'hero' ? 0x6fd08c : 0xff6a6a, 1).fillRoundedRect(x, y, Math.max(0, w * f.hp / f.maxHp), 10, 4)
    if (f.shield > 0) g.fillStyle(0x7fd7ff, 0.9).fillRect(x, y - 3, Math.min(w, w * f.shield / f.maxHp), 3)
    return g
  }

  private walk(i: number) {
    const e = this.exp!
    const out = step(e, i)
    if (!out) return
    this.log.push(out.text)
    if (out.battle) { this.room = out; this.cmds.clear(); this.autoAll = false; this.show('battle'); return }
    this.show('map')
  }

  // ---------------- battle ----------------
  private get b(): Battle { return this.room!.battle! }

  private drawBattle() {
    const b = this.b
    this.header(this.room!.text)
    this.roundText = this.add2(txt(this, W - 20, 20, '', 16, UI.sub).setOrigin(1, 0))
    this.actText = this.add2(txt(this, W / 2, 470, '', 17, UI.text).setOrigin(0.5, 0).setAlign('center').setWordWrapWidth(W - 80))
    this.add2(this.add.rectangle(W / 2, 430, W, 4, 0x3d476e))
    b.heroes.forEach((h, k) => this.addUnit(h, 150 + (k % 2) * 70, 150 + k * 92))
    this.layoutMons()
    this.refresh()
    this.nextPick()
  }

  private layoutMons() {
    alive(this.b.mons).forEach((m, k) => { if (!this.units.has(m.uid)) this.addUnit(m, 640 + Math.floor(k / 3) * 150 + (k % 2) * 30, 150 + (k % 3) * 92) })
  }

  private addUnit(f: Fighter, x: number, y: number) {
    const tex = f.side === 'hero' ? JOBS[(f as Hero).member.job].tex : (f as Mon).def.tex
    const spr = this.add2(this.add.image(x, y, tex))
    if (f.side === 'hero') spr.setScale(fitHeroScale(spr.width, spr.height, 1.6, 74))
    else { spr.setScale(Math.min(2.4, ((f as Mon).boss ? 120 : 64) / Math.max(spr.width, spr.height))); spr.setFlipX(true) }
    const label = this.add2(txt(this, x, y + 40, '', 13, UI.text).setOrigin(0.5, 0))
    const bar = this.add2(this.add.graphics())
    const hit = this.add2(this.add.zone(x, y, 90, 86).setInteractive({ useHandCursor: true }).on('pointerup', () => this.tapUnit(f)))
    this.units.set(f.uid, { f, spr, bar, label, x, y, hit })
  }

  private refresh() {
    const b = this.b
    this.roundText?.setText(`รอบ ${b.round + 1}/${b.turnLimit}${dark(this.exp!) ? ' · 🌑 มืด' : ''}`)
    this.layoutMons()
    for (const u of this.units.values()) {
      const f = u.f
      u.spr.setAlpha(f.dead ? 0.25 : 1)
      u.bar.clear()
      if (!f.dead) {
        u.bar.fillStyle(0x0e101c, 1).fillRoundedRect(u.x - 40, u.y + 32, 80, 8, 3)
        u.bar.fillStyle(f.side === 'hero' ? 0x6fd08c : 0xff6a6a, 1).fillRoundedRect(u.x - 40, u.y + 32, 80 * f.hp / f.maxHp, 8, 3)
        if (f.shield > 0) u.bar.fillStyle(0x7fd7ff, 1).fillRect(u.x - 40, u.y + 28, Math.min(80, 80 * f.shield / f.maxHp), 3)
      }
      const tags = f.side === 'mon' ? `${(f as Mon).charging ? '⏳ร่าย! ' : ''}${(f as Mon).tauntTurns > 0 ? '😡 ' : ''}` : `${(f as Hero).defending ? '🛡 ' : ''}${this.cmds.has(f.uid) ? '✔ ' : ''}`
      u.label.setText(f.dead && f.side === 'mon' ? '' : `${tags}${f.name}${f.dead ? ' ✖' : ''}\n${Math.max(0, Math.round(f.hp))}/${f.maxHp}`).setAlign('center')
      if (f.side === 'hero' && f.uid === this.picking) u.label.setColor(UI.gold)
      else u.label.setColor(UI.text)
    }
  }

  /** Next hero who still needs a command this round, or play the round. */
  private nextPick() {
    if (this.b.result) return this.finishBattle()
    const h = alive(this.b.heroes).find((x) => !this.cmds.has(x.uid))
    if (!h || this.autoAll) return void this.play()
    this.picking = h.uid
    this.actText?.setText('')
    this.pendingAct = undefined
    this.drawMenu(h)
    this.refresh()
  }

  private drawMenu(h: Hero) {
    this.menu?.destroy(true)
    const c = this.add.container(0, 0)
    this.layer.add(c)
    this.menu = c
    c.add(panel(this, 20, 446, W - 40, 116, UI.panelHi))
    c.add(txt(this, 40, 456, `สั่ง ${h.icon} ${h.name}${this.pendingAct ? ' → แตะเป้าหมาย' : ''}`, 17, UI.gold, true))
    const K = h.kit.skill
    const acts: { act: Act; label: string }[] = [{ act: 'attack', label: '⚔️ โจมตี' }]
    if (K.mul > 0) acts.push({ act: 'skill', label: `${K.icon} ${K.name}${h.skillIn > 1 ? ` (${h.skillIn - 1})` : ''}` })
    if (h.kit.heal) acts.push({ act: 'heal', label: '✨ ฮีล' }, { act: 'shield', label: `🌟 โล่ทีม${h.shieldIn > 1 ? ` (${h.shieldIn - 1})` : ''}` })
    acts.push({ act: 'defend', label: '🛡 ตั้งรับ' })
    acts.forEach((a, k) => {
      // cooldowns tick at the start of the hero's turn, so "ready next turn" = skillIn <= 1
      const ready = a.act === 'skill' ? h.skillIn <= 1 : a.act === 'shield' ? h.shieldIn <= 1 : canUse(h, a.act)
      const btn: Btn = button(this, 110 + k * 150, 518, 140, 48, a.label, () => this.pick(h, a.act), { size: 15, fill: this.pendingAct === a.act ? COLORS.gold : 0x3a6b4a, color: this.pendingAct === a.act ? UI.ink : UI.text })
      if (!ready) btn.setEnabled(false)
      c.add(btn)
    })
    c.add(button(this, W - 230, 474, 160, 40, '🤖 Auto รอบนี้', () => { for (const x of alive(this.b.heroes)) if (!this.cmds.has(x.uid)) this.cmds.set(x.uid, autoCmd(this.b, x)); this.nextPick() }, { size: 15, fill: 0x2f6a8a, color: UI.text }))
    c.add(button(this, W - 80, 474, 110, 40, '⏩ Auto', () => { this.autoAll = true; this.nextPick() }, { size: 15, fill: 0x474c72, color: UI.text }))
    if (this.cmds.size) c.add(button(this, W - 155, 528, 140, 40, '↩ สั่งใหม่', () => { this.cmds.clear(); this.nextPick() }, { size: 15, fill: 0x5a5f8a, color: UI.text }))
  }

  private pick(h: Hero, act: Act) {
    const needsMon = act === 'attack' || (act === 'skill' && !h.kit.aoe)
    const needsHero = act === 'heal'
    if (!needsMon && !needsHero) { this.cmds.set(h.uid, { act }); return this.nextPick() }
    const mons = alive(this.b.mons), heroes = alive(this.b.heroes)
    if (needsMon && mons.length === 1) { this.cmds.set(h.uid, { act, target: mons[0].uid }); return this.nextPick() }
    if (needsHero && heroes.length === 1) { this.cmds.set(h.uid, { act, target: heroes[0].uid }); return this.nextPick() }
    this.pendingAct = act
    this.drawMenu(h)
  }

  private tapUnit(f: Fighter) {
    if (this.busy || !this.pendingAct || f.dead) return
    const h = alive(this.b.heroes).find((x) => x.uid === this.picking)
    if (!h) return
    const wantHero = this.pendingAct === 'heal'
    if ((f.side === 'hero') !== wantHero) return
    this.cmds.set(h.uid, { act: this.pendingAct, target: f.uid })
    this.nextPick()
  }

  private play() {
    if (this.busy) return
    this.busy = true
    this.menu?.destroy(true)
    this.menu = undefined
    this.picking = 0
    const acts = playRound(this.b, this.cmds)
    this.cmds.clear()
    this.animate(acts, 0)
  }

  private animate(acts: Action[], i: number) {
    if (i >= acts.length) {
      this.refresh()
      this.busy = false
      if (this.b.result) { this.time.delayedCall(PARTY_UI.endPauseMs, () => this.finishBattle()); return }
      this.nextPick()
      return
    }
    const a = acts[i], u = this.units.get(a.who)
    this.layoutMons()
    if (u) this.tweens.add({ targets: u.spr, x: u.x + (u.f.side === 'hero' ? 26 : -26), duration: 110, yoyo: true })
    this.actText?.setText(a.ev.slice(0, 3).map((e) => e.text).join('\n'))
    for (const e of a.ev) this.showEv(e)
    this.refresh()
    this.time.delayedCall(this.autoAll ? PARTY_UI.autoActMs : PARTY_UI.actMs, () => this.animate(acts, i + 1))
  }

  private showEv(e: Ev) {
    const d = e.dst !== undefined ? this.units.get(e.dst) : undefined
    const color = e.k === 'heal' ? '#6fd08c' : e.k === 'shield' ? '#7fd7ff' : e.k === 'miss' ? '#a9a6c7' : e.crit ? '#ffcf4a' : '#ff7a7a'
    if (d && (e.k === 'hit' || e.k === 'heal' || e.k === 'miss')) {
      const t = this.add.text(d.x, d.y - 40, e.k === 'miss' ? 'MISS' : `${e.k === 'heal' ? '+' : ''}${e.n}${e.crit ? '!' : ''}`, { fontFamily: FONT_NUM, fontSize: e.crit ? '28px' : '22px', color, stroke: '#14172b', strokeThickness: 5 }).setOrigin(0.5).setDepth(1000)
      this.tweens.add({ targets: t, y: d.y - 80, alpha: 0, duration: 700, onComplete: () => t.destroy() })
      if (e.k === 'hit') this.tweens.add({ targets: d.spr, alpha: 0.4, duration: 60, yoyo: true })
    }
    if (e.k === 'slam') this.cameras.main.shake(220, 0.008)
    if (['charge', 'slam', 'break', 'summon', 'phase'].includes(e.k)) toast(this, e.text, e.k === 'break' ? UI.green : UI.gold)
  }

  private finishBattle() {
    const e = this.exp!
    afterFight(e, this.room!)
    const b = this.room!.battle!
    this.log.push(b.result === 'win' ? `ชนะ! EXP +${b.xp}` : b.result === 'timeout' ? '⌛ หมดเวลา' : '💀 ทีมล้ม')
    if (e.over) return this.endRun(e.over)
    this.show('map')
  }

  private endRun(how: 'clear' | 'wipe' | 'timeout' | 'retreat') {
    const e = this.exp!
    if (how === 'retreat') e.xp = Math.round(e.xp * PARTY_UI.retreatXp)
    const ups = payExpedition(e, this.save.members)
    if (how === 'clear') this.save.clears[e.dg.id] = (this.save.clears[e.dg.id] ?? 0) + 1
    saveParty(this.save)
    this.result = {
      title: how === 'clear' ? `🏆 ผ่าน ${e.dg.name}!` : how === 'retreat' ? '🏃 ถอนตัวกลับเมือง' : how === 'timeout' ? '⌛ หมดเวลา…' : '💀 ทีมล้มหมด…',
      lines: [`EXP ทุกคน +${e.xp}`, ...this.save.members.map((m, k) => `${RACES[m.race].icon}${JOBS[m.job].icon} ${m.name}  Lv ${m.baseLevel}${ups[k] ? `  (+${ups[k]} เลเวล!)` : ''}`)],
    }
    this.exp = undefined
    this.show('result')
  }

  private drawResult() {
    const r = this.result!
    this.add2(panel(this, W / 2 - 280, 110, 560, 320, UI.panelHi, COLORS.gold))
    this.add2(txt(this, W / 2, 136, r.title, 28, UI.gold, true).setOrigin(0.5, 0))
    this.add2(txt(this, W / 2, 196, r.lines.join('\n'), 18, UI.text).setOrigin(0.5, 0).setAlign('center'))
    this.add2(button(this, W / 2, 470, 260, 56, 'กลับไปจัดทีม', () => this.show('team'), { size: 19 }))
  }
}
