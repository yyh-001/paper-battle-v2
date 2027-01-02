/* 纸上风云 · 电子觉醒 V2.0 数据与规则定义 */

export const Records = (() => {
  const roles = '剑圣 攻防达人 噬魂魔 宇宙大帝 科学家 忍者 黑衣人 太极宗师 幽冥王 狩猎者 雷神 大脚怪 金刚神 蝎怪 圣人 亡命之徒 统治者 魔术师 自由者 时间老人 魔王 流浪汉 魔神 星巡者 屠夫 药剂师 复仇者 模仿者 龙炎王 巨人 原始人 僵尸 外星人 狱行者 小偷'.split(' ')
  const known = {
    3:  { power:'drain',   home:'abyss',  hp:160, skill:'攻击造成伤害时，回复相当于 50% 伤害的生命（四舍五入）。', archetype:'吸血消耗' },
    5:  { power:'craft',   home:'stage',  hp:160, skill:'每 2 回合可现场制造并穿戴一件装备（0费），机械超频核心。', archetype:'机械超频' },
    9:  { power:'hide',    home:'ghost',  hp:150, skill:'每 3 回合可隐身至下次摸牌；隐身状态下打出暗置牌免费，攻击额外 +20。', archetype:'潜行暗算' },
    13: { power:'guard',   home:'gate',   hp:200, skill:'未受击时下回合护盾刷新至 30；护盾受击反伤 15。', archetype:'铁壁反甲' },
    15: { power:'counter', home:'peak',   hp:160, skill:'受到攻击时可用手中攻击牌按牌面抵消，无次数上限。', archetype:'以攻代守' },
    19: { power:'free',    home:'sea',    hp:160, skill:'本方空间攻击 ×1.25，敌方空间 ×1.12；切换空间回复 1 点墨力。', archetype:'领域掌控' },
    20: { power:'choose',  home:'orbit',  hp:160, skill:'摸牌阶段看 4 选 2；每 3 回合首张牌 0 费。', archetype:'时空滤牌' },
    23: { power:'force',   home:'abyss',  hp:160, bonus:8, skill:'每次攻击基础 +8 伤；火/爆牌伤害额外 ×1.2。', archetype:'暴力输出' },
    24: { power:'boost',   home:'orbit',  hp:150, skill:'回合开始可选「伤害×1.6」「回血×1.8」或「+2墨力」。', archetype:'星轨爆发' },
    25: { power:'bleed',   home:'snow',   hp:180, skill:'冷兵器命中附加 3 回合流血（每回合 10 伤）。攻击流血目标额外 +20。', archetype:'冷兵流血' },
    33: { power:'alien',   home:'orbit',  hp:160, skill:'受到冷兵器与生物攻击时伤害 ×0.45；电系牌必定触发感电。', archetype:'星际抗性' },
    34: { power:'seal',    home:'night',  hp:160, skill:'每 2 回合可封印敌方一类牌（攻击/回血/装备）1 回合。', archetype:'狱印封锁' },
    35: { power:'steal',   home:'night',  hp:150, skill:'每 3 回合偷取敌方 1 张手牌并摸 1 张；收下敌方弃牌。', archetype:'妙手空空' }
  }
  const characters = roles.map((name, i) => ({
    id: i + 1, name, hp: known[i + 1] ? known[i + 1].hp : null,
    skill: null, uncertain: [7, 10, 14, 29].includes(i + 1), ...known[i + 1]
  }))

  const groups = [
    ['武器','间谍卫星 火炎剑 利剑 长矛 宇宙之刃 祭品 迫击炮筒 机械臂 CPU 囚笼 医疗队 猎犬 轰炸机 强力磁铁'],
    ['效果','烟雾弹 酸雨 青霉素 蝗灾 细菌 再摸两张 麻醉剂 梦游'],
    ['防御','水盔甲 守卫 绝对防御 水屏障 骆驼 护盾 电屏障 坦克 护卫舰 碉堡 万年龟壳'],
    ['补血','鸡 菠萝 香槟酒 巧克力 草莓 烤鸭 兰姆糕 枸杞 卷心菜'],
    ['特殊','空间转换 空间转换 飞船 飞船 祭品 模仿术 医疗箱 急救箱 科技卡 彗星一现'],
    ['攻击','菜刀 鳄鱼 无法抵挡 锯刀 鲸鱼 藤鞭 铁锤 行星撞地球 黑猩猩 火棒 暴风雨 食人鱼 刺刀 龙卷风 潘多拉魔盒 恒星大爆炸 仙人掌 流星锤 雷电 狼牙棒'],
    ['攻击','高爆破原子弹 地毯式轰炸 元气弹 炸弹 喷火枪 穿甲弹 光线 高射机枪 燃烧弹 火箭炮 加农炮 水雷 电磁炮 手枪 排炮 火铳 重型机关枪 榴霰弹 步枪 洲际导弹 拦截导弹 手榴弹'],
    ['攻击','毛毛虫 老鼠夹 斧头']
  ]
  const cards = groups.flatMap(([type, list], group) => list.split(' ').map(name => ({ name, type, group }))).map((c, i) => ({ ...c, id: i + 1 }))
  return {
    cards, characters, identities: ['歹徒','平民','医生','警察'],
    extras: '小刀 手枪 防弹衣 斧头 护盾 石块 火棒 手榴弹 木棍 火药包 全面防御 菜刀 优惠券 麻醉剂'.split(' ')
  }
})()

