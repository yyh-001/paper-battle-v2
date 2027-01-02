import { Demo } from './data.js'
import { fmtNum, roleOf, round1 } from './engine.js'

// Short-lived, non-interactive callouts. The complete record lives under 战报.
const trapNotes = {
  拦截导弹:'拦截 · 反伤 30', 烟雾弹:'闪避本次攻击', 麻醉剂:'对方跳过一回合',
  老鼠夹:'反伤 20 · 易伤', 水屏障:'展开水屏障', 电子屏障:'展开电子屏障'
}

function outcome(ev, card, target) {
  const delta = round1(ev.after?.[ev.target] - ev.before?.[ev.target])
  if (ev.seal) return '禁用' + ev.seal + '牌 · 1 回合'
  if (ev.skill === 'burn') return '墨力 +1　护盾 +10'
  if (ev.removed) return '拆掉' + ev.removed
  if (ev.charging) return '下回合命中 · ' + ev.damage + ' 伤'
  if (ev.negated) return '未命中'
  if (ev.overclock && !ev.trap) return '机械超频 · 每回合 +1 墨'
  if (ev.realm && !ev.tick) {
    if (!card) return ev.result
    return ev.slot === 'neutral' ? '恢复中立' : '全队攻击 +10'
  }
  if (ev.slot === 'cage') return ev.result
  if (card?.kind === 'sacrifice') return '未受保护者 −30 血'
  if (card?.kind === 'medics') return '全场回满'
  if (ev.tick === '焚天炼狱') return '全场各 −10 血'
  if (ev.overflowShield) return (delta > 0 ? '+'+delta+' 血 · ' : '') + '溢出转盾 +'+ev.overflowShield
  if (delta) {
    const bonus = ev.combos?.reduce((n,c) => n+c.bonus,0)
    const suffix = bonus && delta < 0 ? ' · 含连招 +' + bonus : ''
    const block = (ev.prevented || 0) + (ev.reduced || 0)
    return (block ? '挡 ' + block + ' · ' : '') + (delta>0 ? '+' : '−') + fmtNum(Math.abs(delta)) + ' 血' + suffix
  }
  if (ev.blocked) return '抵挡 ' + ev.prevented + ' · 未扣血'
  if (ev.reduced) return '已抵消 ' + fmtNum(ev.reduced) + ' 伤'
  if (ev.drawn != null) return '摸 ' + ev.drawn + ' 张牌'
  if (ev.tick === '沉睡') return '跳过本回合'
  if (ev.tickCards) return ev.result.includes('抵消') ? '正好抵消' : '生命已满'
  if (card?.slot && ev.result?.includes('吸回牌堆')) return '被磁铁吸走'
  switch (card?.kind) {
    case 'blank': return '摸 1 张牌 · 墨力 +1'
    case 'dot': return '每回合 −' + (target.marks.vuln ? 20 : 10) + ' 血 × 3'
    case 'regen': return '每回合回复 10 血'
    case 'armor': return '防具耐久 ' + card.value
    case 'barrier': return target.gear.shield?.uses ? '每次挡 30 点 × ' + target.gear.shield.uses : ev.result
    case 'mortar': return '攻击穿防'
    case 'arm': return '可双持武器'
    case 'double': return '首攻 −1 墨、+20 伤'
    case 'cage': return ev.result.includes('吸走') ? '被磁铁吸走' : '囚笼耐久 ' + target.cage
    case 'sleep': return '跳过下一回合'
    case 'smoke': return '回合结束后隐蔽'
    case 'acid': return ev.result
    case 'magnet': return ev.result.includes('双磁铁') ? '装备全部离场' : ev.result.split(' · ')[0]
    case 'weapon': return '攻击 +' + card.value
    case 'intercept': return '对方未蓄力'
    case 'food': case 'full': return '生命已满'
  }
  if (ev.skill === 'trap') return '等待触发'
  if (ev.skill === 'hide') return '隐身至下次摸牌'
  if (ev.skill === 'steal' || ev.skill === 'boost') return ev.result
  if (card?.type === '攻击') return '未造成伤害'
  return card?.desc || ''
}

