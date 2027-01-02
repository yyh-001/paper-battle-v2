import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Realms, Demo, Records, heroCardsFor } from '../src/data.js'
import { DuelV2, cardDef } from '../src/engine.js'
import { Expedition } from '../src/expedition.js'
import { lessons, practice, statuses } from '../src/guide.js'

test('每个练习场都能直接出指定的第一张牌，牌序稳定', () => {
  for (const [key, lesson] of Object.entries(lessons)) {
    const g = practice(key)
    assert.equal(g.phase, 'play', key)
    assert.deepEqual(g.current.hand.map(c => c.name), lesson.cards.split(' '), key)
    assert.ok(!g.reason(g.current.hand[0]), key)
  }
})

test('陨星练习下回合命中，雾隐练习的酸雨实际会冲走武器', () => {
  const g = practice('meteor')
  assert.equal(play(g, '行星撞地球', 1).charging, true)
  assert.equal(g.players[1].hp, 400)
  g.end()
  for (let i=0; i<10 && g.active === 1; i++) g.aiStep()
  assert.ok(g.pulses.some(ev => ev.landed && ev.card === '行星撞地球'))
  assert.ok(g.players[1].hp < 400)
  const mist = practice('mist')
  assert.equal(mist.players[1].gear.weapon.name, '长矛')
  play(mist, '酸雨')
  assert.equal(mist.players[1].gear.weapon, undefined)
})

function battle(names, scene = 'stage', ids = [5, 25]) {
  const g = new DuelV2({ ids, scene })
  for (const p of g.players) p.hand = []
  g.current.hand = names.split(' ').map(name => ({ name, uid: g.uid++ }))
  g.current.ap = 15
  return g
}
function play(g, name, side) {
  return g.play(g.current.hand.find(x => x.name === name).uid, null, side)
}

test('火和爆前后顺序都可以，标记一次有效，只能对同一人引爆', () => {
  for (const pair of [['燃烧弹','炸弹'], ['炸弹','燃烧弹']]) {
    const g = battle([...pair, ...pair].join(' '), 'forest', [5,25,13,35])
    play(g, pair[0], 1)
    assert.equal(play(g, pair[1], 3).combos.length, 0)
    const piece = g.current.hand.at(-1)
    const expected = g.previewDamage(piece, null, g.current, g.players[1])
    const ev = play(g, pair[1], 1)
    assert.equal(ev.damage, expected)
    assert.equal(ev.combos[0].bonus, 30)
    assert.equal(play(g,pair[0],1).combos.length, 0)
  }
})

test('烈焰引爆被暗置烟雾弹闪避时保留灼热标记', () => {
  const g = battle('火棒 手榴弹 手榴弹', 'forest', [5, 25])
  play(g, '火棒', 1)
  assert.equal(g.players[1].marks.burn, 2)
  g.players[1].traps = [{ name: '烟雾弹', uid: g.uid++ }]
  const hp = g.players[1].hp
  const ev = play(g, '手榴弹', 1)
  assert.equal(ev.negated, true)
  assert.equal(ev.combos[0].key, 'blast')
  assert.equal(g.players[1].marks.burn, 2)
  assert.equal(g.players[1].hp, hp)
})

test('一起打按段扣费，支持存档恢复，换回合清空兽潮', () => {
  let g = practice('beast')
  const option = g.comboOptions(g.current.hand[0].uid)[0]
  assert.equal(option.cost, 3)
  assert.deepEqual(option.pieces.map(x => x.name), ['鲨鱼','毛毛虫','野猪'])
  const ids = option.pieces.map(x => x.uid)
  assert.equal(g.startCombo([ids[0],ids[0]],1),null)
  const first=g.startCombo(ids,1)
  assert.equal(first.damage,30)
  assert.deepEqual(first.chain,{index:1,count:3,loss:30,key:'beast'})
  g = DuelV2.restore(JSON.parse(JSON.stringify(g)))
  const second=g.nextCombo(), third=g.nextCombo()
  assert.equal(second.damage,30)
  assert.equal(second.chain.loss,60)
  assert.equal(third.damage,60)
  assert.deepEqual(third.chain,{index:3,count:3,loss:120,key:'beast'})
  assert.equal(g.current.ap,2)
  assert.equal(g.players[1].hp,280)
  g.end(); g.end()
  assert.equal(g.current.beastsPlayed,0)
})