// 10 大空间：每个空间拥有独特的电子化战场法则
export const Realms = [
  { key:'peak',   name:'云海问剑', owner:1,    tint:'#ffe9ac', law:'剑意凌霄', lawDesc:'冷兵器伤害 +20，打防具时耐久消耗翻倍。' },
  { key:'abyss',  name:'焚天炼狱', owner:23,   tint:'#ff713d', law:'焦土灼烧', lawDesc:'火、爆攻击 +20，每轮结束全员扣 10 血。' },
  { key:'forest', name:'百草灵谷', owner:26,   tint:'#94f68d', law:'灵泉润泽', lawDesc:'治疗 +10，溢出转为护盾。青霉素和全场回满除外。' },
  { key:'orbit',  name:'星河时轮', owner:20,   tint:'#b199ff', law:'星轨加速', lawDesc:'每回合首张「效果」或「特殊」牌墨力消耗 -1。' },
  { key:'sea',    name:'怒海惊涛', owner:null, tint:'#6bdbff', law:'潮汐共振', lawDesc:'水/电系伤害 +10；所有屏障类防具抵挡次数 +1。' },
  { key:'gate',   name:'金狮天门', owner:13,   tint:'#eec370', law:'金钟护体', lawDesc:'行动开始获得 10 盾，穿防攻击伤害 −10。' },
  { key:'night',  name:'血月影城', owner:6,    tint:'#fe604e', law:'暗影杀机', lawDesc:'暗置盖牌被触发时，额外对敌人造成 20 点伤害并摸 1 张牌。' },
  { key:'ghost',  name:'幽冥渡口', owner:9,    tint:'#57ffe1', law:'燃魂渡灵', lawDesc:'每次「燃纸」或弃牌时，随机对一名敌人造成 20 点灵伤。' },
  { key:'snow',   name:'霜原雪岭', owner:12,   tint:'#99dcff', law:'寒霜反刺', lawDesc:'生物牌命中附加 2 回合流血；冷兵器命中附加「易伤」。' },
  { key:'stage',  name:'幻梦剧场', owner:18,   tint:'#ffab64', law:'戏法连演', lawDesc:'模仿术/科技卡 0 费；每回合首次打出 0 费牌额外摸 1 张。' }
]

