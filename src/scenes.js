import { flame, brazier } from './fire.js'
import { scenery } from './atmosphere.js'
import { blastFront, discharge } from './resonance.js'
// 远景与招式独立绘制。远景限帧，出牌后只在演出期间绘制前景。
const sin = Math.sin, cos = Math.cos, tau = Math.PI * 2
const noise = i => Math.abs(sin(i * 128.23 + 34) * 3917.21) % 1
const clamp = n => Math.max(0, Math.min(1, n))

function fit(canvas, cap) {
  const ctx = canvas.getContext('2d')
  const w = canvas.clientWidth, h = canvas.clientHeight
  const scale = Math.min(cap, window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, w, h)
  return [ctx,w,h]
}

function glow(ctx,x,y,rx,ry,color) {
  ctx.save()
  ctx.translate(x,y); ctx.scale(rx,ry)
  const g = ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7) + '00')
  ctx.fillStyle = g; ctx.fillRect(-1,-1,2,2)
  ctx.restore()
}

// 多尺度噪声驱动海面的远近波峰。
let waveMap
function waveField() {
  const field = new Float32Array(512 * 512)
  for (let pitch = 64; pitch >= 2; pitch /= 2) {
    const n = 512 / pitch, amp = (pitch / 64) ** .58
    const lattice = Float32Array.from({ length: n * n }, (_, i) => (noise(i + pitch) - .5) * amp)
    for (let y = 0; y < 512; y++) {
      const row = Math.floor(y/pitch), a = row*n, b = ((row+1)%n)*n
      const v = y%pitch/pitch, f = v*v*(3-2*v)
      for (let x = 0; x < 512; x++) {
        const i = Math.floor(x/pitch), j = (i+1)%n
        const u = x%pitch/pitch, g = u*u*(3-2*u)
        field[512*y+x] += ((1-g)*lattice[a+i]+g*lattice[a+j])*(1-f)+((1-g)*lattice[b+i]+g*lattice[b+j])*f
      }
    }
  }
  const layer = document.createElement('canvas')
  layer.width = 440; layer.height = 118
  const ink = layer.getContext('2d')
  return { layer, field, ink, frame: ink.createImageData(layer.width, layer.height) }
}

// Flames emerge from small vents at the edges, leaving the fighters visible.
function vents(ctx,w,h,t,flare=0) {
  for(let i=0;i<8;i++) {
    const side=i%2, reach=[.012,.096,.19,.34][i>>1]
    const x=w*(side?1-reach:reach)
    const height=h*(.32-reach*.62)*(.7+.32*noise(i+79)+.56*flare)
    const r=height*(.95+.12*sin(t*3+i))
    glow(ctx,x,h,r*.75,r*.6,'#ff490751')
    flame(ctx,x,h+3,r,height,t*(.69+.22*noise(i+7))+i*.78,.75,side?-.15:.15)
  }
}

function sea(ctx,w,h,t) {
  const {layer,field,ink,frame}=waveMap??=waveField()
  const data=frame.data, drift=Math.floor(t*17), tide=Math.floor(t*29)
  let offset=0
  for(let row=0;row<layer.height;row++) {
    const depth=row/layer.height
    const z=Math.floor(224/(depth+.46))
    const k=(z+tide & 511)*512, l=(z*2+drift & 511)*512
    const shade=(.96-depth*.69)
    for(let i=0;i<layer.width;i++) {
      const x=Math.floor((i-220)/(depth+.54))
      const n=field[k+(x-drift & 511)]
      const ripples=field[l+(2*x+tide+Math.floor(n*31) & 511)]
      const height=n+clamp(ripples+.4)*.42
      const white=clamp((height-.48)*7)*clamp(.48+2*ripples)
      const light=clamp((height+.36)*shade)*.9
      data[offset++]=5+light*21+white*184
      data[offset++]=25+light*126+white*128
      data[offset++]=40+light*154+white*121
      data[offset++]=clamp(depth*3.6+n*.28)*clamp(1.6-depth)*192
    }
  }
  ink.putImageData(frame,0,0)
  ctx.drawImage(layer,0,h*.53,w,h*.47)
  for(let i=0;i<60;i++) {
    const p=(t*.85+noise(i))%1
    const dx=(i%2?1:-1)*(.42+noise(i+42)*.09-.05*p)
    const y=.73-p*(1-p)*noise(i+77)*.53
    ctx.fillStyle='#e8fcff'
    ctx.globalAlpha=.66*sin(p*Math.PI)
    ctx.beginPath();ctx.ellipse(w*(.5+dx),h*y,1.1,2.6,dx,0,tau);ctx.fill()
  }
  ctx.globalAlpha=1
}

