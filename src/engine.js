/* 纸上风云 · 战斗引擎。预览、拖动、连打、电脑出牌都使用同一份伤害计算。 */
import { Records, Demo, Realms, BossConfigs, heroCardsFor } from './data.js'

// Combat points are integers. Ratios are rounded once after applying modifiers.
export const round1 = Math.round
export const fmtNum = n => {
  const v = round1(n)
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}

const shuffle = list => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export function roleOf(p) {
  if (p.bossInfo) return p.bossInfo
  return Records.characters[p.id - 1]
}

export function powerOf(p) {
  return roleOf(p).power
}

export function cardDef(piece) {
  const base = Demo.cards[piece.name]
  if (!base) return null
  if (!piece.upgrade) return base
  const copy = { ...base, tags: [...(base.tags || [])] }
  if (piece.upgrade === 'sharp' && copy.value != null) copy.value += copy.kind === 'draw' ? 2 : 20
  if (piece.upgrade === 'light') copy.cost = Math.max(0, (copy.cost || 0) - 1)
  if (piece.upgrade === 'shock' && !copy.tags.includes('电')) copy.tags.push('电')
  if (piece.upgrade === 'flame' && !copy.tags.includes('火')) copy.tags.push('火')
  if (piece.upgrade === 'blast' && !copy.tags.includes('爆')) copy.tags.push('爆')
  if (piece.upgrade === 'pierce') copy.pierce = true
  return copy
}

export const isAttack = c => c.type === '攻击'
export const isHeal = c => ['full', 'medics', 'food'].includes(c.kind)
export const comboRules = {
  blast: { title: '烈焰引爆', bonus: 30, hint: '火和爆打同一人，顺序不限。第二击 +30，标记消失。' },
  beast: { title: '兽潮连击', bonus: 20, hint: '同回合每多打一张生物牌，额外伤害再加 20。换目标也算。' },
  shock: { title: '水电感应', bonus: 30, hint: '先让敌人湿润，再用电攻击。伤害 +30、穿盾，敌人下回合少 1 墨。' },
  mech: { title: '机械超频', bonus: 1, hint: '同时装备两件带「械」的道具，从下回合起每回合多 1 墨。少于两件就失效。' }
}
export const isMech = c => (c.tags || []).includes('械') && !!c.slot

function makePlayer(id, side, opts = {}) {
  const bossInfo = opts.bossId ? BossConfigs[opts.bossId] : null
  const r = bossInfo || Records.characters[id - 1]
  const hp = opts.hp ?? r.hp ?? 120
  return {
    id, side, team: opts.team ?? (side % 2),
    bossInfo,
    max: opts.maxHp ?? hp, hp,
    hand: [], gear: {}, dead: false, turn: 0,
    ap: Demo.baseAP, maxAp: Demo.baseAP,
    burnedThisTurn: false,
    firstZeroUsed: false,
    firstEffectUsed: false,
    firstCardUsed: false,
    cardsPlayed: 0, nextAtkBonus: 0, nextFireBonus: 0,
    beastsPlayed: 0, beastNames: [],
    attacks: 0, cage: 0, sleep: false, hidden: false,
    smoke: null, smokePending: null,
    guard: 0, attacked: false,
    effects: {},        // 持续扣血 { 流血: 3, 细菌: 2 }
    marks: {},          // 元素标记 { wet: 2, burn: 2, vuln: 2, shockPenalty: 1 }
    traps: [],          // 暗置盖牌 [{ uid, name, upgrade }]
    charging: null,     // 蓄力中的大招 { card, from, target, damage, turns }
    seal: null, boost: null, skillUsed: false, started: false,
    enraged: false,     // Boss 二阶段狂暴标记
    intent: null        // 电脑下一回合意图预告
  }
}

export class DuelV2 {
  static restore(data) {
    if (data.version === 20) {
      // Migrate a saved battle once, including counter windows and delayed hits.
      data = JSON.parse(JSON.stringify(data))
      const scale = (item, ...fields) => {
        for (const key of fields) if (typeof item?.[key] === 'number') item[key] = Math.round(item[key] * 10)
      }
      const eventPoints = ev => {
        if (!ev) return
        scale(ev, 'damage', 'number', 'reduced')
        for (const pair of ev.combos || []) scale(pair, 'bonus')
        for (const key of ['before', 'after']) if (ev[key]) ev[key] = ev[key].map(v => Math.round(v * 10))
      }
      for (const p of data.players) {
        scale(p,'hp','max','guard','cage')
        if (p.id === 13 && (data.mode !== 'expedition' || p.side === 0)) {
          p.max = data.mode === 'expedition' ? 240 : 200
          p.hp = Math.min(p.hp, p.max)
        }
        if (p.bossInfo) p.bossInfo = BossConfigs[p.id]
        for (const gear of Object.values(p.gear)) scale(gear, 'hp')
        eventPoints(p.charging)
        eventPoints(p.charging?.plan)
        p.intent = null
      }
      for (const ev of [data.pending, data.pendingChargeEvent, ...(data.pulses || [])]) eventPoints(ev)
      data.history.push({ side: data.active, round: data.round, text: '从这里起，战斗数值按十倍显示。' })
      data.version = 25
    }
    if (data.version !== 25) throw Error('存档版本不兼容')
    return Object.assign(Object.create(this.prototype), data)
  }

  constructor({ count = 4, ids, scene = 'peak', mode = 'duel', playerDeck = null, relics = [], enemies = null, playerHp = null, playerMaxHp = null } = {}) {
    const roster = Records.characters.filter(r => r.power).map(r => r.id)
    this.version = 25
    this.mode = mode // 'duel' | 'expedition'
    this.relics = relics.slice()
    this.uid = 1

    if (mode === 'expedition') {
      const heroId = ids[0]
      const hero = makePlayer(heroId, 0, { team: 0, hp: playerHp, maxHp: playerMaxHp })
      const foes = enemies.map((e, idx) => makePlayer(e.id, idx + 1, { team: 1, hp: e.hp, maxHp: e.hp, bossId: e.bossId }))
      this.players = [hero, ...foes]
    } else {
      ids = ids || shuffle(roster.slice()).slice(0, count)
      this.players = ids.map((id, i) => makePlayer(id, i))
    }

    this.initial = Realms.find(r => r.key === scene)?.key || Realms[0].key
    this.field = { key: this.initial, team: null }
    this.active = 0
    this.round = 1
    this.phase = 'play'
    this.winner = null
    this.engaged = false
    this.history = []
    this.played = []
    this.offer = []
    this.pile = []
    this.discard = []
    this.playerPile = []
    this.playerDiscard = []

    // 公共牌堆（敌人或自由对战共用，不包含英雄专属远征卡）
    for (const c of Object.values(Demo.cards)) {
      if (c.hero) continue
      for (let n = 0; n < c.copies; n++) this.pile.push({ uid: this.uid++, name: c.name })
    }
    shuffle(this.pile)

    // 远征模式：玩家拥有独立构筑牌库！
    if (mode === 'expedition' && playerDeck) {
      this.playerPile = playerDeck.map(entry => ({
        uid: this.uid++,
        name: typeof entry === 'string' ? entry : entry.name,
        upgrade: typeof entry === 'string' ? null : (entry.upgrade || null)
      }))
      shuffle(this.playerPile)
    }

    // 发起手牌
    for (const p of this.players) {
      if (mode === 'expedition' && p.side === 0) {
        // 远征起手保底抽到 1 张本英雄专属构筑卡（固有），让玩家开局第一回合就能体验职业特色
        const heroIdx = this.playerPile.findIndex(x => Demo.cards[x.name]?.hero === p.id)
        const innate = heroIdx >= 0 ? this.playerPile.splice(heroIdx, 1) : []
        p.hand = [...innate, ...this.drawFor(p, Demo.start - innate.length)]
      } else {
        p.hand = this.drawFor(p, Demo.start)
        // 自由对战 / 联机：每位英雄起手替换 1 张为本英雄专属核心卡（不混入公共牌堆）
        const heroCore = mode !== 'expedition' ? heroCardsFor(p.id)[0] : null
        if (heroCore && p.hand.length) {
          this.pile.unshift(p.hand.pop())
          p.hand.unshift({ uid: this.uid++, name: heroCore.name })
        }
      }
    }

    // 遗物开局效果
    if (this.hasRelic('vest')) this.players[0].guard += 40
    if (this.hasRelic('ninjasmk')) this.players[0].traps.push({ uid: this.uid++, name: '烟雾弹' })

    this.record(mode === 'expedition' ? '远征遭遇战开始！' : `随机抽取角色，每人 ${Demo.start} 张起手牌`)
    this.begin()
    this.refreshIntents()
  }

  hasRelic(id, p = this.players[0]) {
    return p.side === 0 && this.relics.includes(id)
  }

  get current() { return this.players[this.active] }
  get barrierUses() { return this.field.key === 'sea' ? 4 : 3 }
  get alive() { return this.players.filter(p => !p.dead) }
  get enemies() { return this.alive.filter(p => p.team !== this.current.team) }
  get allies() { return this.alive.filter(p => p.team === this.current.team) }
  get excess() { return Math.max(0, this.current.hand.length - Demo.limit) }
  get actor() {
    if (this.phase === 'counter') return this.pending.target
    if (this.phase === 'retain') return this.holder
    if (this.phase === 'rescue') return this.rescuers[0]
    return this.active
  }