test('目标离场不浪费手牌，圣人反击后可以继续', () => {
  const g = battle('鲨鱼 毛毛虫 野猪','forest',[5,15,25,9])
  g.players[1].hp = 30
  g.players[1].hand = [{ name:'菜刀',uid:g.uid++ }]
  const ids = g.current.hand.map(x=>x.uid)
  assert.equal(g.startCombo(ids,1), null)
  assert.equal(g.phase,'counter')
  const response=g.counter(g.players[1].hand[0].uid)
  assert.equal(response.reduced,10)
  assert.equal(response.chain.loss,20)
  const hit=g.nextCombo()
  assert.equal(hit.damage,30)
  assert.equal(hit.chain.loss,50)
  assert.equal(g.nextCombo(), null)
  assert.equal(g.current.hand[0].name,'野猪')
})

test('机械超频对应两件机械，首攻加伤与预览一致，装备被拆后不再回墨', () => {
  const g = battle('机械臂 CPU 炸弹 炸弹')
  assert.equal(play(g,'机械臂').overclock, undefined)
  assert.deepEqual(play(g,'CPU').overclock, ['机械臂','CPU'])
  const expected = g.previewDamage(g.current.hand[0])
  assert.equal(expected,50)
  assert.equal(play(g,'炸弹').damage,expected)
  assert.equal(play(g,'炸弹').damage,30)
  g.end(); g.end()
  assert.equal(g.current.ap,4)
  g.remove(g.current, 'arm')
  g.end(); g.end()
  assert.equal(g.current.ap,3)
})

test('水电穿防与下回合少墨，抵消流血时青霉素不溢出', () => {
  const g = practice('shock')
  play(g,'食人鱼')
  const shock = play(g,'光线')
  assert.equal(shock.piercing,true)
  assert.equal(shock.combos[0].bonus,30)
  g.end()
  assert.equal(g.current.ap,2)
  const t = practice('tick')
  play(t,'青霉素')
  t.end(); t.end()
  assert.equal(t.current.hp,140)
  assert.equal(t.current.effects.流血,2)
  assert.match(t.pulses.at(-1).result,/正好抵消/)
  assert.ok(statuses(t,t.current,true).some(x => x.key==='regen'))
})

test('暗置反制只在触发时公开。暗置屏障离场只弃一次', () => {
  const g = practice('trap')
  g.setTrap(g.current.hand[0].uid)
  assert.ok(!JSON.stringify(statuses(g,g.current,false)).includes('拦截导弹'))
  g.end()
  const ev = g.aiStep()
  assert.equal(ev.trap,'拦截导弹')
  assert.equal(g.current.hp,350)
  const t = battle('水屏障')
  const uid = t.current.hand[0].uid
  t.setTrap(uid)
  t.end()
  t.current.ap = 6
  for (let i=0;i<3;i++) {
    t.current.hand.push({ name:'炸弹', uid:t.uid++ })
    const hit = play(t,'炸弹')
    assert.ok(hit.blocked)
  }
  assert.equal(t.players[0].gear.shield,undefined)
  assert.equal(t.discard.filter(x=>x.uid===uid).length,1)
})

test('空间切换显示阵营，轮末灼烧只结算一次', () => {
  const g = practice('realm')
  assert.equal(play(g,'空间转换').realm,'abyss')
  assert.equal(g.fieldBonus(),10)
  g.end(); g.end()
  assert.equal(g.current.hp,150)
  assert.equal(g.pulses.at(-1).realm,'abyss')
  assert.equal(play(g,'飞船').realm,'sea')
  assert.equal(g.fieldBonus(),0)
})

test('科技卡按实际牌效结算，攻击囚笼不触发兽潮', () => {
  const g = battle('科技卡 炸弹 鲨鱼')
  const initial = g.current.ap
  assert.equal(g.cardCost(g.current.hand[0]), 0)
  const ev = g.play(g.current.hand[0].uid,'燃烧弹',1)
  assert.equal(initial, g.current.ap)
  assert.equal(ev.card,'燃烧弹')
  assert.equal(play(g,'炸弹').damage,60)
  g.current.cage = 30
  assert.equal(play(g,'鲨鱼').slot,'cage')
  assert.equal(g.current.cage,0)
  assert.equal(g.current.beastsPlayed,0)
})

test('流血濒死获救后蓄力按时命中，只摸一次牌', () => {
  const g = battle('草莓')
  const p = g.current
  p.hp = 10
  p.effects.流血 = 1
  p.charging = { card:'行星撞地球', from:'行星撞地球', target:1, damage:70 }
  g.begin()
  assert.equal(g.phase, 'rescue')
  g.saveLife(p.hand[0].uid, '草莓')
  assert.equal(g.phase, 'play')
  assert.equal(g.players[1].hp, 110)
  assert.equal(p.hand.length, 3)
  assert.equal(g.pulses.at(-1).landed, true)
})

