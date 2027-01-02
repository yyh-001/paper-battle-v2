/* 纸上风云 · 战斗、远征与交互 */
import { stateLabel, orderSlots, slotName, gearSummary } from './readout.js'
import { tracePartners, showChain, trackActors, motionTime } from './stage.js'
import { frameStrike, receiveStrike } from './direction.js'
import { projectMove, projectedText, previewBar } from './forecast.js'
import { orderLine, nextName, noteAction, turnSummary, reportRows, markDrawn } from './round.js'
import { assemble } from './resonance.js'
import { postMove } from './dispatch.js'
import { Records, Demo, Realms, Relics, RedPenUpgrades, heroCardsFor } from './data.js'
import { practice, practiceStep, squadHint, lessons, statuses, inkHelp, cardHint, trapHelp } from './guide.js'
import { startLandscape, playReaction, stopReaction } from './scenes.js'
import { DuelV2, roleOf, cardDef, isAttack, round1, fmtNum, isMech, comboRules } from './engine.js'
import { Expedition } from './expedition.js'
import { cues, createBattleAudio, battleStage } from './audio.js'
import { createBattleEffects } from './vfx.js'
import { loadFlames } from './fire.js'
import { hitNumber } from './numbers.js'
import { createCardDragSystem } from './drag.js'
import { createNetSession } from './net.js'

const $ = id => document.getElementById(id)
const imageFor = name => {
  const path = name === 'art94' ? 'assets/shark.svg' : name === 'art95' ? 'assets/boar.svg' : 'assets/' + name + '.webp'
  return globalThis.paperAssets?.[path] || path
}
const artLabel = (id, skin = 0) => 'roster/' + String(id).padStart(2, '0') + '-' + skin
const realmOf = key => Realms.find(x => x.key === key) || Realms[0]
const sceneImage = key => imageFor('scenes/' + key)

