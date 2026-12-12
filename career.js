// Offline training uses its own economy. Guest balances cannot enter online rankings.
window.localLeague=(()=>{
 const key='ambrel-career-v1'
 function load(){
  try{return JSON.parse(localStorage.getItem(key))||null}catch{return null}
 }
 function initial(){
  return {id:0,company:'Helios',logo:'HG',color:'#f1ba5e',wind:1,solar:1,hydro:0,cities:1,energy:40,cash:12000,xp:0,
   upgrade:0,tech:0,weather:0,profit:0,green:0,served:0,demand:0,turns:0,auto:true,damaged:false}
 }
 function quote(){return 28+Math.round(5*Math.sin(Date.now()/300000))}
 const capacity=p=>500+p.tech*250
 function cost(p,cmd){return {solar:1800,wind:2600,hydro:4800,cities:3200,upgrade:1800*(1+p.upgrade),research:2200*(1+p.tech)}[cmd]}
 function available(p,cmd){
  return {solar:p.solar<10,wind:p.wind<10,hydro:p.tech>=1&&p.hydro<6,cities:p.cities<8,upgrade:p.upgrade<=p.tech&&p.upgrade<5,research:p.tech<4&&p.xp>=p.tech*100}[cmd]
 }
 function predict(p,weather,offset=0){
  const turn=p.turns+offset
  const factor=[1,.62,.32,.48,0][weather]*(weather>0&&weather<4&&p.tech>=3?1.3:1)
  const generation=Math.floor((p.wind*(34+Math.round(9*Math.sin(turn*1.7)))+p.solar*(22+Math.round(9*Math.cos(turn)))+p.hydro*52)*(1+.1*p.upgrade)*factor)
  const need=Math.ceil(p.cities*(42+(turn%4)*4+(weather===3?10:0))*(p.tech>=4?.9:1))
  return {generation,need}
 }
 // Four-shift lookahead. Evaluate demand coverage and net earnings for affordable investments.
 function advise(p){
  const choices=['wait','solar','wind','hydro','cities','upgrade'].filter(k=>k==='wait'||available(p,k)&&p.cash>=cost(p,k))
  return choices.map(k=>{
   const test={...p}
   if(k!=='wait')test[k]++
   let reserve=p.energy,net=0,short=0
   for(let i=0;i<4;i++){
    const {generation,need}=predict(test,i===0?p.weather:0,i)
    const served=Math.min(need,generation+reserve)
    reserve=Math.min(capacity(p),generation+reserve-served)
    short+=need-served
    net+=served*32-(need-served)*6-test.wind*85-test.solar*42-test.hydro*110-test.cities*55
   }
   return {k,short,net,score:net-short*80-(cost(p,k)||0)*.35}
  }).sort((a,b)=>b.score-a.score)[0]
 }
 function act(cmd,args={}){
  const p=load()||initial(),day=new Date().toISOString().slice(0,10),rate=quote()
  if(p.day!==day)Object.assign(p,{day,jobs:0,daily_mwh:0,claimed:false})
  if(cost(p,cmd)){
   if(!available(p,cmd))throw Error('locked')
   p.cash-=cost(p,cmd);p[cmd==='research'?'tech':cmd]++;p.xp+=15
  }else if(cmd==='brand'){
   Object.assign(p,{company:args.name,logo:args.logo,color:args.color})
  }else if(cmd==='auto')p.auto=!p.auto
  else if(cmd==='repair'){
   p.damaged=false;p.weather=0;p.cash=Math.max(0,p.cash-250)
  }else if(cmd==='shift'){
   if(Date.now()-p.played<3000)throw Error('cooldown')
   p.played=Date.now()
   p.weather=p.damaged?4:args.weather
   const {generation,need}=predict(p,p.weather)
   const reserve=Math.min(Math.max(0,need-generation),p.energy,p.auto?p.energy:args.qty)
   const used=Math.min(generation+reserve,need)
   p.energy=Math.min(capacity(p),p.energy+generation-used)
   const net=used*32-(need-used)*6-p.wind*85-p.solar*42-p.hydro*110-p.cities*55
   p.last={generation,need,reserve,used,net,shared:0}
   p.profit+=net;p.served+=used;p.green+=generation;p.demand+=need;p.cash=Math.max(0,p.cash+net)
   p.xp+=used===need?35:10;p.jobs++;p.turns++;p.daily_mwh+=used
   p.damaged=p.weather===4||p.weather===2&&p.tech<3
  }else if(cmd==='reward'){
   if(p.claimed||p.jobs<3||p.daily_mwh<100)throw Error('locked')
   p.claimed=true;p.cash+=1600;p.xp+=50
  }else if(cmd==='export'||cmd==='import'){
   if(!Number.isInteger(args.qty)||args.qty<1||args.qty>500)throw Error('quantity')
   const bought=cmd==='import'
   p.energy+=args.qty*(bought?1:-1);p.cash+=args.qty*(bought?-rate-4:rate-4)
  }else if(cmd!=='read')throw Error('login')
  if(p.cash<0||p.energy<0)throw Error('funds')
  if(p.energy>capacity(p))throw Error('limit')
  localStorage.setItem(key,JSON.stringify(p))
  return {me:p,quote:rate,players:[p],teams:[],offers:[],messages:[],contacts:[]}
 }
 return {act,cost,available,capacity,advise,predict}
})()