const maple = new Path2D('M0 8 L-1 3 L-7 4 L-6 2 L-11 -2 L-6 -2 L-6 -6 L-2 -3 L0 -12 L3 -4 L7 -7 L6 -2 L11 -2 L5 2 L7 4 L1 3 Z')

function wind(ctx,w,h,t) {
  for (let i=0;i<17;i++) {
    const depth=noise(i+5), phase=i*7.3+t*(.7+depth*.74)
    const progress=(noise(i+3)+t*(.039+.054*depth))%1
    const x=(noise(i+4)+progress*.48+.066*sin(phase*.52))%1
    const size=(.16+.77*depth*depth)*Math.min(1.3,h/470)
    ctx.save()
    ctx.globalAlpha=clamp((1-progress)*5)
    ctx.translate(w*x,h*(progress*.93+.037*sin(phase)))
    ctx.rotate(phase*.93)
    ctx.scale(size,size*sin(phase*1.38))
    ctx.fillStyle=['#802521','#c65520','#b43a1b'][i%3]
    ctx.fill(maple)
    ctx.strokeStyle='#ffc66b99';ctx.lineWidth=.9
    ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(0,-9);ctx.stroke()
    ctx.restore()
  }
}

function landscape(ctx,w,h,t,key) {
  if (key === 'sea') sea(ctx,w,h,t)
  scenery(ctx,w,h,t,key)
  if (key === 'abyss') vents(ctx,w,h,t)
  if (key === 'peak') wind(ctx,w,h,t)
  if (key === 'orbit') {
    ctx.save()
    ctx.translate(w * .48,h * .4); ctx.rotate(-.27)
    for (let i = 1; i < 4; i++) {
      const a = t * .35 / i + 2 * i, r = w * (.13 + i * .09)
      ctx.beginPath(); ctx.ellipse(0,0,r,r * .22,0,0,tau)
      ctx.strokeStyle = '#e3c4ff44'; ctx.stroke()
      glow(ctx,r * cos(a),r * .22 * sin(a),12,12,'#faf5ff')
    }
    ctx.restore()
  }
  if (['peak','gate','ghost','snow'].includes(key)) {
    for (let i = 0; i < 15; i++) {
      const x = ((t * (.014 + .009 * (i % 2)) + noise(i)) % 1.7 - .35) * w
      glow(ctx,x,h * (.39 + .47 * noise(i * 3) + .04 * sin(t + i)),.26 * w,.09 * h,key === 'ghost' ? '#52ffe928' : '#fff4dd19')
    }
  }
  if (key === 'peak' || key === 'gate') {
    ctx.fillStyle = '#1a161acc'
    for (let i = 0; i < 8; i++) {
      const x = ((.1 + t * .048 + i * .036) % 1.36 - .18) * w
      const y = (.28 + .034 * Math.abs(4-i) + .03 * sin(t * .42 + i * .62)) * h
      const s = 6 + 7 * noise(i), wing = s * sin(t * 5 + i) * .64
      ctx.beginPath(); ctx.moveTo(x-s,y-wing)
      ctx.quadraticCurveTo(x-s*.5,y-4,x,y); ctx.quadraticCurveTo(x+s*.5,y-4,x+s,y-wing)
      ctx.quadraticCurveTo(x+s*.5,y-1,x,y+3); ctx.closePath(); ctx.fill()
    }
  }
  if (['night','stage','ghost'].includes(key)) {
    for (let i = 1; i <= 9; i++) {
      const x = (noise(i) + sin(t * .31 + i) * .04) * w
      const y = h * (1.1 - (t * .045 + i * .148) % 1.3)
      const s = 3 + 6 * noise(i)
      glow(ctx,x,y,s*3,s*4,key === 'ghost' ? '#2dffd677' : '#ff954388')
      ctx.fillStyle = key === 'ghost' ? '#91ffee' : '#ffc872'
      ctx.beginPath(); ctx.roundRect(x-s*.5,y-s,s,s*1.3,2); ctx.fill()
      ctx.fillStyle = '#6f261d'; ctx.fillRect(x-s*.4,y+s*.35,s*.8,2)
    }
  }
  if (['forest','snow','abyss'].includes(key)) {
    const leaf = key === 'forest', ember = key === 'abyss'
    ctx.fillStyle = leaf ? '#ebd358b0' : ember ? '#ffad43' : '#fffb'
    for (let i = 0; i < 54; i++) {
      const speed = .06 + noise(i) * .13
      const y = (t * speed + noise(i+1)) % 1
      const x = ((noise(i+40) + t * .032 + sin(t * speed * 9 + i) * .045) % 1) * w
      const r = (leaf ? 8 : 2) * speed * 6
      ctx.beginPath(); ctx.ellipse(x,(ember ? 1-y : y)*h,r,r*(leaf ? .12+.32*Math.abs(sin(i+t)) : .7),i+t,0,tau);ctx.fill()
    }
  }
}

