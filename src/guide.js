import { Demo } from './data.js'
import { DuelV2, comboRules, cardDef, isAttack, isMech, fmtNum, roleOf } from './engine.js'

export const inkHelp = '墨力是出牌要花的能量。牌面右上角的数字就是费用，0 表示免费。每回合重新补满，剩余不累积。每回合可燃掉一张牌换 1 墨力和 10 护盾。'
export const lessons = {
  squad: { name: '四人合战', hero: 13, scene: 'sea', cards: '燃烧弹 炸弹 长矛 水屏障 雷电 草莓 鲨鱼', hint: '先选燃烧弹，点「一起打」。看看护盾能替魔神挡下多少伤害。' },
  siege: { name: '破阵燃符', hero: 34, turn: 2, scene: 'snow', cards: '蝗灾 细菌 菜刀 斧头 暴风雨 草莓', hint: '拖菜刀到长矛上拆武器，拖草莓进炉燃纸。狱行者可立即封印。' },
  forge: { name: '百兵交锋', hero: 15, scene: 'snow', cards: '狼牙棒 斧头 菜刀 铁锤 火棒 手枪', hint: '试试狼牙棒重击、斧斩和菜刀。重试可换招。' },
  meteor: { name: '天外陨星', hero: 33, scene: 'orbit', cards: '行星撞地球 恒星大爆炸 水屏障 长矛', hint: '用行星撞地球蓄力，结束回合等待陨石落下。' },
  mist: { name: '雾隐迷踪', hero: 9, scene: 'ghost', cards: '梦游 酸雨 烟雾弹 细菌 囚笼 再摸两张', hint: '试试梦游、烟雾弹和酸雨。酸雨会冲走陪练的装备。' },
  blast: { name: '烈焰引爆', hero: 13, scene: 'peak', cards: '燃烧弹 炸弹 鲨鱼 毛毛虫 野猪 机械臂 CPU', hint: '选燃烧弹，再点「一起打」，炸弹额外 +30。' },
  beast: { name: '兽潮连击', hero: 25, scene: 'forest', cards: '鲨鱼 毛毛虫 野猪 鳄鱼 草莓 水屏障', hint: '选鲨鱼，点「一起打」试试三连击。' },
  mech: { name: '机械超频', hero: 5, scene: 'stage', cards: '机械臂 CPU 长矛 迫击炮筒 水屏障 再摸两张', hint: '装上机械臂和 CPU，下一回合多 1 墨。' },
  realm: { name: '焚天炼狱', hero: 23, scene: 'sea', cards: '空间转换 火棒 手榴弹 飞船 青霉素', hint: '先用空间转换，再试火棒和手榴弹。' },
  trap: { name: '暗置反击', hero: 9, scene: 'night', cards: '拦截导弹 烟雾弹 水屏障 电子屏障 老鼠夹', hint: '选拦截导弹，点「暗置」，再结束回合。' },
  tick: { name: '回合结算', hero: 25, scene: 'snow', cards: '青霉素 囚笼 菜刀 细菌 护盾 再摸两张', hint: '点流血图标看倒计时，装青霉素抵消流血。' },
  shock: { name: '水电感应', hero: 19, scene: 'sea', cards: '食人鱼 光线 水雷 雷电 酸雨', hint: '先用食人鱼，再用光线穿过护盾。' }
}

