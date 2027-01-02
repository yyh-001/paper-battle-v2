// Continuous paths use the same clock as the damage calculation. u goes up to
// contact and a is the time since contact. All poses work in both directions.
const { sin, cos, PI, hypot, atan2 } = Math
const tau = PI*2
const sat = x => Math.min(1,Math.max(0,x))
const smooth = x => sat(x)**2 * (3-2*sat(x))
const noise = i => Math.abs(sin(i*34.282+1)*7219)%1
const lerp = (a,b,t) => a+(b-a)*t

export function actionEffects(ctx, { glow, stroke, debris, layer }, wave, spray) {
  function paint(path,color) { ctx.fillStyle=color;ctx.fill(new Path2D(path)) }
  function disc(x,y,r,color) {
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  }
  function shades(x1,y1,x2,y2,...colors) {
    const g=ctx.createLinearGradient(x1,y1,x2,y2)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    return g
  }
  function glint(x,y,s,rot,alpha,color) {
    glow(x,y,s*.86,color,.66*alpha)
    ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.scale(s,s*.6)
    ctx.globalAlpha=alpha
    paint('M-1 0 Q-.04 -.032 0 -.63 Q.05 -.03 1 0 Q.05 .029 0 .65 Q-.04 .038 -1 0','#fffff2')
    ctx.restore()
  }

  function energy({x,y,ox,oy,u,a,s,card,time}) {
    const orb=card.name==='元气弹', rail=card.name==='电磁炮'
    const color=orb?'#36caff':rail?'#46ddff':'#ff633e'
    const core=orb?'#ccffff':rail?'#e1fcff':'#fff0a0'
    const heading=atan2(y-oy,x-ox)
    const range=hypot(x-ox,y-oy)
    const start=Math.min(range*.36,s*.344)
    const length=Math.max(1,range-start), charge=smooth(u*1.85), fade=1-smooth(a*1.8)
    const shot=orb?smooth((u-.39)/.61):sat((u-.69)/.31)**1.6
    ctx.save();ctx.translate(ox,oy);ctx.rotate(heading);ctx.translate(start,0)
    ctx.globalCompositeOperation='lighter'
    const front=length*shot, px=orb?front:0
    const lift=orb?-Math.sign(x-ox)*s*.19*sin(shot*PI):0
    const size=Math.max(.1,s*(orb?.178:.074)*charge*(1-.96*shot*(orb?0:.65))*(1-a*.83))
    if(shot>0 && fade) {
      const trail=orb?Math.min(front,s*.68):front
      const thick=s*(orb?.18:rail?.044:.026)*charge*(1-a)
      ctx.save();ctx.translate(front,lift)
      ctx.rotate(atan2(lift,front))
      const ray=shades(0,-thick,0,thick,'#00000000',color,core,color,'#00000000')
      ctx.globalAlpha=fade*(orb?.5:.87);ctx.fillStyle=ray
      ctx.beginPath();ctx.moveTo(-trail,0);ctx.lineTo(0,-thick);ctx.lineTo(0,thick);ctx.fill()
      ctx.restore()
      if(!orb) {
        stroke([[0,0],[front,0]],color,thick*.78,fade*.83)
        stroke([[0,0],[front,0]],'#ffffff',thick*.32,fade)
        if(rail) for(let k=0;k<3;k++) {
          const pts=Array.from({length:37},(_,i)=>[front*i/36,
            (sin(i*.55+k*2+time*17)*.6+noise(i+k*40+Math.floor(time*32))-.5)*thick*2.36*sin(i*PI/36)])
          stroke(pts,color,3,fade*.6)
          stroke(pts,core,1.23,fade)
        }
      }
    }
    ctx.translate(px,lift)
    glow(0,0,size*2.35,color,charge*fade)
    ctx.globalAlpha=charge*fade
    for(let k=0;k<17;k++) {
      const t=(noise(k)+time*2.65)%1, theta=tau*noise(k+1)+time*2.3
      const r=size*(1+(1-t)**2*3)
      ctx.beginPath();ctx.moveTo(cos(theta)*r,sin(theta)*r)
      ctx.quadraticCurveTo(cos(theta+.36)*r*.83,sin(theta+.36)*r*.83,cos(theta+.68)*size*.66,sin(theta+.68)*size*.66)
      ctx.strokeStyle=k%2?color:core;ctx.globalAlpha=charge*fade*sin(PI*t)
      ctx.lineWidth=.7+1.9*noise(k+43);ctx.stroke()
    }
    ctx.globalAlpha=charge*fade
    const sphere=ctx.createRadialGradient(0,0,0,0,0,size)
    sphere.addColorStop(0,'#ffffff');sphere.addColorStop(.54,core)
    sphere.addColorStop(.83,color);sphere.addColorStop(1,'#00000000')
    disc(0,0,size,sphere)
    ctx.restore()
    if(a>0) {
      glint(x,y,s*.61*(1-a),-.17,1-smooth(a*1.88),color)
      debris(x,y,s,a,41,core,.85)
      ctx.save();ctx.translate(x,y);ctx.rotate(heading)
      ctx.beginPath();ctx.ellipse(0,0,s*.16*a,s*.47*(1-(1-a)**3),0,0,tau)
      ctx.strokeStyle=color;ctx.lineWidth=s*.014*(1-a);ctx.globalAlpha=fade;ctx.stroke()
      ctx.restore()
    }
  }

  function vine({x,y,s,u,a,ox,oy}) {
    const d=x<ox?-1:1, t=smooth(u), alpha=smooth(u*5)*(1-smooth((a-.23)/.58))
    const endX=lerp(ox,x,t), endY=lerp(oy,y,t)
    const path=[]
    for(let i=0;i<=80;i++) {
      const p=i/80
      const whorl=(.24+.16*sin(t*6))*sin(p*PI)*sin(p*9.2-u*10+a*8)
      path.push([lerp(ox+d*s*.14,endX,p),lerp(oy+s*.08,endY,p)-s*t*whorl])
    }
    // Close two coils around the target after the tip meets the body.
    const coils=smooth((u-.84)*3.4+a*3), rr=s*(.32-.125*smooth(a*3))
    for(let i=1;i<=90*coils;i++) {
      const p=i/90, theta=p*tau*2.28
      path.push([endX+d*rr*sin(theta),endY+rr*(.42*cos(theta)-.42+p*1.08)])
    }
    const seg=path.slice(Math.floor(smooth((a-.12)/.65)*(path.length-2)))
    ctx.save()
    ctx.lineJoin='round';ctx.lineCap='round'
    stroke(seg,'#161709',s*.035,alpha)
    stroke(seg,'#5d7a24',s*.026,alpha)
    stroke(seg.map(([px,py],i)=>[px,py+s*(sin(i*.53)*.009-.003)]),'#c9dc71',s*.006,alpha)
    ctx.globalAlpha=alpha
    for(let i=10;i<path.length;i+=6) {
      if(i<=path.length-seg.length) continue
      const [px,py]=path[i], [lx,ly]=path[i-1], side=i%4?-1:1
      ctx.save();ctx.translate(px,py);ctx.rotate(atan2(py-ly,px-lx));ctx.scale(s*.066,s*.066*side)
      paint('M-.36 -.07 Q-.38 -.54 -.7 -.98 Q-.13 -.66 .23 -.09',shades(0,-1,0,0,'#fff4b5','#b9ab60','#596612'))
      if(i%3===0 && i%4) {
        paint('M0 0 Q.64 -.06 1.2 1 Q.05 .91 0 0','#55962e')
        paint('M0 0 Q.64 -.06 1.2 1 Q.6 .32 0 0','#a0d848')
      }
      ctx.restore()
    }
    ctx.restore()
    if(a) {glint(x,y,s*.27,-.74,1-smooth(a*4),'#ddff81');debris(x,y,s,a,27,'#bdd85c',.68)}
  }

  function flail({x,y,ox,oy,u,a,s,time}) {
    const d=x>ox?1:-1, t=smooth(u**1.64), recoil=smooth(a*1.85)
    const alpha=smooth(u*6)*(1-smooth((a-.16)*1.42))
    const px=lerp(ox+d*s*.18,x,t)-s*d*(.3*sin(PI*u*1.21)*(1-t)+recoil*.27)
    const py=lerp(oy,y,t)-s*(.51*sin(PI*u)**1.28+.18*sin(a*PI*1.85)-recoil*.24)
    const sx=ox+s*.17*d, sy=oy+s*.1, sag=s*(.12+.34*(1-t)+.23*recoil)
    const n=Math.max(2,Math.round(hypot(px-sx,py-sy)/(s*.046)))
    ctx.save()
    ctx.globalAlpha=alpha
    for(let i=0;i<n;i++){
      const p=i/n
      ctx.save();ctx.translate(lerp(sx,px,p),lerp(sy,py,p)+p*(1-p)*sag)
      ctx.rotate(atan2(py-sy+(1-2*p)*sag,px-sx))
      ctx.beginPath();ctx.ellipse(0,0,s*.034,s*(i%2?.016:.007),0,0,tau)
      ctx.strokeStyle='#11131a';ctx.lineWidth=s*.013;ctx.stroke()
      ctx.strokeStyle='#a4afb4';ctx.lineWidth=s*.006;ctx.stroke()
      ctx.restore()
    }
    const r=s*(.069+.051*t+.022*sin(PI*u))
    ctx.translate(px,py);ctx.scale(r,r)
    const iron=ctx.createRadialGradient(-.42,-.54,.04,0,0,1.04)
    ;['#ecfcff','#647685','#28303e','#0a0c13','#9d7556'].forEach((c,i)=>iron.addColorStop(i/4,c))
    disc(0,0,1.035,'#070c18');disc(0,0,1,iron)
    ctx.rotate(d*(time*5+u*4))
    for(let i=0;i<12;i++) {
      ctx.rotate(tau/12)
      paint('M-.22 -.88 L0 -1.57 L.22 -.88 Z','#101621')
      paint('M-.19 -.88 L0 -1.52 L0 -.84 Z','#d2dee2')
      paint('M0 -.84 L0 -1.52 L.18 -.88 Z','#4b5266')
      if(i%2===0) {
        disc(0,-.57,.127,'#161118');disc(-.022,-.595,.085,'#dbad6d')
      }
    }
    disc(0,0,.31,'#32221f');disc(0,0,.226,'#d1974f');disc(0,0,.163,'#81240c')
    ctx.restore()
    if(a) {glint(x,y,s*.34,.44,1-smooth(a*3),'#ffc762');debris(x,y,s,a,48,'#ffc976',.91)}
  }

  function shoal({x,y,s,ox,oy,u,a,time,card,icon,prop}) {
    const d=Math.sign(x-ox)||1,t=smooth(u),whale=card.name==='鲸鱼'
    const px=lerp(ox,x,t), ground=lerp(oy,y,t)+s*.28
    const alpha=smooth(u*5)*(1-smooth((a-.38)*1.66))
    wave(px,ground,s*(whale?1.26:.88),time,alpha,d)
    if(whale) {
      const jump=.1+.45*sin(time*PI)
      prop(icon,px-d*s*(.19-.38*a),ground-s*(jump-.58*a*a),s*(.31+.68*t),d*(time-.52)*1.88,alpha,d)
    } else {
      for(let i=0;i<9;i++) {
        const phase=i*2.41+a*6.7
        const k=smooth((u-(i%3)*.091)*1.12)
        const qx=lerp(ox,x,k)+s*d*(.27*sin(phase)*k+(noise(i)-.5)*.47*(1-t))
        const qy=lerp(oy,y,k)+s*(.24*cos(phase)+.117-.28*sin(PI*k)-.16*noise(i+32)+a*a*.56)
        const depth=s*(.067+noise(i+17)*.068)
        const turn=smooth(a*6)
        const facing=lerp(1,Math.tanh(cos(phase)*5),turn)
        ctx.save();ctx.translate(qx,qy);ctx.scale(d*facing*depth,depth)
        ctx.rotate((k-.55)*.88+.26*sin(phase+time*20))
        ctx.globalAlpha=alpha
        ctx.save();ctx.translate(-.7,0);ctx.scale(.82+.29*sin(time*43+i),1)
        paint('M.1 0 Q-.2 -.45 -.61 -.5 L-.5 0 L-.61 .5 Q-.2 .43 .1 0',shades(-.58,0,.02,0,'#1b1e26','#bc6338','#253544'))
        for(let j=-3;j<=3;j++) stroke([[0,0],[-.56,j*.128]],'#090f17',.032,alpha*.6)
        ctx.restore()
        paint('M-.51 -.22 L-.44 -.77 Q.09 -.7 .32 -.36','#1a3e4b')
        paint('M-.91 0 Q-.2 -1.04 .66 -.36 L.96 -.12 L.48 0 L.92 .22 Q.24 .89 -.91 0',shades(0,-.54,.1,.44,'#101b26','#202633','#7f8e97','#edd9ac','#d45d30','#611b0d'))
        for(let j=0;j<42;j++) {
          const vx=-.56+.8*noise(j+9),vy=(noise(j+2)-.55)*(.47+vx*.6)-.095
          disc(vx,vy,.028,j%3?'#10131e9c':'#f5f3d6ce')
        }
        paint('M.14 -.43 Q.57 -.4 .9 -.14 L.48 -.25 Z','#c1d1c8')
        paint('M.44 -.04 L.95 -.13 L.89 .22 L.52 .12 Z','#461515')
        paint('M.45 .1 L.91 .2 L.8 .08 L.73 .16 L.68 .03 L.6 .13 L.54 .01','#f6e7ba')
        paint('M.27 -.28 Q-.11 -.1 .27 .32 Q.05 .05 .27 -.28 M.05 .06 Q-.27 .06 -.46 .39 Q-.18 .41 .05 .06','#182c3b')
        disc(.5,-.196,.114,'#130f1b');disc(.52,-.187,.065,'#ff501d');disc(.55,-.22,.032,'#fff4ad')
        paint('M.54 -.02 L.67 .06 L.69 -.05 L.77 .04 L.83 -.1 L.9 0 L.94 -.13','#fff6c6')
        ctx.restore()
      }
    }
    spray(px-d*s*.2,ground,s*.7,time,d)
    if(a) spray(x,ground,s*(whale?1.31:.95),a,d)
  }

  function slash({x,y,ox,oy,s,u,a,card}) {
    const d=x<ox?-1:1, pierce=card.name!=='锯刀', heavy=card.name==='无法抵挡一击'
    const p=smooth((u-.51)*1.75+a*1.66)
    const angle=atan2(y-oy,x-ox)+(pierce?-.13:.6)*d
    const alpha=smooth(u*4)*(1-smooth(a*1.76))
    const sx=lerp(ox,x,u**3), sy=lerp(oy,y,u**3)-s*sin(PI*u)*.12
    glint(sx,sy,s*.17,angle,alpha,'#b5eeff')
    ctx.save();ctx.translate(x,y);ctx.rotate(angle)
    ctx.scale(s*(.24+.72*p),s*d)
    ctx.globalAlpha=alpha*smooth(p*3)
    ctx.shadowBlur=12;ctx.shadowColor=heavy?'#ff6518':'#69bdff'
    const steel=shades(0,-.07,0,.08,heavy?'#f34b17':'#619bd1','#eefeff','#c0deff','#193952')
    if(pierce) {
      paint('M-.95 -.006 L.04 -.064 L.68 0 L.04 .054 Z',steel)
      paint('M-.65 .008 L.68 0 L.04 .054 Z','#fff')
    } else {
      paint('M-.85 .35 Q-.36 -.42 .79 -.24 Q-.32 -.23 -.85 .35',steel)
      paint('M-.85 .35 Q-.34 -.34 .79 -.24 Q-.32 -.23 -.85 .35','#fff')
      for(let i=0;i<12;i++) {
        const p=i/12
        ctx.save();ctx.translate(-.63+.76*p,.115-.48*p+.159*p*p)
        paint('M0 0 L-.02 -.069 L.064 -.03','#d8f9ff')
        ctx.restore()
      }
    }
    ctx.restore()
    if(a) {
      glint(x,y,s*.56,angle,1-smooth(a*2.6),heavy?'#ffc456':'#bcf5ff')
      debris(x,y,s,a,35,'#ffce83',.81)
    }
  }

  function thorns({x,y,u,a,s,time}) {
    const alpha=smooth(u*4)*(1-smooth((a-.34)*1.72))
    glow(x,y+s*.24,s*.37,'#78942e',alpha*.62)
    const stem=shades(-.1,0,.1,0,'#163324','#598435','#bed960','#31693e','#0b332c')
    for(let i=-3;i<=3;i++) {
      const sprout=smooth((u-.53-.04*Math.abs(i))/.35+a*2)
      if(!sprout) continue
      ctx.save();ctx.translate(x+s*i*.068,y+s*.29);ctx.rotate(i*.215)
      ctx.scale(s*.67,s*(.78-.099*Math.abs(i))*sprout)
      ctx.globalAlpha=alpha
      paint('M-.086 0 Q-.12 -.57 -.011 -1 Q.1 -.52 .088 0 Z',stem)
      paint('M-.04 0 L-.011 -1 L-.024 0','#c2db6b')
      for(let j=0;j<7;j++) {
        ctx.save();ctx.translate(0,-.072-j*.108);ctx.scale(j%2?1:-1,1)
        paint('M.04 0 L.157 -.146 L.055 .044 Z',j%2?'#ffffbc':'#ddaa49')
        ctx.restore()
      }
      ctx.restore()
    }
    debris(x,y+s*.25,s*.66,sat((time-.31)*1.6),40,'#cfb77a',.96)
  }

  const moves={
    藤鞭:vine,流星锤:flail,食人鱼:shoal,鲸鱼:shoal,刺刀:slash,锯刀:slash,
    无法抵挡一击:slash,仙人掌:thorns,元气弹:energy,电磁炮:energy,光线:energy
  }
  return pose=>{
    const move=moves[pose.card?.name]
    if (!move) return false
    move(pose)
    return true
  }
}
