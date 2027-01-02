/* 纸上风云 Canvas 招式特效 + 电子化元素反应/倍速支持 */
import { choreography } from './choreography.js'

const forged = ['axe', 'hammer', 'cleaver', 'spear']
const specialMoves = [...forged, 'club', 'meteor', 'bolt', 'tornado']
let strikeTextures

function emissionMap(image) {
  const plane = document.createElement('canvas')
  const width = plane.width = image.naturalWidth
  const height = plane.height = image.naturalHeight
  const ctx = plane.getContext('2d')
  ctx.drawImage(image, 0, 0)
  const frame = ctx.getImageData(0, 0, width, height)
  const data = frame.data
  const side = width / 2
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const peak = Math.max(data[i], data[i + 1], data[i + 2])
      const edge = Math.min(x % side, side - 1 - x % side, y % side, side - 1 - y % side)
      data[i + 3] = Math.max(0, peak - 5) * 1.02 * Math.min(1, edge / (side * .075))
      if (peak <= 5) continue
      for (let j = 0; j < 3; j++) data[i + j] *= 255 / peak
    }
  }
  ctx.putImageData(frame, 0, 0)
  return plane
}

function loadStrikeTextures(imageFor) {
  const textures = {}
  for (const name of ['rock', 'mace', 'blast', 'embers', ...forged]) {
    const image = new Image()
    image.onload = () => {
      textures[name] = ['embers', 'blast'].includes(name) ? emissionMap(image) : image
    }
    image.src = imageFor('fx/' + name)
  }
  return textures
}

