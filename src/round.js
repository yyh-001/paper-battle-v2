import { roleOf } from './engine.js'
import { Demo } from './data.js'

const signed = n => n > 0 ? '+' + n : '−' + Math.abs(n)
const nameOf = (p, me) => p.side === me ? '你' : roleOf(p).name

export function seatsFrom(game, first = game.active) {
  return game.players.slice(first).concat(game.players.slice(0,first)).filter(p=>!p.dead)
}

export function orderLine(game, me) {
  const queue = seatsFrom(game)
  return queue.slice(1).map(p => {
    const team = game.players[me].team === p.team ? 'friendly' : 'enemy'
    return `<span class="onDeck ${team}"><i></i>${nameOf(p,me)}${p.sleep?'・眠':''}</span>`
  }).join('')
}

export function nextName(game, me) {
  const next = seatsFrom(game)[1]
  return next ? '下位 · '+ nameOf(next,me) : ''
}

// Only completed, publicly announced actions are recorded. Never copy hands,
// the draw pile, hidden trap contents or the simulation into UI state.
export function noteAction(game, ev, publicLine, me) {
  const source = game.players[ev.source]
  const sides = game.players.flatMap(p=>{
    const before=ev.before?.[p.side], after=ev.after?.[p.side]
    if (!Number.isFinite(before) || !Number.isFinite(after) || before===after) return []
    return [{name:nameOf(p,me), before, after}]
  })
  return {round:game.round, ally:source.team===game.players[me].team, ...publicLine, sides}
}

export function turnSummary(game, me, previous) {
  if (!previous || previous.turn>=game.players[me].turn) return ''
  return game.players.filter(p=>p.team===game.players[me].team).map(p=>{
    const delta=p.hp - previous.health[p.side]
    return delta ? nameOf(p,me)+' '+signed(delta) : ''
  }).filter(Boolean).join('　')
}

function escapeText(value) {
  return String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
}

export function reportRows(notes, imageFor) {
  let last
  return notes.map(n => {
    const start = n.round !== last
    last=n.round
    const art=Demo.cards[n.label]?.art
    const picture=art!=null ? '<img alt="" src="'+imageFor('art'+art)+'">' : '<i>'+escapeText(n.label[0])+'</i>'
    const hp=n.sides.map(s=>`<span class="${s.after<s.before?'hurt':'heal'}">${escapeText(s.name)}　${s.before} → <b>${s.after}</b></span>`).join('')
    return (start ? '<h4>第 '+Number(n.round)+' 轮</h4>' : '')+
      `<li class="reportMove ${n.ally?'ally':'foe'}">${picture}<div><small>${escapeText(n.by)}</small>
        <strong>${escapeText(n.label)}</strong> ${escapeText(n.effect)}
        ${n.reply?'<em>'+escapeText(n.reply)+'</em>':''}</div>
        <div class="hpChange">${hp}</div></li>`
  }).join('')
}

export function markDrawn(hand, previous) {
  if (!previous.size) return
  let step=0
  for (const button of hand.querySelectorAll('.card')) {
    if (previous.has(button.dataset.act)) continue
    button.classList.add('dealt')
    button.style.setProperty('--deal',Math.min(5,step++)*92+'ms')
  }
}
