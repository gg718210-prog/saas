function fibres(canvas) {
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false})
if(!gl) return null
const floating=gl.getExtension('EXT_color_buffer_float')
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
uniform vec4 view,origin,style,bend,wall,cam,morph,flight;
uniform float time;
uniform vec2 pointer;
uniform int mode,kind;
out vec4 light;
out vec2 uv;
const float pi=3.14159265;
const vec3 hot=vec3(.938,.813,.591), gold=vec3(.821,.549,.154), deep=vec3(.419,.186,.045);
float hw,hh,angle,reach,az,phase,wallX;
vec3 projectPoint(vec3 p){
 float w=max(.08,6.-p.z);
 vec2 screen=p.xy*6./(w*vec2(hw,hh));
 vec2 delta=screen-pointer;
 if(mode<2)screen+=delta*.38*exp(-dot(delta,delta)*9.);
 return vec3(screen,w);
}
vec3 fan(float t){
 float stepLen=t*reach/20.;
 vec3 p=vec3(0);
 float neck=bend.x*(.68+.65*b.y);
 for(int j=0;j<20;j++){
  float s=(float(j)+.5)*stepLen;
  float k=s/neck;
  float h=angle*(1.-mix(exp(-k),exp(-k*k),b.z)+bend.w*.55*a.w*(1.-b.z)*s/reach);
  h+=sin(s*(1.6+2.*a.y)+phase-time*(.46+.76*b.y)*1.4)*(.06+.14*b.x+bend.y)*smoothstep(0.,.35,s/reach);
  h=max(-1.62,h-bend.z*pow(s/reach,1.55));
  p+=stepLen*vec3(-cos(h),sin(h)*cos(az),sin(h)*sin(az));
 }
 p+=vec3((origin.x-.5)*2.*hw,(.5-origin.y)*2.*hh,0);
 p.x+=cam.y*p.z;
 p.z+=cam.x;
 return projectPoint(p);
}
const vec3 path[16]=vec3[](
 vec3(-6,-2,0),vec3(-4,-1.7,0),vec3(-2.5,-1.3,0),vec3(-1.4,-.54,.1),
 vec3(-.72,.6,.35),vec3(.04,1.48,.5),vec3(1.,1.62,.45),vec3(1.46,1.02,.1),
 vec3(1.14,.28,-.45),vec3(.24,-.08,-.7),vec3(-.63,-.04,-.6),vec3(-1.,-.64,-.25),
 vec3(-.28,-1.27,.1),vec3(1.54,-1.,.45),vec3(4.,.35,.8),vec3(7,2,1));