  record(text, side = this.active) {
    this.history.push({ round: this.round, side, text })
  }

  realmInfo() {
    return Realms.find(r => r.key === this.field.key) || Realms[0]
  }

  home(p = this.current) {
    return Realms.find(r => r.key === roleOf(p).home) || Realms[0]
  }

  fieldBonus(p = this.current) {
    if (this.field.team === null) return 0
    return p.team === this.field.team ? 10 : 0
  }

  mechCount(p) {
    return Object.values(p.gear).filter(g => isMech(Demo.cards[g.name])).length
  }

  maxAttacks(p = this.current) {
    return 99
  }

  bonus(p = this.current) {
    const base = this.fieldBonus(p) + (roleOf(p).bonus || 0)
    const weap = ['weapon', 'second'].reduce((sum, s) => sum + (p.gear[s] ? Demo.cards[p.gear[s].name].value : 0), 0)
    return round1(base + weap)
  }

  cardCost(piece, as, p = this.current) {
    // 模仿术、科技卡按手中原牌付费，变出的牌只提供效果。
    const c = cardDef(piece)
    if (!c) return 0
    let cost = c.cost ?? 1
    // CPU：每回合首张攻击牌 -1 费
    if (p.gear.double && isAttack(c) && p.attacks === 0) cost = Math.max(0, cost - 1)
    // 幻梦剧场：模仿/科技 0 费
    if (this.field.key === 'stage' && this.isProxy(c)) cost = 0
    // 星河时轮：每回合首张效果/特殊牌 -1 费
    if (this.field.key === 'orbit' && !p.firstEffectUsed && ['效果', '特殊'].includes(c.type)) cost = Math.max(0, cost - 1)
    // 时间老人：每 3 回合首张牌 0 费
    if (powerOf(p) === 'choose' && p.turn % 3 === 0 && !p.firstCardUsed) cost = 0
    // 遗物：手稿优惠券（每回合首张牌 -1 费）
    if (this.hasRelic('coupon', p) && !p.firstCardUsed) cost = Math.max(0, cost - 1)
    return cost
  }

  // 额外伤害在倍率之后加算，画面上的 +30 就是多 30 点。
  attackPlan(piece, as, p = this.current, q = null, slot = '') {
    const c = as && as !== piece.name ? Demo.cards[as] : cardDef(piece)
    if (!c || !isAttack(c)) return { damage: 0, combos: [] }
    if (c.kind === 'box') return { damage: c.value, combos: [] }
    const tags = c.tags || []
    let dmg = c.value + this.bonus(p)
    if (p.gear.double && !p.attacks) dmg += 20
    const hot = tags.includes('火') || tags.includes('爆')
    if (this.field.key === 'peak' && tags.includes('冷')) dmg += 20
    if (this.field.key === 'abyss' && hot) dmg += 20
    if (this.field.key === 'sea' && (tags.includes('水') || tags.includes('电'))) dmg += 10
    if (this.hasRelic('sword', p) && tags.includes('冷')) dmg += 20
    if (this.hasRelic('powder', p) && hot) dmg += 20
    if (powerOf(p) === 'hide' && p.hidden) dmg += 20
    if (powerOf(p) === 'bleed' && q?.effects.流血) dmg += 20
    // 英雄专属构筑卡增伤与临时强化
    if (p.nextAtkBonus) dmg += p.nextAtkBonus
    if (hot && p.nextFireBonus) dmg += p.nextFireBonus
    let perkPierce = false
    if (c.perk === 'bodySlam') dmg += (p.gear.shield?.hp || 0) + (p.guard || 0)
    else if (c.perk === 'perMech') dmg += this.mechCount(p) * 20
    else if (c.perk === 'missingHp') dmg += Math.floor(Math.max(0, p.max - p.hp) / 30) * 10
    else if (c.perk === 'ambush' && (p.hidden || (p.traps?.length || 0) > 0)) { dmg += 30; perkPierce = true }
    else if (c.perk === 'perAtkHand') dmg += p.hand.filter(x => x !== piece && isAttack(cardDef(x))).length * 10
    else if (c.perk === 'homeBonus' && this.field.team === p.team) dmg += 30
    else if (c.perk === 'perCard') dmg += (p.cardsPlayed || 0) * 10
    else if (c.perk === 'boostBonus' && p.boost) { dmg += 30; perkPierce = true }
    else if ((c.perk === 'bleedPop' || c.perk === 'bleedHeal') && q?.effects?.流血) dmg += 20
    else if (c.perk === 'perDebuff' && q) {
      const debuffs = (q.seal ? 1 : 0) + (q.cage > 0 ? 1 : 0) +
        Object.keys(q.effects || {}).length +
        ['wet', 'burn', 'fuse', 'vuln'].filter(k => q.marks?.[k]).length
      dmg += debuffs * 20
    } else if (c.perk === 'thiefDraw' && (p.hand.length >= 5 || p.skillUsed)) dmg += 20
    if (powerOf(p) === 'free' && this.field.team !== null) dmg *= p.team === this.field.team ? 1.25 : 1.12
    if (powerOf(p) === 'force' && hot) dmg *= 1.2
    if (q?.marks.vuln) dmg *= tags.includes('冷') ? 1.4 : 1.25
    if (p.boost === '攻击') dmg *= 1.6
    if (q && this.alienResist(q, c)) dmg *= 0.45

    const combos = []
    const add = (key, cards, count = 1, mark = '') => {
      const rule = comboRules[key], bonus = rule.bonus * count
      const chain = { key, title: rule.title, cards, bonus, count: count + 1 }
      const origin = mark && q?.marks[mark] && this.players[q.markOwners?.[mark]]
      if (origin && origin.side !== p.side && origin.team === p.team) chain.assist = origin.side
      combos.push(chain)
      dmg += bonus
    }
    const heroHit = !slot || slot === 'shield'
    if (heroHit && c.family === '生物' && p.beastsPlayed) {
      add('beast', [...(p.beastNames || []), c.name], p.beastsPlayed)
    }
    const trigger = tags.includes('火') ? 'fuse' : tags.includes('爆') ? 'burn' : null
    if (heroHit && trigger && q?.marks[trigger]) add('blast', [q.markCards?.[trigger], c.name].filter(Boolean), 1, trigger)
    const shock = heroHit && tags.includes('电') && (q?.marks.wet || powerOf(p) === 'alien' || this.hasRelic('mjolnir', p))
    if (shock) add('shock', [q?.marks.wet && q.markCards?.wet, c.name].filter(Boolean), 1, 'wet')
    const piercing = !!(shock || (!slot && (p.gear.mortar || c.kind === 'pierce' || c.pierce || perkPierce)))
    if (piercing && this.field.key === 'gate') dmg -= 10
    return { damage: round1(Math.max(5, dmg)), combos, piercing, tags, upgrade: piece.upgrade }
  }

  // Shared by the aim tooltip and resolution. Hidden cards and counters act
  // before this step, so the preview intentionally uses only visible defenses.
  defensePlan(q, { damage, piercing, tags = [] }) {
    const shield = q.gear.shield
    const factor = this.field.key === 'peak' && tags.includes('冷') ? 2 : 1
    const armorSpent = shield && !piercing ? Math.min(shield.hp, damage * factor) : 0
    const remaining = round1(damage - armorSpent / factor)
    const guardSpent = piercing ? 0 : Math.min(q.guard, remaining)
    const loss = remaining - guardSpent
    return { armorSpent, guardSpent, loss, prevented: damage - loss }
  }

  previewDamage(piece, as, p = this.current, q = null, slot = '') {
    return this.attackPlan(piece, as, p, q, slot).damage
  }

  // 一起打只选择手中的实体牌。先试算每一张的费用，首攻折扣只用一次。
  comboOptions(uid) {
    const p = this.current
    const first = p.hand.find(x => x.uid === uid)
    if (!first || this.phase !== 'play' || p.cage || this.reason(first)) return []
    const a = cardDef(first)
    if (!isAttack(a) || (a.charge && !this.hasRelic('cosmos', p))) return []
    const list = []
    const next = { ...p, attacks: p.attacks + 1, firstCardUsed: true }
    const append = (key, pieces) => {
      const cost = pieces.reduce((sum, piece, i) => sum + this.cardCost(piece, null, i ? next : p), 0)
      if (cost <= p.ap) list.push({ key, pieces, cost })
    }
    const others = p.hand.filter(x => x !== first && isAttack(cardDef(x)) && !this.reason(x))
    for (const [i, second] of others.entries()) {
      const b = cardDef(second)
      if (a.family === '生物' && b.family === '生物') {
        append('beast', [first, second])
        for (const third of others.slice(i + 1)) {
          if (cardDef(third).family === '生物') append('beast', [first, second, third])
        }
      }
      if ((a.tags.includes('火') && b.tags.includes('爆')) || (a.tags.includes('爆') && b.tags.includes('火'))) {
        append('blast', [first, second])
      }
      if (a.tags.includes('水') && b.tags.includes('电')) append('shock', [first, second])
    }
    return list.sort((a, b) => b.pieces.length - a.pieces.length || a.cost - b.cost)
  }

  startCombo(ids, side) {
    if (!Array.isArray(ids) || !this.enemies.some(q => q.side === side && !q.hidden && q.smoke == null)) return null
    const option = this.comboOptions(ids[0]).find(o => o.pieces.map(x => x.uid).join() === ids.join())
    if (!option) return null
    this.volley = { ids: option.pieces.map(x => x.uid), side, owner: this.active, turn: this.current.turn,
      count: option.pieces.length, loss: 0, key: option.key }
    return this.nextCombo()
  }

