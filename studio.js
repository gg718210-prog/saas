(()=>{
const root=$('#studio'),E=GridEngine,t=(en,ru)=>window.ru?ru:en
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const num=(n,d=1)=>Number(n).toLocaleString(ru?'ru-RU':'en-US',{maximumFractionDigits:d})
const money=n=>'$'+num(n,0), mw=t('MW','МВт'),mwh=t('MWh','МВт·ч')
const types=t(['Wind','Solar','Hydro','Battery','Consumer'],['ВЭС','СЭС','ГЭС','Батарея','Потребитель'])
const tabs=t(['Overview','Network','3D builder','Scenarios','Economics','Assistant','Activity','Profile'],['Обзор','Карта сети','3D-конструктор','Сценарии','Экономика','Ассистент','Журнал','Профиль'])
const symbols=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M12 2a10 10 0 1 0 .01 0M2 12h20M12 2q-9 10 0 20 9-10 0-20','M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10','M2 12h5l4-9 3 18 4-9h4','M3 20h18M5 16v-4m6 4V8m6 8V4','M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10z','M3 12a9 9 0 1 0 3-7L3 8M3 3v5h5M12 7v5l4 2','M12 3a4 4 0 1 0 .01 0M4 21a8 8 0 0 1 16 0']
tabs.push(t("Grid League","Энерголига"))
symbols.push("M6 3h12v5a6 6 0 0 1-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 2v6m-5 1h10")
const icon=i=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${symbols[i]}"/></svg>`
const button=(a,label,cls='')=>`<button data-do="${a}" class="${cls}">${label}</button>`
const field=(key,label,value,min=0,max=1000000,step='any')=>`<label>${label}<input required type="number" name="${key}" value="${Number(value)}" min="${min}" max="${max}" step="${step}"></label>`
const card=(title,body,cls='')=>`<div class="panel ${cls}"><h3>${title}</h3>${body}</div>`
const stat=(label,value,unit='')=>`<div class="stat"><span>${label}</span><strong>${value} <em>${unit}</em></strong></div>`
const split=(a,b)=>`<div class="split">${a}${b}</div>`
const select=(key,values,id)=>`<select name="${key}">${values.map(([k,v])=>`<option value="${Number(k)}" ${Number(k)===id?'selected':''}>${esc(v)}</option>`).join('')}</select>`
const avatars=['☀','◈','✦','☾','❄','✺']
function photoOf(p){
 return typeof p.photo==='string' && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(p.photo)?p.photo:''
}
function avatarIcon(p){
 return photoOf(p)?`<img alt="" src="${p.photo}">`:avatars[p.avatar]||avatars[0]
}
let state,tab=0,mode='globe',selected=1,scene,loc,period=24,cloud='local',uid='',weatherStatus='',toastTimer,answer='',lastAlert='',editing=false,refreshCurve
const node=()=>state.nodes.find(n=>n.id===selected)||state.nodes[0]
const reports={local:t('Guest · Local','Гость · Локально'),sync:t('Saving…','Синхронизация…'),cloud:t('Cloud saved','В облаке'),offline:t('Offline · Retry','Нет связи · Повторить'),storage:t('Storage full','Нет места'),conflict:t('Conflict · Review','Конфликт версий')}
function notify(msg){
 if(!state.profile.alerts)return
 const el=$('#notice')
 el.textContent=msg;el.classList.add('visible')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3800)
}
const store=gridStorage(data=>{
 if(!Array.isArray(data?.nodes)||!data.nodes.length)return
 state=data
 if(!state.nodes.some(n=>n.id===selected))selected=state.nodes[0].id
 if(state.plan)window.dispatchEvent(new CustomEvent('restore-plan',{detail:state.plan}))
 if(!root.hidden&&tab!==8){render();weather()}
},status=>{
 cloud=status
 if($('#cloud'))$('#cloud').textContent=reports[cloud]
})
store.login()
window.addEventListener('ambrel-user',e=>{
 const id=e.detail||''
 if(uid===id)return
 window.gridAccent=null;uid=id;answer='';lastAlert='';tab=0;loc=null;editing=false;selected=1
 if(!uid)close()
 store.login(id)
 if(!root.hidden&&$("#league"))render()
})
window.addEventListener('ambrel-plan',e=>{
 state.plan=structuredClone(e.detail)
 log(t('Landing simulation updated','Изменён расчёт на главной'))
 store.save(state)
})
function log(text){
 state.history.unshift({text,at:Date.now()});state.history=state.history.slice(0,120)
}
const awards=t(['First change','All five technologies','24 hours without a deficit','Resilience test','Positive return'],['Первое изменение','Все пять типов объектов','Сутки без дефицита','Тест устойчивости','Положительная прибыль'])
function commit(text,kind=''){
 log(text)
 const rows=E.forecast(state),tot=E.totals(state,rows)
 const wins=[true,new Set(state.nodes.map(n=>n.type)).size===5,tot.delivered>0&&tot.deficit<.01,kind==='fault',kind==='cost'&&tot.annual>0]
 let award
 wins.forEach((v,i)=>{if(v&&!state.achievements.includes(i)){state.achievements.push(i);award=awards[i]}})
 store.save(state);answer=''
 render()
 notify(award?text+' · ✦ '+award:text)
}
async function weather(){
 const current=state
 weatherStatus=t('Updating…','Обновление…')
 try{await E.fetchWeather(current.nodes)}catch{}
 if(current!==state||root.hidden)return
 const sites=state.nodes.filter(n=>n.type<2)
 const real=sites.filter(n=>E.conditions(n,Date.now()).real)
 weatherStatus=!sites.length?t('No wind or solar sites','Нет ВЭС и СЭС'):real.length===sites.length?'Open-Meteo':real.length?t('Mixed data','Частично модель'):t('Model weather','Модельная погода')
 if($('#wx'))$('#wx').innerHTML=weatherView()
 if($('#source'))$('#source').textContent=weatherStatus
 if(tab===0){chart();tick()}
}
function weatherView(){
 return state.nodes.filter(n=>n.type<2).map(n=>{
  const w=E.conditions(n,Date.now())
  return split(`<div>${esc(n.name)}<small>${num(n.lat)}°, ${num(n.lon)}° · ${w.real?'Open-Meteo':t('Model','Модель')}</small></div>`,`<div>${num(w.temp)} °C<small>${n.type===0?num(w.wind)+t(' m/s',' м/с'):num(w.sun)+t(' W/m²',' Вт/м²')}</small></div>`)
 }).join('')||t('Add wind or solar on the map.','Добавьте ВЭС или СЭС на карте.')
}
function warning(r){
 return [r.short>.01?t('Unserved load','Дефицит')+' '+num(r.short)+' '+mw:'',r.capacity&&r.stored/r.capacity<.2?t('Low charge','Низкий заряд'):'',E.islands(state).length>1?t('Grid split','Сеть разделена'):'',state.nodes.some(n=>!n.on)?t('Equipment offline','Есть отключения'):''].filter(Boolean).join(' · ')
}
function tick(){
 if(root.hidden||document.hidden||tab===8)return
 const r=E.forecast(state,1,true)[0],msg=warning(r)
 const warningKey=msg.replace(/[\d.,]+/g,'')
 if(msg&&warningKey!==lastAlert)notify(msg)
 lastAlert=warningKey
 if($('#health')){
  $('#health').textContent=msg||t('Balanced','Баланс в норме')
  $('#health').classList.toggle('warn',!!msg)
 }
 if(!$('#metrics'))return
 refreshCurve?.(r)
 const tot=E.totals(state,E.forecast(state))
 $('#metrics').innerHTML=stat(t('Generation','Генерация'),num(r.power),mw)+stat(t('Demand','Нагрузка'),num(r.load),mw)+stat(t('End of hour','Заряд к концу часа'),num(r.stored),mwh)+stat(t('CO₂ avoided · 24 h','Экономия CO₂ · 24 ч'),num(tot.carbon),t('t','т'))
 $('#clock').textContent=new Date().toLocaleTimeString()
}
function chart(){
 const el=$('#plot')
 if(!el)return
 const rows=E.forecast(state,period),w=660,h=245
 rows[0]=E.forecast(state,1,true)[0]
 const x=d3.scaleLinear([0,period-1],[46,w-14]),y=d3.scaleLinear([0,Math.max(1,...rows.flatMap(r=>[r.load,r.power]))],[202,14]).nice()
 const curve=k=>d3.line().x((r,i)=>x(i)).y(r=>y(r[k])).curve(d3.curveMonotoneX)(rows)
 const date=r=>new Date(r.t).toLocaleString(ru?'ru':'en-GB',period===24?{hour:'2-digit',minute:'2-digit'}:{day:'2-digit',month:'short',hour:'2-digit'})
 el.innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${t('Power forecast','Прогноз мощности')}"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#f8c770" stop-opacity=".22"/><stop offset="1" stop-color="#f8c770" stop-opacity="0"/></linearGradient></defs>
 ${y.ticks(4).map(n=>`<path d="M44 ${y(n)}H650" stroke="#ffffff16"/><text x="0" y="${y(n)+4}">${n}</text>`).join('')}
 <path fill="url(#area)" d="${curve('power')} L646 202H46Z"/>
 ${['load','power'].map((k,i)=>`<path class="trace" fill="none" stroke="${i?'#edbf6a':'#8fc5ca'}" stroke-width="2.6" d="${curve(k)}"/>`).join('')}
 ${[0,1,2,3,4].map(i=>{const j=Math.round(i*(period-1)/4);return `<text x="${x(j)}" y="231" text-anchor="${i===0?'start':i===4?'end':'middle'}">${date(rows[j])}</text>`}).join('')}
 <path id="cursor" stroke="#ffffff66" stroke-dasharray="4 4"/></svg>
 <input aria-label="${t('Forecast hour','Час прогноза')}" type="range" min="0" max="${period-1}" value="0"><div id="reading"></div>`
 const read=i=>{
  const r=rows[i]
  $('#cursor').setAttribute('d',`M${x(i)} 10V202`)
  $('#reading').textContent=date(r)+'   ·   '+num(r.power)+' / '+num(r.load)+' '+mw+'   ·   '+t('Deficit ','Дефицит ')+num(r.short)+' '+mw
 }
 el.querySelector('input').oninput=e=>read(+e.target.value)
 el.querySelector('svg').onpointermove=e=>{
  const rect=e.currentTarget.getBoundingClientRect()
  const i=E.clamp(Math.round(x.invert((e.clientX-rect.left)*w/rect.width)),0,period-1)
  el.querySelector('input').value=i;read(i)
 }
 read(0)
 refreshCurve=r=>{
  if(rows[0].t!==r.t){chart();return}
  rows[0]=r
  const traces=el.querySelectorAll('.trace')
  traces[0].setAttribute('d',curve('load'))
  traces[1].setAttribute('d',curve('power'))
  el.querySelector('path[fill="url(#area)"]').setAttribute('d',curve('power')+' L646 202H46Z')
  read(+el.querySelector('input').value)
 }
}
function overview(){
 return `<div class="simline">${t('Live simulation','Симуляция в реальном времени')} · <span id="clock"></span></div><div class="stats4" id="metrics"></div>
 <div class="twocol">${card(split(t('Forecast','Прогноз')+' · '+mw,`<div class="segments">${[24,72,168].map(h=>button('period'+h,h/24+t('D','д'),period===h?'chosen':'')).join('')}</div>`),
 `<div class="legend">● ${t('Generation','Генерация')} <span>● ${t('Demand','Спрос')}</span></div><div id="plot"></div>`)}
 ${card(split(t('Network','Сеть'),button('tab1',t('Explore ↗','Открыть ↗'))),'<canvas id="scene"></canvas>','mini')}</div>
 <div class="twocol">${card(split(t('Site weather','Погода'),button('weather','↻ '+t('Refresh','Обновить'))),'<div id="wx" class="rows">'+weatherView()+'</div>')}
 ${card(t('Recent events','Последние события'),history(3)+button('tab6',t('All events →','Весь журнал →')))}</div>`
}
function network(){
 const n=node(),build=tab===2,newNode=!!loc
 const list=state.nodes.map(a=>[a.id,a.name+' · '+types[a.type]])
 const r=E.forecast(state,1)[0]
 const point=loc||[n.lon,n.lat]
 const links=state.nodes.filter(a=>a!==n).map(a=>{
  const connected=state.links.some(pair=>pair.includes(a.id)&&pair.includes(n.id))
  return split(esc(a.name),button('link'+a.id,connected?t('Disconnect','Разъединить'):t('Connect','Соединить'),connected?'chosen':''))
 }).join('')
 return `<div class="twocol network">${card(split(build?t('Topology','Топология'):`<div class="segments">${button('globe',t('Globe','Глобус'),mode==='globe'?'chosen':'')}${button('map',t('Map','Карта'),mode==='map'?'chosen':'')}</div>`,
 '<div>'+button('out','−')+button('center','◎')+button('in','+')+'</div>'),
 `<canvas id="scene"></canvas><p>${build?t('Drag a node to move it. Drag the background to rotate. Select a node to edit links.','Перетаскивайте объекты. Вращайте сцену за фон. Выберите узел для изменения связей.'):t('Drag to rotate or pan. Click an empty location to add a site.','Перетащите для поворота или сдвига. Нажмите на свободную точку, чтобы добавить объект.')}</p>`)}
 ${card(split(newNode?t('New site','Новый объект'):t('Site','Объект'),button(newNode?'cancel':'new',newNode?t('Cancel','Отмена'):t('+ Add','+ Добавить'))),
 `<div class="editor">${newNode?'':'<label>'+t('Selected site','Выбранный объект')+select('node',list,n.id)+'</label>'}
 ${build&&!newNode&&!editing?`<p>${num(r.values[n.id]||0)} ${n.type===3?mwh:mw} · ${n.on?t('Online','В сети'):t('Offline','Отключено')}</p>
 ${button('edit',t('Edit site','Свойства'))}<h4>${t('Power lines','Линии передачи')}</h4><div class="rows">${links}</div>`:
 `<form id="site"><label>${t('Name','Название')}<input name="name" required maxlength="20" pattern=".*\\S.*" value="${newNode?'':esc(n.name)}"></label>
 <label>${t('Technology','Тип')}${select('type',types.map((v,i)=>[i,v]),newNode?0:n.type)}</label>
 ${field('size',t('Capacity, MW · batteries in MWh','Мощность, МВт · батареи в МВт·ч'),newNode?50:n.size,.1,5000)}
 <div class="pair">${field('lat',t('Latitude','Широта'),+point[1].toFixed(3),-85,85)}${field('lon',t('Longitude','Долгота'),+point[0].toFixed(3),-180,180)}</div>
 ${newNode?'<label>'+t('Connect to','Соединить с')+select('parent',list,n.id)+'</label>':''}
 <button class="accent">${newNode?t('Add site','Добавить'):t('Save','Сохранить')}</button></form>
 ${!newNode&&state.nodes.length>1?button('remove',t('Remove site','Удалить объект'),'danger'):''}`}
 </div>`)}</div>`
}

function scenarios(){
 const r=E.forecast(state,1)[0]
 return '<div class="twocol">'+card(t('Dispatch','Управление сетью'),`
 <form id="dispatch">${field('reserve',t('Initial battery charge, %','Начальный заряд, %'),state.reserve,0,100)}
 ${field('demand',t('Demand, %','Спрос, %'),state.demand,10,250)}
 <label class="check"><input type="checkbox" name="auto" ${state.auto?'checked':''}>${t('Balance with batteries','Автобалансировка батареями')}</label>
 <button class="accent">${t('Run simulation','Пересчитать')}</button></form>
 <div class="bar">${button('overload',state.overload?t('End overload','Снять перегрузку'):t('Overload ×1.8','Перегрузка ×1,8'))}${button('repair',t('Restore network','Включить всё'))}</div>
 <p>${t('The model pools power in each connected group. Batteries charge or discharge at up to 25% capacity per hour.','Энергия перераспределяется внутри связанных групп. За час батарея отдаёт или принимает до 25% ёмкости.')}</p>
 <div class="pair">${stat(t('Discharge','Отдача'),num(r.discharge),mw)}${stat(t('Deficit','Дефицит'),num(r.short),mw)}</div>`)+
 card(t('Simulate outages','Отключение узлов'),'<div class="rows">'+state.nodes.map(n=>split(esc(n.name)+' · '+num(r.values[n.id]||0)+' '+(n.type===3?mwh:mw),button('toggle'+n.id,n.on?t('Disable','Отключить'):t('Restore','Включить'),n.on?'':'chosen'))).join('')+'</div>')+'</div>'
}
function economics(){
 const m=E.totals(state,E.forecast(state,168))
 return '<div class="twocol">'+card(t('Project inputs','Параметры проекта'),`<form id="finance">
 ${field('capital',t('Equipment and installation, USD','Оборудование и монтаж, USD'),state.capital,0,1e12)}
 ${field('tariff',t('Sale price, USD/MWh','Цена продажи, USD/МВт·ч'),state.tariff,0,1e6)}
 ${field('expenses',t('Annual operating costs, USD','Годовые расходы, USD'),state.expenses,0,1e12)}
 ${field('factor',t('Displaced emissions, t CO₂/MWh','Замещённые выбросы, т CO₂/МВт·ч'),state.factor,0,5)}
 <button class="accent">${t('Calculate','Рассчитать')}</button></form>`)+card(t('Estimated return','Оценка окупаемости'),
 stat(t('Annual net income','Годовой доход после расходов'),money(m.annual))+stat(t('Simple payback','Срок окупаемости'),m.payback===null?'—':num(m.payback),m.payback===null?t('No profit','Нет прибыли'):t('years','лет'))+
 stat(t('Avoided CO₂ · 7 days','Экономия CO₂ · 7 дней'),num(m.carbon),t('t','т'))+
 '<p>'+t('Annual estimate extrapolates 7 days of generation at a fixed sale price, less operating costs. CO₂ uses only energy delivered to consumers.','За основу взята выработка за 7 дней. Доход рассчитан по фиксированной цене за вычетом расходов. Для CO₂ учитывается только энергия, доставленная потребителям.')+'</p>')+'</div>'
}
function history(limit=120){
 return '<div class="rows">'+(state.history.slice(0,limit).map(entry=>split(esc(entry.text),'<small>'+new Date(entry.at).toLocaleString(ru?'ru':'en-GB')+'</small>')).join('')||'<p>'+t('Changes and calculations will appear here.','Здесь появятся изменения сети и расчёты.')+'</p>')+'</div>'
}
function activity(){
 return '<div class="twocol">'+card(t('Operations','Операции'),history())+card(t('Achievements','Достижения'),'<div class="rows">'+awards.map((a,i)=>split(a,state.achievements.includes(i)?'✦':'○')).join('')+'</div>')+'</div>'
}
function mountPhotoEditor(profile){
 const form=$('#personal'),box=$('#photo-editor'),file=$('#photo-file'),preview=$('#photo-preview')
 const crop=$('#photo-crop'),ctx=crop.getContext('2d'),zoom=$('#photo-tools input')
 const remove=$('#photo-remove'),message=$('#photo-message'),save=form.querySelector('.accent')
 let stored=photoOf(profile),source=null,x=0,y=0,drag=null,request=0
 function refresh(){
  const custom=!!(stored||source)
  $('#photo-default').hidden=custom
  remove.hidden=!custom
  preview.hidden=!!source
  crop.hidden=$('#photo-tools').hidden=!source
  if(!custom)preview.textContent=avatars[form.elements.avatar.value]
 }
 function draw(){
  if(!source)return
  const scale=crop.width*Number(zoom.value)/Math.min(source.width,source.height)
  const w=source.width*scale,h=source.height*scale
  const dx=Math.max(0,(w-crop.width)/2),dy=Math.max(0,(h-crop.height)/2)
  x=E.clamp(x,-dx,dx);y=E.clamp(y,-dy,dy)
  ctx.clearRect(0,0,crop.width,crop.height)
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(source,x-dx,y-dy,w,h)
 }
 function invalid(){
  message.textContent=t('Cannot read this image. Try JPEG, PNG or WebP.','Не удалось открыть изображение. Попробуйте JPEG, PNG или WebP.')
 }
 async function load(blob){
  if(!blob)return
  const tag=++request
  save.disabled=false
  if(blob.size>20*1024*1024){
   message.textContent=t('Choose an image under 20 MB.','Выберите файл до 20 МБ.')
   return
  }
  const url=URL.createObjectURL(blob)
  save.disabled=true
  message.textContent=t('Loading…','Загрузка…')
  try{
   const img=new Image()
   img.src=url
   await img.decode()
   if(tag!==request||!form.isConnected)return
   if(!img.naturalWidth||!img.naturalHeight)throw Error()
   // Freeze animated images and discard the original file's metadata.
   const frame=document.createElement('canvas')
   const ratio=Math.min(1,2048/Math.min(img.naturalWidth,img.naturalHeight),4096/Math.max(img.naturalWidth,img.naturalHeight))
   frame.width=Math.max(1,Math.round(img.naturalWidth*ratio))
   frame.height=Math.max(1,Math.round(img.naturalHeight*ratio))
   const c=frame.getContext('2d')
   c.drawImage(img,0,0,frame.width,frame.height)
   c.getImageData(0,0,1,1)
   source=frame;x=y=0;zoom.value=1;drag=null
   draw();refresh();message.textContent=''
  }catch{if(tag===request)invalid()}
  finally{URL.revokeObjectURL(url);if(tag===request)save.disabled=false}
 }
 file.onchange=()=>{load(file.files[0]);file.value=''}
 box.ondragover=e=>{e.preventDefault();box.classList.add('over')}
 box.ondragleave=()=>box.classList.remove('over')
 box.ondrop=e=>{e.preventDefault();box.classList.remove('over');load(e.dataTransfer.files[0])}
 remove.onclick=()=>{
  request++;source=null;stored='';save.disabled=false;message.textContent=''
  refresh()
 }
 form.elements.avatar.onchange=refresh
 zoom.oninput=()=>{draw()}
 crop.onpointerdown=e=>{
  crop.setPointerCapture(e.pointerId)
  drag={x,y,left:e.clientX,top:e.clientY}
 }
 crop.onpointermove=e=>{
  if(!drag)return
  const k=crop.width/crop.clientWidth
  x=drag.x+(e.clientX-drag.left)*k;y=drag.y+(e.clientY-drag.top)*k;draw()
 }
 crop.onlostpointercapture=()=>drag=null
 crop.onkeydown=e=>{
  const delta={ArrowUp:[0,-6],ArrowDown:[0,6],ArrowLeft:[-6,0],ArrowRight:[6,0]}[e.key]
  if(delta){e.preventDefault();x+=delta[0];y+=delta[1];draw()}
 }
 form.readPhoto=()=>{
  if(save.disabled)return null
  if(!source)return stored
  // Keep the entire workspace below the existing 256 KiB database limit.
  for(const quality of [.91,.78,.58,.35]){
   let data=crop.toDataURL('image/webp',quality)
   if(!data.startsWith('data:image/webp;'))data=crop.toDataURL('image/jpeg',quality)
   if(data.length<=110000&&/^data:image\/(webp|jpeg);/.test(data))return data
  }
  invalid();return null
 }
}
function profile(){
 const p=state.profile
 return '<div class="twocol">'+card(t('Personal settings','Личные настройки'),`<form id="personal">
 <label>${t('Display name','Имя')}<input name="name" maxlength="32" value="${esc(p.name)}"></label>
 <div id="photo-editor">
  <div class="photo-row">
   <div id="photo-preview">${avatarIcon(p)}</div>
   <canvas hidden width="320" height="320" id="photo-crop" tabindex="0" aria-label="${t('Move photo with arrow keys','Сдвиг фото стрелками')}"></canvas>
   <div><label class="photo-pick">${t('Upload photo','Загрузить фото')}<input id="photo-file" type="file" accept="image/*"></label>
    <button type="button" id="photo-remove" ${photoOf(p)?'':'hidden'}>${t('Remove photo','Убрать фото')}</button>
    <small>${t('Choose or drop an image · up to 20 MB','Выберите или перетащите фото до 20 МБ')}</small>
   </div>
  </div>
  <div id="photo-tools" hidden><label>${t('Zoom','Масштаб')}<input type="range" min="1" max="4" step=".01" value="1"></label>
   <small>${t('Drag to reposition, then save your profile.','Сдвиньте фото в круге и сохраните профиль.')}</small></div>
  <div id="photo-message" role="status"></div>
  <label id="photo-default" ${photoOf(p)?'hidden':''}>${t('Avatar','Аватар')}${select('avatar',avatars.map((v,i)=>[i,v]),p.avatar)}</label>
 </div>
 <label class="check"><input type="checkbox" name="alerts" ${p.alerts?'checked':''}>${t('In-app notifications','Уведомления в кабинете')}</label>
 <button class="accent">${t('Save profile','Сохранить профиль')}</button></form>`)+
 card(t('Account and data','Аккаунт и данные'),`<p>${uid?esc(window.ambrelEmail):t('Guest data stays on this device. Sign in to open a separate cloud workspace.','Гостевые данные остаются на устройстве. После входа откроется отдельный облачный кабинет.')}</p>
 ${button('auth',uid?t('Manage account','Управление аккаунтом'):t('Sign in or register','Войти или зарегистрироваться'))}
 ${button('lang',ru?'English':'Русский')}
 <p>${t('Export the hourly forecast for the next seven days.','Экспорт почасового прогноза на семь дней.')}</p>
 ${button('csv','CSV ↓')}${button('json',t('Backup ↓','Скачать копию ↓'))}
 ${state.plan?'<p>'+t('Use the reserve and demand settings from the landing demo.','Применить уровень заряда и спрос из демо на главной.')+'</p>'+button('import',t('Apply demo settings','Применить параметры')):''}`)+ '</div>'
}
const topics=t(['Battery','Forecast','CO₂','Payback','Outages','Balance'],['Батарея','Прогноз','CO₂','Окупаемость','Авария','Баланс'])
function advice(i){
 const rows=E.forecast(state),r=rows[0],m=E.totals(state,rows)
 const peak=rows.reduce((a,b)=>a.short>b.short?a:b)
 const best=rows.reduce((a,b)=>a.excess>b.excess?a:b)
 const time=r=>new Date(r.t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
 const backup=E.totals(state,E.forecast({...state,auto:true,reserve:100})).deficit
 const outage=state.nodes.filter(n=>!n.on).map(n=>n.name).join(', ')
 const pay=E.totals(state,E.forecast(state,168))
 return [
 t(`End-of-hour reserve is ${num(r.stored)} MWh. Starting full with automatic dispatch would reduce the 24-hour deficit by ${num(Math.max(0,m.deficit-backup))} MWh.`,`К концу часа останется ${num(r.stored)} МВт·ч. При полном начальном заряде и автобалансировке дефицит за сутки снизится на ${num(Math.max(0,m.deficit-backup))} МВт·ч.`),
 best.excess>0?t(`Move flexible loads to ${time(best)}. Available surplus is ${num(best.excess)} MW.`,`Перенесите гибкую нагрузку на ${time(best)}. Ожидается избыток ${num(best.excess)} МВт.`):t('No surplus expected today. Defer optional demand.','Сегодня избытка нет. Отложите необязательное потребление.'),
 t(`Serving ${num(m.delivered)} MWh avoids an estimated ${num(m.carbon)} t CO₂ at your emissions factor.`,`За сутки потребители получат ${num(m.delivered)} МВт·ч. При заданном коэффициенте это экономит ${num(m.carbon)} т CO₂.`),
 t(`Annual income is ${money(pay.annual)}. Operating break-even price is ${pay.energy?money(state.expenses*168/8760/pay.energy):'—'} per MWh.`,`Годовой доход — ${money(pay.annual)}. Для покрытия расходов нужно ${pay.energy?money(state.expenses*168/8760/pay.energy):'—'} за МВт·ч.`),
 t(`Disconnected groups: ${E.islands(state).length}. Offline sites: ${outage||'none'}. Check connections in the builder.`,`Независимых групп — ${E.islands(state).length}. Отключены — ${outage||'нет'}. Проверьте связи в конструкторе.`),
 peak.short>.01?t(`Peak shortfall of ${num(peak.short)} MW at ${time(peak)}. Reduce load by ${num(100*peak.short/peak.load)}% or add local capacity.`,`Пик дефицита ${num(peak.short)} МВт в ${time(peak)}. Снизьте спрос на ${num(100*peak.short/peak.load)}% или добавьте мощность в дефицитную группу.`):t('Demand is covered for the next 24 hours. Test a generator outage before increasing consumption.','Спрос покрыт на сутки. Проверьте отказ генератора перед увеличением нагрузки.')
 ][i]||t('Try asking about demand, battery charge or payback.','Спросите про нагрузку, заряд батареи или окупаемость.')
}
function assistant(){
 const opt=gridAdvisor.optimize(state)
 const suggestion=opt?card(t('Dispatch proposal','Предложение по балансу'),
  '<p>'+t('24 h shortfall','Дефицит за 24 часа')+' · '+num(opt.baseline)+' → '+num(opt.deficit)+' '+mwh+'</p><p>'+
  t('Demand','Спрос')+' '+opt.demand+'% · '+t('Initial charge','Начальный заряд')+' '+opt.reserve+'% · '+t('Auto dispatch','Автобалансировка')+'</p>'+
  button('optimize',t('Apply to simulation','Применить к модели'),'chosen')):''
 return card(t('Grid advisor','Советник сети'),`<p>${t('Local analysis of your simulated network. Select a topic or ask a question.','Локальный анализ модели сети. Выберите тему или задайте вопрос.')}</p>
 <div class="bar">${topics.map((q,i)=>button('ask'+i,q)).join('')}</div>
 <div id="answer" aria-live="polite">${esc(answer||advice(5))}</div>${suggestion}
 <form id="question"><label>${t('Your question','Ваш вопрос')}<input name="query" placeholder="${t('How do I reduce the deficit?','Как снизить дефицит?')}" maxlength="240" required></label><button class="accent">${t('Analyze','Анализировать')}</button></form>`,'advisor')
}
function render(){
 if(root.hidden)return
 refreshCurve=null
 scene?.dispose();scene=null
 const p=state.profile
 root.innerHTML=`<div class="rail"><button data-do="exit" class="home">${$('.brand svg').outerHTML.replaceAll('gold','brandGold')} Ambrel Grid</button>
 <div class="navlinks">${[0,8,1,2,3,4,5,6,7].map(i=>button('tab'+i,icon(i)+tabs[i],i===tab?'active':'')).join('')}</div>
 ${button('exit','← '+t('Landing page','На главную'))}</div>
 <div class="desk">
 <div class="toolbar"><div><h2>${tabs[tab]}</h2><button id="health" data-do="tab3"></button></div>
 <div class="bar"><button id="cloud" data-do="sync">${reports[cloud]}</button>${button('lang',ru?'EN':'RU')}${button('tab7',avatarIcon(p)+' '+esc(p.name||t('Profile','Профиль')),'avatar')}</div></div>
 <div id="conflict" hidden></div>
 ${[overview,network,network,scenarios,economics,assistant,activity,profile,()=>'<div id="league"></div>'][tab]()}
 <div class="credit">${t('Simulation · Weather','Симуляция · Погода')} <span id="source">${weatherStatus}</span> · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · Natural Earth</div></div>`
 tick();chart()
 if(tab===8){
  $("#health").hidden=true
  $("#cloud").hidden=true
  scene=mountLeague($("#league"),uid)
 }
 if(tab===7)mountPhotoEditor(p)
 if($('#scene'))scene=gridScene($('#scene'),tab===2?'build':tab===0?'globe':mode,state,selected,{
  select:id=>{selected=id;loc=null;editing=false;if(tab===0)tab=1;render()},
  place:position=>{if(state.nodes.length>=24){notify(t("Limit of 24 sites","Не более 24 объектов"));return};tab=1;loc=position.map((v,i)=>E.clamp(v,i?-85:-180,i?85:180));render()},
  move:()=>commit(t('Layout changed','Изменено расположение'))})
}
function open(){
 root.hidden=false;$('#stage').inert=true;document.documentElement.classList.add('inStudio')
 tab=0
 try{
  const saved=sessionStorage.getItem('studio-locale-tab')
  if(saved&&/^[0-8]$/.test(saved))tab=+saved
  sessionStorage.removeItem('studio-locale-tab')
 }catch{}
 loc=null;render();if(tab!==8)weather();root.scrollTop=0
}
function close(){
 scene?.dispose();root.hidden=true;root.replaceChildren();$('#stage').inert=false
 document.documentElement.classList.remove('inStudio');$('#notice').classList.remove('visible')
}
$('#launch').onclick=open
window.openStudio=open
function download(json){
 const rows=E.forecast(state,168)
 const data=json?JSON.stringify(state,null,2):['utc,generation_mw,demand_mw,battery_mwh,shortfall_mw',...rows.map(r=>[new Date(r.t).toISOString(),r.power,r.load,r.stored,r.short].join(','))].join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:json?'application/json':'text/csv'}))
 a.download='ambrel-grid.'+(json?'json':'csv');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}


root.addEventListener('change',e=>{
 if(e.target.name==='node'){selected=+e.target.value;editing=false;render();scene.center(node())}
})
root.addEventListener('submit',e=>{
 e.preventDefault()
 const form=e.target,data=Object.fromEntries(new FormData(form))
 const numbers=keys=>keys.forEach(k=>state[k]=Number(data[k]))
 if(form.id==='personal'){
  const photo=form.readPhoto()
  if(photo===null)return
  state.profile={name:data.name.trim(),avatar:+data.avatar,alerts:!!data.alerts,photo}
  commit(t('Profile saved','Профиль сохранён'))
 }else if(form.id==='dispatch'){
  numbers(['reserve','demand']);state.auto=!!data.auto
  commit(t('Demand and charge','Спрос и заряд')+' · '+state.demand+'% / '+state.reserve+'%')
 }else if(form.id==='finance'){
  numbers(['capital','expenses','tariff','factor'])
  commit(t('Estimated annual income','Расчёт годового дохода')+' · '+money(E.totals(state,E.forecast(state,168)).annual),'cost')
 }else if(form.id==='site'){
  const n=loc?{id:Math.max(...state.nodes.map(n=>n.id))+1,on:true}:node()
  Object.assign(n,{name:data.name.trim(),lat:+data.lat,lon:+data.lon,size:+data.size,type:+data.type})
  if(loc){state.nodes.push(n);state.links.push([+data.parent,n.id])}
  selected=n.id;loc=null;editing=false
  commit(n.name+' · '+types[n.type]+' · '+n.size+' '+(n.type===3?mwh:mw))
  scene.center(n);weather()
 }else if(form.id==='question'){
  answer=advice(gridAdvisor.classify(data.query))
  $('#answer').textContent=answer
 }
})
root.addEventListener('click',e=>{
 const action=e.target.closest('[data-do]')?.dataset.do
 if(!action)return
 const i=+action.match(/\d+$/)?.[0]
 if(action.startsWith('tab')){
  tab=i;loc=null;editing=false;render();root.scrollTop=0;$('.desk').scrollTop=0
  $('.navlinks .active').scrollIntoView({block:'nearest',inline:'nearest'})
 }else if(action.startsWith('ask')){$('#answer').textContent=answer=advice(i)}
 else if(action.startsWith('period')){period=i;render()}
 else if(action.startsWith('toggle')){
  const n=state.nodes.find(n=>n.id===i);n.on=!n.on
  commit(n.name+' · '+(n.on?t('Restored','Подключено'):t('Outage','Отключено')),'fault')
 }else if(action.startsWith('link')){
  const j=state.links.findIndex(pair=>pair.includes(i)&&pair.includes(selected))
  if(j===-1)state.links.push([selected,i]);else state.links.splice(j,1)
  commit((j===-1?t('Connected','Соединены'):t('Disconnected','Разъединены'))+' · '+node().name+' / '+state.nodes.find(n=>n.id===i).name)
 }else switch(action){
  case 'exit':close();break
  case 'optimize':{
   const opt=gridAdvisor.optimize(state)
   if(opt){
    state.reserve=opt.reserve;state.demand=opt.demand;state.auto=true
    commit(t('Dispatch optimized','Баланс пересчитан')+' · '+num(opt.baseline)+' → '+num(opt.deficit)+' '+mwh)
   }else render()
   break
  }
  case 'lang':
   try{sessionStorage.setItem('studio-locale-tab',String(tab))}catch{}
   window.switchLanguage();break
  case 'auth':$('#account').click();break
  case 'weather':weather();break
  case 'import':state.demand=state.plan.load;state.reserve=state.plan.reserve;commit(t('Imported settings','Параметры применены'));break
  case 'csv':case 'json':download(action==='json');break
  case 'sync':
   if(cloud==='conflict'){
    const box=$('#conflict');box.hidden=false
    box.innerHTML=t('Newer cloud version. Download your edits before reloading.','В облаке новая версия. Скачайте свои изменения перед загрузкой.')+button('json','JSON ↓')+button('reload',t('Load cloud version','Загрузить из облака'))
   }else if(uid)store.pull();else $('#account').click()
   break
  case 'reload':$('#conflict').hidden=true;store.pull(true);break
  case 'map':case 'globe':mode=action;render();break
  case 'in':scene.scale(1.35);break
  case 'out':scene.scale(1/1.35);break
  case 'center':scene.center(node());break
  case 'edit':editing=true;render();break
  case 'new':
   if(state.nodes.length>=24){notify(t('Limit of 24 sites','Не более 24 объектов'));return}
   loc=[node().lon>176?node().lon-4:node().lon+4,node().lat];render();break
  case 'cancel':loc=null;render();break
  case 'remove':
   if(!confirm(t('Remove this site and its links?','Удалить объект и его связи?')))return
   const label=node().name
   state.nodes=state.nodes.filter(n=>n.id!==selected)
   state.links=state.links.filter(pair=>!pair.includes(selected))
   selected=state.nodes[0].id;editing=false;commit(t('Removed','Удалено')+' · '+label);weather();break
  case 'overload':state.overload=!state.overload;commit(state.overload?t('Overload','Перегрузка'):t('Normal demand','Штатный спрос'),'fault');break
  case 'repair':state.nodes.forEach(n=>n.on=true);state.overload=false;commit(t('All sites online','Все объекты включены'));break
 }
})
setInterval(tick,4000)
window.addEventListener('ambrel-ready',()=>{
 try{if(root.hidden&&sessionStorage.getItem('studio-locale-tab'))open()}catch{}
})
setInterval(()=>{if(!root.hidden&&!document.hidden&&tab!==8){weather();chart()}},900000)
})()





