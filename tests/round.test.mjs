import { test } from 'node:test'
import assert from 'node:assert/strict'
import { practice, practiceStep } from '../src/guide.js'
import { projectMove } from '../src/forecast.js'
import { DuelV2, isAttack } from '../src/engine.js'
import { Demo, Realms } from '../src/data.js'
import { seatsFrom, turnSummary } from '../src/round.js'

const find = (g,name)=>g.current.hand.find(c=>c.name===name)
const cast = (g,name,side)=>g.play(find(g,name).uid,null,side,'')

test('逐张比较十个空间的攻击预演与实际扣血，蓄力和随机牌单独处理', () => {
  for (const {key} of Realms) for (const c of Object.values(Demo.cards).filter(isAttack)) {
    const g = new DuelV2({scene:key, ids:[25,13]})
    const enemy = g.players[1]
    enemy.hand = []
    enemy.gear.shield = {uid:g.uid++,name:'护盾',hp:30}
    enemy.guard = 10
    g.current.hand = [{uid:g.uid++,name:c.name}]
    g.current.ap = 10
    const snapshot = JSON.stringify(g)
    const plan = projectMove(g,g.current.hand,1)
    const label = key + '/' + c.name
    assert.ok(plan,label)
    assert.equal(JSON.stringify(g),snapshot,label)
    if (c.kind==='box') {
      assert.equal(plan.random,c.value,label)
      continue
    }
    const event = cast(g,c.name,1)
    if (event.charging) assert.equal(plan.delayed,event.damage,label)
    else {
      assert.equal(plan.hp,enemy.hp,label)
      assert.equal(plan.self,event.after[0]-event.before[0],label)
      assert.equal(plan.blocked,event.prevented || 0,label)
    }
  }
})

test('只在实际命中时播报铺垫，满血在森林治疗会记录溢出护盾',()=>{
  const game = practice('squad')
  const hit = cast(game,'燃烧弹',1)
  assert.equal(hit.number,0)
  assert.deepEqual(hit.primers,['灼热 · 接爆 +30'])
  game.players[1].traps.push({name:'烟雾弹',uid:game.uid++})
  assert.equal(cast(game,'炸弹',1).primers,undefined)
  const forest=practice('beast')
  assert.equal(cast(forest,'草莓',0).overflowShield,30)
})

test('四人首轮能逐个比较护盾，火爆预演不改变牌、记录或随机数', () => {
  const g=practice('squad'), save=JSON.stringify(g), pair=g.current.hand.slice(0,2)
  const random = Math.random
  try {
    Math.random=()=>{throw Error('预演不应使用随机数')}
    for(const [side,expected] of [[1,110],[3,100]]) {
      const plan=projectMove(g,pair,side)
      assert.equal(plan.hp,expected)
      assert.equal(plan.cost,3)
      assert.equal(plan.blocked,side===1?30:0)
      assert.equal(plan.hits[1].bonus,30)
      assert.equal(JSON.stringify(g),save)
    }
  } finally { Math.random=random }
})

test('预演每击按当下防具应对，水屏障、普通盾、超频和兽潮逐击核对', () => {
  for(const barrier of [true,false]) {
    const g=practice('beast'), p=g.current, q=g.players[1]
    p.gear.double={name:'CPU',uid:g.uid++}
    q.gear.shield=barrier ? {name:'水屏障',hp:30,uses:3,uid:g.uid++} : {name:'护盾',hp:30,uid:g.uid++}
    const combo=g.comboOptions(p.hand[0].uid)[0]
    const before=JSON.stringify(g)
    const plan=projectMove(g,combo.pieces,1)
    assert.equal(JSON.stringify(g),before)
    assert.equal(plan.cost,combo.cost)
    const events=[g.startCombo(combo.pieces.map(x=>x.uid),1),g.nextCombo(),g.nextCombo()]
    assert.deepEqual(plan.hits.map(x=>x.hp),events.map(x=>x.after[1]))
    assert.equal(q.hp,plan.hp)
  }
})

test('暗牌和圣人的手牌内容不会泄露给出牌预演', () => {
  const g=practice('blast'), q=g.players[1], pair=g.current.hand.slice(0,2)
  q.id=15
  q.traps=[{uid:g.uid++,name:'烟雾弹'}]
  q.hand=[{uid:g.uid++,name:'炸弹'}]
  const plan=projectMove(g,pair,1)
  assert.match(plan.risk,/暗牌/)
  assert.match(plan.risk,/抵消/)
  q.traps[0].name='水屏障'
  q.hand[0].name='草莓'
  assert.deepEqual(projectMove(g,pair,1),plan)
  assert.equal(plan.hp,320)
})

test('濒死会截断预演，吸收和反甲不会误计入敌方伤害', () => {
  const g=practice('blast'), pair=g.current.hand.slice(0,2)
  g.players[1].hp=10
  const plan=projectMove(g,pair,1)
  assert.equal(plan.hp,-10)
  assert.equal(plan.stopped,true)
  assert.equal(plan.hits.length,1)
  g.players[1].id=13
  g.players[1].guard=90
  const blocked=projectMove(g,pair,1)
  assert.equal(blocked.self,-30)
  assert.equal(blocked.delta,0)
  assert.equal(blocked.blocked,80)
})

test('队友先湿润再接雷电，存档后仍能明确标注助攻来源', () => {
  const g=practice('squad'), p=g.current
  assert.deepEqual(seatsFrom(g).map(p=>p.side),[0,1,2,3])
  g.startCombo(p.hand.slice(0,2).map(x=>x.uid),1)
  g.nextCombo()
  cast(g,'长矛',0)
  cast(g,'水屏障',0)
  const previous={turn:p.turn,health:g.players.map(x=>x.hp)}
  g.end()
  const labels=[]
  for(let i=0;i<6;i++){
    const result=practiceStep(g)
    if(result)labels.push(result.card)
  }
  assert.deepEqual(labels,['手榴弹','食人鱼','斧头'])
  assert.equal(g.active,0)
  assert.equal(g.round,2)
  assert.equal(turnSummary(g,0,previous),'你 −4　幽冥王 −30')
  const h=DuelV2.restore(JSON.parse(JSON.stringify(g)))
  assert.equal(projectMove(h,[find(h,'雷电')],1).assist,2)
  const hit=cast(h,'雷电',1)
  assert.equal(hit.combos[0].assist,2)
  assert.equal(hit.number,-90)
  assert.ok(hit.reactions.includes('幽冥王助攻'))
})

test('自身接电不冒领队友助攻，恢复溢出与延迟、随机攻击分别标记',()=>{
  const g=practice('shock')
  cast(g,'食人鱼',1)
  const attack=projectMove(g,[find(g,'雷电')],1)
  assert.equal(attack.assist,undefined)
  assert.equal(attack.piercing,true)
  const f=practice('beast')
  const fruit=projectMove(f,[find(f,'草莓')],0)
  assert.equal(fruit.guard,30)
  assert.equal(fruit.delta,0)
  const m=practice('meteor')
  assert.ok(projectMove(m,[find(m,'行星撞地球')],1).delayed)
  m.current.hand.push({uid:m.uid++,name:'潘多拉魔盒'})
  assert.equal(projectMove(m,[find(m,'潘多拉魔盒')],1).random,40)
})