  nextCombo() {
    const v = this.volley
    if (!v || this.phase !== 'play') return null
    const uid = v.ids.shift()
    if (!v.ids.length) this.volley = null
    // 每一击都允许暗置、抵消、救援。目标退场就保留尚未打出的牌。
    const ev = v.owner === this.active && v.turn === this.current.turn && this.play(uid, null, v.side, '')
    // A pending counter temporarily owns this beat, even on the last card.
    const beat = ev || (this.phase === 'counter' && this.pending)
    if (beat && v.count) {
      beat.chain = { index:v.count-v.ids.length, count:v.count, loss:v.loss, key:v.key }
      if (ev) this.countDamage(ev)
    }
    if (!ev && this.phase !== 'counter') this.volley = null
    return ev || null
  }

  countDamage(event) {
    event.chain.loss += Math.max(0,-event.number)
    if (this.volley) this.volley.loss = event.chain.loss
  }

  alienResist(p, c) {
    return powerOf(p) === 'alien' && ['冷兵器', '生物'].includes(c.family)
  }

  immune(p, c) {
    return false
  }

  heal(p, n) {
    let amount = n
    if (this.field.key === 'forest') amount += 10
    if (this.hasRelic('gourd', p)) amount += 20
    if (p.boost === '回血') amount *= 1.8
    amount = round1(amount)
    const delta = round1(Math.min(amount, p.max - p.hp))
    p.hp = round1(p.hp + delta)
    // 百草灵谷：溢出治疗转化为临时护盾
    const overflow = round1(amount - delta)
    if (overflow > 0 && this.field.key === 'forest') {
      p.guard = round1(p.guard + overflow)
    }
    return delta
  }

  drawFor(p, n) {
    const isExpPlayer = this.mode === 'expedition' && p.side === 0
    const pile = isExpPlayer ? this.playerPile : this.pile
    const disc = isExpPlayer ? this.playerDiscard : this.discard
    const result = []
    while (result.length < n) {
      if (!pile.length) {
        if (!disc.length) break
        pile.push(...shuffle(disc.splice(0)))
        this.record(isExpPlayer ? '个人弃牌洗回牌库' : '弃牌洗回公共牌堆', p.side)
      }
      result.push(pile.pop())
    }
    return result
  }

  discardFor(p, ...pieces) {
    const isExpPlayer = this.mode === 'expedition' && p.side === 0
    const disc = isExpPlayer ? this.playerDiscard : this.discard
    for (const x of pieces) disc.push(this.original(x))
  }

  begin() {
    this.phase = 'play'
    const p = this.current
    p.turn++
    p.started = false
    p.skillUsed = false
    p.attacks = 0
    p.boost = null
    p.burnedThisTurn = false
    p.firstZeroUsed = false
    p.firstEffectUsed = false
    p.firstCardUsed = false
    p.cardsPlayed = 0
    p.nextAtkBonus = 0
    p.nextFireBonus = 0
    p.beastsPlayed = 0
    p.beastNames = []

    // 计算本回合墨力上限（第 1 轮先手 2 墨平衡先手优势，其余 3 墨，第 4 轮起 4 墨）
    let maxAp = (this.round === 1 && p.side === 0) ? 2 : (Demo.baseAP + (this.round >= 4 ? 1 : 0))
    if (this.mechCount(p) >= 2) maxAp += 1
    if (this.hasRelic('redpen', p)) maxAp += 1
    if (p.marks.shockPenalty) {
      maxAp = Math.max(1, maxAp - p.marks.shockPenalty)
      delete p.marks.shockPenalty
      this.record('⚡感电残留 · 本回合墨力 -1', p.side)
    }
    p.maxAp = maxAp
    p.ap = maxAp

    // 清理掩护 & 刷新屏障每回合抵扣值
    for (const q of this.alive) {
      if (q.smoke === p.side) q.smoke = null
      const shield = q.gear.shield
      if (shield?.uses) shield.hp = 30
    }

    // 空间法则：金狮天门每回合获 10 点护盾
    if (this.field.key === 'gate') p.guard += 10

    // 金刚神护盾刷新
    if (powerOf(p) === 'guard' && p.turn > 1 && !p.attacked) {
      p.guard = Math.max(p.guard, 30)
      this.record('金刚护盾刷新至 30 点')
    }
    p.attacked = false

    // 标记递减
    for (const k of ['wet', 'burn', 'fuse', 'vuln']) {
      if (p.marks[k]) {
        p.marks[k]--
        if (p.marks[k] <= 0) delete p.marks[k]
      }
    }

    // 同时结算，不会在细菌和青霉素相抵时短暂进入濒死。
    const dots = Object.keys(p.effects)
    if (dots.length || p.gear.regen) {
      const before = this.players.map(x => x.hp)
      const recovery = p.gear.regen ? 10 : 0
      const losses = dots.map(k => p.marks.vuln && k !== '流血' ? 20 : 10)
      const loss = losses.reduce((a,b) => a+b, 0)
      p.hp = round1(Math.min(p.max, p.hp + recovery - loss))
      const delta = round1(p.hp - before[p.side])
      const lines = dots.map((k,i) => k + ' −' + losses[i])
      if (recovery) lines.push('青霉素 +10')
      for (const k of dots) if (--p.effects[k] <= 0) delete p.effects[k]
      const result = lines.join('　') + ' · ' + (delta ? '生命 ' + (delta > 0 ? '+' : '') + fmtNum(delta) : loss ? '正好抵消' : '生命已满')
      this.record(result)
      this.pulse({ before, result, tick: '回合结算', number: delta, tickCards: [...dots, ...(recovery ? ['青霉素'] : [])] })
    }

    if (p.hp <= 0) {
      this.checkDying('afterTicks')
      return
    }
    this.afterTicks()
  }

  afterTicks() {
    const p = this.current
    // 结算蓄力核弹！（若上回合蓄力且未被睡/死）
    if (p.charging && !p.sleep) {
      const ch = p.charging
      p.charging = null
      const target = this.players[ch.target]
      if (target && !target.dead) {
        const ev = this.fireChargedNuke(p, ch)
        this.pulse(ev)
        if (ev.needsRescue) return
      }
    }

    this.drawTurn()
  }

  pulse(event) {
    this.pulses ??= []
    this.pulses.push({ source: this.active, target: this.active, after: this.players.map(p => p.hp), ...event })
  }

  fireChargedNuke(p, ch) {
    const q = this.players[ch.target]
    const c = Demo.cards[ch.card]
    const ev = {
      source: p.side, target: q.side, slot: '', card: ch.card, from: ch.from,
      ...ch.plan, landed: true, damage: ch.damage, before: this.players.map(x => x.hp), number: 0, result: '', reactions: ['蓄力落地']
    }
    if (q.hidden || q.smoke != null) { ev.negated = true; ev.result = '目标已隐蔽，攻击落空'; return this.finish(ev) }
    q.attacked = true
    // 检查目标是否暗置了拦截导弹或烟雾弹
    const trapRes = this.triggerTrap(q, p, c, ev)
    if (trapRes === 'negated') return this.finish(ev)
    return this.resolveAttack(ev)
  }

  drawTurn() {
    const p = this.current
    if (p.sleep) {
      this.record(p.sleep + ' · 跳过摸牌与行动')
      this.pulse({ tick: '沉睡', result: p.sleep + ' · 跳过摸牌与行动' })
      p.sleep = false
      p.charging = null
      this.phase = 'play'
      this.end()
      return
    }
    if (p.hidden && this.enemies.some(q => q.gear.magnet)) {
      const count = this.clearGear([p], true)
      if (count) this.record('隐身结束，磁铁吸走 ' + count + ' 件装备')
    }
    p.hidden = false

    const drawNum = powerOf(p) === 'choose' ? 4 : Demo.draw
    const drawn = this.drawFor(p, drawNum)
    if (powerOf(p) === 'choose' && drawn.length > 2) {
      this.offer = drawn
      this.phase = 'pick'
      this.record('时间老人 · 从 4 张中选取 2 张')
    } else {
      this.phase = 'play'
      p.hand.push(...drawn)
      this.record(`摸了 ${drawn.length} 张牌 · 墨力 ${p.ap}/${p.maxAp}`)
    }
  }

  get keep() { return this.phase === 'discard' ? this.excess : 2 }

  choose(ids) {
    if (!['discard', 'pick'].includes(this.phase) || ids.length !== this.keep) return false
    const discard = this.phase === 'discard'
    const pool = discard ? this.current.hand : this.offer
    const chosen = pool.filter(x => ids.includes(x.uid))
    if (chosen.length !== ids.length) return false
    const rest = pool.filter(x => !ids.includes(x.uid))
    if (discard) {
      this.current.hand = rest
      const thief = this.enemies.find(q => powerOf(q) === 'steal')
      if (thief) thief.hand.push(...chosen)
      else this.discardFor(this.current, ...chosen)
      this.record('超限弃掉 ' + chosen.length + ' 张' + (thief ? '，由小偷收取' : ''))
      // 幽冥渡口法则：弃牌灵伤
      if (this.field.key === 'ghost') {
        this.ghostStrike(this.current, chosen.length, 'pass')
        if (this.phase !== 'discard') return true
      }
      this.pass()
    } else {
      this.discardFor(this.current, ...rest)
      this.current.hand.push(...chosen)
      this.offer = []
      this.phase = 'play'
    }
    return true
  }