export const Demo = (() => {
  const art = (
    '狼牙棒 行星撞地球 火炎剑 水屏障 草莓 雷电 菜刀 烤鸭 斧头 毛毛虫 再摸两张 护盾 长矛 铁锤 菠萝 龙卷风 空间转换 CPU 迫击炮筒 梦游 模仿术 飞船 医疗箱 急救箱 科技卡 强力磁铁 囚笼 宇宙之刃 ' +
    '间谍卫星 利剑 祭品 机械臂 医疗队 猎犬 轰炸机 烟雾弹 酸雨 青霉素 蝗灾 细菌 麻醉剂 水盔甲 守卫 绝对防御 骆驼 电子屏障 坦克 护卫舰 碉堡 万年龟壳 鸡 香槟酒 巧克力 兰姆糕 枸杞 卷心菜 彗星一现 鳄鱼 ' +
    '无法抵挡一击 锯刀 鲸鱼 藤鞭 黑猩猩 火棒 暴风雨 食人鱼 刺刀 潘多拉魔盒 恒星大爆炸 仙人掌 流星锤 高爆破原子弹 地毯式轰炸 元气弹 炸弹 喷火枪 穿甲弹 光线 高射机枪 燃烧弹 火箭炮 加农炮 水雷 电磁炮 手枪 排炮 火铳 重型机关枪 榴霰弹 步枪 洲际导弹 拦截导弹 手榴弹 老鼠夹 鲨鱼 野猪'
  ).split(' ')

  const cards = {}
  function add(names, type, kind, desc, info = {}) {
    for (const name of names.split(' ')) {
      const copies = ['空间转换','飞船'].includes(name) ? 2 : 1
      cards[name] = { name, type, kind, desc, copies, cost: 1, tags: [], art: art.indexOf(name), ...info }
    }
  }

  const cold = '菜刀 锯刀 藤鞭 铁锤 火棒 刺刀 流星锤 狼牙棒 斧头 老鼠夹'.split(' ')
  const beasts = '毛毛虫 鳄鱼 鲸鱼 黑猩猩 食人鱼 仙人掌 猎犬 鲨鱼 野猪'.split(' ')
  const fireSet = new Set(['火棒','喷火枪','燃烧弹','火炎剑','恒星大爆炸'])
  const blastSet = new Set(['手榴弹','炸弹','火箭炮','加农炮','排炮','地毯式轰炸','轰炸机','高爆破原子弹','洲际导弹','行星撞地球'])
  const waterSet = new Set(['暴风雨','水雷','鲸鱼','食人鱼','水屏障','水盔甲'])
  const elecSet = new Set(['雷电','电磁炮','光线','电子屏障'])

  const attacks = [
    '毛毛虫 老鼠夹 菜刀 藤鞭 火棒 食人鱼 仙人掌 手枪 火铳',
    '野猪 刺刀 锯刀 铁锤 猎犬 鳄鱼 光线 步枪 穿甲弹 手榴弹 高射机枪 燃烧弹',
    '鲨鱼 狼牙棒 斧头 流星锤 黑猩猩 暴风雨 喷火枪 炸弹 水雷 榴霰弹 重型机关枪',
    '雷电 鲸鱼 火箭炮 加农炮 排炮 地毯式轰炸 轰炸机',
    '龙卷风 电磁炮 元气弹',
    '行星撞地球 高爆破原子弹',
    '洲际导弹',
    '恒星大爆炸'
  ]

  for (const [i, list] of attacks.entries()) {
    const val = (i + 1) * 10
    for (const name of list.split(' ')) {
      const family = cold.includes(name) ? '冷兵器' : beasts.includes(name) ? '生物' : '远程'
      const tags = []
      if (family === '冷兵器') tags.push('冷')
      if (family === '生物') tags.push('兽')
      if (fireSet.has(name)) tags.push('火')
      if (blastSet.has(name)) tags.push('爆')
      if (waterSet.has(name)) tags.push('水')
      if (elecSet.has(name)) tags.push('电')
      const charge = val >= 60
      const cost = val <= 10 ? 0 : val <= 20 ? 1 : val <= 40 ? 2 : 3
      const extra = {}
      let desc = '伤害 ' + val
      if (name === '毛毛虫') { extra.perk = 'swarm'; desc = '伤害 10 · 兽潮连击' }
      else if (name === '菜刀') { extra.perk = 'draw1'; desc = '伤害 10 · 摸1牌' }
      else if (name === '老鼠夹') { extra.perk = 'vuln'; extra.trap = true; desc = '伤害 10 · 易伤/暗置' }
      else if (name === '手枪' || name === '火铳') { extra.perk = 'ap1'; desc = '伤害 10 · 破盾+10' }
      else if (name === '藤鞭' || name === '仙人掌') { extra.perk = 'bleed1'; desc = '伤害 10 · 流血' }
      else if (name === '穿甲弹') { extra.pierce = true; desc = '穿防 20' }
      else if (charge) { tags.push('核'); desc = '蓄力核爆 ' + (val + 10) }

      add(name, '攻击', 'hit', desc, { value: charge ? val + 10 : val, cost, family, tags, harm: true, charge, ...extra })
    }
  }

  // 复活手稿划掉的传奇神卡：拦截导弹！
  add('拦截导弹', '特殊', 'intercept', '暗置拦截/反伤30', {
    cost: 1, tags: ['械'], trap: true,
    detail: '强烈推荐暗置盖牌！敌方打出远程或蓄力大招时自动拦截并反弹 30 点伤害。直接打出可摧毁敌方蓄力中的大招并反伤 30 点。'
  })

  add('无法抵挡一击', '攻击', 'pierce', '穿防 30', { value: 30, cost: 2, harm: true, family: '特殊', tags: ['冷'] })
  add('潘多拉魔盒', '攻击', 'box', '随机 ±40', { value: 40, cost: 1, harm: true, family: '特殊', detail: '选自己或敌人，各半概率直接扣 40 血或回 40 血。' })

  for (const [names, value, cost] of [
    ['草莓 卷心菜', 20, 0],
    ['菠萝 巧克力 枸杞', 30, 1],
    ['鸡 香槟酒', 40, 2],
    ['烤鸭 兰姆糕', 50, 2]
  ]) add(names, '补血', 'food', '回血 ' + value, { value, cost })

  for (const [names, value, cost] of [
    ['守卫 骆驼', 20, 0],
    ['护盾 水盔甲 碉堡', 30, 1],
    ['坦克 护卫舰', 40, 2],
    ['万年龟壳', 50, 2],
    ['绝对防御', 80, 3]
  ]) {
    for (const name of names.split(' ')) {
      const tags = name === '水盔甲' ? ['水'] : ['坦克', '护卫舰'].includes(name) ? ['械'] : []
      add(name, '防御', 'armor', '耐久 ' + value, { value, cost, slot: 'shield', tags })
    }
  }

  add('水屏障', '防御', 'barrier', '抵30×3 · 可暗置', { value: 30, cost: 1, slot: 'shield', trap: true, tags: ['水'], detail: '抵挡 3 次攻击（每次最多抵 30 点），也可暗置盖牌在受击时自动展开！' })
  add('电子屏障', '防御', 'barrier', '抵30×3 · 附加湿润', { value: 30, cost: 1, slot: 'shield', trap: true, tags: ['电','械'], detail: '抵挡 3 次攻击，每次最多抵 30 点。受击时让攻击者湿润，可暗置。' })

  add('长矛 利剑', '武器', 'weapon', '攻击 +10', { slot: 'weapon', value: 10, cost: 1, tags: ['冷'] })
  add('火炎剑', '武器', 'weapon', '攻击 +20', { slot: 'weapon', value: 20, cost: 2, tags: ['冷','火'] })
  add('宇宙之刃', '武器', 'weapon', '攻击 +30', { slot: 'weapon', value: 30, cost: 3, tags: ['冷'] })
  add('CPU', '武器', 'double', '首攻-1费+20伤 · 机械', { slot: 'double', cost: 2, tags: ['械'], detail: '每回合你打出的第一张攻击牌墨力消耗 -1 且伤害 +20。与其他机械件凑齐 2 件触发【超频：每回合+1墨力】。' })
  add('迫击炮筒', '武器', 'mortar', '攻击穿防 · 机械', { slot: 'mortar', cost: 2, tags: ['械','爆'], detail: '你的攻击无视防具护盾。计入【机械超频】。' })
  add('机械臂', '武器', 'arm', '双持武器 · 机械', { slot: 'arm', cost: 1, tags: ['械'], detail: '可同时装备两件加攻武器。计入【机械超频】。' })
  add('强力磁铁', '武器', 'magnet', '持续吸附 · 机械', { slot: 'magnet', cost: 3, tags: ['械','电'], detail: '吸走敌方装备。双磁铁相遇全场装备洗回牌堆。计入【机械超频】。' })
  add('青霉素', '武器', 'regen', '每回合 +10 血', { slot: 'regen', cost: 1, tags: ['药'], detail: '每个自己的回合开始回复 10 血。' })

  add('再摸两张', '效果', 'draw', '摸 2 张', { value: 2, cost: 1 })
  add('烟雾弹', '效果', 'smoke', '掩护 · 可暗置', { cost: 1, trap: true, detail: '保护本方一人免受攻击、祭品与酸雨；也可暗置盖牌，敌方攻击时自动闪避！' })
  add('酸雨', '效果', 'acid', '清敌装备 · 附湿润', { cost: 2, tags: ['水','毒'], detail: '冲走敌方全部装备，并给敌方附加「湿润」标记（配合电系触发感电！）。' })
  add('梦游', '效果', 'sleep', '跳过回合', { cost: 2, detail: '目标下回合跳过摸牌与行动，并打断其正在蓄力的大招！' })
  add('麻醉剂', '效果', 'sleep', '跳过/暗置打断', { cost: 2, trap: true, detail: '目标下回合跳过行动；暗置盖牌时，敌方出招瞬间将其催眠！' })
  add('细菌 蝗灾', '效果', 'dot', '扣 10 × 3 · 毒', { harm: true, cost: 1, tags: ['毒','兽'], detail: '敌人接下来 3 回合各扣 10 血，若目标易伤则每回合额外扣 10 血。' })
  add('囚笼', '效果', 'cage', '囚禁 30 点', { value: 30, cost: 1, tags: ['械'], detail: '敌人必须先打破 30 点囚笼才能攻击别人。' })

  add('祭品', '特殊', 'sacrifice', '全场 −30', { harm: true, cost: 2, tags: ['爆'] })
  add('医疗队', '特殊', 'medics', '全场回满', { cost: 2, detail: '全场所有角色回满生命，可救援。' })
  add('飞船 空间转换', '特殊', 'realm', '切换空间法则', { cost: 1, detail: '切换至本方空间激活专属「空间法则」+ 队伍攻击 +10，或回到中立场地。' })
  add('模仿术', '特殊', 'copy', '模仿已出牌', { cost: 1, detail: '复制本局已打出过的任意牌效。' })
  add('科技卡', '特殊', 'wild', '化作任意牌', { cost: 2, tags: ['械'], detail: '化作全图鉴任意一张牌并立即生效！' })
  add('医疗箱 急救箱', '特殊', 'full', '本方回满', { cost: 2, detail: '为本方一名角色恢复全部生命，可救援。' })
  add('彗星一现', '特殊', 'blank', '0费 · 摸1牌+1墨', { cost: 0, detail: '电子觉醒彩蛋卡：不再是白板！打出后立即摸 1 张牌并回复 1 点墨力。' })

  // === 13 位英雄专属构筑卡（单人远征职业牌池，类似杀戮尖塔职业卡） ===
  const addHero = (hero, name, type, kind, desc, artName, info = {}) => {
    const artIdx = art.indexOf(artName)
    cards[name] = { name, type, kind, desc, cost: info.cost ?? 1, art: artIdx >= 0 ? artIdx : 0, hero, ...info }
  }
  // 3 噬魂魔 · 吸血消耗
  addHero(3, '血祭斩', '攻击', 'attack', '伤40 · 自损10血(吸血回血)', '火炎剑', { value: 40, cost: 1, family: '冷兵器', tags: ['火', '冷'], perk: 'self10', detail: '自损 10 血换取 40 点高额伤害，配合噬魂魔 50% 吸血越打越满！' })
  addHero(3, '嗜血狂潮', '攻击', 'attack', '伤30 · 每损30血+10伤', '锯刀', { value: 30, cost: 2, family: '冷兵器', tags: ['冷'], perk: 'missingHp', detail: '自身每已损失 30 点生命，额外 +10 伤害，残血一刀翻盘吸满。' })
  // 5 科学家 · 机械超频
  addHero(5, '超频射线', '攻击', 'attack', '伤20 · 每件机械+20伤', '光线', { value: 20, cost: 1, family: '远程', tags: ['电', '械'], perk: 'perMech', detail: '场上每装备 1 件机械道具，本次攻击额外 +20 伤害！' })
  addHero(5, '蓝图重构', '效果', 'draw', '摸2牌 · 超频时+1墨', 'CPU', { value: 2, cost: 1, tags: ['械'], perk: 'mechAp', detail: '摸 2 张牌；若已凑齐机械超频（≥2件机械），额外回复 1 点墨力。' })
  // 9 幽冥王 · 潜行暗算
  addHero(9, '暗影背刺', '攻击', 'attack', '伤20 · 隐身/有暗牌+30穿盾', '刺刀', { value: 20, cost: 1, family: '冷兵器', tags: ['冷'], perk: 'ambush', detail: '自身隐身或场上有暗置盖牌时，伤害额外 +30 且无视护盾！' })
  addHero(9, '幽冥诡计', '效果', 'fortify', '15盾摸1 · 隐身/暗置+1墨', '烟雾弹', { value: 15, cost: 1, trap: true, perk: 'shadowAp', detail: '获得 15 点临时护盾并摸 1 张牌；若处于隐身或已有暗置盖牌，额外 +1 墨力。' })
  // 13 金刚神 · 铁壁反甲
  addHero(13, '金钟震荡', '攻击', 'attack', '伤10 · 附加当前护盾值伤害', '铁锤', { value: 10, cost: 1, family: '冷兵器', tags: ['冷'], perk: 'bodySlam', detail: '将自身当前防具护盾与临时护盾的总值全部转化为额外伤害！' })
  addHero(13, '不动明王', '防御', 'fortify', '获40临时盾 · 下击+20伤', '万年龟壳', { value: 40, cost: 2, tags: ['冷'], perk: 'nextAtk20', detail: '立即获得 40 点临时护盾，且本回合下一次攻击额外 +20 伤害。' })
  // 15 圣人 · 以攻代守
  addHero(15, '以德服人', '攻击', 'attack', '伤20 · 每张手牌攻击+10伤', '元气弹', { value: 20, cost: 1, family: '冷兵器', tags: ['冷'], perk: 'perAtkHand', detail: '手牌中每有 1 张其他攻击牌，本次伤害额外 +10！囤牌攻防一体。' })
  addHero(15, '圣光反震', '效果', 'draw', '摸2牌 · 获20临时盾', '绝对防御', { value: 2, cost: 1, perk: 'guard20', detail: '摸 2 张牌并获得 20 点临时护盾，补足抵消弹药。' })
  // 19 自由者 · 领域掌控
  addHero(19, '潮汐破浪', '攻击', 'attack', '伤20 · 本方空间+30附湿润', '暴风雨', { value: 20, cost: 1, family: '远程', tags: ['水'], perk: 'homeBonus', detail: '处于本方专属空间时，伤害额外 +30 并给目标附加湿润！' })
  addHero(19, '万象归流', '特殊', 'realm', '切空间 · 额外摸2牌', '空间转换', { cost: 1, tags: ['水', '电'], perk: 'draw2', detail: '切换空间激活领域法则并触发自由者回墨，同时额外摸 2 张牌。' })
  // 20 时间老人 · 时空滤牌
  addHero(20, '时停连斩', '攻击', 'attack', '伤20 · 本回合每出1牌+10伤', '雷电', { value: 20, cost: 1, family: '远程', tags: ['电'], perk: 'perCard', detail: '本回合之前每打出过 1 张牌，本次伤害额外 +10！' })
  addHero(20, '时间回溯', '效果', 'draw', '摸1牌 · 回复2点墨力', '再摸两张', { value: 1, cost: 1, perk: 'ap2', detail: '摸 1 张牌并回复 2 点墨力，配合时空滤牌打出连续爆发。' })
  // 23 魔神 · 暴力输出
  addHero(23, '炼狱焚城', '攻击', 'attack', '伤40 · 火爆双系+流血', '喷火枪', { value: 40, cost: 2, family: '远程', tags: ['火', '爆'], perk: 'inferno', detail: '同时带有「火」「爆」标签，命中附加 2 回合流血，极易引爆烈焰！' })
  addHero(23, '魔焰汲取', '效果', 'draw', '摸1牌 · 下次火/爆+30伤', '火棒', { value: 1, cost: 1, tags: ['火'], perk: 'fireUp', detail: '摸 1 张牌，本回合你的下一次火系或爆系攻击伤害 +30！' })
  // 24 星巡者 · 星轨爆发
  addHero(24, '超新星坠', '攻击', 'attack', '伤40 · 星轨爆发时+30穿盾', '电磁炮', { value: 40, cost: 2, family: '远程', tags: ['电', '爆'], perk: 'boostBonus', detail: '若本回合已发动「星轨爆发」，伤害额外 +30 且无视护盾！' })
  addHero(24, '星轨充能', '效果', 'fortify', '0费 · 15盾 + 1墨力', '光线', { value: 15, cost: 0, tags: ['电'], perk: 'ap1', detail: '0 费立即获得 15 点临时护盾并回复 1 点墨力。' })
  // 25 屠夫 · 冷兵流血
  addHero(25, '剔骨连劈', '攻击', 'attack', '伤20 · 流血目标+20伤摸1', '菜刀', { value: 20, cost: 1, family: '冷兵器', tags: ['冷'], perk: 'bleedPop', detail: '若目标处于流血状态，额外造成 20 点撕裂伤害并摸 1 张牌！' })
  addHero(25, '血肉盛宴', '攻击', 'attack', '伤30 · 流血目标+20伤回25血', '斧头', { value: 30, cost: 2, family: '冷兵器', tags: ['冷'], perk: 'bleedHeal', detail: '若目标处于流血状态，伤害 +20 并回复自身 25 点生命！' })
  // 33 外星人 · 星际抗性
  addHero(33, '电浆脉冲', '攻击', 'attack', '伤20 · 必感电 + 15临时盾', '雷电', { value: 20, cost: 1, family: '远程', tags: ['电', '械'], perk: 'guard15', detail: '触发外星人必中感电穿盾，同时为自身补充 15 点临时护盾。' })
  addHero(33, '引力护场', '防御', 'fortify', '30临时盾 · 摸1张牌', '电子屏障', { value: 30, cost: 1, tags: ['电', '械'], perk: 'draw1', detail: '展开引力护场，获得 30 点临时护盾并摸 1 张牌。' })
  // 34 狱行者 · 狱印封锁
  addHero(34, '狱火拷问', '攻击', 'attack', '伤20 · 每项负面效果+20伤', '燃烧弹', { value: 20, cost: 1, family: '远程', tags: ['火', '毒'], perk: 'perDebuff', detail: '目标身上每有 1 项负面状态（封印/囚笼/流血/毒/易伤/湿润/灼热），伤害 +20！' })
  addHero(34, '镇狱锁链', '效果', 'cage', '囚禁30点 · 附加2回合易伤', '囚笼', { value: 30, cost: 1, tags: ['械', '毒'], perk: 'vuln2', detail: '用 30 点囚笼困住敌人，并使其 2 回合内易伤！' })
  // 35 小偷 · 妙手空空
  addHero(35, '顺手牵羊', '攻击', 'attack', '伤20摸1 · 手牌≥5时+20伤', '刺刀', { value: 20, cost: 1, family: '冷兵器', tags: ['冷'], perk: 'thiefDraw', detail: '命中后摸 1 张牌；若出牌时手牌 ≥ 5 张或本回合发动过偷牌，伤害额外 +20！' })
  addHero(35, '黑市赃物', '效果', 'draw', '0费 · 摸2牌 + 10临时盾', '再摸两张', { value: 2, cost: 0, perk: 'guard10', detail: '0 费高速过牌：立即摸 2 张牌并获得 10 点临时护盾。' })

  return { cards, realms: Realms, draw: 3, start: 4, limit: 8, attacks: 1, baseAP: 3 }
})()