test('500 局覆盖 10 个空间、单挑与四人组队，所有决策者有效且能结束', () => {
  const original = Math.random
  try {
    for (let i=0; i<500; i++) {
      let seed = i + 44
      Math.random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296)
      const g = new DuelV2({ count:i%2 ? 2 : 4, scene:Realms[Math.floor(i/2)%10].key })
      for (let step=0; step<1800 && g.phase!=='over'; step++) {
        assert.ok(g.players[g.actor], '无效行动位 · ' + i)
        g.aiStep()
        g.pulses = []
        for (const p of g.players) assert.ok(Number.isFinite(p.hp) && p.ap>=0)
      }
      assert.equal(g.phase,'over', '未结束 · ' + i)
    }
  } finally { Math.random = original }
})

test('有护盾时普通攻击不能绕盾拆武器，破盾或穿盾后可拆且失效目标不扣费', () => {
  const g = battle('斧头 炸弹 菜刀 穿甲弹','sea',[34,23,5,9])
  const [p,first,ally,second] = g.players
  p.ap = 8
  for (const q of [first,ally,second]) {
    q.gear.weapon = {name:'长矛',uid:g.uid++}
    q.gear.shield = {name:'护盾',uid:g.uid++,hp:30}
  }
  const hp = second.hp
  const [axe,bomb,cleaver,apShell] = p.hand
  // 不能拆队友装备，也不能在有护盾时用普通攻击绕盾拆敌方武器
  assert.equal(g.play(axe.uid,null,2,'weapon'),null)
  assert.equal(g.play(axe.uid,null,3,'weapon'),null)
  assert.equal(second.gear.weapon.name,'长矛')
  // 穿盾牌可直接穿透护盾拆掉敌方武器，且保留其护盾
  assert.equal(g.play(apShell.uid,null,3,'weapon').removed,'长矛')
  assert.equal(second.hp,hp)
  assert.equal(second.gear.weapon,undefined)
  assert.equal(second.gear.shield.hp,30)
  assert.equal(first.gear.weapon.name,'长矛')
  // 失效的装备目标不改打角色、不扣费
  const ap = p.ap
  assert.equal(g.play(bomb.uid,null,3,'weapon'),null)
  assert.equal(p.ap,ap)
  // 普通攻击仍可直接打护盾
  assert.equal(g.play(cleaver.uid,null,3,'shield').blocked,true)
  assert.equal(second.gear.shield.hp,20)
  assert.equal(g.play(bomb.uid,null,3,'').after[3],hp-10)
  // 破盾后普通攻击可以直接拆武器
  delete first.gear.shield
  first.guard = 0
  assert.equal(g.play(axe.uid,null,1,'weapon').removed,'长矛')
  assert.equal(first.gear.weapon,undefined)
})

test('红笔跨系改卡可触发烈焰引爆与穿盾拆件，远征支持遗物三选一、定向发牌与分岔路线', () => {
  // 红笔附火 + 红笔装药：把两张普通冷兵器改成火爆连招
  const g = battle('菜刀 刺刀 斧头','stage',[3,13])
  const [p,foe] = g.players
  p.ap = 6
  foe.gear.shield = {name:'护盾',uid:g.uid++,hp:30}
  foe.gear.weapon = {name:'宇宙之刃',uid:g.uid++}
  const [cleaver, dagger, axe] = p.hand
  cleaver.upgrade = 'flame'
  dagger.upgrade = 'blast'
  axe.upgrade = 'pierce'
  assert.ok(cardDef(cleaver).tags.includes('火'))
  assert.ok(cardDef(dagger).tags.includes('爆'))
  assert.equal(cardDef(axe).pierce,true)
  // 红笔穿甲可直接穿透护盾拆掉宇宙之刃
  assert.equal(g.play(axe.uid,null,1,'weapon').removed,'宇宙之刃')
  // 红笔附火 + 红笔装药触发烈焰引爆 +30
  g.play(cleaver.uid,null,1,'')
  const blastEv = g.play(dagger.uid,null,1,'')
  assert.ok(blastEv.combos.some(c => c.key === 'blast' && c.bonus === 30))

  // 远征 7 关流程：开局遗物三选一、分岔选工坊（改卡+删牌）、流派定向发牌
  const exp = new Expedition(23) // 魔神：火/爆初始牌组
  assert.equal(exp.nodes.length, 7)
  assert.equal(exp.status, 'relic_pick')
  assert.equal(exp.starterRelicChoices.length, 3)
  assert.equal(exp.pickStarterRelic(exp.starterRelicChoices[0]), true)
  assert.equal(exp.status, 'map')
  assert.equal(exp.relics.length, 1)

  // 流派定向发牌至少提供 2 张契合流派的牌
  exp.generateRewardCards()
  assert.equal(exp.rewardCards.length, 3)
  assert.ok(exp.rewardSynergy.length >= 2)

  // 跳到第 2 关分岔路口并选择手稿工坊
  exp.stage = 1
  exp.startCurrentNode()
  assert.equal(exp.status, 'branch')
  exp.chooseBranch(1)
  assert.equal(exp.status, 'workshop')
  const startDeckLen = exp.deck.length
  assert.equal(exp.campUpgrade(exp.deck[0].id, 'flame'), true)
  assert.equal(exp.workshopStep, 'remove')
  assert.equal(exp.campRemove(exp.deck[1].id), true)
  assert.equal(exp.deck.length, startDeckLen - 1)
  assert.equal(exp.stage, 2)
  assert.equal(exp.status, 'map')
})

