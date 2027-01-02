/* 纸上远征（Roguelike 爬塔 + 流派构筑 + 分支选路 + 红笔跨系改卡 + 首领战）管理器 */
import { Records, Demo, Relics, RedPenUpgrades, BossConfigs, starterDeckFor, heroCardsFor } from './data.js'
import { DuelV2, cardDef } from './engine.js'

const EXP_STORAGE_KEY = 'paper-expedition.v2'

const pickRandom = (arr, n = 1) => {
  const pool = arr.slice()
  const out = []
  while (out.length < n && pool.length) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  }
  return out
}

// 流派协同映射：拥有某一标签时，哪些标签与之构成连招或体系
const SYNERGY_MAP = {
  火: ['火', '爆'],
  爆: ['火', '爆', '械'],
  水: ['水', '电'],
  电: ['水', '电', '械'],
  械: ['械'],
  兽: ['兽', '毒'],
  毒: ['毒', '兽', '水'],
  冷: ['冷']
}

export class Expedition {
  static load() {
    try {
      const raw = JSON.parse(localStorage.getItem(EXP_STORAGE_KEY))
      if (!raw || raw.version !== 4) return null
      const exp = Object.assign(Object.create(this.prototype), raw)
      // 兼容升级：旧的 v4 远征存档若牌库还没有本英雄专属卡，自动补发 1 张起手专属核心卡
      const ownHero = heroCardsFor(exp.heroId)
      if (ownHero.length && !exp.deck.some(d => Demo.cards[d.name]?.hero === exp.heroId)) {
        const idx = exp.deck.findIndex(d => d.name === '菜刀')
        const core = ownHero[0].name
        if (idx >= 0) exp.deck[idx] = { ...exp.deck[idx], name: core }
        else exp.deck.unshift({ id: exp.nextCardId++, name: core, upgrade: null })
        exp.save()
      }
      return exp
    } catch { return null }
  }

  static clear() {
    try { localStorage.removeItem(EXP_STORAGE_KEY) } catch {}
  }

  constructor(heroId) {
    const r = Records.characters[heroId - 1]
    this.version = 4
    this.heroId = heroId
    this.maxHp = (r.hp || 120) + 40 // 远征主角多 40 点容错血量
    this.hp = this.maxHp
    this.deck = starterDeckFor(heroId).map((name, i) => ({ id: i + 1, name, upgrade: null }))
    this.nextCardId = this.deck.length + 1
    this.relics = []
    this.starterRelicChoices = pickRandom(Relics, 3).map(x => x.id)
    this.stage = 0 // 0..6 共 7 关
    this.status = 'relic_pick' // 'relic_pick' | 'map' | 'branch' | 'battle' | 'reward' | 'camp' | 'workshop' | 'event' | 'victory' | 'defeat'
    this.rewardCards = []
    this.rewardSynergy = []
    this.rewardHeroCards = []
    this.rewardRelic = null
    this.campDone = false
    this.pendingUpgrades = 0
    this.pendingRemovals = 0
    this.workshopStep = null // 'upgrade' | 'remove' | null

    const playableIds = Records.characters.filter(c => c.power && c.id !== heroId).map(c => c.id)
    const foes = pickRandom(playableIds, 6)
    const bossId = pickRandom([1, 6, 23], 1)[0]

    this.nodes = [
      { type: 'battle', title: '第一关 · 墨林前哨', scene: 'forest', enemies: [{ id: foes[0], hp: 110 }] },
      {
        type: 'branch', title: '第二关 · 分岔路口', scene: 'sea',
        choices: [
          { type: 'elite', title: '精英阻击', desc: '迎战强敌，胜利必掉 1 件遗物 + 选牌', scene: 'sea', enemies: [{ id: foes[1], hp: 150 }], relicDrop: true },
          { type: 'workshop', title: '手稿工坊', desc: '用红笔改造 1 张牌，并免费精简 1 张废牌', scene: 'stage' }
        ]
      },
      { type: 'battle', title: '第三关 · 怒海截击', scene: 'sea', enemies: [{ id: foes[2], hp: 140 }] },
      { type: 'camp', title: '第四关 · 笔墨营地', scene: 'orbit', desc: '休整回血、红笔批注，或精简牌库。' },
      {
        type: 'branch', title: '第五关 · 决战前夜', scene: 'night',
        choices: [
          { type: 'elite', title: '双雄合围', desc: '双敌高压战，胜利必掉 1 件遗物 + 选牌', scene: 'night', enemies: [{ id: foes[3], hp: 120 }, { id: foes[4], hp: 120 }], relicDrop: true },
          { type: 'event', title: '秘境奇遇', desc: '血祭换遗物 / 双重红笔改写 / 精简双牌回血', scene: 'ghost' }
        ]
      },
      { type: 'camp', title: '第六关 · 决战营地', scene: 'peak', desc: '首领战前最后一次补强：回血、红笔改卡或精简牌库。' },
      { type: 'boss', title: '终极首领战 · ' + BossConfigs[bossId].name, scene: BossConfigs[bossId].home, enemies: [{ id: bossId, hp: BossConfigs[bossId].hp, bossId }] }
    ]
    this.save()
  }

