/* 杀戮尖塔式贝塞尔曲线拖动释放与瞄准系统 */
import { cardDef, isAttack, roleOf, fmtNum } from './engine.js'
import { projectMove, projectedText, previewBar } from './forecast.js'

export function createCardDragSystem({ getGame, getMySeat = () => 0, selectedCombo, canInteract, onPlay, onProxy, onTrap, onBurn, onSound }) {
  const layer = document.getElementById('dragLayer')
  const svg = document.getElementById('bezierSvg')
  const ghostHost = document.getElementById('dragGhost')
  const dropZoneBurn = document.getElementById('furnace')
  const dropZoneTrap = document.getElementById('dropTrap')
  const dropZoneCenter = document.getElementById('dropCenter')
  const aimTip = document.getElementById('aimTip')

  let drag = null
  let tap = null
  let completedPointer = null

  function isTargetedCard(game, piece) {
    const c = cardDef(piece)
    if (!c || game.isProxy(c)) return false
    return isAttack(c) || ['sleep', 'dot', 'cage', 'smoke', 'full', 'intercept'].includes(c.kind)
  }

  function isHelpfulCard(c) {
    return ['smoke', 'full', 'food', 'medics'].includes(c.kind)
  }

  function evalQuad(p0, p1, p2, t) {
    const u = 1 - t
    const x = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x
    const y = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y
    const dx = 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x)
    const dy = 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y)
    return { x, y, angle: Math.atan2(dy, dx) * 180 / Math.PI }
  }

  function drawBezier(x0, y0, x2, y2, state = 'idle') {
    const dx = x2 - x0, dy = y2 - y0
    const dist = Math.hypot(dx, dy)
    const lift = Math.min(150, dist * .32, Math.min(y0,y2) * .68)
    const p0 = { x: x0, y: y0 }
    const p2 = { x: x2, y: y2 }
    const p1 = { x: x0 + dx * 0.42, y: (y0 + y2) / 2 - lift }

    const colorMap = {
      idle: { fill: '#f6c866', stroke: '#3a220c', glow: 'rgba(255, 205, 95, 0.7)' },
      atk:  { fill: '#ff4d2e', stroke: '#450904', glow: 'rgba(255, 70, 40, 0.9)' },
      heal: { fill: '#4ee68a', stroke: '#0c3b1e', glow: 'rgba(78, 230, 138, 0.85)' },
      trap: { fill: '#b88aff', stroke: '#28114d', glow: 'rgba(184, 138, 255, 0.85)' },
      burn: { fill: '#ff8c3a', stroke: '#4a1b04', glow: 'rgba(255, 140, 58, 0.9)' }
    }
    const pal = colorMap[state] || colorMap.idle

    const steps = Math.max(10, Math.min(20, Math.floor(dist / 26)))
    let html = `<path class="bz-trail" d="M ${p0.x} ${p0.y} Q ${p1.x} ${p1.y} ${p2.x} ${p2.y}" stroke="${pal.fill}" />`

    for (let i = 1; i < steps; i++) {
      const t = i / steps
      const pt = evalQuad(p0, p1, p2, t)
      const scale = 0.52 + t * 0.62
      html += `<g transform="translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)}) rotate(${pt.angle.toFixed(1)}) scale(${scale.toFixed(2)})">
        <polygon points="-7,-5 8,0 -7,5 -3,0" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="1.3" />
      </g>`
    }

    // 箭头头部
    const head = evalQuad(p0, p1, p2, 0.995)
    html += `<g transform="translate(${p2.x.toFixed(1)},${p2.y.toFixed(1)}) rotate(${head.angle.toFixed(1)})">
      <polygon class="bz-head" points="-29,-12 0,0 -29,12 -22,0" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="2" style="filter:drop-shadow(0 0 8px ${pal.glow})" />
    </g>`

    svg.innerHTML = html
  }

  function clearTargetHighlights() {
    for (let i = 0; i < 4; i++) {
      const el = document.getElementById('p' + i)
      el?.classList.remove('drop-target-valid', 'drop-target-active', 'drop-target-heal')
    }
    for (const el of document.querySelectorAll('.gearIcon.aimed')) el.classList.remove('aimed')
    dropZoneBurn.classList.remove('hot')
    dropZoneTrap.classList.remove('hot')
    dropZoneCenter.classList.remove('hot')
    aimTip.hidden = true
  }

  function fighterElForSide(side) {
    return document.querySelector(`.fighter[data-side="${side}"]`) || document.getElementById('p' + side)
  }

  function hitBox(el, x, y, pad = 12) {
    if (!el || el.hidden) return false
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return false
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad
  }

  function previewLabel(game, piece, targetSide, slot) {
    const c = cardDef(piece), p = game.players[getMySeat()], q = game.players[targetSide]
    if (isAttack(c)) {
      if (p.cage) return `⛓️ 击打囚笼（剩余 ${fmtNum(p.cage)}）`
      if (c.kind === 'box') return '一半概率回血，一半概率扣血'
      if (slot && slot !== 'shield') return `拆除 ${roleOf(q).name} · ${q.gear[slot].name}`
      const plan = game.attackPlan(piece, null, p, q, slot)
      const extra = plan.combos.map(x => x.title + ' +' + x.bonus)
      if (plan.piercing) extra.push('穿盾')
      if (game.alienResist(q, c)) extra.push('抗性 ×0.45')
      if (c.charge && !game.hasRelic('cosmos', p)) extra.push('下回合落地')
      const { prevented, loss } = game.defensePlan(q, plan)
      const label = slot ? q.gear[slot].name + ' · 耐久 ' + q.gear[slot].hp : roleOf(q).name
      const hit = prevented ? plan.damage + ' 伤 − 抵挡 ' + prevented + '，预计扣 ' + loss + ' 血' : '预计扣 ' + loss + ' 血'
      return [label, hit, ...extra].join(' · ')
    }
    if (c.kind === 'full') return `💚 ${roleOf(q).name} 回复满血`
    if (c.kind === 'smoke') return `💨 掩护 ${roleOf(q).name}`
    if (c.kind === 'cage') return `⛓️ 囚禁 ${roleOf(q).name} (${c.value}点)`
    if (c.kind === 'sleep') return `💤 催眠 ${roleOf(q).name}`
    if (c.kind === 'dot') return `${c.name} · ${roleOf(q).name} 每回合 −${q.marks.vuln ? 20 : 10} 血 × 3`
    if (c.kind === 'intercept') return q.charging ? `🚀 摧毁蓄力大招并反伤 30！` : `🚀 目标未蓄力（拖到左侧暗置！）`
    return `✨ 对 ${roleOf(q).name} 使用 ${c.name}`
  }

  // Gear takes precedence over its owner. Never redirect an illegal gear drop to HP.
  function aimedAt(x, y, c) {
    if (isAttack(c)) {
      const gear = [...document.querySelectorAll('.fighter:not([hidden]) .gearIcon')]
        .filter(el => hitBox(el, x, y, drag.touch ? 7 : 2))
        .sort((a,b) => distance(a,x,y) - distance(b,x,y))[0]
      if (gear) {
        const target = drag.targets.find(t => gear.dataset.act === 'gear:' + t.side + '-' + t.slot)
        if (target) gear.classList.add('aimed')
        const [sideStr, slot] = (gear.dataset.act || '').replace('gear:', '').split('-')
        return target || { invalid: true, side: Number(sideStr), slot }
      }
    }
    return drag.targets.find(t => (!t.slot || t.slot === 'cage') && hitBox(fighterElForSide(t.side),x,y,0))
  }

  function distance(el,x,y) {
    const r = el.getBoundingClientRect()
    return Math.hypot(r.left+r.width/2-x,r.top+r.height/2-y)
  }

  function startVisualDrag() {
    const { piece, cardEl, targeted, reason, canBurn, canTrap } = drag
    drag.active = true
    // Suspend the tapped card's preview until we know where this drag lands.
    drag.suspended = [...document.querySelectorAll('.fighter .future,.fighter .projection')].map(node => {
      const place = document.createComment('preview')
      node.replaceWith(place)
      return () => place.replaceWith(node)
    })
    cardEl.classList.add('dragging-origin')
    layer.hidden = false
    onSound?.('slide')
    if (!targeted) {
      const clone = cardEl.cloneNode(true)
      clone.classList.remove('dragging-origin','chosen')
      clone.classList.add('drag-ghost-card')
      clone.removeAttribute('data-act')
      ghostHost.replaceChildren(clone)
      drag.ghost = clone
    }
    dropZoneBurn.classList.toggle('accepting',canBurn)
    dropZoneTrap.hidden = !canTrap
    dropZoneCenter.hidden = targeted || !!reason
    for (const {side,slot} of drag.targets) {
      const el = fighterElForSide(side)
      if (slot) el.querySelector(`[data-act="gear:${side}-${slot}"]`)?.classList.add('aimable')
      else {
        el.classList.add('drop-target-valid')
        if (isHelpfulCard(cardDef(piece))) el.classList.add('drop-target-heal')
      }
    }
  }

  function updateDrag(e) {
    if (!drag || drag.id !== e.pointerId) return
    if (!canInteract() || getGame() !== drag.game || !drag.cardEl.isConnected) return finishDrag(false)
    const x = e.clientX, y = e.clientY
    if (!drag.active) {
      if (Math.hypot(x-drag.startX,y-drag.startY) < (drag.touch ? 10 : 6)) return
      startVisualDrag()
    }
    const { game, piece, targeted, reason, canBurn, canTrap, ghost } = drag
    const c = cardDef(piece)
    const vx = x - drag.lastX
    drag.lastX = x
    document.querySelector('.fighter.drop-target-active')?.classList.remove('drop-target-active')
    document.querySelector('.gearIcon.aimed')?.classList.remove('aimed')
    let tip = '', action = null
    const inWindow = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight
    if (inWindow && hitBox(dropZoneBurn, x,y,3)) {
      if (canBurn) action = { type:'burn' }
      tip = canBurn ? '松手燃纸 · 墨力 +1 · 护盾 +10' : '本回合已燃纸'
    } else if (inWindow && canTrap && hitBox(dropZoneTrap,x,y,3)) {
      action = { type:'trap' }
      tip = '松手暗置「' + c.name + '」'
    } else if (inWindow && y < document.querySelector('.desk').getBoundingClientRect().top) {
      if (reason) tip = reason + (canBurn ? ' · 可拖进左下方火炉' : '')
      else if (targeted) {
        const hit = aimedAt(x,y,c)
        if (hit?.invalid) {
          const targetPlayer = game.players[hit.side]
          const shieldProtected = !drag.combo && targetPlayer && targetPlayer.team !== game.current.team &&
            hit.slot && hit.slot !== 'shield' && game.hasShield(targetPlayer) && c.kind !== 'box' && !c.charge
          tip = drag.combo ? '连招请瞄准人物，拆装备需单独出牌'
            : shieldProtected ? '对方有护盾保护装备 · 需先破盾或用穿盾/酸雨/磁铁'
            : '这张牌不能攻击该道具'
        }
        else if (hit) {
          if (!hit.slot) fighterElForSide(hit.side).classList.add('drop-target-active')
          action = { type:'target', ...hit }
          tip = drag.combo
            ? roleOf(game.players[hit.side]).name + ' · ' + drag.combo.pieces.map(c=>c.name).join(' ＋ ') + ' · 共 ' + drag.combo.cost + ' 墨'
            : previewLabel(game,piece,hit.side,hit.slot)
        } else if (game.current.cage && isAttack(c)) tip = '瞄准自己的囚笼'
      } else action = { type:'play' }
    }
    const side = action?.type === 'target' ? action.side
      : action?.type === 'play' && c.kind === 'food' ? getMySeat() : null
    const key = side != null ? side + '-' + (action.slot || '') : ''
    if (drag.aimKey !== key) {
      if (drag.previewSeat) previewBar(drag.previewSeat,null)
      drag.aimKey = key
      drag.previewSeat = key ? fighterElForSide(side) : null
      drag.plan = key ? projectMove(game,drag.combo?.pieces || [piece],side,action.slot) : null
      if (drag.previewSeat) previewBar(drag.previewSeat,drag.plan)
    }
    if (drag.plan) {
      if (drag.combo || drag.plan.cage != null || drag.plan.delta > 0 || drag.plan.guard > 0) {
        tip = roleOf(game.players[side]).name + ' · ' + projectedText(drag.plan)
        if (drag.combo) tip += ' · ' + drag.combo.pieces.length + ' 连 · 共 ' + drag.combo.cost + ' 墨'
      }
      if (drag.plan.risk) tip += ' · ' + drag.plan.risk
      if (drag.plan.assist != null) tip += ' · ' + roleOf(game.players[drag.plan.assist]).name + '助攻'
      if (drag.plan.self < 0 && side !== game.active) tip += ' · 反伤 ' + (-drag.plan.self)
      if (drag.plan.stopped) tip += ' · 濒死后暂停'
    }
    drag.hoverAction = action
    dropZoneBurn.classList.toggle('hot',action?.type === 'burn')
    dropZoneTrap.classList.toggle('hot',action?.type === 'trap')
    dropZoneCenter.classList.toggle('hot',action?.type === 'play')
    aimTip.hidden = !tip
    if (tip) {
      aimTip.textContent = tip
      const half = aimTip.offsetWidth / 2 + 6
      aimTip.style.left = Math.max(half, Math.min(innerWidth-half,x))+'px'
      aimTip.style.top = (y < aimTip.offsetHeight+58 ? y+aimTip.offsetHeight+36 : y-(drag.touch?64:32))+'px'
    }
    if (targeted) {
      const state = action?.type === 'target' ? (isHelpfulCard(c) ? 'heal' : 'atk') : action?.type
      drawBezier(drag.originX, drag.originY, x, y, state)
    } else {
      const tilt = Math.max(-16,Math.min(16,vx*.5))
      ghost.style.left = x + 'px'
      ghost.style.top = y + 'px'
      ghost.style.transform = `translate(-50%, -68%) rotate(${tilt}deg) scale(${action?.type === 'burn' ? .4 : .88})`
      ghost.classList.toggle('ready-glow',!!action)
    }
  }

  function finishDrag(commit) {
    if (!drag) return
    const { id, active, hoverAction:action, cardEl, uid, piece, game } = drag
    if (drag.previewSeat) previewBar(drag.previewSeat,null)
    drag.suspended?.forEach(restore => restore())
    drag = null
    if (!active) return
    completedPointer = id
    cardEl.classList.remove('dragging-origin')
    clearTargetHighlights()
    document.querySelectorAll('.gearIcon.aimable').forEach(el => el.classList.remove('aimable'))
    dropZoneBurn.classList.remove('accepting')
    svg.replaceChildren()
    ghostHost.replaceChildren()
    layer.hidden = true
    if (!commit || !action || !canInteract() || game !== getGame() || !game.current.hand.includes(piece)) return
    if (action.type === 'burn') onBurn(uid)
    else if (action.type === 'trap') onTrap(uid)
    else if (action.type === 'target') onPlay(uid,action.side,action.slot)
    else if (game.isProxy(cardDef(piece))) onProxy(uid)
    else onPlay(uid,null)
  }

  function cancelInput() {
    tap = null
    finishDrag(false)
  }

  document.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) { tap = null; return }
    cancelInput()
    completedPointer = null
    if (!canInteract()) return
    if (e.pointerType === 'touch') {
      const button = e.target.closest('#hand button,#middle button,#furnace,#commands button,#nav button,#lessons button,.targeting .inspect,.targeting .gearIcon,.targeting .chainTarget')
      if (button && !button.disabled) tap = { button, id:e.pointerId, x:e.clientX, y:e.clientY }
    }
    const cardEl = e.target.closest('#hand button.card[data-act^="hand:"]')
    if (!cardEl) return
    const uid = Number(cardEl.dataset.act.split(':')[1])
    const game = getGame()
    const p = game.players[getMySeat()]
    const piece = p.hand.find(x => x.uid === uid)
    if (!piece) return
    const reason = game.reason(piece), targeted = isTargetedCard(game,piece)
    const combo = selectedCombo?.(uid)
    const targets = targeted && !reason ? game.targets(cardDef(piece)) : []
    const r = cardEl.getBoundingClientRect()
    drag = {
      uid, piece, cardEl, game, targeted, reason, id:e.pointerId, touch:e.pointerType === 'touch',
      combo, targets: combo ? targets.filter(t => !t.slot && t.side !== p.side) : targets,
      canBurn: !p.burnedThisTurn, canTrap: game.canTrap(piece) && p.ap >= game.trapCost(piece,p),
      originX:r.left+r.width/2, originY:r.top+r.height*.42,
      startX:e.clientX, startY:e.clientY, lastX:e.clientX, active:false
    }
    if (cardEl.hasPointerCapture && !cardEl.hasPointerCapture(e.pointerId)) cardEl.setPointerCapture(e.pointerId)
  })

  document.addEventListener('pointermove', e => {
    if (tap?.id === e.pointerId && Math.hypot(e.clientX-tap.x,e.clientY-tap.y) >= 10) tap = null
    updateDrag(e)
  })
  document.addEventListener('pointerup', e => {
    // Chromium sometimes omits the next native click after a fast touch drag.
    // Dispatch one accessible button activation for a stationary tap only.
    if (tap?.id === e.pointerId) {
      const { button, x, y } = tap
      tap = null
      if (!drag?.active && Math.hypot(e.clientX-x,e.clientY-y) < 10 &&
          button.isConnected && canInteract() && hitBox(button,e.clientX,e.clientY,3)) {
        finishDrag(false)
        completedPointer = e.pointerId
        button.click()
        return
      }
    }
    if (drag?.id !== e.pointerId) return
    updateDrag(e)
    finishDrag(true)
  })
  document.addEventListener('pointercancel', e => {
    if (drag?.id === e.pointerId || tap?.id === e.pointerId) cancelInput()
  })
  document.addEventListener('lostpointercapture', e => {
    if (drag?.id === e.pointerId && drag.cardEl === e.target) cancelInput()
  })
  document.addEventListener('contextmenu', e => {
    if (drag || tap) { e.preventDefault(); cancelInput() }
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') cancelInput()
  })
  window.addEventListener('blur', cancelInput)
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelInput() })

  // Ignore only the click synthesized from this release, never the next input.
  return {
    cancel: cancelInput,
    shouldSuppressClick: e => e.detail > 0 && completedPointer !== null &&
      (e.pointerId == null || e.pointerId <= 0 || e.pointerId === completedPointer)
  }
}
