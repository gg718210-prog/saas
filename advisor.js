// Multinomial Naive Bayes with character n-grams for English and Russian inflections.
// The classifier picks a calculation. All numeric answers come from the grid model.
window.gridAdvisor=(()=>{
 const examples=[
  ['battery storage capacity remaining energy reserve charge discharge','заряд запас батарея батареи накопитель хранение аккумулятора'],
  ['weather wind cloudy forecast solar sunshine tomorrow surplus','погода солнце прогноз ветер солнечная ветряки завтра избыток'],
  ['carbon footprint co2 emissions environment green reduction','экология углеродный след выбросы экономия co2'],
  ['costs money payback return revenue investment profit income price tariff roi','сколько стоит проект окупаемость расходы прибыль деньги тариф доход окупится'],
  ['failure island disconnected outage network links reconnect plant stopped','авария отключение сбой отказ подключить связи объекты линия сеть распалась'],
  ['balance deficit load demand power generation improve prevent shortage optimise optimize','нагрузка энергия генерация выработка дефицит баланс спрос оптимизация мощность снизить улучшить']
 ]
 function features(s){
  const words=s.toLowerCase().replaceAll('₂','2').match(/[\p{L}\d]+/gu)||[]
  return words.flatMap(w=>w.length<3?[]:[w,...Array.from({length:w.length-2},(_,i)=>w.slice(i,i+3))])
 }
 const vocab=new Set()
 const models=examples.map(samples=>{
  const counts=new Map(),tokens=features(samples.join(' '))
  for(const f of tokens){vocab.add(f);counts.set(f,(counts.get(f)||0)+1)}
  return {counts,n:tokens.length}
 })
 function classify(q){
  const words=features(q).filter(f=>vocab.has(f))
  if(words.length<2)return -1
  const scores=models.map(({counts,n})=>words.reduce((a,f)=>a+Math.log(((counts.get(f)||0)+1)/(n+vocab.size)),0))
  return scores.indexOf(Math.max(...scores))
 }
 // Search different reserve policies before recommending demand curtailment.
 function optimize(s){
  const cost=x=>GridEngine.totals(x,GridEngine.forecast(x)).deficit
  const baseline=cost(s)
  let best={deficit:baseline,demand:s.demand,reserve:s.reserve,auto:s.auto}
  if(baseline<.01)return null
  for(const demand of [s.demand,.95*s.demand,.9*s.demand,.85*s.demand]){
   for(const reserve of [s.reserve,Math.max(80,s.reserve),100]){
    const option={demand:Math.max(10,Math.round(demand)),reserve,auto:true}
    const deficit=cost({...s,...option})
    if(deficit<best.deficit-.01)best={...option,deficit}
    if(deficit<.01)break
   }
   if(best.deficit<.01)break
  }
  return best.deficit<baseline?{...best,baseline}:null
 }
 return {classify,optimize}
})()
