import { flame } from './fire.js'
import { createTalisman } from './talisman.js'
import { actionEffects } from './actions.js'

// Coordinates are in CSS pixels. u runs 0..1 up to contact, a runs 0..1 after it.
// Animation is sampled by time, with stable pseudo-random seeds even on replay.
const { sin, cos, PI, sqrt } = Math
const tau = PI*2
const clamp = t => Math.max(0, Math.min(1,t))
const ease = t => clamp(t)**2*(3-2*clamp(t))
const out = t => 1-(1-clamp(t))**3
const rand = i => Math.abs(sin(i*78.23+4.21)*4732)%1
const mix = (x,y,t) => x+(y-x)*t
const thrown = { 炸弹:'orb', 手榴弹:'pine', 水雷:'tide', 燃烧弹:'flask' }
const rigs = { 鲨鱼:'shark', 野猪:'boar', 毛毛虫:'grub' }

export function choreography(ctx, fx, imageFor) {
  const { glow, layer, stroke, debris } = fx
  const burn = createTalisman(ctx, fx)
  const atlases = {}
  for (const key of Object.values({...rigs,...thrown})) {
    const img = atlases[key] = new Image()
    img.src = imageFor('fx/'+key)
  }
  const path = (d,color) => { ctx.fillStyle=color; ctx.fill(new Path2D(d)) }
  function ellipse(x,y,rx,ry,color,angle=0) {
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,angle,0,tau)
    ctx.fillStyle=color; ctx.fill()
  }
  function ring(x,y,r,tilt,color,width,alpha,offset=0,sweep=tau) {
    if (r <= 0 || alpha <= 0) return
    ctx.save()
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.globalAlpha*=clamp(alpha)
    ctx.beginPath(); ctx.ellipse(x,y,r,r*tilt,0,offset,offset+sweep); ctx.stroke()
    ctx.restore()
  }
  function shockwave(x,y,r,a,color) {
    if (!a || a>.72) return
    const t=out(a*1.39)
    ring(x,y,r*.81*t,.54,color,Math.max(1,r*.045*(1-t)),1-t)
    ring(x,y,r*.72*t,.54,'#fffddc',1.6,1-t)
    glow(x,y,r*.8,color,(1-t)**4)
  }
  function cut(x,y,s,angle,alpha,color) {
    ctx.save()
    ctx.translate(x,y); ctx.rotate(angle); ctx.scale(s,s)
    ctx.globalAlpha*=alpha
    ctx.shadowColor=color; ctx.shadowBlur=16
    path('M-.58 .11 Q-.15 -.106 .65 -.017 Q-.06 -.025 -.58 .11',color)
    path('M-.5 .084 Q-.15 -.078 .6 -.018 Q-.11 -.044 -.5 .084','#fffef4')
    ctx.restore()
  }

  // Droplets leave the crest at different angles and fall under gravity.
  function spray(x,y,s,t,d) {
    if (t<=0 || t>=1) return
    ctx.save()
    ctx.translate(x,y); ctx.scale(d,1)
    for (let i=0;i<58;i++) {
      const p=clamp((t-rand(i)*.18)*1.22)
      const vx=(rand(i+7)-.54)*1.25, vy=-.32-.94*rand(i+17)
      const dx=vx*p, dy=p*(vy+1.3*p)
      if (dy>=0) continue
      ctx.globalAlpha=(1-p**2)*.9
      const angle=Math.atan2(vy+2.6*p,vx)
      ellipse(dx*s,dy*s,s*(.004+.026*rand(i+90)),s*.004,i%3?'#ebfeff':'#5ccced',angle)
    }
    ctx.restore()
  }
  // A travelling crest sampled from two advected turbulence fields. The foam
  // and the body of the water move at different speeds as the shark emerges.
  let surf
  function wakeTexture() {
    const field=new Float32Array(256*256)
    for(let stride=32;stride>=1;stride/=2) {
      const width=256/stride
      const sample=(x,y)=>rand((x%width)+(y%width)*width+stride*27)-.5
      for(let y=0;y<256;y++) {
        const j=Math.floor(y/stride), b=ease(y/stride-j)
        for(let x=0;x<256;x++) {
          const i=Math.floor(x/stride), a=ease(x/stride-i)
          const lo=mix(sample(i,j),sample(i+1,j),a)
          const hi=mix(sample(i,j+1),sample(i+1,j+1),a)
          field[y*256+x]+=mix(lo,hi,b)*(stride/32)**.52
        }
      }
    }
    const canvas=document.createElement('canvas')
    canvas.width=432;canvas.height=138
    const ink=canvas.getContext('2d')
    return {field,canvas,ink,pixels:ink.createImageData(432,138)}
  }
  function wave(x,y,s,time,opacity,d) {
    const {field,canvas,ink,pixels}=surf??=wakeTexture()
    const data=pixels.data
    const flow=Math.floor(time*234), lift=Math.floor(time*153)
    for(let i=0;i<432;i++) {
      const u=i/432
      const peak=sin(u*PI)**1.5
      const height=.22+.33*sin(7*u+time*4)**2+.14*cos(14*u-time*8)
      for(let j=0;j<138;j++) {
        const index=4*(i+432*j), v=j/138
        const n=field[((j+lift)&255)*256+((i+flow+Math.floor(v*v*66))&255)]
        const detail=field[((j*2+flow)&255)*256+((i*2+lift+Math.floor(n*7))&255)]
        const surface=(v-.78)+peak*(height+.45*n+.243*detail)
        const foam=clamp(1.26-3.84*surface+n*.9+detail*1.3)
        const light=clamp(.7-v+n*.55+detail*.23)
        data[index]=9+light*63+foam*209
        data[index+1]=54+light*155+foam*171
        data[index+2]=87+light*156+foam*133
        data[index+3]=240*clamp(surface*12)*peak**.64*clamp((1-v)*4)
      }
    }
    ink.putImageData(pixels,0,0)
    ctx.save()
    ctx.translate(x,y);ctx.scale(d,1)
    ctx.globalAlpha=opacity
    ctx.drawImage(canvas,-s*.96,-s*.36,s*1.46,s*.49)
    for(let i=0;i<123;i++) {
      const p=(time*1.65+rand(i))%1
      const dx=(.28-p*.98)*s,dy=s*(.063-.31*p*p+rand(i+90)*.084)
      ctx.globalAlpha=opacity*sin(PI*p)*.85
      ellipse(dx,dy,s*.074*rand(i+21),s*.0025,i%3?'#f2feff':'#5ecada',p*.61)
    }
    ctx.restore()
  }
  function animal({x,y,ox,oy,s,u,a,time,card}, key) {
    const img=atlases[key], shark=key==='shark', boar=key==='boar'
    const d=Math.sign(x-ox)||1, t=ease(u), flight=sin(PI*u)
    const size=s*(shark?.99:boar?.89:.73)*(.34+.66*out(u)+.3*flight-.25*a)
    const px=mix(ox,x,t)-size*d*(.33*t-.16*a)
    const ground=mix(oy,y,t)+s*.28
    const py=ground-s*(shark?.29*t+.24*flight+ .04-.39*a*a:boar?.216+.045*cos(time*tau*4)+.06*sin(a*PI):.25+.33*flight+.15*sin(a*tau))
    const alpha=ease(u*6)*(1-ease((a-.25)*1.6))
    const color=shark?'#8af5ff':boar?'#ffbd68':'#d8ff67'
    glow(px,py,size*.6,shark?'#024374':boar?'#532317':'#538027',alpha*.85)
    ctx.save()
    ctx.globalAlpha=alpha
    ctx.save()
    ctx.translate(px,ground);ctx.scale(1,.15)
    glow(0,0,size*.52,'#0a0810',alpha*(boar?.96:.57))
    ctx.restore()
    if (shark) {
      wave(px,ground-.05*s,size,time,alpha,d)
      spray(px-.29*d*size,ground-.1*s,s,u,d)
    } else {
      for (let i=0;i<33;i++) {
        const p=(rand(i)+time*2.7)%1
        const rx=px-d*size*(p*.67+.24)
        const ry=ground-p*size*(rand(i+45)*.31+.03)
        if (boar) glow(rx,ry,size*(p*.12+.06),i%3?'#f6d6a3':'#543423',alpha*(1-p)*.82)
        else ellipse(rx,ry-s*.2*flight,s*.025*(1-p),s*.008*(1-p),i%2?'#c3fa59':'#91b934',i+time*9)
      }
    }
    ctx.save()
    ctx.translate(px,py); ctx.scale(d,1)
    ctx.rotate(shark?-.49*cos(PI*u)+.58*a:boar?-.13*sin(a*tau):-.42*cos(PI*u)-a*.7)
    const frame=Math.min(23, Math.floor((boar?time**.9:u*.6+.4*a)*24))
    if (img.naturalWidth) ctx.drawImage(img,(frame%6)*384,Math.floor(frame/6)*288,384,288,-size*.5,-size*.375,size,size*.75)
    ctx.restore()
    if (shark) {
      spray(px-.12*d*size,ground-.04*s,s*.81,time,d)
      spray(px-.49*d*size,ground-.08*s,s*1.3,time*.89,d)
      spray(x,y+s*.13,s*1.24,a,d)
    }
    ctx.restore()
    if (a>0) {
      if (boar) cut(x,y,s,-.72*d,1-ease(a*1.6),'#ff9c3c')
      if (!shark) debris(x,y,s,a,boar?64:24,color,.85)
      shockwave(x,y,s,a,color)
    }
  }

  function ignition(x,y,s,time,a,d,big) {
    // Each jet starts where a burning droplet lands. It rises and goes out
    // independently instead of stretching a single flash across the arena.
    const t=out(a*1.3)
    const envelope=ease(a*14)*ease((1-a)*2)
    glow(x,y,s*.44,'#ff7226',.64*(1-ease(a*2.8)))
    glow(x,y+s*.18,s*.4,'#ad3913',.44*envelope)
    const count=big?5:4
    for(let i=0;i<count;i++) {
      const dx=(i/(count-1)-.5)
      const px=x+d*dx*s*.44*t
      const py=y+s*(.23+.06*sin(9*i))*t
      const life=ease((a-rand(i)*.10)*9)*ease((.78-a+.22*rand(i)) * 2.8)
      const height=s*(.32+rand(i+64)*.38)*(1-.65*Math.abs(dx))*life
      glow(px,py-height*.1,s*.15,'#ff760d',life*.67)
      flame(ctx,px,py,s*(.33+rand(i+4)*.16),height,1.62*time+rand(i)*2,life*.86,d*(dx*.25+.07))
    }
    // Ballistic shards drop while tiny embers are carried in the opposite direction.
    for(let i=0;i<30;i++) {
      const p=a*(1+rand(i+8))
      if(p>=1) continue
      const drift=(rand(i+2)-.5)*s*.98
      const dx=p*drift
      const dy=s*(p*p*(i%3?-.15:.67)-p*(.26+.32*rand(i+4)))
      stroke([[x+dx,y+dy],[x+dx-drift*.02,y+dy+s*.015]],i%2?'#ffb341':'#fef1bd',i%3?1:2,1-p)
    }
  }

  function fireAttack({x,y,ox,oy,s,u,a,time,card},big) {
    const d=x>ox?1:-1
    if(card.name==='喷火枪') {
      const angle=Math.atan2(y-oy,x-ox)+Math.PI/2
      const size=Math.hypot(x-ox,y-oy)
      for(let i=0;i<3;i++){
        const spread=(i-1)*.055
        const life=ease(4*u)*(1-ease(a*1.83))
        const len=size*(.18+.98*u)*(1-ease(a*1.85))
        flame(ctx,ox+size*d*u*.025,oy,s*(.25+i*.06),len,time*1.62+i*.4,life,angle+spread)
      }
    } else if (!a) {
      const px=mix(ox,x,u*u), py=mix(oy,y,u)-sin(u*PI)*s*.28
      ctx.save()
      ctx.translate(px,py);ctx.rotate(d*(u*5.2-1.05))
      const r=s*(.22+.15*sin(u*PI))
      ctx.fillStyle='#44241c';ctx.fillRect(-.045*r,-.52*r,.09*r,r)
      ctx.fillStyle='#c39358';ctx.fillRect(-.028*r,-.52*r,.024*r,r)
      for(let i=0;i<5;i++){
        ctx.fillStyle=i%2?'#662611':'#e2802c'
        ctx.fillRect(-.074*r,r*(-.57+i*.044),r*.148,.041*r)
      }
      ctx.restore()
      const fx=px+sin(d*(u*5.2-1.05))*.49*r, fy=py-cos(u*5.2-1.05)*.49*r
      glow(fx,fy,r*.63,'#ff6d1c',.64)
      flame(ctx,fx,fy,r*.65,r*1.24,time*1.45,1,-d*u)
    }
    if(a>0) ignition(x,y,s*(big?1:.82),time,a,d,big)
  }

  // The bomber crosses overhead before the first shell lands. The other
  // impacts are staggered around that target, with no extra damage events.
  function airstrike({x,y,ox,s,u,a,card}) {
    const d=x>ox?1:-1, plane=card.name!=='排炮'
    const count=card.name==='地毯式轰炸'?5:3
    const altitude=Math.max(s*.105,y-s*.48)
    if(plane && a<.2) {
      const px=mix(ox,x,(u+a)*1.4)
      const py=altitude-s*.06*sin(u*PI)
      const fade=ease(u*4)*(1-ease(a*5))
      ctx.save();ctx.translate(px,py);ctx.scale(d*s*.36,s*.36);ctx.rotate(-.09)
      for(const side of [-1,1]) {
        const trail=ctx.createLinearGradient(-1.7,0,-.1,0)
        trail.addColorStop(0,'#9cccd000');trail.addColorStop(1,'#d7faff')
        ctx.globalAlpha=fade*.68;ctx.fillStyle=trail
        ctx.fillRect(-1.7,side*.24,1.45,.021)
      }
      ctx.globalAlpha=fade
      const surface=ctx.createLinearGradient(0,-.48,0,.5)
      ;['#252c38','#788997','#e8f7f9','#52637b','#151723'].forEach((c,i)=>surface.addColorStop(i/4,c))
      path('M.49 0 Q.46 -.068 .22 -.077 L-.34 -.48 L-.46 -.48 L-.21 -.07 L-.41 -.048 L-.56 -.2 L-.63 -.18 L-.55 0 L-.63 .18 L-.56 .2 L-.41 .048 L-.21 .07 L-.46 .48 L-.34 .48 L.22 .077 Q.46 .068 .49 0',surface)
      path('M.38 0 Q.25 -.09 .13 0 Q.25 .09 .38 0','#233648')
      for(const side of [-1,1]) {
        ellipse(-.09,side*.24,.13,.037,'#293949')
        ellipse(-.19,side*.24,.036,.029,'#ffcf72')
      }
      ctx.restore()
    }
    for (let i=0;i<count;i++) {
      const p=i/(count-1), delay=p*.32
      const end=x+d*s*(p-.42)*.55, ground=y+s*(.08+.056*sin(i*5))
      const start=plane?x-d*s*.49:ox
      const t=clamp((u-.34+a-delay)/.66)
      const px=mix(start,end,t),py=mix(altitude,ground,t*t)
      if (!t) continue
      if(t<1) {
        const angle=Math.atan2(2*t*(ground-altitude),end-start)
        ctx.save();ctx.translate(px,py);ctx.rotate(angle);ctx.scale(s*.097,s*.097)
        path('M-.5 -.18 L-2.8 0 L-.5 .18','#ffce6870')
        path('M-.47 -.08 L-1.97 0 L-.47 .08','#ffe99e')
        const metal=ctx.createLinearGradient(0,-.22,0,.22)
        ;['#0e1422','#cbd2cf','#596460','#141b20'].forEach((c,i)=>metal.addColorStop(i/3,c))
        path('M-.53 -.3 L-.25 -.17 H.18 Q.92 0 .18 .17 H-.25 L-.53 .3 Z',metal)
        ctx.fillStyle='#ffb138';ctx.fillRect(.1,-.16,.078,.32)
        ctx.restore()
      } else {
        const age=clamp((a-delay)/.61)
        layer('blast',i%4,end,ground-s*age*.18,s*(.18+out(age)*.72),i*.68,1-ease(age))
        layer('embers',2,end,ground,s*(.41+age*.79),.24,1-ease(age))
        debris(end,ground,s*.48,age,17,'#ffbd56',.86)
      }
    }
  }

  function projectile(pose) {
    const {x,y,ox,oy,s,u,a,time,card,result}=pose
    const bottle=card.name==='燃烧弹'
    const big=result.combos?.some(c => c.key==='blast') || card.value>=50
    const d=x>ox?1:-1
    if (card.name==='喷火枪' || card.name==='火棒') return fireAttack(pose,big)
    if (['地毯式轰炸','轰炸机','排炮'].includes(card.name)) {
      airstrike(pose)
      if (a && big) ignition(x,y,s,time,a,d,true)
      return
    }
    const type=thrown[card.name]
    if (!a) {
      if (!type) {
        const px=mix(ox,x,u**1.42),py=mix(oy,y,u)-sin(u*PI)*s*.1
        flame(ctx,px,py,s*.32,s*.45,time*2,.93,-d*PI*.46)
        glow(px,py,s*.13,'#ffb556',.8)
        layer('blast',0,px,py,s*.33,u*tau,.85)
        return
      }
      // Give the throw a release point in front of the actor's hand.
      // Gravity bends the arc while the spinning prop crosses the table.
      const travel=clamp((u-.14)/.86)
      const reach=Math.min(Math.abs(x-ox)*.29,s*.28)
      const releaseX=ox+d*reach, releaseY=oy+s*.07
      const height=Math.min((releaseY+y)*.5-pose.h*.145,s*.63)
      const mine=type==='tide'
      const px=mix(releaseX,x,travel)
      const py=mix(releaseY,y,travel)-4*travel*(1-travel)*(mine?-s*.19:height)
      const z=sin(travel*PI)
      const r=s*(.048+.048*z+.033*travel)*out(u*7)
      const roll=d*(mine?travel*1.5-.4:travel*(type==='pine'?4.74:3.44)-.9)
      if (mine) {
        spray(px,py+s*.02,s*.38,travel,d)
        ring(px,py+r*.85,r*2,.18,'#9beeff',1.7,.65)
      }
      if (r<.1) return
      const texture=atlases[type], frame=Math.round(23*travel)
      ctx.save()
      ctx.translate(px,py)
      ctx.rotate(roll)
      ctx.scale(r,r)
      if(texture.naturalWidth) {
        const size=texture.naturalWidth/6
        ctx.shadowColor='#0b1225a8'
        ctx.shadowBlur=5
        ctx.drawImage(texture,frame%6*size,Math.floor(frame/6)*size,size,size,-1.8,-1.8,3.6,3.6)
        ctx.shadowBlur=0
      } else pose.prop(pose.icon,0,0,2.35)
      const top=cos(.35*cos(frame/23*tau+.2))
      if (bottle) {
        flame(ctx,.02,-1.24*top,1.36,2.52,time*1.84,1,-roll-d*(.32+.95*u))
        glow(.02,-1.31*top,1.4,'#ff651c',.55)
      } else if(type==='orb') {
        const wick=1-travel, neck=-1.19*top
        const end=[.93*wick,neck-1.42*wick+.9*wick*wick]
        stroke([[0,neck],[.46*wick,neck-.71*wick],end],'#eeae66',.09,1)
        layer('blast',0,...end,1.7,u,1)
        for(let i=1;i<12;i++){
          const p=(u*8+rand(i))%1
          stroke([end,[end[0]+cos(i*2)*p,end[1]+sin(i*2)*p]],'#ffe784',.026,1-p)
        }
      }
      ctx.restore()
      return
    }
    if (type==='tide') {
      spray(x,y+s*.14,s*1.37,a,d)
      shockwave(x,y+s*.18,s*1.35,a,'#6bcfff')
    }
    if(bottle || big || card.tags.includes('火')) ignition(x,y,s,time,a,d,big)
    if(bottle && !big) return
    const r=s*(big?.88:.68)
    shockwave(x,y,r,a,'#ffd969')
    glow(x,y,r*.66,'#ff7a26',.74*(1-ease(a*3)))
    for(let i=0;i<4;i++) {
      const p=clamp((a-rand(i)*.14)*1.17)
      if (!p) continue
      const dx=cos(i*2.4)*r*out(p)*.48, dy=sin(i*2.4)*r*out(p)*.34-r*.32*p*p
      glow(x+dx,y+dy,r*.44,'#2b1917',sin(p*PI))
      layer('blast',i%2?3:1,x+dx,y+dy,r*(.26+out(p)*.55),i+p*.45,sin(PI*sqrt(p))*.68)
    }
    layer('embers',3,x,y+r*.093,r*(.52+out(a)*1.7),0,1-ease(a*1.47),.62)
    layer('blast',0,x,y,r*(.39+out(a)*.7),0,1-ease(a*3.5))
    debris(x,y,r,a,big?50:31,'#ffcb64',1.16)
  }

  function shot({x,y,ox,oy,u,a,s,card}) {
    const electric=card.tags.includes('电'), multi=card.name.includes('机枪')
    const color=electric?'#45ceff':'#ffb951'
    const phase=clamp((u-.49)*1.96), dx=x-ox, dy=y-oy
    const angle=Math.atan2(dy,dx)
    const count=multi?5:1
    glow(ox,oy,s*(.16+u*.24),color,u*(1-a)*.8)
    for(let i=0;i<count;i++) {
      const t=clamp(phase+a*2-i*.16)
      if (t===0 || a>.6) continue
      const jitter=sin(i*7.45)*s*.112
      const start=electric?0:clamp((t-.35)+a*1.8-i*.09)
      const line=[[ox+dx*start,oy+(dy+jitter)*start],[ox+dx*t,oy+(dy+jitter)*t]]
      const alpha=1-ease(a*1.68)
      stroke(line,color,s*(electric?.082:.023),alpha*.36)
      stroke(line,color,s*(electric?.032:.009),alpha)
      stroke(line,'#ffffdf',s*.006,alpha)
      layer('blast',0,...line[1],s*.41,angle,alpha)
    }
    layer('embers',2,ox,oy,s*.62,angle+PI/2,ease(u*2)*(1-ease(a*3)))
    if (!a) return
    cut(x,y,s*.69,angle+.93,1-ease(a*2),color)
    shockwave(x,y,s*.83,a,color)
    debris(x,y,s,a,61,color,1.14)
  }

  function gear(x,y,r,angle,teeth,light) {
    ctx.save()
    ctx.translate(x,y); ctx.rotate(angle)
    const metal=ctx.createLinearGradient(-r,-r,r,r)
    ;['#87501b','#fff5b1','#b4712b','#fff2ad','#764020'].forEach((c,i)=>metal.addColorStop(i/4,c))
    ctx.beginPath()
    for(let i=0;i<teeth;i++) {
      for(const [f,k] of [[0,.86],[.12,1],[.49,1],[.58,.86]]) {
        const theta=(i+f)*tau/teeth
        ctx.lineTo(r*k*cos(theta),r*k*sin(theta))
      }
    }
    ctx.closePath()
    ctx.moveTo(r*.69,0);ctx.arc(0,0,r*.69,0,tau)
    ctx.fillStyle=metal;ctx.fill('evenodd')
    ctx.strokeStyle='#411e14';ctx.lineWidth=1;ctx.stroke()
    ring(0,0,r*.79,1,'#643915',r*.027,1)
    ring(0,0,r*.62,1,light,1.6,.91)
    for(let i=0;i<6;i++) {
      ctx.rotate(PI/3)
      ctx.fillStyle=light;ctx.fillRect(r*.52,-r*.025,r*.16,r*.05)
      ellipse(r*.79,0,r*.035,r*.035,'#281714')
    }
    ctx.restore()
  }

  function mandala(x,y,r,t,tilt,light) {
    ctx.save()
    ctx.translate(x,y); ctx.scale(1,tilt); ctx.rotate(t)
    for(const scale of [1,.965,.82,.65]) ring(0,0,r*scale,1,light,scale===1?2:1,.92)
    for(let i=0;i<64;i++) {
      ctx.rotate(tau/64)
      ctx.fillStyle=light
      ctx.fillRect(.85*r,-1,r*(i%4?.04:.085),1.6)
      if (i%8===0) {
        ctx.beginPath();ctx.moveTo(.64*r,0);ctx.lineTo(.73*r,-r*.07)
        ctx.lineTo(.82*r,0);ctx.lineTo(.73*r,r*.07);ctx.closePath()
        ctx.strokeStyle=light; ctx.stroke()
        ellipse(.73*r,0,.024*r,.024*r,light)
      }
    }
    ctx.rotate(-2.3*t)
    for(let i=0;i<3;i++) {
      ctx.rotate(tau/3)
      ring(0,0,r*1.066,1,light,3,.78,0,1.54)
      ring(0,0,r*1.1,1,'#fff9ca',1,.8,.08,1.94)
    }
    ctx.restore()
  }

  function portal({w,h,s,u,a,time,result}) {
    const x=w*.5,y=h*.43, size=Math.min(w*.42,h*.45)
    const r=size*(.12+.72*out(u)+a*a*4)
    const tint=result.realm==='abyss'?'#ffab50':'#8cf8ff'
    ctx.save()
    ctx.globalAlpha=ease(u*4)*(1-ease(a*1.45))
    glow(x,y,r*1.32,'#072449',1-ease(a*2))
    ctx.shadowColor=tint;ctx.shadowBlur=8
    mandala(x,y,r,time*3.5,1,tint)
    ctx.shadowBlur=0
    ctx.translate(x,y)
    for(let i=0;i<52;i++) {
      ctx.rotate(2.4)
      const p=(rand(i)+time*1.76)%1
      const d=r*(1.65-p)
      ctx.fillStyle=i%2?'#ffe49b':tint
      ctx.fillRect(d,0,r*rand(i+32)*.12,1.8)
    }
    ctx.restore()
    glow(x,y,s*1.14,tint,ease(u**6)*(1-ease(a*3)))
  }

  function dome({x,y,s,u,a,time,card}) {
    const water=card.name.includes('水')
    const light=water?'#99faff':card.tags.includes('电')?'#bbacff':'#ffdc81'
    const r=s*(.13+.33*out(u)+.019*sin(8*a))
    const alpha=ease(u*4)*(1-ease((a-.4)*1.68))
    ctx.save()
    ctx.translate(x,y);ctx.scale(.87,1)
    ctx.globalAlpha=alpha
    const glass=ctx.createRadialGradient(0,0,0,0,0,r)
    glass.addColorStop(0,'#12294b0f');glass.addColorStop(.8,light+'47')
    glass.addColorStop(.97,light+'be');glass.addColorStop(1,'#eaffff')
    ellipse(0,0,r,r,glass)
    ctx.save()
    ctx.clip()
    const edge=r*.179
    ctx.lineWidth=1.3;ctx.strokeStyle=light
    if (water) {
      // Water sheets curl around the volume instead of sharing the armour grid.
      for (let j=0;j<9;j++) {
        ctx.save()
        ctx.rotate(-.47+sin(time*4+j)*.11)
        const t=(time*.95+j/9)%1, yy=r*(1-2*t)
        const width=sqrt(Math.max(0,r*r-yy*yy))
        ctx.globalAlpha=alpha*sin(t*PI)*.88
        ctx.translate(0,yy)
        ring(0,0,width,.2,'#31b2ed',r*.063,.32,time*6+j,3.4)
        ring(0,0,width,.2,'#c7ffff',r*.012,.86,time*6+j,2.45)
        ctx.restore()
      }
      for(let i=0;i<37;i++) {
        const p=(time+rand(i))%1
        ctx.globalAlpha=alpha*sin(PI*p)
        const dx=(rand(i+24)-.5)*1.86*r+r*.025*sin(time*14+i)
        const dy=(1-2*p)*r, bubble=r*(.007+rand(i+4)**3*.034)
        ellipse(dx,dy,bubble,bubble,'#76e6ff99')
        ellipse(dx-bubble*.4,dy-bubble*.4,bubble*.4,bubble*.3,'#e6ffff')
      }
    } else for(let i=-5;i<=5;i++) for(let j=-4;j<=4;j++) {
      const dx=(i*1.5+time*1.4)*edge
      const dy=(j+(i%2)*.5)*sqrt(3)*edge
      ctx.globalAlpha=alpha*(.23+.64*clamp(1-Math.abs(dy/r+u*2.4-1.17-a*1.8)))
      ctx.beginPath()
      for(let k=0;k<6;k++) ctx.lineTo(dx+cos(k*PI/3)*edge,dy+sin(k*PI/3)*edge)
      ctx.closePath(); ctx.stroke()
    }
    ctx.restore()
    ctx.shadowColor=light;ctx.shadowBlur=12
    if (card.tags.includes('电')) {
      for(let i=0;i<3;i++) {
        ctx.beginPath()
        for(let j=0;j<=24;j++) {
          const theta=time*5+i*tau/3+j*.067
          const radius=r*(.94+.13*rand(j+i*24+Math.floor(time*27)))
          ctx.lineTo(cos(theta)*radius,sin(theta)*radius)
        }
        ctx.strokeStyle='#eeeaff';ctx.lineWidth=2;ctx.stroke()
      }
    }
    for(let i=0;i<4;i++) ring(0,0,r*1.045,1,light,2,.98,i*PI/2+time*2.6,1.3)
    ring(0,0,r*.93,1,'#fff',3,.91,3.76+time*.59,.55)
    ring(0,0,r*.93,1,light,1.8,.96,3.76+time*.59,.96)
    ctx.shadowBlur=0
    mandala(0,r*.72,r,time*2,.22,light)
    ctx.restore()
    if(water) for(const d of [-1,1]) spray(x+r*.58*d,y+r*.59,s*.69,time,d)
    shockwave(x,y,s,a,light)
  }
  function prison({x,y,s,u,a,time}) {
    const r=s*.33
    ctx.save();ctx.translate(x,y)
    ctx.globalAlpha=ease(u*6)*(1-ease((a-.44)*1.8))
    for(let i=-4;i<=4;i++) {
      const d=i/4, z=sqrt(1-d*d)
      const top=r*(1.14+.3*z)-s*1.43*out(clamp((u-.075*Math.abs(i))/.7))
      if(top>r*1.14) continue
      const left=r*d-r*.033, width=r*.066
      const metal=ctx.createLinearGradient(left,0,left+width,0)
      ;['#1d1012','#ffe4a6','#815340','#1e1720'].forEach((c,j)=>metal.addColorStop(j/3,c))
      ctx.fillStyle=metal
      ctx.fillRect(left,Math.max(-r*1.11,top),width,r*(1.12+.28*z)-Math.max(-r*1.11,top))
    }
    for(const k of [-1,1]) {
      ring(0,k*r*1.09,r*1.04,.29,'#130e12',r*.1,ease(u*2))
      ring(0,k*r*1.09,r*1.04,.29,'#e6a250',r*.036,ease(u*2))
    }
    ctx.restore()
    if (a) {
      debris(x,y+r,s,a,44,'#ffb550',.83)
      const size=.22*s*(1+.8*(1-out(a*6)))
      ctx.save();ctx.translate(x,y);ctx.scale(size,size)
      ctx.globalAlpha=(1-ease((a-.44)*1.8))
      ctx.lineWidth=.095;ctx.strokeStyle='#fff5c9'
      ctx.beginPath();ctx.arc(0,-.17,.24,PI,tau);ctx.stroke()
      path('M-.39 -.2 H.39 V.4 H-.39Z','#d79539')
      path('M-.34 -.15 H.34 V.34 H-.34Z','#542323')
      ellipse(0,0,.093,.093,'#ffcb6b')
      path('M0 0 L.07 .22 H-.07Z','#ffcb6b')
      ctx.restore()
    }
  }

  // Each insect has a hinged hind leg, two beating wings and a segmented abdomen.
  // Cache the paths because four dozen of them share the same anatomy.
  const thorax = new Path2D('M-17 -1 Q-7 -6 3 -4 Q11 -8 14 -3 L13 2 Q8 4 2 2 Q-8 5 -17 -1Z')
  const hindLeg = new Path2D('M1 0 L-6 -9 L-15 6 L-20 8 M5 1 L1 7 L6 9 M10 1 L13 7 L17 6')
  const feelers = new Path2D('M12 -4 Q16 -10 24 -11 M12 -3 Q20 -6 23 -4')
  const wing = new Path2D('M5 -3 Q-3 -16 -23 -14 Q-15 -3 5 -3Z')
  function locust(px,py,size,d,tilt,phase,alpha) {
    ctx.save()
    ctx.translate(px,py);ctx.scale(size*d,size);ctx.rotate(tilt)
    ctx.globalAlpha=alpha
    ctx.lineCap='round';ctx.lineJoin='round'
    ctx.lineWidth=1.7;ctx.strokeStyle='#211006'
    ctx.stroke(hindLeg);ctx.lineWidth=1.1;ctx.stroke(feelers)
    ctx.lineWidth=2;ctx.fillStyle='#8b5512';ctx.fill(thorax);ctx.stroke(thorax)
    ctx.fillStyle='#ffd570'
    for (let j=0;j<4;j++) ctx.fillRect(-11+j*3,-1,1.25,2.6)
    ctx.save()
    ctx.translate(4,-3);ctx.rotate(.43+.73*sin(phase));ctx.translate(-4,3)
    ctx.fillStyle='#ffc863bd';ctx.lineWidth=1.2;ctx.fill(wing);ctx.stroke(wing)
    ctx.beginPath();ctx.moveTo(4,-3);ctx.lineTo(-20,-13);ctx.stroke()
    ctx.restore()
    ctx.beginPath();ctx.moveTo(1,0);ctx.lineTo(-6,-9);ctx.lineTo(-15,6)
    ctx.strokeStyle='#291508';ctx.lineWidth=2.4;ctx.stroke()
    ctx.strokeStyle='#dea13c';ctx.lineWidth=1;ctx.stroke()
    ellipse(11,-3,4,4,'#271405')
    ellipse(12,-4,2.2,2.1,'#ffc830')
    ellipse(13,-4,1.3,1.6,'#3d0c02')
    ctx.restore()
  }

  function swarm({ox,oy,x,y,s,u,a,time,result}) {
    const tick=!!result.tick, side=x>=ox?1:-1
    const close=ease((u-.56)*2.3)
    const life=1-ease((a-.74)*3.85)
    const spread=s*(.26+.08*(1-close))
    glow(x,y,spread*1.85,'#321804',close*life*.47)
    // Three separate flights spiral into the victim, then break away.
    for (let i=0;i<(tick?21:46);i++) {
      const seed=rand(i+7), bank=i%3
      const t=tick?1:clamp((u-.34*seed)/.66)
      if (t<=0) continue
      const sweep=t*t*(2.6-1.6*t)
      const theta=rand(i+115)*tau+(a*1.24+time*.33)*tau+bank*1.4
      const depth=(sin(theta)+1)/2
      const orbit=spread*(.74+.5*rand(i+31)+.66*ease((a-.77)*4))
      const flight=sin(t*PI)
      const px=mix(ox,x,sweep)+side*(cos(theta)*orbit*(.32+.68*t)+s*.024*cos(i+time*45))
      const py=mix(oy,y,sweep)+s*((bank-1)*.21+sin(theta)*.144-.23*flight+.045*sin(time*37+i)+.072*(seed-.5))
      const d=t<.94 ? side : -side*Math.sign(sin(theta)||1)
      const size=(s/345)*(.38+.64*depth)*(.8+rand(i+37)*.68)*(i%11===0?1.35:1)
      locust(px,py,size,d,-.27*cos(t*PI)+.19*sin(theta*3)+.08*sin(i+time*51),time*147+i*13,life*ease(t*5)*(.64+.36*depth)*(tick?ease(u*4):1))
    }
  }

  // Infection splashes violet, followed by dividing colonies. Healing stays jade.
  function infection({ox,oy,x,y,s,u,a,time,result}) {
    const t=ease(u), opacity=ease(4*u)*(1-ease((a-.62)*2.65))
    const cx=mix(ox,x,t),cy=mix(oy,y,t)-s*.27*sin(PI*t)
    glow(cx,cy,s*(.2+.28*t),'#5d0c6c',opacity*.9)
    for(let i=0;i<19;i++) {
      const angle=i*2.4+time*1.3
      const r=s*(.035+.08*rand(i)+(.13+.06*sin(3*i))*out(a*2))
      const l=(.4+rand(i+14))*s*.004
      ctx.save()
      ctx.globalAlpha=opacity
      ctx.translate(cx+r*cos(angle),cy+r*1.2*sin(angle))
      ctx.rotate(angle+.9*sin(time*10+i));ctx.scale(l,l)
      ctx.strokeStyle='#32103d';ctx.lineWidth=2.8
      for(let j=-1;j<=1;j+=2) {
        for(let k=-8;k<10;k+=4) {
          ctx.beginPath();ctx.moveTo(k,3*j);ctx.lineTo(k+sin(k+time*19)*2,j*9);ctx.stroke()
        }
      }
      ctx.beginPath();ctx.roundRect(-13,-6,26,12,6)
      ctx.fillStyle='#ad3adc';ctx.fill();ctx.stroke()
      ctx.fillStyle='#f9c4ff';ctx.fillRect(-9,-4,13,1.4)
      ellipse(-4,1,3,2,'#4d075b');ellipse(5,0,2,2,'#ff88d4')
      ctx.restore()
    }
    if (!result.tick) shockwave(x,y,s*.84,a,'#d43fff')
  }

  function thunderstorm({x,y,s,u,a,time}) {
    const life=ease(u*2.7)*(1-ease((a-.48)*2))
    const top=y-s*.31, bottom=y+s*.3, strike=Math.max(0,1-a*5)
    for (let i=0;i<15;i++) {
      const px=x+s*(rand(i+2)-.5)*.66+s*.054*cos(i+time*8), py=top+s*(rand(i+7)-.5)*.115
      const r=s*(.08+rand(i+25)*.08)
      const shade=ctx.createRadialGradient(px,py-r*.28,0,px,py,r)
      shade.addColorStop(0,'#788ba3');shade.addColorStop(.83,'#182339');shade.addColorStop(1,'#13162800')
      ctx.save();ctx.globalAlpha=life;ellipse(px,py,r,r*.8,shade);ctx.restore()
    }
    for(let i=0;i<86;i++) {
      const t=(time*(3.7+rand(i)*1.2)+rand(i+10))%1
      const px=x+s*(rand(i)-.5)*.66+s*(.5-t)*.18, py=mix(top,bottom,t)
      if (t<.87) stroke([[px,py],[px-s*.022,py+s*.086]],i%3?'#8ad7ff':'#ffffff',1+i%2,life*.82)
      else ring(px,bottom+(rand(i)-.5)*s*.13,s*(t-.87)*.5,.26,'#cdf5ff',1.6,life*(1-t)*7)
    }
    if(u===1 && strike>0) {
      const pts=[[x+s*.12,top],[x-s*.05,y-s*.11],[x+s*.06,y-s*.145],[x-s*.07,y+s*.12]]
      stroke(pts,'#568cff',s*.04,strike*.62)
      stroke(pts,'#efffff',s*.012,strike)
    }
    shockwave(x,y+s*.09,s,a,'#aeebff')
  }

  function restore({x,y,s,time,u,a}) {
    const life=ease(u*3.5)*(1-ease((a-.5)*2))
    glow(x,y,s*.36,'#76efac',life*.12)
    for(let i=0;i<8;i++) {
      const t=clamp((time-.036*i)/.72)
      if (!t || t>=1) continue
      const dx=(i%2?-1:1)*(.135+.11*rand(i+3))+.02*sin(t*4+i)
      const dy=.29-t*.57-.12*rand(i+11)
      const r=(.015+.017*rand(i+1))*s
      ctx.save()
      ctx.translate(x+dx*s,y+dy*s)
      ctx.globalAlpha=life*sin(PI*t)*.92
      ctx.shadowColor='#186347';ctx.shadowBlur=3
      ctx.lineWidth=Math.max(2,r*.46)
      ctx.lineCap='round';ctx.strokeStyle='#b8ffda'
      ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(r,0);ctx.moveTo(0,-r);ctx.lineTo(0,r)
      ctx.stroke()
      ctx.restore()
    }
  }

  function paper({x,y,s,u,a,time,w,h,result}) {
    const trap=result.skill==='trap'
    for(let i=0;i<(trap?1:2);i++) {
      const p=ease((time-.12*i)*1.47)
      const size=s*(.15+.19*sin(PI*p))
      ctx.save()
      ctx.globalAlpha=ease(u*5)*(1-ease(p**5))
      ctx.translate(mix(trap?x:w*.1,x,p)+i*s*.13,mix(h*.98,y,p)-s*.29*sin(p*PI))
      ctx.rotate((p-.6)*(i?-1:.68))
      ctx.scale(size*(.16+.84*Math.abs(cos(p*PI))),size)
      ctx.shadowColor='#ffd482'; ctx.shadowBlur=13
      ctx.fillStyle='#19192b';ctx.fillRect(-.5,-.74,1,1.48)
      ctx.shadowBlur=0
      ctx.strokeStyle='#f6cf82'
      for(const pad of [.01,.055]) {
        ctx.lineWidth=pad*.26+.005
        ctx.strokeRect(-.5+pad,-.74+pad,1-2*pad,1.48-2*pad)
      }
      ctx.scale(.0025,.0025)
      mandala(0,0,132,time*1.1,1,'#ffcc77')
      ctx.font='72px Ma,serif';ctx.textAlign='center';ctx.fillStyle='#fff5dc';ctx.fillText(trap?'伏':'墨',0,25)
      ctx.restore()
    }
    shockwave(x,y,s,a,'#ffe79d')
  }

  function equip({x,y,w,h,s,u,a,time,card,result,icon,prop}) {
    const mech=card?.tags.includes('械') || result.overclock
    const light=mech?'#74eafa':'#ffdc8b'
    const dock=result.dock
    const alpha=ease(u*5)*(1-(dock?ease(a*5):ease((a-.34)*1.54)))
    const travel=dock?ease((u-.49)/.51):0
    let r=s*(.18+.146*out(u)-a*a*.12)
    if(dock) {
      const dx=x<w/2?1:-1
      const rise=clamp((y-s*.26)/s)
      const startX=x+s*dx*.42, startY=Math.min(h-s*.27,y+s*(.29-.55*ease(u*2.4)))
      const path=t=>[mix(startX,dock.x,t),mix(startY,dock.y,t)-s*rise*.54*sin(PI*t)]
      const end=path(travel)
      x=end[0];y=end[1]
      r=mix(s*(.13+.082*out(u*2)),dock.size*.52,travel)
      if(travel>0) {
        const trail=Array.from({length:20},(_,i)=>path(Math.max(0,travel-(19-i)*.026)))
        stroke(trail,light,6,alpha*.28)
        stroke(trail,'#fff8db',1.7,alpha*.96)
      }
    }
    glow(x,y,r*1.62,light,alpha*.75)
    ctx.save()
    ctx.globalAlpha=alpha
    ellipse(x,y,r*.82,r*.82,'#0a102dcc')
    if (mech) {
      gear(x,y,r,time*3.7,24,light)
      if (result.overclock) {
        gear(x+r*1.24,y-r*.62,r*.51,-time*7.4,12,light)
        gear(x-r*1.24,y+r*.62,r*.51,-time*7.4,12,light)
      }
    } else mandala(x,y,r,time*2.5,1,light)
    ctx.restore()
    if(icon) prop(icon,x,y,r*1.22,0,alpha)
    if(a) shockwave(x,y,dock?s*.45:s,a,light)
  }

  // Smoke cells share the wave's turbulence texture; only their projected
  // positions change. A second pass separates backlit vapour from dark dust.
  const clouds = new Map()
  function vapour(tint) {
    if (clouds.has(tint)) return clouds.get(tint)
    const { field } = surf ??= wakeTexture()
    const tile = document.createElement('canvas')
    tile.width = tile.height = 160
    const brush = tile.getContext('2d')
    const img = brush.createImageData(160,160)
    const [r,g,b] = tint === 'acid' ? [80,116,42] : tint === 'dream' ? [112,64,130] : [116,129,151]
    for (let i=0;i<160*160;i++) {
      const col=i%160, row=Math.floor(i/160), f=row*256+col
      const n=field[f], rim=field[f+515]-n
      const edge=1-Math.hypot(col-80,row-80)/80
      const c=65*n+rim*132+24-row*.4
      img.data[i*4]=r+c;img.data[i*4+1]=g+c;img.data[i*4+2]=b+c
      img.data[i*4+3]=Math.max(0,Math.min(1,edge*1.8+n*.73-.28))*edge*220
    }
    brush.putImageData(img,0,0)
    clouds.set(tint,tile)
    return tile
  }

  function mist({x,y,s,u,a,time},tint) {
    const smoke=vapour(tint)
    const acid=tint==='acid'
    const base=y+s*(acid?-.31:.29)
    ctx.save()
    for(let i=0;i<20;i++) {
      const phase=clamp(time*1.35-rand(i)*.35)
      const spread=out(phase*1.4)
      const px=x+s*(rand(i+18)-.5)*spread
      const py=base-s*(acid?.065*sin(i+time*6):phase*(.4+.49*rand(i+3)))
      const size=s*(.42+.59*rand(i+9))*spread
      ctx.save();ctx.translate(px,py);ctx.rotate(i+phase*((i%2)*2-1))
      ctx.globalAlpha=ease(u*3)*(1-ease(a*a))*(acid?.73:.84)
      ctx.drawImage(smoke,-size*.5,-size*.5,size,size)
      ctx.restore()
    }
    ctx.restore()
  }

  function rain(pose) {
    mist(pose,'acid')
    const {x,y,s,time,u,a}=pose
    const alpha=ease(u*1.6)*(1-ease(a*1.26))
    const floor=y+s*.34
    glow(x,floor,s*.38,'#99e928',alpha*.41)
    for(let i=0;i<83;i++) {
      const p=(time*(2.7+1.8*rand(i+5))+rand(i))%1
      const dx=x+s*(rand(i+4)-.5)*.79
      const dy=floor-(1-p)*s*.68
      const len=s*(.03+.11*rand(i+18))
      if(p<.85) stroke([[dx+s*(.85-p)*.15,dy],[dx+s*(.85-p)*.15-len*.17,dy+len]],i%3?'#d5ff8b':'#e3ffd9',i%5?1:2,alpha*.72)
      else ring(dx,floor+sin(i)*s*.073,s*(p-.85)*.35,.22,'#bbfb84',1.2,alpha*(1-p)*6)
    }
  }

  function dream(pose) {
    const {x,y,s,u,a,time}=pose
    const alpha=ease(u*2.1)*(1-ease((a-.41)*1.7))
    mist(pose,'dream')
    ctx.save()
    ctx.translate(x,y-s*(.03+out(u)*.17+.047*sin(a*tau)))
    const r=s*.175*(.3+out(u)*.7)
    ctx.globalAlpha=alpha
    ring(0,0,r*1.3,1,'#ffdeaa',1.3,.9,time*3,4.2)
    ring(0,0,r*1.4,1,'#ffdeaa',1,.8,-time*2,3.2)
    for(let i=0;i<19;i++) {
      const p=(time*.8+rand(i+91))%1
      const px=r*2.45*cos(i+time*.84),py=r*(3.7-p*5.05)
      ctx.save()
      ctx.translate(px,py)
      const size=r*(.02+.21*rand(i+3))*sin(p*PI)
      ctx.scale(size,size)
      path('M0 -1 Q0 -.1 .71 0 Q0 0 0 1 Q0 0 -.71 0 Q0 0 0 -1','#fff5cf')
      ctx.restore()
    }
    ctx.scale(r,r)
    ctx.rotate(-.4+time*.65)
    const grad=ctx.createLinearGradient(-.9,-.9,.8,1)
    grad.addColorStop(0,'#fdb074');grad.addColorStop(.46,'#ffffec');grad.addColorStop(1,'#f8b13e')
    ctx.shadowColor='#ffe090';ctx.shadowBlur=19
    const crescent = 'M.22 -.98 A1 1 0 1 0 .99 .15 A.82 .82 0 1 1 .22 -.98'
    path(crescent,grad)
    ctx.shadowBlur=0
    ctx.clip(new Path2D(crescent))
    for(let i=0;i<24;i++){
      ellipse(rand(i)*2-1,rand(i+7)*2-1,.13*rand(i+2),.1*rand(i+1),'#b7511722')
    }
    ctx.restore()
  }

  function seal({x,y,s,time,a,u}) {
    const r=s*(.44-.16*out(u))
    ctx.save()
    ctx.translate(x,y);ctx.rotate(-.16)
    ctx.globalAlpha=ease(u*3)*(1-ease((a-.33)*1.52))
    ctx.shadowColor='#fb271b';ctx.shadowBlur=12
    mandala(0,0,r*1.3,time*1.6,1,'#ff8855')
    ctx.fillStyle='#821409ef';ctx.fillRect(-r*.59,-r*.59,r*1.18,r*1.18)
    ctx.strokeStyle='#ffdb92';ctx.lineWidth=2
    ctx.strokeRect(-r*.53,-r*.53,r*1.06,r*1.06)
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=r+'px Ma,serif';ctx.fillStyle='#ffe3ad';ctx.fillText('封',0,0)
    ctx.restore()
    shockwave(x,y,s,a,'#ff643a')
  }

  const flourish=actionEffects(ctx,fx,wave,spray)
  return pose => {
    const {x,y,s,u,a,time,card,result,icon,prop,ox,oy}=pose
    const key=rigs[card?.name]
    const kind=card?.kind
    if (result.trap==='烟雾弹' || result.skill==='hide' || kind==='smoke') return mist(pose,'smoke')
    if (result.negated) return shockwave(x,y,s,a,'#f24283')
    if (result.skill==='burn') return burn(pose)
    if (result.skill==='seal') return seal(pose)
    if (kind==='sleep') return dream(pose)
    if (kind==='acid') return rain(pose)
    if (kind==='sacrifice') {
      glow(x,y,s*.51,'#cc1230',ease(u*2)*(1-a))
      if (a>0) {
        layer('embers',2,x,y,s*(.78+a),.1,1-ease(a*1.5))
        shockwave(x,y,s,a,'#ff703e')
      }
      return
    }
    if (result.charging) {
      const alpha=ease(u*4)*(1-ease(a*a))
      const r=s*(.59-.24*ease(u)+.018*sin(a*13))
      ctx.save()
      ctx.globalAlpha=alpha
      ctx.shadowColor='#ec5b31';ctx.shadowBlur=7
      mandala(x,y,r,2.65*time,.91,'#ffe693')
      ctx.translate(x,y)
      for(let i=0;i<4;i++){
        ctx.rotate(PI/2)
        const l=r*(.23+.42*(1-u))
        ctx.fillStyle='#ff6424'
        ctx.beginPath()
        ctx.moveTo(l,0);ctx.lineTo(l+s*.093,s*.024)
        ctx.lineTo(l+s*.064,0);ctx.lineTo(l+s*.093,-s*.024)
        ctx.closePath();ctx.fill()
      }
      ctx.restore()
      glow(x,y,s*.18,'#ff4515',alpha)
      shockwave(x,y,s,a,'#ffab57')
      return
    }
    if (flourish(pose)) return
    if (key && atlases[key].naturalWidth) return animal(pose,key)
    if (kind==='realm') return portal(pose)
    if (kind==='cage') return prison(pose)
    if (kind==='draw' || result.skill==='trap' || result.skill==='steal') return paper(pose)
    if (card?.slot==='shield' && !result.overclock) return dome(pose)
    if (card?.name==='蝗灾' || result.tickCards?.includes('蝗灾')) return swarm(pose)
    if (card?.name==='细菌' || result.tickCards?.includes('细菌')) return infection(pose)
    if (card?.name==='暴风雨') return thunderstorm(pose)
    if (['food','full','medics','regen'].includes(kind)) return restore(pose)
    if (card?.type==='攻击') {
      if (card.tags.includes('火') || card.tags.includes('爆') || card.name==='水雷') return projectile(pose)
      if (card.family==='远程') return shot(pose)
      const blade=card.family==='冷兵器'
      const t=u*u, d=x>ox?1:-1, dy=sin(u*PI)*s*.32
      const px=mix(ox,x,t),py=mix(oy,y,t)-dy
      glow(px,py,s*.34,blade?'#ffcd6f':'#37ba93',.64*(1-a))
      prop(icon,px,py,s*(.25+.32*u),-d*(1-u)*.85,ease(u*6)*(1-ease(a*2)),d)
      if (a>0) {
        cut(x,y,s,d*.6,1-ease(a*1.7),'#fff69c')
        debris(x,y,s,a,41,'#ffcc77',1.15)
      }
      return
    }
    if (result.tick) {
      if (result.after?.[result.target]>result.before?.[result.target]) return restore(pose)
      return shockwave(x,y,s,a,'#ff5745')
    }
    equip(pose)
  }
}