  // 电子化核心机制：燃纸（将任意手牌烧成 +1 墨力 +10 临时护盾）
  burnCard(uid) {
    if (this.phase !== 'play') return null
    const p = this.current
    if (p.burnedThisTurn) return null
    const idx = p.hand.findIndex(x => x.uid === uid)
    if (idx === -1) return null
    const [piece] = p.hand.splice(idx, 1)
    this.discardFor(p, piece)
    p.burnedThisTurn = true
    p.ap += 1
    p.guard += 10
    let extraText = ''
    if (this.hasRelic('tophat', p)) {
      const more = this.drawFor(p, 1)
      p.hand.push(...more)
      extraText += ' · 礼帽摸1'
    }
    const before = this.players.map(x => x.hp)
    if (this.field.key === 'ghost') {
      this.ghostStrike(p, 1)
      extraText += ' · 幽冥灵伤20'
    }
    const result = `燃纸「${piece.name}」 · 墨力+1 护盾+10${extraText}`
    this.record(result, p.side)
    return { source: p.side, target: p.side, card: null, skill: 'burn', burned: piece.name, number: 0, result, before, after: before }
  }

  ghostStrike(p, times, resume = 'play') {
    const foes = this.alive.filter(q => q.team !== p.team && !q.hidden)
    if (!foes.length) return
    for (let i = 0; i < times; i++) {
      const t = foes[Math.floor(Math.random() * foes.length)]
      const before = this.players.map(x => x.hp)
      t.hp = round1(t.hp - 20)
      this.pulse({ before, target: t.side, tick: '幽冥渡口', result: '灵伤 · 扣 20 血' })
      this.record(`幽冥渡口 · 灵伤 ${roleOf(t).name} -20`, p.side)
    }
    if (this.alive.some(x => x.hp <= 0)) this.checkDying(resume)
  }

  // 电子化核心机制：暗置盖牌
  trapCost(piece, p = this.current) {
    return powerOf(p) === 'hide' && p.hidden ? 0 : Math.min(1, this.cardCost(piece, null, p))
  }

  canTrap(piece) {
    const c = cardDef(piece)
    return !!c?.trap && !this.sealed(this.current, c) && this.current.traps.length < 2
  }

  setTrap(uid) {
    if (this.phase !== 'play') return null
    const p = this.current
    const idx = p.hand.findIndex(x => x.uid === uid)
    if (idx === -1) return null
    const piece = p.hand[idx]
    if (!this.canTrap(piece)) return null
    const cost = this.trapCost(piece)
    if (p.ap < cost) return null
    p.ap -= cost
    p.started = true
    p.firstCardUsed = true
    p.hand.splice(idx, 1)
    p.traps.push(piece)
    const result = `暗置一张盖牌（场上 ${p.traps.length}/2）`
    this.record(result, p.side)
    return { source: p.side, target: p.side, card: null, skill: 'trap', number: 0, result, before: this.players.map(x => x.hp) }
  }

  // 自动触发暗置陷阱
  triggerTrap(defender, attacker, c, event) {
    if (!defender.traps.length) return null
    const isRangedOrNuke = c.family === '远程' || c.charge || (c.tags || []).includes('核')
    let idx = -1
    if (isRangedOrNuke) idx = defender.traps.findIndex(t => t.name === '拦截导弹')
    if (idx === -1) idx = defender.traps.findIndex(t => ['烟雾弹', '水屏障', '电子屏障', '老鼠夹', '麻醉剂'].includes(t.name))
    if (idx === -1) return null

    const [trap] = defender.traps.splice(idx, 1)
    event.trap = trap.name
    if (cardDef(trap).kind !== 'barrier') this.discardFor(defender, trap)
    event.reactions = event.reactions || []

    // 血月影城法则：暗置触发额外造成 20 伤 + 摸 1 牌
    if (this.field.key === 'night') {
      attacker.hp -= 20
      defender.hand.push(...this.drawFor(defender, 1))
      event.reactions.push('🌙 血月反杀 -20')
    }

    if (trap.name === '拦截导弹') {
      attacker.hp -= 30
      event.reactions.push('🚀 拦截导弹！反伤30')
      event.result = `被暗置【拦截导弹】空中击落，反伤 30 血！`
      event.negated = true
      return 'negated'
    }
    if (trap.name === '烟雾弹') {
      event.reactions.push('💨 暗置烟雾闪避！')
      event.result = `触发暗置【烟雾弹】，完全闪避本次攻击！`
      event.negated = true
      return 'negated'
    }
    if (trap.name === '水屏障' || trap.name === '电子屏障') {
      const extraUses = this.barrierUses
      const prior = this.mechCount(defender)
      if (defender.gear.shield) this.remove(defender, 'shield')
      defender.gear.shield = { ...trap, hp: 30, uses: extraUses }
      this.checkMech(defender, prior, event)
      event.reactions.push(`🛡️ 暗置${trap.name}展开！`)
      return 'shielded'
    }
    if (trap.name === '老鼠夹') {
      attacker.hp -= 20
      attacker.marks.vuln = 2
      event.reactions.push('🪤 老鼠夹反咬-20+易伤!')
      return 'countered'
    }
    if (trap.name === '麻醉剂') {
      attacker.sleep = '暗置麻醉剂'
      event.reactions.push('💉 暗置麻醉！下回合催眠')
      return 'countered'
    }
    return null
  }

  end() {
    if (this.phase !== 'play') return false
    // 遗物：全面防御图（剩余墨力转护盾）
    const p = this.current
    if (this.hasRelic('ironclad', p) && p.ap > 0) {
      p.guard += p.ap * 20
      this.record(`全面防御图 · 剩余 ${p.ap} 墨力转化为 ${p.ap * 20} 点护盾`, p.side)
    }
    if (this.excess) this.phase = 'discard'
    else this.pass()
    return true
  }

  pass() {
    this.current.seal = null
    this.current.boost = null
    for (const p of this.alive) if (p.smokePending === this.active) {
      p.smoke = this.active
      delete p.smokePending
    }
    this.volley = null
    do {
      this.active = (this.active + 1) % this.players.length
      if (this.active === 0) {
        this.round++
        // 焚天炼狱法则：每轮结束全体灼烧 10 血
        if (this.field.key === 'abyss') {
          const before = this.players.map(x => x.hp)
          for (const x of this.alive) x.hp = round1(x.hp - 10)
          this.pulse({ before, tick: '焚天炼狱', result: '本轮结束 · 全员受到 10 点灼烧', realm: 'abyss' })
          this.record('🔥 焚天炼狱 · 全体灼烧 -10', 0)
          if (this.alive.some(x => x.hp <= 0)) {
            this.checkDying('begin')
            return
          }
        }
      }
    } while (this.current.dead)
    this.begin()
    this.refreshIntents()
  }

  isProxy(c) { return c.kind === 'copy' || c.kind === 'wild' }

  options(piece) {
    const c = cardDef(piece)
    if (!this.isProxy(c)) return [c.name]
    const list = c.kind === 'copy' ? this.played : Object.keys(Demo.cards)
    return list.filter(name => !this.isProxy(Demo.cards[name]))
  }

  sealed(p, c) {
    if (p !== this.current) return false
    return (p.seal === '攻击' && isAttack(c)) || (p.seal === '回血' && isHeal(c)) || (p.seal === '装备' && !!c.slot)
  }

  reason(piece, as) {
    if (this.phase !== 'play') return '现在不能出牌'
    const p = this.current
    if (!p.hand.includes(piece)) return '手牌已变化'
    if (!as && this.isProxy(cardDef(piece))) {
      const cost = this.cardCost(piece)
      if (p.ap < cost) return `需 ${cost} 墨力`
      return this.options(piece).length ? '' : '暂无可模仿牌'
    }
    if (as && !this.options(piece).includes(as)) return '无法变化'
    const c = as ? Demo.cards[as] : cardDef(piece)
    const cost = this.cardCost(piece, as, p)
    if (p.ap < cost) return `需 ${cost} 墨力`
    if (this.sealed(p, c)) return p.seal + '已封印'
    if (c.kind === 'food' && p.hp >= p.max && this.field.key !== 'forest') return '生命已满'
    if (c.kind === 'draw' && !this.pile.length && !this.discard.length && !this.playerPile.length) return '无牌可摸'
    if (!this.targets(c).length) return c.kind === 'full' ? '本方已满血' : '暂无可选目标'
    return ''
  }

  hasShield(q) {
    return !!q.gear.shield || (q.guard || 0) > 0
  }

  canTargetGear(p, q, c, slot) {
    if (slot === 'shield') return true
    if (!this.hasShield(q)) return true
    const tags = c.tags || []
    const shockPierce = tags.includes('电') && (!!q.marks?.wet || this.hasRelic('mjolnir', p))
    return !!p.gear.mortar || c.kind === 'pierce' || !!c.pierce || shockPierce
  }