export function heroCardsFor(heroId) {
  return Object.values(Demo.cards).filter(c => c.hero === heroId)
}

// 12 种电子化遗物（肉鸽远征模式专属，源自手稿未出场角色与额外记录）
export const Relics = [
  { id:'coupon',   name:'手稿优惠券', icon:'🎟️', desc:'每回合你打出的第一张牌墨力消耗 -1。' },
  { id:'powder',   name:'火药包',     icon:'🧨', desc:'所有火系、爆系卡牌伤害 +20。' },
  { id:'vest',     name:'防弹衣',     icon:'🦺', desc:'每场战斗开局自动获得 40 点护盾。' },
  { id:'redpen',   name:'批注红笔',   icon:'✒️', desc:'每回合基础墨力上限 +1。' },
  { id:'sword',    name:'剑圣残页',   icon:'⚔️', desc:'所有冷兵器攻击伤害 +20。' },
  { id:'gourd',    name:'药剂师葫芦', icon:'🧪', desc:'所有回血效果额外 +20。' },
  { id:'ninjasmk', name:'忍者烟玉',   icon:'💨', desc:'每场战斗开局自动在场上暗置一张「烟雾弹」。' },
  { id:'tophat',   name:'魔术师礼帽', icon:'🎩', desc:'每回合首次「燃纸」额外摸 1 张牌。' },
  { id:'mjolnir',  name:'雷神徽章',   icon:'⚡', desc:'所有电系牌必定触发「感电」（无视护盾 +30 伤）。' },
  { id:'souljar',  name:'噬魂吊坠',   icon:'🔮', desc:'每次击败敌人回复 40 点生命并 +2 墨力。' },
  { id:'cosmos',   name:'宇宙核心',   icon:'☄️', desc:'你的蓄力核弹无需等待，当回合直接砸落！' },
  { id:'ironclad', name:'全面防御图', icon:'🛡️', desc:'每回合结束若还有未用完的墨力，每 1 点转化为 20 点护盾。' }
]

