
'use strict';
const ASSET={art:'./assets/images/scene-art.jpg',origin:'./assets/images/scene-origin.jpg',depth:'./assets/images/scene-depth.png'};
const $=id=>document.getElementById(id.replace(/^#/,'')), scene=$('scene'), gpu=$('gpu'), soft=$('soft'), overlay=$('overlay'), prologue=$('prologue'), ctx=soft.getContext('2d'), fx=overlay.getContext('2d');
const AR=1672/941, DURATION=10.8, center=[.535,.476], reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
// Outline of the water bubble in scene-art.jpg, in artwork coordinates.
const bubbleCenter=[.536,.482], bubbleRadius=[.100,.165];
const introSeenKey = 'sunny.intro.seen.v1';
let introSeen = false;
try { introSeen = localStorage.getItem(introSeenKey) === '1'; } catch {}
document.body.classList.toggle('prologue-active', !introSeen && !reduced);

function rememberIntroSeen() {
 if (introSeen) return;
 introSeen = true;
 try { localStorage.setItem(introSeenKey, '1'); } catch {}
}

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), sm=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}, ease=x=>1-Math.pow(1-clamp(x),3);
let art,origin,depth,W=0,H=0,dpr=1,layout={x:0,y:0,w:1,h:1},start=0,elapsed=0,now=0,kickAt=-99,kickCount=0,toastUntil=0,hoverAt=-99,hover=false,down=null,ripples=[],gfx=null,finished=false,paused=false;
function load(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src})}
function sizeCanvas(canvas){
 const width=Math.max(1,Math.round(W*dpr)), height=Math.max(1,Math.round(H*dpr));
 if(canvas.width!==width)canvas.width=width;
 if(canvas.height!==height)canvas.height=height;
}
function resize(){
 W=scene.clientWidth;H=scene.clientHeight;
 dpr=Math.max(.65,Math.min(devicePixelRatio||1,1.6,1920/Math.max(W,H)));
 sizeCanvas(scene.dataset.renderer==='canvas'?soft:gpu);
 sizeCanvas(overlay);
 place();
 if(gfx)gfx.resize();
}
addEventListener('resize',resize);function place(){const h=H,w=h*AR;layout={w,h,x:(W-w)/2,y:0};scene.style.setProperty("--art-w",w+"px");scene.style.setProperty("--art-h",h+"px");return layout}
function imageXY(u,v){let L=layout;return [L.x+u*L.w,L.y+v*L.h]}
function pointUV(e){
 const rect=scene.getBoundingClientRect();
 const x=(e.clientX-rect.left)*W/rect.width, y=(e.clientY-rect.top)*H/rect.height;
 return [(x-layout.x)/layout.w,(y-layout.y)/layout.h];
}
function insideBubble(u,v){
 return ((u-bubbleCenter[0])/bubbleRadius[0])**2+((v-bubbleCenter[1])/bubbleRadius[1])**2<=1;
}
function babyKick(u=center[0],v=center[1]){if(elapsed<DURATION-.8)return; if(now-kickAt<1.4)return;kickAt=now;kickCount++;soundKick();toastUntil=now+1.65;$('#toast').classList.add('show');if(navigator.vibrate)try{navigator.vibrate(18)}catch(e){};addRipple(.5,.84,1.0);}
function addRipple(u,v,strength=.5){ripples.push({u,v,t:now,s:strength});if(ripples.length>5)ripples.shift()}
const sceneControl='button,a,dialog,input,textarea,select,label,[contenteditable],#milestone,#journey';
const tapSlop=6;
document.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&!e.isPrimary&&down?.type==='touch')down=null;
},{capture:true,passive:true});
scene.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||e.target.closest(sceneControl)||!W||!H)return;
 down={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,moved:false,onBubble:insideBubble(...pointUV(e))};
 scene.setPointerCapture(e.pointerId);
});
scene.addEventListener('pointermove',e=>{
 if(down?.id===e.pointerId){
  if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>tapSlop)down.moved=true;
  return;
 }
 if(down||e.pointerType!=='mouse'||e.buttons||e.target.closest(sceneControl))return;
 const onBubble=elapsed>DURATION-.8&&insideBubble(...pointUV(e));
 scene.classList.toggle('touchable',onBubble);
 if(onBubble&&!hover&&now-hoverAt>3){hoverAt=now;babyKick()}
 hover=onBubble;
});
scene.addEventListener('pointerup',e=>{
 if(down?.id!==e.pointerId)return;
 const tap=down;
 down=null;
 if(tap.moved||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>tapSlop)return;
 const [u,v]=pointUV(e);
 if(tap.onBubble&&insideBubble(u,v))babyKick(u,v);
 else if(v>.68&&elapsed>DURATION-.5)addRipple(u,clamp(v,.73,.98),.85);
});
function cancelScenePointer(e){if(down?.id===e.pointerId)down=null}
scene.addEventListener('pointercancel',cancelScenePointer);
scene.addEventListener('lostpointercapture',cancelScenePointer);
scene.addEventListener('pointerleave',()=>{hover=false;scene.classList.remove('touchable')});
let skipPending=false,skipTimer=0,handoffToken=0;
function afterScenePaint(fn){const token=++handoffToken;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(token===handoffToken)fn()}));}
function releaseIntro(){afterScenePaint(()=>{document.body.classList.remove('prologue-active');skipPending=false;});}
function replay(){++handoffToken;clearTimeout(skipTimer);skipPending=false;$('scene-curtain').classList.remove('cover');storySkipped=false;storyCurrent=null;beginPrologue();playMusic(true);start=prologueStart+PRELUDE;elapsed=0;kickAt=-99;kickCount=0;ripples=[];finished=false;$('#replay').hidden=true;$('#skip').hidden=false;$('#toast').classList.remove('show');}
function jumpToMain(){storySkipped=true;prologueOn=false;start=performance.now()/1000-STORY_DURATION-.1;elapsed=STORY_DURATION/3+.03;$('#intro-flash').classList.remove('burst');}
function skip() {
 if (skipPending) return;
 rememberIntroSeen();
 playMusic();
 if (!art) {
  storySkipped = true;
  return;
 }
 skipPending = true;
 if (document.body.classList.contains('prologue-active')) {
  jumpToMain();
  releaseIntro();
  return;
 }
 const curtain = $('scene-curtain');
 curtain.classList.add('cover');
 skipTimer = setTimeout(() => {
  jumpToMain();
  afterScenePaint(() => {
   curtain.classList.remove('cover');
   skipPending = false;
  });
 }, reduced ? 270 : 740);
}
$('#replay').addEventListener('click',replay);$('#skip').addEventListener('click',skip);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#infoDialog').open&&elapsed<DURATION)skip();if((e.key===' '||e.key==='Enter')&&!e.defaultPrevented&&!e.target.closest('button,input,textarea,select,[contenteditable],dialog,#angel-chat-panel')){e.preventDefault();if(elapsed<DURATION)skip();else babyKick()}});

