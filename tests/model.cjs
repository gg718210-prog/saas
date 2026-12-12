const assert=require('node:assert/strict')
const test=require('node:test')
global.window=global
require('../engine.js')
require('../advisor.js')
const {initial,forecast,totals,islands}=GridEngine
test('Power conservation during overload and isolated outages',()=>{
 for(const auto of [true,false]){
  const s={...initial(),overload:true,auto}
  s.nodes[2].on=false
  s.links=s.links.filter(p=>!p.includes(6))
  assert.equal(islands(s).length,2)
  let energy=180*.71
  for(const r of forecast(s,168)){
   assert.ok(r.short>0)
   assert.ok(Math.abs((r.power+r.discharge+r.short)-(r.load+r.charge+r.excess))<1e-8)
   energy+=r.charge-r.discharge
   assert.ok(Math.abs(energy-r.stored)<1e-8)
   assert.ok(r.stored>=0&&r.stored<=r.capacity)
  }
 }
})
test('No power and no reserve produces no income or carbon benefit',()=>{
 const s=initial()
 s.nodes.forEach(n=>n.on=n.type===4)
 const m=totals(s,forecast(s))
 assert.equal(m.payback,null)
 assert.equal(m.carbon,0)
 assert.ok(m.deficit>0)
})
test('Local advisor recognizes both languages and offers a lower-deficit dispatch',()=>{
 const s={...initial(),overload:true,auto:false,demand:200}
 const option=gridAdvisor.optimize(s)
 assert.ok(option.deficit<option.baseline)
 assert.equal(gridAdvisor.classify('Что с зарядом батареи?'),0)
 assert.equal(gridAdvisor.classify('Weather forecast'),1)
 assert.equal(gridAdvisor.classify('How to reduce the deficit?'),5)
 assert.equal(s.auto,false)
})
test('Multi-site weather drives wind and solar, not fallback curves',async()=>{
 global.fetch=async()=>({ok:true,json:async()=>[0,1].map(()=>({hourly:{time:[Math.floor(Date.now()/3600000)*3600],temperature_2m:[25],shortwave_radiation:[500],wind_speed_80m:[15]}}))})
 const s=initial()
 await GridEngine.fetchWeather(s.nodes)
 const [r]=forecast(s)
 assert.equal(r.values[1],160)
 assert.equal(r.values[2],65)
})
