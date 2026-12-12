(() => {
const modal=$('dialog'), view=$('#view')
const names=['Wind Park','Solar Park','Hydro Unit','Battery Hub']
const capacities=[12.5,24,18,40]
const icons=[5,6,7,2]
const tools=['Dashboard','Generation','Storage','Transmission','Settings']
const defaults={source:0,mw:0,reserve:71,load:100,assets:[],receipt:null}
let state={...defaults}, previous=false, draft, current, step=0
const guestKey='ambrel-simulator-v1'
let key=guestKey
function loadGrid(){
 state={...defaults}
 try {state={...defaults,...JSON.parse(localStorage.getItem(key))}} catch {}
}
loadGrid()
window.addEventListener('ambrel-user',event=>{
 const next=event.detail ? guestKey+':'+event.detail : guestKey
 if(next===key)return
 if(modal.open&&!view.querySelector('.auth'))modal.close()
 key=next
 previous=false
 draft=null
 loadGrid()
 update()
})
window.addEventListener("restore-plan",e=>{state={...defaults,...e.detail};try{localStorage.setItem(key,JSON.stringify(state))}catch{};update()})
const format=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'})
const profiles=[[.46,.38,.28,.52,.36],[.18,.24,.31,.26,.21],[.6,.6,.6,.6,.6]]
function model(config,prior=false){
 const base=prior?[30,44,72,48,36]:[86,58,36,24,14]
 const bars=base.map((value,i)=>{
  const energy=(id,mw)=>id===3?0:24*mw*profiles[id][prior?4-i:i]
  return value*19270/218+energy(config.source,config.mw)+config.assets.reduce((n,id)=>n+energy(id,capacities[id]),0)
 })
 const total=Math.round(bars.reduce((sum,v)=>sum+v,0))
 const capacity=config.assets.includes(3)?440:400
 const stored=Math.round(capacity*config.reserve/100)
 const peak=Math.round(1140*config.load/100)
 const payout=Math.max(0,Math.round((total-stored-15000*config.load/100)*534300/3986)/100)
 return {bars,total,capacity,stored,peak,payout}
}
function save(){
 window.dispatchEvent(new CustomEvent("ambrel-plan",{detail:state}))
 try{localStorage.setItem(key,JSON.stringify(state))}catch{}
 update()
}
const unit=i=>i===3?'MWh':'MW'
$('aside').innerHTML=tools.map((name,i)=>`<button data-action="${i?name:'summary'}" ${i?'':'aria-current="page"'}>${icon(i)}${name}</button>`).join('')
$('.tiles').innerHTML=names.map((name,i)=>`<button data-action="asset" data-id="${i}">${icon(icons[i])}<span>${name}<strong></strong></span></button>`).join('')
function update(){
 const {bars,total,stored,peak,payout}=model(state)
 const metrics=[format(total)+' <em>MWh</em>',format(stored)+' <em>MWh</em>',format(peak)+' <em>MW</em>',(total*12.45/19270).toFixed(2)+'K']
 document.querySelectorAll('.kpis strong').forEach((el,i)=>el.innerHTML=metrics[i])
 document.querySelectorAll('.tiles strong').forEach((el,i)=>{
  el.textContent=(state.assets.includes(i)?'✓ ':'')+capacities[i].toFixed(1)+' '+unit(i)
 })
 $('.payout strong').textContent=money(payout)
 $('.payout button').textContent=state.receipt?'View receipt →':'Request Payment →'
 const series=previous?model(state,true).bars:bars
 const max=Math.max(19270*100/218,...series)
 document.querySelectorAll('.chart div').forEach((el,i)=>{
  el.style.height=series[i]/max*100+'%'
  el.title=format(series[i])+' MWh'
 })
 $('.chart').ariaLabel=series.map(format).join(', ')+' MWh'
 $('.period').textContent=(previous?'Apr 7–12':'Apr 12–17')+' ⇄'
 $('.dates').innerHTML=Array.from({length:6},(_,i)=>'<span>Apr '+(i+(previous?7:12))+'</span>').join('')
}
function action(id,label,cls='primary'){
 return `<button class="${cls}" data-action="${id}">${label}</button>`
}
function page(label,title,body,buttons=''){
 view.innerHTML=`<div class="kicker">${label}</div><h2 tabindex="-1" id="modal-title">${title}</h2>${body}<div class="controls">${buttons}</div>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
 $('#modal-title').focus({preventScroll:true})
}
function slider(label,field,value,min,max,suffix){
 return `<label class="range">${label}<output>${value} ${suffix}</output><input type="range" min="${min}" max="${max}" value="${value}" name="${field}" data-unit="${suffix}"></label>`
}
function choices(items,active){
 return '<div class="choices">'+items.map((name,i)=>`<button data-action="select" data-id="${i}" aria-pressed="${active===i}">${name}</button>`).join('')+'</div>'
}
function menu(list){
 return list.map(([id,text,i])=>action(id,icon(i)+text+'<span>→</span>','option')).join('')
}
function summary(config){
 const m=model(config)
 return `<div class="stats"><div>Output<b>${format(m.total)} MWh</b></div><div>Stored<b>${m.stored} MWh</b></div><div>Peak load<b>${format(m.peak)} MW</b></div><div>Est. payout<b>${money(m.payout)}</b></div></div>`
}
function forecast(){
 const m=model(draft), base=model(state)
 const delta=m.total-base.total
 const line=values=>values.map((v,i)=>[i*85+5,95-v/Math.max(...m.bars,...base.bars)*85].join(',')).join(' ')
 let data={
  Storage:['Energy in reserve',m.stored+' / '+m.capacity+' MWh'],
  Transmission:['Peak demand',format(m.peak)+' MW'],
  asset:['Battery capacity',m.capacity+' MWh']
 }[current]
 if(!data||current==='asset'&&m.capacity===base.capacity)data=['5-day output',format(m.total)+' MWh']
 $('#forecast').innerHTML=`<div>${data[0]}<strong>${data[1]}</strong></div>
 ${['Storage','Transmission'].includes(current)||m.capacity!==base.capacity?
 '<meter min="0" max="'+(current==='Transmission'?1482:m.capacity)+'" value="'+(current==='Transmission'?m.peak:m.stored)+'"></meter>':
 `<svg viewBox="0 0 350 100" aria-hidden="true"><polyline stroke="#ffffff55" stroke-dasharray="4 4" points="${line(base.bars)}"/><polyline stroke="#e7bd64" points="${line(m.bars)}"/></svg>`}
 <div>${delta?(delta>0?'+':'')+format(delta)+' MWh':'Estimated payout'}<span>${money(m.payout)}</span></div>`
}
function configure(id){
 current=id
 const generation=id==='setup'||id==='Generation'
 const control=generation?choices(['Wind','Solar','Hydro'],draft.source)+slider('New capacity','mw',draft.mw,0,500,'MW'):
 id==='Storage'?slider('Reserve target','reserve',draft.reserve,0,100,'%'):slider('Demand vs. baseline','load',draft.load,70,130,'%')
 page('Grid simulator',id==='setup'?'Build your grid':id,control+'<div id="forecast" aria-live="polite"></div><p>'+(generation?'Choose a source and adjust its capacity to see five days of projected output.':id==='Storage'?'Storing more energy leaves less available for sale.':'Adjust demand to see how much energy remains for sale.')+'</p>',action('commit',id==='setup'?'Create simulation':'Apply changes'))
 forecast()
}
function tour(){
 const slides=[
 ['Generate power','Choose a source to see how weather changes production over five days.',choices(['Wind','Solar','Hydro'],draft.source)],
 ['Store energy','Set the share of battery capacity you want to keep in reserve.',slider('Reserve target','reserve',draft.reserve,0,100,'%')],
 ['Balance demand','Adjust demand to see how consumption affects the estimated payout.',slider('Demand','load',draft.load,70,130,'%')]
 ]
 const [title,copy,control]=slides[step]
 current=['Generation','Storage','Transmission'][step]
 page('Interactive demo  /  '+(step+1)+' of 3',title,'<p>'+copy+'</p>'+control+'<div id="forecast" aria-live="polite"></div>',(step?action('back','Back','secondary'):'')+action(step===2?'commit':'next',step===2?'Apply to dashboard':'Next →'))
 forecast()
}
function quote(){
 const cost=49+draft.size*2,yearly=draft.source===1
 $('#forecast').innerHTML=`<div>Estimated subscription<strong>${money(yearly?cost*12*.8:cost)}</strong></div><div>${yearly?'Per year · 20% off':'Per month'}<span>Illustrative pricing</span></div>`
}
function pricing(){
 page('Pricing simulator','Estimate your plan',choices(['Monthly','Annual −20%'],draft.source)+slider('Managed capacity','size',draft.size,1,500,'MW')+'<div id="forecast" aria-live="polite"></div><p>$49 per month plus $2 per managed MW. This estimate does not start a subscription.</p>',action('usePrice','Try this capacity →'))
 quote()
}

let flow
view.addEventListener('input',e=>{
 const input=e.target
 if(input.type!=='range')return
 draft[input.name]=Number(input.value)
 input.previousElementSibling.textContent=input.value+' '+input.dataset.unit
 if(flow==='price')quote()
 else forecast()
})
function download(){
 const m=model(state)
 const rows=['Day,Output (MWh),Stored (MWh),Peak load (MW),Estimated payout (USD)',...m.bars.map((v,i)=>['Apr '+(12+i),v.toFixed(2),'','',''].join(',')),['Total',m.total,m.stored,m.peak,m.payout].join(',')]
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([rows.join('\r\n')],{type:'text/csv'}))
 link.download='ambrel-grid.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 const {go,action:id}=btn.dataset
 const index=Number(btn.dataset.id)
 if(go!==undefined){scrollTo(0,Number(go)*innerHeight*.22);return}
 switch(id){
 case 'features':
  page('Features','Explore the grid',menu([['Generation','Plan generation',1],['Storage','Manage battery reserves',2],['Transmission','Balance demand',3],['Settings','Simulation settings',4],['price','Estimate pricing',6]]),action('summary','Network overview'))
  break
 case 'summary':
  page('Apr 12–17  /  Simulation','Network overview',summary(state),action('export','Export CSV','secondary')+action('board','Dashboard →'))
  break
 case 'export':download();break
 case 'price':flow=id;draft={source:0,size:state.mw||50};pricing();break
 case 'usePrice':flow='setup';draft={...state,mw:draft.size};configure(flow);break
 case 'demo':flow=id;step=0;draft={...state,mw:state.mw||120};tour();break
 case 'next':step++;tour();break
 case 'back':step--;tour();break
 case 'select':
  draft.source=index
  view.querySelectorAll('[aria-pressed]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
  if(flow==='price')quote()
  else forecast()
  break
 case 'setup':case 'Generation':case 'Storage':case 'Transmission':
  flow=id;draft={...state}
  if(id==='setup'&&!draft.mw)draft.mw=50
  configure(id);break
 case 'asset':{
  flow=current=id
  const remove=state.assets.includes(index)
  draft={...state,assets:remove?state.assets.filter(i=>i!==index):[...state.assets,index]}
  page('Renewable opportunities',names[index],`<p>${remove?'Disconnect':'Connect'} ${capacities[index]} ${unit(index)} of ${index===3?'storage':'generation'} capacity in your simulation.</p><div id="forecast"></div>`,action('commit',remove?'Disconnect':'Connect to grid'))
  forecast();break
 }
 case 'period':previous=!previous;update();break
 case 'Settings':
  page('Settings','Your simulation','<p>Changes are stored in this browser when local storage is available. Export your five-day forecast or restore the original network.</p>',action('reset','Reset…','secondary')+action('export','Export CSV'))
  break
 case 'reset':page('Settings','Reset simulation?','<p>This removes your local changes and the simulated payment receipt.</p>',action('Settings','Cancel','secondary')+action('restore','Reset simulation'));break
 case 'restore':draft={...defaults}
 // Both restoring and applying changes refresh the same dashboard.
 case 'commit':
  state={...draft,receipt:null};previous=false;save()
  modal.close();scrollTo(0,innerHeight*3.96);break
 case 'board':modal.close();scrollTo(0,innerHeight*3.96);break
 case 'payment':{
  const payout=model(state).payout
  if(state.receipt)page('Simulation only','Payment receipt','<p>'+money(payout)+' · '+new Date(state.receipt).toLocaleString('en-US')+'</p><p>No funds were transferred.</p>',action('export','Export report'))
  else page('Simulation only','Request payment',summary(state),payout?action('confirm','Simulate '+money(payout)):'No surplus available')
  break
 }
 case 'confirm':state.receipt=Date.now();save();$('.payout button').click();break
 }
})
update()
})()

