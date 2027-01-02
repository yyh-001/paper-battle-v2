/* 纸上风云 Web Audio 音乐与音效系统（读取提取后的 assets/audio/*.mp3） */
import { Demo } from './data.js'
import { createAnnouncer } from './announcer.js'

export const cues = [
  { name:'club', color:'#a62e1c', duration:1540, impact:.635 },
  { name:'meteor', color:'#ae2b14', duration:2720, impact:.56 },
  { name:'flame', color:'#cf4b1a', duration:2050, impact:.4, hold:570 },
  { name:'water', color:'#287ba9', duration:2250, impact:.42, hold:610 },
  { name:'berry', color:'#b92f32', duration:880, impact:.5 },
  { name:'bolt', color:'#c38a13', duration:1430, impact:.29 },
  { name:'cleaver', color:'#852c1d', duration:790, impact:.56 },
  { name:'duck', color:'#bb7824', duration:960, impact:.54 },
  { name:'axe', color:'#7b3033', duration:1030, impact:.57 },
  { name:'worm', color:'#607927', duration:1150, impact:.74 },
  { name:'draw', color:'#795099', duration:2150, impact:.44, hold:600 },
  { name:'shield', color:'#41627e', duration:2000, impact:.4, hold:560 },
  { name:'spear', sound:'place', color:'#a97724', duration:2050, impact:.4, hold:570 },
  { name:'hammer', color:'#694336', duration:1040, impact:.6 },
  { name:'pineapple', color:'#a77a1a', duration:1000, impact:.5 },
  { name:'tornado', color:'#5c5144', duration:1910, impact:.59 },
  { name:'shift', color:'#27bfcf', duration:2040, impact:.37 },
  { name:'cpu', sound:'draw', duration:2050, impact:.4, hold:570, color:'#fce7a5' },
  { name:'mortar', sound:'shield', duration:2050, impact:.4, hold:570, color:'#fce7a5' },
  { name:'sleep', sound:'shift', duration:2150, impact:.39, hold:530, color:'#fce7a5' },
  { name:'copy', sound:'draw', duration:2050, impact:.4, hold:560, color:'#fce7a5' },
  { name:'ship', sound:'shift', duration:2140, impact:.37, color:'#fce7a5' },
  { name:'medical', sound:'water', duration:2000, impact:.39, hold:450, color:'#fce7a5' },
  { name:'aid', sound:'splash', duration:2000, impact:.39, hold:450, color:'#fce7a5' },
  { name:'wild', sound:'shift', duration:2050, impact:.4, hold:560, color:'#fce7a5' },
  { name:'magnet', sound:'guard', duration:2200, impact:.39, hold:540, color:'#fce7a5' },
  { name:'cage', sound:'shield', duration:2100, impact:.4, hold:590, color:'#fce7a5' },
  { name:'cosmic', sound:'flame', duration:2150, impact:.4, hold:600, color:'#fce7a5' }
]

for (const c of Object.values(Demo.cards)) {
  if (c.art < 0 || cues[c.art]) continue
  const attack = c.type === '攻击'
  const heal = c.type === '补血' || ['medics', 'regen'].includes(c.kind)
  const sound = attack ? (c.family === '生物' ? 'worm' : c.family === '冷兵器' ? 'axe' : c.value >= 50 ? 'meteor' : 'bolt') :
    heal ? 'water' : c.slot ? 'shield' : c.kind === 'acid' ? 'splash' : 'shift'
  cues[c.art] = {
    name: 'art' + c.art, attack, heal, sound,
    color: attack ? '#e76124' : '#92dbdb',
    duration: attack ? 1350 : 1800, impact: attack ? .55 : .4, hold: attack ? 0 : 480
  }
}

