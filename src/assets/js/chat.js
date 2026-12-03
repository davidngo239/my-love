
(()=>{
 const angel=document.getElementById('angelCompanion'),panel=document.getElementById('angel-chat-panel'),speech=document.getElementById('angelSpeech'),log=panel.querySelector('.cp-log'),form=panel.querySelector('form'),input=panel.querySelector('textarea'),send=panel.querySelector('button');
 let transport=null,busy=false,lastSpoken=-1,speechTimer=0,nextSpeech=0,wasReady=false,ready=false,welcomed=false,composing=false,spokenCount=0,lastInvite=-1,speechHeld=false;
 const history=[];
 const isReady=()=>document.body.classList.contains('story-done')&&!document.body.classList.contains('prologue-active');
 const normalize=text=>text.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
 let visitorName='',lastTopic='',lastReply='',lastInteraction=0;
 const choose=items=>{const options=items.filter(x=>x!==lastReply);return (options.length?options:items)[Math.floor(Math.random()*(options.length||items.length))];};
 function localReply(message){
  const n=normalize(message),has=re=>re.test(n);let reply;
  const name=message.match(/(?:tên (?:mình|tôi|em|anh|chị) là|(?:mình|tôi|em|anh|chị) tên(?: là)?|my name is)\s+([^\n,.!?]{1,40})/iu);
  if(name){visitorName=name[1].trim();reply=`Rất vui được gặp ${visitorName}! Mình là thiên thần nhỏ của Sunny. Mời bạn ghé thăm vườn sen nhé! ✨`;lastTopic='hello';}
  else if(has(/(?:nho ten|ten minh|ten toi|ten em|ten anh|ten chi|ten cua minh|my name)/)){reply=visitorName?`Nhớ chứ! Bạn là ${visitorName} mà. 🌸`:'Bạn tên gì thế? Cho mình làm quen nha!';}
  else if(has(/(?:chuyen khoan|mung tien|tang tien|donate|gui qua|tang qua|qua mung)/)){lastTopic='gift';reply='Bạn có thể chọn biểu tượng quà ở góc trên, rồi vào Gửi quà. Một lời chúc hay một món quà sáng tạo đều rất đáng quý. Nếu muốn gửi quà mừng bằng chuyển khoản, bạn có thể chọn mục Quà mừng Sunny.';}
  else if(has(/(?:loi chuc|chuc mung|chuc sunny|gui chuc|wish)/)){lastTopic='wish';reply=choose(['Chúc Sunny lớn lên thật khỏe mạnh, luôn được yêu thương và có một tuổi thơ đầy tiếng cười. 🌷','Mình gửi Sunny một chiếc ôm từ những vì sao. Mong con luôn bình an, hồn nhiên và hạnh phúc!','Chúc cả nhà Sunny luôn ngập tràn tiếng cười và những điều dịu dàng nhất. ✨']);}
  else if(has(/(?:me cam|ba me|me sunny|ba sunny|gia dinh|bo me)/)){lastTopic='family';reply='Ba mẹ Sunny đã dành rất nhiều yêu thương cho thế giới nhỏ này. Chúc cả nhà luôn bình an và vui vẻ nhé!';}
  else if(has(/(?:ban la ai|may la ai|ten ban|ten may|thien than la ai|who are you|gioi thieu)/)){lastTopic='angel';reply='Mình là thiên thần nhỏ đồng hành cùng Sunny. Mình thích bay quanh vườn sen, gửi lời chúc và trò chuyện với khách ghé thăm. ✨';}
  else if(has(/(?:bay|canh|dap|nhay|mua|hoa sen|bong sen)/)){lastTopic='flight';reply=choose(['Hihi, mình thích bay quanh những cánh sen lấp lánh! Đôi cánh nhỏ cũng cần nghỉ một lát nữa chứ.','Nhìn mình bay qua vườn sen nè! Lát nữa mình sẽ tìm một cánh sen để nghỉ chân. 🌸']);}
  else if(has(/(?:buon|met|stress|co don|kho khan|ap luc)/)){lastTopic='comfort';reply='Nếu hôm nay bạn thấy mệt, mình gửi bạn một cái ôm nhé. Mong ngày mai sẽ có thêm những điều nhẹ nhàng dành cho bạn. 💛';}
  else if(has(/(?:sunny|em be|con gai|be gai|cong chua)/)){lastTopic='sunny';reply=choose(['Sunny là mặt trời bé nhỏ của ba mẹ. Cả thế giới trong vườn sen này đang chào đón con đấy! ☀️','Mình đang đồng hành cùng Sunny trong thế giới bé nhỏ này. Bạn có muốn gửi một lời chúc đến Sunny không?']);}
  else if(has(/(?:cam on|thank)/)){reply='Không có gì đâu! Cảm ơn bạn đã ghé thăm Sunny và trò chuyện cùng mình. 💖';}
  else if(has(/(?:tam biet|bye|hen gap)/)){reply='Tạm biệt nha! Chúc bạn có một ngày thật đẹp. Khi nào rảnh lại ghé thăm Sunny nhé! ✨';}
  else if(has(/^(?:hi|hello|hey|chao|xin chao|alo)(?:\b|$)/)){lastTopic='hello';reply=`Chào ${visitorName||'bạn'}! Rất vui được gặp bạn ở thế giới của Sunny. Hôm nay bạn có vui không? 🌸`;}
  else if(has(/^(?:co|ok|oke|okay|duoc|dong y|yes|tiep|nua|them|ke tiep|noi tiep)(?:\b|$)/)){if(lastTopic==='sunny'||lastTopic==='wish'){lastTopic='wish';reply='Vậy mình gửi Sunny thêm một lời chúc: mong con luôn khỏe mạnh và được lớn lên trong vòng tay yêu thương của ba mẹ! 💛';}else if(lastTopic==='flight'){reply='Mình sẽ tiếp tục bay quanh vườn sen đây! Hihi, gặp lại bạn ở cánh sen bên kia nhé.';}else if(lastTopic==='hello'){reply='Tuyệt quá! Mình chúc bạn có thật nhiều niềm vui hôm nay. ✨';}else reply='Hihi, vậy mình cùng gửi thêm một chút yêu thương đến Sunny nhé!';}
  else if(has(/(?:ai that|llm|ket noi|api|agent)/)){reply='Hiện mình chưa kết nối AI. Mình có thể chào hỏi và trò chuyện đơn giản ngay tại đây.';}
  else if(has(/(?:vui|dep|dang yeu|de thuong|hay qua|cute)/)){reply='Hihi, bạn làm thiên thần vui quá! Mình gửi lại bạn một chút ánh sáng lấp lánh nè. ✨';}
  else {reply=choose(['Mình đang nghe bạn nè! Bạn muốn kể thêm hay gửi một lời chúc tới Sunny? 🌸','Cảm ơn bạn đã chia sẻ với mình. Mình mong hôm nay bạn có thêm một chút niềm vui!','Thật vui vì có bạn ghé thăm. Bạn có muốn mình gửi một lời chúc cho Sunny không?']);}
  lastReply=reply;return reply;
 }
   const cannedSpeech = [
    'Xin chào! Chúc bạn một ngày ngập tràn yêu thương. 💖',
    'Suỵt… Sunny đang ngủ rất ngoan đó nha.',
    'Hôm nay bạn đã mỉm cười chưa nào?',
    'Mình gửi bạn một chút phép màu và thật nhiều may mắn! ✨',
    'Sunny ơi, cả thế giới đang chờ con đấy!',
    'Bay cả ngày cũng mỏi cánh chứ bộ… nhưng vẫn vui!',
    'Mong những ai ghé thăm nơi này luôn bình an và hạnh phúc.',
    'Bạn có muốn trò chuyện với mình không?',
    'Ba mẹ của Sunny đang tạo nên một thế giới thật dịu dàng.',
    'Ủa… bạn đang nhìn mình hả? Ngại quá à. 🌸',
    'Mình xuống đậu trên bông sen nghỉ một chút nhé.',
    'Mọi điều đẹp nhất đều đang được gửi đến Sunny.',
    'Mặt trời nhỏ chưa chào đời mà đã sưởi ấm cả thế giới rồi.',
    'Nếu hôm nay bạn hơi mệt, mình tặng bạn một cái ôm nhé.',
    'Mỗi em bé đều là một phép màu thật lấp lánh.',
    'Mình có nhiệm vụ canh giữ giấc mơ thật đẹp cho Sunny.',
    'Cảm ơn bạn đã ghé thăm thế giới nhỏ này. ❤️',
    'Chúc bạn luôn dịu dàng với chính mình nhé.',
    'Sunny là món quà thật đáng yêu của ba mẹ.',
    'Khi nào muốn tâm sự, cứ nhắn cho mình ở góc phải nhé.'
  ];

 const giftInvitations=[
  'Bạn có muốn gửi một món quà cho Sunny không?',
  'Bạn ơi! Nếu muốn, hãy để lại một chút tình yêu và niềm vui cho bé nhé.',
  'Mình sẽ cất giữ những lời chúc dành cho Sunny. Bạn muốn để lại một lời chúc không?',
  'Bạn có muốn thắp sáng một ngôi sao nhỏ trong thế giới của Sunny không?',
  'Một lời nhắn, một bức ảnh hay một nét chữ đều có thể trở thành kỷ niệm đẹp cho Sunny.',
  'Nếu có điều gì muốn nhắn nhủ với Sunny, bạn có thể gửi vào vườn yêu thương này nhé.'
 ];
 const giftDialogOpen=()=>!!document.querySelector('#sunnyWorld.open');
 function add(role,text){
  const p=document.createElement('p');p.className='cp-message '+role;
  if(role==='assistant'||role==='user'){const name=document.createElement('span');name.className='cp-name';name.textContent=role==='assistant'?'Thiên thần':'Bạn';p.append(name);}
  p.append(document.createTextNode(text));log.append(p);log.classList.toggle('has-overflow',log.scrollHeight>log.clientHeight+2);log.scrollTop=log.scrollHeight;return p;
 }
 function resize(){input.style.height='40px';input.style.height=Math.min(100,Math.max(40,input.scrollHeight))+'px';send.disabled=busy||!input.value.trim();send.setAttribute('aria-busy',String(busy));}
 function hideSpeech(){clearTimeout(speechTimer);speechHeld=false;speech.classList.remove('show');document.body.classList.remove('sunny-speech-visible');speech.removeAttribute('data-action');speech.removeAttribute('aria-haspopup');speech.removeAttribute('aria-controls');speech.setAttribute('aria-hidden','true');speech.tabIndex=-1;speech.disabled=true;}
 function showSpeech(text,options={}){if(!ready||document.hidden||giftDialogOpen()||typeof text!=='string'||!text.trim())return;clearTimeout(speechTimer);speechHeld=false;const invite=options?.action==='gift'&&!!window.SunnyUniverse?.open;const words=document.createElement('span');words.className='angel-speech-words';words.textContent=text;speech.textContent='';speech.appendChild(words);
 if(invite){speech.dataset.action='gift';speech.disabled=false;speech.tabIndex=0;speech.removeAttribute('aria-hidden');speech.setAttribute('aria-controls','sunnyWorld');speech.setAttribute('aria-haspopup','dialog');const hint=document.createElement('small');hint.className='angel-speech-action';hint.textContent='Gửi yêu thương ›';speech.append(hint);}else{delete speech.dataset.action;speech.disabled=true;speech.tabIndex=-1;speech.setAttribute('aria-hidden','true');speech.removeAttribute('aria-controls');speech.removeAttribute('aria-haspopup');}
 speech.classList.add('show');document.body.classList.add('sunny-speech-visible');positionSpeech();speechTimer=setTimeout(hideSpeech,invite?8200:5200);}
 function positionSpeech(){if(!speech.classList.contains('show')||speechHeld)return;const r=angel.getBoundingClientRect(),sw=speech.offsetWidth,sh=speech.offsetHeight;let x=Math.min(innerWidth-sw-8,Math.max(8,r.left+r.width*.55-sw/2)),y=r.top-sh-7;if(y<8)y=Math.min(innerHeight-sh-8,r.bottom+6);speech.style.left=x+'px';speech.style.top=y+'px';}
 function holdSpeech(){if(speech.dataset.action!=='gift'||!speech.classList.contains('show'))return;speechHeld=true;clearTimeout(speechTimer);}
 function releaseSpeech(){if(!speechHeld)return;speechHeld=false;clearTimeout(speechTimer);speechTimer=setTimeout(hideSpeech,2200);}
 speech.addEventListener('pointerenter',holdSpeech);speech.addEventListener('pointerleave',()=>{if(!speech.matches(':focus-visible'))releaseSpeech();});speech.addEventListener('focus',holdSpeech);speech.addEventListener('blur',()=>{if(!speech.matches(':hover'))releaseSpeech();});
 speech.addEventListener('pointerdown',e=>e.stopPropagation());speech.addEventListener('keydown',e=>e.stopPropagation());speech.addEventListener('click',e=>{if(speech.dataset.action!=='gift')return;e.preventDefault();e.stopPropagation();lastInteraction=performance.now();document.getElementById('sunnyWorldEntry')?.focus({preventScroll:true});hideSpeech();window.SunnyUniverse?.open('send');});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hideSpeech();});
 function tick(t){requestAnimationFrame(tick);ready=isReady();if(!ready){if(wasReady)hideSpeech();wasReady=false;return;}
 if(!wasReady){nextSpeech=t+6500;wasReady=true;spokenCount=0;if(!welcomed){welcomed=true;add('assistant','Chào bạn! Mình là thiên thần nhỏ của Sunny. ✨');}}
 if(giftDialogOpen()){if(speech.classList.contains('show'))hideSpeech();nextSpeech=t+12000;return;}
 if(t>=nextSpeech){if(!document.hidden&&!busy&&!speechHeld&&document.activeElement!==input&&t-lastInteraction>6000){if(spokenCount%3===0){let k=Math.floor(Math.random()*giftInvitations.length);if(k===lastInvite)k=(k+1)%giftInvitations.length;lastInvite=k;showSpeech(giftInvitations[k],{action:'gift'});}else{let k=Math.floor(Math.random()*cannedSpeech.length);if(k===lastSpoken)k=(k+1)%cannedSpeech.length;lastSpoken=k;showSpeech(cannedSpeech[k]);}spokenCount++;}nextSpeech=t+12000+Math.random()*13000;}positionSpeech();}
 requestAnimationFrame(tick);
 input.addEventListener('input',resize);input.addEventListener('focus',hideSpeech);
 input.addEventListener('compositionstart',()=>{composing=true;});
 input.addEventListener('compositionend',()=>{composing=false;resize();});
 input.addEventListener('keydown',e=>{
  // Never let chat keystrokes activate the scene shortcuts.
  e.stopPropagation();
  if(e.key!=='Enter'||e.shiftKey||composing||e.isComposing||e.keyCode===229)return;
  e.preventDefault();if(!e.repeat)submitMessage();
 });
 form.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();submitMessage();});
 async function submitMessage(){
  const message=input.value.trim();if(!message||busy||!isReady())return;
  busy=true;lastInteraction=performance.now();hideSpeech();add('user',message);input.value='';resize();
  const activeTransport=transport;history.push({role:'user',content:message});
  const pending=add('notice','Thiên thần đang suy nghĩ...');
  try{
   let reply;
   if(activeTransport){reply=await activeTransport({message,messages:history.map(m=>({...m}))});}
   else{await new Promise(resolve=>setTimeout(resolve,550+Math.min(650,message.length*12)));reply=localReply(message);}
   if(typeof reply!=='string'||!reply.trim())throw Error('Empty reply');
   pending.remove();add('assistant',reply);history.push({role:'assistant',content:reply});
  }catch(e){pending.textContent='Chưa nhận được phản hồi. Bạn có thể thử lại.';}
  finally{busy=false;lastInteraction=performance.now();resize();log.classList.toggle('has-overflow',log.scrollHeight>log.clientHeight+2);log.scrollTop=log.scrollHeight;}
 }
 function focus(){if(isReady()){input.focus({preventScroll:true});hideSpeech();}}
 // The existing dialog is no longer opened. Clicking the angel focuses the already visible input.
 angel.removeAttribute('aria-haspopup');angel.setAttribute('aria-controls','angel-chat-panel');angel.removeAttribute('aria-expanded');
 angel.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();focus();},true);
 window.SunnyAngelChat={open:focus,close:()=>input.blur(),setTransport(fn){if(typeof fn!=='function')throw TypeError('Expected async chat transport');transport=fn;panel.dataset.mode='llm';input.placeholder='Nhắn với thiên thần...';},clearTransport(){transport=null;panel.dataset.mode='local';input.placeholder='Nhắn với thiên thần...';},addAssistantMessage(text){if(typeof text==='string'&&text.trim()){add('assistant',text);history.push({role:'assistant',content:text});}},addUserMessage(text){if(typeof text==='string'&&text.trim()){add('user',text);history.push({role:'user',content:text});}},say:showSpeech};
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{document.documentElement.style.setProperty('--sunny-chat-height',panel.offsetHeight+'px');log.classList.toggle('has-overflow',log.scrollHeight>log.clientHeight+2);}).observe(panel);
 panel.dataset.mode='local';input.placeholder='Nhắn với thiên thần...';resize();
})();