const monthCopy=['Một khởi đầu bé nhỏ, nơi sự sống đang hình thành.','Những cấu trúc đầu tiên đang phát triển.','Bé bắt đầu có những cử động nhỏ.','Cơ thể bé dần hoàn thiện và phát triển.','Mẹ có thể bắt đầu cảm nhận những chuyển động của con.','Bé tiếp tục phát triển và có thể phản ứng với âm thanh.','Bé lớn lên, những chuyển động có thể rõ hơn.','Bé tiếp tục tăng trưởng và chuẩn bị cho những tuần cuối.','Mẹ và bé đang bước vào chặng cuối của hành trình.'];
let info={name:'Sunny',due:''},selected=null,current=null;try{let value=JSON.parse(localStorage.getItem('miracle-life-info-v4')||'{}');info={name:typeof value.name==='string'&&value.name.trim()?value.name.slice(0,40):'Sunny',due:typeof value.due==='string'?value.due:''}}catch(e){}
const monthRow=$('months');for(let i=1;i<=9;i++){let b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Khám phá tháng '+i);b.innerHTML='<span>Tháng '+i+'</span>';b.addEventListener('click',()=>{selected=i;renderInfo()});monthRow.appendChild(b)}
function renderInfo(){let weeks=null,days=null;current=null;let due=null;if(/^\d{4}-\d{2}-\d{2}$/.test(info.due)){due=new Date(info.due+'T12:00:00');let n=new Date();n.setHours(12,0,0,0);let age=280-Math.round((due-n)/86400000);if(Number.isFinite(age)&&age>=0&&age<=300){weeks=Math.floor(age/7);days=age%7;current=Math.min(9,Math.max(1,Math.ceil(age/30.44)))}}let shown=selected||current;$('#heroTitle').textContent=info.name?'Chờ ngày '+info.name+' đến':'Công chúa nhỏ của ba mẹ';$('#monthLabel').textContent=shown?'Tháng '+shown:'9 tháng yêu thương';$('#weekLabel').textContent=weeks!==null?(selected&&selected!==current?'Khám phá từng tháng':'Tuổi thai ước tính: '+weeks+' tuần '+days+' ngày'):'Hành trình của mẹ và con gái';$('#monthText').textContent=shown?monthCopy[shown-1]:'Từng tháng, một điều kỳ diệu mới. Chọn một tháng ở phía dưới để khám phá.';$('#dateLabel').textContent=due&&!isNaN(due)?'Dự sinh: '+due.toLocaleDateString('vi-VN')+' · '+(Math.ceil((due-new Date().setHours(12,0,0,0))/86400000)>0?'Còn '+Math.ceil((due-new Date().setHours(12,0,0,0))/86400000)+' ngày':'Đã đến hoặc qua ngày dự sinh'):'Chưa nhập ngày dự sinh.';[...monthRow.children].forEach((b,i)=>{b.classList.toggle('active',shown===i+1);b.classList.toggle('current',current===i+1);b.setAttribute('aria-pressed',String(shown===i+1))})}
$('#editInfo').addEventListener('click',()=>{$('babyName').value=info.name;$('dueDate').value=info.due;$('#infoDialog').showModal()});$('#closeInfo').addEventListener('click',()=>$('#infoDialog').close());$('#infoForm').addEventListener('submit',e=>{e.preventDefault();info={name:$('babyName').value.trim().slice(0,40),due:$('dueDate').value};selected=null;try{localStorage.setItem('miracle-life-info-v4',JSON.stringify(info))}catch(_){}renderInfo();$('#infoDialog').close()});renderInfo();
// Original, gentle synthesized ambient tones, disabled until the visitor opts in.
let audioContext=null,audioGain=null,audioOn=false;function soundKick(){if(!audioOn||!audioContext)return;const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.setValueAtTime(523.25,audioContext.currentTime);o.frequency.exponentialRampToValueAtTime(261.63,audioContext.currentTime+.65);g.gain.setValueAtTime(.0001,audioContext.currentTime);g.gain.exponentialRampToValueAtTime(.035,audioContext.currentTime+.04);g.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+.85);o.connect(g).connect(audioContext.destination);o.start();o.stop(audioContext.currentTime+.9)}
const music = $('sunnyMusic');
music.volume = .64;
const soundButton = $('sunnySound');
function syncMusicButton() {
 audioOn = !music.paused && !music.muted;
 const label = audioOn ? 'Tắt âm thanh' : 'Bật âm thanh';
 soundButton.setAttribute('aria-label', label);
 soundButton.title = label;
 soundButton.classList.toggle('muted', music.muted);
}
soundButton.addEventListener('click', () => {
 music.muted = !music.paused && !music.muted;
 if (music.muted) syncMusicButton();
 else playMusic();
});
async function playMusic(restart = false) {
 try {
  if (restart) music.currentTime = 0;
  if (!music.muted) await music.play();
 } catch {
  // The browser may require a user gesture before playing audio.
 }
 syncMusicButton();
}
for (const event of ['play', 'pause', 'volumechange', 'ended']) music.addEventListener(event, syncMusicButton);
syncMusicButton();
function unlockMusic(event) {
 if (event.isTrusted && !music.muted && music.paused && !event.target.closest?.('#sunnySound')) playMusic();
}
for(const event of ['pointerup','click','touchend','keydown'])document.addEventListener(event,unlockMusic,{capture:true,passive:true});