  targets(c) {
    const p = this.current
    const options = []
    const add = (q, slot = '') => options.push({ side: q.side, slot })
    if (isAttack(c)) {
      if (p.cage) add(p, 'cage')
      else {
        for (const q of this.enemies) {
          if (q.hidden || q.smoke != null) continue
          add(q)
          if (c.kind !== 'box' && !c.charge) {
            for (const slot of Object.keys(q.gear)) {
              if (this.canTargetGear(p, q, c, slot)) add(q, slot)
            }
          }
        }
        if (c.kind === 'box') add(p)
      }
    } else if (c.kind === 'intercept') {
      for (const q of this.enemies) if (q.charging) add(q)
      if (!options.length) add(p) // 允许无蓄力时当普通暗置提示或空放
    } else if (['sleep', 'dot', 'cage'].includes(c.kind)) {
      for (const q of this.enemies) if (!q.hidden && !(q.sleep && c.kind === 'sleep')) add(q)
    } else if (['smoke', 'full'].includes(c.kind)) {
      for (const q of this.allies) if ((!q.hidden || q === p) && (c.kind === 'smoke' || q.hp < q.max)) add(q)
    } else if (c.kind === 'realm') {
      if (this.field.team !== p.team || this.field.key !== this.home().key) add(p, 'home')
      if (this.field.team !== null) add(p, 'neutral')
    } else if (c.slot === 'weapon' && p.gear.arm && p.gear.weapon && p.gear.second) {
      add(p, 'weapon'); add(p, 'second')
    } else add(p)
    return options
  }

  skillStatus(p) {
    const k = powerOf(p)
    if (!['boost', 'craft', 'hide', 'seal', 'steal'].includes(k)) return null
    if (p.dead || this.phase === 'over') return '已结束'
    if (p === this.current && p.skillUsed) return '已发动'
    const cd = ['craft', 'seal'].includes(k) ? 2 : 3
    if (k !== 'boost' && (p.turn % cd !== 0 || p !== this.current)) {
      return (cd - (p.turn % cd)) + ' 回合后'
    }
    if (p !== this.current) return '等待回合'
    if (k === 'boost' && p.started) return '本回合已错过'
    if (this.phase !== 'play') return '暂不可用'
    if (k === 'craft' && p.seal === '装备') return '装备被封印'
    if (k === 'seal' && this.enemies.every(q => q.hidden)) return '无目标'
    return '就绪'
  }

  get skill() {
    return this.skillStatus(this.current) === '就绪' ? powerOf(this.current) : null
  }

  skillOptions() {
    const p = this.current
    switch (this.skill) {
      case 'craft': return Object.values(Demo.cards).filter(c => c.slot && !this.sealed(p, c)).flatMap(c =>
        this.targets(c).map(t => ({ name: c.name, ...t })))
      case 'hide': return [{ name: '隐身', side: p.side }]
      case 'steal': return [{ name: '偷牌', side: p.side }]
      case 'seal': return this.enemies.filter(q => !q.hidden).flatMap(q =>
        ['攻击', '回血', '装备'].map(name => ({ name, side: q.side })))
      case 'boost': return ['攻击', '回血', '墨力+2'].map(name => ({ name, side: p.side }))
      default: return []
    }
  }

  activate(index) {
    const opt = this.skillOptions()[index]
    if (!opt) return null
    const p = this.current, k = this.skill, q = this.players[opt.side]
    p.skillUsed = true
    const prior = this.mechCount(p)
    let result
    if (k === 'craft') {
      result = '制造 ' + opt.name + ' · ' + this.equip({ name: opt.name, uid: this.uid++ }, opt.slot)
    } else if (k === 'seal') {
      q.seal = opt.name
      result = '封印 ' + roleOf(q).name + ' 的' + opt.name + '牌'
    } else if (k === 'hide') {
      p.hidden = true
      result = '隐身至下次摸牌'
    } else if (k === 'steal') {
      let stolen = 0
      for (const enemy of this.enemies) if (!enemy.hidden && enemy.hand.length) {
        p.hand.push(...enemy.hand.splice(Math.floor(Math.random() * enemy.hand.length), 1))
        stolen++
      }
      const extra = this.drawFor(p, 1)
      p.hand.push(...extra)
      result = `偷取 ${stolen} 张，再摸 ${extra.length} 张`
    } else if (opt.name === '墨力+2') {
      p.ap += 2
      result = '星轨爆发 · 本回合墨力 +2'
    } else {
      p.boost = opt.name
      result = '本回合' + opt.name + '增幅激活'
    }
    this.record(result)
    const event = { source: p.side, target: q.side, card: k === 'craft' ? opt.name : null, skill: k, number: 0, result, before: this.players.map(x => x.hp) }
    if (k === 'seal') event.seal = opt.name
    this.checkMech(p, prior, event)
    return event
  }

  checkMech(p, prior, event) {
    if (prior < 2 && this.mechCount(p) >= 2) {
      event.overclock = Object.values(p.gear).filter(x => isMech(cardDef(x))).map(x => x.name)
      this.record('机械超频 · 从下回合起每回合 +1 墨力', p.side)
    }
  }

  original(piece) {
    return { name: piece.original || piece.name, uid: piece.uid, upgrade: piece.upgrade || null }
  }

  remove(p, slot) {
    if (!p.gear[slot]) return
    const piece = this.original(p.gear[slot])
    delete p.gear[slot]
    if (slot === 'weapon' && p.gear.second) {
      p.gear.weapon = p.gear.second
      delete p.gear.second
    }
    this.discardFor(p, piece)
  }

  clearGear(group, toPile) {
    let count = 0
    for (const q of group) {
      const pieces = Object.values(q.gear).map(x => this.original(x))
      count += pieces.length
      if (toPile) this.pile.push(...pieces)
      else this.discardFor(q, ...pieces)
      q.gear = {}
    }
    if (toPile) shuffle(this.pile)
    return count
  }

  equip(piece, replace) {
    const p = this.current, c = Demo.cards[piece.name]
    if (c.slot === 'magnet' && this.alive.some(q => q.gear.magnet)) {
      const count = this.clearGear(this.alive, true)
      for (const q of this.alive) q.cage = 0
      this.pile.push(this.original(piece))
      shuffle(this.pile)
      return '双磁铁 · ' + (count + 1) + ' 件装备洗回牌堆'
    }
    if (this.enemies.some(q => q.gear.magnet) && !p.hidden) {
      this.pile.push(this.original(piece))
      shuffle(this.pile)
      return '被敌方磁铁吸回牌堆'
    }
    let slot = c.slot
    if (slot === 'weapon' && p.gear.weapon && p.gear.arm) slot = replace || 'second'
    if (p.gear[slot]) this.discardFor(p, p.gear[slot])
    p.gear[slot] = { ...piece, hp: slot === 'shield' ? c.value : 10 }
    if (c.kind === 'barrier') p.gear[slot].uses = this.barrierUses
    if (slot === 'magnet') {
      const count = this.clearGear(this.enemies.filter(q => !q.hidden), true)
      // 磁铁也能吸走敌方套在我方身上的囚笼（V0.8.1 规则融合）
      let cagesCleared = 0
      for (const ally of this.allies) {
        if (ally.cage > 0) { ally.cage = 0; cagesCleared++ }
      }
      return `吸回 ${count} 件装备${cagesCleared ? `并吸走 ${cagesCleared} 座囚笼` : ''} · 持续生效`
    }
    return c.kind === 'barrier' ? `每次最多抵 30 点 · 可挡 ${p.gear.shield.uses} 次` : c.desc
  }

  retain(slot) {
    if (this.phase !== 'retain' || !['weapon', 'second'].includes(slot)) return false
    const p = this.players[this.holder]
    this.record('保留' + p.gear[slot].name, p.side)
    this.remove(p, slot === 'second' ? 'weapon' : 'second')
    this.phase = 'play'
    this.holder = null
    return true
  }

  remember(name) { if (!this.played.includes(name)) this.played.push(name) }

