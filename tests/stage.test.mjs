import { test } from 'node:test'
import assert from 'node:assert/strict'
import { practice } from '../src/guide.js'
import { motionTime } from '../src/stage.js'

test('命中前时间正常，命中后短暂停留，掉帧时也能继续收招', () => {
  const at = 810, hold = 80
  const times = [0,800,810,829,842,882,922,942,1740]
  assert.deepEqual(times.map(ms => motionTime(ms,at,hold)), [0,800,810,829,842,842,842,862,1660])
  assert.deepEqual(times.map(ms => motionTime(ms,at,0)), times)
})

test('连招累计只计敌方扣血，防具吸收、暗置抵消和反击分别处理', () => {
  for (const [defense,first,total] of [['护盾',0,40],['烟雾弹',0,30],['老鼠夹',20,80]]) {
    const game = practice('blast')
    const defender = game.players[1]
    const start = defender.hp
    if (defense === '护盾') defender.guard = 40
    else defender.traps.push({name:defense, uid:game.uid++})
    const event = game.startCombo(game.current.hand.slice(0,2).map(p => p.uid),1)
    assert.equal(event.chain.loss,first,defense)
    assert.equal(start - defender.hp, first, defense)
    const last = game.nextCombo()
    assert.equal(last.chain.loss,total,defense)
    assert.equal(start - defender.hp,total,defense)
    assert.equal(game.volley,null)
  }
})
