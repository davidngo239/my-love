
(()=>{ 'use strict';
const el=document.getElementById('angelCompanion'), chat=document.getElementById('angelChat'), log=chat.querySelector('.ac-log'), form=chat.querySelector('form'), input=chat.querySelector('textarea'), send=chat.querySelector('.ac-send'), status=document.getElementById('angelConnection');
// Self-contained articulated WebGL companion. No external model or library.
// The approved illustrated character is mapped onto a deformable 3D relief mesh.
// Independent shoulder/wing deformation, depth, perspective, fabric and hair motion.
// The source artwork is embedded, and the same geometry also renders on Canvas.
function makeAngel3D(host){
 const texture=new Image();const rigAssets={"body":"./assets/images/angel-body.webp","sprites":{"leftHand":{"src":"./assets/images/angel-left-hand.webp","root":[81.49599999999998,31.704000000000008],"tip":[27.73600000000002,27.608000000000004],"width":95,"height":59},"rightHand":{"src":"./assets/images/angel-right-hand.webp","root":[11.256000000000085,21.656000000000006],"tip":[53.49599999999998,27.80000000000001],"width":75,"height":61},"nearFoot":{"src":"./assets/images/angel-near-foot.webp","root":[59.360000000000014,25.440000000000055],"tip":[20.95999999999998,68.44799999999998],"width":83,"height":87},"farFoot":{"src":"./assets/images/angel-far-foot.webp","root":[43.31999999999999,32.08000000000004],"tip":[11.064000000000021,97.61599999999999],"width":72,"height":107}}};texture.src=rigAssets.body;
 const frontalTexture=new Image();frontalTexture.src="./assets/images/angel-frontal.webp";
 // Preserve the original facial proportions. A smooth, fold-free facial island
 // levels the gaze as a unit, with gentle correction of the foreshortened cheek.
 function frontDelta(u,v){
  const X=u*768,Y=v*1024,W=smooth(345,422,X)*smooth(680,594,X)*smooth(-8,55,Y)*smooth(335,254,Y),a=.385,c=Math.cos(a),si=Math.sin(a),x=X-513,y=Y-151;
  const jaw=Math.exp(-(((X-525)/58)**2+((Y-231)/44)**2)),mid=Math.exp(-(((X-543)/32)**2+((Y-166)/35)**2)),eye=Math.exp(-(((X-540)/34)**2+((Y-125)/29)**2));
  const dx=(c-1)*x-si*y+13*jaw-8*mid+(X-540)*.10*eye,dy=si*x+(c-1)*y;
  return [W*dx/768*.85,W*dy/1024*1.14];
 }
 const blendSurface=document.createElement('canvas'),blendCtx=blendSurface.getContext('2d');blendSurface.width=768;blendSurface.height=1024;let frameTexture=texture,frontTex=null,frontUniform=null,frontMix=0,textureMix=-1;
 const sprites={};for(const [key,asset] of Object.entries(rigAssets.sprites)){const img=new Image();img.src=asset.src;sprites[key]={...asset,img};}
 const backLimbs=document.createElement('canvas'),frontLimbs=document.createElement('canvas');backLimbs.className='angel-limbs angel-limbs-back';frontLimbs.className='angel-limbs angel-limbs-front';backLimbs.setAttribute('aria-hidden','true');frontLimbs.setAttribute('aria-hidden','true');host.prepend(backLimbs);host.appendChild(frontLimbs);const backCtx=backLimbs.getContext('2d',{alpha:true}),frontCtx=frontLimbs.getContext('2d',{alpha:true});
 let cv=document.createElement('canvas');cv.className='angel-3d';cv.setAttribute('aria-hidden','true');host.insertBefore(cv,frontLimbs);
 let gl=null,ctx=null,prog=null,buf=null,idx=null,tex=null,position=null,uvloc=null;
 try{gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power',preserveDrawingBuffer:true})}catch(e){}
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
 function initGL(){
  function sh(type,source){const q=gl.createShader(type);gl.shaderSource(q,source);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q));return q}
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,`attribute vec3 point;attribute vec2 uv;varying vec2 v;void main(){v=uv;gl_Position=vec4(point.xy,point.z,1.);}`));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D art;uniform sampler2D frontal;uniform float frontalMix;varying vec2 v;void main(){vec4 c=mix(texture2D(art,v),texture2D(frontal,v),frontalMix);if(c.a<.008)discard;gl_FragColor=c;}`));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
  position=gl.getAttribLocation(prog,'point');uvloc=gl.getAttribLocation(prog,'uv');buf=gl.createBuffer();idx=gl.createBuffer();tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);gl.uniform1i(gl.getUniformLocation(prog,'art'),0);frontUniform=gl.getUniformLocation(prog,'frontalMix');gl.uniform1i(gl.getUniformLocation(prog,'frontal'),1);frontTex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,frontTex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,frontalTexture.complete&&frontalTexture.naturalWidth?frontalTexture:texture);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
 }
 function fallback(){gl=null;let next=document.createElement('canvas');next.className=cv.className;next.setAttribute('aria-hidden','true');cv.replaceWith(next);cv=next;ctx=cv.getContext('2d',{alpha:true});}
 if(!gl)ctx=cv.getContext('2d',{alpha:true});
 let loaded=false,mesh=null,last=0;
 function gaussian(x,y,cx,cy,rx,ry){return Math.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2))}
 function polygonWeight(x,y,poly){let inside=false,d=1e3;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let [ax,ay]=poly[j],[bx,by]=poly[i];if((ay>y)!=(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;let dx=bx-ax,dy=by-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));d=Math.min(d,Math.hypot(x-ax-dx*t,y-ay-dy*t));}return inside?1:smooth(.065,0,d)}
 // Anatomical influence masks, in the coordinates of the approved artwork.
 const regions={
  leftWing:[[.075,.218],[.17,.222],[.34,.242],[.46,.258],[.575,.327],[.52,.387],[.41,.416],[.25,.399],[.12,.343]],
  rightWing:[[.744,.307],[.82,.248],[.93,.172],[.948,.193],[.95,.269],[.911,.338],[.81,.386],[.75,.351]],
  leftArm:[[.574,.326],[.609,.356],[.564,.39],[.465,.432],[.358,.463],[.259,.459],[.245,.436],[.344,.427],[.464,.386],[.532,.355]],
  rightArm:[[.752,.337],[.798,.365],[.857,.405],[.923,.429],[.988,.432],[.995,.463],[.948,.473],[.883,.449],[.814,.406],[.77,.381]],
  bentLeg:[[.57,.65],[.658,.646],[.683,.705],[.657,.744],[.575,.776],[.463,.813],[.36,.86],[.327,.853],[.339,.811],[.427,.771],[.508,.735],[.564,.712]],
  longLeg:[[.572,.734],[.61,.77],[.557,.81],[.479,.852],[.404,.917],[.353,.983],[.314,.995],[.31,.949],[.346,.891],[.413,.836],[.475,.799]],
  head:[[.54,.035],[.68,.012],[.758,.055],[.786,.124],[.76,.203],[.704,.246],[.704,.29],[.63,.283],[.62,.235],[.561,.22],[.532,.151]],
  hair:[[.04,.092],[.19,.086],[.39,.102],[.54,.023],[.65,.015],[.76,.056],[.822,.16],[.802,.27],[.744,.235],[.749,.117],[.67,.044],[.55,.12],[.534,.252],[.44,.286],[.28,.244],[.15,.244],[.032,.22]],
  skirt:[[.61,.393],[.753,.405],[.778,.485],[.879,.59],[.854,.704],[.771,.772],[.65,.837],[.53,.844],[.401,.872],[.247,.808],[.105,.8],[.019,.709],[.008,.595],[.078,.475],[.231,.48],[.384,.511],[.484,.462]],
 };
 function mask(u,v,key,feather=.035){const p=regions[key];let inside=false,dd=1;for(let i=0,j=p.length-1;i<p.length;j=i++){let [ax,ay]=p[j],[bx,by]=p[i];if((ay>v)!=(by>v)&&u<(bx-ax)*(v-ay)/(by-ay)+ax)inside=!inside;let dx=bx-ax,dy=by-ay,q=clamp(((u-ax)*dx+(v-ay)*dy)/(dx*dx+dy*dy));dd=Math.min(dd,Math.hypot(u-ax-dx*q,v-ay-dy*q));}return inside?1:smooth(feather,0,dd);}
 function build(){let nx=gl?37:20,ny=gl?49:27,V=[],indices=[],source=[];const iw=texture.naturalWidth,ih=texture.naturalHeight;
  // Fine facial mesh even on the CPU fallback, so the two eyelids deform separately.
  function coords(n,extra){return [...new Set([...Array.from({length:n+1},(_,i)=>i/n),...extra])].sort((a,b)=>a-b)}
  const us=coords(nx,[.595,.612,.631,.648,.666,.683,.702,.717,.735,.754]),vs=coords(ny,[.103,.115,.125,.136,.145,.155,.166,.177,.193,.211,.232,.25,.268]);
  const scan=document.createElement('canvas');scan.width=iw;scan.height=ih;const sc=scan.getContext('2d');sc.drawImage(texture,0,0);const pixels=sc.getImageData(0,0,iw,ih).data;
  // Integral alpha coverage lets the Canvas renderer skip fully transparent cells.
  const stride=iw+1,integral=new Uint32Array(stride*(ih+1));for(let j=0;j<ih;j++){let row=0;for(let i=0;i<iw;i++){row+=pixels[(j*iw+i)*4+3]>4?1:0;integral[(j+1)*stride+i+1]=integral[j*stride+i+1]+row}}
  function occupied(u,v,uu,vv){let x=Math.max(0,Math.floor(u*iw)-2),y=Math.max(0,Math.floor(v*ih)-2),x2=Math.min(iw,Math.ceil(uu*iw)+2),y2=Math.min(ih,Math.ceil(vv*ih)+2);return integral[y2*stride+x2]-integral[y2*stride+x]-integral[y*stride+x2]+integral[y*stride+x]>0}
  for(const v of vs)for(const u of us){
   const la=mask(u,v,'leftArm',.021),ra=mask(u,v,'rightArm',.021),leg1=mask(u,v,'bentLeg',.022),leg2=mask(u,v,'longLeg',.020),head=mask(u,v,'head',.045),hair=mask(u,v,'hair',.045)*(1-head*.96),skirt=mask(u,v,'skirt',.035)*(1-Math.max(leg1,leg2)*.93)*(1-Math.max(la,ra)*.9);
   const wl=mask(u,v,'leftWing',.04)*smooth(.60,.22,u)*(1-Math.max(la,head)),wr=mask(u,v,'rightWing',.032)*smooth(.74,.91,u)*(1-Math.max(ra,head));
   const face=gaussian(u,v,.665,.16,.11,.115),body=gaussian(u,v,.66,.37,.12,.14),z=.11*face+.062*body+.026*skirt-.055*(wl+wr)-.025*hair;
   const skull=Math.max(head,gaussian(u,v,.654,.133,.138,.143)*smooth(.31,.23,v),hair*gaussian(u,v,.65,.14,.17,.19));
   const neck=gaussian(u,v,.686,.262,.056,.073)*smooth(.348,.272,v);
   const headRig=Math.max(skull,neck*.82),neckRig=neck*(1-skull*.8);
   const [fx,fy]=frontDelta(u,v);V.push({u,v,z,wl,wr,la,ra,fx,fy,leg1:leg1*(1-leg2*.86),leg2,head,hair,skirt,headRig,neckRig,
    leftElbow:la*smooth(.52,.38,u),leftWrist:la*smooth(.375,.28,u),rightElbow:ra*smooth(.80,.91,u),rightWrist:ra*smooth(.89,.98,u),
    bentKnee:leg1*smooth(.62,.47,u)*(1-leg2*.85),longKnee:leg2*smooth(.81,.91,v),
    eye1:gaussian(u,v,.637,.144,.026,.0145),eye2:gaussian(u,v,.706,.121,.021,.013),
    iris1:gaussian(u,v,.638,.143,.012,.009),iris2:gaussian(u,v,.704,.121,.010,.008),smile:gaussian(u,v,.704,.176,.038,.013),breath:body*(1-Math.max(la,ra,head))});source.push(u*iw,v*ih)
  }
  const strideU=us.length;for(let j=0;j<vs.length-1;j++)for(let i=0;i<us.length-1;i++){if(!occupied(us[i],vs[j],us[i+1],vs[j+1]))continue;let a=j*strideU+i,b=a+1,c=a+strideU,d=c+1;indices.push(a,b,c,b,d,c)}
  mesh={V,indices,source,interleaved:new Float32Array(V.length*5),projected:new Float32Array(V.length*2)};if(gl){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)}
 }
 function ready(){if(loaded||!texture.naturalWidth||!frontalTexture.naturalWidth)return;try{if(gl)initGL()}catch(e){console.warn('Angel relief: Canvas fallback',e);fallback()}if(!gl&&!ctx)return;build();loaded=true;host.classList.add('has-3d');host.dataset.model=gl?'webgl-articulated-relief':'canvas-articulated-relief'}
 texture.addEventListener('load',ready,{once:true});frontalTexture.addEventListener('load',ready,{once:true});if(texture.complete&&frontalTexture.complete)ready();
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();build();host.dataset.model='canvas-articulated-relief'});
 function affine(a,b,c,w,h){const d=mesh.projected,src=mesh.source;let sx=src[2*a],sy=src[2*a+1],sx1=src[2*b],sy1=src[2*b+1],sx2=src[2*c],sy2=src[2*c+1];let x=d[2*a],y=d[2*a+1],x1=d[2*b],y1=d[2*b+1],x2=d[2*c],y2=d[2*c+1];let ux=sx1-sx,uy=sy1-sy,vx=sx2-sx,vy=sy2-sy,det=ux*vy-uy*vx;if(Math.abs(det)<.01)return;
 let A=((x1-x)*vy-(x2-x)*uy)/det,B=((y1-y)*vy-(y2-y)*uy)/det,C=((x2-x)*ux-(x1-x)*vx)/det,D=((y2-y)*ux-(y1-y)*vx)/det,E=x-A*sx-C*sy,F=y-B*sx-D*sy;
 ctx.save();ctx.beginPath();let cx=(x+x1+x2)/3,cy=(y+y1+y2)/3;for(const [i,px,py] of [[0,x,y],[1,x1,y1],[2,x2,y2]]){let dx=px-cx,dy=py-cy,r=Math.max(1,Math.hypot(dx,dy)),xx=px+dx/r*.55,yy=py+dy/r*.55;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)}ctx.closePath();ctx.clip();ctx.setTransform(A,B,C,D,E,F);ctx.drawImage(frameTexture,0,0);ctx.restore();
 }

 // Separate limb rig: shoulder -> elbow -> wrist -> hand, hip -> knee -> ankle -> foot.
 // Each pose preserves the same attachment points; the feet lock to the landing plane.
 function renderLimbs(t,w,h,standing,landing,greeting,bodyDrop,flight,facing,orientMag,co,si,ct,st,pose){
  for(const c of [backLimbs,frontLimbs])if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  backCtx.clearRect(0,0,w,h);frontCtx.clearRect(0,0,w,h);
  const P=(u,v,z=.045)=>{let x=(u-.5)*.85*orientMag*facing,y=(v-.5)*1.14,xx=x*co+z*si,zz=z*co-x*si,rx=xx*ct-y*st,ry=xx*st+y*ct,p=2.7/(2.7-zz);return {x:(.5+rx*p*(h/w)/1.14*.83)*w,y:(.5+ry*p/1.14*.83)*h};};
  const unit=h*.83, mix=(a,b,k)=>a+(b-a)*k;
  function blend(a,b,k){return a.map((p,i)=>[mix(p[0],b[i][0],k),mix(p[1],b[i][1],k),mix(p[2]||.045,b[i][2]||.045,k)]);}
  function project(points){return points.map(p=>P(...p));}
  // Curved, tapered skin silhouette with continuous joint volume and warm rim lighting.
  function limb(ctx,points,radii,dark=false){
   const [a,b,c]=points,rad=radii.map(r=>r*unit);const dist=(p,q)=>Math.max(.001,Math.hypot(q.x-p.x,q.y-p.y));
   const normals=(p,q)=>{let d=dist(p,q);return {x:-(q.y-p.y)/d,y:(q.x-p.x)/d}};
   let n0=normals(a,b),n2=normals(b,c),nx=n0.x+n2.x,ny=n0.y+n2.y,nlen=Math.max(.001,Math.hypot(nx,ny)),n1={x:nx/nlen,y:ny/nlen};
   if(nlen<.1)n1=n0;
   const off=(p,n,r)=>({x:p.x+n.x*r,y:p.y+n.y*r});
   const left=[off(a,n0,rad[0]),off(b,n1,rad[1]),off(c,n2,rad[2])],right=[off(a,n0,-rad[0]),off(b,n1,-rad[1]),off(c,n2,-rad[2])];
   const scale=Math.max(1,rad[1]);const g=ctx.createLinearGradient(b.x-n1.x*scale,b.y-n1.y*scale,b.x+n1.x*scale,b.y+n1.y*scale);
   if(dark){g.addColorStop(0,'#9c5572');g.addColorStop(.30,'#d88988');g.addColorStop(.68,'#f3b29d');g.addColorStop(1,'#ffdfbd');}
   else{g.addColorStop(0,'#b66b83');g.addColorStop(.25,'#e39a93');g.addColorStop(.58,'#ffc6ad');g.addColorStop(.84,'#ffddc2');g.addColorStop(1,'#ffe8cd');}
   ctx.save();ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(left[0].x,left[0].y);ctx.quadraticCurveTo(left[1].x,left[1].y,left[2].x,left[2].y);ctx.quadraticCurveTo(c.x+(c.x-b.x)*.035,c.y+(c.y-b.y)*.035,right[2].x,right[2].y);ctx.quadraticCurveTo(right[1].x,right[1].y,right[0].x,right[0].y);ctx.closePath();ctx.fill();
   // Keep the joint silhouette continuous when the knee or elbow flexes.
   const joint=ctx.createRadialGradient(b.x-n1.x*rad[1]*.25,b.y-n1.y*rad[1]*.25,0,b.x,b.y,Math.max(.1,rad[1]*1.1));joint.addColorStop(0,dark?'#ebaa98':'#ffd1b7');joint.addColorStop(1,'rgba(226,144,137,0)');ctx.fillStyle=joint;ctx.beginPath();ctx.arc(b.x,b.y,Math.max(.1,rad[1]),0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function extremity(ctx,key,a,b,dark=false){const s=sprites[key];if(!s?.img.complete||!s.img.naturalWidth)return;let tx=b.x-a.x,ty=b.y-a.y,ox=(s.tip[0]-s.root[0])*facing,oy=s.tip[1]-s.root[1];let scale=Math.hypot(tx,ty)/Math.max(1,Math.hypot(ox,oy));if(scale<.001)return;ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(ty,tx)-Math.atan2(oy,ox));ctx.scale(facing*scale,scale);ctx.translate(-s.root[0],-s.root[1]);if(dark)ctx.filter='brightness(.94)';ctx.drawImage(s.img,0,0);ctx.restore();}
  const speed=clamp(pose.speed||0,0,1),vertical=clamp(pose.vertical||0,-1,1),bank=clamp(pose.bank||0,-1,1),hover=pose.hover||0;
  const stride=Math.sin(pose.limbClock||0),counter=-stride,reach=Math.sin(pose.reachClock||0),breath=Math.sin(t*2.2),wave=greeting*Math.pow(Math.max(0,Math.sin(t*1.25+.6)),3),armMotion=1-standing;
  const tuck=clamp(pose.tuck||0),liftUp=Math.max(0,vertical),dive=Math.max(0,-vertical),strideAmp=.014+.022*speed,shinAmp=.020+.024*speed,footAmp=.024+.030*speed;
  const nearFlight=[[.632,.637-.010*liftUp+.006*dive,.055],[.645+.012*bank+strideAmp*stride,.721-.028*tuck-.018*liftUp+.010*dive+.010*counter,.064],[.414+.018*bank+shinAmp*stride+.034*tuck,.818-.050*tuck-.016*liftUp+.026*stride,.045],[.362+.016*bank+footAmp*stride+.036*tuck,.864-.058*tuck-.018*liftUp+.032*stride,.038]],farFlight=[[.684,.644+.004*liftUp,.018],[.548+.008*bank+strideAmp*counter,.800-.027*tuck-.016*liftUp+.013*dive+.012*stride,.016],[.386+.014*bank+shinAmp*counter+.034*tuck,.920-.052*tuck-.010*liftUp+.024*counter,.012],[.340+.014*bank+footAmp*counter+.034*tuck,.985-.055*tuck-.012*liftUp+.028*counter,.012]];
  const standSway=.0012*Math.sin(t*1.4),standKnee=.0015*breath+.006*landing;
  const front=clamp(pose.front||0),nearStand=[[.632,.655+bodyDrop+standSway,.040],[.632,.785+standKnee+bodyDrop*.35,.040],[.632,.922,.040],[.656-.044*front,.944,.040+.024*front]],farStand=[[.704,.655+bodyDrop+standSway,.040],[.704,.785+standKnee+bodyDrop*.35,.040],[.704,.922,.040],[.728,.944,.040+.024*front]];
  const nearLeg=project(blend(nearFlight,nearStand,standing)),farLeg=project(blend(farFlight,farStand,standing));
  limb(backCtx,farLeg,[.036,.024,.012],true);extremity(backCtx,'nearFoot',farLeg[2],farLeg[3],true);
  limb(backCtx,nearLeg,[.040,.028,.013],false);extremity(backCtx,'nearFoot',nearLeg[2],nearLeg[3]);
  const openArm=.010+.020*speed,armLift=.010*liftUp+.006*dive;
  const leftFlight=[[.578,.348,.060],[.485+openArm+.010*bank,.408+.013*reach-armLift,.078],[.364+openArm+.016*counter,.458+.018*reach-armLift*.7,.090],[.300+openArm+.018*counter,.452+.022*reach-armLift*.5,.095]],rightFlight=[[.775,.360,.020],[.842-openArm+.010*bank,.415+.012*counter-armLift,.032],[.903-openArm-.015*counter,.452-.015*reach-armLift*.7,.041],[.960-openArm-.017*counter,.454-.018*reach-armLift*.5,.043]];
  const greetLift=.004*wave+.002*breath;
  const leftStand=[[.578,.352+bodyDrop,.060],[.598,.430+bodyDrop*.55,.068],[.642+.004*wave,.468+bodyDrop*.40+greetLift,.094],[.674+.005*wave,.475+bodyDrop*.40+greetLift,.102]],rightStand=[[.775,.352+bodyDrop,.020],[.755,.430+bodyDrop*.55,.048],[.712-.004*wave,.468+bodyDrop*.40+greetLift,.094],[.680-.005*wave,.475+bodyDrop*.40+greetLift,.102]];
  const lp=project(blend(leftFlight,leftStand,standing)),rp=project(blend(rightFlight,rightStand,standing));
  limb(frontCtx,rp,[.026,.018,.009],true);extremity(frontCtx,'rightHand',rp[2],rp[3],true);
  limb(frontCtx,lp,[.028,.019,.010],false);extremity(frontCtx,'leftHand',lp[2],lp[3]);
  host.dataset.joints=JSON.stringify({stand:+standing.toFixed(3),impact:+landing.toFixed(3),greet:+greeting.toFixed(3),feet:nearLeg.concat(farLeg).filter((_,i)=>i===3||i===7).map(p=>[+(p.x/w).toFixed(3),+(p.y/h).toFixed(3)]),wrists:[lp[2],rp[2]].map(p=>[+(p.x/w).toFixed(3),+(p.y/h).toFixed(3)]),knees:[nearLeg[1],farLeg[1]].map(p=>[+(p.x/w).toFixed(3),+(p.y/h).toFixed(3)])});
  return {x:(nearLeg[3].x+farLeg[3].x)/2/w,y:Math.max(nearLeg[3].y,farLeg[3].y)/h};
 }
 // Continuous local joint phases: landing/hover only changes amplitude, not time.
 let contact={x:.5,y:.91},intensity=.9,wingClock=0,lastPoseTime=0,faceLook=0,facePitch=.59,neckRoll=.59,neckVelocity=0,bodyRoll=0,limbClock=0,reachClock=.8,headClock=0,bodyWind=0,frontAmount=0;
 function draw(t,yaw,lean,rest,look,nod,turn=1,pose={}){if(!loaded){ready();if(!loaded)return}if(t-last<1/(gl?60:40))return contact;last=t;
  const ratio=Math.min(devicePixelRatio||1,1.65),w=Math.round((host.clientWidth||158)*ratio),h=Math.round((host.clientHeight||211)*ratio);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;if(gl)gl.viewport(0,0,w,h)}
  const dt=lastPoseTime?Math.min(.08,Math.max(.001,t-lastPoseTime)):.025;lastPoseTime=t;
  const standing=clamp(pose.stand||0),landing=clamp(pose.impact||0),greeting=clamp(pose.greet||0),speed=clamp(pose.speed||0,0,1),vertical=clamp(pose.vertical||0,-1,1),bank=clamp(pose.bank||0,-1,1),bodyDrop=.010*landing+.0022*standing*Math.sin(t*2.2)+standing*.0015*Math.sin(t*1.25);
  frontAmount+=(clamp(pose.front||0)-frontAmount)*(1-Math.exp(-dt*7));
  limbClock+=dt*(2.6+speed*1.15);reachClock+=dt*(2.2+speed*.7);headClock+=dt*(1.6+speed*.5);bodyWind+=dt*(3.1+speed*1.1);
  pose.limbClock=limbClock;pose.reachClock=reachClock;pose.front=frontAmount;
  const targetIntensity=rest?.10:clamp(.30+.62*(.18+speed*.82)*(1-.45*standing),.14,1.04);
  intensity+=(targetIntensity-intensity)*(1-Math.exp(-dt*4.8));wingClock+=dt*(3.6+intensity*10.3+speed*5.4);faceLook+=(look-faceLook)*(1-Math.exp(-dt*6.2));
  facePitch+=((nod??.42)-facePitch)*(1-Math.exp(-dt*(rest?4.8:6.1)));
  // Damped head follow-through. Clockwise in texture space lowers the original upturned face.
  const neckTarget=facePitch+(.016+.024*speed)*Math.sin(headClock)+(.009+.014*speed)*intensity*Math.sin(wingClock-.65)-standing*.016+vertical*.018;
  neckVelocity+=(neckTarget-neckRoll)*Math.min(dt,.05)*68;neckVelocity*=Math.exp(-dt*13.5);neckRoll+=neckVelocity*Math.min(dt,.05);
  bodyRoll+=(lean-bodyRoll)*(1-Math.exp(-dt*(rest?5.4:7.1)));
  const facingDir=turn<0?-1:1,orientMag=.96+.04*Math.min(1,Math.abs(turn));
  const flight=intensity,beat=Math.sin(wingClock),beat2=Math.sin(wingClock+.28),bodyWave=Math.sin(t*2.05),reach=Math.sin(t*2.05-.50),kick=Math.sin(t*2.05-1.1),
   waveEnvelope=Math.pow(Math.max(0,Math.sin(t*.78+1)),7),wave=(rest?1:.25)*waveEnvelope,
   // Blink has a quicker closure and slower release. A second blink occasionally follows.
   blinkCycle=t%4.7,blink=Math.max(Math.exp(-Math.pow((blinkCycle-.19)/.075,2)),Math.floor(t/4.7)%3===1?.93*Math.exp(-Math.pow((blinkCycle-.57)/.071,2)):0),
   headAngle=clamp(neckRoll-bodyRoll*facingDir*.24+bank*.035*(1-standing),.32,.92)*(1-frontAmount)+frontAmount*(.014*Math.sin(headClock)+.032*faceLook),smile=.55+.45*Math.sin(t*1.4),ang=yaw*.65*(1-frontAmount*.88),tilt=bodyRoll*.75*(1-frontAmount*.78),co=Math.cos(ang),si=Math.sin(ang),ct=Math.cos(tilt),st=Math.sin(tilt);
  // Rigging is applied as joint-relative deformation with smooth weights, preserving the artwork.
  const sx=.85,sy=1.14;
  for(let i=0;i<mesh.V.length;i++){let P=mesh.V[i],{u,v,z,wl,wr,la,ra,leg1,leg2,head,hair,skirt}=P,x=(u-.5)*sx,y=(v-.5)*sy;
   x+=P.fx*frontAmount;y+=P.fy*frontAmount;
   // Bring the shoulders and chest toward the viewer, keep the neck centered on the hips.
   const chest=P.breath*frontAmount;x+=chest*(.672-u)*.045;z-=chest*.024;
   function joint(pu,pv,angle,weight){if(weight<.001)return;let px=(pu-.5)*sx,py=(pv-.5)*sy,dx=x-px,dy=y-py,c=Math.cos(angle),s=Math.sin(angle);x+=weight*(dx*c-dy*s-dx);y+=weight*(dx*s+dy*c-dy);}
   // Broad, distinct downstrokes and upstrokes at the shoulder; the tips lag behind.
   let al=(.12+.64*beat)*flight,ar=(.13+.62*beat2)*flight,dl=(u-.575)*sx,dr=(u-.744)*sx;
   x+=wl*dl*(Math.cos(al)-1)+wr*dr*(Math.cos(ar)-1);
   z+=wl*dl*Math.sin(al)-wr*dr*Math.sin(ar);
   y+=wl*.069*beat*flight*Math.abs(dl)/.43+wr*.061*beat2*flight*Math.abs(dr)/.22;
   joint(.575,.327,.17*beat*flight,wl);joint(.744,.307,-.19*beat2*flight,wr);
   y+=wl*.011*Math.sin(wingClock-4*u)+wr*.009*Math.sin(wingClock+4*u);
   // The four limb meshes are now separate layers. Cloth is no longer dragged by elbows or knees.
   // Wind follows the free ends, not the hairline. Loose strands and dress have a wave lag.
   let free=hair*smooth(.58,.16,u),curl=hair*(.35+.65*free);
   x+=curl*(.017*Math.sin(t*5.1-v*21)+.016*Math.sin(t*3.6+u*11))* (.45+.55*flight);
   y+=curl*(.032*Math.sin(t*4.9-u*15)+.014*Math.cos(t*6.7+v*10))*(.48+.52*flight);
   z+=hair*.027*Math.sin(t*5.2-u*13);
   const hem=skirt*smooth(.41,.76,v),cloth=hem*(.22+.78*flight),fold=bodyWind-u*15+v*9;
   const settle=smooth(.44,.79,v)*skirt*standing;
   x+=settle*(.667-u)*.53;y+=settle*.028;
   x+=free*(.43-u)*.14*standing;y+=free*.040*standing;
   x+=cloth*(.026*Math.sin(fold)+.019*Math.cos(t*3.1+v*17));
   y+=cloth*(.036*Math.sin(fold+.3)+.016*Math.cos(t*6.2+u*21));
   z+=cloth*.065*Math.sin(fold-.8);
   x+=P.breath*(u-.66)*(.032-.019*standing)*bodyWave;y-=P.breath*(.0045-.0025*standing)*bodyWave;
   // The lids close along each eye's slanted lash line; lips and cheeks subtly lift.
   const line1=.144-.40*(u-.637),line2=.121-.38*(u-.706);
   x+=(P.iris1+P.iris2)*sx*.005*faceLook*facingDir*(1-blink);y+=(P.iris1+P.iris2)*sy*(.005+.012*clamp((facePitch-.25)/.45,0,1))*(1-blink)*(1-frontAmount);y-=blink*sy*(1.65-.50*frontAmount)*(P.eye1*(v-line1)+P.eye2*(v-line2));
   y-=P.smile*.0046*sy*smile*smooth(.677,.734,u)*(1-frontAmount);
   // Neck pivot at the anatomical base of the neck. The face and scalp follow together.
   joint(.687,.283,headAngle,P.headRig);
   x-=standing*sx*.022*P.headRig*(1-frontAmount);y-=standing*sy*.004*P.headRig;
   const nPitch=clamp((facePitch-.46)*.38,-.08,.18)*(1-frontAmount),ny=y-(.283-.5)*sy,nz=z-.045;
   y+=P.headRig*(ny*(Math.cos(nPitch)-1)-nz*Math.sin(nPitch));
   z+=P.headRig*(ny*Math.sin(nPitch)+nz*(Math.cos(nPitch)-1));
   z+=head*faceLook*facingDir*(u-.66)*.09;
   // Loose hair trails the neck, while the shoulder carries a small part of its movement.
   joint(.665,.345,headAngle*.12,P.neckRig);
   y+=bodyDrop*sy;x*=orientMag*facingDir;z+=(1-orientMag)*.06*(u-.62)*head+(1-orientMag)*.03*(ra-la);let xx=x*co+z*si,zz=z*co-x*si,yy=y,rx=xx*ct-yy*st,ry=xx*st+yy*ct,perspective=2.7/(2.7-zz);let px=(.5+rx*perspective*(h/w)/1.14*.83)*w,py=(.5+ry*perspective/1.14*.83)*h;
   mesh.projected[i*2]=px;mesh.projected[i*2+1]=py;mesh.interleaved.set([px/w*2-1,1-py/h*2,-zz*.15,u,v],i*5);
  }
  host.dataset.pose=JSON.stringify({facing:turn<0?"left":"right",wing:+beat.toFixed(3),arm:+reach.toFixed(3),leg:+kick.toFixed(3),blink:+blink.toFixed(3),head:+headAngle.toFixed(3),cloth:+Math.sin(t*4.7).toFixed(3)});
  if(!gl){if(Math.abs(textureMix-frontAmount)>.013){textureMix=frontAmount;blendCtx.setTransform(1,0,0,1,0,0);blendCtx.clearRect(0,0,768,1024);blendCtx.globalCompositeOperation='source-over';blendCtx.globalAlpha=1;blendCtx.drawImage(texture,0,0);blendCtx.globalAlpha=frontAmount;blendCtx.drawImage(frontalTexture,0,0);blendCtx.globalAlpha=1;}frameTexture=blendSurface;}
  if(gl){gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(prog);gl.uniform1f(frontUniform,frontAmount);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,frontTex);gl.activeTexture(gl.TEXTURE0);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,mesh.interleaved,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(uvloc);gl.vertexAttribPointer(uvloc,2,gl.FLOAT,false,20,12);gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0)}else{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);for(let i=0;i<mesh.indices.length;i+=3)affine(mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2],w,h)}
  host.dataset.wingPhase=beat.toFixed(3);
  contact=renderLimbs(t,w,h,standing,landing,greeting,bodyDrop,flight,facingDir,orientMag,co,si,ct,st,pose);return contact;
 }
 return draw;
}

let transport=null,busy=false,flightStart=null,pointer=null,frozen=null;const history=[];
let draw3d=null;try{draw3d=makeAngel3D(el)}catch(e){el.classList.remove('has-3d');el.dataset.model='art-fallback';console.warn('Angel WebGL fallback',e)}
if(!draw3d)el.dataset.model='art-fallback';
const artwork=el.querySelector('.angel-texture');chat.querySelector('.ac-avatar').style.backgroundImage='url("'+artwork.src+'")';
// Flight choreography: positions are normalized to viewport, and landing points are anchored to the scene.
// The first leg crosses the scene immediately. Grounded pauses have their own animation phase.
const route=[
 {x:.83,y:.46,label:'right-air'},
 {x:.27,y:.51,flight:3.1,label:'left-air'},
 {u:.24,v:.64,mx:.14,my:.70,flight:2.0,d:3.6,label:'left-petal'},
 {x:.38,y:.38,flight:1.9,label:'climb'},
 {title:true,flight:2.1,d:3.4,label:'title'},
 {x:.38,y:.34,flight:1.9,label:'title-takeoff'},
 {u:.445,v:.28,mx:.31,my:.30,flight:2.2,d:3.5,label:'mother'},
 {x:.72,y:.38,flight:2.2,label:'glide-right'},
 {u:.78,v:.64,mx:.86,my:.70,flight:2.1,d:3.8,label:'right-petal'},
 {x:.70,y:.43,flight:1.8,label:'climb-right'},
 {u:.61,v:.40,mx:.83,my:.43,flight:2.3,d:4.0,label:'beside-sunny'},
 {x:.32,y:.48,flight:2.6,label:'glide-left'},
 {u:.50,v:.76,mx:.50,my:.76,flight:2.3,d:3.3,label:'center-petal'},
 {x:.83,y:.46,flight:3.0,label:'right-air'}
];
const segments=route.slice(0,-1).map((a,i)=>({a,b:route[i+1],flight:route[i+1].flight||2.4,rest:route[i+1].d||0})),cycle=segments.reduce((sum,v)=>sum+v.flight+v.rest,0);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));let yaw=0,prevTime=null,lastX=null,lastY=null,turnState=-1,desiredFacing=-1,flightVelocity={x:0,y:0},flightPhase=0,frontView=0,lookPhase=0;
const trail=document.createElement('div');trail.id='angel-trail';trail.setAttribute('aria-hidden','true');document.body.appendChild(trail);
function spark(x,y){if(trail.childElementCount>22)return;let p=document.createElement('i');p.style.cssText=`left:${x+(Math.random()-.5)*28}px;top:${y+(Math.random()-.5)*25}px;--dx:${(Math.random()-.5)*38}px;--dy:${15+Math.random()*26}px;--sz:${1.5+Math.random()*2}px;`;trail.appendChild(p);p.addEventListener('animationend',()=>p.remove(),{once:true});setTimeout(()=>p.remove(),1800)}
function fly(time){
 requestAnimationFrame(fly);
 const st=window.__lotus?.state,ready=document.body.classList.contains('story-done')&&!document.body.classList.contains('prologue-active');
 el.classList.toggle('is-ready',ready);
 if(!ready){flightStart=null;frozen=null;lastX=null;prevTime=null;turnState=-1;desiredFacing=-1;flightVelocity.x=0;flightVelocity.y=0;flightPhase=0;frontView=0;lookPhase=0;if(chat.open)chat.close();return;}
 if(flightStart===null)flightStart=time;
 if(chat.open){if(frozen===null)frozen=time;}else if(frozen!==null){flightStart+=time-frozen;frozen=null;}
 const t=time*.001,dt=prevTime===null?.016:Math.min(.1,(time-prevTime)*.001);prevTime=time;
 let q=(((frozen??time)-flightStart)*.001)%cycle,seg=segments[0];
 for(const v of segments){seg=v;if(q<v.flight+v.rest)break;q-=v.flight+v.rest;}
 const k=clamp(q/seg.flight,0,1),e=k*k*(3-2*k),landed=k>=1&&seg.rest>0,rest=landed||chat.open;
 const ease01=n=>{n=clamp(n,0,1);return n*n*(3-2*n)},approach=seg.rest?ease01((q-seg.flight+.72)/.72):0,launch=seg.a.d?1-ease01(q/.72):0;
 const stood=Math.max(approach,launch),landAge=Math.max(0,q-seg.flight),impact=landed?Math.sin(Math.PI*clamp(landAge/.54,0,1))*Math.exp(-landAge*2):0,greet=landed?ease01((landAge-.2)/.65):0;
 const a=st?.artwork||{x:0,y:0,width:innerWidth,height:innerHeight},w=el.offsetWidth||100,h=el.offsetHeight||133;
 function point(p){const mobile=innerWidth<=700;if(p.title){const r=document.querySelector('#dedicationTitle .sunny-name').getBoundingClientRect();return [clamp(r.left+r.width*.76,w*.54,innerWidth-w*.54),clamp(r.top+r.height*.22,h*.96,innerHeight-h*.18)];}let x=p.x!=null?p.x*innerWidth:mobile&&p.mx!=null?p.mx*innerWidth:a.x+p.u*a.width,y=p.y!=null?p.y*innerHeight:mobile&&p.my!=null?p.my*innerHeight:a.y+p.v*a.height;return [clamp(x,w*.54,innerWidth-w*.54),clamp(y,h*.96,innerHeight-h*.18)];}
 const A=point(seg.a),B=point(seg.b),dx=B[0]-A[0],dy=B[1]-A[1],dist=Math.max(1,Math.hypot(dx,dy));
 const speedNorm=rest?0:clamp((dist/Math.max(.9,seg.flight))/210,0,1),verticalPath=rest?0:clamp(-dy/180,-1,1);
 const arcH=Math.min(44+speedNorm*26,innerHeight*(.055+.035*speedNorm)),fade=Math.sin(Math.PI*k),arc=fade*fade*arcH;
 let x=A[0]+dx*e,y=A[1]+dy*e-arc;
 flightPhase+=dt*(2.4+speedNorm*1.4);if(!rest){const flutter=(1-stood)*fade;x+=Math.sin(flightPhase)*((2.3+4.4*speedNorm)*flutter);y+=Math.sin(flightPhase*2)*((1.1+2.1*speedNorm)*flutter)+Math.cos(t*2.1)*1.2*flutter;}
 const vx=rest?0:dx*6*k*(1-k)/seg.flight,vy=rest?0:(dy*6*k*(1-k)-Math.PI*arcH*Math.sin(2*k*Math.PI))/seg.flight;
 flightVelocity.x+=(vx-flightVelocity.x)*Math.min(1,dt*4.4);
 flightVelocity.y+=(vy-flightVelocity.y)*Math.min(1,dt*4.4);
 const travelX=Math.abs(flightVelocity.x)>.01?flightVelocity.x:dx,travelY=Math.abs(flightVelocity.y)>.01?flightVelocity.y:dy,travelMag=Math.max(1,Math.hypot(travelX,travelY));
 const motionSpeed=rest?0:clamp(travelMag/190,0,1),verticalMotion=rest?0:clamp(-travelY/140,-1,1),hover=rest?Math.sin(t*1.8):0;
 const bankTarget=(1-stood)*(clamp(travelX/240,-.28,.28)+Math.sin(t*1.7)*.025*(1-motionSpeed));
 const pose={stand:stood,impact,greet,tuck:seg.a.d?Math.sin(Math.PI*clamp(q/.92,0,1))*.72:Math.sin(Math.PI*k)*(.18+.36*motionSpeed),speed:motionSpeed,vertical:verticalMotion,bank:bankTarget/.28,hover};
 const near=pointer&&Math.hypot(pointer.x-x,pointer.y-(y-h*.52))<Math.max(90,w*1.3);
 if(landed){desiredFacing=innerWidth*.51<x?-1:1;}
 else if(Math.abs(dx)>8){desiredFacing=dx<0?-1:1;}
 if(near&&rest&&Math.abs(pointer.x-x)>w*.22)desiredFacing=pointer.x<x?-1:1;
 if(chat.open)desiredFacing=innerWidth*.76<x?-1:1;
 turnState+=(desiredFacing-turnState)*(1-Math.exp(-dt*12.5));
 const facing=turnState<0?-1:1,orient=facing*(.95+.05*Math.abs(turnState));
 // Frontal greeting at each perch, and briefly during the airborne pause. Head turns before the body.
 const hello=landed?ease01((landAge-.14)/.7):chat.open?1:seg.a.d?1-ease01(q/.85):0;
 const turning=1-Math.abs(turnState);const frontTarget=chat.open?1:Math.max(hello,turning*.92,near&&rest?.92:0);
 frontView+=(frontTarget-frontView)*(1-Math.exp(-dt*7));pose.front=frontView;lookPhase+=dt*(1.1+motionSpeed*.9);
 el.dataset.view=frontView>.8?'front':facing<0?'left':'right';
 const localLook=near?clamp((pointer.x-x)/120,-.72,.72):rest?.12*Math.sin(t*.85):clamp(travelX/travelMag,-1,1)*(.05+.06*motionSpeed);
 const eyeY=near?clamp((pointer.y-(y-h*.70))/90,-1,1):rest?.02+.18*Math.sin(t*1.15):clamp(-travelY/150,-1,1)*.55+verticalPath*.18;
 const airPitch=clamp(.65+eyeY*.09-verticalMotion*.08+.048*Math.sin(lookPhase),.47,.84),standPitch=clamp(.65+(near?eyeY*.10:.065*Math.sin(t*.9)),.52,.78),pitch=airPitch+(standPitch-airPitch)*stood;
 const lean=(1-stood)*(bankTarget-clamp(travelY/1700,-.04,.04))+stood*.006*Math.sin(t*1.2);
 const targetYaw=(1-stood)*(clamp(travelX/760,-.16,.16)+(1-Math.abs(turnState))*.12*facing)+stood*.028*Math.sin(t*.55);
 yaw+=(targetYaw-yaw)*Math.min(1,dt*(rest?4.4:5.8));
 el.style.transform=`translate3d(${x-w/2}px,${y-h*.91}px,0)`;
 el.classList.toggle('perched',rest);
 el.dataset.animation=chat.open?'chat':landed?(landAge<.54?'touchdown':'greeting'):launch>.01?'takeoff':approach>.01?'approach':'flight';
 el.dataset.flight=chat.open?'chat':landed?'perched':'flying';
 el.dataset.facing=facing<0?'left':'right';
 el.dataset.waypoint=seg.b.label;
 el.dataset.position=`${x.toFixed(1)},${y.toFixed(1)}`;
 el.dataset.turn=orient.toFixed(3);
 const canvas=el.querySelector('.angel-3d');if(canvas)canvas.style.transform='translateZ(0)';
 if(draw3d&&el.classList.contains('has-3d')){try{const foot=draw3d(t,yaw,lean,rest,localLook,pitch,orient,pose);if(foot&&stood>0){const ax=.5+(foot.x-.5)*stood,ay=.91+(foot.y-.91)*stood;el.style.transform=`translate3d(${x-w*ax}px,${y-h*ay}px,0)`;}}catch(e){el.classList.remove('has-3d');el.dataset.model='art-fallback';draw3d=null;}}
 if(!el.classList.contains('has-3d')){artwork.style.transform=`scaleX(${facing<0?-1:1}) perspective(540px) rotateY(${(yaw*30)+(1-Math.abs(turnState))*18*facing}deg) rotateZ(${(lean+.12*facing)*24}deg)`;}
 if(!rest&&Math.floor(t*10)!==Math.floor((t-dt)*10))spark(x,y-h*.50);
 lastX=x;lastY=y;
}
requestAnimationFrame(fly);
document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')pointer={x:e.clientX,y:e.clientY}},{passive:true});document.addEventListener('pointerleave',()=>pointer=null);
function add(role,text){const p=document.createElement('p');p.className='ac-message '+role;p.textContent=text;log.appendChild(p);log.scrollTop=log.scrollHeight;return p}
function open(){if(!chat.open){chat.show();el.setAttribute('aria-expanded','true');chat.querySelector('.ac-close').focus({preventScroll:true})}}el.addEventListener('click',open);chat.querySelector('.ac-close').addEventListener('click',()=>chat.close());chat.addEventListener('close',()=>{el.setAttribute('aria-expanded','false');if(el.classList.contains('is-ready'))el.focus({preventScroll:true});});chat.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();chat.close()}});
chat.querySelectorAll('.ac-suggestions button').forEach(b=>b.addEventListener('click',()=>{input.value=b.textContent;input.focus()}));input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}});
form.addEventListener('submit',async e=>{e.preventDefault();const message=input.value.trim();if(!message||busy)return;add('user',message);history.push({role:'user',content:message});input.value='';if(!transport){add('notice','Chưa kết nối AI. Tin nhắn chưa được gửi đi.');return}busy=true;send.disabled=true;const pending=add('notice','Thiên thần đang phản hồi…');try{const reply=await transport({message,messages:history.map(m=>({...m}))});if(typeof reply!=='string'||!reply.trim())throw Error('Empty reply');pending.remove();add('assistant',reply);history.push({role:'assistant',content:reply})}catch(err){pending.textContent='Chưa nhận được phản hồi. Bạn có thể thử lại.'}finally{busy=false;send.disabled=false}});
// Integration contract: setTransport(async ({message,messages}) => replyText). No network requests until a transport is attached.
window.SunnyAngelChat={open,close:()=>chat.close(),setTransport(fn){if(typeof fn!=='function')throw new TypeError('Expected async chat transport');transport=fn;status.textContent='Đã cấu hình kết nối AI';},clearTransport(){transport=null;status.textContent='Chưa kết nối AI';}};
})();
