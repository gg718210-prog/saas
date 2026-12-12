// Monotone cubic Hermite interpolation with the Fritsch–Carlson limiter.
const curves=new Map()
function track(x,...keys){
 if(x<=keys[0])return keys[1]
 if(x>=keys.at(-2))return keys.at(-1)
 const id=keys.join(',')
 let m=curves.get(id)
 if(!m){
  const slopes=[]
  for(let i=2;i<keys.length;i+=2)slopes.push((keys[i+1]-keys[i-1])/(keys[i]-keys[i-2]))
  m=[0]
  for(let i=1;i<slopes.length;i++){
   const a=slopes[i-1],b=slopes[i]
   m.push(a*b>0?(a+b)/2:0)
  }
  m.push(0)
  slopes.forEach((s,i)=>{
   if(!s)return
   const r=Math.hypot(m[i]/s,m[i+1]/s)
   if(r>3){m[i]*=3/r;m[i+1]*=3/r}
  })
  curves.set(id,m)
 }
 let i=0
 while(x>keys[i+2])i+=2
 const dx=keys[i+2]-keys[i],u=(x-keys[i])/dx
 return keys[i+1]+(keys[i+3]-keys[i+1])*u*u*(3-2*u)+dx*u*(1-u)*((1-u)*m[i/2]-u*m[i/2+1])
}
function story(s){
 const points=[[0,3.2],[2.5,5.7],[3,7],[10.5,14.5],[11.1,15.7],[18,22.6]]
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[x,y]=points[i]
  if(s<=x)return b+(s-a)/(x-a)*(y-b)
 }
 return 22.6
}
const $=q=>document.querySelector(q)
const paths=[
 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 'M14 2 4 14h7l-1 8 10-12h-7z',
 'M2 6h17v12H2z M22 10v4 M6 10v4 M10 10v4',
 'M3 8h18l-4-4 M21 16H3l4 4',
 'M3 7h8m4 0h6M3 17h4m4 0h10 M11 5h4v4h-4z M7 15h4v4H7z',
 'M12 10v12M12 10 5 4l1-2 6 8 10-1-1 2-9-1-8 7-1-2z',
 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2z'
]
function icon(i){return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6"><path d="${paths[i]}"/></svg>`}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const portrait=matchMedia('(max-width:820px),(aspect-ratio < 1)')
function scramble(root){
 const parts=[...root.querySelectorAll('.label,h1 span,h2 span')].map(el=>{
  const str=el.textContent
  el.setAttribute('aria-label',str)
  const fixed=document.createTextNode(''),noise=document.createElement('s')
  noise.ariaHidden='true'
  el.replaceChildren(fixed,noise)
  return {fixed,noise,str}
 })
 let last=-1
 return t=>{
  const tick=Math.floor(Math.min(1.5,Math.max(0,reduced.matches?2:t))/.028)
  if(tick===last)return
  last=tick
  parts.forEach(({fixed,noise,str},i)=>{
   const n=tick-(i===2?10:0)
   fixed.data=str.slice(0,Math.max(n,0))
   noise.textContent=n<0?'':str.slice(n).replace(/[a-z]/gi,c=>String.fromCharCode((c<'a'?65:97)+Math.floor(Math.random()*26)))
  })
 }
}
const hero=$('#hero'),about=$('#about'),solution=$('#solution'),board=$('#board')
const first=scramble(hero),second=scramble(about),third=scramble(solution)
function show(el,opacity,y=0){
 el.style.opacity=opacity
 el.style.transform='translateY('+y+'vh)'
 el.inert=opacity<.05
}
let render
try{render=fibres($('canvas'))}catch(err){console.error(err)}
const position=()=>Math.min(18,Math.max(0,scrollY/(innerHeight*.22)))
let introDone=false,start,prev,s=position(),entered=[null,null],lastTau
function frame(now){
 if(!$("#studio").hidden){requestAnimationFrame(frame);return}
 start??=now
 const staticMode=reduced.matches
 const target=position()
 s=staticMode?target:target+(s-target)*Math.exp(-(now-(prev??now))/150)
 prev=now
 const tau=story(s),T=(...args)=>track(tau,...args)
 const time=staticMode?4:(now-start)/1000
 introDone ||= target>.05 || time>=3
 const intro=introDone?3:time
 const I=(...args)=>track(intro,...args)
 if(lastTau===tau){requestAnimationFrame(frame);return}
 lastTau=staticMode || tau>20.2 ? tau:null
 $('header').style.opacity=I(.067,0,.13,1)
 show(hero,I(.12,0,.14,1)*T(3.6,1,3.95,0),T(3.6,0,4.6,-75))
 first(intro-.13)
 $('#hero p').style.opacity=I(.97,0,1.3,1)
 $('.actions .white').style.clipPath='inset(0 '+100*Math.pow(Math.min(1,Math.max(0,(1.13-intro)/.3)),3)+'% 0 0)'
 $('.actions button:last-child').style.opacity=I(1.17,0,1.3,1)
 function moment(i,el,resolve,on,off,end){
  if(tau<on)entered[i]=null
  else entered[i]??=time
  const age=staticMode?2:time-entered[i]
  show(el,tau<on?0:T(off,1,end,0),T(off,0,end,-55))
  if(tau>=on)resolve(age)
  return age
 }
 const age=moment(0,about,second,4.8,7,7.9)
 $('#about p').style.opacity=track(age,0,0,.35,1)
 moment(1,solution,third,14,15.75,16.45)
 const rise=T(19.3,0,20.2,.45,21.4,.85,22.6,1)
 board.style.opacity=T(19.3,0,20.4,1)
 board.inert=rise<.6
 board.style.transform=`translate(-50%,${62*(1-rise)}vh) perspective(calc(1400 * var(--u))) rotateX(${48*(1-rise)}deg)`
 if(render)render(time,intro,T,portrait.matches)
 requestAnimationFrame(frame)
}
addEventListener('resize',()=>lastTau=null)
reduced.addEventListener('change',()=>lastTau=null)
requestAnimationFrame(frame)


