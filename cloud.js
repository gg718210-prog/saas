// Optimistic concurrency prevents stale tabs from silently overwriting a newer simulation.
window.gridStorage = function gridStorage(changed, report){
 let owner='',epoch=0,version=0,dirty=false,loading=false,saving=false,conflict=false,record
 const table=()=>window.ambrelClient.from('ambrel_workspaces')
 const key=()=> 'ambrel-studio-1:'+(owner||'guest')
 const cache=()=>{
  try{localStorage.setItem(key(),JSON.stringify({record,dirty,version}))}catch{report('storage')}
 }
 function read(){
  try{return JSON.parse(localStorage.getItem(key()))}catch{return null}
 }
 async function pull(force=false){
  if(!owner||loading||saving)return
  const tag=epoch
  loading=true
  report('sync')
  try{
   const {data,error}=await table().select('data,revision').eq('user_id',owner).maybeSingle()
   if(tag!==epoch)return
   if(error)throw error
   if(dirty&&!force&&version!==(data?.revision||0)){
    conflict=true;report('conflict');return
   }
   conflict=false
   if(data&&(!dirty||force)){
    if(data.revision!==version||force){record=data.data;version=data.revision;dirty=false;cache();changed(record)}
   }else if(!data){version=0;dirty=true}
   report('cloud')
  }catch{if(tag===epoch)report('offline');return}
  finally{if(tag===epoch)loading=false}
  if(dirty&&tag===epoch)push()
 }
 async function push(){
  if(!owner||loading||saving||conflict||!dirty)return
  const tag=epoch,next=version+1
  dirty=false;saving=true;report('sync')
  try{
   const data=structuredClone(record)
   const req=version?table().update({data,revision:next}).eq('user_id',owner).eq('revision',version):
    table().insert({data,user_id:owner,revision:1})
   const result=await req.select('revision').maybeSingle()
   if(tag!==epoch)return
   if(result.error&&result.error.code!=='23505')throw result.error
   if(!result.data){dirty=true;conflict=true;report('conflict');return}
   version=next;cache();report('cloud')
  }catch{if(tag===epoch){dirty=true;cache();report('offline')}return}
  finally{if(tag===epoch)saving=false}
  if(dirty&&tag===epoch)push()
 }
 function login(id=''){
  if(record&&owner===id)return
  epoch++;owner=id
  const cached=read()
  version=cached?.version||0
  dirty=!!cached?.dirty
  loading=saving=conflict=false
  record=cached?.record||GridEngine.initial()
  if(!cached){
   try{record.plan=JSON.parse(localStorage.getItem('ambrel-simulator-v1'+(owner?':'+owner:'')))||undefined}catch{}
  }
  changed(record)
  if(owner)pull()
  else report('local')
 }
 function save(data){
  record=data;dirty=!!owner;cache()
  if(owner)push()
 }
 addEventListener('online',()=>pull())
 addEventListener('focus',()=>{if(!conflict)pull()})
 setInterval(()=>{if(!document.hidden&&!conflict)pull()},60000)
 return {login,save,pull}
}