  play(uid, as, side, slot) {
    const p = this.current, piece = p.hand.find(x => x.uid === uid)
    if (!piece || this.reason(piece, as) || (!as && this.isProxy(cardDef(piece)))) return null
    const c = as && as !== piece.name ? Demo.cards[as] : cardDef(piece)
    const targets = this.targets(c)
    const opt = side == null ? targets[0] : targets.find(t => t.side === side && (slot == null || slot === t.slot))
    if (!opt) return null
    const q = this.players[opt.side]

    // 扣除墨力
    const cost = this.cardCost(piece, as, p)
    p.ap -= cost
    p.started = true
    p.firstCardUsed = true
    if (['效果', '特殊'].includes(cardDef(piece).type)) p.firstEffectUsed = true

    p.hand.splice(p.hand.indexOf(piece), 1)
    if (!c.slot) this.discardFor(p, piece)
    this.remember(c.name)

    const event = {
      source: p.side, target: q.side, slot: opt.slot, card: c.name, from: piece.name,
      previousField: this.field, number: 0, result: '', before: this.players.map(x => x.hp),
      reactions: []
    }

    // 幻梦剧场：每回合首张 0 费牌摸 1 张
    if (this.field.key === 'stage' && cost === 0 && !p.firstZeroUsed) {
      p.firstZeroUsed = true
      p.hand.push(...this.drawFor(p, 1))
      event.reactions.push('🎭 剧场连演+1牌')
    }
    // 红笔批注：连发 / 聚墨
    if (piece.upgrade === 'cycle') {
      p.hand.push(...this.drawFor(p, 1))
      event.reactions.push('✒️ 连发摸1')
    }
    if (piece.upgrade === 'charge') {
      p.ap += 1
      event.reactions.push('✒️ 聚墨+1')
    }

    if (isAttack(c)) {
      const plan = this.attackPlan(piece, as, p, opt.slot && opt.slot !== 'shield' ? null : q, opt.slot)
      Object.assign(event, plan)
      p.cardsPlayed = (p.cardsPlayed || 0) + 1
      p.nextAtkBonus = 0
      if ((plan.tags || []).some(t => t === '火' || t === '爆')) p.nextFireBonus = 0
      if (c.perk === 'self10' && p.hp > 1) {
        p.hp = round1(Math.max(1, p.hp - 10))
        event.reactions.push('🩸 血祭 -10')
      }
      p.attacks++
      this.engaged = true
      if (c.family === '生物' && (!opt.slot || opt.slot === 'shield')) {
        p.beastsPlayed++
        ;(p.beastNames ??= []).push(c.name)
      }
      // 蓄力核弹：除非有【宇宙核心】遗物，否则先进入 1 回合蓄力预警！
      if (c.charge && !opt.slot && !this.hasRelic('cosmos', p)) {
        p.charging = { card: c.name, from: piece.name, target: q.side, damage: event.damage, turns: 1, plan }
        event.charging = true
        event.result = `☄️ 锁定 ${roleOf(q).name}！下回合砸落 ${event.damage} 点核爆！`
        event.reactions.push('☄️ 天降预警!')
        return this.finish(event)
      }

      // 触发敌方暗置陷阱（在攻击结算前）
      if ((!opt.slot || opt.slot === 'shield') && p !== q) {
        const trapRes = this.triggerTrap(q, p, c, event)
        if (trapRes === 'negated') return this.finish(event)
        q.attacked = true
        if (powerOf(q) === 'counter' && this.counters(q).length) {
          this.phase = 'counter'
          this.pending = event
          return null
        }
      }
      return this.resolveAttack(event, piece)
    }

    if (c.slot) {
      p.cardsPlayed = (p.cardsPlayed || 0) + 1
      const item = as && as !== piece.name ? { uid, name: as, original: piece.name, upgrade: piece.upgrade } : piece
      const prior = this.mechCount(p)
      event.result = this.equip(item, opt.slot)
      this.checkMech(p, prior, event)
    } else {
      p.cardsPlayed = (p.cardsPlayed || 0) + 1
      switch (c.kind) {
      case 'fortify': {
        p.guard = round1(p.guard + (c.value || 0))
        const notes = [`护盾 +${c.value}`]
        if (c.perk === 'nextAtk20') { p.nextAtkBonus = (p.nextAtkBonus || 0) + 20; notes.push('下击 +20') }
        if (c.perk === 'ap1') { p.ap += 1; notes.push('墨力 +1') }
        if (c.perk === 'draw1' || c.perk === 'shadowAp') {
          const more = this.drawFor(p, 1)
          p.hand.push(...more)
          event.drawn = more.length
          notes.push(`摸 ${more.length} 牌`)
        }
        if (c.perk === 'shadowAp' && (p.hidden || (p.traps?.length || 0) > 0)) {
          p.ap += 1
          notes.push('潜行 +1 墨')
        }
        event.result = notes.join(' · ')
        break
      }
      case 'intercept':
        if (q.charging) {
          const stopped = q.charging.card
          q.charging = null
          q.hp -= 30
          event.result = `摧毁蓄力中的「${stopped}」并反伤 30 血！`
          event.reactions.push('🚀 精准拦截!')
        } else {
          event.result = '敌方未在蓄力（建议点「暗置盖牌」使用）'
        }
        break
      case 'cage':
        if (this.enemies.some(x => x.gear.magnet) && !p.hidden) event.result = '对方的强力磁铁吸走了囚笼'
        else {
          q.cage += c.value
          event.result = '囚笼耐久 ' + q.cage + ' · 先打破才能攻击别人'
          if (c.perk === 'vuln2') {
            q.marks.vuln = 2
            event.result += ' · 附加易伤'
            event.reactions.push('💔 易伤')
          }
        }
        break
      case 'sleep':
        q.sleep = c.name
        if (q.charging) {
          q.charging = null
          event.reactions.push('💤 打断蓄力!')
        }
        event.result = '下回合跳过摸牌与行动'
        break
      case 'dot':
        q.effects[c.name] = 3
        event.result = '随后 3 回合各扣 10 血'
        break
      case 'smoke':
        q.smokePending = p.side
        event.result = '回合结束后获得掩护'
        break
      case 'acid': {
        const foes = this.enemies.filter(x => !x.hidden && x.smoke == null)
        const cnt = this.clearGear(foes, false)
        let cages = 0
        for (const f of foes) {
          if (f.cage) { f.cage = 0; cages++ }
          f.marks.wet = 2
          ;(f.markCards ??= {}).wet = c.name
          ;(f.markOwners ??= {}).wet = p.side
        }
        event.result = `冲走 ${cnt} 件装备${cages ? '、' + cages + ' 座囚笼' : ''} · 湿润后用电 +30`
        event.reactions.push('💧 全体湿润')
        break
      }
      case 'sacrifice':
        for (const x of this.alive) if ((!x.hidden || x === p) && x.smoke == null) x.hp -= 30
        this.engaged = true
        event.result = '未受掩护者各扣 30 血'
        break
      case 'medics':
        this.restoreAll(p)
        event.result = '全场恢复至满血'
        break
      case 'realm': {
        const neutral = opt.slot === 'neutral'
        this.field = neutral ? { key: this.initial, team: null } : { key: this.home().key, team: p.team }
        event.realm = this.field.key
        if (powerOf(p) === 'free') { p.ap += 1; event.reactions.push('🌬️ 自由者+1墨力') }
        event.result = neutral ? '回到中立空间' : `${this.home().name} · ${this.realmInfo().law}`
        if (c.perk === 'draw2') {
          const more = this.drawFor(p, 2)
          p.hand.push(...more)
          event.drawn = more.length
          event.result += ` · 摸 ${more.length} 牌`
        }
        break
      }
      case 'full': case 'food': {
        const beforeGuard = q.guard
        event.result = '恢复 ' + this.heal(q, c.kind === 'full' ? q.max - q.hp : c.value) + ' 点生命'
        if (q.guard > beforeGuard) {
          event.overflowShield = q.guard - beforeGuard
          event.reactions.push('溢出治疗转为护盾 +' + event.overflowShield)
        }
        break
      }
      case 'draw': {
        const more = this.drawFor(p, c.value)
        p.hand.push(...more)
        event.drawn = more.length
        event.result = '额外摸了 ' + more.length + ' 张牌'
        if (c.perk === 'mechAp' && this.mechCount(p) >= 2) { p.ap += 1; event.result += ' · 超频 +1 墨' }
        if (c.perk === 'guard20') { p.guard = round1(p.guard + 20); event.result += ' · 护盾 +20' }
        if (c.perk === 'guard10') { p.guard = round1(p.guard + 10); event.result += ' · 护盾 +10' }
        if (c.perk === 'ap2') { p.ap += 2; event.result += ' · 墨力 +2' }
        if (c.perk === 'fireUp') { p.nextFireBonus = (p.nextFireBonus || 0) + 30; event.result += ' · 下次火/爆 +30 伤' }
        break
      }
      case 'blank': {
        const more = this.drawFor(p, 1)
        p.hand.push(...more)
        p.ap += 1
        event.result = '星光流转 · 摸 1 牌并回复 1 墨力！'
        event.reactions.push('✨ 彗星奇效')
        break
      }
      }
    }
    return this.finish(event)
  }

  counters(q) {
    return q.hand.filter(piece => isAttack(cardDef(piece)))
  }

  counter(uid) {
    if (this.phase !== 'counter') return null
    const q = this.players[this.pending.target]
    const piece = this.counters(q).find(x => x.uid === uid)
    if (uid != null && !piece) return null
    const event = this.pending
    this.pending = null
    this.phase = 'play'
    if (piece) {
      q.hand.splice(q.hand.indexOf(piece), 1)
      this.discardFor(q, piece)
      this.remember(piece.name)
      event.reduced = Math.min(event.damage, cardDef(piece).value)
      this.record('以' + piece.name + '抵消 ' + event.reduced + ' 点', q.side)
    }
    const resolved = this.resolveAttack(event)
    if (resolved.chain) this.countDamage(resolved)
    return resolved
  }