// WebGL: a depth-relief mesh, an independently modelled 3D water shell, and spatial points.
const shared=`uniform float u_aspect;vec4 project(vec3 p){float z=3.6-p.z;return vec4(p.x*3.6/u_aspect,p.y*3.6,z-3.6,z);}`;
const mainVS=`attribute vec2 a_uv;attribute float a_depth;varying vec2 v_uv;uniform float u_time,u_age;${shared} void main(){v_uv=a_uv;float z=(a_depth-.25)*.75;vec2 p=vec2((a_uv.x*2.-1.)*${AR.toFixed(8)},1.-a_uv.y*2.)*(3.6-z)/3.6;float torso=exp(-22.*pow(abs(a_uv.x-.50),2.)-17.*pow(abs(a_uv.y-.46),2.));float hair=exp(-pow((a_uv.x-.28)/.20,2.)-pow((a_uv.y-.20)/.15,2.))*(1.-smoothstep(.22,.52,a_uv.x));float lotus=smoothstep(.47,.60,a_uv.y)*(1.-smoothstep(.78,.84,a_uv.y))*smoothstep(.12,.27,abs(a_uv.x-.5));p.y+=sin(u_time*1.28)*.005*torso+hair*.023*sin(u_time*1.05+a_uv.x*12.+a_uv.y*6.)+lotus*.034*sin(u_time*.87+a_uv.x*13.);p.x+=hair*.012*cos(u_time*.82+a_uv.x*8.);gl_Position=project(vec3(p,z));}`;
const mainFS=`precision highp float;varying vec2 v_uv;uniform sampler2D u_art,u_origin;uniform float u_time,u_age,u_kick;uniform vec4 u_wave[5];uniform float u_motion;const float ar=${AR.toFixed(8)};float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}void main(){vec2 p=v_uv;float t=u_time;float age=u_age;float end=smoothstep(8.2,10.8,age);vec2 uv=p;vec2 f=(uv-vec2(.535,.476))*vec2(ar,1.);float ball=1.-smoothstep(.16,.185,length(f));float water=smoothstep(.73,.89,p.y);float petal=smoothstep(.46,.62,p.y)*(1.-smoothstep(.78,.85,p.y))*smoothstep(.10,.24,abs(p.x-.5));float hair=exp(-pow((p.x-.27)/.20,2.)-pow((p.y-.19)/.15,2.))*(1.-smoothstep(.27,.52,p.x));float petals=petal*(.55+.45*sin(p.x*38.+.8)*sin(p.x*38.+.8));uv.y+=hair*sin(t*1.1+p.x*15.+p.y*6.)*.010*u_motion;uv.x+=hair*cos(t*.93+p.y*19.)*.007*u_motion;uv.x+=sin(t*.86+p.x*16.)*.010*petals*u_motion;uv.y+=cos(t*.75+p.x*13.)*.019*petals*u_motion;uv+=ball*vec2(sin(t*.94+p.y*17.)*.0018,cos(t*.84+p.x*14.)*.0015)*u_motion;uv.x+=water*sin(p.y*115.+t*1.45)*.0009*u_motion;uv.y+=water*sin(p.x*34.+t*.9)*.0008*u_motion;
float kt=u_kick;float wave=0.;if(kt>=0.&&kt<=3.){float k=exp(-kt*2.1);vec2 foot=uv-vec2(.578,.552);float footMask=exp(-pow(abs(foot.x/.042),2.)-pow(abs(foot.y/.051),2.));float kick=sin(kt*15.)*k;uv.x-=footMask*kick*.013*ball;uv.y+=footMask*kick*.008*ball;float rad=length((uv-vec2(.582,.55))*vec2(ar,1.));float kr=rad-max(0.,kt)*.15;wave=sin(kr*100.)*exp(-abs(kr)*24.)*k*ball;uv+=normalize(f+vec2(.0001))*wave*.0045;}
vec3 glow=vec3(0.);for(int i=0;i<5;i++){vec4 w=u_wave[i];if(w.w==0.)continue;vec2 v=(p-w.xy)*vec2(ar,3.3);float r=length(v);float l=r-w.z*.35;float a=exp(-abs(l)*50.)*exp(-w.z*1.15)*w.w*water;uv.y+=sin(l*90.)*a*.003;glow+=vec3(1.,.42,.75)*a*.12;}
vec3 col=texture2D(u_art,clamp(uv,0.,1.)).rgb;col*=1.+.032*sin(t*1.14)*ball*u_motion;float shimmer=.5+.5*sin(t*1.1+p.x*22.+p.y*7.);col+=col*vec3(.045,.022,.06)*shimmer*petal*u_motion;col+=col*vec3(.025,.012,.04)*hair*(.5+.5*sin(t*2.2+p.x*45.))*u_motion;col+=vec3(.48,.28,.16)*max(0.,wave)*.13+glow;
if(age>=10.8){gl_FragColor=vec4(clamp(col,0.,1.),1.);return;}
vec2 o=p;float r0=length((p-vec2(.494,.53))*vec2(ar,2.6));o.y+=sin(r0*105.-t*2.5)*.0007*smoothstep(.43,.6,p.y);vec3 orig=texture2D(u_origin,clamp(o,0.,1.)).rgb;orig*=vec3(.90,.83,1.03);float n=noise(p*vec2(72.,42.))*.38+noise(p*vec2(230.,130.))*.09;
float mother=exp(-2.3*(pow(abs((p.x-.49)/.26),2.)+pow(abs((p.y-.36)/.38),2.)));float lotus=exp(-1.8*(pow(abs((p.x-.5)/.52),2.)+pow(abs((p.y-.71)/.26),2.)));float m=smoothstep(.16,.55,mother+smoothstep(2.3,6.0,age)*1.16-1.1+n*.24)*smoothstep(2.4,4.,age);float l=smoothstep(.1,.48,lotus+smoothstep(5.6,9.7,age)*1.24-1.02+n*.15)*smoothstep(5.3,6.1,age);float reveal=max(max(m,l),end);float edge=4.*reveal*(1.-reveal);vec3 res=mix(orig,col,reveal);res+=vec3(1.,.34,.64)*edge*.025;float seed=exp(-pow(abs((p.x-.494)*65.),2.)-pow(abs((p.y-.53)*55.),2.));res+=vec3(1.,.67,.27)*seed*.12*(1.-smoothstep(2.,4.4,age))*(.5+.5*sin(t*3.));gl_FragColor=vec4(clamp(res,0.,1.),1.);}`;
const shellVS=`attribute vec3 a_pos;varying vec3 v_normal;uniform float u_time,u_kick;${shared}void main(){vec3 n=normalize(a_pos);v_normal=n;float k=exp(-max(0.,u_kick)*2.)*step(0.,u_kick)*step(u_kick,3.);vec3 p=vec3(.119,.045,.155)+a_pos*(1.+.012*sin(u_time*1.3)+.016*k*sin(u_kick*15.+n.y*9.));gl_Position=project(p);}`;
const shellFS=`precision highp float;varying vec3 v_normal;uniform float u_age,u_time,u_kick;void main(){vec3 n=normalize(v_normal);float f=pow(1.-abs(n.z),5.);float k=exp(-max(0.,u_kick)*2.)*step(0.,u_kick)*step(u_kick,3.);vec3 c=.58+.42*cos(6.283*(vec3(0.,.33,.67)+n.y*.27+n.x*.18+u_time*.035));float pulse=exp(-pow(abs((n.y-(-.55+u_kick*.65))*9.),2.))*k;gl_FragColor=vec4(c*(f*.065+pulse*.11)*smoothstep(8.8,10.8,u_age),1.);}`;
const pointVS=`attribute vec4 a_data;varying float v_a,v_type,v_h;uniform float u_time,u_age,u_pixel;${shared}void main(){float r=a_data.w;vec3 p=a_data.xyz;p.x+=.035*sin(u_time*.31+r*71.);p.y+=.052*sin(u_time*.23+r*33.);p.z+=.024*cos(u_time*.5+r*19.);gl_Position=project(p);float size=mix(1.1,3.7,fract(r*39.));v_type=step(.96,r);size=mix(size,9.+fract(r*121.)*13.,v_type);gl_PointSize=size*u_pixel*(.85+p.z*.3);v_h=fract(r*67.);v_a=(.25+.55*pow(.5+.5*sin(u_time*1.2+r*100.),3.))*smoothstep(2.8,8.5,u_age);}`;
const pointFS=`precision highp float;varying float v_a,v_type,v_h;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float star=exp(-r*r*7.)*(1.-smoothstep(.6,1.,r));float rim=exp(-pow(abs((r-.86)*17.),2.))*(.38+.62*smoothstep(-.8,.5,-p.y-p.x*.4));float glint=exp(-length(p-vec2(-.42,-.54))*11.);float a=mix(star,rim*.45+glint*.8,v_type);vec3 c=mix(vec3(1.,.53,.79),vec3(.55,.73,1.),v_h);c=mix(c,vec3(1.,.83,.56),smoothstep(.65,1.,v_h));gl_FragColor=vec4(c*a*v_a,1.);}`;
function setupGL(){const gl=gpu.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false});if(!gl)throw Error('WebGL unavailable');
 function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 function program(v,f){let p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
 function buf(data,kind=gl.ARRAY_BUFFER){let b=gl.createBuffer();gl.bindBuffer(kind,b);gl.bufferData(kind,data,gl.STATIC_DRAW);return b}
 const attributeLocations=new WeakMap(),uniformLocations=new WeakMap(), enabledAttrs=[];
 function location(cache,p,name,lookup){
  let entries=cache.get(p);
  if(!entries){entries=new Map();cache.set(p,entries)}
  if(!entries.has(name))entries.set(name,lookup.call(gl,p,name));
  return entries.get(name);
 }
 function attr(p,name,b,size,stride=0,offset=0){
  const index=location(attributeLocations,p,name,gl.getAttribLocation);
  if(index<0)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.enableVertexAttribArray(index);
  gl.vertexAttribPointer(index,size,gl.FLOAT,false,stride,offset);
  enabledAttrs.push(index);
 }
 function loc(p,n){return location(uniformLocations,p,n,gl.getUniformLocation)}
 function uni(p,n,v){
  const uniform=loc(p,n);
  if(uniform!==null)gl.uniform1f(uniform,v);
 }
 function texture(im){let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
 let main=program(mainVS,mainFS),shell=program(shellVS,shellFS),points=program(pointVS,pointFS),at=texture(art),ot=texture(origin);let n=160,m=90,tmp=document.createElement('canvas');tmp.width=n+1;tmp.height=m+1;let c=tmp.getContext('2d');c.drawImage(depth,0,0,tmp.width,tmp.height);let dp=c.getImageData(0,0,tmp.width,tmp.height).data;let vert=[],indices=[];for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){vert.push(i/n,j/m,dp[(j*(n+1)+i)*4]/255);if(i<n&&j<m){let a=j*(n+1)+i;indices.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}}let mesh=buf(new Float32Array(vert)),mi=buf(new Uint16Array(indices),gl.ELEMENT_ARRAY_BUFFER);
 let sv=[],si=[],sN=64,sM=40;for(let j=0;j<=sM;j++)for(let i=0;i<=sN;i++){let phi=j/sM*Math.PI,th=i/sN*Math.PI*2;sv.push(.324*Math.sin(phi)*Math.cos(th),.314*Math.cos(phi),.324*Math.sin(phi)*Math.sin(th));if(i<sN&&j<sM){let a=j*(sN+1)+i;si.push(a,a+sN+1,a+1,a+1,a+sN+1,a+sN+2)}}let sb=buf(new Float32Array(sv)),sidx=buf(new Uint16Array(si),gl.ELEMENT_ARRAY_BUFFER);let ps=[];for(let i=0;i<150;i++){let seed=((Math.sin(i*149.32+3)*43758.5)%1+1)%1,rx=((Math.sin(i*29.33+7)*51253.3)%1+1)%1,ry=((Math.sin(i*51.73+9)*52356.3)%1+1)%1;ps.push((rx*2-1)*AR,(ry*2-1)*.94,-.15+seed*.69,seed)}let pb=buf(new Float32Array(ps));
 const waves=new Float32Array(20);
 gl.clearColor(0,0,0,0);
 gl.blendFunc(gl.ONE,gl.ONE);
 gl.useProgram(main);
 uni(main,'u_motion',reduced?0:1);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,at);gl.uniform1i(loc(main,'u_art'),0);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,ot);gl.uniform1i(loc(main,'u_origin'),1);
 function resetAttrs(){
  for(const index of enabledAttrs)gl.disableVertexAttribArray(index);
  enabledAttrs.length=0;
 }
 function common(p){
  uni(p,'u_aspect',W/H);
  uni(p,'u_time',Math.max(0,now-start));uni(p,'u_age',elapsed);uni(p,'u_kick',now-kickAt);
 }
 function draw(){
  gl.clear(gl.COLOR_BUFFER_BIT);
  resetAttrs();gl.useProgram(main);common(main);
  waves.fill(0);
  for(let i=0;i<ripples.length;i++){
   const r=ripples[i], offset=i*4;
   waves[offset]=r.u;waves[offset+1]=r.v;waves[offset+2]=now-r.t;waves[offset+3]=r.s;
  }
  gl.uniform4fv(loc(main,'u_wave[0]'),waves);
  attr(main,'a_uv',mesh,2,12,0);attr(main,'a_depth',mesh,1,12,8);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mi);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
  gl.enable(gl.BLEND);
  resetAttrs();gl.useProgram(shell);common(shell);attr(shell,'a_pos',sb,3);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,sidx);gl.drawElements(gl.TRIANGLES,si.length,gl.UNSIGNED_SHORT,0);
  resetAttrs();gl.useProgram(points);common(points);uni(points,'u_pixel',dpr);attr(points,'a_data',pb,4);
  gl.drawArrays(gl.POINTS,0,ps.length/4);gl.disable(gl.BLEND);
 }
 return {draw,resize:()=>gl.viewport(0,0,gpu.width,gpu.height)};
}
// Offline fallback: the original image is preserved in full; all interactions still work.
let revealLayer=document.createElement('canvas'),rctx=revealLayer.getContext('2d'),patch=document.createElement('canvas'),pctx=patch.getContext('2d');patch.width=220;patch.height=180;
function radialMask(c,w,h,cx,cy,rx,ry,strength){c.save();c.translate(cx*w,cy*h);c.scale(rx*w,ry*h);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(0,0,0,${strength})`);g.addColorStop(.53,`rgba(0,0,0,${strength})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}

