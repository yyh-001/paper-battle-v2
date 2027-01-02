import { Demo } from './data.js'

// The originals stay in the player's hand until the rules use them. These
// small illustrated cards describe only the resolved combination.
export function assemble(host, cards, kind, at, animate, imageFor, helper) {
  const parts=cards.filter(name=>Demo.cards[name]).slice(-3)
  if (parts.length<2) return
  host.dataset.element=kind
  host.replaceChildren()
  const n=parts.length
  parts.forEach((name,i)=>{
    const chip=document.createElement('div')
    chip.className='ingredient'
    const art=new Image()
    art.alt=''
    art.src=imageFor('art'+Demo.cards[name].art)
    const title=document.createElement('b')
    title.textContent=name
    title.className=name.length>4?'long':''
    chip.append(art,title)
    if (helper && !i) {
      const owner=document.createElement('em')
      owner.textContent=helper
      chip.append(owner)
    }
    host.append(chip)
    const side=i-(n-1)*.5
    const sign=Math.sign(side)||1
    const pose=(x,y,z,spin,lean)=>'perspective(660px) translate3d('+x+'%,'+y+'%,'+z+'px) rotateY('+spin+'deg) rotateZ('+lean+'deg)'
    const x=side*(n===3?91:121)
    animate(chip,[
      {opacity:0,transform:pose(x*2,-24,-86,sign*78,sign*23),offset:i*.048,easing:'cubic-bezier(.17,.8,.24,1)'},
      {opacity:1,transform:pose(x,0,13,-side*14,side*12),offset:.27+i*.048,easing:'ease-out'},
      {opacity:1,transform:pose(x*.96,-4,24,-side*9,side*8),offset:.76,easing:'cubic-bezier(.64,.06,.88,.5)'},
      {opacity:.94,transform:pose(x*.38,0,14,side*45,-side*4),offset:.9},
      {opacity:0,transform:pose(0,8,-116,side*139,0)}
    ],at)
  })
  const clasp=document.createElement('span')
  clasp.className='clasp'
  host.append(clasp)
  animate(clasp,[
    {opacity:0,transform:'scale(.15) rotate(-60deg)'},
    {opacity:.92,transform:'scale(1) rotate(32deg)',offset:.34},
    {opacity:.96,transform:'scale(.78) rotate(60deg)',offset:.78},
    {opacity:0,transform:'scale(2.4) rotate(112deg)'}
  ],at)
}

const {sin,cos,PI}=Math
const random = n => (Math.sin(n*234.234+31)*415.54 % 1 + 1)%1

// Behind the lightning, two wave fronts spread across the plane under
// the target. Drops leave the rim at different speeds and fall back into it.
export function discharge(c,x,ground,size,t) {
  if(t<=0 || t>=1)return
  c.save()
  c.translate(x,ground)
  c.scale(size,size)
  c.globalCompositeOperation='lighter'
  for(let k=0;k<2;k++){
    const age=(t-k*.115)*1.21
    if(age<=0 || age>1)continue
    const r=.04+.55*(1-(1-age)**2)
    c.globalAlpha=sin(PI*Math.sqrt(age))*.8
    const halo=c.createRadialGradient(0,0,r*.62,0,0,r)
    halo.addColorStop(0,'#047fa600')
    halo.addColorStop(.78,'#068eba54')
    halo.addColorStop(.97,'#94e5ffb8')
    halo.addColorStop(1,'#acfaff15')
    c.save()
    c.scale(1,.19)
    c.fillStyle=halo
    c.beginPath();c.arc(0,0,r,0,PI*2);c.fill()
    c.restore()
    for(let j=0;j<7;j++){
      const angle=j*2*PI/7+k*.7+age*.3
      c.beginPath()
      for(let l=0;l<14;l++){
        const a=angle+l*.049
        const rad=r*(.984+random(j*40+l+Math.floor(t*17))*.082)
        c.lineTo(rad*cos(a),.19*rad*sin(a)+.005*sin(17*a))
      }
      c.strokeStyle=j%2?'#71ddff':'#e1fffe'
      c.lineWidth=.004;c.stroke()
    }
  }
  for(let i=0;i<84;i++){
    const a=random(i)*PI*2
    const age=(t-random(i+235)*.18)*1.54
    if(age<=0 || age>1)continue
    const range=.08+random(i+67)*.44*age
    const height=(.17+random(i+709)*.64)*age*(1-age)
    c.globalAlpha=sin(PI*Math.sqrt(age))*.85
    c.fillStyle=i%3===0?'#e6ffff':'#45c1ff'
    c.beginPath()
    c.ellipse(range*cos(a),.2*range*sin(a)-height,.0018+random(i+14)*.002,.003+.013*Math.abs(.5-age),1.2*cos(a)*(1-2*age),0,PI*2)
    c.fill()
  }
  c.restore()
}

// Expanding ribbons of hot debris follow the shock front. The top of
// the ring is foreshortened so it reads as a blast in front of the victim.
export function blastFront(c,x,y,size,t) {
  if(t<=0 || t>=.94)return
  c.save()
  c.translate(x,y)
  c.rotate(-.21)
  c.scale(size,size)
  c.globalCompositeOperation='lighter'
  for (let k=0;k<16;k++){
    const delay=.12*random(k+17)
    const u=(t-delay)*1.31
    if(u<=0 || u>=1)continue
    const front=.06+.66*(1-(1-u)**3)*(.78+random(k+50)*.35)
    const head=k*PI/8+u*1.8
    c.globalAlpha=Math.min(1,u*9)*(1-u)**1.2
    c.fillStyle=k%4===0?'#ffe597':'#f87325'
    c.beginPath()
    for(let i=0;i<26;i++) {
      const a=head-.032*i,r=front*(1-.007*i)
      c.lineTo(r*cos(a),r*.31*sin(a))
    }
    for(let i=25;i>=0;i--) {
      const a=head-.032*i, r=front*(1-.007*i)-.017*(1-i/25)**2
      c.lineTo(r*cos(a),r*.31*sin(a))
    }
    c.fill()
    c.beginPath()
    c.arc(front*cos(head),front*.31*sin(head),.008*(1-u),0,PI*2)
    c.fillStyle='#fff1bf'
    c.fill()
  }
  c.restore()
}