// 红笔批注（肉鸽营地/工坊改造单张卡牌，支持跨系改卡）
export const RedPenUpgrades = [
  { id:'sharp',  label:'红笔·开光', tag:'+20效', desc:'攻击/护盾/回复数值 +20（摸牌 +2）' },
  { id:'light',  label:'红笔·轻盈', tag:'-1费',  desc:'该牌墨力消耗 -1（最低 0）' },
  { id:'cycle',  label:'红笔·连发', tag:'摸1牌', desc:'打出后额外摸 1 张牌' },
  { id:'charge', label:'红笔·聚墨', tag:'+1墨',  desc:'打出后回复 1 点墨力' },
  { id:'venom',  label:'红笔·淬毒', tag:'流血',  desc:'命中附加 3 回合流血', attackOnly: true },
  { id:'shock',  label:'红笔·感电', tag:'附电',  desc:'赋予「电」标签，可触发水电感应 +30 与穿盾', attackOnly: true },
  { id:'flame',  label:'红笔·引火', tag:'附火',  desc:'赋予「火」标签，可与爆系触发烈焰引爆 +30', attackOnly: true },
  { id:'blast',  label:'红笔·装药', tag:'附爆',  desc:'赋予「爆」标签，可与火系触发烈焰引爆 +30', attackOnly: true },
  { id:'pierce', label:'红笔·穿甲', tag:'穿盾',  desc:'攻击无视防具护盾，并可穿盾直拆装备', attackOnly: true }
]

