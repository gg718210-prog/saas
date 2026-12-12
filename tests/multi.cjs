const {PGlite}=require('@electric-sql/pglite'), fs=require('fs'), assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 const db=new PGlite()
 const id=i=>'00000000-0000-4000-8000-00000000000'+i
 try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${id(1)}'),('${id(2)}');create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;create publication supabase_realtime;`)
 await db.exec(fs.readFileSync('league.sql','utf8').replace(/^\uFEFF/,''))
 await db.exec('set role authenticated')
 async function player(i){
  const p=await b.newPage({reducedMotion:'reduce'})
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>console.log('ERR',e.message))
  await p.route('**/*',r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1)||'index.html'
   if(url.hostname!=='test.site')return r.abort()
   if(file==='auth.js')return r.fulfill({contentType:'text/javascript',body:`window.ambrelClient={rpc,channel:()=>({on:()=>({subscribe:()=>null})}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:true})})})})};window.dispatchEvent(new CustomEvent('ambrel-user',{detail:'${id(i)}'}))`})
   return fs.existsSync(file)?r.fulfill({path:file}):r.fulfill({status:404})
  })
  await p.exposeFunction('rpc',async(name,{cmd,args})=>{
   try{
    const data=await db.transaction(async trx=>{
     await trx.exec("set local app.uid='"+id(i)+"'")
     return (await trx.query('select public.ambrel_play($1,$2) as data',[cmd,JSON.stringify(args)])).rows[0].data
    })
    return {data}
   }catch(e){console.error(cmd,e.message);return {error:{message:e.message}}}
  })
  await p.goto('https://test.site/')
  await p.click('#launch');await p.click('.rail [data-do=tab8]')
  await p.fill('#brandForm [name=name]','Company '+i)
  const click=async k=>{await p.locator(k.startsWith('=')?'[value="'+k.slice(1)+'"]':'[data-game="'+k+'"]').first().click();await p.waitForTimeout(140);await p.waitForSelector('#league[aria-busy=true]',{state:'hidden'})}
  await click('=start');await p.waitForSelector('#city3d')
  return {p,click}
 }
 const a=await player(1),c=await player(2)
 await a.click('page:2')
 const qty=a.p.locator('#spotTrade input')
 const buy=a.p.locator('#spotTrade [value=import]')
 await qty.fill('501')
 assert.ok(await buy.isDisabled())
 await qty.fill('17')
 const price=Number((await a.p.innerText('#spotTrade small')).match(/(\d+) Cr/)[1])
 assert.equal(await buy.innerText(),'Buy · '+17*price+' Cr')
 await a.click('=import')
 assert.equal(await qty.inputValue(),'17')
 assert.match(await a.p.innerText('.gameStats'),/57 \/ 500/)
 await a.click('amount:5');await a.click('=export')
 assert.match(await a.p.innerText('.gameStats'),/52 \/ 500/)
 await a.click('amount:1');await a.click('=import')
 assert.match(await a.p.innerText('.gameStats'),/53 \/ 500/)
 await a.click('=sell')
 await c.click('page:2');await c.click('refresh');await c.click('buy:1')
 await a.click('page:4');await a.click('refresh');await a.click('view:2');await a.click('friend:2')
 await c.click('page:4');await c.click('refresh');await c.click('view:1');await c.click('accept:1')
 await c.p.fill('[name=body]','Hello <b>team</b>');await c.click('=message')
 await a.click('refresh')
 assert.match(await a.p.innerText('.letters'),/Hello <b>team/)
 await a.click('page:3');await a.p.fill('#league [name=name]','North');await a.click('=team');await a.click('=invest')
 await c.click('page:3');await c.click('refresh');await c.click('join:1');await c.click('=invest')
 await a.click('refresh')
 assert.match(await a.p.innerText('#league'),/1\/5/)
 await a.click('=donate');await a.click('=route')
 await a.p.fill('#league [name=qty] >> nth=3','15')
 await a.click('=support');await c.click('refresh')
 assert.equal(await c.p.inputValue('form:has([value=support]) [name=qty]'),'15')
 await c.click('page:1')
 await c.click('tree')
 assert.equal(await c.p.locator('.researchTree .gameRow').count(),4)
 await c.click('research')
 assert.match(await c.p.innerText('.researchTree'),/✓ Researched/)
 await c.p.click('.researchTree button.chosen')
 await c.click('hydro')
 assert.match(await c.p.innerText('#league'),/Hydro plant × 1/)
 console.log('2-player PASS')
 }finally{await b.close();await db.close()}
})()

