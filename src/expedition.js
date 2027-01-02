/* 纸上远征（Roguelike 爬塔 + 构筑 + 红笔改卡 + 首领战）管理器 */
import { Records, Demo, Realms, Relics, RedPenUpgrades, BossConfigs, starterDeckFor } from './data.js'
import { DuelV2 } from './engine.js'

const EXP_STORAGE_KEY = 'paper-expedition.v2'

const pickRandom = (arr, n = 1) => {
  const pool = arr.slice()
  const out = []
  while (out.length < n && pool.length) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  }
  return out
}

export class Expedition {
  static load() {
    try {
      const raw = JSON.parse(localStorage.getItem(EXP_STORAGE_KEY))
      if (raw?.version === 2) {
        raw.version = 3
        raw.maxHp = raw.heroId === 13 ? 240 : raw.maxHp * 10
        raw.hp = Math.min(raw.maxHp, Math.round(raw.hp * 10))
        for (const node of raw.nodes) for (const foe of node.enemies || []) foe.hp *= 10
      }
      if (raw?.version !== 3) return null
      return Object.assign(Object.create(this.prototype), raw)
    } catch { return null }
  }

  static clear() {
    try { localStorage.removeItem(EXP_STORAGE_KEY) } catch {}
  }

  constructor(heroId) {
    const r = Records.characters[heroId - 1]
    this.version = 3
    this.heroId = heroId
    this.maxHp = (r.hp || 120) + 40 // 远征主角多 40 点容错血量
    this.hp = this.maxHp
    this.deck = starterDeckFor(heroId).map((name, i) => ({ id: i + 1, name, upgrade: null }))
    this.nextCardId = this.deck.length + 1
    this.relics = [pickRandom(Relics, 1)[0].id] // 开局赠送 1 件随机遗物
    this.stage = 0 // 0..4 共 5 关
    this.status = 'map' // 'map' | 'battle' | 'reward' | 'camp' | 'victory' | 'defeat'
    this.rewardCards = []
    this.rewardRelic = null
    this.campDone = false

    const playableIds = Records.characters.filter(c => c.power && c.id !== heroId).map(c => c.id)
    const foes = pickRandom(playableIds, 5)
    const bossId = pickRandom([1, 6, 23], 1)[0]

    this.nodes = [
      { type: 'battle', title: '第一关 · 墨林哨兵', scene: 'forest', enemies: [{ id: foes[0], hp: 110 }] },
      { type: 'elite',  title: '第二关 · 精英阻击', scene: 'sea',    enemies: [{ id: foes[1], hp: 140 }], relicDrop: true },
      { type: 'camp',   title: '第三关 · 笔墨营地', scene: 'orbit',  desc: '休整回血，或用「手稿红笔」永久改造一张卡牌！' },
      { type: 'elite',  title: '第四关 · 双雄合围', scene: 'night',  enemies: [{ id: foes[2], hp: 110 }, { id: foes[3], hp: 110 }], relicDrop: true },
      { type: 'boss',   title: '终极首领战 · ' + BossConfigs[bossId].name, scene: BossConfigs[bossId].home, enemies: [{ id: bossId, hp: BossConfigs[bossId].hp, bossId }] }
    ]
    this.save()
  }

  save() {
    try { localStorage.setItem(EXP_STORAGE_KEY, JSON.stringify(this)) } catch {}
  }

  get currentNode() {
    return this.nodes[this.stage]
  }

  startCurrentNode() {
    const node = this.currentNode
    if (!node) return null
    if (node.type === 'camp') {
      this.status = 'camp'
      this.campDone = false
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
    // 生成三选一卡牌奖励（偏向高策略/强力卡）
    const pool = Object.values(Demo.cards).filter(c => c.kind !== 'blank')
    this.rewardCards = pickRandom(pool, 3).map(c => c.name)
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
    this.stage++
    this.status = 'map'
    this.save()
    return true
  }

  campRemove(cardId) {
    if (this.deck.length <= 6) return false
    this.deck = this.deck.filter(c => c.id !== cardId)
    this.stage++
    this.status = 'map'
    this.save()
    return true
  }
}

export { Relics, RedPenUpgrades }