export function createBattleAudio() {
  const buffers = new Map()
  const stems = new Map()
  const playing = new Set()
  let ctx, musicBus, fxBus
  const announcer = createAnnouncer()
  let requested = ''
  let sound = false
  let volume = .34
  let revision = 0

  function unlock() {
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return
      ctx = new Context()
      musicBus = ctx.createGain()
      fxBus = ctx.createGain()
      musicBus.connect(ctx.destination)
      fxBus.connect(ctx.destination)
      fxBus.gain.value = .78
      musicBus.gain.value = volume
      for (const cue of cues) if (cue) decode(cue.sound || cue.name)
      for (const s of ['place', 'slide', 'guard', 'splash']) decode(s)
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
  }

  function decode(name) {
    if (!buffers.has(name)) {
      const path = 'assets/audio/' + name + '.mp3'
      const task = fetch(globalThis.paperAssets?.[path] || path)
        .then(r => r.ok ? r.arrayBuffer() : null)
        .then(bytes => bytes ? ctx.decodeAudioData(bytes) : null)
        .catch(() => { buffers.delete(name); return null })
      buffers.set(name, task)
    }
    return buffers.get(name)
  }

  function fade(gain, target, duration, at) {
    gain.cancelScheduledValues(at)
    gain.setValueAtTime(gain.value, at)
    gain.linearRampToValueAtTime(target, at + duration)
  }

  async function switchScore(next) {
    if (!ctx || requested === next) return
    requested = next
    const buffer = next ? await decode(next) : null
    if (requested !== next || document.hidden) return
    if (next && !buffer) { requested = ''; return }
    const now = ctx.currentTime
    const crossfade = next ? 1.55 : .36
    for (const [key, track] of stems) {
      fade(track.gain.gain, 0, crossfade, now)
      track.source.stop(now + crossfade + .04)
      stems.delete(key)
    }
    if (!next) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const gain = ctx.createGain()
    gain.gain.value = 0
    source.connect(gain).connect(musicBus)
    fade(gain.gain, 1, crossfade, now)
    source.start(now)
    stems.set(next, { source, gain })
  }

  function stopCue() {
    revision++
    announcer.cancel()
    if (!ctx) return
    musicBus.gain.cancelScheduledValues(ctx.currentTime)
    musicBus.gain.setTargetAtTime(volume, ctx.currentTime, .1)
    for (const source of playing) { try { source.stop() } catch {} }
    playing.clear()
  }

  function update(prefs, stage) {
    sound = prefs.sound
    announcer.enabled(sound && prefs.voice)
    const before = volume
    volume = (prefs.musicLevel ?? 38) / 100
    if (!ctx) return
    if (document.hidden) { ctx.suspend().catch(() => {}); return }
    if (!sound) stopCue()
    fxBus.gain.setTargetAtTime(sound ? (prefs.fxLevel ?? 78) / 100 : 0, ctx.currentTime, .035)
    if (volume !== before) {
      musicBus.gain.cancelScheduledValues(ctx.currentTime)
      musicBus.gain.setTargetAtTime(volume, ctx.currentTime, .05)
    }
    switchScore(prefs.music ? stage : '')
  }

  async function cue(cueObj, ev, side) {
    if (!ctx || !sound || document.hidden) return
    const generation = ++revision
    const barrier = ev.barrier
    const speaking = announcer.play(ev,ctx,decode,cueObj.duration*cueObj.impact)
    const start = ctx.currentTime
    const contact = cueObj.duration * cueObj.impact / 1000
    const launched = !ev.charging && !ev.negated && !ev.tick
    const explosive = launched && ['炸弹','手榴弹','水雷'].includes(ev.card)
    const flask = launched && ev.card === '燃烧弹'
    const sample = explosive ? 'meteor' : flask ? 'flame' : cueObj.sound || cueObj.name
    // Align the loud transient in the recording with the visible impact.
    const peak = explosive ? 1.50 : flask ? .60 : sample === 'bolt' ? .44 : 0
    const layers = ev.tick ? [] : [[sample, peak ? Math.max(0,contact-peak) : 0, speaking ? .53 : .9, fxBus, Math.max(0,peak-contact)]]
    if (barrier) layers.push([barrier === '水屏障' ? 'splash' : 'guard', contact, speaking ? .44 : .68, fxBus])
    if (launched && barrier !== '水屏障' && (ev.card === '水雷' || ev.combos?.some(c=>c.key==='shock'))) {
      layers.push(['splash', Math.max(0,contact-.2), speaking ? .36 : .56, fxBus])
    }
    musicBus.gain.cancelScheduledValues(start)
    musicBus.gain.setTargetAtTime(volume * (speaking ? .30 : .56), start, .045)
    musicBus.gain.setTargetAtTime(volume, start + cueObj.duration / 1000, .28)
    await Promise.all(layers.map(async ([name, delay, level, bus, offset=0]) => {
      const buffer = await decode(name)
      if (!buffer || revision !== generation) return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const gain = ctx.createGain()
      gain.gain.value = level
      source.connect(gain)
      if (ctx.createStereoPanner) {
        const pan = ctx.createStereoPanner()
        pan.pan.value = side === 1 ? .18 : -.18
        gain.connect(pan).connect(bus)
      } else gain.connect(bus)
      source.onended = () => playing.delete(source)
      playing.add(source)
      source.start(Math.max(ctx.currentTime, start + delay), offset)
    }))
  }

  async function paper(name) {
    if (!ctx || !sound || document.hidden) return
    const buffer = await decode(name)
    if (!buffer || !sound || document.hidden) return
    const src = ctx.createBufferSource()
    const gain = ctx.createGain()
    gain.gain.value = name === 'slide' ? .28 : .18
    src.buffer = buffer
    src.connect(gain).connect(fxBus)
    src.onended = () => playing.delete(src)
    playing.add(src)
    src.start()
  }

  function visibility(prefs, stage) {
    if (document.hidden) {
      stopCue()
      if (ctx) ctx.suspend().catch(() => {})
    } else if (ctx) {
      unlock()
      requested = stems.keys().next().value || ''
      update(prefs, stage)
    }
  }
  return { unlock, paper, update, cue, stopCue, visibility }
}

export function battleStage(duel) {
  if (!duel || duel.phase === 'over') return ''
  const alive = duel.players.filter(p => !p.dead)
  if (!alive.length) return ''
  const ratio = Math.min(...alive.map(p => p.hp / p.max))
  if (ratio <= .25 || alive.some(p => p.bossInfo && p.enraged)) return 'danger'
  if (ratio <= .55 || duel.round >= 5) return 'siege'
  return duel.engaged ? 'duel' : 'meditate'
}
