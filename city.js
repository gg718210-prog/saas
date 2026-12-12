// Procedural archipelago. Buildings, roads, turbine rotors and traffic are real meshes.
window.cityView=function(canvas,p,onPick){
 const T=window.THREE
 let renderer
 try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})}
 catch{canvas.hidden=true;canvas.nextElementSibling.hidden=false;return {dispose(){},fly(){}}}
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,220)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const cold=p.weather===3,storm=p.weather===1||p.weather===2,black=p.damaged||p.weather===4
 const supply=black?0:p.last?.generation===0&&p.weather===0?1:p.last?Math.min(1,p.last.used/p.last.need):1
 const gold=new T.Color(p.color),sky=cold?0x566579:storm?0x202335:0x101525
 scene.background=new T.Color(sky);scene.fog=new T.FogExp2(sky,.014)
 renderer.setPixelRatio(Math.min(1.6,devicePixelRatio))
 const V=(...v)=>new T.Vector3(...v),add=o=>{scene.add(o);return o}
 const hemi=add(new T.HemisphereLight(0xffefd8,0x59689e,1.35))
 const moon=add(new T.DirectionalLight(cold?0xb4e1ff:0xffd49a,2.1));moon.position.set(-15,26,10)
 const flash=add(new T.PointLight(0xafcfff,0,70));flash.position.set(1,12,-4)
 const materials=new Map(),cube=new T.BoxGeometry(),batches=new Map(),rotors=[],cars=[],markers=[],beads=[]
 const temp=new T.Object3D()
 let seed=298
 const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 function mat(c,lit=false){
  const key=String(c)+lit
  if(!materials.has(key))materials.set(key,lit?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.72,metalness:.18}))
  return materials.get(key)
 }
 function box(x,y,z,w,h,d,color,lit=false,rx=0,ry=0){
  const m=mat(color,lit)
  if(!batches.has(m))batches.set(m,[])
  temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(rx,ry,0);temp.updateMatrix()
  batches.get(m).push(temp.matrix.clone())
 }
 function mesh(geo,material,x,y,z,parent=scene){
  const o=new T.Mesh(geo,material);o.position.set(x,y,z);parent.add(o);return o
 }
 function pole(x,y,z,h,r,c){return mesh(new T.CylinderGeometry(r*.55,r,h,10),mat(c),x,y+h/2,z)}
 const water=mesh(new T.PlaneGeometry(230,230),new T.ShaderMaterial({
  uniforms:{time:{value:0},ink:{value:new T.Color(cold?0x3f5064:0x0c1826)},light:{value:gold}},
  vertexShader:'varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}',
  fragmentShader:`varying vec3 v;uniform float time;uniform vec3 ink,light;
  void main(){float a=sin(v.z*6.+time+sin(v.x*1.6))+sin(v.x*1.4+time*.5+v.z*4.);
   float glint=pow(max(0.,a*.5),5.)*exp(-abs(v.x-v.z*.3)*.18)*.16;
   float fade=1.-smoothstep(20.,50.,length(v.xz));
   gl_FragColor=vec4(ink*(1.+a*.12*fade)+light*glint*fade,1.);
   #include <colorspace_fragment>
  }`}),0,-.55,0)
 water.rotation.x=-Math.PI/2
 function pad(x,z,w,d){
  box(x,-.37,z,w,.73,d,0x273342)
  box(x,0,z,w-.25,.12,d-.25,cold?0xa9bbc4:0x384b49)
  box(x,.02,z+d/2-.16,w-.3,.06,.07,black?0x303443:p.color,!black)
 }
 pad(0,0,23,17);pad(-15,-2,5.6,13);pad(15,1,5.3,14)
 // Service roads, dock lighting, tree belts and reserved construction plots.
 for(const [x,z] of [[15,1],[-15,-2]]){
  box(x,.09,z,.51,.08,12,0x1d2631)
  for(let i=0;i<20;i++){
   const side=i%2?1:-1,z0=z-5.8+Math.floor(i/2)*1.24
   box(x+side*2.35,.17,z0,.12,.27,.12,black?0x393e47:0xfdd291,!black)
   box(x+side*2.1,.24,z0,.26,.45,.56,cold?0xd4e7ff:0x245345)
  }
 }
 for(let i=0;i<10;i++){
  const sx=-9.2+(i%3)*1.94,sz=-7+Math.floor(i/3)*1.25
  box(sx,.1,sz,1.81,.06,1.05,0x293941)
  box(-16.2+(i%2)*2.5,.1,-7+Math.floor(i/2)*2.5,1.8,.08,1.7,0x35404a)
 }
 for(let i=0;i<6;i++)box(15,.14,-4+i*2,3.8,.11,1.75,0x2a414b)
 for(let i=0;i<12;i++){
  box(-10.2+i*1.8,.15,8.05,.17,.22,.17,black?0x454954:0xf4cb81,!black)
  box(-10.2+i*1.8,.15,-8.05,.17,.22,.17,black?0x454954:0xf4cb81,!black)
 }
 const station={wind:[-15,0,-2],solar:[-7,0,-5],hydro:[15,0,1],cities:[1,0,2],hub:[-6,0,2]}
 for(const [type,[x,y,z]] of Object.entries(station)){
  const mark=mesh(new T.OctahedronGeometry(.32),mat(p.color,true),x,type==='cities'?8:4.7,z)
  mark.userData={type,height:mark.position.y};markers.push(mark)
 }
 for(let i=0;i<380;i++)box(random()*130-65,random()*30+3,-random()*45-32,.06,.06,.06,0x8899ac,true)
 // Transit lanes across bridges and city blocks.
 for(const z of [-2,2,6]){
  const w=z===2?31:22
  box(0,.1,z,w,.12,.87,0x171f2d)
  for(let x=-w/2;x<w/2;x++)box(x,.17,z,.42,.015,.025,0x998e76)
  for(let i=0;i<8;i++){
   const dir=i%2?1:-1
   const car=mesh(cube,mat(dir===1?0xffdb94:0xea7452,!black),0,.23,z+.19*dir)
   car.scale.set(.32,.11,.14);cars.push({car,dir,w,offset:random()*w})
  }
 }
 for(const x of [-10,-4,0,4,8]){
  box(x,.1,0,.72,.11,16,0x1b2632)
  for(let z=-7;z<=7;z+=2)box(x+.32,.23,z,.07,.29,.07,p.color,!black)
 }
 for(let i=0;i<145;i++){
  const x=random()*21-10.5,z=random()*15-7.5
  if((x<-4&&z<5)||Math.abs(z%4)===2||Math.abs(x%4)<.7||Math.abs(z/4-Math.round(z/4))>.29)continue
  const height=.18+random()*.42
  box(x,.09+height/2,z,.24,height,.25,cold?0xe0edf2:0x285248)
 }
 for(let a=0;a<4;a++)for(let b=0;b<3;b++){
  const district=(a+4*b)%8
  const x0=-2+a*4,z0=-4+b*4
  box(x0,.1,z0,3.15,.12,3,0x283541)
  for(let i=0;i<4;i++){
   const x=x0+(i%2?.76:-.76),z=z0+(i>1?.75:-.75)
   const high=district<p.cities||a===1&&b===1||a===2&&b===1
   const floors=high?5+Math.floor(random()*12):2+Math.floor(random()*4)
   const h=floors*.35,on=high&&random()<supply
   const wall=[0x304058,0x425369,0x2a3445,0x65594c][i]
   box(x,.16+h/2,z,1.14,h,1.16,wall)
   box(x,h+.19,z,1.2,.09,1.22,cold?0xe2e8ef:0x798595)
   box(x,h+.34,z,.65,.25,.69,wall)
   for(let f=0;f<floors;f++){
    const c=on&&random()>.23?(i%2?p.color:0xffe6aa):0x1b293e
    for(let j=-1;j<2;j++){
     if(random()>.14)box(x+.34*j,.34+f*.35,z+.585,.22,.14,.02,c,true)
     if(random()>.18)box(x+.575,.34+f*.35,z+.34*j,.02,.14,.21,c,true)
    }
   }
   if(high)box(x,h+.51,z,.1,.18,.1,on?0xffb06a:0x5c6674,true)
  }
 }
 // Substation and storage.
 for(let i=0;i<5;i++){
  box(-8.6+i*.83,.7,1,.58,1.3,2.3,0x787c72)
  box(-8.6+i*.83,1.36,1,.59,.07,2.32,i*100<p.energy?p.color:0x273440,true)
 }
 for(let i=0;i<Math.min(p.wind,10);i++){
  const x=-16.2+(i%2)*2.5,z=-7+Math.floor(i/2)*2.5
  pole(x,.05,z,3.3,.105,0xc3cbd3)
  const head=add(new T.Group());head.position.set(x,3.33,z);head.rotation.y=.4
  const rotor=new T.Group();head.add(rotor);rotors.push(rotor)
  mesh(new T.SphereGeometry(.19,12,8),mat(0xece4d0),0,0,0,rotor)
  for(let j=0;j<3;j++){
   const blade=new T.Group();rotor.add(blade);blade.rotation.z=2*Math.PI*j/3
   const foil=mesh(new T.CylinderGeometry(.026,.12,1.56,6),mat(0xe6ded4),0,.9,.025,blade)
   foil.scale.z=.38;foil.rotation.y=.35;foil.rotation.z=-.064
   mesh(new T.SphereGeometry(.048,6,6),mat(p.color,true),.05,1.65,.03,blade)
  }
 }
 for(let i=0;i<Math.min(p.solar,10);i++){
  const x=-9.2+(i%3)*1.94,z=-7+Math.floor(i/3)*1.25
  box(x,.35,z,.12,.7,.12,0xadb4bf)
  box(x,.76,z,1.78,.09,1.03,0x233d68,false,.48)
  for(let k=-2;k<3;k++)box(x+k*.32,.82,z,.022,.04,1.03,0x88afdb,false,.48)
 }
 for(let i=0;i<p.hydro;i++){
  const z=-4+i*2
  box(15,1,z,4.2,2,1.74,0x596a79)
  box(16.6,.68,z,2.25,.25,1.32,0x82cddd,true,0,.04)
  box(15,2.19,z,3.8,.35,1.54,0x9ab3bf)
 }
 for(const type of ['solar','wind','cities','hydro']){
  if(!p[type])continue
  const [x,,z]=station[type],curve=new T.QuadraticBezierCurve3(V(-6,1.5,2),V((x-6)/2,4.5,(z+2)/2),V(x,2,z))
  const wire=new T.BufferGeometry().setFromPoints(curve.getPoints(52))
  add(new T.Line(wire,new T.LineBasicMaterial({color:black?0x7d4854:p.color,transparent:true,opacity:.8})))
  if(!black)for(let k=0;k<3;k++)beads.push({o:mesh(new T.SphereGeometry(.09,8,6),mat(0xffedc4,true),0,0,0),curve,k})
 }
 for(const [m,items] of batches){
  const batch=add(new T.InstancedMesh(cube,m,items.length))
  items.forEach((v,i)=>batch.setMatrixAt(i,v));batch.instanceMatrix.needsUpdate=true
 }
 const clouds=[]
 for(let i=0;i<10;i++){
  const c=mesh(new T.SphereGeometry(1,9,6),new T.MeshBasicMaterial({color:storm?0x33394c:0xbab8cb,transparent:true,opacity:storm?.52:.16,depthWrite:false}),random()*66-33,9+random()*5,-15-random()*10)
  c.scale.set(6+random()*4,1+random(),3);clouds.push(c)
 }
 let precipitation,bolt
 if(cold||storm){
  const pos=new Float32Array(2700)
  for(let i=0;i<pos.length;i+=3){pos[i]=random()*48-24;pos[i+1]=random()*19;pos[i+2]=random()*35-17}
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(pos,3))
  precipitation=add(new T.Points(geom,new T.PointsMaterial({color:0xc2dcff,size:cold?.115:.065,opacity:.8,transparent:true})))
  bolt=add(new T.Line(new T.BufferGeometry().setFromPoints([V(-12,18,-6),V(-14,12,-6),V(-11,12,-6),V(-15,3,-6)]),new T.LineBasicMaterial({color:0xbaddff})))
 }
 let angle=.57,radius=42,height=.58,aim=V(0,1,0),focus=aim.clone(),target=radius,drag,frame,last=0,dirty=true
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
 function fly(type){
  focus=type==='all'?V(0,1,0):V(...station[type]);target=type==='all'?42:19;dirty=true
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,a:angle,h:height}}
 canvas.onpointermove=e=>{if(drag){angle=drag.a+(drag.x-e.clientX)*.009;height=Math.min(1.33,Math.max(.15,drag.h+(e.clientY-drag.y)*.006));dirty=true}}
 canvas.onpointercancel=()=>drag=null
 canvas.onpointerup=e=>{
  if(drag&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<6){
   const b=canvas.getBoundingClientRect()
   for(const marker of markers){
    const v=marker.position.clone().project(camera)
    if(v.z<1&&Math.hypot((v.x+1)*b.width/2-e.clientX+b.left,(1-v.y)*b.height/2-e.clientY+b.top)<23){
     fly(marker.userData.type);onPick(marker.userData.type);break
    }
   }
  }
  drag=null
 }
 function draw(now){
  if(!canvas.isConnected)return
  frame=requestAnimationFrame(draw)
  if(!dirty&&(reduced||now-last<32||document.hidden))return
  const dt=Math.min(.09,(now-last)/1000),time=reduced?0:now/1000;last=now;dirty=false
  aim.lerp(focus,reduced?1:.095);radius+=(target-radius)*(reduced?1:.095)
  const r=radius*Math.max(1,1.42/camera.aspect)
  camera.position.copy(aim).add(V(Math.sin(angle)*r*Math.cos(height),r*Math.sin(height),Math.cos(angle)*r*Math.cos(height)))
  camera.lookAt(aim)
  rotors.forEach((o,i)=>o.rotation.z=black?0:time*(storm?3.8:1.55)+i)
  cars.forEach(({car,dir,w,offset})=>car.position.x=dir*((time*(black?.42:2.1)+offset)%w-w/2))
  beads.forEach(({o,curve,k})=>o.position.copy(curve.getPoint((time*.33+k/3)%1)))
  markers.forEach(o=>{o.rotation.y=time;o.position.y=o.userData.height+Math.sin(time*2)*.15})
  clouds.forEach(o=>{o.position.x+=dt*(storm?3:.55);if(o.position.x>36)o.position.x=-36})
  if(precipitation){
   const a=precipitation.geometry.attributes.position
   for(let i=0;i<a.count;i++){a.setY(i,(a.getY(i)+19-dt*(cold?2:15))%19);a.setX(i,(a.getX(i)+24+dt*(p.weather===2?16:1))%48-24)}
   a.needsUpdate=true;bolt.visible=!reduced&&storm&&time%8<.24
   flash.intensity=bolt.visible?380:0
  }
  water.material.uniforms.time.value=time
  renderer.render(scene,camera)
 }
 frame=requestAnimationFrame(draw)
 return {fly,dispose(){
  cancelAnimationFrame(frame);observer.disconnect()
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
  renderer.dispose();renderer.forceContextLoss()
 }}
}