export function startLandscape(canvas, enabled, hearth) {
  let key, last = 0, frame
  const draw = ms => {
    if (!enabled()) { fit(canvas,1); return }
    if (ms - last > 50) {
      last = ms
      landscape(...fit(canvas,1), ms / 1000, key)
      brazier(hearth,ms/1000)
    }
    frame = requestAnimationFrame(draw)
  }
  const set = scene => {
    key = scene
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(draw)
  }
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => set(key))
  return set
}

function lightning(ctx,w,h,t,point,impact,local) {
  const power = clamp((t-.06)*5) * (1-clamp((t-impact-.15)*2.5))
  if (!power) return
  const seed = Math.floor(t*22)
  const x = point.x*w, y=point.y*h
  ctx.save()
  ctx.globalAlpha *= power
  glow(ctx,x,y,h*.65,h*.65,'#2aa3ff99')
  function arc(x0,y0,x1,y1,n,j,b) {
    const line = new Path2D()
    line.moveTo(x0,y0)
    for (let i=1; i<=n; i++) {
      const f=i/n
      const nx=x0+(x1-x0)*f+(noise(seed*23+i+j)-.5)*h*.151*sin(f*Math.PI)
      const ny=y0+(y1-y0)*f+(noise(seed*18+i+j+45)-.5)*h*.13*sin(f*Math.PI)
      line.lineTo(nx,ny)
      if(!b && i%6===3) arc(nx,ny,nx+(noise(j+i)-.5)*h*(local ? .23 : .52),ny+h*(local ? .1 : .22),9,j+i,true)
    }
    ctx.shadowColor='#36bcff';ctx.shadowBlur=b?0:13
    ctx.lineWidth=b?1.3:6;ctx.strokeStyle=b?'#a2dfff':'#2295fc';ctx.stroke(line)
    if (!b) {
      ctx.lineWidth=1.8;ctx.strokeStyle='#f1feff';ctx.stroke(line)
    }
  }
  if (local) {
    const p=clamp((t-impact+.045)*9)
    const reach=Math.min(w*.115,h*.26)*point.scale
    for (const d of [-1,1]) if (p>0) arc(x,y,x+d*reach*p,y+(h*point.feet-y)*p,26,d*33,false)
  } else {
    const p=clamp((t-.1)*4)
    arc(x,y,x*(1-p),y+(h*.67-y)*p,42,21,false)
    arc(x,y,x+(w-x)*p,y+(h*.21-y)*p,42,71,false)
  }
  ctx.restore()
}

