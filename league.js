window.mountLeague=function(root,uid){
 const ru=window.ru,t=(a,b)=>ru?b:a,L=localLeague
 const tabs=t(['City','Construction','Exchange','Alliance','Players','Company'],['Город','Стройка','Биржа','Альянс','Игроки','Компания'])
 const skies=t(['Clear','Thunderstorm','Hurricane','Blizzard','Blackout'],['Ясно','Гроза','Ураган','Метель','Блэкаут'])
 const names=t({solar:'Solar field',wind:'Wind farm',hydro:'Hydro plant',cities:'Connect district',upgrade:'Modernize plants',research:'Research',wait:'Keep current assets',hub:'Storage',all:'Panorama'},
 {solar:'Солнечная ферма',wind:'Ветропарк',hydro:'ГЭС',cities:'Подключить район',upgrade:'Модернизация',research:'Исследовать',wait:'Сохранить баланс',hub:'Накопитель',all:'Панорама'})
 const tech=t(['Hydro turbines','Storage expansion','Hurricane protection','Smart meters'],['Гидротурбины','Расширение хранилища','Защита от урагана','Умные счётчики'])
 const labels=t(['Operating profit','Reliability','CO₂ avoided'],['Прибыль от смен','Надёжность','Экономия CO₂'])
 const errText={
  funds:t('Insufficient credits or energy.','Не хватает кредитов или энергии.'),
  locked:t('Check the level and prerequisites.','Проверьте уровень и условия.'),
  sold:t('This offer is no longer available.','Лот уже недоступен.'),
  cooldown:t('Wait a few seconds.','Подождите несколько секунд.'),
  limit:t('Capacity or order limit reached.','Проверьте лимит заявок и свободную ёмкость.'),
  friend:t('A confirmed friendship is required.','Сначала подтвердите дружбу.'),
  quantity:t('Select 1–500 units.','Выберите от 1 до 500 единиц.'),
  '23505':t('Already exists. Refresh and check the name.','Уже существует. Обновите список или измените название.'),
  '23514':t('Check quantity, capacity or company name.','Проверьте объём, ёмкость или название компании.')
 }
 const escape=x=>String(x??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';')
 const n=x=>Math.round(x).toLocaleString(ru?'ru':'en-US'),cr=x=>n(x)+' Cr',unit=t('MWh','МВт·ч')
 const btn=(cmd,title,cls='',off=false)=>`<button type="button" class="${cls}" data-game="${cmd}" ${off?'disabled':''}>${title}</button>`
 const row=(a,b)=>`<div class="gameRow"><div>${a}</div><div>${b}</div></div>`
 const panel=(name,body,cls='')=>`<div class="panel ${cls}"><h3>${name}</h3>${body}</div>`
 const input=(key,title,val,max=500,min=1)=>`<label>${title}<input type="number" step="1" name="${key}" required min="${min}" max="${max}" value="${val}"></label>`
 const submit=(cmd,title,cls='accent')=>`<button name="command" value="${cmd}" class="${cls}">${title}</button>`
 const progress=(value,total)=>`<progress value="${Math.min(value,total)}" max="${total}"></progress>`
 const info=x=>`<small>${x}</small>`
 let page=0,game,p,view,chat=null,sort=0,working=false,waiting=false,dead=false,channel,timer,refreshTimer,weather=0,angle='all',sound=false,audio,readAt=0
 const user=id=>game.players.find(g=>g.id===id)
 const team=id=>game.teams.find(g=>g.id===id)
 const badge=g=>g?`<span class="emblem" style="--ink:${/^#[a-f0-9]{6}$/i.test(g.color)?g.color:'#edbe72'}">${escape(g.logo)}</span> ${escape(g.company)} <span class="tag">#${g.id}</span>`:'—'
 const contact=id=>game.contacts.find(c=>[c.sender,c.recipient].includes(id))
 function tone(low=false){
  if(!sound)return
  try{
   audio??=new AudioContext();audio.resume()
   for(const [i,f] of (low?[220,165]:[392,587,784]).entries()){
    const o=audio.createOscillator(),gain=audio.createGain(),start=audio.currentTime+i*.08
    o.frequency.value=f;gain.gain.setValueAtTime(.043,start);gain.gain.exponentialRampToValueAtTime(.0001,start+.47)
    o.connect(gain);gain.connect(audio.destination);o.start(start);o.stop(start+.5)
   }
  }catch{sound=false}
 }
 function report(text,bad=false){
  const el=root.querySelector('#gameNote')
  if(!el)return
  el.textContent=text;el.classList.toggle('warn',bad)
 }
 function brand(start){
  return panel(start?t('Create an online company','Создайте сетевую компанию'):t('Company identity','Стиль компании'),`
   <form id="brandForm">
    <label>${t('Company name','Название компании')}<input name="name" required minlength="2" maxlength="32" value="${escape(p?.company||'')}"></label>
    <div class="pair"><label>${t('Logo · initials or emoji','Логотип · буквы или эмодзи')}<input name="logo" required maxlength="5" value="${escape(p?.logo||'AG')}"></label>
    <label>${t('Energy color','Цвет энергии')}<input type="color" name="color" value="${escape(p?.color||'#efbd66')}"></label></div>
    <p>${uid?t('Other players see your company, logo, alliance and game scores. Your account email and personal photo stay private.','Игроки видят компанию, логотип, альянс и игровые результаты. Почта и личная фотография скрыты.'):t('Practice saves to this browser only.','Тренировка сохраняется только в браузере.')}</p>
    ${submit(start?'start':'brand',start?t('Start with 12,000 Cr','Начать с 12 000 Cr'):t('Save changes','Сохранить'))}
   </form>`)
 }
 function daily(){
  return panel(t('Daily contract','Задание дня'),`
    ${row(t('Complete 3 shifts','Завершить 3 смены'),Math.min(3,p.jobs)+' / 3')}${progress(p.jobs,3)}
    ${row(t('Deliver 100 MWh','Поставить 100 МВт·ч'),Math.min(100,p.daily_mwh)+' / 100')}${progress(p.daily_mwh,100)}
    <div class="bar">${btn('reward',p.claimed?t('Collected','Получено'):t('Claim 1,600 Cr + 50 XP','Забрать 1 600 Cr + 50 XP'),'accent',p.claimed||p.jobs<3||p.daily_mwh<100)}
    ${info(t('Resets at 00:00 UTC','Обновление в 00:00 UTC'))}</div>`)
 }
 function city(){
  const {need,generation}=L.predict(p,p.damaged?4:weather),last=p.last
  const scene=panel(row(t('City grid','Энергосистема'),btn('sound',sound?t('Sound on','Звук вкл.'):t('Sound off','Звук выкл.'))),
   `<div class="cityFrame"><canvas id="city3d" aria-label="${t('Drag to orbit the city','Вращайте город перетаскиванием')}"></canvas>
   <div hidden>${t('Enable WebGL to view the 3D city.','Включите WebGL для просмотра города.')}</div>
   <div class="skyLabel">${skies[p.weather]} · ${p.cities} / 8 ${t('districts','районов')}</div>
   <div class="cityTitle">${badge(p)}</div></div>
   <div class="bar flights">${['all','wind','solar','hydro','hub','cities'].map(k=>btn('fly:'+k,k==='cities'?t('Center','Центр'):names[k],angle===k?'chosen':'')).join('')}</div>
   <p>${t('Drag to orbit. Select a diamond or destination to fly there.','Вращайте город мышью или пальцем. Нажмите на ромб или название для перелёта.')}</p>`,'town')
  const dispatch=panel(t('Control room','Диспетчерская'),`
   <form id="shiftForm">
   <label>${t('Next shift · weather','Следующая смена · погода')}<select name="weather" ${p.damaged?'disabled':''}>${skies.map((v,i)=>`<option value="${i}" ${i===(p.damaged?4:weather)?'selected':''}>${v}</option>`).join('')}</select></label>
   <div id="prediction">${row(t('Forecast','Выработка'),generation+' '+unit)}${row(t('Demand','Спрос'),need+' '+unit)}</div>
   ${btn('auto',t('Auto dispatch','Автодиспетчер')+' · '+(p.auto?t('ON','ВКЛ'):t('OFF','ВЫКЛ')),p.auto?'chosen':'')}
   ${p.auto?info(t('Covers shortages from your battery, then the team reserve.','При дефиците сначала расходуется заряд компании, затем резерв альянса.')):input('qty',t('Battery limit','Лимит разряда'),0,p.energy,0)}
   ${p.damaged||p.weather?btn('repair',t('Restore grid','Восстановить сеть')+' · '+cr(Math.min(250,p.cash)),'danger'):''}
   ${submit('shift',t('Run shift','Завершить смену')+' '+(p.turns+1)+' →')}</form>
   ${p.damaged?'<p class="warn">'+t('Repair damage to resume generation.','Восстановите сеть, чтобы возобновить генерацию.')+'</p>':''}
   ${last?row(t('Last delivery','Поставка'),last.used+' / '+last.need+' '+unit)+row(t('Battery + alliance','Батарея + альянс'),last.reserve+' + '+last.shared+' '+unit)+row(t('Shift profit','Прибыль за смену'),cr(last.net)):''}`)
  return '<div class="twocol">'+scene+dispatch+'</div><div class="twocol">'+strategy()+daily()+'</div>'
 }
 function strategy(){
  const a=L.advise(p)
  return panel(t('Dispatch advisor','Советник диспетчера'),
   '<p>'+t('Forecast for four shifts with automatic reserves and clear skies after the first shift.','Прогноз на четыре смены с автоматическим резервом и ясной погодой после первой смены.')+'</p>'+
   row(names[a.k],cr(a.net))+row(t('Unserved energy','Дефицит'),n(a.short)+' '+unit)+
   (a.k!=='wait'?btn(a.k,t('Build for ','Построить за ')+cr(L.cost(p,a.k)),'chosen'):btn('page:1',t('View assets →','Объекты →'))))
 }
 let treeOpen=false
 function research(){
  const benefits=t(['Unlocks hydro plants','Expands battery capacity','Prevents hurricane damage','Reduces demand by 10%'],
   ['Открывает строительство ГЭС','Увеличивает ёмкость накопителя','Защищает от ураганов','Снижает спрос на 10%'])
  const steps=tech.map((name,i)=>{
   const fee=2200*(i+1),done=i<p.tech,needs=[]
   if(i>p.tech)needs.push(t('First research ','Сначала изучите «')+tech[i-1]+t('','»'))
   if(p.xp<i*100)needs.push(t('Required XP: ','Требуется ')+i*100+t('',' XP'))
   if(p.cash<fee)needs.push(t('Need another ','Не хватает ')+cr(fee-p.cash))
   return row((i+1)+' · '+name+info(benefits[i])+(!done&&needs.length?info(needs.join(' · ')):''),
    done?t('✓ Researched','✓ Изучено'):btn('research',t('Research · ','Изучить · ')+cr(fee),'accent',!!needs.length))
  }).join('')
  return panel(t('Research tree','Дерево исследований'),
   btn('page:1',t('← Back to construction','← Вернуться к стройке'),'chosen')+
   '<p>'+t('Researched ','Изучено ')+p.tech+' / '+tech.length+'</p>'+progress(p.tech,tech.length)+steps+
   '<p>'+t('Each research increases storage by 250 MWh and unlocks another upgrade tier.','Каждое исследование увеличивает ёмкость на 250 МВт·ч и открывает новую ступень модернизации.')+'</p>','researchTree')
 }
 function builds(){
  if(treeOpen)return research()
  const assets=['wind','solar','hydro','cities','upgrade']
  const notes=t(['34 ± 9 MWh · 85 Cr','22 ± 9 MWh · 42 Cr','52 MWh · 110 Cr','42–54 MWh · 55 Cr','+10% generation per tier'],['34 ± 9 МВт·ч · 85 Cr','22 ± 9 МВт·ч · 42 Cr','52 МВт·ч · 110 Cr','42–54 МВт·ч · 55 Cr','+10% выработки за ступень'])
  return panel(t('Power assets','Энергетические объекты'),
   btn('tree',t('Research tree →','Дерево исследований →'),'chosen')+assets.map((k,i)=>{
   const cost=L.cost(p,k),ok=L.available(p,k)
   if(k==='hydro'&&!p.tech){
    const fee=L.cost(p,'research')
    return row(names[k]+info(tech[0]+' · '+t('Construction: ','Строительство за ')+cr(cost))+
     (p.cash<fee?info(t('Need another ','Не хватает ')+cr(fee-p.cash)):''),
     btn('research',t('Research hydro · ','Изучить ГЭС · ')+cr(fee),'accent',p.cash<fee))
   }
   const hint=k==='upgrade'&&p.upgrade<5?t('Research first','Нужно исследование'):t('Limit','Максимум')
   if(k==='upgrade'&&!ok&&p.upgrade<5)return row(names[k]+' × '+p[k]+info(notes[i]),btn('tree',hint+' →','chosen'))
   return row(names[k]+' × '+p[k]+info(notes[i]),btn(k,ok?'+ '+cr(cost):hint,'chosen',!ok||p.cash<cost))
  }).join('')+'<p>'+t('Per clear shift. Each delivered MWh earns 32 Cr. Each missing MWh costs 6 Cr. A hurricane can shut down generation until repairs.','Показатели за ясную смену. Поставка приносит 32 Cr за МВт·ч, дефицит стоит 6 Cr за МВт·ч. После урагана может потребоваться ремонт.')+'</p>')
 }
 let tradeQty=1
 function tradeLimits(){
  const reserved=game.offers.reduce((sum,o)=>sum+(o.seller===p.id?o.qty:0),0)
  return {buy:Math.max(0,Math.min(500,L.capacity(p)-p.energy-reserved,Math.floor(p.cash/(game.quote+4)))),sell:Math.min(500,p.energy)}
 }
 function updateTrade(form){
  const field=form.elements.qty,valid=field.validity.valid
  const qty=field.valueAsNumber,{buy,sell}=tradeLimits()
  if(valid)tradeQty=qty
  for(const [cmd,label,rate,max] of [['import',t('Buy','Купить'),game.quote+4,buy],['export',t('Sell','Продать'),game.quote-4,sell]]){
   const button=form.querySelector('[value="'+cmd+'"]')
   button.textContent=label+(valid?' · '+cr(qty*rate):'')
   button.disabled=!valid||qty>max
  }
  form.querySelector('output').textContent=valid?'':errText.quantity
 }
 function market(){
  const {buy,sell}=tradeLimits()
  return '<div class="twocol">'+panel(t('Spot market','Рынок энергии'),
   row(t('Market rate','Рыночная цена'),cr(game.quote)+' / '+unit)+
   '<p>'+t('Price moves with time and available supply. Quoted in virtual credits.','Цена меняется со временем и объёмом предложений. Расчёты в игровых кредитах.')+'</p>'+
   `<form id="spotTrade">
    ${input('qty',t('Quantity, ','Количество, ')+unit+' (1–500)',tradeQty)}
    <div class="bar">${[1,5,10,25,50,100].map(q=>btn('amount:'+q,q)).join('')}</div>
    <div class="bar">${btn('amount:'+buy,t('Max buy','Макс. покупка')+' · '+buy,'',!buy)}
    ${btn('amount:'+sell,t('Max sell','Макс. продажа')+' · '+sell,'',!sell)}</div>
    ${info(t('Buy / sell per ','Покупка / продажа за 1 ')+unit+' · '+cr(game.quote+4)+' / '+cr(game.quote-4))}
    <output aria-live="polite"></output>
    <div class="bar">${submit('import','')}${submit('export','','')}</div></form>`+
   (uid?`<h4>${t('Limit offer','Свой лот')}</h4><form><div class="pair">${input('qty',unit,10)}${input('price','Cr / '+unit,game.quote,80,5)}</div>${submit('sell',t('List for sale','Выставить на продажу'))}</form>${info(t('Energy is reserved until purchase or cancellation.','Энергия резервируется до продажи или отмены.'))}`:''))
   +panel(t('Player offers','Лоты игроков'),!uid?login():game.offers.length?[...game.offers].sort((a,b)=>a.price-b.price).map(o=>row(badge(user(o.seller))+info(o.qty+' '+unit+' × '+cr(o.price)),btn((o.seller===p.id?'cancel':'buy')+':'+o.id,o.seller===p.id?t('Cancel','Отмена'):cr(o.price*o.qty),'chosen'))).join(''):'<p>'+t('No offers yet. List the first lot.','Лотов пока нет. Создайте первое предложение.')+'</p>')+'</div>'
 }
 function login(){return '<p>'+t('Sign in to enter multiplayer. Your practice company stays on this device.','Войдите для сетевой игры. Тренировочная компания останется на устройстве.')+'</p>'+btn('login',t('Sign in','Войти'),'accent')}
 function alliance(){
  if(!uid)return panel(tabs[3],login())
  const g=team(p.team)
  if(!g)return '<div class="twocol">'+panel(t('Found an alliance','Создать альянс'),`<form><label>${t('Public name','Публичное название')}<input name="name" minlength="2" maxlength="32" required></label>${submit('team',t('Create','Создать'))}</form>`)+
   panel(t('Join friends','Вступить к друзьям'),'<p>'+t('Join an alliance that includes a confirmed friend. All members can use the shared reserve.','Вступайте в альянсы подтверждённых друзей. Резерв доступен всем участникам.')+'</p>'+game.teams.map(g=>row(escape(g.title),btn('join:'+g.id,t('Join','Вступить'),'',!game.players.some(a=>a.team===g.id&&contact(a.id)?.accepted)))).join('')+btn('page:4',t('Find friends →','Найти друзей →')))+'</div>'
  const cost=(g.project+1)*1000
  const others=game.partners.filter(a=>a.id!==p.id)
  const route=others.length?`<form>
   <label>${t('Route from the shared reserve','Направить из общего резерва')}<select name="id">
   ${others.map(a=>`<option value="${a.id}">${escape(user(a.id).company)} #${a.id}</option>`).join('')}
   </select></label>
   ${input('qty',unit,Math.max(1,Math.min(10,g.pool)),Math.max(1,Math.min(500,g.pool)))}
   ${submit('route',t('Send energy','Передать энергию'))}</form>`:''
  const members=game.partners.map(a=>row(badge(user(a.id))+info(t('Last delivery','Поставка')+' · '+(a.served??0)+' / '+(a.load??0)+' '+unit),a.energy+' '+unit)).join('')
  return '<div class="twocol">'+panel(escape(g.title),
   row(t('Shared reserve','Общий резерв'),n(g.pool)+' '+unit)+
   `<form>${input('qty',unit,10)}<div class="bar">${submit('donate',t('Deposit','Передать'))}${submit('withdraw',t('Withdraw','Получить'),'')}</div></form>`+
   '<h4>'+t('Joint wind farm','Общий ветропарк')+' · '+g.project+'/5</h4><p>'+
   t('Each tier adds 4 MWh to the common reserve after each member shift.','Каждая ступень даёт 4 МВт·ч в резерв после смены любого участника.')+'</p>'+
   (g.project===5?'✓':progress(g.investment,cost)+row(t('Funding','Взносы'),cr(g.investment)+' / '+cr(cost))+
   `<form>${input('qty','Cr',Math.min(500,cost-g.investment),Math.min(500,cost-g.investment))}${submit('invest',t('Contribute','Внести вклад'))}</form>`)+info(escape(g.news)))+
   panel(t('Team dispatch','Диспетчерская альянса'),members+route+
    `<form>${input('qty',t('Auto support per shift, MWh','Автопомощь за смену, МВт·ч'),g.support,500,0)}
    ${submit('support',t('Set team limit','Установить лимит для всех'),'chosen')}</form>`+
    info(t('All members can adjust the limit and move reserve energy.','Все участники могут менять лимит и распределять резерв.'))+
    btn('leave',t('Leave alliance','Выйти из альянса'),'danger'))+'</div>'
 }

 function score(g){return [g.profit,g.demand?100*g.served/g.demand:0,g.green*.4][sort]}
 function players(){
  if(!uid)return panel(tabs[4],login())
  const ranked=[...game.players].sort((a,b)=>score(b)-score(a)||a.id-b.id)
  const g=user(chat)
  let person='<p>'+t('Pick a company to see its public profile or invite a friend.','Выберите компанию, чтобы открыть профиль или предложить дружбу.')+'</p>'
  if(g){
   const c=contact(g.id)
   const msgs=game.messages.filter(m=>m.sender===chat||m.recipient===chat)
   person=badge(g)+row(t('Level','Уровень'),1+Math.floor(g.xp/100))+row(t('Alliance','Альянс'),escape(team(g.team)?.title||'—'))+
   row(t('Shifts','Смены'),g.turns)+row(labels[0],cr(g.profit))+row(labels[1],(g.demand?100*g.served/g.demand:0).toFixed(1)+'%')+row(labels[2],n(g.green*.4)+' '+t('t','т'))
   if(g.id!==p.id)person+=!c?btn('friend:'+chat,t('Add friend','Добавить в друзья'),'accent'):c.accepted?
    `<h4>${t('Direct messages','Личные сообщения')}</h4><div class="letters">${msgs.map(m=>`<div class="${m.sender===p.id?'outbound':''}">${escape(m.body)}${info(new Date(m.posted).toLocaleTimeString())}</div>`).join('')}</div>
     <form><label>${t('Message','Сообщение')}<input name="body" maxlength="500" required></label>${submit('message',t('Send','Отправить'))}</form>${btn('remove:'+chat,t('Unfriend','Убрать из друзей'),'danger')}`:
     (c.recipient===p.id?btn('accept:'+chat,t('Accept','Принять'),'accent'):'')+btn('remove:'+chat,t('Cancel request','Отменить заявку'))
  }
  const invites=game.contacts.map(c=>{const a=user(c.sender===p.id?c.recipient:c.sender);return row(btn('view:'+a.id,badge(a)),c.accepted?t('Friends','Друзья'):c.recipient===p.id?t('Incoming','Заявка'):t('Pending','Ожидание'))}).join('')
  return '<div class="twocol">'+panel(t('Global ranking','Мировой рейтинг'),
   '<div class="bar">'+labels.map((v,i)=>btn('rank:'+i,v,sort===i?'chosen':'')).join('')+'</div>'+
   ranked.map((a,i)=>row((i+1)+'  '+btn('view:'+a.id,badge(a),a.id===chat?'chosen':''),n(score(a))+[' Cr','%',t(' t',' т')][sort])).join('')+
   (invites?'<h4>'+t('Friends and requests','Друзья и заявки')+'</h4>'+invites:''))+
   panel(t('Player profile','Профиль игрока'),person)+'</div>'
 }
 function clearView(){view?.dispose();view=null}
 function render(){
  if(dead)return
  clearView()
  if(!p){
   root.innerHTML='<div id="gameNote" role="status"></div><div class="twocol">'+brand(true)+panel(t('Online league','Сетевая лига'),'<p>'+t('Run your own renewable company, trade energy, and build a joint wind farm with friends. All credits are virtual.','Управляйте компанией, торгуйте энергией и стройте общий ветропарк с друзьями. Все кредиты виртуальные.')+'</p>')+'</div>'
   return
  }
  const stats=[[t('Balance','Баланс'),cr(p.cash)],[t('Battery','Накопитель'),n(p.energy)+' / '+L.capacity(p)+' '+unit],[t('Level','Уровень')+' '+(1+Math.floor(p.xp/100)),p.xp+' XP'],[t('Shifts','Смены'),p.turns]]
  root.style.setProperty('--energy',/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#edbe72')
  root.classList.toggle('emergency',!!(p.damaged||p.last&&p.last.need>p.last.used))
  root.innerHTML=`<div class="leagueHead"><div class="bar">${tabs.map((v,i)=>btn('page:'+i,v,page===i?'chosen':'')).join('')}</div>
    ${btn('refresh',uid?t('Online ↻','Онлайн ↻'):t('Practice ↻','Тренировка ↻'))}</div>
    <div id="gameNote" role="status"></div>
    <div class="gameStats">${stats.map(([a,b],i)=>`<div>${info(a)}<b>${b}</b>${i===2?progress(p.xp%100,100):''}</div>`).join('')}</div>
    ${[city,builds,market,alliance,players,()=>'<div class="twocol">'+brand(false)+daily()+'</div>'][page]()}
    <p class="fine">${t('Virtual economy · No cash value','Игровые кредиты · Без вывода денег')} · ${uid?t('League data syncs separately from your personal grid.','Лига синхронизируется отдельно от личной сети.'):t('Practice on this device. Sign in for online play.','Локальная тренировка. Войдите для сетевой игры.')}</p>`
  if(page===2)updateTrade(root.querySelector('#spotTrade'))
  if(page===0){
   const canvas=root.querySelector('#city3d')
   view=cityView(canvas,p,key=>{angle=key;highlight()})
   if(angle!=='all')view.fly(angle)
  }
  const letters=root.querySelector('.letters')
  if(letters)letters.scrollTop=letters.scrollHeight
 }
 function highlight(){
  for(const b of root.querySelectorAll('.flights button'))b.classList.toggle('chosen',b.dataset.game==='fly:'+angle)
 }
 function queue(){
  clearTimeout(timer)
  timer=setTimeout(()=>{
   if(dead||document.hidden)return
   if(working||editing){waiting=true;return}
   run('read',{},true)
  },450)
 }
 let editing=false
 async function run(cmd,args={},quiet=false){
  if(working||dead)return
  working=true;root.setAttribute('aria-busy','true')
  try{
   let next
   if(uid){
    const res=await window.ambrelClient.rpc('ambrel_play',{cmd,args})
    if(res.error)throw res.error
    next=res.data
   }else next=L.act(cmd,args)
   if(dead)return
   if(quiet&&editing){waiting=true;return}
   const previous=game
   const incoming=next.messages?.at(-1)
   const changed=!previous||JSON.stringify(previous)!==JSON.stringify(next)
   game=next;p=next.me
   if(cmd==='shift'||cmd==='repair'){weather=0;angle='all'}
   if(cmd!=='read')editing=false
   if(!quiet||changed&&(page===2||page===3||page===4||JSON.stringify(previous.me)!==JSON.stringify(p)))render()
   if(p)window.gridAccent=p.color
   if(quiet&&incoming?.recipient===p?.id&&incoming?.id>readAt){
    report(t('New message from ','Новое сообщение от ')+user(incoming.sender)?.company);tone()
   }
   readAt=incoming?.id||0
   if(cmd!=='read'){
    tone(cmd==='shift'&&p.last.used<p.last.need)
    if(cmd==='research'&&p.tech===1){
     report(t('Hydro unlocked. Build a plant for ','ГЭС изучена. Построить станцию можно за ')+cr(L.cost(p,'hydro')))
    }else if(cmd==='import'||cmd==='export'){
     report((cmd==='import'?t('Bought ','Куплено '):t('Sold ','Продано '))+args.qty+' '+unit+' · '+cr(args.qty*(game.quote+(cmd==='import'?4:-4))))
    }else report(cmd==='shift'?t('Shift complete','Смена завершена')+' · '+cr(p.last.net):t('Changes saved','Изменения сохранены'))
   }
  }catch(error){
   if(dead)return
   if(!game)root.innerHTML='<div id="gameNote" role="status"></div>'+btn('refresh',t('Retry','Повторить'))
   report(errText[error.message]||errText[error.code]||t('Could not complete the action. Refresh and check your connection.','Не удалось выполнить действие. Проверьте соединение и обновите данные.'),true)
  }finally{
   working=false;root.removeAttribute('aria-busy')
   if(waiting&&!editing&&!dead){waiting=false;queue()}
  }
 }
 root.oninput=e=>{
  if(e.target.form)editing=true
  if(e.target.form?.id==='spotTrade')updateTrade(e.target.form)
 }
 root.onchange=e=>{
  if(e.target.name==='weather'){
   weather=Number(e.target.value)
   const f=L.predict(p,weather)
   root.querySelector('#prediction').innerHTML=row(t('Forecast','Выработка'),f.generation+' '+unit)+row(t('Demand','Спрос'),f.need+' '+unit)
  }
 }
 root.onsubmit=e=>{
  e.preventDefault();e.stopPropagation()
  const data=Object.fromEntries(new FormData(e.target)),cmd=e.submitter?.value||e.target.querySelector('button[name=command]')?.value
  if(!cmd)return
  if(data.qty)data.qty=Number(data.qty)
  if(data.price)data.price=Number(data.price)
  if(cmd==='message')data.id=chat
  if(cmd==='shift'){data.weather=p.damaged?4:weather;data.qty??=0}
  run(cmd,data)
 }
 root.onclick=e=>{
  const control=e.target.closest('[data-game]')
  if(!control)return
  const [cmd,arg]=control.dataset.game.split(':')
  const id=Number(arg)
  if(cmd==='tree'||(cmd==='page'&&id===1&&treeOpen)){
   treeOpen=cmd==='tree'
   render()
   const heading=root.querySelector('.panel h3')
   heading.tabIndex=-1
   heading.focus({preventScroll:true})
   heading.scrollIntoView({block:'start'})
   return
  }
  if(working)return
  if(cmd==='amount'){
   const field=control.form.elements.qty
   field.value=id
   field.dispatchEvent(new Event('input',{bubbles:true}))
   return
  }
  if(cmd==='login'){$('#account').click();return}
  if(cmd==='refresh'){editing=false;run('read');return}
  if(cmd==='sound'){sound=!sound;tone();control.textContent=sound?t('Sound on','Звук вкл.'):t('Sound off','Звук выкл.');return}
  if(cmd==='fly'){angle=arg;view.fly(arg);highlight();tone();return}
  if(cmd==='page'||cmd==='view'||cmd==='rank'){
   if(cmd==='page'){page=id;treeOpen=false}
   if(cmd==='view')chat=id
   if(cmd==='rank')sort=id
   editing=false;render()
   if(waiting||page===2||page===4){waiting=false;queue()}
   return
  }
  if(cmd==='leave'&&!confirm(t('Leave this alliance?','Выйти из альянса?')))return
  run(cmd,arg?{id}:{})
 }
 root.innerHTML='<div id="gameNote" role="status">'+t('Loading company…','Загрузка компании…')+'</div>'
 run('read')
 if(uid)channel=window.ambrelClient.channel('league-'+uid).on('postgres_changes',{event:'UPDATE',schema:'public',table:'grid_pulse'},queue).subscribe()
 refreshTimer=setInterval(()=>{if(!document.hidden)queue()},30000)
 return {dispose(){
  dead=true;clearView();clearInterval(refreshTimer);clearTimeout(timer)
  if(channel)window.ambrelClient.removeChannel(channel)
  audio?.close()
 }}
}