test('全部 13 位英雄各有 2 张专属构筑卡，实战与远征职业牌池隔离生效', () => {
  const playable = Records.characters.filter(c => c.power)
  assert.equal(playable.length, 13)
  for (const r of playable) {
    const cards = heroCardsFor(r.id)
    assert.equal(cards.length, 2, `${r.name} 应有 2 张专属卡`)
    const exp = new Expedition(r.id)
    assert.ok(exp.deck.some(d => Demo.cards[d.name]?.hero === r.id), `${r.name} 起手应含专属卡`)
    exp.generateRewardCards()
    assert.ok(exp.rewardCards.some(name => Demo.cards[name]?.hero === r.id))
    assert.ok(exp.rewardCards.every(name => !Demo.cards[name]?.hero || Demo.cards[name].hero === r.id))
  }

  // 公共对战牌堆不含专属卡
  const duel = new DuelV2({ count: 2, ids: [13, 23], scene: 'stage' })
  assert.ok(duel.pile.every(p => !Demo.cards[p.name]?.hero))

  // 金刚神：不动明王 (+40盾 +下击20) → 金钟震荡 (10 + 40盾 + 20 = 70)
  const g1 = battle('不动明王 金钟震荡', 'stage', [13, 23])
  g1.current.ap = 6
  const [fortify, slam] = g1.current.hand
  g1.play(fortify.uid, null, 0, '')
  assert.equal(g1.current.guard, 40)
  const slamEv = g1.play(slam.uid, null, 1, '')
  assert.equal(slamEv.damage, 70)

  // 科学家：装备 2 件机械后打超频射线 (20 + 2×20 = 60)
  const g2 = battle('机械臂 迫击炮筒 超频射线', 'stage', [5, 23])
  g2.current.ap = 6
  const [arm, mortar, ray] = g2.current.hand
  g2.play(arm.uid, null, 0, '')
  g2.play(mortar.uid, null, 0, '')
  const rayEv = g2.play(ray.uid, null, 1, '')
  assert.equal(rayEv.damage, 60)

  // 屠夫：对流血目标打剔骨连劈触发额外 +20 与摸 1 牌
  const g3 = battle('剔骨连劈', 'stage', [25, 23])
  g3.players[1].effects['流血'] = 2
  const beforeHand = g3.current.hand.length
  const ev3 = g3.play(g3.current.hand[0].uid, null, 1, '')
  assert.equal(ev3.damage, 60)
  assert.equal(g3.current.hand.length, beforeHand)
})

test('燃纸公开牌名，每回合只消耗一张，回合交接后重置', () => {
  const g = practice('siege')
  const p = g.current, [first,second] = p.hand
  assert.equal(g.burnCard(first.uid).burned,first.name)
  assert.equal(p.ap,6)
  assert.equal(p.guard,10)
  assert.equal(g.burnCard(second.uid),null)
  assert.ok(p.hand.includes(second))
  g.end();g.end()
  assert.equal(g.current,p)
  assert.equal(g.burnCard(second.uid).burned,second.name)
})