  save() {
    try { localStorage.setItem(EXP_STORAGE_KEY, JSON.stringify(this)) } catch {}
  }

  get currentNode() {
    return this.nodes[this.stage]
  }

  pickStarterRelic(relicId) {
    if (this.status !== 'relic_pick') return false
    if (!this.starterRelicChoices.includes(relicId)) return false
    this.relics.push(relicId)
    this.starterRelicChoices = []
    this.status = 'map'
    this.save()
    return true
  }

  // 统计当前牌库各标签数量，按数量降序返回
  deckArchetypes() {
    const counts = {}
    for (const item of this.deck) {
      const c = cardDef(item)
      for (const tag of c?.tags || []) {
        if (SYNERGY_MAP[tag]) counts[tag] = (counts[tag] || 0) + 1
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => ({ tag, count }))
  }

  // 战后 3 选 1：至少 1 张本英雄专属构筑卡 + 1 张偏向当前牌库流派/连招 + 1 张全池牌（绝不混入其他英雄专属卡）
  generateRewardCards() {
    const commonPool = Object.values(Demo.cards).filter(c => c.kind !== 'blank' && !c.hero)
    const ownHeroPool = heroCardsFor(this.heroId)
    const topTags = this.deckArchetypes().slice(0, 2).map(x => x.tag)
    const wantedTags = new Set()
    for (const t of topTags) {
      for (const syn of SYNERGY_MAP[t] || [t]) wantedTags.add(syn)
    }

    const chosen = []
    const synergyNames = []
    const heroNames = []

    // 1. 优先提供 1 张本英雄专属构筑卡（优先选牌库里还没有的那张）
    const unownedHero = ownHeroPool.filter(c => !this.deck.some(d => d.name === c.name))
    const heroPick = pickRandom(unownedHero.length ? unownedHero : ownHeroPool, 1)
    for (const c of heroPick) {
      chosen.push(c.name)
      heroNames.push(c.name)
      synergyNames.push(c.name)
    }

    // 2. 至少 1 张契合当前牌库流派的通用牌
    const synergyPool = wantedTags.size
      ? commonPool.filter(c => !chosen.includes(c.name) && (c.tags || []).some(t => wantedTags.has(t)))
      : []
    for (const c of pickRandom(synergyPool, 1)) {
      chosen.push(c.name)
      synergyNames.push(c.name)
    }

    // 3. 补齐至 3 张（优先再给一张契合牌或高策略通用牌）
    const restPool = commonPool.filter(c => !chosen.includes(c.name))
    for (const c of pickRandom(restPool, 3 - chosen.length)) {
      chosen.push(c.name)
    }
    this.rewardCards = chosen
    this.rewardSynergy = synergyNames
    this.rewardHeroCards = heroNames
  }

  chooseBranch(choiceIdx) {
    const node = this.currentNode
    if (!node || node.type !== 'branch') return null
    const picked = node.choices?.[choiceIdx]
    if (!picked) return null
    this.nodes[this.stage] = { ...picked, title: `${node.title.split(' · ')[0]} · ${picked.title}` }
    return this.startCurrentNode()
  }

  startCurrentNode() {
    const node = this.currentNode
    if (!node) return null
    if (node.type === 'branch') {
      this.status = 'branch'
      this.save()
      return null
    }
    if (node.type === 'camp') {
      this.status = 'camp'
      this.campDone = false
      this.pendingUpgrades = 1
      this.pendingRemovals = 0
      this.save()
      return null
    }
    if (node.type === 'workshop') {
      this.status = 'workshop'
      this.pendingUpgrades = 1
      this.pendingRemovals = this.deck.length > 6 ? 1 : 0
      this.workshopStep = 'upgrade'
      this.save()
      return null
    }
    if (node.type === 'event') {
      this.status = 'event'
      this.pendingUpgrades = 0
      this.pendingRemovals = 0
      this.save()
      return null
    }
    this.status = 'battle'
    this.save()
    return new DuelV2({
      mode: 'expedition',
      ids: [this.heroId],
      scene: node.scene,
      playerDeck: this.deck,
      relics: this.relics,
      enemies: node.enemies,
      playerHp: this.hp,
      playerMaxHp: this.maxHp
    })
  }

  onBattleEnd(duel) {
    const player = duel.players[0]
    if (duel.winner !== 0 || player.dead) {
      this.hp = 0
      this.status = 'defeat'
      this.save()
      return
    }
    this.hp = Math.min(this.maxHp, Math.max(1, player.hp + 20)) // 战后自动小憩回 20 血
    if (this.stage >= this.nodes.length - 1) {
      this.status = 'victory'
      this.save()
      return
    }
    this.generateRewardCards()
    const availRelics = Relics.filter(r => !this.relics.includes(r.id))
    this.rewardRelic = (this.currentNode.relicDrop && availRelics.length) ? pickRandom(availRelics, 1)[0].id : null
    this.status = 'reward'
    this.save()
  }

  pickRewardCard(cardName) {
    if (cardName) {
      this.deck.push({ id: this.nextCardId++, name: cardName, upgrade: null })
    }
    if (this.rewardRelic) {
      this.relics.push(this.rewardRelic)
      this.rewardRelic = null
    }
    this.rewardCards = []
    this.rewardSynergy = []
    this.rewardHeroCards = []
    this.stage++
    this.status = 'map'
    this.save()
  }

  campRest() {
    this.hp = Math.min(this.maxHp, this.hp + Math.ceil(this.maxHp * 0.5))
    this.stage++
    this.status = 'map'
    this.save()
  }

  campUpgrade(cardId, upgradeId) {
    const card = this.deck.find(c => c.id === cardId)
    if (!card) return false
    card.upgrade = upgradeId
    if (this.pendingUpgrades > 1) {
      this.pendingUpgrades--
      this.save()
      return true
    }
    this.pendingUpgrades = 0
    if (this.status === 'workshop' && this.pendingRemovals > 0 && this.deck.length > 6) {
      this.workshopStep = 'remove'
      this.save()
      return true
    }
    this.workshopStep = null
    this.stage++
    this.status = 'map'
    this.save()
    return true
  }

  campRemove(cardId) {
    if (this.deck.length <= 6) return false
    this.deck = this.deck.filter(c => c.id !== cardId)
    if (this.pendingRemovals > 1 && this.deck.length > 6) {
      this.pendingRemovals--
      this.save()
      return true
    }
    this.pendingRemovals = 0
    this.workshopStep = null
    this.stage++
    this.status = 'map'
    this.save()
    return true
  }

  skipWorkshopRemove() {
    this.pendingRemovals = 0
    this.workshopStep = null
    this.stage++
    this.status = 'map'
    this.save()
  }

  // 秘境奇遇三选一：'relic'（-30血换遗物）| 'double_pen'（连续红笔改写2张牌）| 'purge_heal'（回30血并可删2张牌）
  chooseEvent(option) {
    if (this.status !== 'event') return null
    if (option === 'relic') {
      this.hp = Math.max(10, this.hp - 30)
      const avail = Relics.filter(r => !this.relics.includes(r.id))
      const picked = avail.length ? pickRandom(avail, 1)[0].id : null
      if (picked) this.relics.push(picked)
      this.stage++
      this.status = 'map'
      this.save()
      return { kind: 'relic', relicId: picked }
    }
    if (option === 'double_pen') {
      const upgradable = this.deck.filter(c => !c.upgrade).length
      this.pendingUpgrades = Math.min(2, upgradable)
      if (this.pendingUpgrades <= 0) {
        this.stage++
        this.status = 'map'
        this.save()
        return { kind: 'done' }
      }
      this.save()
      return { kind: 'upgrade' }
    }
    if (option === 'purge_heal') {
      this.hp = Math.min(this.maxHp, this.hp + 30)
      this.pendingRemovals = Math.min(2, Math.max(0, this.deck.length - 6))
      if (this.pendingRemovals <= 0) {
        this.stage++
        this.status = 'map'
        this.save()
        return { kind: 'done' }
      }
      this.save()
      return { kind: 'remove' }
    }
    return null
  }
}

export { Relics, RedPenUpgrades }
