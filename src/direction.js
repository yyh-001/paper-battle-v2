// The timeline is expressed in cue milliseconds. Use a separate transform
// for camera shake so it never replaces the framing animation.
const settle='cubic-bezier(.16,.82,.28,1)'
const accelerate='cubic-bezier(.62,.01,.34,.98)'
const smooth='cubic-bezier(.45,0,.3,1)'
const pose=(x,y,z,yaw,lean=0)=>'perspective(1080px) translate3d('+x+'px,'+y+'%,'+z+'px) rotateY('+yaw+'deg) rotateZ('+lean+'deg)'
const still=pose(0,0,0,0)
const stop=(transform,offset,easing=settle)=>({transform,offset,easing})

export function frameStrike(animate,ev,cue,point,origin,card,actor,stage) {
  const at=cue.duration*cue.impact
  const power=!!(ev.combos?.length || ev.damage>=50 || ev.realm || ev.overclock || ev.trap)
  const attack=card?.type==='攻击' && !ev.charging && !ev.negated && ev.source!==ev.target
  const direction=Math.sign(point.x-origin.x)
  const melee=attack && card.family==='冷兵器'
  const ranged=attack && card.family==='远程' && !ev.landed
  const travel=Math.abs(point.x-origin.x)*stage.clientWidth
  const portrait=actor.querySelector('.portrait')
  const width=portrait.offsetWidth
  const thrust=direction*Math.min(travel*.31, width*(melee ? .52:ranged ? .15:.24))
  const mobile=stage.clientWidth<960
  const intensity=ev.tick ? .12:power?1:attack ? .58:.26
  const duration=Math.min(cue.duration,at+(power?1020:820))
  const contact=at/duration
  const focus=1+intensity*.105
  const pan=(.5-point.x)*8.8*intensity
  const center=document.getElementById('land')
  for (const [layer,depth] of [[center,1],[document.getElementById('weather'),1.55]]) {
    const move=pan*depth
    const scale=1+(focus-1)*depth
    animate(layer,[
      {scale:'1',translate:'0',easing:smooth},
      {scale:String(1+.34*(scale-1)),translate:(move*.12)+'% .36%',offset:contact*.58,easing:accelerate},
      {scale:String(scale),translate:move+'% 1%',offset:contact,easing:settle},
      {scale:'1',translate:'0'}
    ],duration)
  }
  if(ev.tick) return 0
  actor.classList.toggle('striking',attack)
  const hit=contact+(1-contact)*.095
  const z=attack?(power?97:72):23
  const tilt=direction*(melee?12:6)
  if (attack) {
    const raise=melee?-4:ranged?0:-1.75
    // Plant the leading foot before a melee swing. Recoil starts earlier on a shot.
    const fire=contact*(melee ? .89:ranged ? .65:.78)
    animate(portrait,[
      stop(still,0),
      stop(pose(-thrust*.13,.85,5,-tilt),fire*.51,accelerate),
      stop(pose(thrust,raise,z,tilt),fire),
      stop(pose(thrust*(ranged ? .58:1.04),.68,z*.91,tilt*.45),hit,smooth),
      stop(pose(thrust*.15,-.4,9,-tilt*.13),hit+.66*(1-hit)),
      stop(still,1)
    ],duration)
    const lean=direction*(melee?6.8:ranged?3.5:2.5)
    animate(actor.querySelector('.stance'),[
      stop(still,0),
      stop(pose(0,0,-9,0,-lean*.72),fire*.52,accelerate),
      stop(pose(0,0,6,0,lean),fire),
      stop(pose(0,0,0,0,ranged?-lean:lean*.47),hit,smooth),
      stop(still,1)
    ],duration)
    // Never push the health strip across another player's readout.
    const follow=Math.sign(thrust)*Math.min(Math.abs(thrust)*.31,stage.clientWidth*(stage.closest('.squad') ? .011:.052))
    animate(actor.querySelector('.stats'),[
      stop(still,0),stop(still,fire*.51,accelerate),stop(pose(follow,4,0,0),fire),stop(pose(follow,4,0,0),hit,smooth),stop(still,1)
    ],duration)
  } else if (ev.skill || ev.realm || card?.type==='效果') {
    animate(actor.querySelector('.stance'),[
      stop(still,0),stop(pose(0,.4,-15,0),contact*.42,smooth),
      stop(pose(0,-1.5,43,direction*5),contact,smooth),stop(still,1)
    ],duration)
  }
  if (power || melee) {
    for(const seat of stage.querySelectorAll('.fighter:not([hidden],.active,.receiving) .portrait')){
      animate(seat,[
        {filter:'brightness(1)',transform:still,easing:smooth},
        {filter:'brightness(.72)',transform:pose(0,0,-68,0),offset:contact*.8,easing:smooth},
        {filter:'brightness(1)',transform:still}
      ],duration)
    }
  }
  if (!attack || (!ev.blocked && !ev.removed && !(ev.number<0))) return 0
  const kick=(mobile ? .52:1)*(power?1:melee ? .64:.34)
  const impulse=[[0,0],[7,-3.2],[-3.8,1.7],[1.6,-1.2],[-.8,.5],[0,0]]
  for (const [el,factor] of [[center,.6],[stage,1]]) {
    animate(el,impulse.map(([dx,dy])=>({
      transform:'translate3d('+dx*kick*factor*direction+'px,'+dy*kick*factor+'px,0)'
    })),235,at)
  }
  return power?94:melee?64:ev.blocked?45:24
}

export function receiveStrike(animate,seat,at,direction,delta,ev) {
  const direct=seat.dataset.side===String(ev.target)
  const block=direct?(ev.prevented||0)+(ev.reduced||0):0
  const hit=seat.querySelector('.hit')
  if (block && hit && delta < 0) {
    hit.classList.add('breakthrough')
    hit.dataset.block=(ev.prevented ? '抵挡 ' : '抵消 ')+block
  }
  if (!ev.tick && (delta<0 || block>0)) {
    const magnitude=delta<0?Math.min(14,5+Math.abs(delta)/9):3
    const distance=direction*magnitude
    const fig=seat.querySelector('.stance')
    const strike=(t,spin,y)=>pose(fig.offsetWidth*distance*t/100,y,0,0,distance*spin)
    animate(fig,[
      stop(still,0),
      stop(strike(.74,.28,-1),.06),
      stop(strike(1,.73,-4),.19,smooth),
      stop(strike(.48,.29,1.4),.54),
      stop(strike(-.08,-.09,-.35),.82),
      stop(still,1)
    ],delta<0?530:355,at)
    animate(fig,[
      {filter:'brightness(1)'},{filter:block?'brightness(1.58) saturate(.5)':'brightness(1.7) sepia(.4)',offset:.15},
      {filter:'brightness(1)'}
    ],212,at)
  }
  if (delta>0) {
    animate(seat.querySelector('.stance'),[
      {filter:'brightness(1)'},
      {filter:'brightness(1.12) drop-shadow(0 0 8px #66ffb9)',offset:.3},
      {filter:'brightness(1)'}
    ],830,at)
  }
}