const patchSurfaces=new Map();
function movingPatch(x,y,w,h,amp,phase){
 const L=layout, pw=Math.round(Math.min(420,w*art.width)), ph=Math.round(Math.min(250,h*art.height));
 if(pw<2||ph<2)return;
 const left=L.x+x*L.w, width=w*L.w;
 if(left>=W||left+width<=0)return;
 // Include the overlapping strips beyond the viewport for canvas sampling.
 const first=Math.max(0,Math.floor((-left*pw/width)/4)*4-8);
 const end=Math.min(pw,Math.ceil(((W-left)*pw/width)/4)*4+8);
 const key=pw+'x'+ph;
 let surface=patchSurfaces.get(key);
 if(!surface){
  const canvas=document.createElement('canvas');
  canvas.width=pw;canvas.height=ph;
  const context=canvas.getContext('2d');
  const mask=context.createRadialGradient(0,0,.42,0,0,1);
  mask.addColorStop(0,'#fff');mask.addColorStop(1,'#fff0');
  surface={canvas,context,mask};
  patchSurfaces.set(key,surface);
 }
 const {canvas,context:mc,mask}=surface;
 mc.clearRect(0,0,pw,ph);
 const t=Math.max(0,now-start), sx=x*art.width, sy=y*art.height, sw=w*art.width, sh=h*art.height;
 for(let j=first;j<end;j+=4){
  const a=j/pw, off=Math.sin(t*1.08+phase+a*8.4)*amp*Math.sin(a*Math.PI), strip=Math.min(5,pw-j);
  mc.drawImage(art,sx+a*sw,sy-off*sh,sw*strip/pw,sh,j,0,strip,ph);
 }
 mc.save();
 mc.globalCompositeOperation='destination-in';
 mc.translate(pw/2,ph/2);mc.scale(pw/2,ph/2);
 mc.fillStyle=mask;mc.fillRect(-1,-1,2,2);mc.restore();
 ctx.save();ctx.globalAlpha=sm(DURATION,DURATION+1.6,elapsed);
 ctx.drawImage(canvas,left,L.y+y*L.h,width,h*L.h);ctx.restore();
}
function livingMotion(){if(reduced)return;movingPatch(.085,.015,.45,.39,.050,.3);movingPatch(.04,.40,.43,.42,.045,1.2);movingPatch(.58,.38,.38,.42,.047,3.1);movingPatch(.30,.64,.41,.17,.035,2.3);}