  resolveAttack(event, piece = null) {
    const p = this.current, q = this.players[event.target], c = Demo.cards[event.card], slot = event.slot
    let damage = round1(Math.max(0, event.damage - (event.reduced || 0)))
    const tags = event.tags || c.tags || []

    if (slot === 'cage') {
      p.cage = round1(Math.max(0, p.cage - damage))
      event.result = p.cage ? '囚笼剩余 ' + fmtNum(p.cage) + ' 点' : '击破囚笼'
    } else if (slot && slot !== 'shield') {
      event.removed = q.gear[slot].name
      event.result = '拆掉 ' + event.removed
      this.remove(q, slot)
      if (slot === 'arm' && q.gear.second) {
        this.phase = 'retain'
        this.holder = q.side
      }
    } else if (!damage) {
      event.result = '伤害被完全抵消'
    } else if (c.kind === 'box') {
      if (Math.random() < 0.5) {
        q.hp = round1(q.hp - damage)
        event.result = '魔盒 · 扣 ' + fmtNum(damage) + ' 血'
      } else event.result = '魔盒 · 回复 ' + fmtNum(this.heal(q, c.value)) + ' 血'
    } else {
      const piercing = event.piercing ?? (!slot && (p.gear.mortar || c.kind === 'pierce' || c.pierce))
      if (event.combos?.some(x => x.key === 'shock')) {
        delete q.marks.wet
        q.marks.shockPenalty = 1
        event.reactions.push('穿盾 · 下回合少 1 墨')
      }



      // 护盾抵挡结算
      const shield = q.gear.shield
      const defense = this.defensePlan(q, { damage, piercing, tags })
      let shieldWasHit = false
      if (shield && !piercing) {
        const absorbed = defense.armorSpent
        shield.hp -= absorbed
        event.barrier = shield.name
        event.blocked = absorbed > 0
        shieldWasHit = absorbed > 0
        if (shield.name === '电子屏障' && shieldWasHit) {
          p.marks.wet = 2
          ;(p.markCards ??= {}).wet = shield.name
          ;(p.markOwners ??= {}).wet = q.side
          event.reactions.push('攻击者湿润')
        }
        if (shield.uses != null) { shield.uses--; shield.hp = 30 }
        const expired = shield.uses != null ? shield.uses === 0 : shield.hp <= 0
        if (expired) this.remove(q, 'shield')
      }
      damage = defense.loss
      if (defense.guardSpent) {
        q.guard -= defense.guardSpent
        event.blocked = true
        shieldWasHit = true
        event.barrier ??= '护盾'
      }
      // 金刚神反甲：护盾受击反伤 15
      if (shieldWasHit && powerOf(q) === 'guard' && p !== q) {
        p.hp = round1(p.hp - 15)
        event.reactions.push('🛡️ 金刚反甲 -15')
      }

      q.hp = round1(q.hp - damage)
      // 烈焰引爆只在攻击真正命中后消耗灼热/引信，被拦截或抵消时保留标记
      if (event.combos?.some(x => x.key === 'blast')) {
        delete q.marks.burn
        delete q.marks.fuse
      }
      const prevented = event.prevented = defense.prevented
      event.result = (prevented > 0 ? `抵挡 ${fmtNum(prevented)} · ` : '') + `扣 ${fmtNum(damage)} 血`

      const mark = (key, text) => {
        q.marks[key] = 2
        ;(q.markCards ??= {})[key] = c.name
        ;(q.markOwners ??= {})[key] = p.side
        ;(event.primers ??= []).push(text)
        event.reactions.push(text)
      }
      if (tags.includes('水')) mark('wet', '湿润 · 接电 +30')
      if (!event.combos?.some(x => x.key === 'blast')) {
        if (tags.includes('火')) mark('burn', '灼热 · 接爆 +30')
        if (tags.includes('爆')) mark('fuse', '引信 · 接火 +30')
      }

      // 轻巧小牌与英雄专属攻击特效
      if (c.perk === 'draw1') { p.hand.push(...this.drawFor(p, 1)); event.reactions.push('🔪 顺手摸1') }
      if (c.perk === 'vuln') { q.marks.vuln = 2; event.reactions.push('💔 易伤') }
      if (c.perk === 'bleed1') event.bleedTurns = 2
      if (c.perk === 'ap1' && shieldWasHit) { q.guard = round1(Math.max(0, q.guard - 10)) }
      if (c.perk === 'bleedPop' && q.effects?.流血) { p.hand.push(...this.drawFor(p, 1)); event.reactions.push('🩸 撕裂摸1') }
      if (c.perk === 'bleedHeal' && q.effects?.流血) { event.result += ' · 盛宴回血 +' + fmtNum(this.heal(p, 25)) }
      if (c.perk === 'thiefDraw') { p.hand.push(...this.drawFor(p, 1)); event.reactions.push('🃏 顺手摸1') }
      if (c.perk === 'guard15') { p.guard = round1(p.guard + 15); event.reactions.push('🛡️ 脉冲+15盾') }
      if (c.perk === 'inferno') event.bleedTurns = Math.max(2, event.bleedTurns || 0)

      // 吸血（50% 平衡）与流血
      if (damage > 0 && powerOf(p) === 'drain') event.result += ' · 吸血 +' + fmtNum(this.heal(p, round1(damage * 0.5)))
      if (damage > 0 && (powerOf(p) === 'bleed' && c.family === '冷兵器' || event.upgrade === 'venom')) {
        event.bleedTurns = 3
      }
      if (damage > 0 && this.field.key === 'snow') {
        if (tags.includes('兽')) event.bleedTurns = Math.max(2, event.bleedTurns || 0)
        if (tags.includes('冷')) q.marks.vuln = 2
      }
      if (event.bleedTurns) {
        event.bleedTurns = q.effects['流血'] = Math.max(event.bleedTurns, q.effects['流血'] || 0)
        event.reactions.push('🩸 流血')
      }
    }
    return this.finish(event)
  }

  finish(event) {
    const q = this.players[event.target]
    event.number = round1(q.hp - event.before[q.side])
    if (!event.charging && !event.negated) for (const combo of event.combos || []) {
      event.reactions.push(combo.title + ' +' + combo.bonus)
      if (combo.assist != null) event.reactions.push(roleOf(this.players[combo.assist]).name + '助攻')
    }
    const label = (event.from !== event.card ? event.from + ' → ' : '') + event.card
    const reactStr = event.reactions?.length ? ' [' + event.reactions.join(' ') + ']' : ''
    this.record(label + (event.target !== event.source ? ' → ' + roleOf(q).name : '') + ' · ' + event.result + reactStr, event.source)

    // Boss 二阶段狂暴检测！
    for (const x of this.alive) {
      if (x.bossInfo && !x.enraged && x.hp > 0 && x.hp <= Math.floor(x.max / 2)) {
        x.enraged = true
        this.field = { key: x.bossInfo.home, team: x.team }
        x.guard += 40
        x.ap += 1
        this.record(`🔥 【首领狂暴】${x.bossInfo.name} 切换空间「${this.realmInfo().name}」并获 40 点护盾！`, x.side)
        event.reactions = [...(event.reactions || []), '🔥 首领狂暴!']
        this.pulse({ source: x.side, target: x.side, realm: this.field.key, result: '首领狂暴 · 护盾 +40' })
      }
    }

    event.after = this.players.map(p => p.hp)
    event.needsRescue = this.alive.some(x => x.hp <= 0)
    if (event.needsRescue) this.checkDying(event.landed ? 'draw' : 'play')
    else this.refreshIntents()
    return event
  }

  restoreAll(source) {
    for (const p of this.alive) if (!p.hidden || p === source) p.hp = p.max
  }

  checkDying(resume) {
    this.resume = resume
    this.phase = 'rescue'
    this.queue = this.players.map((_, i) => (this.active + i) % this.players.length)
      .filter(i => this.players[i].hp <= 0 && !this.players[i].dead)
    this.rescuers = []
    this.nextRescue()
  }

  rescueOptions() {
    if (this.phase !== 'rescue' || !this.rescuers.length) return []
    const p = this.players[this.actor], q = this.players[this.dying]
    return p.hand.flatMap(piece => this.options(piece).filter(name => {
      const c = Demo.cards[name]
      if (this.sealed(p, c) || !isHeal(c)) return false
      if (c.kind === 'medics') return !q.hidden || p === q
      if (q.team !== p.team) return false
      return p === q || (c.kind === 'full' && !q.hidden)
    }).map(name => ({ side: p.side, name, uid: piece.uid, from: piece.name })))
  }

  nextRescue() {
    while (true) {
      if (this.rescuers.length && this.players[this.dying].hp > 0) this.rescuers = []
      while (this.rescuers.length) {
        if (this.rescueOptions().length) return
        this.rescuers.shift()
      }
      if (!this.queue.length) break
      this.dying = this.queue.shift()
      if (this.players[this.dying].hp > 0) continue
      this.rescuers = this.players.map((_, i) => (this.dying + i) % this.players.length)
        .filter(i => !this.players[i].dead && (i === this.dying || this.players[i].hp > 0))
    }
    this.dying = null
    for (const p of this.alive) if (p.hp <= 0) {
      p.dead = true
      p.charging = null
      this.discardFor(p, ...p.hand.splice(0))
      this.clearGear([p], false)
      this.record('阵亡', p.side)
      // 噬魂吊坠遗物
      if (p.team === 1 && this.hasRelic('souljar')) {
        const me = this.players[0]
        if (!me.dead) {
          this.heal(me, 40)
          me.ap += 2
          this.record('🔮 噬魂吊坠 · 击杀回40血 +2墨力', 0)
        }
      }
      for (const q of this.alive) if (q.smoke === p.side) q.smoke = null
    }
    const teams = new Set(this.alive.map(p => p.team))
    if (teams.size < 2) {
      this.phase = 'over'
      this.winner = this.alive[0]?.team ?? null
    } else if (this.current.dead) this.pass()
    else if (this.resume === 'begin') this.begin()
    else if (this.resume === 'afterTicks') this.afterTicks()
    else if (this.resume === 'pass') this.pass()
    else if (this.resume === 'draw') this.drawTurn()
    else this.phase = 'play'
    this.refreshIntents()
  }

