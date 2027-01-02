// The clock bends only on contact, not while the player is aiming. The pose
// advances a few milliseconds so that the spark and first recoil stay visible.
export function motionTime(elapsed, at, hold) {
  if (!hold || elapsed<=at) return elapsed
  const dt=elapsed-at
  if(dt<32) return elapsed
  return at+32+Math.max(0,dt-32-hold)
}

export function showChain(node, ev, landed) {
  const beat=ev.chain
  // Keep the last confirmed total visible while the next attack winds up.
  if (!landed && beat?.index > 1 && node.dataset.key === beat.key) return
  node.replaceChildren()
  if(!beat || !landed) return
  node.dataset.key=beat.key
  const count=document.createElement('div')
  count.className='rise'
  const blocked = Number(ev.prevented || 0) + Number(ev.reduced || 0)
  const summary = beat.loss > 0 ? '累计扣血<span>'+Number(beat.loss)+'</span>'
    : ev.negated ? '本击未命中'
    : blocked ? (ev.reduced ? '本击抵消' : '护盾挡下')+'<span>'+blocked+'</span>'
    : '本击未扣血'
  count.innerHTML='<b>'+Number(beat.index)+'</b> / '+Number(beat.count)+' 击<small>'+summary+'</small>'
  node.append(count)
}

let resetLinks
// Measure the current hand, not the deck order. A scrolled-off card has no
// visible endpoint, so its arc is clipped out rather than pointing at the UI.
export function tracePartners(hand,svg,option) {
  resetLinks?.()
  if (!option) return
  const cards=option.pieces.map(p=>hand.querySelector('[data-act="hand:'+p.uid+'"]'))
  if(cards.some(c=>!c)) return
  svg.dataset.key=option.key
  function draw() {
    const r=svg.parentNode.getBoundingClientRect()
    const mask=hand.getBoundingClientRect()
    const points=cards.map(c=>{
      const b=c.getBoundingClientRect()
      return [b.left+b.width/2-r.left,b.top-r.top-2]
    })
    let paths=''
    for (let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], [x1,y1]=points[i]
      if(Math.min(x,x1)<mask.left-r.left || Math.max(x,x1)>mask.right-r.left) continue
      const rise=Math.min(y,y1)-Math.min(44,16+Math.sqrt(Math.abs(x1-x)))
      const line='M'+x+' '+y+' C'+x+' '+rise+' '+x1+' '+rise+' '+x1+' '+y1
      paths+='<g fill="none"><path d="'+line+'" stroke="#261710" stroke-width="4"/><path class="edge" d="'+line+'"/><path class="pulse" d="'+line+'" pathLength="100"/><circle cx="'+x+'" cy="'+y+'" r="3"/><circle cx="'+x1+'" cy="'+y1+'" r="3"/></g>'
    }
    svg.innerHTML=paths
  }
  draw()
  const watch=new ResizeObserver(draw)
  watch.observe(hand)
  hand.addEventListener('scroll',draw)
  hand.addEventListener('transitionend',draw)
  resetLinks=()=>{
    watch.disconnect()
    hand.removeEventListener('scroll',draw)
    hand.removeEventListener('transitionend',draw)
    svg.replaceChildren()
    resetLinks=null
  }
}

const {sin,cos,PI}=Math
const fabrics={
  1:[37,69], 3:[352,46], 9:[178,46], 13:[39,92],
  15:[202,49], 19:[190,72], 20:[265,55], 23:[355,87], 34:[282,55]
}