function drawFallback(){let L=layout;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
 if(elapsed<DURATION){ctx.drawImage(origin,L.x,L.y,L.w,L.h);const m=sm(2.3,6.3,elapsed),l=sm(5.4,9.8,elapsed),whole=sm(8.4,10.8,elapsed);if(m>0||l>0||whole>0){const rw=Math.min(1400,Math.ceil(L.w*dpr)),rh=Math.max(1,Math.round(rw/AR));if(revealLayer.width!==rw||revealLayer.height!==rh){revealLayer.width=rw;revealLayer.height=rh}rctx.setTransform(1,0,0,1,0,0);rctx.globalCompositeOperation='source-over';rctx.clearRect(0,0,rw,rh);if(m>0)radialMask(rctx,rw,rh,.49,.35,.21+.22*m,.24+.3*m,m);if(l>0)radialMask(rctx,rw,rh,.5,.73,.15+.68*l,.12+.29*l,l);rctx.fillStyle=`rgba(0,0,0,${whole})`;rctx.fillRect(0,0,rw,rh);rctx.globalCompositeOperation='source-in';rctx.drawImage(art,0,0,rw,rh);rctx.globalCompositeOperation='source-over';ctx.drawImage(revealLayer,L.x,L.y,L.w,L.h)}}else{ctx.drawImage(art,L.x,L.y,L.w,L.h);livingMotion();const kt=now-kickAt;if(kt>=0&&kt<2.7){let val=Math.sin(kt*15)*Math.exp(-kt*2.1);let x=.548,y=.502,w=.064,h=.112;let sx=x*art.width,sy=y*art.height,sw=w*art.width,sh=h*art.height;pctx.clearRect(0,0,220,180);pctx.globalCompositeOperation='source-over';for(let j=0;j<180;j+=3){let f=Math.sin(Math.PI*j/180)**2,off=val*f*15;pctx.drawImage(art,sx-off*sw/220,sy+j*sh/180,sw,sh*3/180,0,j,220,3.1)}pctx.globalCompositeOperation='destination-in';let g=pctx.createRadialGradient(110,90,38,110,90,108);g.addColorStop(0,'#fff');g.addColorStop(1,'#fff0');pctx.fillStyle=g;pctx.fillRect(0,0,220,180);pctx.globalCompositeOperation='source-over';ctx.drawImage(patch,L.x+x*L.w,L.y+y*L.h,w*L.w,h*L.h)}}}
function drawOverlay(){fx.setTransform(dpr,0,0,dpr,0,0);fx.clearRect(0,0,W,H);const L=layout,t=Math.max(0,now-start),kt=now-kickAt;fx.globalCompositeOperation='screen';const a=sm(2.4,9,elapsed);if(!gfx&&!reduced){for(let i=0;i<85;i++){let s=Math.sin(i*19.11+3)*43578.5453,r=s-Math.floor(s),q=Math.sin(i*71.14+7)*16834.11,q2=q-Math.floor(q);let u=r+.012*Math.sin(t*.3+i),v=q2+.018*Math.cos(t*.25+i);let [x,y]=imageXY(u,v);let alpha=(.14+.46*Math.pow(.5+.5*Math.sin(t*1.4+i),3))*a;let size=(.55+(r*.8))*Math.max(.6,L.h/900);fx.fillStyle=`rgba(${i%3===0?'255,203,143':i%3===1?'220,150,255':'162,205,255'},${alpha})`;fx.beginPath();fx.arc(x,y,size,0,Math.PI*2);fx.fill()}}
 if(elapsed<3.8){let [x,y]=imageXY(.494,.53);let pulse=(.8+.2*Math.sin(t*3.1))*(1-sm(2.3,3.8,elapsed));let g=fx.createRadialGradient(x,y,0,x,y,L.h*.115);g.addColorStop(0,`rgba(255,224,164,${.32*pulse})`);g.addColorStop(.25,`rgba(255,176,88,${.11*pulse})`);g.addColorStop(1,'rgba(255,180,80,0)');fx.fillStyle=g;fx.fillRect(x-L.h*.12,y-L.h*.12,L.h*.24,L.h*.24);for(let i=0;i<3;i++){let q=(t*.34+i/3)%1;fx.strokeStyle=`rgba(255,190,104,${.18*(1-q)*pulse})`;fx.lineWidth=1.1;fx.beginPath();fx.ellipse(x,y+L.h*.027,L.h*(.02+q*.42),L.h*(.006+q*.105),0,0,Math.PI*2);fx.stroke()}}
 if(kt>=0&&kt<2.7){let [x,y]=imageXY(.58,.55),[bx,by]=imageXY(...center),r=L.h*.17;fx.save();fx.beginPath();fx.ellipse(bx,by,L.w*.104,L.h*.17,0,0,Math.PI*2);fx.clip();for(let i=0;i<3;i++){let q=(kt-i*.14)*.72;if(q<0||q>1)continue;fx.strokeStyle=`rgba(255,212,225,${.42*Math.pow(1-q,2)})`;fx.lineWidth=1.3;fx.beginPath();fx.ellipse(x,y,r*q,r*q*.78,0,0,Math.PI*2);fx.stroke()}let g=fx.createRadialGradient(x,y,0,x,y,r*.52);g.addColorStop(0,`rgba(255,205,140,${.22*Math.exp(-kt*2.6)})`);g.addColorStop(1,'rgba(255,150,200,0)');fx.fillStyle=g;fx.fillRect(x-r,y-r,r*2,r*2);fx.restore()}
 for(const r of ripples){let q=now-r.t;if(q>3.7)continue;let [x,y]=imageXY(r.u,r.v);for(let i=0;i<2;i++){let v=q-i*.17;if(v<0)continue;let rr=(v*.25+.018)*L.h;fx.lineWidth=Math.max(.7,1.4*(1-v/4));fx.strokeStyle=`rgba(255,176,230,${.26*r.s*Math.exp(-v*1.05)})`;fx.beginPath();fx.ellipse(x,y,rr,rr*.26,0,0,Math.PI*2);fx.stroke()}}
 fx.globalCompositeOperation='source-over';}

