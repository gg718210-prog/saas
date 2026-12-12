// Power in MW, energy in MWh. Forecast samples start on the UTC hour.
window.GridEngine=(()=>{
 const hour=3600000, weather=new Map()
 const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
 const types=['wind','solar','hydro','battery','load']
 function initial(){
  const nodes=[
   ['Alta',0,160,63,12],['Lumen',1,130,38,-4],['Rhône',2,90,46,6],
   ['Atlas',3,180,51,10],['Metro',4,104,52,21],['Harbor',4,35,54,10]
  ].map(([name,type,size,lat,lon],i)=>({id:i+1,name,type,size,lat,lon,on:true}))
  return {nodes,links:[[1,4],[2,4],[3,4],[4,5],[4,6],[1,5],[3,6]],profile:{name:'',avatar:0,alerts:true},
   history:[],achievements:[],capital:160000000,tariff:75,expenses:1800000,factor:.4,reserve:71,demand:100,auto:true,overload:false}
 }
 function key(n){return n.lat+','+n.lon}
 async function fetchWeather(nodes){
  const wanted=[...new Map(nodes.filter(n=>n.type<2).map(n=>[key(n),n])).values()].filter(n=>Date.now()-(weather.get(key(n))?.stamp||0)>900000)
  if(!wanted.length)return
  const params=new URLSearchParams({latitude:wanted.map(n=>n.lat).join(','),longitude:wanted.map(n=>n.lon).join(','),
    hourly:'wind_speed_80m,shortwave_radiation,temperature_2m',wind_speed_unit:'ms',timeformat:'unixtime',forecast_days:8})
  const response=await fetch('https://api.open-meteo.com/v1/forecast?'+params,{signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('Weather')
  const rows=[await response.json()].flat()
  rows.forEach(({hourly},i)=>{if(hourly?.time?.length)weather.set(key(wanted[i]),{...hourly,stamp:Date.now()})})
 }
 function conditions(n,t){
  const row=weather.get(key(n)),i=row?.time.indexOf(Math.floor(t/hour)*3600)
  const h=t/hour+n.lon/15
  if(i>=0&&Date.now()-row.stamp<2*hour&&[row.wind_speed_80m[i],row.shortwave_radiation[i],row.temperature_2m[i]].every(Number.isFinite))
   return {wind:row.wind_speed_80m[i],sun:row.shortwave_radiation[i],temp:row.temperature_2m[i],real:true}
  return {wind:9+2.6*Math.sin(h*.41)+1.4*Math.cos(h*.23),sun:Math.max(0,800*Math.cos((h-12)*Math.PI/12)),temp:16,real:false}
 }
 function output(n,t){
  const h=t/hour+n.lon/15
  if(n.type===4)return n.size*(.8+.15*Math.cos((h-18)*Math.PI/12)+.05*Math.cos(h*1.6))
  if(n.type===3)return 0
  if(n.type===2)return n.size*.68
  const {wind,sun,temp}=conditions(n,t)
  const factor=n.type===0?(wind>=25?0:clamp((wind**3-27)/(12**3-27),0,1)):clamp(sun/1000*(1-.004*(temp-25)),0,1)
  return n.size*factor
 }
 // Redistribute within connected islands only. An offline node cannot relay power.
 function islands(s){
  const active=new Map(s.nodes.filter(n=>n.on).map(n=>[n.id,n]))
  const groups=[]
  while(active.size){
   const queue=[active.keys().next().value],group=[]
   while(queue.length){
    const id=queue.pop()
    if(!active.has(id))continue
    group.push(active.get(id));active.delete(id)
    for(const [a,b] of s.links){if(a===id)queue.push(b);if(b===id)queue.push(a)}
   }
   groups.push(group)
  }
  return groups
 }
 function forecast(s,count=24,live=false){
  const groups=islands(s).map(nodes=>{
   const capacity=nodes.reduce((v,n)=>v+(n.type===3?n.size:0),0)
   return {nodes,capacity,stored:capacity*s.reserve/100}
  })
  const start=Math.floor(Date.now()/hour)*hour
  return Array.from({length:count},(_,i)=>{
   const t=start+hour*i, values={},r={t,values,power:0,load:0,stored:0,capacity:0,discharge:0,charge:0,short:0,excess:0}
   for(const g of groups){
    let load=0,power=0
    for(const n of g.nodes){
     let v=output(n,t)
     if(live)v*=1+.012*Math.sin(Date.now()/4700+n.id)
     if(n.type===4){v*=s.demand/100*(s.overload?1.8:1);load+=v}
     else power+=v
     values[n.id]=v
    }
    const charge=s.auto?Math.max(0,Math.min(power-load,g.capacity-g.stored,g.capacity/4)):0
    const discharge=s.auto?Math.max(0,Math.min(load-power,g.stored,g.capacity/4)):0
    g.stored+=charge-discharge
    for(const n of g.nodes)if(n.type===3)values[n.id]=g.stored*n.size/g.capacity
    r.load+=load;r.power+=power;r.capacity+=g.capacity;r.stored+=g.stored;r.charge+=charge;r.discharge+=discharge
    r.short+=Math.max(0,load-power-discharge);r.excess+=Math.max(0,power-load-charge)
   }
   return r
  })
 }
 function totals(s,rows){
  const sum=k=>rows.reduce((v,r)=>v+r[k],0)
  const energy=sum('power'),delivered=sum('load')-sum('short')
  const annual=energy*8760/rows.length*s.tariff-s.expenses
  return {energy,annual,delivered,carbon:delivered*s.factor,payback:annual>0?s.capital/annual:null,deficit:sum('short')}
 }
 return {initial,types,conditions,fetchWeather,forecast,totals,islands,clamp}
})()