  saveLife(uid, name) {
    const opt = this.rescueOptions().find(x => x.uid === uid && x.name === name)
    if (!opt) return null
    const p = this.players[opt.side], q = this.players[this.dying], c = Demo.cards[name]
    const before = this.players.map(x => x.hp)
    this.discardFor(p, ...p.hand.splice(p.hand.findIndex(x => x.uid === uid), 1))
    this.remember(name)
    if (c.kind === 'medics') this.restoreAll(p)
    else this.heal(q, c.kind === 'full' ? q.max - q.hp : c.value)
    const result = '救援' + roleOf(q).name + ' · 生命 ' + q.hp
    this.record(name + ' · ' + result, p.side)
    const event = { before, source: p.side, target: q.side, card: name, from: opt.from, number: q.hp - before[q.side], result }
    event.after = this.players.map(x => x.hp)
    this.nextRescue()
    return event
  }

  concede() {
    if (this.phase !== 'rescue') return
    this.rescuers.shift()
    this.nextRescue()
  }

  // === 敌方意图预告系统 ===
  refreshIntents() {
    for (const p of this.players) {
      if (p.side === 0 || p.dead) { p.intent = null; continue }
      if (p.sleep) { p.intent = { icon: '💤', text: '沉睡跳过', cls: 'sleep' }; continue }
      if (p.charging) { p.intent = { icon: '☄️', text: `即将核爆 ${p.charging.damage}`, cls: 'danger' }; continue }
      const atk = p.hand.filter(x => isAttack(cardDef(x))).sort((a, b) => cardDef(b).value - cardDef(a).value)[0]
      const heal = p.hand.find(x => isHeal(cardDef(x)))
      const def = p.hand.find(x => cardDef(x).slot === 'shield' || cardDef(x).trap)
      if (p.hp <= Math.ceil(p.max * 0.4) && heal) {
        p.intent = { icon: '💚', text: '准备回血', cls: 'heal' }
      } else if (atk) {
        const c = cardDef(atk)
        if (c.charge) p.intent = { icon: '💣', text: '准备蓄力核爆', cls: 'danger' }
        else p.intent = { icon: '⚔️', text: `预计攻击 ~${this.previewDamage(atk, null, p)}`, cls: 'atk' }
      } else if (def) {
        p.intent = { icon: '🛡️', text: '准备防御/暗置', cls: 'def' }
      } else {
        p.intent = { icon: '✨', text: '蓄势策动', cls: 'util' }
      }
    }
  }

  // === 战术级 AI ===
  value(c) {
    if (this.isProxy(c)) return 12
    if (c.kind === 'full') return 10
    if (c.charge) return 9
    // Keep AI priorities comparable to the fixed action scores.
    const points = c.kind === 'draw' ? c.value : c.value / 10
    return c.slot ? 6 + (points || 0) : (points || 4)
  }

  score(piece, as, opt) {
    const p = this.current, q = this.players[opt.side]
    const c = as ? Demo.cards[as] : cardDef(piece)
    const missing = q.max - q.hp
    const cost = this.cardCost(piece, as, p)
    if (c.slot) {
      if (c.slot === 'magnet') return this.alive.some(x => x.gear.magnet) ? (this.enemies.some(x => x.gear.magnet) ? 38 : 0) : 34
      if (this.enemies.some(x => x.gear.magnet) && !p.hidden) return 0
      if (c.slot === 'weapon') {
        const old = opt.slot ? p.gear[opt.slot] : p.gear.arm ? null : p.gear.weapon
        return (!old || Demo.cards[old.name].value < c.value) ? 22 + c.value / 10 - cost : 0
      }
      if (c.slot === 'shield') return (p.gear.shield?.hp || 0) < c.value ? 18 + c.value / 10 : 0
      return p.gear[c.slot] ? 0 : 24
    }
    if (isAttack(c)) {
      if (opt.slot === 'cage') return 14 + Math.min(p.cage, this.previewDamage(piece, as, p)) / 10
      if (opt.slot) {
        if (opt.slot === 'shield') return 0
        return (opt.slot === 'magnet' ? 28 : opt.slot === 'double' ? 20 : 12) - c.value / 10
      }
      if (q === p || this.immune(q, c)) return 0
      if (c.kind === 'box') return 8
      let dmg = this.previewDamage(piece, as, p, q)
      let bonus = 0
      const tags = c.tags || []
      // AI 主动打元素反应！
      if (tags.includes('电') && q.marks.wet) bonus += 16
      if ((tags.includes('爆') && q.marks.burn) || (tags.includes('火') && q.marks.fuse) || (c.family === '生物' && p.beastsPlayed)) bonus += 14
      if (q.charging) bonus += 10 // 优先集火正在蓄力核爆的敌人
      const block = (p.gear.mortar || c.kind === 'pierce' || c.pierce) ? 0 : (q.gear.shield?.hp || 0) + q.guard
      const net = Math.max(0, dmg - block)
      if (net >= q.hp) return 45 + net / 10 + bonus
      // 护盾再厚也值得削减，避免双方把所有攻击牌都拿去燃纸。
      return 14 + (net + (dmg - net) * .65) / 10 + bonus - cost * 1.5
    }
    switch (c.kind) {
      case 'intercept': return q.charging ? 40 : 0
      case 'realm': return opt.slot === 'home' ? 26 : 0
      case 'food': return missing >= c.value ? 22 : (p.hp <= 40 ? 14 : 0)
      case 'full': return q.hp <= q.max * 0.5 ? 28 + missing / 10 : 0
      case 'medics': return this.allies.some(x => x.hp <= 30) && this.enemies.every(x => x.hp > x.max * 0.6) ? 22 : 0
      case 'cage': return q.cage ? 0 : 18
      case 'sleep': return q.charging ? 36 : 20
      case 'smoke': return q.smokePending == null ? 14 + missing / 10 : 0
      case 'draw': return 26
      case 'dot': return q.effects[c.name] ? 0 : 17
      case 'acid': return this.enemies.some(x => Object.keys(x.gear).length && !x.hidden && x.smoke == null) ? 30 : 12
      case 'sacrifice': return this.allies.every(x => x.hp > 30) && this.enemies.some(x => x.hp <= 30 && !x.hidden && x.smoke == null) ? 20 : 0
      case 'blank': return 25 // 0费摸1+1墨，必打！
      default: return 0
    }
  }

  aiStep() {
    if (this.phase === 'over') return null
    const p = this.players[this.actor]
    switch (this.phase) {
      case 'pick': case 'discard': {
        const choosing = this.phase === 'pick'
        const pool = choosing ? this.offer : p.hand
        const sorted = pool.slice().sort((a, b) => (choosing ? -1 : 1) * (this.value(cardDef(a)) - this.value(cardDef(b))))
        this.choose(sorted.slice(0, this.keep).map(x => x.uid))
        return null
      }
      case 'counter': {
        const damage = this.pending.damage
        const options = this.counters(p).sort((a, b) => cardDef(a).value - cardDef(b).value)
        return this.counter((options.find(x => cardDef(x).value >= damage) || options.at(-1))?.uid)
      }
      case 'retain':
        this.retain(Demo.cards[p.gear.weapon.name].value >= Demo.cards[p.gear.second.name].value ? 'weapon' : 'second')
        return null
      case 'rescue': {
        const ally = this.players[this.dying].team === p.team
        const options = this.rescueOptions().filter(x => ally || this.alive.some(q => q.team === p.team && q.hp <= 0))
        const option = options.sort((a, b) => this.value(Demo.cards[b.name]) - this.value(Demo.cards[a.name]))[0]
        if (option) return this.saveLife(option.uid, option.name)
        this.concede()
        return null
      }
    }

    // 1. 主动技能
    const options = this.skillOptions()
    if (options.length) {
      if (this.skill === 'craft') {
        const scores = options.map(t => this.score({ name: t.name }, t.name, t))
        return this.activate(scores.indexOf(Math.max(...scores)))
      }
      if (this.skill === 'boost') return this.activate(p.ap <= 2 ? 2 : 0)
      return this.activate(Math.floor(Math.random() * options.length))
    }

    // 2. 如果敌方正在蓄力核弹，且手上有可暗置的拦截导弹/烟雾弹/屏障，优先暗置！
    if (this.enemies.some(e => e.charging) && p.traps.length < 2 && p.ap >= 1) {
      const trapCard = p.hand.find(x => ['拦截导弹', '烟雾弹', '水屏障', '电子屏障'].includes(x.name))
      if (trapCard && this.canTrap(trapCard)) return this.setTrap(trapCard.uid)
    }

    // 3. 寻优出牌
    let best = null
    for (const piece of p.hand) {
      for (const name of this.options(piece)) {
        if (this.reason(piece, name)) continue
        for (const opt of this.targets(Demo.cards[name])) {
          const score = this.score(piece, name, opt) - (this.isProxy(cardDef(piece)) ? 5 : 0)
          if (score > (best?.score || 0)) best = { score, piece, name, opt }
        }
      }
    }
    if (best) return this.play(best.piece.uid, best.name, best.opt.side, best.opt.slot)

    // 4. 如果还有 1 点墨力差一点能出高价值牌，或者有闲牌，尝试「燃纸」加护盾+墨力
    if (!p.burnedThisTurn && p.hand.length >= 3) {
      const junk = p.hand.slice().sort((a, b) => this.value(cardDef(a)) - this.value(cardDef(b)))[0]
      if (junk && this.value(cardDef(junk)) <= 4) {
        return this.burnCard(junk.uid)
      }
    }

    this.end()
    return null
  }
}
