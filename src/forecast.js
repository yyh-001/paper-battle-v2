import { DuelV2, cardDef, isAttack, powerOf } from './engine.js'

// A private rehearsal uses the same rules as play(). No hidden hands,
// face-down cards, draw order, history or RNG enter this copy of the board.
function rehearsal(game) {
  const board = Object.create(DuelV2.prototype)
  const players = game.players.map(p => {
    const visible = { ...p, hand: p === game.current ? p.hand : [], traps: [], intent: null }
    return structuredClone(visible)
  })
  return Object.assign(board, {
    active:game.active, phase:'play', field:{ ...game.field }, round:game.round,
    uid:game.uid, relics:[...game.relics], mode:game.mode, players,
    pile:[], discard:[], playerPile:[], playerDiscard:[], history:[], played:[], pulses:[],
    drawFor:()=>[], refreshIntents:()=>{}, checkDying:()=>{}
  })
}

export function projectMove(game, pieces, side, slot = '') {
  const target = game.players[side]
  if (!pieces?.length || !target || target.dead || game.phase !== 'play') return null
  const first = cardDef(pieces[0])
  if (!first || !game.targets(first).some(t => t.side===side && t.slot===slot)) return null
  if (!isAttack(first) && !['food','full','intercept'].includes(first.kind)) return null
  if (slot && !['shield','cage'].includes(slot)) return null
  const board = rehearsal(game)
  const q = board.players[side], source = board.current
  const risk = isAttack(first) && target !== game.current
    ? [target.traps.length ? '有暗牌' : '',powerOf(target)==='counter' && target.hand.length ? '可能抵消' : ''].filter(Boolean).join(' · ') : ''
  const hits = []
  for (const [index,piece] of pieces.entries()) {
    const c = cardDef(piece)
    const held = source.hand.find(p=>p.uid===piece.uid)
    if (!held || !c || (index && !isAttack(c)) || board.reason(held)) return null
    if (c.kind === 'box' && slot !== 'cage') return { random:c.value, risk }
    const ev = board.play(piece.uid,null,side,slot)
    if (!ev) return null
    if (ev.charging) return { delayed:ev.damage, risk }
    hits.push({ hp:q.hp, delta:ev.number, blocked:ev.prevented || 0, piercing:!!ev.piercing,
      assist:ev.combos?.find(c=>c.assist!=null)?.assist,
      bonus:ev.combos?.reduce((n,b)=>n+b.bonus,0) || 0 })
    if (source.hp<=0 || q.hp<=0) break
  }
  return {
    hp:q.hp, start:target.hp, delta:q.hp-target.hp, max:q.max,
    cost:game.current.ap-source.ap, hits, risk, assist:hits.find(h=>h.assist!=null)?.assist,
    blocked:hits.reduce((n,h)=>n+h.blocked,0), piercing:hits.some(h=>h.piercing),
    cage:slot === 'cage' ? q.cage : null,
    guard:q.guard-target.guard, self:source.hp-game.current.hp,
    stopped:hits.length<pieces.length
  }
}

export function projectedText(plan) {
  if (!plan) return ''
  if (plan.random) return '随机 ±'+plan.random+' 血'
  if (plan.delayed) return '下回合 · '+plan.delayed+' 伤'
  if (plan.cage!=null) return plan.cage ? '囚笼将剩 '+plan.cage : '可击破囚笼'
  if (!plan.delta && plan.blocked) return '预计全挡 · '+plan.blocked+' 伤'
  if (plan.delta>=0) return (plan.delta ? '回复 +'+plan.delta+' 血' : '')+
    (plan.guard>0 ? (plan.delta ? ' · ' : '')+'护盾 +'+plan.guard : '')
  return (plan.piercing ? '穿盾 · ' : plan.blocked ? '挡 '+plan.blocked+' · ' : '')+'预计 −'+(-plan.delta)+' 血'
}

export function previewBar(seat, plan) {
  const track = seat.querySelector('.hp-track')
  if (!track) return
  track.querySelector('.projection')?.remove()
  seat.querySelector('.hp .future')?.remove()
  if (!plan?.delta) return
  const bar = document.createElement('span')
  bar.className='projection'+(plan.delta>0?' restore':'')
  const pct = hp=>Math.max(0, Math.min(100, hp/plan.max*100))
  const a=pct(plan.start), b=pct(plan.hp)
  bar.style.left=Math.min(a,b)+'%'
  bar.style.width=Math.abs(b-a)+'%'
  for (const hit of plan.hits.slice(0,-1)) {
    const split = document.createElement('i')
    split.style.left=(pct(hit.hp)-Math.min(a,b))/Math.abs(b-a)*100+'%'
    bar.append(split)
  }
  track.append(bar)
  const after=document.createElement('span')
  after.className='future'+(plan.delta>0?' restore':'')
  after.textContent='→ '+plan.hp
  seat.querySelector('.hp .post').after(after)
}