vec3 loopAt(float t){
 float f=t*13.; int i=min(12,int(f)); f-=float(i);
 vec3 A=path[i],B=path[i+1],C=path[i+2],D=path[i+3];
 return B+.5*f*((C-A)+f*((2.*A-5.*B+4.*C-D)+f*(3.*(B-C)+D-A)));
}
mat2 turn(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
vec3 curve(float t){
 if(mode<2)return fan(t);
 vec3 p=vec3(0);
 if(mode==2){
  float ph=angle+t*2.+time*.23;
  float r=morph.x*t*t*(.25+.75*a.w);
  p=vec3(-t*origin.z*(.8+.2*b.z),cos(ph)*r+sin(7.*t+phase-time)*.045*t,sin(ph)*r);
  float q=floor(a.x*72.)*pi/36.+time*.13;
  vec2 ring=mix(vec2(cos(q),sin(q)),vec2(cos(q+morph.z),sin(q+morph.z)),t);
  p=mix(p,vec3((.5-t)*origin.z,ring*morph.x),morph.y);
  p.xy=turn(cam.z)*p.xy;
  if(morph.w>0.){
   vec3 tangent=normalize(loopAt(min(1.,t+.001))-loopAt(max(0.,t-.001)));
   vec3 n=normalize(vec3(tangent.y,-tangent.x,0));
   vec3 tube=loopAt(t)+(.045+.005*morph.w)*(n*cos(angle)+cross(n,tangent)*sin(angle));
   tube.yz=turn(flight.w)*tube.yz;
   tube=tube*flight.x+vec3(-flight.y,-flight.y*.6,flight.z);
   p=mix(p,tube,morph.w);
  }
  p*=cam.w;
 }else if(mode==3){
  float r=mix(origin.z,origin.w*(.86+.24*a.y),t)*cam.w;
  p=vec3(cos(angle)*r,sin(angle)*r,r*.28);
  p.yz=turn(cam.z)*p.yz;
 }else p.x=t*origin.z;
 p.xy+=(origin.xy-.5)*vec2(2.*hw,-2.*hh);
 return projectPoint(p);
}
void main(){
 hw=1.607695*view.x/view.y;hh=1.607695;
 phase=b.w*2.*pi;
 angle=a.x*2.*pi;
 az=(b.y-.5)*1.4;
 if(a.z<.035)az=sign(az)*1.36;
 reach=origin.z*(.69+.38*a.w);
 wallX=wall.x+.035*(b.x-.5);
 if(mode<2){
  float f=2.*a.x-1.;
  if(mode==0){
   f=sign(f)*pow(abs(f),.78);
   if(b.z<.55)f=round(f*3.)/3.+.15*(a.y-.5);
  }
  angle=f*origin.w;
 }
 vec3 pos;
 float power=style.y;
 vec3 tint=gold;
 float radius=0.;
 if(kind==0){
  float t=float(gl_VertexID/2)/96.;
  float u=t*style.x;
  pos=curve(u);
  vec2 dir=(curve(min(1.,u+.01041667)).xy-curve(max(0.,u-.01041667)).xy)*view.xy;
  vec2 normal=vec2(-dir.y,dir.x)/max(.00001,length(dir));
  float side=float(gl_VertexID%2)*2.-1.;
  float width=style.z*view.z*6./pos.z*(.55+.9*a.z);
  float soft=abs(pos.z-style.w)*view.w*view.z;
  radius=max(1.,width+soft);
  pos.xy+=normal*side*radius*2./view.xy;
  uv=vec2(side,t);
  power*=width/radius*(.35+1.15*b.x*b.x);
  if(mode<2){
   float edge=smoothstep(wallX-wall.z,wallX+wall.z,.5+.5*pos.x);
   power*=mix(1.,mix(wall.w,1.,edge),wall.y)*(1.-smoothstep(.94,1.,t));
   power*=.52+.48*pow(sin(u*8.+phase-time*.55),2.);
   tint=mix(hot,mix(gold,deep,clamp(.65*u+.36*abs(angle),0.,1.)),smoothstep(.02,.4,u));
   tint=mix(tint,hot,smoothstep(.87,.97,t));
  }else if(mode==2){
   power*=mix(1.,mix(1.5,.12,pow(abs(cos(angle)),2.)),morph.w);
   tint=mix(gold,hot,a.w*.6);
  }else if(mode==3){
   tint=mix(hot,deep,t);power*=1.1-.4*t;
  }else tint=hot;
 }else{
  uv=vec2(float(gl_VertexID%2),float(gl_VertexID/2))*2.-1.;
  if(kind==1){
   float goal=wallX-.008+(b.w-.5)*.006;
   if(a.w<.38)goal+=.24*b.z*b.z;
   vec3 prev=fan(0.); pos=prev;float hit=0.;
   for(int j=1;j<=28;j++){
    vec3 next=fan(float(j)/28.);
    if(next.x<=goal*2.-1. && prev.x>goal*2.-1.){
     pos=mix(prev,next,(prev.x-goal*2.+1.)/(prev.x-next.x));hit=1.;break;
    }
    prev=next;
   }
   radius=min(13.,(3.+10.*a.z*a.z)*6./pos.z)*cam.w;
   power*=hit*(.7+1.2*b.y)*(.74+.26*sin(time*1.7+phase));
   if(a.y<.07){radius=min(110.,7.*radius);power*=.16;}
   tint=hot;
  }else if(kind==2){
   pos=vec3(2.*fract(a.x-time*.009*b.x)-1.-cam.x*.06,2.*a.y-1.+sin(time*.45+phase)*.07,6.);
   radius=(10.+150.*a.z*a.z)*cam.w;
   power*=.24+.76*b.z;
  }else{
   pos=vec3((origin.xy-.5)*vec2(2,-2),6);
   radius=origin.z;tint=hot;
  }
  pos.xy+=uv*radius*view.z/view.xy;
 }
 light=vec4(tint,power);
 gl_Position=vec4(pos.xy,0,1);
}`
const fragment=`#version 300 es
precision highp float;
in vec4 light;
in vec2 uv;
uniform highp int kind;
out vec4 color;
void main(){
 float r=dot(uv,uv);
 float v;
 if(kind==0){
  float x=uv.x*uv.x;
  v=exp(-2.4*x)+.7*exp(-14.*x);
 }else if(kind==2)v=.56*(1.-smoothstep(.05,1.,r));
 else if(kind==3)v=(exp(-5.*r)+3.*exp(-75.*r))*(1.-smoothstep(.65,1.,r));
 else v=exp(-4.*r)+1.4*exp(-17.*r);
 color=vec4(light.rgb*light.a*v,1.);
}`

const quad=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
 gl_Position=vec4(uv*2.-1.,0,1);
}`
const post=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D src,mediumBlur,wideBlur;
uniform vec2 stepUV;
out vec4 color;
void main(){
 vec3 c=texture(src,uv).rgb;
 if(stepUV.x+stepUV.y>0.){
  c*=.227027;
  for(int i=1;i<=4;i++){
   vec2 d=float(i)*stepUV;
   c+=(texture(src,uv+d).rgb+texture(src,uv-d).rgb)*vec4(.1945946,.1216216,.054054,.016216)[i-1];
  }
 }else{
  c+=texture(mediumBlur,uv).rgb*.26+texture(wideBlur,uv).rgb*.34;
  vec3 bg=vec3(14,9,4)/255.;
  c=sqrt(1.-(1.-bg*bg)*exp(-c*.95));
 }
 color=vec4(c,1);
}`
function program(v,f){
 const p=gl.createProgram()
 for(const [type,code] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,code)
  gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(p,shader)
 }
 gl.linkProgram(p)
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
 const loc={}
 for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
  const name=gl.getActiveUniform(p,i).name
  loc[name]=gl.getUniformLocation(p,name)
 }
 return {p,...loc}
}
const line=program(vertex,fragment),fx=program(quad,post)
let seed=38254
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<2;i++){
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from({length:720*4},random),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(i)
 gl.vertexAttribPointer(i,4,gl.FLOAT,false,0,0)
 gl.vertexAttribDivisor(i,1)
}
gl.useProgram(fx.p)
gl.uniform1i(fx.mediumBlur,1)
gl.uniform1i(fx.wideBlur,2)
const targets=[1,4,4,8,8].map(scale=>({scale,tex:gl.createTexture(),fb:gl.createFramebuffer()}))
let dpr
function resize(){
 dpr=Math.min(devicePixelRatio,1.6)
 canvas.width=innerWidth*dpr
 canvas.height=innerHeight*dpr
 for(const t of targets){
  t.w=Math.ceil(canvas.width/t.scale);t.h=Math.ceil(canvas.height/t.scale)
  gl.bindTexture(gl.TEXTURE_2D,t.tex)
  gl.texImage2D(gl.TEXTURE_2D,0,floating?gl.RGBA16F:gl.RGBA8,t.w,t.h,0,gl.RGBA,floating?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null)
  for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR)
  for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0)
 }
}
resize()
addEventListener('resize',resize)
function bind(t){
 gl.bindFramebuffer(gl.FRAMEBUFFER,t?.fb??null)
 gl.viewport(0,0,t?.w??canvas.width,t?.h??canvas.height)
}
function texture(i,unit=0){
 gl.activeTexture(gl.TEXTURE0+unit)
 gl.bindTexture(gl.TEXTURE_2D,targets[i].tex)
}
function finish(){
 gl.disable(gl.BLEND)
 gl.useProgram(fx.p)
 texture(0,1);texture(0,2); for(const i of [1,3]){
  for(let j=0;j<2;j++){
   const t=targets[i+j]
   bind(t)
   texture(j?i:i===1?0:2)
   gl.uniform2f(fx.stepUV,j?0:1/t.w,j?1/t.h:0)
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
 bind(null)
 texture(4,2);texture(2,1);texture(0)
 gl.uniform2f(fx.stepUV,0,0)
 gl.drawArrays(gl.TRIANGLES,0,3)
}
let pointer=[4,4],target=[4,4]
addEventListener("pointermove",e=>{if(e.pointerType==="mouse")target=[2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight]})
document.addEventListener("pointerleave",()=>target=[4,4])
return function render(time,intro,T,mobile){
 bind(targets[0])
 gl.clear(gl.COLOR_BUFFER_BIT)
 gl.useProgram(line.p)
 gl.enable(gl.BLEND)
 gl.blendFunc(gl.ONE,gl.ONE)
 gl.uniform1f(line.time,time)
 pointer=pointer.map((n,i)=>n+(target[i]-n)*.12)
 gl.uniform2fv(line.pointer,reduced.matches?[4,4]:pointer)
 const hw=1.607695*innerWidth/innerHeight
 const m=mobile?.7:1
 function draw(mode,count,origin,style,{kind=0,dof=.65,bend=[1,0,0,0],wall=[0,0,.01,0],cam=[0,0,0,m],morph=[0,0,0,0],flight=[1,0,0,0]}={}){
  if(style[1]<=0||style[0]<=0)return
  gl.uniform1i(line.mode,mode);gl.uniform1i(line.kind,kind)
  gl.uniform4f(line.view,canvas.width,canvas.height,dpr,dof)
  for(const [name,value] of Object.entries({origin,style,bend,wall,cam,morph,flight}))gl.uniform4fv(line[name],value)
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,kind?4:194,Math.floor(count))
 }
 const I=(...keys)=>track(intro,...keys)
 const length=mobile?1.5:1, spread=mobile?.85:1
 const dolly=T(3.2,0,3.6,.5,4,2.4,4.4,3.2,5.4,3.5)
 const thin=T(7,0,8.4,1), fade=T(9.2,1,11.6,0)
 if(fade>0){
  const origin=[1+T(9.2,0,11.6,.6),(mobile?.36:.55)+T(3.2,0,4.6,.25),hw*2.1*length,2.05*spread*(1-.62*thin)]
  const opts={bend:[hw*.39,T(3.2,.012,4.6,.23,7,.23,8.4,.02),.085,T(3.2,0,4.6,.35)],cam:[dolly,T(3.2,0,4.6,.18),0,m],
   wall:[T(3.2,.47,3.6,.48,4.6,.53,7,.55),I(1.9,0,3,1),.018,.3],dof:.85}
  const count=300*I(.3,.3,2,1)*(1-.7*thin)
  draw(0,count,origin,[I(.2,0,.4,.26,.6,.43,1,.72,1.5,.9,2.1,1),.39*fade*(1-.25*thin),1.04,6-dolly*.9],opts)
  draw(0,count,origin,[1,I(1.9,0,3,.55)*T(3.2,1,3.4,3,7.2,3,8.2,0),0,0],{...opts,kind:1})
  draw(0,30,origin,[1,.42*I(.9,0,1.8,1)*T(3.3,1,4.6,0),0,0],{...opts,kind:2})
 }
 const wx=T(8.5,.38,9.1,.49,9.25,.52,9.8,.58,10.5,.62,11.5,.7)
 if(T(4.15,0,4.6,1,11.9,1,12,0)>0){
  const x=T(7,.605,8.4,.84,9.8,1.08), y=T(7,mobile?.32:.5,9.8,.18)
  const grow=T(4.15,0,4.6,1)
  draw(4,1,[1,y,-(1-x)*2*hw,0],[grow,T(7,2,9,0),1.8,6])
  draw(4,1,[x,y,70*m,0],[1,T(4.45,0,4.65,2,7,2,8.9,0),0,0],{kind:3})
  const origin=[x,y,hw*length*T(7,1.3,9.5,2.35),spread*T(4.6,1,7,1.1,7.8,1.8,8.6,2.2)]
  const opts={bend:[hw*.24,.025,T(4.6,2.2,7,2,7.6,.9,8.2,.2,9.2,.1),.15],wall:[wx,T(8.5,0,9.05,1),T(8.5,.22,9.05,.014),.04]}
  draw(1,460,origin,[T(4.6,0,4.7,.2,4.85,.38,5,.52,5.2,.68,5.5,.86,5.9,1),T(7,.148,8.5,.24,10.4,.24,12,0),T(7,2.8,8.2,1.9),T(7,8.8,8,6)],opts)
  draw(1,300,origin,[1,T(8.55,0,9,.95,10.4,.95,11.2,0),0,0],{...opts,kind:1})
 }

 if(T(9,0,9.3,1,18.2,1,18.6,0)>0){
  const roll=T(9,0,12,-.35,12.4,-.52,12.8,-.7,13.1,-1.15,13.4,-1.8,13.7,-2.62,14,-3.1,14.5,-Math.PI)
  const glass=T(12.7,0,14.2,1), tube=T(16,0,16.9,1)
  const x=T(9,.46,9.25,.52,9.8,.58,10.5,.62,11.5,.66,13.6,.5)
  draw(2,250,[x,T(9,mobile?.33:.5,13.8,mobile?.34:.41,16.9,mobile?.35:.5),T(9,3.8,12,5,14,5.1,16,5.6),0],
   [T(9,0,9.3,.2,9.6,.45,10,.8,10.4,1),T(9,.12,12,.09,14,.18,15.7,.18,16.4,.052,18.2,.052,18.6,0),T(9,1.5,13,2,14.5,3.6)*(1-.2*glass),T(12,6,13.2,15,13.5,15,14.1,6)],{
   cam:[0,0,roll,m],
   morph:[T(9,.04,10.6,.4,12,.09,13.4,.62,14,1,14.5,1.35,15.7,1.35,16.4,.03),glass,T(13.4,.6,14.5,2.75),tube],
   flight:[T(16,.7,16.4,.82,16.8,.98,17.2,1.08,17.6,1.22,18,1.5,18.4,1.9),T(16,0,18.4,.7),T(16,0,16.7,.6,17,.9,17.4,1.4,18,3,18.4,4.4),T(16,0,18.4,.9)]})
 }
 const y=T(18.55,mobile?.33:.5,20.2,mobile?.24:.4)
 const glow=T(18.55,0,18.8,1)
 draw(3,720,[.5,y,T(18.6,.03,18.8,.04,19.2,.09,19.6,.16,20.2,.32),T(18.6,.05,18.8,.09,19.2,.19,19.6,.45,20.2,.95)],
 [1,glow*.52,1.4,6],{cam:[0,0,T(18.6,.8,20.2,.5),m]})
 draw(3,1,[.5,y,T(18.6,.03,18.8,.04,19.2,.09,19.6,.16,20.2,.32)*innerHeight*2.15*m,0],[1,glow*6,0,0],{kind:3})
 finish()
}
}