function createStrikes(ctx, imageFor) {
  const textures = strikeTextures ||= loadStrikeTextures(imageFor)
  const clamp = v => Math.max(0, Math.min(1, v))
  const lerp = (a, b, t) => a + (b - a) * t
  const ease = v => { const t = clamp(v); return t * t * (3 - 2 * t) }
  const random = idx => { const v = Math.sin(idx * 31.218 + 4.273) * 43758.5453; return v - Math.floor(v) }

  function layer(key, frame, x, y, size, angle = 0, alpha = 1, stretch = 1) {
    const texture = textures[key]
    if (!texture?.width || alpha <= 0 || size < 1) return
    const vfx = key === 'blast' || key === 'embers'
    const columns = vfx ? 2 : forged.includes(key) ? 4 : 6
    const tile = texture.width / columns
    const index = Math.round(frame)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.globalAlpha = clamp(alpha)
    if (vfx) ctx.globalCompositeOperation = 'screen'
    ctx.drawImage(texture, (index % columns) * tile + 1, Math.floor(index / columns) * tile + 1, tile - 2, tile - 2,
      -size / 2, -size * stretch / 2, size, size * stretch)
    ctx.restore()
  }

  function glow(x, y, r, color, amount) {
    if (r < 1 || amount <= 0) return
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color); g.addColorStop(1, 'transparent')
    ctx.save(); ctx.globalAlpha = clamp(amount); ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore()
  }

  function stroke(points, color, thickness, opacity) {
    ctx.save(); ctx.lineWidth = thickness; ctx.globalAlpha = clamp(opacity); ctx.strokeStyle = color
    ctx.beginPath(); for (const [x, y] of points) ctx.lineTo(x, y); ctx.stroke(); ctx.restore()
  }

  function debris(x, y, radius, age, count, hue, force) {
    for (let i = 1; i <= count; i++) {
      const a = random(i) * 2 * Math.PI
      const life = age * (1.05 + random(i + 170) * .9) - random(i + 430) * .09
      if (life <= 0 || life >= 1) continue
      const speed = radius * (.38 + random(i + 120)) * force
      const vx = speed * Math.cos(a), vy = speed * Math.sin(a) * .83 - speed * .39
      const sx = x + vx * life, sy = y + vy * life + radius * life * life * 1.35
      const size = radius * (.003 + .024 * random(i + 91) ** 3)
      const opacity = 1 - ease((life - .52) * 2.1)
      if (i % 3) {
        const len = .023 + random(i + 37) * .064
        stroke([[sx, sy], [sx - vx * len, sy - (vy + radius * life * 2.7) * len]], hue, Math.max(.7, size * .4), opacity * .92)
      } else {
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(i + life * (i % 7 + 2)); ctx.globalAlpha = opacity
        ctx.fillStyle = i % 2 ? '#37251b' : '#674333'
        ctx.beginPath(); ctx.moveTo(-1.4 * size, -.2 * size); ctx.lineTo(-.2 * size, -.75 * size); ctx.lineTo(1.3 * size, .3 * size); ctx.lineTo(.22 * size, .95 * size); ctx.closePath(); ctx.fill()
        ctx.fillStyle = hue; ctx.fillRect(-size, -.42 * size, size * 1.6, size * .29); ctx.restore()
      }
    }
  }

  function barrier(x, y, radius, age, water) {
    const fade = 1 - ease(age)
    const light = water ? '#79eeff' : '#ffdb98'
    glow(x, y, radius * .75, water ? '#3096df' : '#e59e3c', fade * .88)
    ctx.save()
    for (let i = 0; i < 3; i++) {
      const t = clamp(age * 1.75 - i * .115)
      if (t === 0) continue
      ctx.strokeStyle = light; ctx.shadowColor = light; ctx.shadowBlur = 9; ctx.globalAlpha = (1 - t) * .94; ctx.lineWidth = 1 + 3 * (1 - t)
      ctx.beginPath(); ctx.ellipse(x, y, radius * (.12 + .27 * t), radius * (.18 + .48 * t), -.29, 0, 2 * Math.PI); ctx.stroke()
    }
    ctx.restore()
    debris(x, y, radius, age, 56, light, 1.24)
  }

  function macePose(t, target, h, size) {
    const load = ease(t / .36), strike = clamp((t - .32) / .68), sweep = strike ** 2.66, after = clamp((t - 1) / .56)
    const rebound = Math.sin(after * Math.PI) * Math.exp(-after * 1.1)
    const angle = -1.05 - load * 1.07 + sweep * 2.55 - rebound * .86
    const length = size * (.76 + load * .14 + .10 * strike + .09 * Math.sin(Math.PI * strike) - after * .26)
    const pivotX = lerp(target - size * 1.42, target - size * .62, .24 * load + .76 * strike ** 1.6) - size * after * .38
    const pivotY = h * .425 + size * (.36 - .14 * load - .17 * sweep + .24 * after + .19 * Math.sin(Math.PI * strike))
    return { x: pivotX + length * .398 * Math.cos(angle - .45), y: pivotY + length * .398 * Math.sin(angle - .45), angle, length, index: clamp(t * .74 + .14 * after) * 23 }
  }

  function mace(t, age, x, y, h, size) {
    const vis = ease(t / .2) * (1 - ease((age - .49) / .51)), pos = macePose(t, x, y / .425, size)
    if (age > 0) { glow(x, y, size * .52, '#200e07', .83 * (1 - age)); layer('embers', 0, x, y, size * (.6 + age * 1.32), .06 * age, (1 - age) * .86) }
    layer('mace', pos.index, pos.x, pos.y, pos.length, pos.angle, vis)
    if (age <= 0) return
    layer('embers', 2, x, y - size * .23, size * (.69 + age), -.18, 1 - ease(age * 1.7))
    layer('blast', 0, x, y, size * (.38 + age * 1.21), .36, 1 - ease(age * 3.4))
    debris(x, y, size, age, 90, '#ffca68', 1.18)
  }

  function meteor(t, age, x, y, h, size) {
    if (t < 1.06) {
      const fall = t ** 2.66, radius = size * (.105 + .288 * t), dx = size * 1.45, dy = y + size * .06, angle = Math.atan2(dy, dx)
      const xx = x - dx * (1 - fall), yy = y - dy * (1 - fall), alpha = ease(t * 6) * (1 - ease(age * 9)), length = radius * (3.25 + t * 1.4)
      glow(xx, yy, radius * 2.7, '#fa7620', alpha * .87)
      for (let i = 0; i < 3; i++) {
        const a = angle + Math.sin(t * 13 + i * 4.2) * .063
        layer('embers', 1, xx - Math.cos(a) * length * .4, yy - Math.sin(a) * length * .4, length, a, alpha * .96, .64 + i * .13)
      }
      layer('rock', 23 * clamp(t), xx, yy, radius * 2.15, angle + t * 1.13, alpha)
      layer('blast', 0, xx + radius * .62, yy + radius * .44, radius * 1.8, angle, alpha * .68)
    }
    if (age <= 0) return
    const a = age, expand = 1 - (1 - a) ** 4
    glow(x, y, size * 1.64, '#ff8030', 1.1 * (1 - expand))
    layer('embers', 3, x, y + size * .11, size * (.48 + expand * 2.58), -.08, 1 - ease(a * 1.44), .68)
    layer('blast', 3, x, y - size * .24 * a, size * (.97 + a * 1.21), .12 * a, Math.sin(a * Math.PI))
    layer('blast', 1, x, y, size * (.43 + 1.42 * expand), .1 * a, 1 - ease((a - .18) * 2.1))
    debris(x, y, size, a, 140, '#ffb53b', 1.65)
  }

  function bolt(t, age, x, y, h, size) {
    glow(x, 0, size * .94, '#756dce', ease(t * 2) * (1 - age) * .56)
    if (t < .79 || age > .78) return
    const pulse = (1 - ease(age * 1.25)) * (.72 + .28 * Math.sin(60 * age)), variant = Math.floor(age * 6) * 13, path = []
    for (let i = 0; i <= 24; i++) {
      const u = i / 24
      const px = x + (random(i + variant) - .5) * size * .21 * Math.sin(u * Math.PI) - size * (1 - u) * .18
      path.push([px, y * u])
    }
    ctx.save(); ctx.shadowBlur = 22; ctx.shadowColor = '#9687ff'
    stroke(path, '#878cff', size * .042, pulse * .56); stroke(path, '#fafaff', size * .013, pulse); ctx.restore()
    if (age > 0) { glow(x, y, size * .58, '#bdcdff', pulse); layer('embers', 2, x, y - size * .24, size, .1, pulse); debris(x, y, size, age, 70, '#ecedff', 1.04) }
  }

  function weapon(name, t, age, x, y, size) {
    const stab = name === 'spear', heavy = name === 'hammer', cut = name === 'cleaver'
    const rise = ease(t / .38), drive = clamp((t - .29) / .71), power = drive ** (heavy ? 3.6 : 2.6)
    const bounce = Math.sin(age * (heavy ? 7 : 4.5)) * Math.exp(-age * (heavy ? 3 : 4)), scale = size * (cut ? .78 : stab ? 1.07 : .91)
    const fade = ease(t * 7) * (1 - ease((age - .38) * 1.61)), angle = stab ? -.14 : -(heavy ? 1.66 : cut ? 1.17 : 1.94)
    const grip = stab ? .41 : .22, drop = stab ? -.053 : heavy ? .225 : cut ? .17 : .25
    const a = stab ? angle + (1 - power) * .22 : angle * (.74 + .26 * rise) * (1 - power) - bounce * .75
    const xx = x - scale * grip * (stab ? 1 : Math.cos(a)) - (1 - power) * size * (.59 + .17 * rise) - size * (stab ? .85 * ease(age) : age * .16)
    const yy = y - scale * drop + (1 - power) * size * (stab ? .18 : .16 * rise) - size * .16 * bounce + age * age * size * .29
    const edge = heavy ? '#ffac4d' : cut ? '#b8ffff' : '#ffde87'
    if (drive > .23 && age < .48) {
      // A narrow, tapered crescent follows the blade from its apex.
      const reach = ease((drive-.23)/.77)
      ctx.save()
      ctx.translate(x-size*.51, y+size*.09)
      ctx.rotate(-1.61 + reach*1.49)
      ctx.scale(size,size)
      ctx.globalAlpha = reach*(1-ease(age*2.1))
      ctx.globalCompositeOperation = 'lighter'
      const gradient=ctx.createLinearGradient(-.36,-.57,.59,0)
      gradient.addColorStop(0,edge+'00'); gradient.addColorStop(.83,edge+'93'); gradient.addColorStop(1,'#ffffed')
      ctx.fillStyle=gradient
      ctx.fill(new Path2D('M-.56 -.43 C.05 -.75 .5 -.6 .59 -.02 Q.26 -.58 -.56 -.43'))
      ctx.lineWidth=.006; ctx.strokeStyle='#fff9dd'
      ctx.stroke(new Path2D('M-.26 -.561 Q.44 -.77 .6 -.059 M.31 -.493 Q.56 -.315 .625 -.09'))
      ctx.restore()
    }
    layer(name, 11 * clamp(clamp(t) * .8 + age * .2), xx, yy, scale * (1 + .14 * Math.sin(Math.PI * drive)), a, fade)
    if (!age) return
    if (heavy) {
      const radius=size*(.06+.65*(1-(1-age)**4))
      ctx.save()
      ctx.globalAlpha=1-ease(age*1.55)
      ctx.shadowBlur=12; ctx.shadowColor='#ff9336';ctx.strokeStyle='#ffdb8e'
      ctx.lineWidth=size*.012*(1-age)
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*.3,0,0,2*Math.PI);ctx.stroke()
      ctx.restore()
      layer('embers',3,x,y+size*.05,size*(.78+age*1.52),0,1-ease(age*1.6),.42)
    } else {
      const d=size*(.35+.25*age)
      ctx.save()
      ctx.shadowColor=edge;ctx.shadowBlur=11
      stroke([[x-d,y-d*.52],[x+d*.63,y+d*.33]],'#fff',size*.011,1-ease(age*3))
      ctx.restore()
    }
    const color = stab ? '#acdeff' : cut ? '#fff1b5' : '#ffbc65'
    glow(x, y, size * .35, color, 1 - ease(age * 3.5))
    layer('embers', 2, x, y - size * .12, size * (.38 + age * .67), stab ? 1.27 : cut ? .26 : -.21, 1 - ease(age * 1.8))
    debris(x, y, size, age, heavy ? 72 : 40, color, heavy ? 1.33 : .91)
  }

  function vortex(u, age, x, y, w, h, size) {
    const gain = ease(u * 2.55) * (1 - ease(age)), center = lerp(w * .24, x, ease(u ** 2)) + size * (.1 * age)
    const swirl = 12 * (u + age), base = y + size * .35
    glow(center, y, size * .66, '#203142', gain * .6)
    for (let i = 0; i < 90; i++) {
      const v = (random(i) + swirl * .047) % 1, radius = size * (.052 + .38 * v * v) * gain
      const cx = center + size * (.035 * Math.sin(v * 7 + u * 6) - .11 * v), cy = base - size * v
      const a = swirl * (1.3 - v * .46) + i * 1.65
      glow(cx + radius * Math.cos(a), cy + radius * .16 * Math.sin(a), size * (.105 + .086 * v), Math.sin(a) > 0 ? '#d1d4dc' : '#112035', gain * .4)
    }
    if (age > 0) debris(x, y, size, age, 58, '#eee0bf', 1.3)
  }



  // Perspective ground impact. Chips lift under the transferred impulse,
  // spin on two axes, strike the ground, then lose their vertical velocity.
  function fracture(x,y,size,age,direction,color) {
    const expansion=1-(1-age)**4
    for(let i=0;i<23;i++){
      const theta=i*2.399963
      const depth=Math.sin(theta), power=random(i+48)
      const radius=size*(.13+power*.57)*expansion
      const dx=radius*(Math.cos(theta)+.16*direction)
      const dy=radius*depth*.22
      const life=age*(1.43+random(i+3)*.67)
      const vertical=life<1 ? life*(1-life) : Math.max(0,(life-1)*(1.37-life))
      const height=size*vertical*(.6+power*.98)
      const r=(.006+.016*power)*size*(1+depth*.41)
      ctx.save()
      ctx.translate(x+dx,y+dy)
      ctx.globalAlpha=1-ease((age-.56)/.44)
      ctx.fillStyle='#1e121092'
      ctx.beginPath();ctx.ellipse(0,0,r*1.54,r*.36,0,0,2*Math.PI);ctx.fill()
      ctx.translate(0,-height)
      ctx.rotate(theta+life*6.8);ctx.scale(r,r*(.64+.36*Math.cos(life*8)))
      ctx.fillStyle='#261f20'
      ctx.beginPath();ctx.moveTo(-1,-.7);ctx.lineTo(.38,-1.11);ctx.lineTo(1,.12);ctx.lineTo(.22,.9);ctx.lineTo(-.85,.21);ctx.fill()
      ctx.fillStyle='#71605a'
      ctx.beginPath();ctx.moveTo(-1,-.7);ctx.lineTo(.38,-1.11);ctx.lineTo(.22,.9);ctx.fill()
      ctx.fillStyle=color
      ctx.beginPath();ctx.moveTo(-1,-.7);ctx.lineTo(.38,-1.11);ctx.lineTo(.13,-.55);ctx.fill()
      ctx.restore()
    }
    ctx.save()
    ctx.translate(x,y);ctx.scale(1,.19)
    ctx.strokeStyle=color;ctx.shadowBlur=7;ctx.shadowColor=color
    for(let i=0;i<11;i++){
      const r=size*expansion*(.32+.34*random(i))
      const start=i*.62+.14*age
      ctx.globalAlpha=(1-age)**2
      ctx.lineWidth=1+size*.011*(1-age)
      ctx.beginPath();ctx.arc(0,0,r,start,start+.5*random(i+28));ctx.stroke()
    }
    ctx.restore()
  }

  function render(name, result, progress, contact, width, height) {
    const left = result.point ? result.point.x < .5 : result.target === 0
    const h = height * (width < height * 1.32 ? .98 : 1.04)
    const size = Math.min(h * .77, width * .47) * (result.point?.scale || 1)
    const x = width * (result.point ? (left ? 1 - result.point.x : result.point.x) : .756)
    const y = result.point ? height * result.point.y : h * .425
    const age = clamp((progress - contact) / (1 - contact)), time = progress / contact
    ctx.save()
    if (left) { ctx.translate(width, 0); ctx.scale(-1, 1) }
    if (forged.includes(name)) weapon(name, time, age, x, y, size)
    if (name === 'tornado') vortex(time, age, x, y, width, h, size)
    if (name === 'club') mace(time, age, x, y, h, size)
    if (name === 'meteor') meteor(time, age, x, y, h, size)
    if (name === 'bolt') bolt(time, age, x, y, h, size)
    if (result.blocked && age > 0) barrier(x, y, size, age, result.barrier === '水屏障')
    ctx.restore()
  }
  function explosion(x, y, size, age) {
    layer('blast', 3, x, y - size * .12 * age, size * (.8 + age * 1.35), .1 * age, Math.sin(age * Math.PI))
    layer('blast', 1, x, y, size * (.2 + 1.35 * ease(age * 2)), .1 * age, 1 - ease(age))
  }
  return { render, explosion, glow, stroke, layer, debris, barrier, fracture }
}