// 肉鸽远征 Boss 配置
export const BossConfigs = {
  1:  { name:'剑圣 · 无双', id:1,  hp:340, power:'bleed',  home:'peak',  bonus:10, desc:'剑气纵横，冷兵器附带流血，半血后开启【云海问剑】领域！' },
  6:  { name:'影忍 · 绯影', id:6,  hp:320, power:'hide',   home:'night', bonus:10, desc:'擅长暗置陷阱与隐身偷袭，半血后切换【血月影城】！' },
  23: { name:'灭世魔王',    id:23, hp:420, power:'force',  home:'abyss', bonus:20, desc:'最终首领！高额攻击加成，半血狂暴进入【焚天炼狱】并蓄力天降核爆！' }
}

// 角色起手精简牌组（肉鸽远征初始 10 张牌，含 1 张本英雄专属核心卡）
export function starterDeckFor(heroId) {
  const base = ['菜刀', '手枪', '草莓', '护盾', '空间转换', '烟雾弹']
  const map = {
    3:  ['血祭斩', '火棒', '狼牙棒', '烤鸭'],
    5:  ['超频射线', '机械臂', 'CPU', '迫击炮筒'],
    9:  ['暗影背刺', '老鼠夹', '麻醉剂', '拦截导弹'],
    13: ['金钟震荡', '水屏障', '万年龟壳', '铁锤'],
    15: ['以德服人', '刺刀', '斧头', '雷电'],
    19: ['潮汐破浪', '飞船', '暴风雨', '雷电'],
    20: ['时停连斩', '再摸两张', '模仿术', '电磁炮'],
    23: ['炼狱焚城', '喷火枪', '燃烧弹', '炸弹'],
    24: ['超新星坠', '光线', '电磁炮', '水雷'],
    25: ['剔骨连劈', '锯刀', '斧头', '狼牙棒'],
    33: ['电浆脉冲', '电子屏障', '光线', '雷电'],
    34: ['狱火拷问', '囚笼', '酸雨', '细菌'],
    35: ['顺手牵羊', '老鼠夹', '毛毛虫', '再摸两张']
  }
  return [...base, ...(map[heroId] || ['铁锤', '雷电', '酸雨', '菜刀'])]
}