export function practice(key) {
  const l = lessons[key]
  const squad = key === 'squad'
  const g = new DuelV2({ ids: squad ? [13,23,9,25] : [l.hero, l.hero === 23 ? 25 : 23], mode: 'practice', scene: l.scene })
  g.lesson = key
  const [p, q] = g.players
  for (const player of g.players) g.pile.push(...player.hand.splice(0))
  const take = name => {
    const i = g.pile.findIndex(x => x.name === name)
    if (i < 0) throw new Error(l.name + ' 缺少练习牌「' + name + '」')
    return g.pile.splice(i, 1)[0]
  }
  p.hand = l.cards.split(' ').map(take)
  if (squad) {
    // A fixed first circuit demonstrates hand-offs. The normal deck,
    // equipment, costs, triggers and victory checks still apply.
    q.gear.shield = { ...take('护盾'), hp:30 }
    for (const [i,name] of ['手榴弹','食人鱼','斧头'].entries()) {
      g.players[i+1].hand.push(take(name))
    }
    const draws = '手枪 烟雾弹 菠萝 机械臂 暴风雨 再摸两张 火棒 CPU 电子屏障 毛毛虫 野猪 菜刀'.split(' ').map(take)
    g.pile.push(...draws.reverse())
    p.maxAp = p.ap = 5
    g.history = []
    g.record('四人合战 · 你与幽冥王联手对抗魔神和屠夫。首轮 5 墨。')
    g.refreshIntents()
    return g
  }
  if (key === 'siege') {
    p.turn = l.turn
    p.hp -= 30
    q.gear.weapon = take('长矛')
    q.gear.shield = { ...take('护盾'), hp: 30 }
  }
  p.maxAp = p.ap = 5
  q.max = q.hp = 400
  q.hand = [take('步枪')]
  if (key === 'shock') q.gear.shield = { ...take('护盾'), hp: 30 }
  if (key === 'mist') q.gear.weapon = take('长矛')
  if (key === 'tick') { p.hp -= 40; p.effects.流血 = 3 }
  // Keep the first AI draw from randomly interrupting the lesson.
  if (key === 'trap' || key === 'meteor') g.pile.push(...['草莓','菠萝','鸡'].map(take))
  g.history = []
  g.record('练习场 · 初始 5 墨，陪练 400 血。' + l.hint)
  g.refreshIntents()
  return g
}

export function practiceStep(g) {
  const p = g.current
  if (g.lesson !== 'squad' || g.round !== 1 || g.phase !== 'play' || !p.side) return g.aiStep()
  const [name,target] = [null,['手榴弹',0],['食人鱼',1],['斧头',2]][p.side]
  const piece = p.hand.find(c=>c.name===name)
  if (!p.started && piece && !g.reason(piece) && g.targets(cardDef(piece)).some(t=>t.side===target && !t.slot)) {
    return g.play(piece.uid,null,target,'')
  }
  g.end()
  return null
}

export function squadHint(g) {
  const p = g.players[0], foe = g.players[1]
  const ready = name => p.hand.some(c=>c.name===name && !g.reason(c))
  if (p.turn===1 && ready('燃烧弹') && ready('炸弹') && p.ap>=3) return lessons.squad.hint
  if (p.turn===1 && ready('水屏障')) return '把水屏障拖到场上，每次最多挡 30 伤害。'
  if (p.turn===1 && ready('长矛')) return '装备长矛，今后的每次攻击都会加 10 点伤害。'
  if (p.turn===1) return '结束回合，观察幽冥王如何用食人鱼给敌人挂上湿润。'
  if (p.turn===2 && !foe.dead && foe.marks.wet && ready('雷电')) return '魔神已湿润，拖雷电打他可穿盾，额外造成 30 点伤害。'
  return ''
}

export const trapHelp = {
  拦截导弹: '敌人的远程或蓄力攻击落下时，挡下这次攻击并反伤 30 点。',
  水屏障: '受击前展开屏障，替换原防具。每次最多挡 30 点伤害。',
  电子屏障: '受击前展开屏障，替换原防具。挡下伤害时让对手湿润。',
  老鼠夹: '挨打时反伤 20 点，让对手易伤。本次攻击仍会命中。',
  烟雾弹: '受攻击时自动闪避这一次攻击。',
  麻醉剂: '让攻击者下一回合跳过摸牌与行动。本次攻击仍会命中。'
}

export function cardHint(c) {
  if (isMech(c)) return comboRules.mech.hint
  if (!isAttack(c)) return c.kind === 'acid' ? '清掉敌人身上的装备和囚笼，接电攻击 +30。' : ''
  return [
    c.family === '生物' && comboRules.beast.hint,
    (c.tags.includes('火') || c.tags.includes('爆')) && comboRules.blast.hint,
    (c.tags.includes('水') || c.tags.includes('电')) && comboRules.shock.hint,
    c.charge && '下回合开始落地，沉睡和拦截可以打断。'
  ].filter(Boolean).join(' ')
}