function ambientLife(){if(reduced||elapsed<4)return;const L=layout,t=Math.max(0,now-start),a=sm(4,10.8,elapsed);fx.globalCompositeOperation='screen';
for(let i=0;i<7;i++){let q=(t*.085+i/7)%1,[x,y]=imageXY(.50,.851);fx.strokeStyle=`rgba(${i%2?'255,189,222':'255,217,159'},${a*.095*(1-q)})`;fx.lineWidth=.7+1.1*(1-q);fx.beginPath();fx.ellipse(x,y,L.w*(.035+q*.46),L.h*(.012+q*.105),0,0,Math.PI*2);fx.stroke()}
for(let i=0;i<19;i++){let side=i%2===0,seed=(Math.sin(i*77.21)*43758.54)%1;seed=seed-Math.floor(seed);let u=(side?.08:.75)+seed*.16+.018*Math.sin(t*.52+i),v= .92-((t*.022+seed+i*.193)%1)*.92,[x,y]=imageXY(u,v),r=L.h*(.0045+.009*seed),alpha=a*(.12+.14*seed)*Math.pow(Math.sin(Math.PI*((t*.022+seed+i*.193)%1)),.7);if(x<0||x>W)continue;fx.strokeStyle=`rgba(220,177,255,${alpha})`;fx.lineWidth=.85;fx.beginPath();fx.arc(x,y,r,0,Math.PI*2);fx.stroke();fx.strokeStyle=`rgba(255,229,245,${alpha*.8})`;fx.lineWidth=1.1;fx.beginPath();fx.arc(x,y,r*.88,3.72,4.68);fx.stroke();let g=fx.createRadialGradient(x-r*.35,y-r*.42,0,x,y,r);g.addColorStop(0,`rgba(255,211,240,${alpha*.40})`);g.addColorStop(1,'rgba(150,90,220,0)');fx.fillStyle=g;fx.fillRect(x-r,y-r,r*2,r*2)}
for(let i=0;i<22;i++){let q=(t*.12+i/22)%1;let u=.48-.33*q+.028*Math.sin(q*6+i*.4),v=.105+.105*Math.sin(q*4.6)+.022*Math.sin(t*.85+i*.4);let [x,y]=imageXY(u,v);fx.fillStyle=`rgba(255,208,235,${a*.32*Math.sin(q*Math.PI)})`;fx.beginPath();fx.arc(x,y,.7+(i%3)*.32,0,Math.PI*2);fx.fill()}
fx.globalCompositeOperation='source-over';}

let threeDraw = null;
let prologueOpaque = false;
let storyCurrent = null;
const letter = $('letterDialog');
const letterBlocks = [...letter.querySelectorAll(':scope > :is(h2, p:not(.sunny-about-link), .letter-story-block)')];
const sceneStart = letterBlocks.indexOf(letter.querySelector('[data-story-scene]'));
const prologueCards = letterTimeline(letterBlocks.slice(0, sceneStart));
const sceneCards = letterTimeline(letterBlocks.slice(sceneStart));
const PRELUDE = prologueCards.at(-1).end;
const STORY_DURATION = Math.max(DURATION * 3, sceneCards.at(-1).end);
const creditsTrack = $('credits-track');
$('prologue').querySelector('.intro-mast').textContent = letter.querySelector('.little').textContent;

function letterTimeline(blocks) {
 let end = 0;
 return blocks.map(block => {
  const wordCount = block.textContent.trim().split(/\s+/u).length;
  const start = end;
  end += Math.max(5, wordCount / 3.7 + 1.6);
  return { block, start, end, long: wordCount >= 40 };
 });
}

function letterCardAt(cards, time) {
 return cards.find(card => time < card.end) ?? cards.at(-1);
}

function copyLetterBlock(card) {
 const block = card.block.cloneNode(true);
 block.removeAttribute('id');
 block.removeAttribute('data-story-scene');
 return block;
}