function eyes(ctx,w,h,t) {
  ctx.save()
  ctx.translate(w*.5,h*.28)
  const size=Math.min(w*.57,h*.97)/460
  const reveal=sin(Math.PI*clamp(t*1.4))**.48
  ctx.scale(size,size)
  for (let i=0;i<16;i++) {
    glow(ctx,cos(i*1.8+t)*177,sin(i+t*3)*36,181,56,'#110219ad')
  }
  ctx.scale(1,.01+reveal)
  for(const d of [-1,1]) {
    ctx.save(); ctx.scale(d,1)
    glow(ctx,126,0,146,82,'#ff163887')
    const eye = new Path2D('M28 17 Q130 10 235 -55 Q174 60 28 17')
    ctx.shadowColor='#ff1420';ctx.shadowBlur=24
    ctx.fillStyle='#fa4254';ctx.fill(eye);ctx.clip(eye)
    const x=127+d*19*sin(t*10)
    glow(ctx,x,0,84,48,'#fff49f')
    ctx.fillStyle='#180317'
    ctx.beginPath();ctx.ellipse(x,0,6+7*reveal,43,.05,0,tau);ctx.fill()
    ctx.fillStyle='#fff7bf'
    ctx.beginPath();ctx.arc(x-6,-5,4,0,tau);ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

let active
export function stopReaction() {
  if (!active) return
  active.getContext('2d').clearRect(0,0,active.width,active.height)
  active.closest('.arena').removeAttribute('data-cinema')
  active=null
}

export function playReaction(canvas,effect,ev,point,impact) {
  stopReaction()
  const feature=!['plain','tick','item'].includes(effect)
  const arena=canvas.closest('.arena')
  if (feature) arena.dataset.cinema=effect
  active=canvas
  return t => {
    if(t>=1) { stopReaction(); return }
    const [ctx,w,h]=fit(canvas,1.5)
    const x=w*point.x, y=h*point.y
    const a=clamp((t-impact)/(1-impact))
    const strength=Math.min(1,t*7,(1-t)*4)
    ctx.save()
    ctx.globalAlpha=strength
    const shade=ctx.createRadialGradient(x,y,h*.11,x,y,Math.max(w*.73,h*.77))
    shade.addColorStop(0,'#04071a00')
    shade.addColorStop(1,effect==='trap'?'#10031ce0':feature?'#030917b5':'#100d184c')
    ctx.fillStyle=shade
    ctx.fillRect(0,0,w,h)
    if(effect==='trap') eyes(ctx,w,h,t)
    if(effect==='mech'||effect==='shock') lightning(ctx,w,h,t,point,impact,effect==='shock')
    if(ev.realm==='abyss') vents(ctx,w,h,t*2.6,1.2*sin(t*Math.PI))
    const radius=Math.min(w*.36,h*.64)*point.scale
    if(effect==='blast' && a>0) {
      glow(ctx,x,y,h*.56,h*.49,'#ff521841')
      blastFront(ctx,x,y,radius,a)
    }
    if(effect==='shock') discharge(ctx,x,h*point.feet,radius,a)
    if(effect==='beast' && a>0) {
      const n=Math.min(4,ev.combos.find(c=>c.key==='beast').count)
      const size=Math.min(w*.32,h*.64)*point.scale
      ctx.translate(x,y);ctx.rotate(-.65)
      for(let i=0;i<n;i++) {
        const p=clamp((a-i*.058)*5)
        if (!p) continue
        ctx.save();ctx.translate((i-(n-1)*.5)*size*.14,-size*.54);ctx.scale(size/125,size*p/115)
        ctx.globalAlpha=strength*clamp(1.45-a*2)
        ctx.fillStyle='#fff1b1';ctx.shadowBlur=15;ctx.shadowColor='#e93c10'
        ctx.fill(new Path2D('M0 0 Q-27 50 4 124 Q-12 70 0 0'))
        ctx.restore()
      }
    }
    ctx.restore()
  }
}
