window.gridScene = (()=>{
 const land=topojson.feature(worldAtlas,worldAtlas.objects.countries)
 const net=topojson.mesh(worldAtlas,worldAtlas.objects.countries,(a,b)=>a!==b)
 const grid=d3.geoGraticule().step([15,15])()
 const rad=Math.PI/180
 let lon=12,lat=42,zoom=1,yaw=-.48,pitch=.62
 const colors=['#efbc69','#ffe9b8','#88cbd4','#c1d9a8','#d59d84']
 return function mount(canvas,mode,s,selected,events){
  const ctx=canvas.getContext('2d'),globe=mode==='globe',builder=mode==='build'
  let width,height,projection,points=[],drag,raf,last=0,dirty=true,minute=-1
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const base=document.createElement('canvas'),bg=base.getContext('2d')
  function size(){
   width=canvas.clientWidth;height=canvas.clientHeight
   const dpr=Math.min(devicePixelRatio,2)
   canvas.width=base.width=width*dpr;canvas.height=base.height=height*dpr
   for(const c of [ctx,bg])c.setTransform(dpr,0,0,dpr,0,0)
   dirty=true
  }
  size()
  const observer=new ResizeObserver(size);observer.observe(canvas)
  function geography(){
   const radius=Math.min(width,height)*.445*zoom
   projection=globe?d3.geoOrthographic().rotate([-lon,-lat]).scale(radius):
    d3.geoMercator().center([0,lat]).rotate([-lon,0]).scale(width*.57*zoom)
   projection.translate([width/2,height/2]).precision(.5)
   const path=d3.geoPath(projection,bg)
   bg.clearRect(0,0,width,height)
   function geo(shape,fill,line,w){
    bg.beginPath();path(shape)
    if(fill){bg.fillStyle=fill;bg.fill()}
    if(line){bg.strokeStyle=line;bg.lineWidth=w;bg.stroke()}
   }
   if(globe){
    bg.shadowBlur=36;bg.shadowColor='#dd9e444d'
    geo({type:'Sphere'},'#141412','#c09555',1)
    bg.shadowBlur=0
   }
   geo(land,'#403525','#927349',.55)
   geo(net,null,'#826845',.5)
   geo(grid,null,'#efca8f25',.55)
   if(globe){
    // Solar declination and subsolar longitude (UTC, approximate equation of time).
    const now=new Date(),day=(now-Date.UTC(now.getUTCFullYear(),0,0))/86400000
    const b=2*Math.PI*(day-81)/364
    const equation=9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b)
    const sunLon=180-360*(day%1)-equation/4
    const sunLat=23.44*Math.sin(2*Math.PI*(day-80)/365.242)
    const night=d3.geoCircle().center([sunLon+180,-sunLat])
    for(let i=0;i<9;i++)geo(night.radius(94-i*1.35)(),'#00071520',null,0)
    geo(night.radius(90)(),null,'#ffc67858',1)
    if(d3.geoDistance([lon,lat],[sunLon,sunLat])<Math.PI/2){
     const [x,y]=projection([sunLon,sunLat])
     const glow=bg.createRadialGradient(x,y,0,x,y,Math.max(1,radius*.32))
     glow.addColorStop(0,'#ffdea652');glow.addColorStop(1,'#ffdfa600')
     geo({type:'Sphere'},glow,null,0)
    }
    const g=bg.createRadialGradient(width*.43,height*.33,0,width/2,height/2,radius)
    g.addColorStop(0,'#ffcb7828');g.addColorStop(.8,'#0e090424');g.addColorStop(.97,'#060404bc');g.addColorStop(1,'#da9e533d')
    geo({type:'Sphere'},g,'#ecc48088',1)
   }
  }
  function project(x,y,z){
   const u=x*Math.cos(yaw)-z*Math.sin(yaw),v=x*Math.sin(yaw)+z*Math.cos(yaw)
   const depth=v*Math.cos(pitch)+y*Math.sin(pitch)
   const scale=Math.min(width*.12,height*.18)*Math.min(zoom,1.8)*10/(10-depth)
   return [width/2+u*scale,height*.52+(v*Math.sin(pitch)-y*Math.cos(pitch))*scale,depth]
  }
  function line(a,b,color,w=1){
   ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a.slice(0,2));ctx.lineTo(...b.slice(0,2));ctx.stroke()
  }
  function dot(x,y,r,color){
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
  }
  function block(x,z,w,h,color){
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
   const face=(pts,fill)=>{
    ctx.beginPath();for(const [a,b] of pts)ctx.lineTo(a,b)
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=color+'77';ctx.lineWidth=.8;ctx.stroke()
   }
   const level=y=>corners.map(([a,b])=>project(x+a*w,y,z+b*w))
   const low=level(0),high=level(h)
   const sides=low.map((p,i)=>[p,low[(i+1)%4],high[(i+1)%4],high[i]])
   sides.sort((a,b)=>a[0][2]+a[1][2]-b[0][2]-b[1][2])
   for(const side of sides)face(side,'#30281d')
   face(high,color)
  }
  function paint(time){
   if(globe&&minute!==Math.floor(Date.now()/60000)){minute=Math.floor(Date.now()/60000);dirty=true}
   if(!canvas.isConnected){observer.disconnect();return}
   raf=requestAnimationFrame(paint)
   if(!dirty&&(reduced||time-last<32||document.hidden))return
   last=time
   ctx.clearRect(0,0,width,height)
   if(builder){
    for(let i=-5;i<=5;i++){
     line(project(-5,0,i),project(5,0,i),'#ffffff15')
     line(project(i,0,-5),project(i,0,5),'#ffffff15')
    }
   }else{
    if(dirty)geography()
    ctx.drawImage(base,0,0,width,height)
   }
   dirty=false
   const active=s.nodes.find(n=>n.id===selected)
   points=s.nodes.map((n,i)=>{
    const a=2*Math.PI*i/s.nodes.length
    const [x,z]=n.pos||[Math.cos(a)*2.65,Math.sin(a)*2.3]
    const loc=[n.lon,n.lat]
    const p=builder?project(x,0,z):projection(loc)
    return {n,x,z,loc,p,visible:builder||!globe||d3.geoDistance([lon,lat],loc)<Math.PI/2}
   })
   for(const [a,b] of s.links){
    const A=points.find(p=>p.n.id===a),B=points.find(p=>p.n.id===b)
    if(!A||!B)continue
    const connected=A.n.on&&B.n.on
    const interpolate=d3.geoInterpolate(A.loc,B.loc)
    function at(u){
     if(builder)return project(A.x+(B.x-A.x)*u,.08+.48*Math.sin(Math.PI*u),A.z+(B.z-A.z)*u)
     const c=interpolate(u)
     if(globe&&d3.geoDistance([lon,lat],c)>Math.PI/2)return null
     return projection(c)
    }
    const tint=/^#[0-9a-f]{6}$/i.test(window.gridAccent)?window.gridAccent:'#edb75e'
    ctx.lineWidth=1.5;ctx.strokeStyle=connected?tint+'c0':'#ed826755'
    ctx.shadowBlur=8;ctx.shadowColor=tint;ctx.beginPath()
    let prev=null
    for(let i=0;i<=40;i++){
     const p=at(i/40)
     if(p){if(!prev||Math.abs(p[0]-prev[0])>width/2)ctx.moveTo(p[0],p[1]);else ctx.lineTo(p[0],p[1])}
     prev=p
    }
    ctx.stroke()
    const spark=at((time/2800+a*.135)%1)
    if(connected&&spark)dot(spark[0],spark[1],2.6,'#ffeaca')
    ctx.shadowBlur=0
   }
   points.sort((a,b)=>(a.p[2]||0)-(b.p[2]||0))
   for(const {n,p:[u,v],visible,x,z} of points){
    if(!visible)continue
    const color=n.on?colors[n.type]:'#ef8469'
    if(builder){
     block(x,z,.34,.12,'#8e7753')
     const h=.28+Math.min(n.size/400,.55)
     if(n.type===1){
      for(const row of [-.16,0,.16])for(const col of [-.16,.16]){
       block(x+col,z+row,.07,.29-row*.45,color)
      }
     }else if(n.type===2){
      for(let j=0;j<3;j++)block(x+(j-1)*.19,z,.09,h-j*.08,color)
      for(let j=0;j<3;j++)line(project(x+(j-1)*.19,h-j*.08,z+.09),project(x+(j-1)*.19,.02,z+.38),color,2)
     }else if(n.type===3){
      block(x,z,.22,h,color)
      block(x,z,.085,h+.06,color)
      for(let j=1;j<=3;j++)line(project(x-.14,.14+j*.08,z+.225),project(x+.14,.14+j*.08,z+.225),color,2)
     }else if(n.type===4){
      block(x-.12,z,.13,h,color);block(x+.14,z+.09,.115,h*.65,color)
      for(let j=1;j<=3;j++)line(project(x-.2,h*j/4,z+.135),project(x-.05,h*j/4,z+.135),color,1.3)
     }else block(x,z,.14,h,color)
     if(n.type===0){
      const hub=project(x,h+.5,z);line(project(x,h,z),hub,color,2)
      for(let j=0;j<3;j++){
       const a=time/1200+j*Math.PI*2/3
       line(hub,project(x+.33*Math.cos(a),h+.5+.33*Math.sin(a),z),color,2)
      }
     }
    }
    dot(u,v,n===active?15:10,color+'40');dot(u,v,5,color)
    if(n===active){ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(u,v,15,0,7);ctx.stroke()}
   }
   const occupied=[]
   for(const {n,p:[u,v],visible} of [...points].sort((a,b)=>Number(b.n===active)-Number(a.n===active))){
    if(!builder&&n!==active&&zoom<2.1)continue
    if(!visible||u<0||u>width||v<0||v>height)continue
    ctx.font='500 12px Geist, Arial';ctx.textAlign='center'
    const title=n.name+' · '+n.size+(n.type===3?' MWh':' MW'),w=ctx.measureText(title).width+14
    const x=Math.max(w/2,Math.min(width-w/2,u))
    const y=(builder?[v+30,v-30,v+55,v-55]:[v-36,v+36,v+60,v-60]).find(y=>y>12&&y<height-12&&!occupied.some(o=>Math.abs(o.x-x)<(o.w+w)/2&&Math.abs(o.y-y)<24))
    if(!y)continue
    occupied.push({x,y,w});ctx.fillStyle='#100e0bea';ctx.fillRect(x-w/2,y-11,w,22)
    ctx.fillStyle=n===active?'#ffda91':'#e8e4de';ctx.fillText(title,x,y+4)
   }
  }
  canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId)
   const node=points.filter(o=>o.visible).sort((a,b)=>distance(a,e)-distance(b,e))[0]
   drag={x:e.offsetX,y:e.offsetY,lat,lon,yaw,pitch,node:node&&distance(node,e)<19?node:null}
  }
  function distance(o,e){return Math.hypot(o.p[0]-e.offsetX,o.p[1]-e.offsetY)}
  canvas.onpointermove=e=>{
   if(!drag)return
   const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y
   if(Math.hypot(dx,dy)>4)drag.moved=true
   if(!drag.moved)return
   if(builder&&drag.node){
    const o=drag.node
    for(let i=0;i<5;i++){
     const p=project(o.x,0,o.z),a=project(o.x+.01,0,o.z),b=project(o.x,0,o.z+.01)
     const u=e.offsetX-p[0],v=e.offsetY-p[1],det=(a[0]-p[0])*(b[1]-p[1])-(b[0]-p[0])*(a[1]-p[1])
     o.x=GridEngine.clamp(o.x+.01*(u*(b[1]-p[1])-v*(b[0]-p[0]))/det,-3,3)
     o.z=GridEngine.clamp(o.z+.01*(v*(a[0]-p[0])-u*(a[1]-p[1]))/det,-3,3)
    }
    o.n.pos=[o.x,o.z]
   }else if(builder){yaw=drag.yaw+dx*.009;pitch=GridEngine.clamp(drag.pitch+dy*.006,.25,1.35)}
   else{lon=drag.lon-dx/(zoom*width)*140;lat=GridEngine.clamp(drag.lat+dy/(zoom*width)*100,-80,80)}
   dirty=true
  }
  canvas.onpointercancel=()=>drag=null
  canvas.onpointerup=e=>{
   if(!drag)return
   if(!drag.moved){
    if(drag.node)events.select(drag.node.n.id)
    else if(!builder){
     const loc=projection.invert([e.offsetX,e.offsetY])
     if(loc&&(!globe||Math.hypot(e.offsetX-width/2,e.offsetY-height/2)<projection.scale()))events.place(loc)
    }
   }else if(builder&&drag.node)events.move()
   drag=null
  }
  raf=requestAnimationFrame(paint)
  return {dispose(){cancelAnimationFrame(raf);observer.disconnect()},
   scale(k){zoom=GridEngine.clamp(zoom*k,.55,builder?1.8:12);dirty=true},
   center(n){lon=n.lon;lat=n.lat;zoom=1;yaw=-.48;pitch=.62;dirty=true}}
 }
})()