const icons = {
  guard:'<path d="M12 2 3.5 5.5V11Q4 18 12 22Q20 18 20.5 11V5.5Z"/><path d="m8 11 3 3 5-6"/>',
  skill:'<path d="M3 12L12 3L21 12L12 21ZM12 1V6M12 18V23M1 12H6M18 12H23"/><path fill="currentColor" d="M12 8L15 12L12 16L9 12Z"/>',
  world:'<path d="M1 19L9 5L14 13L17 8L23 19ZM6 11L9 13L11 9M13 19L15 16"/><circle cx="16" cy="4" r="1.7"/>',
  book:'<path d="M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6V21M5 9L9 10M15 10L19 9M5 13L9 14M15 14L19 13"/>',
  log:'<path d="M5 3H19Q22 3 22 6V8H18M18 6Q18 3 20 3M18 6V18Q18 21 15 21H4Q2 21 2 18V16H14V18Q14 21 16 21M5 16V3M8 8H14M8 12H13"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9A3 3 0 1 1 13 12Q12 12.5 12 14M12 17V17.2"/>',
  back:'<path d="M3 10A9 9 0 1 1 5.5 18M3 4V10H9"/>',
  hand:'<g transform="rotate(-23 8 13)"><rect x="3" y="5" width="11" height="15" rx="1"/></g><path d="M9 4L17 4L17 18L16 18M17 5L22 7L19 20L15 19"/>',
  attack:'<path fill="currentColor" d="M8 14L18 3L22 2L21 6L11 16ZM10 7L6 3L2 2L3 6L7 10M14 14L20 21M5 12L12 19M8.5 15.5L3 21M18 12L12 19M2 19.5L4.5 22M19 22L22 19"/>',
  heart:'<path fill="currentColor" stroke="none" d="M12 22C9 19 1 14 1 8A5.8 5.8 0 0 1 12 5.5A5.8 5.8 0 0 1 23 8C23 14 15 19 12 22Z"/>',
  next:'<path d="M5 5L12 12L5 19M12 5L19 12L12 19"/>',
  speech:'<path d="M3 4H21V17H12L7 21V17H3Z M7 10V11 M10.4 7V14 M13.8 8.5V12.5 M17 10V11"/>',
  volume:'<path d="M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q24 12 19 18"/>',
  mute:'<path d="M3 9H7L12 5V19L7 15H3ZM16 9L22 15M16 15L22 9"/>',
  close:'<path d="M5 5L19 19M5 19L19 5"/>'
}
const icon = k => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[k] || ''}</svg>`
const action = (key, label, ic = '', cls = '', extra = '') => `<button class="${cls}" data-act="${key}" ${extra}>${ic ? icon(ic) : ''}${label}</button>`

// 立绘去白底缓存
const figureCache = new Map()
function standee(id) {
  const art = artLabel(id, 0)
  if (!figureCache.has(art)) {
    const image = new Image()
    image.src = imageFor(art)
    const promise = image.decode().then(() => {
      const body = document.createElement('canvas')
      const h = body.height = Math.min(image.naturalHeight, 720)
      const w = body.width = Math.round(h * image.naturalWidth / image.naturalHeight)
      const ctx = body.getContext('2d')
      ctx.drawImage(image, 0, 0, w, h)
      const layer = ctx.getImageData(0, 0, w, h), data = layer.data
      const queue = new Int32Array(w * h), paper = new Uint8Array(w * h)
      let count = 0
      function visit(i) {
        if (paper[i]) return
        const j = 4 * i, min = Math.min(data[j], data[j + 1], data[j + 2])
        if (min < 200) return
        paper[i] = 1; queue[count++] = i; data[j + 3] = Math.max(0, (233 - min) * 6)
      }
      for (let i = 0; i < w; i++) { visit(i); visit(i + w * (h - 1)) }
      for (let i = 0; i < h; i++) { visit(w * i); visit(w * i + w - 1) }
      for (let i = 0; i < count; i++) {
        const n = queue[i]
        if (n >= w) visit(n - w)
        if (n < w * (h - 1)) visit(n + w)
        if (n % w) visit(n - 1)
        if (n % w < w - 1) visit(n + 1)
      }
      // White negative spaces between a sleeve and the body may not touch the outer edge.
      // Preserve tiny highlights such as eyes, metal trim and reflections.
      if (id === 13) for(let i=w;i<w*(h-1);i++) {
        const j=i*4
        if(paper[i] || Math.min(data[j],data[j+1],data[j+2])<248) continue
        const start=count
        visit(i)
        for(let k=start;k<count;k++) {
          const n=queue[k]
          if(n>=w) visit(n-w)
          if(n<w*(h-1)) visit(n+w)
          if(n%w) visit(n-1)
          if(n%w<w-1) visit(n+1)
        }
        if(count-start<w*h*.0015) for(let k=start;k<count;k++) data[queue[k]*4+3]=255
      }
      ctx.putImageData(layer, 0, 0)
      return new Promise(resolve => body.toBlob(blob => resolve(URL.createObjectURL(blob))))
    }).catch(() => imageFor(art))
    figureCache.set(art, promise)
  }
  return figureCache.get(art)
}
function figure(id, right = false) {
  const reversed = [23, 18].includes(id) !== right
  return `<img class="figure${reversed ? ' flip' : ''}" data-figure="${id}" draggable="false" alt="${Records.characters[id - 1]?.name || ''}">`
}
function mountFigures(parent) {
  for (const node of parent.querySelectorAll('[data-figure]')) {
    if (node.hasAttribute('src')) continue
    const id = Number(node.dataset.figure)
    standee(id).then(url => { if (node.isConnected && url) node.src = url })
  }
}

// 存档与设置
const storageKey = 'paper-battle.v20'
let lastTurn = null
let recent = [], overwritingHand = true
const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const save = (k, obj) => { try { localStorage.setItem(k, JSON.stringify(obj)) } catch {} }

const playRate = 0.96
let prefs = { music: true, sound: true, voice: true, motion: true, ...read('paper-prefs-v2') }
let expedition = Expedition.load()
let game = (() => {
  const saved = read(storageKey)
  if ([20,25].includes(saved?.version)) {
    try { return DuelV2.restore(saved) } catch {}
  }
  return practice('blast')
})()

const battleAudio = createBattleAudio()
const battleEffects = createBattleEffects($('battleFx'), imageFor)
const modal = $('modal')
const net = createNetSession()
loadFlames(imageFor)
const terrain = startLandscape($('weather'), motionOn, $('hearth'))
let lastMove = null, lastGame = null

let netState = { active: false, role: null, mySeat: 0, roomCode: '', inviteUrl: '', status: '未联机', ping: null }
const mySeat = () => netState.active ? netState.mySeat : 0
const isMyTurn = () => game.active === mySeat()
const isMyDecision = () => game.actor === mySeat()
const displaySlot = side => (netState.active && game.players.length === 2) ? (side === mySeat() ? 0 : 1) : side

function pingBadge() {
  if (!netState.active || !net.isOpen()) return ''
  const ms = netState.ping
  if (ms == null) return ' · 测速中'
  if (ms < 0) return ' · 🔴超时'
  const dot = ms < 80 ? '🟢' : ms < 200 ? '🟡' : '🔴'
  return ` · ${dot}${ms}ms`
}

function updatePingUI(ms) {
  netState.ping = ms
  const btn = $('nav')?.querySelector('[data-act="pvp"] span')
  if (btn && netState.active) btn.textContent = '🌐 联机' + pingBadge()
  const modalPing = $('pvpPingLive')
  if (modalPing) modalPing.textContent = pingBadge().replace(/^ · /, '') || '测速中'
}

function syncToPeer(event = null) {
  if (netState.active && netState.role === 'host') {
    net.send({ type: 'state', state: JSON.parse(JSON.stringify(game)), event })
  }
}

function sendGuestAction(payload) {
  if (netState.active && netState.role === 'guest') {
    net.send({ type: 'action', ...payload })
    return true
  }
  return false
}

let draftRetryTimer = null
function stopDraftRetry() {
  clearInterval(draftRetryTimer)
  draftRetryTimer = null
}

function handlePeerMessage(msg) {
  if (!msg || typeof msg !== 'object') return
  if (netState.role === 'guest' && msg.type === 'draft') {
    stopDraftRetry()
    draftState = { context: 'pvp', options: msg.options, rerolls: 0, scene: msg.scene, lockedHero: null }
    openDraftPanel()
  } else if (netState.role === 'host' && msg.type === 'draftPick') {
    pvpDraft.guestHero = msg.heroId
    if (game.mode === 'pvp' && !draftState) {
      // 已经开局但访客可能漏掉了初始 state，立刻补发一次！
      syncToPeer(null)
    } else {
      tryStartPvpAfterDraft()
    }
  } else if (netState.role === 'host' && msg.type === 'needSync') {
    if (draftState) net.send({ type: 'draft', options: pvpDraft.guestOpts || drawThreeHeroes(), scene: pvpDraft.scene })
    else syncToPeer(null)
  } else if (netState.role === 'guest' && msg.type === 'state') {
    stopDraftRetry()
    draftState = null
    game = DuelV2.restore(msg.state)
    if (modal.open && ['pvp', 'draft', 'choices', 'target', 'proxy', 'skill', 'combo'].includes(mode)) {
      modal.close(); mode = ''
    }
    advance(msg.event || null, true)
  } else if (netState.role === 'host' && msg.type === 'action') {
    // 校验是否为客机回合或客机决策阶段
    if (game.actor !== 1 || (game.volley && game.phase === 'play')) return
    let ev = null
    if (msg.kind === 'combo') ev = game.startCombo(msg.ids, msg.side)
    else if (msg.kind === 'play') ev = game.play(msg.uid, msg.as ?? null, msg.side, msg.slot)
    else if (msg.kind === 'trap') ev = game.setTrap(msg.uid)
    else if (msg.kind === 'burn') ev = game.burnCard(msg.uid)
    else if (msg.kind === 'skill') ev = game.activate(msg.index)
    else if (msg.kind === 'counter') ev = game.counter(msg.uid)
    else if (msg.kind === 'retain') game.retain(msg.slot)
    else if (msg.kind === 'rescue') ev = game.saveLife(msg.uid, msg.name)
    else if (msg.kind === 'giveup') game.concede()
    else if (msg.kind === 'choose') game.choose(msg.ids)
    else if (msg.kind === 'end') game.end()
    advance(ev)
  }
}

let comboIndex = -1
let selected = null, flash = null, timer, playback, selection = [], mode = '', tab = '战斗卡', filter = '全部', setup = { count: 2 }, chosenAs = null
let campUpgradeTarget = null, campUpgradeChoices = []
let draftState = null
let pvpDraft = { hostHero: null, guestHero: null, scene: 'peak' }
let expPickAll = false

function drawThreeHeroes(exclude = []) {
  const pool = Records.characters.filter(c => c.power && !exclude.includes(c.id)).map(c => c.id)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, 3)
}

const randomScene = () => Realms[Math.floor(Math.random() * Realms.length)].key

function startPvpDraft() {
  stopDraftRetry()
  const scene = randomScene()
  const hostOpts = drawThreeHeroes()
  const guestOpts = drawThreeHeroes(hostOpts)
  pvpDraft = { hostHero: null, guestHero: null, guestOpts, scene }
  draftState = { context: 'pvp', options: hostOpts, rerolls: 0, scene, lockedHero: null }
  net.send({ type: 'draft', options: guestOpts, scene })
  openDraftPanel()
}

function tryStartPvpAfterDraft() {
  if (netState.role !== 'host' || !pvpDraft.hostHero || !pvpDraft.guestHero) return
  stopDraftRetry()
  game = new DuelV2({ count: 2, ids: [pvpDraft.hostHero, pvpDraft.guestHero], scene: pvpDraft.scene, mode: 'pvp' })
  draftState = null
  syncNav(); battleAudio.stopCue(); commit()
  // 500ms 后再补发一次初始状态防止弱网/代理丢首包
  setTimeout(() => syncToPeer(null), 500)
}

function openDraftPanel() {
  if (!draftState) return
  mode = 'draft'
  const rInfo = realmOf(draftState.scene || 'peak')
  const isExp = draftState.context === 'expedition'
  const isPvp = draftState.context === 'pvp'
  const title = isExp ? '🗺️ 纸上远征 · 三选一出征英雄' : isPvp ? '🌐 联机对战 · 双方三选一选将' : `⚔️ 自由对战（${draftState.count === 4 ? '2v2' : '1v1'}）· 三选一选将`

  if (draftState.lockedHero) {
    const picked = Records.characters[draftState.lockedHero - 1]
    panel(title, `<div class="camp-box" style="margin:14px 0">
      <h3>✅ 已锁定：${picked.name}</h3>
      <p style="min-height:0">⏳ 正在等待联机对手选择英雄，选完即刻开战...</p>
      <div class="row center" style="margin-top:12px">
        ${action('pvpResync', '🔄 重新同步状态', '', 'pill')}
        ${action('pvpLeave', '退出联机', '', 'pill')}
      </div>
    </div>`, true, true)
    return
  }

  const cards = draftState.options.map(id => {
    const r = Records.characters[id - 1]
    const home = realmOf(r.home)
    const hpVal = isExp ? r.hp + 40 : r.hp
    const hCards = heroCardsFor(id)
    const heroCardTip = hCards.length
      ? `<div style="margin:6px 0 8px;padding:6px 8px;border-radius:8px;background:rgba(163,40,29,.1);border:1px solid rgba(163,40,29,.28);text-align:left;font-size:11.5px;line-height:1.45;color:#5a2117"><b>✦ 专属构筑卡：</b>${hCards.map(c => `「${c.name}」${c.desc}`).join('<br>')}</div>`
      : ''
    return `<button class="draft-card" data-act="draftPick:${id}">
      <div class="draft-art"><img src="${imageFor(artLabel(id, 0))}" alt="${r.name}"></div>
      <h3>${r.name}</h3>
      <div class="draft-badges">
        <span class="draft-tag">${r.archetype}</span>
        <span class="draft-tag hp">♥ ${hpVal}</span>
        <span class="draft-tag realm">${home.name}</span>
      </div>
      <p>${r.skill}</p>
      ${heroCardTip}
      <span class="draft-cta">选择出战</span>
    </button>`
  }).join('')

  const headerNote = isExp
    ? `<div class="draft-realm-banner"><img src="${sceneImage('forest')}" alt=""><div><b>🗺️ 纸上远征 · 随机三选一</b><small>挑选 1 位英雄出征，自带专属构筑卡 + 开局遗物三选一，连闯 7 关挑战终极首领！</small></div></div>`
    : `<div class="draft-realm-banner"><img src="${sceneImage(rInfo.key)}" alt=""><div><b>随机战场 · ${rInfo.name} · ${rInfo.law}</b><small>${rInfo.lawDesc}</small></div></div>`

  const footerBtns = `
    <div class="row between" style="margin-top:8px">
      <div>${isExp ? action('expToggleAll', '切换全部 13 位自选', '', 'pill') : ''}</div>
      <div class="row">
        ${draftState.rerolls > 0 ? action('draftReroll', `🔄 换一批（剩 ${draftState.rerolls} 次）`, '', 'pill') : ''}
        ${!isPvp ? action('close', '返回', '', 'pill') : ''}
      </div>
    </div>`

  panel(title, headerNote + `<div class="draft-grid">${cards}</div>` + footerBtns, true, isPvp)
}

const categories = { 特殊:['特','teal'], 攻击:['攻','red'], 武器:['武','gold'], 防御:['防','blue'], 补血:['愈','green'], 效果:['效','purple'] }
const skillTitles = { craft:'制造装备', hide:'隐身', seal:'封印', boost:'星轨爆发', steal:'偷牌', burn:'燃纸', trap:'暗置盖牌' }

function skillControl(p) {
  const state = game.skillStatus(p)
  if (!state || p.dead || game.phase === 'over') return ''
  const title = skillTitles[roleOf(p).power]
  const ready = state === '就绪' && !flash && isMyTurn()
  const status = ready ? '发动技能' : state === '就绪' ? '结算中' : state
  return action('skill', `<span>${title}<small>${status}</small></span>`, 'skill', 'skillControl',
    `${ready ? '' : 'disabled '}title="${roleOf(p).skill || ''}"`)
}

function battleDetail(c, remaining) {
  if (c.kind !== 'barrier') return c.detail || c.desc
  const count = remaining ?? game.barrierUses
  const extra = c.name === '电子屏障' ? '，受击让攻击者湿润' : ''
  return (remaining == null ? '可暗置，可挡 ' : '还可挡 ') + count + ' 次，每次最多抵 30 点' + extra
}

function equippedItems(p) {
  const items = Object.entries(p.gear).map(([slot, piece]) => {
    const c = Demo.cards[piece.name]
    const stat = slot === 'shield'
      ? `耐久 ${fmtNum(piece.hp)}${piece.uses != null ? ` · 剩 ${piece.uses} 次` : ''}`
      : slot === 'weapon' || slot === 'second' ? `攻击 +${c.value}` : c.desc
    const badge = slot === 'shield' ? piece.uses ? '×' + piece.uses : fmtNum(piece.hp) : (slot === 'weapon' || slot === 'second') ? `+${c.value}` : null
    return { slot, name: c.name, art: c.art, stat, badge, detail: battleDetail(c,piece.uses) }
  })
  if (p.cage > 0) {
    items.push({ slot: 'cage', name: '囚笼', art: Demo.cards.囚笼.art, stat: `总耐久 ${fmtNum(p.cage)}`, badge: fmtNum(p.cage), detail: '必须先击破囚笼才能攻击其他角色。' })
  }
  if (p.traps?.length) {
    const isMine = p.side === mySeat()
    items.push({
      slot: 'trap', name: isMine ? `暗置：${p.traps.map(t => t.name).join('、')}` : '暗置盖牌',
      art: Demo.cards[isMine ? p.traps[0].name : '烟雾弹'].art,
      stat: `${p.traps.length} 张待触发`, badge: `×${p.traps.length}`,
      detail: isMine ? '敌方出招或蓄力核爆时自动触发反制！' : '对方埋伏了暗置盖牌，出招请小心反制！'
    })
  }
  return orderSlots(items)
}

function equipmentRing(p) {
  const items = equippedItems(p)
  if (!items.length || p.dead) return ''
  // Keep offensive gear on the left and protection on the right.
  const columns = [[], []]
  for (const item of items) {
    const right = ['shield','regen','trap','cage','magnet'].includes(item.slot)
    columns[Number(right)].push(item)
  }
  const rows = Math.max(...columns.map(stack=>stack.length))
  return `<div class="equipmentRing" style="--rows:${rows}">${columns.flatMap((stack,idx) => stack.map((item,pos) => {
    const y = pos - (stack.length - 1) / 2
    const label = `${slotName(item.slot)} · ${item.name} · ${item.stat}`
    const content = `<img draggable="false" alt="" src="${imageFor('art' + item.art)}">${item.badge != null ? `<b>${item.badge}</b>` : ''}`
    const fresh = flash && (item.name === flash.card || item.name === flash.trap || item.slot === 'trap' && flash.skill === 'trap') && p.side === flash.target
    return action(`gear:${p.side}-${item.slot}`, content, '', `gearIcon ${item.slot}${fresh ? ' attaching' : ''}`,
      `aria-label="${label}" data-tip="${label}｜${item.detail}" style="--side:${idx ? 1 : -1};--y:${y};--bend:${Math.abs(y)}"`)
  })).join('')}</div>`
}

function heroName(i) { return roleOf(game.players[i]).name }
function sideName(i) {
  if (i === mySeat()) return '你'
  if (game.players[i].bossInfo) return '首领'
  if (netState.active) return '联机对手'
  return game.players[i].team === game.players[mySeat()].team ? '队友' : '敌方'
}

function refreshAudio() { battleAudio.update(prefs, battleStage(game)) }

function syncNav() {
  const enabled = prefs.music || prefs.sound
  $('nav').innerHTML =
    action('welcome', '<span>对战模式</span>', 'attack', 'modes') +
    action('practice', '<span>练习场</span>', 'skill', 'training') +
    (netState.active ? action('pvp', '<span>联机' + pingBadge() + '</span>') : '') +
    action('library', '<span>图鉴</span>', 'book', 'library', 'aria-label="图鉴"') +
    action('history', '<span>战报</span>', 'log', 'logs', 'aria-label="战报"') +
    action('help', '<span>玩法与连招</span>', 'help', 'rules', 'aria-label="玩法与连招"') +
    action('voice', '<span>报招</span>', 'speech', 'voiceToggle', `aria-pressed="${prefs.voice && prefs.sound}" title="${prefs.voice && prefs.sound ? '关闭语音报招' : '开启语音报招'}" aria-label="语音报招"`) +
    action('audio', '', enabled ? 'volume' : 'mute', 'audio', `title="${enabled ? '静音' : '开启声音'}"`)
}

function paintRealm(field, animate = false) {
  const realm = realmOf(field.key)
  const stage = $('land')
  if (stage.dataset.scene !== realm.key) {
    const old = stage.firstElementChild
    const next = new Image()
    next.alt = ''; next.src = sceneImage(realm.key)
    stage.dataset.scene = realm.key
    stage.prepend(next)
    if (animate && old && old.animate) {
      // Keep the previous landscape behind the expanding portal.
      stage.append(next)
      animateShot(next, [
        { clipPath: 'circle(0% at 50% 50%)' },
        { clipPath: 'circle(90% at 50% 50%)' }
      ], 1000, playback.elapsed)
      playback.oldScene = old
    } else old?.remove()
    $('table').style.setProperty('--glint', realm.tint)
    terrain(realm.key)
  }
  const ownerTxt = field.team === null ? '中立' : (field.team === game.players[mySeat()].team ? '我方攻击 +10' : '敌方攻击 +10')
  $('location').dataset.tip = realm.name + ' · ' + ownerTxt + '｜' + realm.lawDesc
  $('location').innerHTML = `${icon('world')}${realm.name} · ${realm.law} <span>⌄</span>`
  $('advantage').textContent = `${ownerTxt}  ·  ${realm.lawDesc}`
}

function gearText(piece) {
  const c = Demo.cards[piece.name]
  if (piece.uses) return `${piece.name} ${piece.hp}点/${piece.uses}次`
  if (c.slot === 'shield') return `${piece.name} ${piece.hp}盾`
  if (c.slot === 'weapon') return `${piece.name} +${c.value}`
  return piece.name
}

function renderPlayer(p, i) {
  const slotIdx = displaySlot(i)
  const el = $('p' + slotIdx)
  const stand = el.querySelector(`.figure[data-figure="${p.id}"][src]`)
  el.hidden = false
  el.dataset.side = String(i)
  const shownHp = flash?.after?.[i] ?? p.hp
  const delta = flash?.before ? round1(shownHp - flash.before[i]) : 0
  const shield = p.gear.shield
  const totalShield = round1((shield ? shield.hp : 0) + (p.guard || 0))
  const pct = Math.max(0, Math.min(100, (shownHp / p.max) * 100))
  const priorHp = Math.max(0, round1(shownHp - delta))
  const priorPct = Math.min(100, (priorHp / p.max) * 100)
  const shieldPct = Math.max(0, Math.min(100, (totalShield / p.max) * 100))
  const ring = totalShield > 0 ? `<div class="shieldState ${shield?.uses ? 'waterState' : 'steelState'}"><i style="--ring:0"></i></div>` : ''
  const blocked = flash?.target === i ? (flash.prevented || 0) + (flash.reduced || 0) : 0
  const hit = delta ? hitNumber(delta, i) : blocked ?
    `<div class="hit guarded">${icon('guard')}${flash.prevented ? '抵挡' : '抵消'} ${fmtNum(blocked)}</div>` : ''
  const bonus = game.bonus(p)
  const summary = p.dead ? '已离场' : (roleOf(p).archetype || '首领')
  const intentHtml = (!p.dead && p.charging && p.intent && !netState.active) ? `<div class="intent-badge ${p.intent.cls}">${p.intent.text}</div>` : ''
  const states = statuses(game, p, i === mySeat())
  const markTags = states.map(x => action('state:' + i + '-' + x.key,
    stateLabel(x,p,imageFor), '', 'condition ' + x.hue,
    `data-tip="${heroName(i)} · ${x.name} ${x.badge}｜${x.detail}"`))

  const active = (flash ? flash.source === i : game.phase !== 'over' && game.active === i) && !p.dead
  el.dataset.team = p.team === game.players[mySeat()].team ? 'friendly' : 'enemy'
  el.classList.toggle('receiving', !!flash && flash.target === i && flash.target !== flash.source)
  el.classList.toggle('active', active)
  el.classList.toggle('wounded', (flash?.before?.[i] ?? p.hp) <= p.max*.28 && !p.dead)
  el.style.setProperty('--phase', (-i*1.08-p.id*.31)+'s')
  el.setAttribute('aria-current', active ? 'step' : 'false')
  el.classList.toggle('fallen', p.dead && !delta)
  el.style.setProperty('--prior', priorPct + '%')
  el.innerHTML =
    intentHtml +
    `<div class="portrait ${delta < 0 ? 'ouch' : ''}"><div class="pedestal"></div><div class="stance"><canvas class="mantle" aria-hidden="true"></canvas>${figure(p.id, slotIdx % 2 === 1)}</div>${equipmentRing(p)}</div>` +
    ring + hit +
    `<div class="stats">
      <div class="nameplate">
        <h2>${heroName(i)}</h2>
        <span class="side ${p.team !== game.players[mySeat()].team ? 'enemy' : ''}">${p.dead ? '阵亡' : sideName(i)}</span>
        <span class="opcards">${icon('hand')}${p.hand.length}</span>
        <div class="hp">${icon('heart')}<strong class="post">${fmtNum(shownHp)}</strong><strong class="prior">${fmtNum(shownHp - delta)}</strong><small>/${fmtNum(p.max)}</small>${totalShield > 0 ? `<span class="hp-shield-num" title="防具与护盾合计">盾 ${fmtNum(totalShield)}</span>` : ''}</div>
      </div>
      <div class="hp-track">
        ${delta < 0 ? `<div class="hp-ghost" style="width:${priorPct.toFixed(1)}%"></div>` : ''}
        <div class="hp-fill ${pct <= 28 ? 'low' : ''}" style="width:${pct.toFixed(1)}%"></div>
        ${totalShield > 0 ? `<div class="hp-shield-fill" style="width:${shieldPct.toFixed(1)}%"></div>` : ''}
      </div>
      ${markTags.length ? `<div class="marks-row">${markTags.join('')}</div>` : `<div class="loadout">${bonus ? `<b>攻+${fmtNum(bonus)}</b>` : ''}<span>${summary}</span></div>`}
    </div>` +
    action('profile:' + i, '', '', 'inspect', `aria-label="查看${heroName(i)}详情"`)
  if (stand) el.querySelector('.figure').replaceWith(stand)
  const piece = selected == null ? null : game.current.hand.find(c => c.uid === selected)
  if (!piece || game.reason(piece)) return
  const c = cardDef(piece)
  const option = selectedCombo(piece.uid)
  const plan = projectMove(game,option?.pieces || [piece],i,game.current.cage && isAttack(c) ? 'cage' : '')
  if (!plan) return
  previewBar(el,plan)
  const caution = [plan.risk, plan.assist!=null ? heroName(plan.assist)+'助攻' : '', plan.self < 0 && i !== game.active ? '反伤 '+(-plan.self) : '',
    plan.stopped ? '濒死后暂停' : ''].filter(Boolean).join(' · ')
  const warning = caution ? '<small>'+caution+'</small>' : ''
  const label = projectedText(plan)
  if (option) {
    el.insertAdjacentHTML('beforeend', action('volley:' + comboIndex + '-' + i,
      '<span>攻击'+heroName(i)+'</span><b>'+label+'</b>'+warning, 'attack', 'forecast chainTarget'))
  } else if (label) {
    const forecast = document.createElement('div')
    forecast.className = 'forecast'+(plan.delta>0 || plan.guard>0?' beneficial':'')
    forecast.innerHTML = label + warning
    el.append(forecast)
  }
}

function renderExpBar() {
  const bar = $('expBar')
  if (game.mode !== 'expedition' || !expedition) {
    bar.hidden = true
    return
  }
  bar.hidden = false
  const relicsHtml = expedition.relics.map(id => {
    const r = Relics.find(x => x.id === id)
    return r ? `<span class="relic-pill" title="${r.name}：${r.desc}">${r.icon} ${r.name}</span>` : ''
  }).join('')
  bar.innerHTML = `<b>🗺️ ${expedition.currentNode?.title || '远征'}</b>${relicsHtml}${action('viewDeck', `牌库 (${expedition.deck.length})`, '', 'pill')}`
}

function cardView(piece, group = 'hand') {
  const c = cardDef(piece)
  const [type, color] = categories[c.type]
  const current = group === 'hand' ? selected === piece.uid : selection.includes(piece.uid)
  const me = game.players[mySeat()]
  const cost = game.cardCost(piece, null, me)
  const locked = group === 'hand' && game.phase === 'play' && isMyTurn() && game.reason(piece)
  const costCls = cost === 0 ? 'free' : (me.ap < cost ? 'unaffordable' : '')

  // 所见即所得伤害显示（整数点数）
  const caption = c.kind === 'barrier' ? '挡30 ×' + game.barrierUses : ({
    CPU: '首攻 +20 伤', 机械臂: '双持武器', 迫击炮筒: '攻击穿防', 强力磁铁: '吸走装备',
    青霉素: '每回合 +10', 拦截导弹: '拦截反伤',
    酸雨: '冲掉装备', 烟雾弹: '躲避攻击', 麻醉剂: '跳过回合', 细菌: '扣10 ×3', 蝗灾: '扣10 ×3', 彗星一现: '摸牌 +1墨'
  })[c.name] || c.desc
  let effHtml = caption.replace(/([0-9.]+)/g, '<b>$1</b>')
  const live = group === 'hand' && game.phase === 'play' && isMyTurn() && !flash
  const foe = live && !me.cage ? game.enemies.find(q => !q.hidden && q.smoke == null && game.attackPlan(piece, null, me, q).combos.length) : null
  const combos = foe ? game.attackPlan(piece, null, me, foe).combos : []
  const pair = live && !locked && !combos.length ? game.comboOptions(piece.uid)[0] : null
  const mech = live && !locked && isMech(c) && game.mechCount(me) === 1 && (!me.gear[c.slot] || !isMech(cardDef(me.gear[c.slot]))) && !game.enemies.some(q => q.gear.magnet)
  const hint = combos.length ? '连 +' + combos.reduce((n, x) => n + x.bonus, 0) : mech ? '可超频' : pair ? pair.pieces.length + '连' : ''
  if (isAttack(c) && c.kind !== 'box' && group === 'hand') {
    const target = live && !me.cage && game.enemies.length === 1 ? game.enemies[0] : null
    const dyn = game.previewDamage(piece, null, me, target, me.cage ? 'cage' : '')
    const boosted = dyn > c.value
    effHtml = (c.charge ? '蓄力 ' : '伤 ') + `<b class="${boosted ? 'boosted' : ''}">${fmtNum(dyn)}</b>` + (c.perk ? ' ★' : '')
  }

  const upg = piece.upgrade ? RedPenUpgrades.find(u => u.id === piece.upgrade) : null
  const labels = { 冷:'冷兵', 兽:'生物', 火:'火焰', 爆:'爆炸', 水:'水系', 电:'电系', 械:'机械', 核:'蓄力', 毒:'毒素', 药:'药品' }
  const tags = (c.tags || []).filter(tag => tag !== '兽' || c.family === '生物')
  const tagsHtml = tags.slice(0,hint ? 1 : 2).map(t => `<span class="elem-dot" data-el="${t}">${labels[t] || t}</span>`).join('')

  return `<button class="card ${color}${current ? ' chosen' : ''}${locked ? ' locked' : ''}${hint ? ' linked' : ''}" aria-pressed="${current}" data-act="${group}:${piece.uid}" data-tip="${c.name}${c.hero ? '（角色专属）' : ''} · ${cost} 墨力｜${battleDetail(c)}。${combos.length ? '对' + roleOf(foe).name + '可触发' + hint + '。' : ''}${cardHint(c)}${locked ? ' ' + locked : ''}">
    ${hint ? `<span class="linkTag">${hint}</span>` : ''}
    <span class="cost-badge ${costCls}" data-tip="出牌消耗 · ${cost} 墨力｜${inkHelp}">${cost}</span>
    <span class="flag">${c.hero ? '专' : type}</span>
    ${upg ? `<span class="redpen-stamp">✒️${upg.tag}</span>` : ''}
    ${tagsHtml ? `<span class="elem-tags">${tagsHtml}</span>` : ''}
    <span class="cardName ${c.name.length > 4 ? 'long' : c.name.length === 4 ? 'four' : ''}">${c.name}</span>
    <img src="${imageFor('art' + c.art)}" draggable="false" alt="">
    <span class="fine"></span>
    <span class="effect">${effHtml}</span>
    ${current && group !== 'hand' ? '<span class="tick">✓</span>' : ''}
  </button>`
}

function details(piece) {
  const c = cardDef(piece), p = game.players[mySeat()]
  const cost = game.cardCost(piece, null, p)
  const upg = piece.upgrade ? RedPenUpgrades.find(u => u.id === piece.upgrade) : null
  const upgTxt = upg ? `【${upg.label}：${upg.desc}】` : ''
  if (isAttack(c) && c.kind !== 'box') {
    const target = !p.cage && game.enemies.length === 1 ? game.enemies[0] : null
    const plan = game.attackPlan(piece, null, p, target, p.cage ? 'cage' : '')
    const plus = plan.combos.map(x => x.title + ' +' + x.bonus).join('　')
    const extras = c.perk && c.perk !== 'swarm' ? ' · ' + c.desc.split(' · ').pop() : ''
    return `${cost} 墨 · ${p.cage ? '击打囚笼' : c.charge ? '下回合命中' : '防御前'} ${fmtNum(plan.damage)} 伤${extras}${plus ? '（已含' + plus + '）' : ''}${upgTxt}`
  }
  if (c.kind === 'realm') {
    const home = game.home(p)
    return cost + ' 墨 · ' + (game.field.team === p.team && game.field.key === home.key ? '回中立场地，取消队伍加攻' : home.name + ' · 本方攻击 +10。' + home.lawDesc)
  }
  return `${cost} 墨 · ${battleDetail(c)} ${upgTxt}`
}

function artStrip(names) {
  return '<div class="artStrip">' + names.filter(name => Demo.cards[name]).slice(-3).map((name,i) =>
    `<span style="--i:${i}"><img alt="" src="${imageFor('art' + Demo.cards[name].art)}"><b>${name}</b></span>`
  ).join('<i>＋</i>') + '</div>'
}

function describeMove(ev) {
  const combo = ev.combos?.[0]
  const card = Demo.cards[ev.card]
  let who = heroName(ev.source) + (ev.target === ev.source ? '' : ' → ' + heroName(ev.target))
  const affected = ev.trap && ev.negated ? ev.source : ev.target
  if (ev.before && ev.after && ev.before[affected] !== ev.after[affected]) {
    who += '　' + (affected === ev.target ? '' : heroName(affected)) + '生命 ' + fmtNum(ev.before[affected]) + ' → ' + fmtNum(ev.after[affected])
  }
  let effect = 'plain', title = ev.tick || ev.card || skillTitles[ev.skill] || '行动'
  let cards = ev.tickCards || (ev.card ? [ev.card] : [])
  let line = ev.result
  let note = (ev.reactions || []).filter(x => !x.includes('超频') && !x.includes(combo?.title)).join(' · ')
  if (ev.trap) {
    effect = 'trap'; title = '暗置触发 · ' + ev.trap; cards = [ev.card, ev.trap]
    note = (ev.negated ? '' : trapHelp[ev.trap]) + (ev.overclock ? ' 机械超频 +1 墨。' : '') + (ev.reactions?.some(x => x.includes('血月')) ? ' 血月影城额外反伤 20，摸 1 张。' : '')
  } else if (ev.overclock) {
    effect = 'mech'; title = '机械超频'; cards = ev.overclock
    line = '从下回合起，每回合多 1 墨力'
    note = '保持两件机械装备 · ' + ev.result
  } else if (ev.realm && !ev.tick) {
    const realm = realmOf(ev.realm)
    effect = 'realm'; title = realm.name
    line = (ev.slot === 'neutral' ? '回到中立 · 队伍加攻解除' : heroName(ev.source) + '一方攻击 +10') + ' · ' + realm.law
    note = realm.lawDesc + (note ? ' ' + note : '') + (ev.card ? '' : ' ' + ev.result)
  } else if (combo && !ev.charging && !ev.negated) {
    effect = combo.key; cards = combo.cards
    title = combo.title + (effect === 'beast' ? ' ×' + combo.count : '')
    line = ev.combos.map(x => '额外 +' + x.bonus).join(' · ') + '　' + ev.result
    const bonus = ev.combos.reduce((sum, x) => sum + x.bonus, 0)
    note = '防御前 ' + fmtNum(ev.damage - bonus) + ' + ' + bonus + ' = ' + fmtNum(ev.damage)
      + (ev.reduced ? ' · 抵消 ' + ev.reduced : '')
      + (effect === 'beast' ? ' · 下张生物 +' + combo.count * 20 : effect === 'blast' ? ' · 火爆标记已消耗' : ' · 穿盾，下回合少 1 墨')
  } else if (ev.tick) {
    effect = ev.realm ? 'realm' : 'tick'
  } else if (ev.skill) {
    effect = 'skill'; title = skillTitles[ev.skill] || title
  } else if (card && !isAttack(card)) {
    effect = 'item'
    if (!note && card.detail && card.detail !== line) note = card.detail
  }
  if (ev.from && ev.from !== ev.card) note = ev.from + ' → ' + ev.card + '　' + note
  return { title, cards, line, note, effect, who }
}

function pairBonus(o) {
  if (o.key === 'beast') {
    const n = game.current.beastsPlayed
    return o.pieces.map((x,i) => (i+n ? '+' + (i+n)*comboRules.beast.bonus : '起手')).join(' → ')
  }
  return o.key === 'blast' ? '火爆 +30' : '感电 +30、穿盾'
}

function renderCenter(options) {
  const p = game.players[mySeat()]
  const item = p.hand.find(c => c.uid === selected)
  let html = ''
  $('table').classList.toggle('playing', !!flash)
  $('legend').replaceChildren()
  if (flash) {
    $('middle').replaceChildren()
    showChain($('chain'),flash,false)
    return
  }
  if (!game.volley) $('chain').replaceChildren()
  const pair = options[Math.max(0,comboIndex)]
  if (comboIndex >= 0) {
    html = `<div class="preview">
      <h3>${comboRules[pair.key].title}</h3>
      <p class="pairText">${pair.pieces.map(x=>x.name).join(' ＋ ')} · 共 ${pair.cost} 墨<br> ${pairBonus(pair)}</p>
      <div class="preview-actions">
        <span class="aimHelp">点敌人发动连招</span>
        ${options.length > 1 ? action('combo', '换组合 ' + (comboIndex+1) + '/' + options.length, '', 'pill linkPlay') : ''}
        ${action('cancel', '取消', '', 'cancel')}
      </div>
    </div>`
  } else if (item) {
    const c = cardDef(item), reason = game.reason(item)
    const label = game.isProxy(c) ? '选牌' : c.slot ? '装备' : '使用'
    const aim = p.cage ? '拖向自己的囚笼' : c.kind === 'box' ? '拖向自己或敌人' : c.charge ? '拖向敌人蓄力' : '拖向敌人或装备图标'
    const canTrap = game.canTrap(item) && p.ap >= game.trapCost(item, p)
    html = `<div class="preview">
      <h3>${c.name}</h3>
      <p>${details(item)}</p>
      ${pair ? `<p class="pairText">${pair.pieces.map(x => x.name).join(' ＋ ')} · 共 ${pair.cost} 墨<br> ${pairBonus(pair)}</p>` : ''}
      ${!pair && !p.cage && isAttack(c) && cardHint(c) ? `<p class="pairText">${cardHint(c)}</p>` : ''}
      ${c.trap ? `<p class="pairText">暗置后 · ${trapHelp[c.name]}</p>` : ''}
      <div class="preview-actions">
        ${isAttack(c) ? `<span class="aimHelp">${reason || aim}</span>` : action('play', reason || label, '', 'brush', reason ? 'disabled' : '')}
        ${pair ? action('combo', '一起打', 'attack', 'pill linkPlay') : ''}
        ${c.trap ? action('trap', `暗置 ${game.trapCost(item, p)} 墨`, '', 'pill btn-trap', canTrap ? '' : 'disabled') : ''}
        ${action('cancel', '取消', '', 'cancel')}
      </div>
    </div>`
  } else {
    const over = game.phase === 'over'
    const status = over ? outcome() : !isMyTurn() ? heroName(game.active) + (netState.active ? ' 思考中' : '行动') : '你的回合'
    const order = !over && game.players.length>2 ? orderLine(game,mySeat()) : ''
    const returned = isMyTurn() && lastTurn && lastTurn.turn < p.turn && !p.started && !p.burnedThisTurn && !p.skillUsed
    const summary = returned ? turnSummary(game,mySeat(),lastTurn) : ''
    const review = returned && lastTurn.notes.length
      ? action('review','回顾','log','turnReview','aria-label="回顾刚才的行动"') : ''
    html = `<div class="turnBox"><span>第 ${game.round} 轮</span><h3 class="turn ornament">${status}</h3>${order}${review}</div>`
    if (isMyTurn() && game.lesson==='squad' && squadHint(game)) html += `<p class="coach">${squadHint(game)}</p>`
    else if (isMyTurn() && game.lesson && !p.started && !p.skillUsed && !p.burnedThisTurn && p.turn === (lessons[game.lesson].turn || 1)) html += `<p class="coach">${lessons[game.lesson].hint}</p>`
    else if (game.volley && game.phase === 'play') html = '<div class="turnBox">连招结算中…</div>'
    else if (!over) {
      const advice = !isMyTurn() ? '' : p.cage ? '拖攻击牌到自己的囚笼，先打破它' :
        summary ? '上次行动后　'+summary :
        game.excess ? '多出 '+game.excess+' 张手牌，回合结束时需弃牌' :
        !p.hand.length ? '手牌已用完，可以结束回合' :
        p.hand.some(x=>!game.reason(x)) ? '' :
        p.burnedThisTurn ? '当前没有可出的牌，可以结束回合' : '拖一张牌进火炉，换 1 墨力和 10 护盾'
      html += '<p class="coach general">'+advice+'</p>'
    }
    if (isMyTurn() && game.skill === 'boost' && game.skillOptions().length) {
      html += '<div class="boost">'+game.skillOptions().map((o,i)=>action('skillUse:'+i,['伤害 ×1.6','回血 ×1.8','墨力 +2'][i],'','pill on')).join('')+'</div>'
    }
  }
  $('middle').innerHTML = html
  $('lessons').innerHTML = game.lesson ? action('practice', '练习 · ' + lessons[game.lesson].name + '  ▾', 'skill') + action('lesson:' + game.lesson, '重试', 'back') +
    (game.lesson==='blast' ? action('lesson:squad','四人合战','','trySquad') : '') : ''
}

function outcome() { return game.winner == null ? '平局' : game.winner === game.players[mySeat()].team ? '胜利' : '惜败' }
function motionOn() { return prefs.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches }
function cueFor(ev) {
  const c = Demo.cards[ev.card]
  const cue = cues[c?.art] || { duration: 1000, impact: .35, hold: 300, sound: 'shift' }
  if (ev.trap || ev.overclock || c?.kind === 'realm') return { ...cue, duration: 3000, impact: .4 }
  if (ev.charging) return { ...cue, duration: 2230, impact: .46, sound: 'shift' }
  if (ev.skill === 'burn') return { ...cue, duration: 2520, impact: .47 }
  if (ev.skill === 'seal') return { ...cue, duration: 2570, impact: .32 }
  if (c?.kind === 'dot') return { ...cue, duration: 2800, impact: .42 }
  if (c?.name === '暴风雨') return { ...cue, duration: 1950, impact: .43 }
  if (!c) return { ...cue, duration: 1640, impact: .46 }
  if (c.family === '生物') return { ...cue, duration: 1960, impact: .61 }
  if (['铁锤','斧头','菜刀'].includes(c.name)) return { ...cue, duration: c.name === '铁锤' ? 1660 : 1330, impact: .55 }
  if (ev.combos?.length && cue.name !== 'meteor') return { ...cue, duration: 2420, impact: .43 }
  if (['手榴弹','水雷','炸弹'].includes(c.name)) return { ...cue, duration: 1800, impact: .52 }
  if (c.tags.includes('火') && isAttack(c)) return { ...cue, duration: 1750, impact: .56 }
  if (c && !isAttack(c)) return { ...cue, duration: Math.max(cue.duration, 2680), hold: 890 }
  return cue
}

// Finish automatically on the last frame. Reading the feed never holds a turn.
function durationFor(ev) {
  const cue = cueFor(ev)
  const reading = ev.source === mySeat() ? 1080 : 1490
  return motionOn() ? Math.max(cue.duration, cue.duration * cue.impact + reading) / playRate
    : reading + 350
}

function checkHandOverflow() {
  const hand = $('hand')
  $('handCount').classList.toggle('scrollable', hand.scrollWidth > hand.clientWidth + 2)
}

function paint() {
  dragSystem.cancel()
  $('hint').hidden = true
  if (lastGame !== game) { lastMove = null; lastGame = game }
  document.body.classList.toggle('still', !prefs.motion)
  $('table').classList.toggle('squad', game.players.length > 2)
  for (const node of document.querySelectorAll('.pending-hit')) node.classList.remove('pending-hit')
  const shifting = flash?.card && flash.previousField && Demo.cards[flash.card].kind === 'realm' && motionOn()
  paintRealm(shifting ? flash.previousField : game.field)
  const options = selected != null && isMyTurn() && !flash ? game.comboOptions(selected) : []
  if (!options[comboIndex]) comboIndex = -1
  const highlighted = options[Math.max(0,comboIndex)]

  for (let i = 0; i < 4; i++) {
    if (game.players[i]) renderPlayer(game.players[i], i)
    else { $('p' + i).hidden = true; $('p' + i).replaceChildren() }
  }
  mountFigures($('table'))
  renderExpBar()
  renderCenter(options)

  const p = game.players[mySeat()], n = p.hand.length
  const stove = $('furnace')
  stove.disabled = !canUseHand() || p.burnedThisTurn
  stove.querySelector('strong').textContent = p.burnedThisTurn ? '已燃纸' : '燃纸'
  stove.classList.toggle('spent',p.burnedThisTurn)
  const picked = p.hand.find(piece => piece.uid === selected)
  $('table').classList.toggle('targeting', !!(picked && isAttack(cardDef(picked)) && !game.reason(picked)))
  $('handCount').innerHTML = action('scroll:-1', '', 'next', 'prev', 'aria-label="向左翻看手牌"')
    + `<span>手牌 <b>${n}</b>/${Demo.limit}</span>` + action('scroll:1', '', 'next', 'next', 'aria-label="向右翻看手牌"')
  $('hand').style.setProperty('--n', Math.min(8, Math.max(5, n)))
  $('hand').classList.toggle('many', n > 6)
  const scroll = $('hand').scrollLeft, scrollY = $('hand').scrollTop
  const priorCards = new Set([...$('hand').querySelectorAll('.card')].map(node=>node.dataset.act))
  $('hand').innerHTML = p.hand.map(c => cardView(c)).join('') || `<div class="empty">${p.dead ? '观战中' : '暂无手牌'}</div>`
  if (motionOn() && !overwritingHand) markDrawn($('hand'),priorCards)
  overwritingHand = false
  if (picked) {
    const partners = new Set((comboIndex >= 0 ? [highlighted] : options).flatMap(o=>o.pieces.slice(1).map(x=>x.uid)))
    for (const card of $('hand').querySelectorAll('.card')) {
      if (partners.has(+card.dataset.act.split(':')[1])) card.classList.add('partner')
    }
  }
  $('hand').scrollLeft = scroll
  $('hand').scrollTop = scrollY
  checkHandOverflow()
  tracePartners($('hand'),$('links'),highlighted)
  trackActors($('table'),motionOn)

  const over = game.phase === 'over', waiting = !isMyTurn()
  const waitText = netState.active ? '等待对手' :
    '<span class="waitingActor">'+heroName(game.active)+'行动中<small>'+nextName(game,mySeat())+'</small></span>'
  const spend = picked && !game.reason(picked) ? (comboIndex >= 0 ? highlighted.cost : game.cardCost(picked)) : 0
  const orbs = Array.from({ length: Math.max(p.maxAp, p.ap) }, (_, idx) =>
    `<i class="ap-orb ${idx < p.ap ? 'full' : ''}${idx < p.ap && idx >= p.ap-spend ? ' spending' : ''}"></i>`).join('')
  $('commands').innerHTML =
    skillControl(p) +
    action('ink', `<span>墨力</span><div class="ap-orbs">${orbs}</div><span>${spend ? '耗 '+spend : p.ap+'/'+p.maxAp}</span>`, '', 'ap-bar', `data-tip="墨力 · 出牌的能量｜${inkHelp}"`) +
    action(over ? (game.mode === 'expedition' ? 'expContinue' : netState.active ? 'pvp' : 'setup') : 'end',
      over ? (game.mode === 'expedition' ? '结算远征' : '再来一局') : waiting ? waitText : game.excess ? '回合末弃牌' : '结束回合' + icon('next'),
      '', 'brush end', !over && (waiting || game.phase !== 'play' || flash) ? 'disabled' : '') +
    (game.mode === 'expedition' ? action('expedition', '远征地图', 'back', 'restart') : '')

  $('hand').inert = !!flash
  if (!netState.active && !game.lesson) save(storageKey, game)
}

function panel(title, content, wide = false, forced = false) {
  clearTimeout(timer)
  $('hint').hidden = true
  modal.className = (wide ? 'wide ' : '') + mode
  modal.innerHTML = `<div class="modalHeader"><h2>${title}</h2>${forced ? '' : action('close', '', 'close', 'x', 'aria-label="关闭"')}</div><div class="body">${content}</div>`
  if (!modal.open) modal.showModal()
}

// === 肉鸽远征界面 ===
function openExpeditionPanel() {
  mode = 'expedition'
  if (!expedition || expedition.status === 'victory' || expedition.status === 'defeat') {
    if (!expPickAll) {
      draftState = { context: 'expedition', options: drawThreeHeroes(), rerolls: 1, scene: 'forest' }
      openDraftPanel()
      return
    }
    const playable = Records.characters.filter(c => c.power)
    const banner = `<div class="row between" style="margin-bottom:8px"><p style="margin:0">全部 13 位英雄自由挑选（自带 2 张职业专属构筑卡 + 开局遗物三选一）：</p>${action('expToggleAll', '🎲 切回随机三选一', '', 'pill on')}</div>`
    const cards = playable.map(r => {
      const hNames = heroCardsFor(r.id).map(c => c.name).join(' / ')
      return `
      <button class="hero-pick" data-act="expStart:${r.id}">
        <img src="${imageFor(artLabel(r.id, 0))}" alt="${r.name}">
        <b>${r.name}</b>
        <span class="arch">${r.archetype} · ${r.hp + 40}血</span>
        <small>${r.skill}</small>
        <small style="color:#a3281d;font-weight:700;margin-top:3px">✦ 专属：${hNames}</small>
      </button>`
    }).join('')
    panel('🗺️ 纸上远征 · 自选出征英雄', banner + `<div class="hero-grid">${cards}</div>`, true)
    return
  }

  if (expedition.status === 'relic_pick') {
    const r = Records.characters[expedition.heroId - 1]
    const choices = (expedition.starterRelicChoices || []).map(id => {
      const rel = Relics.find(x => x.id === id)
      return rel ? `<div class="camp-box">
        <h3>${rel.icon} ${rel.name}</h3>
        <p>${rel.desc}</p>
        ${action('expPickRelic:' + rel.id, '以此开局', '', 'brush')}
      </div>` : ''
    }).join('')
    panel(`🎁 开局遗物三选一 · ${r.name}`, `<p>挑选 1 件初始遗物，确立本局的流派方向：</p><div class="camp-choices">${choices}</div>`, true, true)
    return
  }

  if (expedition.status === 'branch') {
    const node = expedition.currentNode
    const choices = (node.choices || []).map((ch, idx) => {
      const iconStr = ch.type === 'elite' ? '⚔️' : ch.type === 'workshop' ? '✒️' : '📜'
      return `<div class="camp-box">
        <h3>${iconStr} ${ch.title}</h3>
        <p>${ch.desc}</p>
        <p style="min-height:0;opacity:.75">场地：${realmOf(ch.scene).name}</p>
        ${action('expBranch:' + idx, '走这条路 →', '', 'brush')}
      </div>`
    }).join('')
    panel(`🧭 ${node.title} · 选择行进路线`, `<p>当前生命：<b>${expedition.hp} / ${expedition.maxHp}</b>　牌库：<b>${expedition.deck.length} 张</b></p><div class="camp-choices">${choices}</div>`, true, true)
    return
  }

  if (expedition.status === 'workshop') {
    if (expedition.workshopStep === 'remove' && expedition.pendingRemovals > 0) {
      openCampRemoveMenu(true)
      return
    }
    openCampUpgradeMenu(true)
    return
  }

  if (expedition.status === 'event') {
    if (expedition.pendingUpgrades > 0) { openCampUpgradeMenu(true); return }
    if (expedition.pendingRemovals > 0) { openCampRemoveMenu(true); return }
    const canRelic = Relics.some(x => !expedition.relics.includes(x.id))
    const canDoublePen = expedition.deck.some(c => !c.upgrade)
    panel('📜 秘境奇遇 · 手稿异闻', `
      <p>你在泛黄的手稿夹缝中发现了三种禁术，选择其一：</p>
      <div class="camp-choices">
        <div class="camp-box">
          <h3>🩸 血墨换宝</h3>
          <p>消耗 30 点生命（最低留 10 血），立即获得 1 件随机遗物。</p>
          ${action('expEvent:relic', '献血取宝', '', 'brush', canRelic ? '' : 'disabled')}
        </div>
        <div class="camp-box">
          <h3>✒️ 双重红笔</h3>
          <p>连续用红笔改写牌库中的 2 张卡牌，强行打通跨系连招！</p>
          ${action('expEvent:double_pen', '连改两张', '', 'brush', canDoublePen ? '' : 'disabled')}
        </div>
        <div class="camp-box">
          <h3>🔥 焚稿净心</h3>
          <p>回复 30 点生命，并可从牌库中精简移除最多 2 张多余卡牌。</p>
          ${action('expEvent:purge_heal', '回血删牌', '', 'brush')}
        </div>
      </div>`, true, true)
    return
  }

  if (expedition.status === 'reward') {
    const relicObj = expedition.rewardRelic ? Relics.find(r => r.id === expedition.rewardRelic) : null
    const relicHtml = relicObj ? `<div class="camp-box" style="margin-bottom:12px"><h3>🎁 精英掉落遗物：${relicObj.icon} ${relicObj.name}</h3><p style="min-height:0">${relicObj.desc}（领牌时自动收入囊中）</p></div>` : ''
    const synSet = new Set(expedition.rewardSynergy || [])
    const heroSet = new Set(expedition.rewardHeroCards || [])
    const picks = expedition.rewardCards.map(name => {
      const c = Demo.cards[name]
      const tags = (c.tags || []).length ? ` [${c.tags.join('/')}]` : ''
      const badge = (c.hero || heroSet.has(name))
        ? '<span class="relic-pill" style="margin-bottom:4px;display:inline-block;background:#8f1d14;color:#fff6e0;border-color:#f6c866">✦ 角色专属</span>'
        : synSet.has(name) ? '<span class="relic-pill" style="margin-bottom:4px;display:inline-block">✨ 契合构筑</span>' : ''
      return `<button class="reward-card" data-act="expPick:${name}">
        <img src="${imageFor('art' + c.art)}" alt="${name}">
        ${badge}
        <h4>${name} (${c.cost}墨)${tags}</h4>
        <p>${c.detail || c.desc}</p>
      </button>`
    }).join('')
    panel('🏆 战利品 · 构筑你的牌库', relicHtml + `<p>从 3 张卡牌中挑选 1 张加入你的远征牌库（战后已自动回复 20 血）：</p><div class="reward-cards">${picks}</div><div class="row center">${action('expPick:', '跳过拿牌（保持牌库精简）', '', 'pill')}</div>`, true, true)
    return
  }

  if (expedition.status === 'camp') {
    const healAmt = Math.ceil(expedition.maxHp * 0.5)
    panel(`⛺ ${expedition.currentNode?.title || '笔墨营地'} · 选择一项休整`, `
      <p>当前生命：<b>${expedition.hp} / ${expedition.maxHp}</b>　牌库：<b>${expedition.deck.length} 张</b></p>
      <div class="camp-choices">
        <div class="camp-box">
          <h3>🍵 营地休整</h3>
          <p>恢复 ${healAmt} 点生命，以最佳状态迎接后续强敌。</p>
          ${action('campRest', '回复生命', '', 'brush')}
        </div>
        <div class="camp-box">
          <h3>✒️ 手稿红笔批注</h3>
          <p>用红笔永久改造一张卡牌（+20效 / -1费 / 连发摸牌 / 跨系附火·附爆·附电 / 穿盾）！</p>
          ${action('campUpgradeMenu', '选择卡牌改写', '', 'brush')}
        </div>
        <div class="camp-box">
          <h3>🔥 精简牌库</h3>
          <p>移除牌库中 1 张多余的弱牌，提高核心 Combo 的抽牌稳定性。</p>
          ${action('campRemoveMenu', '移除一张牌', '', 'pill', expedition.deck.length <= 6 ? 'disabled' : '')}
        </div>
      </div>`, true, true)
    return
  }

  // 默认显示 7 关路线图
  const r = Records.characters[expedition.heroId - 1]
  const nodesHtml = expedition.nodes.map((n, idx) => {
    const cls = idx < expedition.stage ? 'done' : idx === expedition.stage ? 'current' : ''
    const iconStr = n.type === 'boss' ? '👑' : n.type === 'camp' ? '⛺' : n.type === 'elite' ? '⚔️' : n.type === 'branch' ? '🧭' : n.type === 'workshop' ? '✒️' : n.type === 'event' ? '📜' : '🌲'
    return `<div class="exp-node ${cls} ${n.type === 'boss' ? 'boss' : ''}">
      <div style="font-size:22px">${iconStr}</div>
      <h4>${n.title.split(' · ')[1] || n.title}</h4>
      <small>${idx < expedition.stage ? '已通关' : idx === expedition.stage ? '当前关卡' : n.type === 'branch' ? '二选一路线' : realmOf(n.scene).name}</small>
    </div>`
  }).join('')
  const relicsHtml = expedition.relics.map(id => {
    const x = Relics.find(rr => rr.id === id)
    return x ? `<span class="relic-pill">${x.icon} ${x.name}：${x.desc}</span>` : ''
  }).join(' ')
  const archTop = expedition.deckArchetypes().slice(0, 3).map(a => `${a.tag}(${a.count})`).join(' · ')
  const penCount = expedition.deck.filter(c => c.upgrade).length
  const buildBar = `<p style="margin:6px 0;font-size:13px;opacity:.88">🧭 构筑偏向：<b>${archTop || '均衡'}</b>　｜　✒️ 红笔改造：<b>${penCount} 张</b></p>`
  panel(`🗺️ 纸上远征 · ${r.name} (${expedition.hp}/${expedition.maxHp} 血)`,
    `<div class="exp-map">${nodesHtml}</div>
     ${buildBar}
     <div style="margin:8px 0">${relicsHtml}</div>
     <div class="row between">
       ${action('viewDeck', `查看牌库 (${expedition.deck.length}张)`, '', 'pill')}
       <div class="row">
         ${action('expReset', '放弃重开', '', 'pill')}
         ${action('expEnter', expedition.status === 'battle' ? '继续当前战斗' : '进入下一关 →', '', 'brush')}
       </div>
     </div>`, true)
}

function openCampUpgradeMenu(lockedFlow = false) {
  const list = expedition.deck.map(item => {
    const c = Demo.cards[item.name]
    const upg = item.upgrade ? RedPenUpgrades.find(u => u.id === item.upgrade) : null
    const tags = (c.tags || []).length ? ` [${c.tags.join('/')}]` : ''
    return action('campPickUpgCard:' + item.id,
      `<img src="${imageFor('art' + c.art)}" alt=""><span><b>${c.name}${tags} ${upg ? '✒️' + upg.tag : ''}</b><small>${c.desc}</small></span>`,
      '', 'entry', item.upgrade ? 'disabled' : '')
  }).join('')
  const remain = expedition.pendingUpgrades > 1 ? `（剩余可改 ${expedition.pendingUpgrades} 张）` : ''
  const footer = lockedFlow
    ? ''
    : `<div class="row center">${action('expedition', '返回营地', '', 'pill')}</div>`
  panel(`✒️ 红笔批注 · 选择要改造的卡牌${remain}`, `<p>挑选一张尚未批注的卡牌，赋予它专属红笔词条或跨系标签：</p><div class="catalog transformations">${list}</div>${footer}`, true, true)
}

function openCampUpgradeStamps(cardId) {
  campUpgradeTarget = cardId
  const item = expedition.deck.find(c => c.id === cardId)
  const c = Demo.cards[item.name]
  const eligible = RedPenUpgrades.filter(u => !u.attackOnly || isAttack(c))
  const pool = eligible.slice().sort(() => Math.random() - .5).slice(0, 4)
  campUpgradeChoices = pool
  const btns = pool.map(u => `<div class="camp-box"><h3>✒️ ${u.label}</h3><p>${u.desc}</p>${action('campApplyUpg:' + u.id, '盖章生效', '', 'brush')}</div>`).join('')
  panel(`✒️ 为「${item.name}」选择红笔批注`, `<div class="camp-choices">${btns}</div>`, true, true)
}

function openCampRemoveMenu(canSkip = false) {
  const list = expedition.deck.map(item => {
    const c = Demo.cards[item.name]
    const upg = item.upgrade ? RedPenUpgrades.find(u => u.id === item.upgrade) : null
    return action('campApplyRemove:' + item.id,
      `<img src="${imageFor('art' + c.art)}" alt=""><span><b>${c.name} ${upg ? '✒️' + upg.tag : ''}</b><small>${c.desc}</small></span>`,
      '', 'entry')
  }).join('')
  const remain = expedition.pendingRemovals > 1 ? `（还可删 ${expedition.pendingRemovals} 张）` : ''
  const footer = canSkip
    ? `<div class="row center">${action('expSkipRemove', '跳过删牌，继续前进 →', '', 'pill')}</div>`
    : `<div class="row center">${action('expedition', '返回营地', '', 'pill')}</div>`
  panel(`🔥 精简牌库 · 选择移除卡牌${remain}`, `<div class="catalog transformations">${list}</div>${footer}`, true, true)
}

// === 通用弹窗 ===
function pickPanel() {
  const discard = game.phase === 'discard'
  const count = game.keep, pool = discard ? game.current.hand : game.offer
  const verb = discard ? '弃掉' : '保留'
  panel(discard ? '回合结束 · 弃牌' : '时间老人 · 四选二',
    `<p>请选择要${verb}的 ${count} 张牌。</p><div class="options">${pool.map(c => cardView(c, 'choose')).join('')}</div>
     <div class="row center">${action('confirm', `${verb} ${selection.length}/${count}`, '', 'brush', selection.length === count ? '' : 'disabled')}</div>`, true, true)
}

function proxyPanel() {
  const item = game.current.hand.find(c => c.uid === selected)
  const choices = game.options(item).map(name => {
    const c = Demo.cards[name], reason = game.reason(item, name)
    return action('as:' + name, `<img src="${imageFor('art' + c.art)}" alt=""><span><b>${c.name}</b><small>${reason || c.desc}</small></span>`, '', 'entry', reason ? 'disabled' : '')
  })
  mode = 'proxy'
  panel(item.name + ' · 选择变化牌效', `<div class="catalog transformations">${choices.join('')}</div>`, true)
}

function chooseTarget(as) {
  const piece = game.current.hand.find(c => c.uid === selected)
  if (!piece || game.reason(piece, as)) return
  chosenAs = as
  const c = as ? Demo.cards[as] : cardDef(piece)
  const options = game.targets(c)
  if (options.length === 1) {
    if (sendGuestAction({ kind: 'play', uid: selected, as: as ?? null, side: options[0].side, slot: options[0].slot })) {
      modal.close(); mode = ''; selected = null; paint()
      return
    }
    return commit(game.play(selected, as))
  }
  mode = 'target'
  const groups = [...new Set(options.map(t => t.side))].map(i => {
    const q = game.players[i]
    const items = options.map(({ side, slot }, index) => {
      if (side !== i) return ''
      let name = '选择 ' + heroName(i)
      if (slot === 'neutral') name = '回到中立空间'
      else if (slot === 'home') name = '进入 ' + game.home().name + '（' + game.home().law + '）'
      else if (slot) name = (c.slot ? '替换' : slot === 'shield' ? '攻击' : '拆除') + ' ' + gearText(q.gear[slot])
      else if (c.type === '攻击' && c.kind !== 'box') name = `攻击（预计 ${fmtNum(game.previewDamage(piece, as, game.players[mySeat()], q))} 伤）`
      return action('target:' + index, name, '', slot ? 'pill' : 'pill on')
    })
    return `<section class="targetRow"><img src="${imageFor(artLabel(q.id, 0))}" alt=""><div><h3>${sideName(i)} · ${heroName(i)}　${q.hp}/${q.max}血</h3><div class="row">${items.join('')}</div></div></section>`
  })
  panel(c.name + ' · 选择目标', `<p>${details(piece)}</p>${groups.join('')}`)
}

function decision() {
  mode = 'choices'
  const me = game.players[mySeat()]
  switch (game.phase) {
    case 'counter': {
      const e = game.pending
      panel('圣人 · 以攻抵消', `<p>${heroName(e.source)} 使用「${e.card}」（${e.damage}点）。选一张攻击牌抵消：</p>
        <div class="options">${game.counters(me).map(x => cardView(x, 'counter')).join('')}</div>
        <div class="row center">${action('counter', '保留手牌', '', 'pill')}</div>`, true, true)
      break
    }
    case 'rescue': {
      const q = game.players[game.dying]
      const opts = game.rescueOptions().map((o, i) => action('rescue:' + i, `${o.name} · ${Demo.cards[o.name].desc}`, '', 'pill on')).join('')
      panel('濒死救援', `<p>${roleOf(q).name} 目前 ${q.hp} 血，需回复 ${1 - q.hp} 点救活。</p><div class="row">${opts}</div><div class="row">${action('giveup', '跳过救援', '', 'pill')}</div>`, false, true)
      break
    }
    case 'retain':
      panel('机械臂已毁', `<p>选择保留一件武器：</p><div class="row">${['weapon', 'second'].map(k => action('retain:' + k, gearText(me.gear[k]), '', 'pill')).join('')}</div>`, false, true)
      break
    default: selection = []; pickPanel()
  }
}

function skillPanel() {
  const opts = game.skillOptions()
  if (!opts.length) return
  if (['hide', 'steal'].includes(game.skill)) {
    if (!sendGuestAction({ kind: 'skill', index: 0 })) commit(game.activate(0))
    return
  }
  if (game.skill === 'boost') {
    mode = 'skill'
    const list = opts.map((o, i) => action('skillUse:' + i, o.name, '', 'pill on')).join('')
    panel('星轨爆发 · 选择本回合增幅', `<p>${roleOf(game.current).skill}</p><div class="row center">${list}</div>`)
    return
  }
  mode = 'skill'
  const craft = game.skill === 'craft'
  const list = opts.map((o, i) => craft
    ? action('skillUse:' + i, `<img src="${imageFor('art' + Demo.cards[o.name].art)}" alt=""><span><b>${o.name}</b><small>${Demo.cards[o.name].desc}</small></span>`, '', 'entry')
    : action('skillUse:' + i, `${heroName(o.side)} · 禁用${o.name}牌`, '', 'pill')).join('')
  panel(skillTitles[game.skill], `<p>${roleOf(game.current).skill}</p><div class="${craft ? 'catalog transformations' : 'row'}">${list}</div>`, craft)
}

function setupPanel() {
  panel('自由对战',
    `<div class="row">${[2, 4].map(n => action('count:' + n, n === 4 ? '四人组队 · 2 对 2' : '双人单挑 · 1 对 1', '', 'pill' + (setup.count === n ? ' on' : ''))).join('')}</div>
     <p>开局随机抽取一个战场。选将时可以看到场地效果。拖牌瞄准对手或装备，拖进左下角火炉燃纸。</p>
     <div class="row between"><small>顶部「对战模式」可切换玩法</small>${action('start', '抽取角色开战', '', 'brush')}</div>`)
}

function show(name, arg) {
  if (flash) { stopPlayback(); battleAudio.stopCue(); flash = null; paint(); refreshAudio() }
  mode = name
  switch (name) {
    case 'welcome': openWelcomePanel(); break
    case 'practice': {
      if (netState.active) { panel('练习场', '<p>请先退出联机房间，再进入单人练习。</p>' + action('pvp', '返回房间', '', 'pill')); break }
      const rows = Object.entries(lessons).map(([k, l]) => {
        const c = Demo.cards[l.cards.split(' ')[0]]
        return action('lesson:' + k, `<img src="${imageFor('art' + c.art)}" alt=""><span><b>${l.name}</b><small>${l.hint}</small></span>`, '', 'entry')
      })
      panel('连招练习场', `<p>固定起手，初始 5 墨。四人合战首轮有引导，其他练习有 400 血陪练。练习不会覆盖正式对局。</p><div class="catalog">${rows.join('')}</div>${game.lesson && read(storageKey) ? action('resume', '回到正式对局', 'back', 'pill') : ''}`, true)
      break
    }
    case 'ink': panel('墨力 · 出牌的能量', `<p>${inkHelp}</p><p>先手开局 2 墨，正常每回合 3 墨，第 4 轮起 4 墨。机械超频额外 +1。练习场开局 5 墨。</p>`); break
    case 'state': {
      const [id, key] = arg.split('-')
      const p = game.players[+id]
      const x = statuses(game, p, mySeat() === +id).find(o => o.key === key)
      if (!x) return closePanel()
      panel(heroName(+id) + ' · ' + x.name, `<div class="gearDetail">${x.art ? `<img alt="" src="${imageFor('art' + Demo.cards[x.art].art)}">` : ''}<div><h3>${x.name} ${x.badge}</h3><p>${x.detail}</p></div></div>`)
      break
    }
    case 'expedition': openExpeditionPanel(); break
    case 'map': {
      const list = Realms.map(r => `<div class="entry ${r.key === game.field.key ? 'trial' : ''}">
        <img src="${sceneImage(r.key)}" alt=""><span><b>${r.name} · 【${r.law}】</b><small>${r.lawDesc}</small></span></div>`).join('')
      panel('十大空间法则一览', `<p>当前场地：<b>${game.realmInfo().name}（${game.realmInfo().law}）</b>。使用「飞船」或「空间转换」可切换至本方空间激活对应法则！</p><div class="catalog">${list}</div>`, true)
      break
    }
    case 'library': {
      const types = ['全部', ...Object.keys(categories)]
      const list = Object.values(Demo.cards).filter(c => filter === '全部' || filter === c.type)
      const body = `<div class="row tabs">${types.map(t => action('filter:' + t, t, '', filter === t ? 'pill on' : 'pill')).join('')}</div>
        <div class="catalog">${list.map(c => `<div class="entry"><img src="${imageFor('art' + c.art)}" alt=""><span><b>${c.name} (${c.cost}墨)</b><small>${c.type} · ${(c.tags || []).join('/')} · ${c.detail || c.desc} ${cardHint(c)}</small></span></div>`).join('')}</div>`
      panel('战斗图鉴 · ' + list.length + ' 种', body, true)
      break
    }
    case 'viewDeck': {
      if (!expedition) return
      const body = `<div class="catalog">${expedition.deck.map(item => {
        const c = Demo.cards[item.name], upg = item.upgrade ? RedPenUpgrades.find(u => u.id === item.upgrade) : null
        return `<div class="entry"><img src="${imageFor('art' + c.art)}" alt=""><span><b>${c.name} ${upg ? '✒️' + upg.tag : ''}</b><small>${c.cost}墨 · ${c.desc}</small></span></div>`
      }).join('')}</div>`
      panel(`远征个人牌库（${expedition.deck.length} 张）`, body, true)
      break
    }
    case 'review':
    case 'history': {
      const rows = name==='review' ? lastTurn?.notes : recent
      if (rows?.length) {
        panel(name==='review' ? '回合回顾' : '最近战况',
          '<div class="row reportTabs">'+action('fullHistory','全部记录','log','pill')+
          (name==='review'?action('history','最近战况','','pill'):'')+'</div>'+
          '<ol class="battleReport">'+reportRows(rows,imageFor)+'</ol>')
        if (name==='history') modal.querySelector('.body').scrollTop=modal.querySelector('.body').scrollHeight
        break
      }
    }
    // No in-session actions yet. Loaded saves retain the complete text log.
    case 'fullHistory': {
      let last = 0
      const lines = game.history.map(log => {
        const title = last !== log.round ? `<h4>第 ${log.round} 轮</h4>` : ''
        last = log.round
        return `${title}<div class="event"><b>${heroName(log.side)}</b> ${log.text}</div>`
      }).join('')
      const latest = lastMove ? '<section class="latestMove"><h3>上一招 · ' + lastMove.title + '</h3>' +
        artStrip(lastMove.cards) + '<b>' + lastMove.who + '</b><p>' + lastMove.line + '</p><p>' + lastMove.note + '</p></section>' : ''
      panel('对战记录', lines + latest)
      modal.querySelector('.body').scrollTop = modal.querySelector('.body').scrollHeight
      break
    }
    case 'help': {
      const entries = [
        ['出牌与墨力', '手牌右上角标的是墨力消耗。拖攻击牌到对方身上，或先选牌再点目标。拖牌进左下角火炉可换 1 墨和 10 护盾，每回合一次。每回合摸 3 张，结束时多于 8 张要弃掉。击倒所有对手就赢。'],
        ['能一起打的牌会亮起', '选牌后点「一起打」，或逐张打出。每一击单独计算防御和暗置，目标倒下就停止。'],
        ...Object.values(comboRules).map(r => [r.title, r.hint]),
        ['防具和护盾', '防具先挡，护盾再挡，剩下才扣血。把攻击牌拖到敌方装备图标上，瞄准后松手就能单独攻击它。'],
        ['暗置和蓄力', '暗置最多两张，挨打时自动翻开一张。蓄力攻击下回合落地，可用梦游、麻醉剂或拦截导弹打断。'],
        ['查看战况', '当前行动的角色会向前一步。点角色身边的道具、状态或顶部场地查看规则。自己和队友的血条是绿色，敌人是红色。上方飘过每次出招，点「战报」可以回看。选牌时的预计扣血不含未知暗牌和临时抵消。']
      ]
      panel('玩法与连招', action('practice', '去练一招', 'skill', 'pill on') + entries.map(([h, t]) => `<h3>${h}</h3><p>${t}</p>`).join(''))
      break
    }
    case 'pile': {
      const pile = game.mode === 'expedition' ? game.playerPile : game.pile
      const disc = game.mode === 'expedition' ? game.playerDiscard : game.discard
      panel('牌库状态', `<p>剩余抽牌堆 <b>${pile.length}</b> 张，弃牌堆 <b>${disc.length}</b> 张。摸空后自动洗回。</p>`)
      break
    }
    case 'gear': {
      const [side, slot] = arg.split('-')
      const item = equippedItems(game.players[+side]).find(x => x.slot === slot)
      if (!item) return closePanel()
      panel(`${heroName(+side)} · ${item.name}`, `<div class="gearDetail"><img src="${imageFor('art' + item.art)}" alt=""><div><h3>${item.stat}</h3><p>${item.detail}</p></div></div>`)
      break
    }
    case 'profile': {
      const p = game.players[+arg], r = roleOf(p)
      const gear = equippedItems(p)
      panel(`${r.name} · ${sideName(+arg)}`,
        `<p>生命 ${p.hp}/${p.max}　攻击 +${game.bonus(p)}　手牌 ${p.hand.length}　墨力 ${p.ap}/${p.maxAp}</p>
         <h3>固有能力</h3><p>${r.skill || r.desc || ''}</p>
         <h3>装备栏</h3>${gearSummary(p,gear,imageFor)}
         <h3>当前状态</h3><div class="row">${statuses(game, p, +arg === mySeat()).map(x => action('state:' + arg + '-' + x.key, x.name + ' ' + x.badge, '', 'pill')).join('') || '无'}</div>
         <h3>暗置盖牌</h3><p>${p.side === mySeat() ? (p.traps.map(t => t.name).join('、') || '无') : `暗置了 ${p.traps.length} 张牌`}</p>`)
      break
    }
    case 'setup':
      if (netState.active) { net.close(); netState = { active: false, role: null, mySeat: 0, roomCode: '', inviteUrl: '', status: '未联机' }; syncNav() }
      setup = { count: game.players.length === 4 ? 4 : 2 }
      setupPanel()
      break
    case 'pvp':
      openPvpPanel()
      break
    case 'over': {
      if (game.mode === 'expedition' && expedition) {
        if (expedition.status === 'battle') expedition.onBattleEnd(game)
        openExpeditionPanel()
        return
      }
      if (game.lesson) {
        panel(outcome(), action('lesson:' + game.lesson, '再练一次', '', 'brush') + action('practice', '换一招', '', 'pill'))
        break
      }
      panel(outcome(), `<p>第 ${game.round} 轮 · ${game.alive.map(p => `${roleOf(p).name} 剩 ${fmtNum(p.hp)} 血`).join('，') || '双方全灭'}</p>
        <div class="row center">${action('history', '查看战报', 'log', 'pill')}${action(netState.active ? 'pvpRematch' : 'setup', '再来一局', '', 'brush')}</div>`)
      break
    }
  }
}

function openPvpPanel(prefillRoom = '') {
  mode = 'pvp'
  const connected = netState.active && net.isOpen()
  const hostWait = netState.active && netState.role === 'host' && !connected
  let body = ''
  if (connected) {
    body = `<p style="color:#167a34;font-weight:700">🟢 已建立 WebRTC 点对点实时联机！房间号：<b>${netState.roomCode}</b>（你是${netState.role === 'host' ? '房主 · 先手' : '访客 · 后手'}） · 实时延迟：<b id="pvpPingLive">${pingBadge().replace(/^ · /, '') || '测速中'}</b></p>
      <div class="row center">
        ${netState.role === 'host' ? action('pvpRematch', '重新洗牌开战', '', 'brush') : ''}
        ${action('close', '返回对局', '', 'pill on')}
        ${action('pvpLeave', '断开联机', '', 'pill')}
      </div>`
  } else if (hostWait) {
    body = `<p>房间已创建！将下方房间号或邀请链接发给好友，好友打开即可直连开战：</p>
      <div class="camp-box" style="margin:10px 0">
        <h3 style="font-size:26px;letter-spacing:3px">${netState.roomCode}</h3>
        <p style="min-height:0;word-break:break-all;font-size:12px">${netState.inviteUrl}</p>
        <div class="row center" style="margin-top:8px">
          ${action('pvpCopy', '📋 复制邀请链接', '', 'brush')}
          ${action('pvpLeave', '取消等待', '', 'pill')}
        </div>
      </div>
      <p style="text-align:center;color:#7a5a3a">⏳ ${netState.status}</p>`
  } else {
    body = `<p>基于 <b>WebRTC 点对点直连</b>，无需服务器，在 GitHub Pages 上即可直接与好友 1v1 联机对战！</p>
      <div class="camp-choices">
        <div class="camp-box">
          <h3>🏠 创建房间（房主）</h3>
          <p>生成房间号与一键邀请链接，好友点开即连。</p>
          ${action('pvpHost', '创建联机房间', '', 'brush')}
        </div>
        <div class="camp-box">
          <h3>🔗 加入房间（好友）</h3>
          <p>输入好友发来的 6 位房间号（如 PB1234）：</p>
          <input id="pvpRoomInput" value="${prefillRoom}" placeholder="例如 PB1234" style="width:86%;padding:6px 10px;border-radius:6px;border:1.5px solid #6b4e34;margin-bottom:8px;text-align:center;font-weight:700;text-transform:uppercase">
          ${action('pvpJoin', '加入对战', '', 'brush')}
        </div>
      </div>
      <p id="pvpStatusText" style="text-align:center;color:#a3281d;font-weight:700">${netState.status !== '未联机' ? netState.status : ''}</p>`
  }
  panel('🌐 实时联机对战（WebRTC P2P）', body, true)
}

function position(i) {
  const arena = $('battleFx').getBoundingClientRect()
  const slotIdx = displaySlot(i)
  const box = $('p' + slotIdx).querySelector('.portrait').getBoundingClientRect()
  return {
    x: (box.x + box.width / 2 - arena.x) / arena.width,
    y: (box.y + box.height * .48 - arena.y) / arena.height,
    feet: (box.bottom - arena.y) / arena.height,
    scale: game.players.length === 2 ? 1 : Math.min(1, box.height / (arena.height * .59))
  }
}

// One clock for the actors, canvas effects and health bars.
function stopPlayback() {
  if (playback) {
    playback.finishNotice?.()
    cancelAnimationFrame(playback.frame)
    playback.animations.forEach(a => a.cancel())
    playback.oldScene?.remove()
    playback = null
  }
  $('table').classList.remove('landed')
  $('merge').replaceChildren()
  document.querySelectorAll('.assisting').forEach(el=>el.classList.remove('assisting'))
  document.querySelectorAll('.striking').forEach(el => el.classList.remove('striking'))
  stopReaction()
  battleEffects.stop()
}

function animateShot(el, keys, duration, delay = 0) {
  const a = el.animate(keys, { duration, delay, fill: 'both', easing: 'linear' })
  a.pause()
  playback.animations.push(a)
}

function camera(ev, cue, point, origin, card) {
  const at = cue.duration * cue.impact
  const power = ev.combos?.length || ev.damage >= 50 || ev.realm || ev.overclock || ev.trap
  const actor = $('p' + displaySlot(ev.source))
  playback.hold = frameStrike(animateShot,ev,cue,point,origin,card,actor,actor.parentNode)
  playback.total += playback.hold
  const helper = ev.combos?.find(c=>c.assist!=null)
  if (!ev.trap && !ev.negated && !ev.charging && (ev.combos?.length || ev.overclock)) {
    if (helper) $('p'+displaySlot(helper.assist)).classList.add('assisting')
    assemble($('merge'),lastMove.cards,lastMove.effect,at,animateShot,imageFor,helper ? heroName(helper.assist) : '')
  }
  game.players.forEach((p,i) => {
    const delta = ev.after?.[i] - ev.before?.[i]
    const seat = $('p' + displaySlot(i))
    const direction = displaySlot(i)%2 ? 1 : -1
    receiveStrike(animateShot,seat,at,direction,delta,ev)
    const hit = seat.querySelector('.hit')
    if (!hit) return
    seat.classList.add('pending-hit')
    // Healing rises softly. A fully absorbed hit settles in place, without a damage kick.
    const keys = delta > 0 ? [
      { opacity:0, transform:'translateY(25%) scale(.8)' },
      { opacity:1, transform:'translateY(0) scale(1)', offset:.19 },
      { opacity:1, transform:'translateY(-46%) scale(1)', offset:.72 },
      { opacity:0, transform:'translateY(-84%) scale(.97)' }
    ] : !delta ? [
      { opacity:0, transform:'scale(1.18)' },
      { opacity:1, transform:'scale(1)', offset:.11 },
      { opacity:1, transform:'translateY(-12%)', offset:.74 },
      { opacity:0, transform:'translateY(-42%)' }
    ] : [
      { opacity:0, transform:'translateY(25%) scale(1.9)' },
      { opacity:1, transform:'translateY(0) scale(.93)', offset:.1 },
      { opacity:1, transform:'translateY(-9%) scale(1.09)', offset:.18 },
      { opacity:1, transform:'translateY(-36%) scale(1)', offset:.66 },
      { opacity:0, transform:'translateY(-88%) scale(.87)' }
    ]
    animateShot(hit, keys, Math.min(1460, playback.total - playback.hold - at), at)
  })
  if ((power || ev.charging || ev.skill) && ev.skill !== 'burn') {
    const legend = $('legend')
    legend.textContent = ev.trap ? '暗置触发' : ev.seal ? '禁用' + ev.seal + '牌' : lastMove.title
    if (ev.seal || ev.overclock || ev.realm && !ev.tick || ev.trap || ev.combos?.length && !ev.negated && !ev.charging) {
      const caption = document.createElement('small')
      caption.textContent = ev.seal ? heroName(ev.target) + ' · 持续一个行动回合' :
        ev.trap ? ev.trap : ev.overclock ? '下回合起 · 每回合多 1 墨' :
        ev.realm ? realmOf(ev.realm).law : ev.combos.map(c => '伤害 +'+c.bonus).join(' · ')+(ev.piercing?' · 穿盾':'')
      if (helper && !ev.trap && !ev.charging && !ev.negated) caption.textContent = heroName(helper.assist)+'助攻 · '+caption.textContent
      legend.append(caption)
    }
    legend.dataset.kind = lastMove.effect
    animateShot(legend, [
      { opacity:0, transform:'translateY(-15%) scale(1.65) rotate(-6deg)' },
      { opacity:1, transform:'scale(.95) rotate(-3deg)', offset:.1 },
      { opacity:1, transform:'scale(1) rotate(-3deg)', offset:.17 },
      { opacity:1, transform:'scale(1.04) rotate(-3deg)', offset:.76 },
      { opacity:0, transform:'translateY(-22%) scale(1.06) rotate(-3deg)' }
    ], Math.min(1750, playback.total-playback.hold-at), at)
  }
}

// Rules resolve before playback. Keep existing badges and equipment on stage
// until the contact frame.
function statusSnapshot() {
  return game.players.map((p,i) => {
    const seat = $('p' + displaySlot(i))
    return {
      marks: seat.querySelector('.marks-row,.loadout')?.cloneNode(true),
      gear: seat.querySelector('.equipmentRing')?.cloneNode(true),
      shield: seat.querySelector('.hp-shield-num')?.cloneNode(true),
      ring: seat.querySelector('.shieldState')?.cloneNode(true),
      side: seat.querySelector('.nameplate .side')?.cloneNode(true),
      bar: seat.querySelector('.hp-track')?.cloneNode(true)
    }
  })
}

function stageStatuses(previous) {
  const swaps = []
  previous?.forEach((before,i) => {
    const seat = $('p' + displaySlot(i))
    const swap = (parent, selector, cached) => {
      const after = parent.querySelector(selector)
      const prior = cached?.cloneNode(true) || document.createComment('pending')
      if (after) after.replaceWith(prior)
      else parent.append(prior)
      swaps.push(() => after ? prior.replaceWith(after) : prior.remove())
    }
    swap(seat.querySelector('.stats'), '.marks-row,.loadout', before.marks)
    swap(seat.querySelector('.portrait'), '.equipmentRing', before.gear)
    swap(seat.querySelector('.hp'), '.hp-shield-num', before.shield)
    swap(seat, '.shieldState', before.ring)
    if (before.side) swap(seat.querySelector('.nameplate'), '.side', before.side)
    if (before.bar) {
      before.bar.classList.add('showing-prior')
      before.bar.querySelector('.hp-ghost')?.remove()
      before.bar.querySelector('.projection')?.remove()
      swap(seat.querySelector('.stats'), '.hp-track', before.bar)
    }
  })
  return () => swaps.forEach(restore => restore())
}

function startPlayback(ev, previous) {
  const cue = cueFor(ev), card = Demo.cards[ev.card]
  const moving = motionOn(), speed = playRate
  const point = position(ev.target), origin = position(ev.source)
  const state = playback = {
    animations: [], total: durationFor(ev) * speed, elapsed: 0, epoch: performance.now(), frame: 0
  }
  // Measure the new slot before stageStatuses swaps the old loadout back in.
  const attachment = moving && card?.slot && !ev.negated &&
    $('p'+displaySlot(ev.target)).querySelector('.gearIcon.attaching')
  let dock
  if (attachment) {
    const rect = attachment.getBoundingClientRect(), area = $('battleFx').getBoundingClientRect()
    dock = { x: rect.left+rect.width/2-area.left, y: rect.top+rect.height/2-area.top, size: rect.width }
  }
  const reveal = stageStatuses(moving ? previous : null)
  // Aim at the old icon before the destroyed gear disappears on contact.
  if (ev.slot && card && isAttack(card) && !ev.negated) {
    const gear = document.querySelector(`.gearIcon[data-act="gear:${ev.target}-${ev.slot}"]`)
    if (gear) {
      const rect = gear.getBoundingClientRect(), area = $('battleFx').getBoundingClientRect()
      point.x = (rect.left+rect.width/2-area.left)/area.width
      point.y = (rect.top+rect.height/2-area.top)/area.height
      point.scale *= .72
      if (ev.removed || (ev.slot === 'cage' && !game.players[ev.target].cage) ||
          (ev.slot === 'shield' && ev.prevented && !game.players[ev.target].gear.shield)) {
        point.broken = { image: gear.querySelector('img'), size:rect.width }
      }
      gear.classList.add('aimed')
    }
  }
  const revealNotice = postMove($('feed'),game,mySeat(),ev,skillTitles,imageFor)
  const board = game, seat = mySeat()
  const updateNotice = () => {
    const row = noteAction(board,ev,revealNotice(),seat)
    recent.push(row)
    if (recent.length>36) recent.shift()
    if (lastTurn && !lastTurn.closed) lastTurn.notes.push(row)
  }
  state.finishNotice = updateNotice
  if (moving) camera(ev, cue, point, origin, card)
  const wide = ['acid','sacrifice','medics'].includes(card?.kind)
  const targets = moving && wide ? game.players.flatMap((p,i) => {
    if (p.dead && ev.before?.[i] <= 0) return []
    if (card.kind === 'acid' && (p.team === game.players[ev.source].team || p.hidden || p.smoke != null)) return []
    if (card.kind !== 'acid' && ev.after?.[i] === ev.before?.[i]) return []
    return [position(i)]
  }) : null
  const draw = moving && battleEffects.play({ ...ev, point, origin, targets, dock }, card, cue)
  const reaction = moving && playReaction($('reaction'), lastMove.effect, ev, point, cue.impact)
  let landed = false
  function frame(now) {
    if (playback !== state) return
    const elapsed = state.elapsed = Math.max(0, now - state.epoch) * speed
    const poseMs = motionTime(elapsed, cue.duration*cue.impact, state.hold)
    const progress = Math.min(1, poseMs / cue.duration)
    if (!landed && (!moving || progress >= cue.impact)) {
      landed = true
      reveal()
      updateNotice()
      showChain($('chain'),ev,true)
      game.players.forEach((p,i) => $('p'+displaySlot(i)).classList.toggle('wounded', !p.dead && (ev.after?.[i] ?? p.hp)<=p.max*.28))
      state.finishNotice = null
      if (card?.kind === 'realm') paintRealm(game.field, moving)
      $('table').classList.add('landed')
      document.querySelectorAll('.pending-hit').forEach(el => el.classList.remove('pending-hit'))
      refreshAudio()
    }
    if (moving) {
      state.animations.forEach(a => { a.currentTime = poseMs })
      reaction?.(progress)
      draw(progress)
    }
    if (moving && elapsed < state.total) state.frame = requestAnimationFrame(frame)
  }
  state.duration = state.total / speed
  frame(state.epoch)
  battleAudio.paper('place')
  battleAudio.cue({ ...cue, duration: cue.duration / speed }, ev, displaySlot(ev.target) % 2)
}

function advance(result, fromRemote = false) {
  stopPlayback()
  const previous = result && !result.tick && !result.landed && lastGame === game && motionOn()
    ? statusSnapshot() : null
  if (lastGame !== game && !(fromRemote && netState.active && lastGame?.mode === 'pvp' && game.mode === 'pvp')) {
    $('feed').replaceChildren()
    lastTurn = null
    recent = []
    overwritingHand = true
  }
  if (lastTurn && !lastTurn.closed && isMyTurn() && game.current.turn>lastTurn.turn &&
      !result && !game.pulses?.length && game.phase==='play') lastTurn.closed=true
  selected = null
  flash = result || null
  if (lastGame !== game) { lastMove = null; lastGame = game }
  if (flash) lastMove = describeMove(flash)
  paint()
  if (!fromRemote) syncToPeer(result || null)
  if (result) startPlayback(result, previous)
  else refreshAudio()
  schedule()
}

function schedule() {
  clearTimeout(timer)
  if (document.hidden && !netState.active) return
  if (modal.open) return
  const authority = !netState.active || netState.role === 'host'
  if (flash) {
    const remaining = Math.max(120, playback.duration - (performance.now() - playback.epoch))
    timer = setTimeout(() => advance(null, true), remaining)
  } else if (authority && game.pulses?.length) {
    advance(game.pulses.shift())
  } else if (authority && game.phase === 'play' && game.volley) {
    advance(game.nextCombo())
  } else if (game.phase === 'over') show('over')
  else if (netState.active) {
    if (isMyDecision() && game.phase !== 'play') decision()
  } else if (game.actor !== 0) timer = setTimeout(() => advance(game.lesson==='squad' ? practiceStep(game) : game.aiStep()), 710)
  else if (game.phase !== 'play') decision()
}

function commit(result) { modal.close(); mode = ''; advance(result) }
function closePanel() { modal.close(); mode = ''; if (game.phase !== 'over' || flash) schedule() }

function act(key) {
  const idx = key.indexOf(':')
  const a = idx === -1 ? key : key.slice(0, idx)
  const b = idx === -1 ? undefined : key.slice(idx + 1)
  battleAudio.unlock()
  if (a !== 'audio' && !flash) refreshAudio()

  switch (a) {
    case 'close': closePanel(); break
    case 'resume': game = DuelV2.restore(read(storageKey)); commit(); break
    case 'lesson':
      if (!netState.active && lessons[b]) {
        game = practice(b); battleAudio.stopCue(); commit()
      }
      break
    case 'combo': {
      if (flash || !isMyTurn()) break
      const options = game.comboOptions(selected)
      if (!options.length) break
      comboIndex = (comboIndex + 1) % options.length
      paint()
      break
    }
    case 'volley': {
      const [index, side] = b.split('-').map(Number)
      const option = game.comboOptions(selected)[index]
      if (!option || comboIndex !== index || !canUseHand() ||
          !game.enemies.some(q => q.side === side && !q.hidden && q.smoke == null)) break
      const ids = option.pieces.map(x => x.uid)
      if (sendGuestAction({ kind: 'combo', ids, side })) { modal.close(); mode = ''; selected = null; paint() }
      else commit(game.startCombo(ids, side))
      break
    }
    case 'voice': {
      prefs.voice = !(prefs.voice && prefs.sound)
      if (prefs.voice) prefs.sound = true
      save('paper-prefs-v2', prefs)
      syncNav(); refreshAudio()
      break
    }
    case 'audio': {
      const enable = !(prefs.music || prefs.sound)
      prefs.music = enable; prefs.sound = enable
      save('paper-prefs-v2', prefs)
      syncNav(); refreshAudio()
      break
    }
    case 'filter': filter = b; show('library'); break
    case 'count': setup.count = +b; setupPanel(); break
    case 'start':
      net.close()
      netState = { active: false, role: null, mySeat: 0, roomCode: '', inviteUrl: '', status: '未联机' }
      syncNav()
      draftState = { context: 'duel', count: setup.count || 2, scene: randomScene(), options: drawThreeHeroes(), rerolls: 1 }
      openDraftPanel()
      break
    case 'draftReroll':
      if (draftState && draftState.rerolls > 0) {
        draftState.rerolls--
        draftState.options = drawThreeHeroes(draftState.options)
        openDraftPanel()
      }
      break
    case 'expToggleAll':
      expPickAll = !expPickAll
      openExpeditionPanel()
      break
    case 'draftPick': {
      const heroId = +b
      if (!draftState) break
      if (draftState.context === 'expedition') {
        draftState = null
        expedition = new Expedition(heroId)
        openExpeditionPanel()
      } else if (draftState.context === 'pvp') {
        draftState.lockedHero = heroId
        if (netState.role === 'host') {
          pvpDraft.hostHero = heroId
          openDraftPanel()
          tryStartPvpAfterDraft()
        } else {
          net.send({ type: 'draftPick', heroId })
          stopDraftRetry()
          draftRetryTimer = setInterval(() => {
            if (draftState?.lockedHero && netState.active && netState.role === 'guest') {
              net.send({ type: 'draftPick', heroId: draftState.lockedHero })
            } else stopDraftRetry()
          }, 1500)
          openDraftPanel()
        }
      } else {
        const count = draftState.count || 2
        const scene = draftState.scene || 'peak'
        const others = Records.characters.filter(c => c.power && c.id !== heroId).map(c => c.id)
        for (let i = others.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[others[i], others[j]] = [others[j], others[i]]
        }
        const ids = [heroId, ...others.slice(0, count - 1)]
        draftState = null
        game = new DuelV2({ count, ids, scene, mode: 'duel' })
        battleAudio.stopCue(); commit()
      }
      break
    }
    case 'pvpHost':
      netState = { active: true, role: 'host', mySeat: 0, roomCode: '生成中...', inviteUrl: '', status: '正在连接信令服务器...' }
      openPvpPanel()
      net.host({
        onReady: ({ code, inviteUrl }) => {
          netState.roomCode = code; netState.inviteUrl = inviteUrl; netState.status = '等待好友加入房间...'
          syncNav(); openPvpPanel()
        },
        onConnect: () => {
          netState.status = '好友已加入！进入三选一选将...'
          syncNav(); startPvpDraft()
        },
        onMessage: handlePeerMessage,
        onPing: updatePingUI,
        onClose: () => {
          netState.status = '对方已断开连接（房间仍可重连，或点击取消等待）'
          syncNav(); openPvpPanel()
        },
        onWarn: msg => {
          netState.status = '⚠️ ' + msg
          openPvpPanel()
        },
        onError: err => {
          netState.status = '联机出错：' + (err?.message || err)
          netState.active = false; syncNav(); openPvpPanel()
        }
      })
      break
    case 'pvpJoin': {
      const code = ($('pvpRoomInput')?.value || b || '').trim().toUpperCase()
      if (!/^PB\d{4}$/.test(code)) {
        netState.status = '请输入正确的房间号，格式如 PB1234'
        openPvpPanel()
        break
      }
      netState = { active: true, role: 'guest', mySeat: 1, roomCode: code, inviteUrl: '', status: `正在连接房间 ${code}...` }
      openPvpPanel(code)
      net.join(code, {
        onConnect: () => {
          netState.status = '连接成功！等待房主发牌...'
          syncNav(); openPvpPanel()
        },
        onMessage: handlePeerMessage,
        onPing: updatePingUI,
        onClose: () => {
          netState.status = '与房主断开连接'
          netState.active = false; syncNav(); openPvpPanel()
        },
        onError: err => {
          netState.status = '加入失败：' + (err?.message || '房间不存在或网络受限')
          netState.active = false; syncNav(); openPvpPanel(code)
        }
      })
      break
    }
    case 'pvpCopy':
      navigator.clipboard?.writeText(netState.inviteUrl).then(() => {
        netState.status = '✅ 邀请链接已复制！快发给好友吧'
        openPvpPanel()
      }).catch(() => {})
      break
    case 'pvpRematch':
      if (netState.active && netState.role === 'host') {
        startPvpDraft()
      }
      break
    case 'pvpResync':
      if (netState.active) {
        if (netState.role === 'guest') {
          if (draftState?.lockedHero) net.send({ type: 'draftPick', heroId: draftState.lockedHero })
          else net.send({ type: 'needSync' })
        } else if (netState.role === 'host') {
          if (draftState && pvpDraft.hostHero && pvpDraft.guestHero) tryStartPvpAfterDraft()
          else if (!draftState) syncToPeer(null)
        }
      }
      break
    case 'pvpLeave':
      stopDraftRetry()
      net.close()
      netState = { active: false, role: null, mySeat: 0, roomCode: '', inviteUrl: '', status: '已断开联机' }
      syncNav(); openPvpPanel()
      break
    case 'openTitle':
      closePanel()
      showTitleScreen()
      break
    case 'titleGo':
      hideTitleScreen()
      if (b === 'expedition') openExpeditionPanel()
      else if (b === 'squad') act('lesson:squad')
      else if (b === 'continue') { /* 直接留在当前战场 */ }
      else if (b) act(b)
      break
    case 'expStart':
      expedition = new Expedition(+b)
      openExpeditionPanel(); break
    case 'expPickRelic':
      expedition.pickStarterRelic(b)
      openExpeditionPanel(); break
    case 'expBranch': {
      const nextDuel = expedition.chooseBranch(+b)
      if (nextDuel) { game = nextDuel; battleAudio.stopCue(); commit() }
      else openExpeditionPanel()
      break
    }
    case 'expEvent':
      expedition.chooseEvent(b)
      openExpeditionPanel(); break
    case 'expSkipRemove':
      expedition.skipWorkshopRemove()
      openExpeditionPanel(); break
    case 'expReset':
      Expedition.clear(); expedition = null
      openExpeditionPanel(); break
    case 'expEnter': {
      if (expedition.status === 'battle' && game.mode === 'expedition' && game.phase !== 'over') {
        closePanel(); return
      }
      const nextDuel = expedition.startCurrentNode()
      if (nextDuel) { game = nextDuel; battleAudio.stopCue(); commit() }
      else openExpeditionPanel()
      break
    }
    case 'expContinue': show('over'); break
    case 'expPick':
      expedition.pickRewardCard(b || null)
      openExpeditionPanel(); break
    case 'campRest':
      expedition.campRest(); openExpeditionPanel(); break
    case 'campUpgradeMenu': openCampUpgradeMenu(); break
    case 'campPickUpgCard': openCampUpgradeStamps(+b); break
    case 'campApplyUpg':
      expedition.campUpgrade(campUpgradeTarget, b); openExpeditionPanel(); break
    case 'campRemoveMenu': openCampRemoveMenu(); break
    case 'campApplyRemove':
      expedition.campRemove(+b); openExpeditionPanel(); break
    case 'scroll':
      $('hand').scrollBy({ left: Number(b) * $('hand').clientWidth * .72, behavior: motionOn() ? 'smooth' : 'instant' })
      break
    case 'hand':
      if (!canUseHand()) return
      battleAudio.paper(selected === +b ? 'place' : 'slide')
      comboIndex = -1
      selected = selected === +b ? null : +b
      paint(); break
    case 'cancel': selected = null; paint(); break
    case 'furnace':
      if (!canUseHand() || game.current.burnedThisTurn) break
      if (selected != null) burn(selected)
      else hintAt($('furnace'))
      break
    case 'play': {
      if (!isMyTurn() || selected == null || flash) break
      const piece = game.current.hand.find(c => c.uid === selected)
      if (game.isProxy(cardDef(piece))) proxyPanel()
      else chooseTarget()
      break
    }
    case 'trap':
      if (isMyTurn() && selected != null && !flash) {
        if (!sendGuestAction({ kind: 'trap', uid: selected })) advance(game.setTrap(selected))
      }
      break
    case 'target': {
      const item = game.current.hand.find(c => c.uid === selected)
      const c = chosenAs ? Demo.cards[chosenAs] : cardDef(item)
      const opt = game.targets(c)[+b]
      if (sendGuestAction({ kind: 'play', uid: selected, as: chosenAs, side: opt.side, slot: opt.slot })) {
        modal.close(); mode = ''; selected = null; paint()
      } else commit(game.play(selected, chosenAs, opt.side, opt.slot))
      break
    }
    case 'skill': skillPanel(); break
    case 'skillUse':
      if (sendGuestAction({ kind: 'skill', index: +b })) { modal.close(); mode = '' }
      else commit(game.activate(+b))
      break
    case 'counter':
      if (sendGuestAction({ kind: 'counter', uid: b == null ? null : +b })) { modal.close(); mode = '' }
      else commit(game.counter(b == null ? null : +b))
      break
    case 'retain':
      if (sendGuestAction({ kind: 'retain', slot: b })) { modal.close(); mode = '' }
      else { game.retain(b); commit() }
      break
    case 'rescue': {
      const pick = game.rescueOptions()[+b]
      if (sendGuestAction({ kind: 'rescue', uid: pick.uid, name: pick.name })) { modal.close(); mode = '' }
      else commit(game.saveLife(pick.uid, pick.name))
      break
    }
    case 'giveup':
      if (sendGuestAction({ kind: 'giveup' })) { modal.close(); mode = '' }
      else { game.concede(); commit() }
      break
    case 'end':
      if (!flash && !game.volley && isMyTurn()) {
        lastTurn = { turn:game.current.turn, health:game.players.map(p=>p.hp), notes:[], closed:false }
        if (!sendGuestAction({ kind: 'end' }) && game.end()) advance()
      }
      break
    case 'choose': {
      const max = game.keep
      if (selection.includes(+b)) selection = selection.filter(c => c !== +b)
      else if (selection.length < max) selection.push(+b)
      pickPanel(); break
    }
    case 'confirm':
      if (sendGuestAction({ kind: 'choose', ids: selection })) { modal.close(); mode = '' }
      else if (game.choose(selection)) commit()
      break
    default: show(a, b)
  }
}

function canUseHand() {
  const titleEl = $('titleScreen')
  return (!titleEl || titleEl.hidden) && !modal.open && isMyTurn() && game.phase === 'play' && !flash && !game.volley
}

function burn(uid) {
  if (!sendGuestAction({ kind:'burn', uid })) advance(game.burnCard(uid))
}

function selectedCombo(uid) {
  if (comboIndex < 0) return null
  const option = game.comboOptions(selected)[comboIndex]
  return option?.pieces.some(c => c.uid === uid) ? option : null
}

function playAt(uid, side, slot) {
  const piece = game.current.hand.find(c => c.uid === uid)
  if (!canUseHand() || !piece || game.reason(piece)) return
  if (selectedCombo(uid)) {
    if (side != null && !slot) act('volley:' + comboIndex + '-' + side)
    return
  }
  const c = cardDef(piece)
  const options = game.targets(c)
  if (side == null && options.length > 1) {
    selected = uid
    return chooseTarget()
  }
  const target = side == null ? options[0] : options.find(t => t.side === side && t.slot === slot)
  if (!target) return
  if (!sendGuestAction({ kind:'play', uid, as:null, ...target })) {
    advance(game.play(uid,null,target.side,target.slot))
  }
}

const dragSystem = createCardDragSystem({
  getGame: () => game,
  getMySeat: mySeat,
  selectedCombo,
  canInteract: canUseHand,
  onSound: name => { battleAudio.unlock(); battleAudio.paper(name) },
  onBurn: burn,
  onTrap: uid => { if (!sendGuestAction({ kind:'trap', uid })) advance(game.setTrap(uid)) },
  onProxy: uid => { selected = uid; proxyPanel() },
  onPlay: playAt
})

window.addEventListener('resize', checkHandOverflow)
document.addEventListener('visibilitychange', () => {
  battleAudio.visibility(prefs, battleStage(game))
  if (netState.active) return
  if (document.hidden) clearTimeout(timer)
  else {
    if (playback) playback.epoch = performance.now() - playback.elapsed / playRate
    schedule()
  }
})
document.addEventListener('pointerdown', () => { battleAudio.unlock(); refreshAudio() }, { once: true })
document.addEventListener('click', e => {
  if (dragSystem.shouldSuppressClick(e)) return
  const btn = e.target.closest('button[data-act]')
  // Two taps offer the same exact targeting to keyboard and touch players.
  if (btn && canUseHand() && $('table').classList.contains('targeting')) {
    const [kind,arg] = btn.dataset.act.split(':')
    if (kind === 'profile' || kind === 'gear') {
      const [side,slot] = arg.split('-')
      return playAt(selected,+side,slot || (game.current.cage ? 'cage' : ''))
    }
  }
  if (btn) { act(btn.dataset.act); return }
  if (e.target === modal && !['choices', 'expedition'].includes(mode)) closePanel()
})
modal.addEventListener('cancel', e => { e.preventDefault(); if (mode !== 'choices') closePanel() })
document.addEventListener('keydown', e => {
  if (modal.open || !isMyTurn() || flash || game.phase !== 'play') return
  if (e.key === 'Escape') act('cancel')
  if (/^[1-9]$/.test(e.key)) {
    const piece = game.current.hand[Number(e.key) - 1]
    if (piece) act('hand:' + piece.uid)
  }
})

function openWelcomePanel() {
  mode = 'welcome'
  const modes = [
    ['setup', '自由对战', '选角色 · 单挑或四人组队', 'peak'],
    ...(!netState.active ? [['lesson:squad','四人合战','练习 · 和幽冥王打配合','sea']] : []),
    ['expedition', '单人远征', '七关构筑 · 红笔改卡与分岔路线', 'forest'],
    ...(!globalThis.paperAssets ? [['pvp', '好友联机', '邀请好友 · 在线单挑', 'orbit']] : []),
    ['practice', '连招练习场', '固定手牌 · 随时重试', 'abyss']
  ]
  panel('纸上风云 · 选择玩法', '<div class="modeGrid">' + modes.map(([k,title,desc,scene]) =>
    action(k, `<b>${title}</b><small>${desc}</small>`, '', 'modeTile', `style="background-image:linear-gradient(0deg,#121418ed,transparent),url('${sceneImage(scene)}')"`)
  ).join('') + '</div>', true)
}

function hintAt(el) {
  const box = $('hint')
  if (!el || modal.open || flash || !$('dragLayer').hidden || el.disabled) { box.hidden = true; return }
  const [title, detail] = el.dataset.tip.split('｜')
  box.replaceChildren()
  const heading = document.createElement('b')
  heading.textContent = title
  box.append(heading, detail || '')
  box.hidden = false
  const rect = el.getBoundingClientRect()
  const x = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, rect.left + rect.width / 2 - box.offsetWidth / 2))
  const y = rect.top > box.offsetHeight + 15 ? rect.top - box.offsetHeight - 9 : rect.bottom + 9
  box.style.left = x + 'px'
  box.style.top = Math.min(innerHeight - box.offsetHeight - 8, y) + 'px'
}
document.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') hintAt(e.target.closest('[data-tip]')) })
document.addEventListener('pointerout', e => { if (!e.relatedTarget) hintAt(null) })
document.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) hintAt(e.target.closest('[data-tip]')) })
for (const type of ['pointerdown', 'focusout', 'scroll']) document.addEventListener(type, () => hintAt(null), true)

function renderTitleScreen() {
  const screen = $('titleScreen')
  if (!screen) return
  const pvpBtn = $('titlePvpBtn')
  if (pvpBtn) pvpBtn.hidden = !!globalThis.paperAssets
  const resume = $('titleResume')
  if (resume) {
    if (expedition && !['victory', 'defeat'].includes(expedition.status)) {
      const r = Records.characters[expedition.heroId - 1]
      const stageNum = Math.min(expedition.stage + 1, expedition.nodes.length)
      resume.innerHTML = `<button class="title-resume-btn" data-act="titleGo:expedition">🔥 继续纸上远征 · ${r?.name || '英雄'}（第 ${stageNum}/${expedition.nodes.length} 关 · ${expedition.hp}/${expedition.maxHp}血）→</button>`
      resume.hidden = false
    } else {
      resume.hidden = true
      resume.innerHTML = ''
    }
  }
}

function showTitleScreen() {
  const screen = $('titleScreen')
  if (!screen) return
  renderTitleScreen()
  screen.classList.remove('leaving')
  screen.hidden = false
}

function hideTitleScreen(instant = false) {
  const screen = $('titleScreen')
  if (!screen || screen.hidden) return
  if (instant || !motionOn()) {
    screen.hidden = true
    screen.classList.remove('leaving')
    return
  }
  screen.classList.add('leaving')
  setTimeout(() => {
    if (screen.classList.contains('leaving')) {
      screen.hidden = true
      screen.classList.remove('leaving')
    }
  }, 320)
}

syncNav()
advance(null, true)
renderTitleScreen()

// 如果链接自带 ?room=PBxxxx，跳过开始界面直接进入联机加入
const inviteRoom = (new URLSearchParams(window.location.search).get('room') || '').trim().toUpperCase()
if (/^PB\d{4}$/.test(inviteRoom)) {
  hideTitleScreen(true)
  openPvpPanel(inviteRoom)
  act('pvpJoin:' + inviteRoom)
}