export function postMove(feed, game, seat, ev, skills, imageFor) {
  const card = Demo.cards[ev.card]
  const source = game.players[ev.source], target = game.players[ev.target]
  const actorLabel = player => player.side === seat ? '你' : roleOf(player).name
  function add(p, label, art, verb, to) {
    const item = document.createElement('div')
    item.className = 'dispatch ' + (p.side === seat ? 'self' : p.team === game.players[seat].team ? 'ally' : 'foe')
    const mark = document.createElement('canvas')
    mark.width = mark.height = 96
    const pen = mark.getContext('2d')
    if (art != null) {
      const img = new Image()
      img.onload = () => {
        pen.drawImage(img,0,0,96,96)
        const frame = pen.getImageData(0,0,96,96)
        const d = frame.data
        for (let i=0;i<d.length;i+=4) {
          const white = Math.min(d[i],d[i+1],d[i+2])
          d[i+3] *= Math.min(1,Math.max(0,(248-white)/30))
        }
        pen.putImageData(frame,0,0)
      }
      img.src = imageFor('art' + art)
    } else {
      pen.fillStyle='#ffe79f'
      pen.font='bold 78px serif'
      pen.textAlign='center'
      pen.fillText(label.slice(0,1),48,74)
    }
    item.append(mark)
    const by = document.createElement('small')
    by.textContent = actorLabel(p) + (to && to!==p ? ' → ' + actorLabel(to) : '') + (verb ? ' · ' + verb : '')
    const name = document.createElement('strong')
    const effect = document.createElement('span')
    name.textContent = label
    item.setAttribute('aria-label','第 ' + game.round + ' 轮，' + by.textContent + '，' + label)
    item.append(by,name,effect)
    feed.prepend(item)
    while (feed.children.length > 2) feed.lastElementChild.remove()
    setTimeout(() => item.remove(),3600)
    return effect
  }
  // Hidden traps only reveal their artwork and name when they spring.
  const tick = ev.tickCards?.length === 1 ? ev.tickCards[0] : ev.tick
  const label = ev.burned || tick || ev.card || skills[ev.skill] || '行动'
  const verb = ev.tick ? '结算' : ev.landed ? '命中' : ev.skill === 'burn' ? '燃纸'
    : ev.skill === 'craft' ? '制造' : ev.from && ev.from !== ev.card ? ev.from
      : card?.slot ? '装备' : ''
  const all = ['acid','sacrifice','medics'].includes(card?.kind) || ev.tick === '焚天炼狱'
  const line = add(source,label,Demo.cards[label]?.art,all ? card?.kind === 'acid' ? '全体敌人' : '全场' : verb,all ? null : target)
  line.textContent = ''
  const entry = line.parentElement
  const group = ev.skill === 'burn' ? '燃纸' : ev.tick ? '回合结算' : ev.skill ? '技能' : card?.type
  if (group) entry.dataset.group = group
  const result = outcome(ev,card,target)
  return () => {
    line.textContent = result
    if (ev.primers?.length) line.textContent += ' · '+ev.primers.join(' · ')
    const hp = ev.after?.[ev.target], prior = ev.before?.[ev.target]
    const helper = !ev.negated && !ev.charging && ev.combos?.find(c=>c.assist!=null)
    if (helper) line.textContent += ' · '+actorLabel(game.players[helper.assist])+'助攻'
    if (prior!=null && hp!=null && hp!==prior) entry.dataset.change = hp>prior?'heal':'hurt'
    if (card?.kind==='barrier' && target.gear.shield?.name===card.name && game.barrierUses>3)
      line.textContent += ' · 潮汐 +1 次'
    if (ev.bleedTurns && !ev.trap) line.textContent += ' · 流血 '+ev.bleedTurns+' 回合'
    if (!all && source!==target && ev.after?.[source.side]!=null && ev.before?.[source.side]!=null) {
      const diff = round1(ev.after[source.side]-ev.before[source.side])
      if (diff) line.textContent += ' · '+actorLabel(source)+(diff>0 ? ' 回血 +' : ' 反伤 −')+Math.abs(diff)
    }
    let response = ''
    if (ev.trap) {
      const reply = add(target,ev.trap,Demo.cards[ev.trap]?.art,'暗置反击',source)
      reply.textContent = ev.overclock ? '机械超频 +1 墨' : trapNotes[ev.trap]
      response = '暗置反击 · '+ev.trap+'　'+reply.textContent
    }
    return {label, by:entry.querySelector('small').textContent, effect:line.textContent, reply:response}
  }
}