const spriteCache = new Map()

// Split the equipped token at its old screen position, before the other
// slots close up. The strike itself continues on the same impact clock.
const chips = [
  [[0,0],[.61,0],[.43,.45],[0,.66]],
  [[.61,0],[1,0],[1,.43],[.43,.45]],
  [[1,.43],[1,1],[.59,1],[.43,.45]],
  [[.59,1],[0,1],[0,.66],[.43,.45]]
]
function breakToken(ctx, token, x, y, elapsed) {
  if (!token || elapsed < 0 || elapsed >= 630) return
  const { image, size } = token
  const t = elapsed / 630
  chips.forEach((chip,i) => {
    const dx = i===0 || i===3 ? -1 : 1
    const dy = i<2 ? -1.75 : -.32
    ctx.save()
    ctx.translate(x + dx*size*t*(i%2 ? 1.3 : .88), y + size*t*(dy+3.1*t))
    ctx.rotate(dx*t*(i<2 ? 1.6 : -2.1))
    ctx.globalAlpha = Math.min(1,(1-t)*1.9)
    ctx.translate(-size/2,-size/2)
    ctx.beginPath()
    for (const [u,v] of chip) ctx.lineTo(u*size,v*size)
    ctx.closePath()
    ctx.clip()
    ctx.fillStyle = '#ffedc4'
    ctx.fillRect(0,0,size,size)
    if (image?.naturalWidth) {
      ctx.globalCompositeOperation = 'multiply'
      ctx.drawImage(image,size*.06,size*.06,size*.88,size*.88)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.strokeStyle = t < .24 ? '#fff9ca' : '#926836'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.restore()
  })
}

export function createBattleEffects(canvas, imageFor) {
  const ctx = canvas.getContext('2d')
  const strikes = createStrikes(ctx, imageFor)

  function stop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    canvas.removeAttribute('data-effect')
  }

  function sprite(art) {
    if (spriteCache.has(art)) return spriteCache.get(art)
    const source = new Image(), layer = document.createElement('canvas'), ink = layer.getContext('2d')
    source.onload = () => {
      layer.width = source.naturalWidth; layer.height = source.naturalHeight
      ink.drawImage(source, 0, 0)
      const pixels = ink.getImageData(0, 0, layer.width, layer.height), colors = pixels.data
      for (let i = 0; i < colors.length; i += 4) {
        const white = Math.min(colors[i], colors[i + 1], colors[i + 2])
        // Key out the paper, preserving transparent art and metallic highlights.
        const alpha = Math.min(255, Math.max(0, (248 - white) * 3.6))
        colors[i + 3] *= alpha / 255
        if (alpha < 1) continue
        for (let c = 0; c < 3; c++) colors[i + c] = 255 + (colors[i + c] - 255) * 255 / alpha
      }
      ink.putImageData(pixels, 0, 0)
    }
    source.src = imageFor('art' + art)
    spriteCache.set(art, layer)
    return layer
  }

  function prop(layer, x, y, size, angle, opacity = 1, mirror = 1) {
    if (!layer.width || !layer.height || !Number.isFinite(opacity)) return
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(mirror, 1)
    ctx.globalAlpha = Math.max(0, Math.min(1, opacity))
    ctx.drawImage(layer, -size / 2, -size / 2, size, size); ctx.restore()
  }

  const cast = choreography(ctx, strikes, imageFor)
  function play(result, card, cue) {
    stop()
    const { name, impact } = cue
    const icon = card ? sprite(card.art) : null
    const area = canvas.getBoundingClientRect()
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(area.width * ratio); canvas.height = Math.round(area.height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const w = area.width, h = area.height
    const x = w * result.point.x, y = h * result.point.y
    const ox = w * result.origin.x, oy = h * result.origin.y
    const s = Math.min(w * .54, h * .84, 500) * result.point.scale
    canvas.dataset.effect = name || result.skill || 'tick'
    let ended = false
    return time => {
      if (ended) return
      if (time >= 1) { ended = true; stop(); return }
      ctx.clearRect(0, 0, w, h)
      const u = Math.min(1, time / impact)
      const a = Math.max(0, (time-impact) / (1-impact))
      const pose = { x,y,ox,oy,w,h,s,u,a,time,card,result,icon,prop }
      ctx.save()
      const heavy=card?.family==='冷兵器' || name==='meteor' || card?.name==='野猪'
      if (heavy && result.number<0 && a>0 && result.point.feet && !result.slot) {
        strikes.fracture(x,h*result.point.feet,s*.78,a,Math.sign(x-ox),'#ffe192')
      }
      if (!result.charging && !result.negated && specialMoves.includes(name) && name !== 'spear') {
        strikes.render(name, result, time, impact, w, h)
        if (result.combos?.some(c => c.key === 'blast') && a > 0) strikes.explosion(x,y,s,a)
      } else {
        if (result.targets) {
          for (const target of result.targets) cast({ ...pose, x: w*target.x, y: h*target.y })
        } else cast(pose)
        if (result.blocked && a > 0) strikes.barrier(x,y,s,a,result.barrier === '水屏障')
      }
      ctx.restore()
      breakToken(ctx,result.point.broken,x,y,(time-impact)*cue.duration)
    }
  }
  return { play, stop }
}