test('狱行者三种封印均指明目标与牌类，回合结束解除', () => {
  for (const [i,kind] of ['攻击','回血','装备'].entries()) {
    const g = practice('siege')
    const ev = g.activate(i)
    assert.equal(ev.seal,kind)
    assert.equal(ev.target,1)
    const q = g.players[ev.target]
    assert.ok(statuses(g,q,false).some(x => x.name === '禁用'+kind+'牌'))
    g.end()
    assert.equal(g.current,q)
    const card = { name:['斧头','草莓','水屏障'][i], uid:g.uid++ }
    q.hand.push(card)
    q.hp--
    assert.equal(g.reason(card),kind+'已封印')
    assert.ok(g.burnCard(card.uid))
    g.end()
    assert.equal(q.seal,null)
  }
})

test('蝗灾和细菌施放时没有治疗，后续结算保留来源和时长', () => {
  const g = practice('siege')
  for (const name of ['蝗灾','细菌']) {
    const ev = play(g,name)
    assert.equal(ev.before[1],ev.after[1])
    assert.equal(g.players[1].effects[name],3)
  }
  g.end()
  const tick = g.pulses.at(-1)
  assert.deepEqual(tick.tickCards,['蝗灾','细菌'])
  assert.equal(tick.after[1]-tick.before[1],-20)
  assert.equal(g.current.effects.蝗灾,2)
})

test('金刚神 200 生命，选牌预估、穿盾、抵挡、反甲与治疗使用相同的十倍单位', () => {
  const g = battle('龙卷风 草莓', 'stage', [5,13])
  const [p,q] = g.players
  assert.deepEqual([p.hp,q.hp,q.max], [160,200,200])
  q.gear.shield = { name:'护盾', hp:30, uid:g.uid++ }
  q.guard = 10
  const plan = g.attackPlan(p.hand[0], null, p, q)
  assert.equal(plan.damage,50)
  assert.deepEqual(g.defensePlan(q,plan), {armorSpent:30,guardSpent:10,loss:10,prevented:40})
  assert.equal(g.defensePlan(q,{...plan,piercing:true}).loss,50)
  assert.deepEqual([q.gear.shield.hp,q.guard], [30,10])
  const event = play(g,'龙卷风',1)
  assert.deepEqual([event.prevented, q.hp, p.hp, q.guard], [40,190,145,0])
  p.hp = 125
  play(g,'草莓')
  assert.equal(p.hp,145)
})

test('武器与强化数值放大，墨力消耗、额外摸牌和屏障次数不放大', () => {
  const g = battle('长矛 水屏障 再摸两张')
  const p = g.current
  assert.equal(cardDef({name:'护盾',upgrade:'sharp'}).value,50)
  play(g,'长矛')
  assert.deepEqual([g.bonus(p),p.ap], [10,14])
  play(g,'水屏障')
  assert.deepEqual([p.gear.shield.hp,p.gear.shield.uses,p.ap], [30,3,13])
  play(g,'再摸两张')
  assert.equal(p.hand.length,2)
})

test('旧对局只换算一次，保留存档的回合数、负血、待结算伤害和装备次数', () => {
  const data = JSON.parse(JSON.stringify(battle('菜刀','stage',[13,23])))
  data.version = 20
  const [p,q] = data.players
  Object.assign(p,{hp:22,max:22,guard:3,cage:0})
  p.gear.shield = {name:'水屏障',hp:3,uses:2}
  Object.assign(q,{hp:-1.5,max:16,guard:0,cage:3})
  data.pending = {damage:5.8, before:[22,4.3], combos:[{bonus:3}]}
  const g = DuelV2.restore(data)
  assert.deepEqual([g.current.hp,g.current.max,g.current.guard,g.players[1].hp,g.players[1].cage],[200,200,30,-15,30])
  assert.deepEqual(g.current.gear.shield, {name:'水屏障',hp:30,uses:2})
  assert.deepEqual(g.pending, {damage:58, before:[220,43], combos:[{bonus:30}]})
  const next = DuelV2.restore(JSON.parse(JSON.stringify(g)))
  assert.equal(next.current.max,200)
  assert.equal(next.round,data.round)
  assert.equal(next.pending.damage,58)
})

test('流血播报取实际剩余时长，仙人掌为两回合，屠夫冷兵器为三回合', () => {
  const g = battle('仙人掌 菜刀 仙人掌', 'sea', [25,5])
  for (const [name, turns] of [['仙人掌',2],['菜刀',3],['仙人掌',3]]) {
    const event = play(g,name,1)
    assert.equal(event.bleedTurns,turns)
    assert.equal(event.bleedTurns,g.players[1].effects.流血)
  }
})