function fadeEase(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
function letterCardOpacity(card, time) {
 return Math.min(fadeEase((time - card.start) / 1.4), fadeEase((card.end - time) / 1.4));
}

function updateStory() {
 const time = now - start;
 const words = $('storyWords');
 const done = !prologueOn && (storySkipped || time >= STORY_DURATION);
 if (done && !storySkipped) rememberIntroSeen();
 document.body.classList.toggle('story-done', done);
 document.body.classList.toggle('sun-awake', !prologueOn && (storySkipped || time >= 29));
 if (prologueOn || time < 0 || done) {
  words.classList.remove('visible');
  if(words.style.opacity!=='0')words.style.opacity = '0';
  return;
 }
 const card = letterCardAt(sceneCards, time);
 if (card !== storyCurrent) {
  storyCurrent = card;
  $('storyVerse').replaceChildren(copyLetterBlock(card));
 }
 words.style.opacity = String(letterCardOpacity(card, time));
 words.classList.add('visible');
}

let storySkipped=false;
const originalSkip=skip, originalReplay=replay;
// Existing controls also update the extended narrative state.
// Replay and skip are handled by the synchronized scene handoff above.
// Three.js is progressive enhancement. Existing offline WebGL/Canvas always works.
(async()=>{try{if(reduced||new URLSearchParams(location.search).has('compat'))return;const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');const r=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});r.setPixelRatio(Math.min(devicePixelRatio||1,1.5));r.setClearColor(0,0);$('threeFX').appendChild(r.domElement);const sc=new T.Scene(), c=new T.PerspectiveCamera(55,1,.1,100);c.position.z=12;c.lookAt(0,0,0);const N=720, p=new Float32Array(N*3),colors=new Float32Array(N*3), seed=[];for(let i=0;i<N;i++){seed.push([Math.random(),Math.random(),Math.random()]);let co=new T.Color().setHSL(.72+seed[i][1]*.28,.77,.73);colors.set([co.r,co.g,co.b],i*3)}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('color',new T.BufferAttribute(colors,3));const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=64;const tc=texCanvas.getContext('2d'),g=tc.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.13,'#ffffffbb');g.addColorStop(.42,'#ffffff30');g.addColorStop(1,'#ffffff00');tc.fillStyle=g;tc.fillRect(0,0,64,64);const mat=new T.PointsMaterial({size:.10,map:new T.CanvasTexture(texCanvas),vertexColors:true,transparent:true,opacity:.65,depthWrite:false,blending:T.AdditiveBlending});sc.add(new T.Points(geo,mat));const bubbles=[];for(let i=0;i<12;i++){let m=new T.Mesh(new T.SphereGeometry(.07+i%4*.025,16,12),new T.MeshBasicMaterial({color:i%2?0xffa9df:0xaacaff,transparent:true,opacity:.16,wireframe:true,depthWrite:false}));sc.add(m);bubbles.push(m)}let oldW=0,oldH=0;threeDraw=(t)=>{try{if(W<1||H<1)return;if(W!==oldW||H!==oldH){oldW=W;oldH=H;r.setSize(W,H,false);c.aspect=W/H;c.updateProjectionMatrix()}const a=sm(0,3,elapsed),k=now-kickAt,pulse=k>=0&&k<3?Math.exp(-k*1.5):0;for(let i=0;i<N;i++){const [u,v,w]=seed[i],ang=u*Math.PI*2+t*(.025+w*.03),rad=(1.2+v*5)*(1+pulse*.12);p[i*3]=Math.cos(ang)*rad*Math.min(1.5,c.aspect);p[i*3+1]=Math.sin(ang)*rad*.82+.24*Math.sin(t*.6+i);p[i*3+2]=w*6-3+.4*Math.cos(t*.5+i)}geo.attributes.position.needsUpdate=true;mat.opacity=(.23+.35*pulse)*a;for(let i=0;i<bubbles.length;i++){const b=bubbles[i],q=(t*.055+i/12)%1;b.position.set(Math.sin(i*8.4+t*.4)*4*Math.min(1,c.aspect),-4+q*8,Math.sin(i)*2);b.material.opacity=.13*a*Math.sin(q*Math.PI);b.rotation.y=t*.2+i;}r.render(sc,c)}catch(e){threeDraw=null;r.dispose();r.domElement.remove()}};document.body.dataset.three='active'}catch(e){document.body.dataset.three='unavailable'}})();


let introRenderer=null;
function createIntroRenderer(){const cv=$('#intro-space');let gl=null;if(!new URLSearchParams(location.search).has('compat'))try{gl=cv.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:'low-power'})}catch(e){};if(gl){try{
const vs=`attribute vec4 a_seed;uniform float u_time,u_aspect,u_pixel;varying float v_a,v_h;void main(){float r=a_seed.x, q=a_seed.y, z=a_seed.z, k=a_seed.w;float phi=6.283185*r+u_time*(.055+q*.025);float rad=1.0+3.8*q;vec3 p=vec3(rad*cos(phi)*1.4,rad*sin(phi)*.62,5.*z-2.5);p.y+=.24*sin(phi*2.+u_time*.32)+mod(u_time*.12+k*5.,5.)-2.5;p.x+=.18*sin(u_time*.4+q*20.);float depth=8.0-p.z;gl_Position=vec4(p.x*1.55/u_aspect,p.y*1.55,0.,depth*.65);gl_PointSize=(2.+8.*pow(k,4.))*u_pixel*(8./depth);v_h=q;v_a=(.18+.62*pow(.5+.5*sin(u_time*1.6+k*50.),2.))*(.55+.45*z);}`;
const fs=`precision mediump float;varying float v_a,v_h;void main(){float d=length(gl_PointCoord-.5)*2.;float f=exp(-d*d*4.8)*(1.-smoothstep(.65,1.,d));vec3 c=mix(vec3(1.,.74,.37),vec3(.83,.57,1.),smoothstep(.42,.85,v_h));gl_FragColor=vec4(c*f*v_a,f*v_a);}`;
function sh(type,code){let o=gl.createShader(type);gl.shaderSource(o,code);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o;}let pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));gl.useProgram(pg);let data=new Float32Array(600*4);for(let i=0;i<data.length;i++){let q=Math.sin(i*127.1+38.7)*43758.5453;data[i]=q-Math.floor(q);}let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);let a=gl.getAttribLocation(pg,'a_seed');gl.vertexAttribPointer(a,4,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(a);const time=gl.getUniformLocation(pg,'u_time'),aspect=gl.getUniformLocation(pg,'u_aspect'),pixel=gl.getUniformLocation(pg,'u_pixel');gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);$('#prologue').dataset.renderer='webgl';return(t,w,h,d)=>{gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(time,t);gl.uniform1f(aspect,w/h);gl.uniform1f(pixel,d);gl.drawArrays(gl.POINTS,0,data.length/4)};
}catch(e){console.warn('Intro WebGL:',e.message);let replacement=cv.cloneNode();cv.replaceWith(replacement);return createIntroCanvas(replacement);}}return createIntroCanvas(cv);}
function createIntroCanvas(cv){let c=cv.getContext('2d');$('#prologue').dataset.renderer='canvas';return(t,w,h,d)=>{c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';for(let i=0;i<140;i++){let r=((Math.sin(i*127.1+9)*43758.5453)%1+1)%1,s=((Math.sin(i*31.7)*12345.678)%1+1)%1,z=.4+r*.6,x=w*(s+.06*Math.sin(t*.26+i)),y=h*((1+r-t*.025*z)%1),a=(.13+.46*(.5+.5*Math.sin(t*1.3+i)))*z;c.fillStyle=i%3===0?`rgba(255,199,110,${a})`:`rgba(221,160,255,${a})`;c.beginPath();c.arc(x,y,.7+z*1.4,0,Math.PI*2);c.fill();}c.globalCompositeOperation='source-over';};}
function drawIntroSpace(t){if(reduced)return;if(!introRenderer)introRenderer=createIntroRenderer();let cv=$('#intro-space'),w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,1.5);let pw=Math.round(w*d),ph=Math.round(h*d);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;}introRenderer(t,w,h,d);}

let prologueStart = 0, prologueOn = false, prologueCurrent = null;
function appendLetterCover(view, title) {
 const kicker = document.createElement('div');
 kicker.className = 'credit-kicker';
 kicker.textContent = letter.querySelector('#letterTitle + p').textContent;

 const emphasis = document.createElement('strong');
 emphasis.append(...title.childNodes);
 title.append(emphasis);

 const sign = document.createElement('p');
 sign.className = 'credit-sign';
 sign.textContent = document.querySelector('#cinemaFooter .sunny-subtitle').textContent + '.';
 view.append(kicker, title, sign);
}

function showPrologueCard(time) {
 const card = letterCardAt(prologueCards, time);
 if (card !== prologueCurrent) {
  prologueCurrent = card;
  const view = document.createElement('section');
  view.className = 'credit-block';
  view.classList.toggle('credit-long', card.long);
  const block = copyLetterBlock(card);
  block.classList.add(block.tagName === 'H2' ? 'credit-title' : 'credit-verse');
  if (card.block.id === 'letterTitle') appendLetterCover(view, block);
  else view.append(block);
  creditsTrack.replaceChildren(view);
 }
 const view = creditsTrack.firstElementChild;
 const opacity = letterCardOpacity(card, time);
 view.style.opacity = String(opacity);
 view.style.visibility = opacity > 0 ? 'visible' : 'hidden';
 view.setAttribute('aria-hidden', String(opacity === 0));
}

