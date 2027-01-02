// Short calls live in the offline package. Never expose a hidden trap's name.
const takes = {
  毛毛虫:0, 老鼠夹:1, 菜刀:2, 藤鞭:3, 火棒:4, 食人鱼:5, 仙人掌:6,
  手枪:7, 火铳:8, 野猪:9, 刺刀:10, 锯刀:11, 猎犬:13,
  鳄鱼:14, 光线:15, 步枪:16, 穿甲弹:17, 手榴弹:18, 燃烧弹:20, 鲨鱼:21, 狼牙棒:22,
  斧头:23, 黑猩猩:25, 暴风雨:26, 喷火枪:27, 炸弹:28, 水雷:29, 重型机关枪:31,
  雷电:32, 鲸鱼:33, 火箭炮:34, 加农炮:35, 排炮:36, 轰炸机:38, 龙卷风:39,
  电磁炮:40, 行星撞地球:42, 高爆破原子弹:43, 洲际导弹:44, 恒星大爆炸:45, 拦截导弹:46, 无法抵挡一击:47,
  草莓:49, 卷心菜:50, 菠萝:51, 巧克力:52, 枸杞:53, 鸡:54, 香槟酒:55,
  烤鸭:56, 兰姆糕:57, 守卫:58, 骆驼:59, 护盾:60, 水盔甲:61, 碉堡:62, 坦克:63, 护卫舰:64,
  万年龟壳:65, 绝对防御:66, 电子屏障:68, 长矛:69, 利剑:70, 火炎剑:71, 宇宙之刃:72, CPU:73, 机械臂:75, 强力磁铁:76,
  青霉素:77, 再摸两张:78, 烟雾弹:79, 酸雨:80, 梦游:81, 麻醉剂:82, 细菌:83, 蝗灾:84, 囚笼:85, 祭品:86,
  医疗队:87, 飞船:88, 空间转换:89, 模仿术:90, 科技卡:91, 医疗箱:92, 急救箱:93,
  隐身:96, 偷牌:97, 封印攻击:98, 封印回血:99, 封印装备:100, 星轨爆发:101, 燃纸:102,
  暗置盖牌:103, 烈焰引爆:104, 沉睡:108, 幽冥渡口:109, 焚天炼狱:110, 流血:111, 回合结算:112,
  制造装备:95, 兽潮连击:105, 水电感应:106, 机械超频:107,
  抵消:113, 开火:120, 爆破:122, 重击:123, 补给:125, 出击:126,
  防御:127, 装备:130, 法术:134
}
// Prefer an installed Mandarin reader for difficult pronunciations. Where
// none is present, these actions have an intelligible, bundled category cue.
const actions = {
  "流星锤": "重击",
  "铁锤": "重击",
  "高射机枪": "开火",
  "榴霰弹": "爆破",
  "地毯式轰炸": "爆破",
  "元气弹": "出击",
  "潘多拉魔盒": "法术",
  "水屏障": "防御",
  "迫击炮筒": "装备",
  "彗星一现": "补给",
  "血祭斩": "重击",
  "嗜血狂潮": "重击",
  "超频射线": "开火",
  "蓝图重构": "法术",
  "暗影背刺": "重击",
  "幽冥诡计": "法术",
  "金钟震荡": "重击",
  "不动明王": "防御",
  "以德服人": "出击",
  "圣光反震": "防御",
  "潮汐破浪": "出击",
  "万象归流": "法术",
  "时停连斩": "出击",
  "时间回溯": "法术",
  "炼狱焚城": "爆破",
  "魔焰汲取": "法术",
  "超新星坠": "爆破",
  "星轨充能": "补给",
  "剔骨连劈": "重击",
  "血肉盛宴": "重击",
  "电浆脉冲": "开火",
  "引力护场": "防御",
  "狱火拷问": "爆破",
  "镇狱锁链": "法术",
  "顺手牵羊": "出击",
  "黑市赃物": "补给"
}
export function callNames(ev) {
  if (ev.skill === 'trap') return ['暗置盖牌']
  if (ev.seal) return ['封印'+ev.seal]
  if (ev.skill === 'burn') return ['燃纸']
  if (ev.skill === 'craft' && !ev.overclock) return ['制造装备', ev.card].filter(Boolean)
  if (ev.tick) return [ev.tickCards?.length===1 ? ev.tickCards[0] : ev.tick]
  const primary = ev.card || ({hide:'隐身',boost:'星轨爆发',steal:'偷牌'})[ev.skill]
  const answer = ev.trap || (ev.reduced ? '抵消' : ev.overclock ? '机械超频' :
    !ev.charging && !ev.negated && ev.combos?.[0]?.title)
  return [primary,answer].filter(Boolean)
}
export function bundledCall(name) {
  const id = takes[actions[name] || name]
  return id == null ? null : 'call'+id
}

export function createAnnouncer() {
  let active = true, ticket = 0, utterance, pending
  const sources = new Set()
  const synth = globalThis.speechSynthesis
  synth?.getVoices()
  function cancel() {
    ticket++
    clearTimeout(pending)
    if (utterance) { utterance = null; synth?.cancel() }
    for (const src of sources) { try {src.stop()} catch {} }
    sources.clear()
  }
  function enabled(value) {
    if (!value && active) cancel()
    active = value
  }
  function play(ev,ctx,decode,impact) {
    cancel()
    if (!active) return false
    const gen = ticket
    const list = callNames(ev)
    if (!list.length) return false
    const start = ctx.currentTime
    async function speak(i) {
      const name = list[i]
      if (!name || gen !== ticket || document.hidden) return
      const valid = () => gen===ticket && !document.hidden && active
      const next = () => {
        if (valid() && list[i+1]) pending = setTimeout(()=>speak(i+1),Math.max(65,impact-(ctx.currentTime-start)*1000))
      }
      const clip = async () => {
        const key = bundledCall(name)
        if (!key) return next()
        const buffer = await decode(key)
        if (!valid()) return
        if (!buffer) return next()
        const src = ctx.createBufferSource(), gain = ctx.createGain()
        src.buffer = buffer
        gain.gain.value = .95
        src.playbackRate.value = list.length > 1 ? 1.09 : 1.02
        src.connect(gain).connect(ctx.destination)
        sources.add(src)
        src.onended = () => { sources.delete(src); next() }
        src.start()
      }
      const cn = actions[name] && synth?.getVoices().find(v=>v.localService && /^(zh[-_](CN|Hans)|cmn)/i.test(v.lang))
      if (cn && globalThis.SpeechSynthesisUtterance) {
        const u = utterance = new SpeechSynthesisUtterance(name)
        u.voice = cn; u.lang = cn.lang; u.rate = 1.1
        // Some installed voices can be listed while their language packs are unavailable.
        function finish(fallback) {
          if (utterance!==u) return
          clearTimeout(pending)
          utterance = null
          if (fallback) { synth.cancel(); clip() } else next()
        }
        u.onstart = () => { if (utterance===u) clearTimeout(pending) }
        u.onend = () => finish(false)
        u.onerror = () => finish(true)
        pending = setTimeout(()=>finish(true),480)
        try { synth.speak(u) } catch { finish(true) }
      } else await clip()
    }
    speak(0)
    return true
  }
  return {play,enabled,cancel}
}
