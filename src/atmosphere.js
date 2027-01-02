// Additional scenery lies on the weather plane. All paths are sampled from
// the same continuous time coordinate so pausing a tab costs no simulation.
const {sin,cos,PI}=Math
const tau=PI*2
const hash=n=>Math.abs(Math.sin(n*172.57+8.113)*39017.51)%1
const clamp=x=>Math.min(1,Math.max(0,x))

function breaker(c,w,h,time){
  // Project narrow caps across the receding surface. The leading edge curls
  // over and throws foam up, then dissolves as water runs towards the camera.
  for(let row=0;row<9;row++){
    const age=(time*.144+hash(row+1))%1
    const phase=time*.93+row*3.1
    const center=w*(.09+.85*hash(row+7)+.092*sin(.4*phase))
    const depth=.56+.47*age**1.45
    const size=(.075+age*.145)*w
    const crest=i=>{
      const f=i/64
      const x=center+(f-.5)*size*2
      const d=sin(PI*f)**2
      const foam=sin(4*PI*f-phase)+.2*sin(44*f-phase*2)+.12*cos(91*f+phase*2)
      const y=h*(depth+.01*sin(8*f+phase)+.023*d*foam+.004*hash(i))
      return [x,y]
    }
    c.save()
    c.globalAlpha=sin(PI*age)*.71
    c.beginPath()
    for(let i=0;i<=64;i++)c.lineTo(...crest(i))
    for(let i=64;i>=0;i--){
      const [x,y]=crest(i)
      c.lineTo(x,y+sin(i*PI/64)**2*(4+hash(i+11)*8)*age)
    }
    const grad=c.createLinearGradient(center-size,0,center+size,0)
    grad.addColorStop(0,'#71d9f300');grad.addColorStop(.5,'#efffff');grad.addColorStop(1,'#3cc1fe00')
    c.fillStyle=grad;c.fill()
    for(let i=0;i<33;i++){
      const t=(time*.83+hash(i*3))%1, j=13+i
      const [x,y]=crest(j)
      const lift=hash(i+9)*.093*age*h*t*(1-t)
      c.globalAlpha=sin(PI*age)*sin(PI*t)*.78
      c.fillStyle='#d7ffff';c.beginPath()
      c.ellipse(x+12*t,y-lift,.4+hash(i)*1.52,1.7*age,.46,0,tau);c.fill()
    }
    c.restore()
  }
}

function vent(c,w,h,t) {
  // Cooling basalt rafts separate the red strata. The hotter fluid under them
  // moves faster than the crust, so the cracks widen and close on each pass.
  c.save()
  for(let bank=0;bank<2;bank++){
    c.save()
    if(bank) {c.translate(w,0);c.scale(-1,1)}
    const phase=t*.64+bank*9
    for(let k=0;k<6;k++){
      const front=i=>{
        const u=i/60
        return [.48*u*w, h*(.8+.04*k+.17*u+.023*sin(14*u+phase+k*.32)+.012*cos(19*u-phase*2)+.007*hash(i+k*73))]
      }
      const seam=c.createLinearGradient(0,0,w*.48,0)
      seam.addColorStop(0,'#ff6b17');seam.addColorStop(.39,'#ef3513');seam.addColorStop(.98,'#ff480000')
      c.beginPath()
      for(let i=0;i<=60;i++)c.lineTo(...front(i))
      for(let i=60;i>=0;i--){
        const [x,y]=front(i)
        c.lineTo(x,y+(.3+sin(i*.32+phase*2+k)**4*6)*(1-i/60))
      }
      c.fillStyle=seam;c.globalAlpha=.35+.2*sin(k*1.61+phase)
      c.shadowColor='#ff3508';c.shadowBlur=7;c.fill()
    }
    c.restore()
  }
  c.restore()
}

function moths(c,w,h,t){
  for(let i=0;i<8;i++) {
    const f=(hash(i+6)+t*.052)%1, phase=t*1.8+i*7
    const d=hash(i+19)
    const size=(.18+.48*d)*Math.min(w/1300,h/590)
    const x=w*(i%2?f:1-f), y=h*(.35+.31*d+.06*sin(phase)+.03*cos(phase*.55))
    const wing=sin(t*19+i)*.47+.53
    c.save()
    c.translate(x,y);c.rotate((i%2?1:-1)*.55+cos(phase)*.43)
    c.scale(size,size)
    c.globalAlpha=clamp(f*6)*clamp((1-f)*6)*.87
    for(const dir of [-1,1]) {
      c.save();c.scale(dir*wing,1)
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(9,-20,19,-13);c.quadraticCurveTo(18,-2,9,1)
      c.bezierCurveTo(15,4,10,14,3,9);c.closePath()
      c.fillStyle=i%2?'#ffbb49':'#9fffc9';c.strokeStyle='#412733'
      c.lineWidth=1.9;c.fill();c.stroke()
      c.beginPath();c.arc(12,-8,2.4,0,tau);c.fillStyle='#fffad2';c.fill()
      c.restore()
    }
    c.restore()
  }
}

function shootingStars(c,w,h,t){
  c.save()
  for(let i=0;i<4;i++) {
    const p=(t*.12+i*.271)%1
    const phase=clamp((p-.53)*2.17)
    if(!phase || phase>=1) continue
    const x=w*(1.12-.94*phase-.41*hash(i+2)),y=h*(.058+hash(i+9)*.4+phase*.45)
    const len=w*.17*phase
    const tail=c.createLinearGradient(x,y,x+len,y-h*.09*phase)
    tail.addColorStop(0,'#fcffff');tail.addColorStop(.16,'#8de6ffad');tail.addColorStop(1,'#579fff00')
    c.globalAlpha=sin(PI*phase)*.91
    c.strokeStyle=tail;c.shadowBlur=6;c.shadowColor='#8affff'
    c.lineWidth=1.5+hash(i+99)
    c.beginPath();c.moveTo(x,y);c.lineTo(x+len,y-h*.09*phase);c.stroke()
  }
  c.restore()
}

let veil
function mist(c,w,h,t,key) {
  if(!veil) {
    veil=document.createElement('canvas')
    veil.width=576;veil.height=144
    const brush=veil.getContext('2d')
    for(let i=0;i<120;i++) {
      const x=84+408*hash(i+12)
      const y=72+17*sin(x/47)+34*(hash(i)-.5)
      const r=11+45*hash(i+41)
      const g=brush.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,'#fffef350');g.addColorStop(.6,'#fef8ee13');g.addColorStop(1,'#fff6e400')
      brush.fillStyle=g;brush.fillRect(x-r,y-r,2*r,2*r)
    }
  }
  c.save()
  for(let i=0;i<6;i++){
    const p=(t*(.022+.009*hash(i))+hash(i+3))%1
    const stretch=w*(.54+.32*hash(i+13))
    const height=h*(.135+.11*hash(i+33))
    const y=(.41+hash(i+52)*.37+.032*cos(t*.65+i))*h
    c.globalAlpha=sin(PI*p)*.35
    c.drawImage(veil,w*(p*1.84-.44)-stretch*.5,y-height*.5,stretch,height)
  }
  c.restore()
}
export function scenery(ctx,w,h,t,key) {
  if(key==='sea') breaker(ctx,w,h,t)
  if(key==='abyss') vent(ctx,w,h,t)
  if(key==='forest') moths(ctx,w,h,t)
  if(key==='orbit') shootingStars(ctx,w,h,t)
  if(['peak','gate','snow','ghost','forest'].includes(key)) mist(ctx,w,h,t,key)
}