// 状态列表与悬浮窗共用。只显示己方座位自己的暗牌。
export function statuses(game, p, mine) {
  const list = []
  const add = (key, name, badge, detail, hue = 'buff', art = null) =>
    list.push({ key, name, badge, detail, hue, art })
  if (p.dead) return list
  if (p.seal) add('seal', '禁用' + p.seal + '牌', '1回', '狱行者的封印使该角色在自己的行动回合不能出' + p.seal + '牌。' + (p.seal === '装备' ? '防具也在封印范围内。' : '') + '回合结束解除。', 'hurt')
  if (p.cage) add('cage', '囚笼', fmtNum(p.cage), '用攻击牌把囚笼耐久打到 0 才能攻击别人。多余伤害不会打到自己。', 'hurt', '囚笼')
  if (p.gear.regen) add('regen', '青霉素', '+10', '每次自己回合开始回 10 血，和持续扣血一起结算。满血不会再加。被拆掉后停止。', 'heal', '青霉素')
  for (const [k,n] of Object.entries(p.effects)) {
    const poison = k !== '流血'
    add(k, k, n + '回', '每次自己回合开始扣 10 血，剩 ' + n + ' 次。' + (poison ? '易伤时每次多扣 10 血。' : '再次被屠夫用冷兵器打伤会刷新到 3 次。') + '青霉素可抵消 10 点。', 'hurt', poison ? k : '菜刀')
  }
  if (p.hidden) add('hidden', '隐身', '1回', '下次摸牌前无法被选中，暗置免费，攻击额外 +20。')
  if (p.smoke != null || p.smokePending != null) add('smoke', '烟雾', p.smoke != null ? '1回' : '待生效', '从施放者回合结束到下次行动前，躲开攻击、祭品与酸雨。')
  if (p.sleep) add('sleep', '沉睡', '1回', '跳过下一次摸牌和行动，回血与扣血照常结算。', 'hurt')
  if (p.marks.burn) add('burn','灼热','爆 +30','用爆炸攻击引爆，额外 +30 伤害。标记本身不扣血。','hurt')
  if (p.marks.fuse) add('fuse','引信','火 +30','用火攻击点燃，额外 +30 伤害。标记本身不扣血。','hurt')
  if (p.marks.wet) add('wet','湿润','电 +30',comboRules.shock.hint)
  if (p.marks.shockPenalty) add('shock','感电','−1 墨','下个回合开始少 1 墨力，随后解除。','hurt')
  if (p.marks.vuln) add('vuln','易伤','','受到冷兵器攻击 ×1.4，其他常规攻击 ×1.25。细菌和蝗灾额外扣 10 血。','hurt')
  for (const s of list) if (p.marks[s.key]) {
    const owner = game.players[p.markOwners?.[s.key]]
    if (owner && p.markCards?.[s.key]) s.detail += ' 来自'+roleOf(owner).name+'的「'+p.markCards[s.key]+'」。'
    s.detail += ' 再过 ' + p.marks[s.key] + ' 个自身回合开始时自动消失。'
  }
  if (p.traps.length) add('traps','暗置',p.traps.length + ' 张',mine ? p.traps.map(t => t.name + ' · ' + trapHelp[t.name]).join(' ') : '牌名保密。受到攻击时，符合条件的暗牌会自动翻开一张。','trap')
  const count = game.mechCount(p)
  if (count) add('mech',count >= 2 ? '超频' : '机械',count >= 2 ? '+1 墨' : '1/2', comboRules.mech.hint)
  if (p.guard > 0) add('guard','护盾',fmtNum(p.guard),'装备防具先挡伤害，接着扣这层护盾，最后才扣血。穿防攻击会越过两层。')
  if (p.charging) add('charge','蓄力','1回',p.charging.card + ' · 下回合攻击' + roleOf(game.players[p.charging.target]).name + '，防御前 ' + p.charging.damage + ' 伤。梦游、麻醉剂和拦截导弹可以打断。','hurt',p.charging.card)
  return list
}
