import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { Demo } from '../src/data.js'
import { callNames, bundledCall, createAnnouncer } from '../src/announcer.js'

test('每张牌、招式和回合效果都有可离线播放的语音', () => {
  const names = [...Object.keys(Demo.cards),
    ...'隐身 偷牌 封印攻击 封印回血 封印装备 星轨爆发 燃纸 暗置盖牌 烈焰引爆 兽潮连击 水电感应 机械超频 沉睡 流血 幽冥渡口 焚天炼狱 回合结算 抵消'.split(' ')]
  for (const name of names) {
    const key = bundledCall(name)
    assert.ok(key,name)
    assert.ok(statSync(new URL('../assets/audio/'+key+'.mp3',import.meta.url)).size>1500,name)
  }
})

test('语音不泄露暗置牌，触发后按顺序读招，封印说出禁用牌类', () => {
  assert.deepEqual(callNames({skill:'trap',card:'老鼠夹'}),['暗置盖牌'])
  assert.deepEqual(callNames({card:'菜刀',trap:'老鼠夹'}),['菜刀','老鼠夹'])
  assert.deepEqual(callNames({card:'燃烧弹',combos:[{title:'烈焰引爆'}]}),['燃烧弹','烈焰引爆'])
  assert.deepEqual(callNames({skill:'craft',card:'CPU',overclock:['CPU','机械臂']}),['CPU','机械超频'])
  assert.deepEqual(callNames({skill:'craft',card:'长矛'}),['制造装备','长矛'])
  assert.deepEqual(callNames({skill:'seal',seal:'回血'}),['封印回血'])
  assert.deepEqual(callNames({tick:'回合结算',tickCards:['细菌']}),['细菌'])
  assert.deepEqual(callNames({skill:'burn',burned:'老鼠夹'}),['燃纸'])
})

test('关掉报招后取消播放中和解码中的报牌', async t => {
  globalThis.document = {hidden:false}
  t.after(()=>delete globalThis.document)
  const voice = createAnnouncer()
  let starts=0,stops=0
  const ctx = {
    currentTime:1,
    createGain:()=>({gain:{},connect(){}}),
    createBufferSource:()=>({playbackRate:{},connect:g=>g,start(){starts++},stop(){stops++}})
  }
  const say = () => voice.play({card:'菜刀'},ctx,async()=>({}),650)
  say()
  voice.enabled(false)
  await Promise.resolve()
  assert.equal(starts,0)
  assert.equal(say(),false)
  voice.enabled(true)
  say()
  await Promise.resolve()
  assert.equal(starts,1)
  voice.enabled(false)
  assert.equal(stops,1)
})

test('只调用本地普通话声线，语音包出错时回退到内置提示', async t => {
  globalThis.document = {hidden:false}
  const spoken = [], played = []
  const local = {lang:'zh-CN', localService:true}
  globalThis.SpeechSynthesisUtterance = class {constructor(text){ this.text=text }}
  globalThis.speechSynthesis = {
    getVoices:()=>[{lang:'zh-CN',localService:false},local],
    speak:u=>spoken.push(u), cancel(){}
  }
  t.after(()=>{
    delete globalThis.speechSynthesis
    delete globalThis.SpeechSynthesisUtterance
    delete globalThis.document
  })
  const announcer = createAnnouncer()
  const say = () => announcer.play({card:'水屏障'},{currentTime:0},async key=>{played.push(key);return null},500)
  say()
  assert.equal(spoken[0].text,'水屏障')
  assert.equal(spoken[0].voice,local)
  spoken[0].onerror()
  assert.deepEqual(played,[bundledCall('防御')])
  say()
  announcer.enabled(false)
  spoken[1].onerror()
  assert.equal(played.length,1)
})