// World-space lengths are relative to the actor's height. Project the two
// selvages independently, so the reverse of the fabric appears as it twists.
function silk(ctx,t,palette,striking,weak,k) {
  const [hue,sat]=palette
  const breeze=t*(weak?2.2:3.15)+k*1.78
  const reach=(k ? .47 : .58)*(weak ? .75 : 1)
  let prev
  for(let i=0;i<=32;i++) {
    const f=i/32, lag=breeze-f*7.4
    const sag=(weak ? .39 : .24)+k*.11
    const twist=sin(lag+.5)*1.6+sin(2*lag)*.25
    const z=cos(lag)*.086*f
    const y=.296+k*.101+sag*f+.13*sin(f*4.9+k*.8)+(.021+.068*f)*sin(lag)
    const x=.066+reach*f*(.93+.07*sin(breeze-f*4))
    const width=(k ? .018 : .035)*(1-.85*f**2)*Math.min(1,(1-f)*15)
    const project=sign=>{
      const q=1/(1.25-z-sign*width*sin(twist))
      return [(x+sign*width*.6*cos(lag))*q,(y+sign*width*cos(twist))*q]
    }
    const left=project(1),right=project(-1)
    if (prev) {
      const l=25+12*cos(lag)+9*sin(twist)+10*sin(f*21+t)
      ctx.beginPath()
      ctx.moveTo(...prev.left);ctx.lineTo(...left);ctx.lineTo(...right);ctx.lineTo(...prev.right);ctx.closePath()
      ctx.fillStyle='hsl('+hue+' '+sat+'% '+Math.max(14,l+(striking?12:0))+'%)'
      ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.002;ctx.stroke()
      ctx.beginPath();ctx.moveTo(...prev.left);ctx.lineTo(...left)
      ctx.strokeStyle='hsla('+(hue+8)+' 88% 77% / '+(.5+.26*sin(lag))+')'
      ctx.lineWidth=.0033;ctx.stroke()
    }
    prev={left,right}
  }
}

function orrery(ctx,t,hero) {
  const shade=hero===20?'#ffe9a8':'#7dedff'
  ctx.save()
  ctx.translate(.024,.32)
  ctx.rotate(t*.26)
  ctx.strokeStyle=shade
  for(let i=0;i<3;i++){
    const radius=.237+i*.026,ang=t*(i===1?-1:1)*.42+i*2.1
    ctx.lineWidth=i===1?.005:.002
    ctx.globalAlpha=i===1?.58:.35
    ctx.beginPath();ctx.arc(0,0,radius,ang,ang+PI*1.53);ctx.stroke()
    ctx.globalAlpha=.89;ctx.fillStyle=shade
    ctx.save();ctx.rotate(ang);ctx.translate(radius,0);ctx.rotate(PI/4)
    ctx.fillRect(-.01,-.01,.02,.02);ctx.restore()
  }
  ctx.restore()
}
function accessories({canvas,hero,seat,right},t) {
  const ctx=canvas.getContext('2d')
  const h=canvas.height, w=canvas.width
  ctx.clearRect(0,0,w,h)
  const weak=seat.classList.contains('wounded')
  const attacking=seat.classList.contains('striking')
  ctx.save()
  ctx.translate(w/2,0)
  ctx.scale(right?h:-h,h)
  if(fabrics[hero]) {
    ctx.globalAlpha=weak ? .68 : .89
    for(let k=1;k>=0;k--) silk(ctx,t+hero,fabrics[hero],attacking,weak,k)
  }
  if(hero===20||hero===5||hero===33) orrery(ctx,t+hero,hero)
  ctx.restore()
}

let actorFrame
export function trackActors(table,enabled) {
  cancelAnimationFrame(actorFrame)
  if(!enabled()) return
  const actors=[...table.querySelectorAll('.fighter:not(.fallen) .mantle')].map(canvas=>{
    const seat=canvas.closest('.fighter')
    const hero=Number(seat.querySelector('.figure').dataset.figure)
    return {canvas,seat,hero,right:seat.classList.contains('right')}
  }).filter(a=>fabrics[a.hero]||[5,20,33].includes(a.hero))
  if(!actors.length) return
  let last=-100
  const frame=ms=>{
    if(ms-last>=39 && !document.hidden) {
      last=ms
      for(const actor of actors) {
        const c=actor.canvas
        const width=Math.round(c.clientWidth*1.25),height=Math.round(c.clientHeight*1.25)
        if(c.width!==width || c.height!==height) {c.width=width;c.height=height}
        if(height) accessories(actor,ms*.001)
      }
    }
    actorFrame=requestAnimationFrame(frame)
  }
  frame(performance.now())
}
