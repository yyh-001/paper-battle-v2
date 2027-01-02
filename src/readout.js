import { Demo } from './data.js'

const slots = {
  weapon: '主武器', second: '副武器', shield: '防具', arm: '机械臂',
  double: '处理器', mortar: '火炮', magnet: '磁铁', regen: '药品', cage: '囚笼', trap: '暗置'
}
const rank = Object.keys(slots)
export const slotName = key => slots[key] || '装备'
export const orderSlots = items => items.sort((a,b) => rank.indexOf(a.slot) - rank.indexOf(b.slot))

export function gearSummary(p, items, imageFor) {
  const layout = [['武器', ['weapon', ...(p.gear.arm ? ['second'] : [])]], ['防具',['shield']],
    ['科技',['arm','double','mortar','magnet']], ['药品',['regen']]]
  return layout.map(([name,keys]) => {
    const cells = keys.map(key => {
      const item = items.find(x => x.slot === key)
      if (!item) return '<span class="vacant">' + slotName(key) + ' · 空</span>'
      return '<span><img alt="" src="' + imageFor('art'+item.art) + '">' + item.name + ' · ' + item.stat + '</span>'
    })
    return '<div class="slotLine"><b>'+name+'</b><div>'+cells.join('')+'</div></div>'
  }).join('') + '<p>同一格换装会替换旧装备。机械臂开启副武器格，科技装备可以同时生效。</p>'
}

const shapes = {
  seal:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  guard:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z M12 6v11',
  hidden:'M3 4l18 16M3 12q8-12 18 0-8 12-18 0',
  smoke:'M2 8h11a3 3 0 1 0-3-3 M3 12h16 M4 16h11a3 3 0 1 1-3 3',
  wet:'M12 2Q5 11 5 14a7 7 0 0 0 14 0Q19 11 12 2Z M9 14q0 3 3 3',
  sleep:'M4 8h8l-8 10h8 M14 3h6l-6 8h6',
  burn:'M11 2Q17 6 15 11l4-4q6 13-7 15Q0 21 5 9l3 3Q12 9 11 2Z',
  fuse:'M16 10a8 8 0 1 1-4-2l3-4 2 2Z M19 4l2-2 M20 8h2',
  shock:'M14 2 4 14h7l-1 8 10-13h-7Z',
  vuln:'M3 5h7l-2 7h6l-4 10L21 9h-6l3-6',
  mech:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3 M15 2v3 M9 19v3 M15 19v3 M2 9h3 M19 9h3 M2 15h3 M19 15h3',
  traps:'M6 3h12v18H6z M10 9a2 2 0 1 1 3 2l-1 2 M12 16v.5'
}
export function stateLabel(s, p, imageFor) {
  const path = shapes[s.key === '流血' ? 'wet' : s.key]
  const symbol = path ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
    : s.art ? '<img alt="" src="'+imageFor('art'+Demo.cards[s.art].art)+'">' : ''
  const turns = p.marks[s.key]
  const badge = turns ? turns + '回' : s.badge
  return symbol + '<span>'+s.name+'</span>' + (badge ? '<b>'+badge+'</b>' : '')
}