function beginPrologue(){prologueOpaque=false;prologueStart=performance.now()/1000;prologueOn=true;document.body.classList.add('prologue-active');$('#prologue').classList.remove('quick-close');$('#intro-flash').classList.remove('burst');$('#intro-progress').firstElementChild.style.width='0%';$('#journalButton').hidden=true;introStage=-1;showPrologueCard(0);}
function endPrologue(){if(!prologueOn)return;prologueOn=false;start=prologueStart+PRELUDE;$('#intro-flash').classList.remove('burst');releaseIntro();}
function tickPrologue() {
 if (!prologueOn) return;
 const time = Math.max(0, now - prologueStart);
 showPrologueCard(time);
 $('#intro-progress').firstElementChild.style.width = Math.min(1, time / PRELUDE) * 100 + '%';
 drawIntroSpace(time);
 if (time >= PRELUDE) endPrologue();
}
$('#openNow').addEventListener('click',skip);

$('#letterButton').addEventListener('click',()=>{$('#letterDialog').showModal();$('#letterDialog').scrollTop=0});$('#closeLetter').addEventListener('click',()=>$('#letterDialog').close());
$('#journalButton').addEventListener('click',()=>$('#journalDialog').showModal());$('#closeJournal').addEventListener('click',()=>$('#journalDialog').close());
$('#fullscreenButton').addEventListener('click',async()=>{try{if(document.fullscreenElement){await document.exitFullscreen()}else{await document.documentElement.requestFullscreen()}}catch(e){$('#fullscreenButton').title='Trình duyệt không hỗ trợ toàn màn hình'}});document.addEventListener('fullscreenchange',()=>{resize();$('#fullscreenButton').setAttribute('aria-label',document.fullscreenElement?'Thoát toàn màn hình':'Toàn màn hình')});

let introStage=-1;const chapterTitles=['01 / Khởi nguồn','02 / Vòng tay mẹ','03 / Hoa sen nở','04 / Phép màu'];
const chapterHints=['Một hạt sáng, một phép màu...','Từ ánh sáng, mẹ ôm lấy con.','Bảy sắc màu của sự sống.','Con gái là điều kỳ diệu của ba mẹ.'];
const chapters=[['Hạt mầm ánh sáng','Mọi điều kỳ diệu bắt đầu từ một điểm sáng.'],['Vòng tay của mẹ','Từ ánh sáng, mẹ ôm lấy con.'],['Hoa sen thức giấc','Bảy sắc màu nở ra trên mặt nước.'],['Công chúa nhỏ','Con gái là điều kỳ diệu của ba mẹ.']];
function updateUI(){
 updateStory();
 const stage=elapsed<2.4?0:elapsed<5.4?1:elapsed<8.3?2:3;
 if(stage!==introStage){
  introStage=stage;
  $('introIndex').textContent='0'+(stage+1)+' / 04';
  $('introTitle').textContent=chapters[stage][0];
  $('introLine').textContent=chapters[stage][1];
  $('chapterLine').textContent=chapters[stage][0];
  $('chapterDetail').textContent=chapters[stage][1];
  $('chapter').textContent=chapterTitles[stage];
  $('hint').textContent=chapterHints[stage];
 }
 const ready=elapsed>=DURATION;
 if(!finished||!ready){
  scene.classList.toggle('ready',ready);
  scene.classList.toggle('opening',!ready);
  $('introProgress').firstElementChild.style.width=Math.min(100,elapsed/DURATION*100)+'%';
 }
 if(ready&&!finished){
  finished=true;
  $('journalButton').hidden=false;
  $('chapterLine').textContent='Chào mừng Sunny đến với thế giới!';
  $('chapterDetail').textContent='Chạm nhẹ vào bong bóng để gửi yêu thương đến con';
  $('skip').hidden=storySkipped||now-start>=STORY_DURATION;
  $('replay').hidden=!$('skip').hidden;
  $('chapter').textContent='04 / Phép màu';
  $('hint').textContent='Chạm nhẹ vào bụng mẹ';
  $('status').style.display='none';
 }
 if(!$('skip').hidden&&(storySkipped||(!prologueOn&&now-start>=STORY_DURATION))){
  $('skip').hidden=true;$('replay').hidden=false;
 }
 if(now>toastUntil)$('toast').classList.remove('show');
}
function frame(ms){
 now=ms/1000;
 elapsed=Math.max(0,(now-start)/3);
 if(ripples.length&&now-ripples[0].t>=3.7)ripples=ripples.filter(r=>now-r.t<3.7);
 // Replay fades in over the live scene. Stop drawing it only when fully covered.
 if(prologueOn&&!prologueOpaque)prologueOpaque=getComputedStyle(prologue).opacity==='1';
 const covered=prologueOn&&prologueOpaque;
 if(!covered){
  if(gfx){try{gfx.draw()}catch(e){console.warn('WebGL renderer stopped:',e);fallback()}}
  if(!gfx)drawFallback();
  drawOverlay();
  ambientLife();
 }
 // When the intro ends, the next frame paints the scene before the two-frame handoff reveals it.
 tickPrologue();
 updateUI();
 if(!covered&&threeDraw)threeDraw(now);
 requestAnimationFrame(frame);
}
function fallback(){gfx=null;sizeCanvas(soft);gpu.style.display='none';soft.style.display='block';$('#mode').textContent='Chế độ tương thích';scene.dataset.renderer='canvas';}
gpu.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
(async () => {
 try {
  [art, origin, depth] = await Promise.all([load(ASSET.art), load(ASSET.origin), load(ASSET.depth)]);
  $('#backdrop').style.backgroundImage = `url(${ASSET.art})`;
  resize();
  try {
   if (new URLSearchParams(location.search).has('compat')) throw Error('compatibility mode requested');
   gfx = setupGL();
   gpu.style.display = 'block';
   soft.style.display = 'none';
   $('#mode').textContent = 'WebGL 3D';
   scene.dataset.renderer = 'webgl';
  } catch (error) {
   console.warn(error.message);
   fallback();
  }
  $('#status').style.display = 'none';
  if (introSeen || reduced) {
   jumpToMain();
   releaseIntro();
  } else {
   beginPrologue();
   start = prologueStart + PRELUDE;
  }
  now = performance.now() / 1000;
  window.__lotus = { kick: () => babyKick(), skip, replay, get state() {
   return { renderer: scene.dataset.renderer, elapsed, kickCount, zoom: 1,
    viewport: { width: W, height: H }, artwork: { width: layout.w, height: layout.h, x: layout.x, y: layout.y },
    ripples: ripples.length };
  } };
  requestAnimationFrame(frame);
 } catch (error) {
  $('#status').style.display = 'none';
  $('#fallbackMessage').style.display = 'block';
  console.error(error);
 }
})();
