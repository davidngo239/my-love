
(()=>{
'use strict';
const $=id=>document.getElementById(id), world=$('sunnyWorld'), main=$('swMain'), nav=$('swNav'), entry=$('sunnyWorldEntry'), marks=$('sunnyWorldMarks');
const types={wish:['✦','Vườn sao yêu thương','Wishing stars','Một ngôi sao mang lời chúc của bạn.','A star carrying your wish.'],signature:['❀','Cánh hoa chữ ký','Signature petals','Để lại tên hoặc nét chữ của mình.','Leave your name or signature.'],letter:['◇','Hộp thời gian','Time capsule','Một lá thư gửi đến Sunny trong tương lai.','A letter for Sunny in the future.'],voice:['◉','Bong bóng âm thanh','Voice bubbles','Ghi lại một giọng nói yêu thương.','Save a loving voice message.'],photo:['✿','Vườn ảnh kỷ niệm','Memory flowers','Lưu một khoảnh khắc ý nghĩa.','Keep a meaningful photograph.'],gift:['🎁','Hộp quà','A little gift','Tự thiết kế một món quà ảo.','Create a virtual gift.'],creative:['♡','Quà sáng tạo','Creative gift','Tạo món quà theo cách của bạn.','Make a gift of your own.']};
const countries={VN:['Việt Nam','Vietnam',106,16],JP:['Nhật Bản','Japan',138,36],KR:['Hàn Quốc','South Korea',128,36],SG:['Singapore','Singapore',104,1],TH:['Thái Lan','Thailand',101,15],AU:['Úc','Australia',134,-25],US:['Hoa Kỳ','United States',-99,38],CA:['Canada','Canada',-106,55],GB:['Anh','United Kingdom',-3,54],FR:['Pháp','France',2,46],DE:['Đức','Germany',10,51],IN:['Ấn Độ','India',79,21],BR:['Brazil','Brazil',-52,-11],ZA:['Nam Phi','South Africa',25,-29],OTHER:['Nơi khác','Somewhere else',null,null]};
const defaults={birth:'',lighting:'auto',season:'auto'};let settings={...defaults},records=[],db=null,tab='send',activeKind='',activeId='',previousFocus=null,toastTimer=0,celebrateTimer=0,cleanupMedia=()=>{},urls=[],renderToken=0;
const tr=a=>a, typeName=k=>types[k]?.[1]||k, countryName=k=>countries[k]?.[0]||'Không chia sẻ';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>window.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2), now=()=>new Date(), fmt=x=>new Date(x).toLocaleDateString('vi-VN');

let giftAdapter=null,writeQueue=Promise.resolve(),latestGiftId='',storageMode='memory',initialized=false,sceneOn=true,sceneURLs=[],peekId='',peekPinned=false,peekTimer=0,peekOpenTimer=0,hoveredGift=null,lastGiftPointer='mouse',noticeTimer=0,collectionFilter='all',lastSaveMode='memory';
// V58: optimistic state, an IndexedDB cache, and a durable operation outbox.
// localStorage contains operation metadata only, never the gift collection or attachments.
let activeStore=null,dbReady=null;
const RETRY_DAY=24*60*60*1000, RETRY_DELAYS=[600,1500,3000], JOURNAL='sunny.gift.submit.v58.', LEGACY='sunny.world.v1';
const contexts=new Map(),memoryTables={memories:new Map(),settings:new Map(),giftCache:new Map(),giftOutbox:new Map()};
const toData=b=>new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=()=>rej(f.error);f.readAsDataURL(b);});
const encodeRecords=async list=>Promise.all(list.map(async r=>({...r,...(r.media instanceof Blob?{media:await toData(r.media)}:{})})));
const merge=(a,b)=>[...new Map([...a,...b].map(r=>[r.id,r])).values()];
const cloneFallback=x=>{if(x===null||typeof x!=='object')return x;if(x instanceof Blob)return x;if(x instanceof Date)return new Date(x.getTime());if(Array.isArray(x))return x.map(cloneFallback);const out={};for(const k of Object.keys(x))Object.defineProperty(out,k,{value:cloneFallback(x[k]),writable:true,enumerable:true,configurable:true});return out;};
const cloneValue=x=>{if(typeof structuredClone==='function'){try{return structuredClone(x);}catch{}}return cloneFallback(x);};
const cloneGift=r=>({...r,layout:r.layout?cloneValue(r.layout):undefined});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function deadline(p,ms=8000){let t;return Promise.race([p,new Promise((_,reject)=>t=setTimeout(()=>reject(Error('Request timeout')),ms))]).finally(()=>clearTimeout(t));}
function readLegacy(){try{return JSON.parse(localStorage.getItem(LEGACY)||'null')||{}}catch{return {}}}
function normalizeGift(r,list=[]){if(!r||typeof r.id!=='string'||!r.id||!Object.prototype.hasOwnProperty.call(types,r.kind)||r.sample)return null;const item={...r};item.name=String(item.name||'').trim().slice(0,60);item.title=giftTitle(item);item.nameStyle=validNameStyle(item.nameStyle);item.placement=['sky','water','ground'].includes(item.placement)?item.placement:zone(item);if(!validLayout(item.layout))item.layout=makeLayout(item,list);return item;}
function normalizeList(list){const out=[];for(const r of list||[]){const item=normalizeGift(r,out);if(item)out.push(item);}return merge([],out);}
function prepareGift(r){const item=normalizeGift({...r,id:r.id||uid(),created:r.created||now().toISOString(),updatedAt:now().toISOString()},records);if(!item)throw Error('Món quà không hợp lệ.');if(item.media instanceof Blob){item.mediaName=item.mediaName||item.media.name||'sunny-gift';item.mediaType=item.mediaType||item.media.type;item.mediaSize=item.media.size;}return item;}
function dbOpen(){if(dbReady)return dbReady;dbReady=new Promise(resolve=>{let done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);resolve(v);};const timer=setTimeout(()=>finish(null),1800);try{const req=indexedDB.open('sunny-love-universe',2);req.onupgradeneeded=()=>{const d=req.result;for(const [n,keyPath] of [['memories','id'],['settings',null],['giftCache',null],['giftOutbox','key']])if(!d.objectStoreNames.contains(n))d.createObjectStore(n,keyPath?{keyPath}:undefined);};req.onsuccess=()=>{if(done){req.result.close();return;}db=req.result;db.onversionchange=()=>db.close();storageMode='indexeddb';finish(db);};req.onerror=req.onblocked=()=>finish(null);}catch{finish(null);}});return dbReady;}
async function disk(store,op,key,value){const d=await dbOpen();if(!d){const m=memoryTables[store];if(op==='get')return m.get(key);if(op==='all')return [...m.values()].map(cloneValue);if(op==='put')m.set(key??value.id??value.key,cloneValue(value));if(op==='delete')m.delete(key);return false;}
 return deadline(new Promise((resolve,reject)=>{let tx,result;try{tx=d.transaction(store,op==='get'||op==='all'?'readonly':'readwrite');const o=tx.objectStore(store);const q=op==='get'?o.get(key):op==='all'?o.getAll():op==='delete'?o.delete(key):key===undefined?o.put(value):o.put(value,key);q.onsuccess=()=>result=q.result;tx.oncomplete=()=>resolve(op==='put'||op==='delete'?true:result);tx.onerror=()=>reject(tx.error||Error('Storage error'));tx.onabort=()=>reject(tx.error||Error('Storage aborted'));}catch(e){reject(e);}}),4000);}
function journal(j){try{localStorage.setItem(JOURNAL+j.key,JSON.stringify({key:j.key,scope:j.scope,id:j.id,op:j.op,status:j.status,attempts:j.attempts,nextRetryAt:j.nextRetryAt,lastError:j.lastError||'',createdAt:j.createdAt,updatedAt:j.updatedAt}));}catch{/* IDB also stores operation state */}}
function clearJournal(j){try{localStorage.removeItem(JOURNAL+j.key);}catch{}}
function loadJournal(j){try{const m=JSON.parse(localStorage.getItem(JOURNAL+j.key)||'null');if(m&&m.updatedAt>=j.updatedAt){for(const k of ['status','attempts','nextRetryAt','lastError','updatedAt'])j[k]=m[k]??j[k];}}catch{}return j;}
function saveJob(j){j.updatedAt=Date.now();journal(j);const snapshot=cloneValue(j);const prev=jobWrites.get(j.key)||Promise.resolve();const p=prev.catch(()=>{}).then(()=>disk('giftOutbox','put',undefined,snapshot)).catch(()=>false);jobWrites.set(j.key,p);return p;}
const jobWrites=new Map();
function sortedJobs(c){return [...c.jobs.values()].sort((a,b)=>a.createdAt-b.createdAt||a.order-b.order||a.key.localeCompare(b.key));}
function visible(c){const m=new Map(c.confirmed.map(r=>[r.id,r]));for(const j of sortedJobs(c)){if(j.op==='delete')m.delete(j.id);else if(j.record)m.set(j.id,j.record);}return [...m.values()];}
function refreshView(c,force=false){if(c!==activeStore)return;const next=visible(c),same=next.length===records.length&&next.every((r,i)=>r===records[i]);const sameScene=next.length===records.length&&next.every((r,i)=>{const p=records[i];return ['id','kind','shape','name','nameStyle','color','placement','media','public','state'].every(k=>r[k]===p[k])&&JSON.stringify(r.layout)===JSON.stringify(p.layout);});records=next;if(same&&!force)return;if(!sameScene||force)updateMarks();if(world.classList.contains('open')&&!activeKind&&!activeId&&tab==='explore')render();}
function cacheList(c){const snapshot=cloneValue(c.scope==='local'?c.confirmed:c.confirmed.filter(isPublicGift));c.cacheWrite=(c.cacheWrite||Promise.resolve()).catch(()=>{}).then(()=>disk('giftCache','put',c.scope,snapshot)).catch(()=>false);return c.cacheWrite;}
function eventSync(j,status){document.dispatchEvent(new CustomEvent('sunny:gift-sync',{detail:{id:j.id,operationId:j.key,op:j.op,status,attempts:j.attempts,nextRetryAt:j.nextRetryAt,lastError:j.lastError||''}}));}
let seq=0;
function newJob(c,op,id,record){const j={key:uid(),scope:c.scope,id,op,record,status:'queued',attempts:0,nextRetryAt:0,lastError:'',createdAt:Date.now(),updatedAt:Date.now(),order:++seq};c.jobs.set(j.key,j);saveJob(j);eventSync(j,'queued');return j;}
function put(r){const c=activeStore;if(!c)throw Error('Chưa khởi tạo quà.');const item=prepareGift(r),existing=records.some(v=>v.id===item.id);c.localIds.add(item.id);newJob(c,existing?'update':'create',item.id,item);records=visible(c);latestGiftId=item.id;lastSaveMode='queued';scheduleDrain(c,0);return item;}
async function remove(id){const c=activeStore;if(!records.some(r=>r.id===id))return;newJob(c,'delete',id,null);refreshView(c);scheduleDrain(c,0);}
async function saveSettings(next){settings=next;try{await disk('settings','put','main',next);}catch{}updateMarks();updateWorld();}
function scheduleDrain(c,ms=0){clearTimeout(c.timer);c.timer=setTimeout(()=>drain(c),Math.max(0,ms));}
function drain(c){if(c!==activeStore)return;const first=new Map();for(const j of sortedJobs(c))if(!first.has(j.id))first.set(j.id,j);let next=Infinity;for(const j of first.values()){if(c.running.has(j.id))continue;if(j.nextRetryAt>Date.now()){next=Math.min(next,j.nextRetryAt);continue;}if(c.running.size>=3){next=Math.min(next,Date.now()+250);continue;}c.running.add(j.id);runJob(c,j).catch(e=>console.warn('Sunny gift sync',e)).finally(()=>{c.running.delete(j.id);scheduleDrain(c,0);});}if(Number.isFinite(next))scheduleDrain(c,Math.min(2147483647,Math.max(10,next-Date.now())));}
async function runJob(c,j){const durableWrite=jobWrites.get(j.key)||saveJob(j);let result,payload;try{payload=j.record?(await encodeRecords([j.record]))[0]:null;}catch(e){j.status='failed';j.lastError=String(e.message||e);j.nextRetryAt=Date.now()+RETRY_DAY;await saveJob(j);eventSync(j,'failed');return;}
 // A fresh batch has one initial attempt + three retries. A reopened interrupted batch can resume.
 if(j.attempts>=4||j.status==='failed'){j.attempts=0;j.nextRetryAt=0;}let error;
 for(let n=j.attempts;n<4;n++){
  if(c!==activeStore){j.status='queued';await saveJob(j);return;}
  j.attempts=n+1;j.status='sending';j.nextRetryAt=0;saveJob(j);eventSync(j,'sending');
  try{const meta={idempotencyKey:j.op==='create'?j.id:j.key,operationId:j.key};result=await deadline(Promise.resolve().then(()=>j.op==='create'?c.adapter.create(payload,meta):j.op==='update'?c.adapter.update(j.id,payload,meta):c.adapter.remove(j.id,meta)),9500);
   if(j.op!=='delete'){if(!result||result.id!==j.id||!validLayout(result.layout))throw Error('Phản hồi API không hợp lệ');result={...j.record,...result,title:String(result.title||j.record.title||'').trim().slice(0,80)||giftTitle(j.record),layout:result.layout};if(j.record.media instanceof Blob&&result.media===payload.media)result.media=j.record.media;}error=null;break;
  }catch(e){error=e;j.lastError=String(e?.message||e).slice(0,300);if(n<3)await sleep(RETRY_DELAYS[n]);}
 }
 if(error){j.status='failed';j.nextRetryAt=Date.now()+RETRY_DAY;await saveJob(j);eventSync(j,'failed');if(c===activeStore){const durable=await durableWrite;if(!durable)sceneNotice('Chưa đồng bộ được quà. Trình duyệt không cho lưu hàng đợi; đừng đóng trang.');else if(j.id===latestGiftId)sceneNotice('Quà đã được giữ lại và sẽ tự gửi lại.');}return;}
 const rev=++c.revision;c.acks.set(j.id,{rev,record:j.op==='delete'?null:result});if(j.op==='delete')c.confirmed=c.confirmed.filter(r=>r.id!==j.id);else c.confirmed=merge(c.confirmed,[result]);
 // Commit the confirmed cache before clearing the outbox. If the cache fails the API is still authoritative.
 await cacheList(c);await (jobWrites.get(j.key)||Promise.resolve());try{await disk('giftOutbox','delete',j.key);}catch{ /* replay is idempotent if cleanup fails */ }clearJournal(j);jobWrites.delete(j.key);c.completed.add(j.key);c.jobs.delete(j.key);eventSync(j,'synced');refreshView(c);
}
function mockAdapter(){return {list:async()=>normalizeList(await disk('memories','all')||[]),create:async r=>{const old=await disk('memories','get',r.id);if(old)return old;await disk('memories','put',undefined,r);return r;},update:async(id,r)=>{await disk('memories','put',undefined,r);return r;},remove:async id=>{await disk('memories','delete',id);}};}
async function migrateLegacy(){const old=readLegacy();settings={...defaults,...old.settings};delete settings.lang;delete settings.sample;try{const st=await disk('settings','get','main');settings={...settings,...(st||{})};delete settings.lang;delete settings.sample;if(Array.isArray(old.records)&&old.records.length){const prior=normalizeList(await disk('memories','all')||[]);const imported=normalizeList(old.records);let durable=!!db;for(const r of imported){if(!prior.some(x=>x.id===r.id))durable=(await disk('memories','put',undefined,r))&&durable;}if(durable){await disk('settings','put','main',settings);try{localStorage.removeItem(LEGACY);}catch{}}}updateWorld();}catch{};}
function newContext(adapter,scope){return {adapter,scope,localIds:new Set(),confirmed:[],jobs:new Map(),running:new Set(),completed:new Set(),acks:new Map(),revision:0,fetchSeq:0,networkApplied:false,localLoaded:false,timer:0,cacheWrite:Promise.resolve()};}
async function hydrate(c){try{const [cached,jobs]=await Promise.all([disk('giftCache','get',c.scope).catch(()=>[]),disk('giftOutbox','all').catch(()=>[])]);if(!c.networkApplied&&Array.isArray(cached)){const m=new Map(normalizeList(cached).filter(r=>c.scope==='local'||isPublicGift(r)).map(r=>[r.id,r]));for(const [id,a] of c.acks){if(a.record)m.set(id,a.record);else m.delete(id);}c.confirmed=[...m.values()];}for(let j of jobs||[]){if(j.scope!==c.scope||!j.key||(c.jobs.has(j.key)||c.completed.has(j.key)))continue;j=loadJournal(j);if(j.op!=='delete'&&!j.record)continue;if(j.record)j.record=normalizeGift(j.record,[...c.confirmed,...visible(c)]);if(j.op!=='delete'&&!j.record)continue;if(j.status==='sending'){j.status='queued';j.attempts=Math.min(3,j.attempts||0);j.nextRetryAt=0;}c.jobs.set(j.key,j);c.localIds.add(j.id);} }finally{c.localLoaded=true;initialized=true;if(c===activeStore){refreshView(c);setScene(sceneOn,false);scheduleDrain(c,0);}}}
async function fetchList(c){const ticket=++c.fetchSeq,start=c.revision;try{const items=await deadline(Promise.resolve().then(()=>c.adapter.list()),9500);if(!Array.isArray(items))throw Error('Expected gift array');if(ticket!==c.fetchSeq)return visible(c).map(cloneGift);const result=new Map(normalizeList(items).filter(r=>c.scope==='local'||isPublicGift(r)||r.owned===true||c.localIds.has(r.id)).map(r=>[r.id,r]));for(const [id,a] of c.acks){if(a.rev>start){if(a.record)result.set(id,a.record);else result.delete(id);}else if(a.record&& !result.has(id)){// protect a just acknowledged record against an eventually-consistent GET
 result.set(id,a.record);
 }else if(!a.record&&result.has(id)){result.delete(id);}else c.acks.delete(id);}
 c.confirmed=[...result.values()];c.networkApplied=true;cacheList(c);refreshView(c);return visible(c).map(cloneGift);
 }catch(e){document.dispatchEvent(new CustomEvent('sunny:gift-list-error',{detail:{message:String(e?.message||e)}}));throw e;}}
function activate(adapter,scope){if(activeStore?.scope===scope&&activeStore.adapter===adapter)return activeStore;const old=activeStore;if(old)clearTimeout(old.timer);let c=contexts.get(scope);if(c){c.adapter=adapter;}else{c=newContext(adapter,scope);contexts.set(scope,c);}activeStore=c;records=visible(c);giftAdapter=scope==='local'?null:adapter;refreshView(c,true);c.localReady=c.localLoaded?Promise.resolve():hydrate(c);c.networkReady=fetchList(c);c.networkReady.catch(()=>{});return c;}
function init(){dbOpen();const config=window.SunnyGiftConfig||{};const migration=migrateLegacy();const adapter=config.adapter||(config.baseURL?httpGiftAdapter(config.baseURL,config):mockAdapter());const scope=config.adapter?(config.scope||'remote:adapter'):config.baseURL?httpScope(config.baseURL):'local';const c=activate(adapter,scope);if(scope==='local'){migration.then(()=>{if(activeStore===c)fetchList(c).catch(()=>{});});}return Promise.all([c.localReady,migration]).then(()=>undefined);}

const isPublicGift=r=>!!r&&!r.sample&&r.public===true&&r.state==='approved'&&r.kind!=='letter';
const canViewGift=r=>!!r&&!r.sample&&(activeStore?.scope==='local'||isPublicGift(r)||r.owned===true||activeStore?.localIds.has(r.id));
const all=()=>records.filter(canViewGift).slice().reverse(), publicRecords=()=>records.filter(isPublicGift), displayRecords=()=>all();
const toast=(a,b)=>{let el=$('swToast');el.textContent=b?tr(a,b):a;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3400);};
function open(which='send',kind=''){hidePeek();if(!document.body.classList.contains('story-done')||document.body.classList.contains('prologue-active'))return;previousFocus=document.activeElement;world.classList.add('open');world.removeAttribute('inert');world.setAttribute('aria-hidden','false');tab=which;activeKind=kind;activeId='';render();$('swClose').focus({preventScroll:true});}
function close(){cleanup();world.classList.remove('open');world.setAttribute('inert','');world.setAttribute('aria-hidden','true');refreshGiftMotion();previousFocus?.focus?.({preventScroll:true});}
function cleanup(){clearGiftArt(main);cleanupMedia();cleanupMedia=()=>{};urls.forEach(u=>URL.revokeObjectURL(u));urls=[];}
function attachmentURL(value){
 if(typeof value!=='string')return '';
 if(value.startsWith('data:'))return value;
 try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password&&/^\/api\/my-love\/gifts\/[a-z0-9-]+\/media\/(media|signature)\/[a-f0-9-]{36}$/i.test(url.pathname)?url.href:'';}catch{return '';}
}
function signatureURL(value){return typeof value==='string'&&(value.startsWith('data:image/png')||!value.startsWith('data:'))?attachmentURL(value):'';}
function assetURL(v){if(v instanceof Blob){let u=URL.createObjectURL(v);urls.push(u);return u;}return attachmentURL(v);}
const back=()=>'', btn=(label,action,cls='sw-secondary')=>`<button type="button" class="${cls}" data-action="${action}">${label}</button>`;
function render(){cleanup();renderToken++;$('swTitle').textContent=tr('Quà dành cho Sunny','Gifts for Sunny');$('swEntryLabel').textContent='Gửi quà cho Sunny';entry.title=entry.getAttribute('aria-label')||$('swEntryLabel').textContent;entry.setAttribute('aria-label',$('swEntryLabel').textContent);entry.title=$('swEntryLabel').textContent;$('swSubtitle').textContent=tr('Nơi mỗi yêu thương hóa thành một điều kỳ diệu.','Where every kindness becomes a little miracle.');$('swClose').setAttribute('aria-label',tr('Đóng','Close'));
 const tabs=[['send','Gửi quà','Give'],['explore','Quà của Sunny','Sunny’s gifts'],['share','Chia sẻ','Share']];nav.innerHTML=tabs.map(([id,v,e])=>`<button type="button" data-tab="${id}" class="${tab===id?'active':''}" ${tab===id?'aria-current="page"':''}>${tr(v,e)}</button>`).join('');main.scrollTop=0;
 if(activeId)detail(activeId);else if(tab==='send'){activeKind?formView(activeKind):sendView();}else if(tab==='explore')explore();else if(tab==='share')shareView();else{tab='send';sendView();}
 main.querySelectorAll('[data-gift-anchor]').forEach(anchor=>giftVisibility.observe(anchor));refreshGiftMotion();}
const presets=[
 ['star','wish','Ngôi sao điều ước','Wishing star','#ffdb91','sky','Mong Sunny luôn khỏe mạnh, bình an và tỏa sáng theo cách của con.','May Sunny be healthy, happy, and always shine in her own way.'],
 ['gift','gift','Hộp quà ánh sáng','Little gift box','#f5baac','water','Một món quà nhỏ gửi đến Sunny với tất cả yêu thương.','A little gift for your parents’ little sunshine.'],
 ['heart','creative','Trái tim yêu thương','Loving heart','#f69dbf','sky','Gửi Sunny thật nhiều yêu thương và những cái ôm ấm áp.','Sending Sunny lots of love and warm hugs.'],
 ['flower','creative','Hoa hạnh phúc','Flower of joy','#f8b7e1','water','Chúc con lớn lên trong một thế giới dịu dàng và ngập tràn niềm vui.','May you grow up in a gentle world full of joy.'],
 ['moon','creative','Trăng ru giấc ngủ','Sleepy moon','#ffe0a1','sky','Mong mỗi đêm của Sunny đều có những giấc mơ thật đẹp.','May every night bring you beautiful dreams.'],
 ['butterfly','creative','Bướm ước mơ','Dream butterfly','#d3b5ff','sky','Hãy tự do khám phá thế giới và theo đuổi những điều con yêu.','Explore the world freely and follow what you love.'],
 ['rainbow','creative','Cầu vồng hy vọng','Rainbow of hope','#f5c3d8','sky','Chúc hành trình của Sunny luôn rực rỡ sắc màu.','May your journey be filled with beautiful colors.'],
 ['crystal','creative','Pha lê may mắn','Lucky crystal','#b9c5ff','water','Gửi con một chút may mắn và thật nhiều niềm tin vào ngày mai.','A little luck and plenty of hope for tomorrow.'],
 ['sun','creative','Mặt trời nhỏ','Little sunshine','#ffca78','sky','Sunny ơi, mong nụ cười của con luôn ấm áp như ánh mặt trời.','Sunny, may your smile always be as warm as sunshine.'],
 ['lantern','creative','Đèn ước nguyện','Wish lantern','#ffbe89','water','Mong ánh sáng nhỏ này luôn nhắc con rằng con được yêu thương.','May this little light remind you that you are loved.'],
 ['cloud','creative','Mây dịu dàng','Gentle cloud','#c8dfff','sky','Chúc tuổi thơ của Sunny nhẹ nhàng như một đám mây.','May your childhood be as gentle as a little cloud.'],
 ['bubble','creative','Bong bóng phép màu','Magic bubble','#aee3f9','sky','Tặng Sunny một chút phép màu và những ngày đầy tiếng cười.','A little magic and many days of laughter for Sunny.']
];
let draftImport=null;
const supportedMyLoveMedia=/^(image\/(png|jpeg|gif|webp|avif|bmp)|audio\/(webm|ogg|mp4|x-m4a|mpeg|aac|wav|x-wav)|video\/(webm|mp4|quicktime|ogg))(;|$)/i;
const isMyLoveUpload=file=>!activeStore?.adapter.myLove||supportedMyLoveMedia.test(file.type);
const mediaType=r=>String(r.mediaType||(r.media instanceof Blob?r.media.type:typeof r.media==='string'&&r.media.startsWith('data:')?r.media.slice(5).split(/[;,]/)[0]:'')).toLowerCase();
const imageMedia=r=>!!r.media&&/^image\/(png|jpeg|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon|svg\+xml)$/.test(mediaType(r));
const audioMedia=r=>!!r.media&&/^audio\//.test(mediaType(r));
const videoMedia=r=>!!r.media&&/^video\//.test(mediaType(r));
const giftTitle=r=>String(r.title||r.giftName||'').trim().slice(0,80)||presets.find(p=>p[0]===r.shape)?.[2]||shortKind(r.kind)||'Món quà dành cho Sunny';
const presetData=p=>({kind:p[1],shape:p[0],title:tr(p[2],p[3]),color:p[4],placement:p[5],text:tr(p[6],p[7])});
function giftMotionArt(type, art) {
 return `<span class="sw-gift-motion" data-gift-type="${esc(type)}">${art}</span>`;
}
function visual49(r,cls='',large=false) {
 const sealed=r.kind==='letter'&&!isUnlocked(r),shape=shapeOf(r),color=giftColor(r),phase=hashGift(r.id||shape);
 const pic=!sealed&&imageMedia(r)?assetURL(r.media):'',sig=!sealed&&signatureURL(r.signature);
 const clip=!sealed&&!large&&videoMedia(r)?assetURL(r.media):'';
 let art;
 if(pic||sig)art=`<img src="${esc(pic||sig)}" alt="${esc(r.title||shortKind(r.kind))}">`;
 else if(clip)art=`<video class="sw-card-video" src="${esc(clip)}" muted playsinline preload="metadata"></video><span class="sw-play-mark" aria-hidden="true">▶</span>`;
 else if(Object.hasOwn(geometry48,shape))art=`<canvas width="${large?240:112}" height="${large?240:112}" data-gift-mesh="${shape}" data-color="${color}" data-phase="${phase}" aria-hidden="true"></canvas>`;
 else art=objectArt(r);
 return `<div class="sw-visual ${cls}" style="--gift-color:${color}"><div class="sw-preview-art" data-gift-anchor style="--gift-phase:${-phase}">${giftMotionArt(pic||sig?'photo':clip?'file':shape,art)}</div></div>`;
}

// Owner configuration only. No bank account or QR is fabricated. Supply public receiving
// details from the deployment's trusted configuration or call configureGiftTransfer.
let transferConfig=null;
const giftTransferAvailable=()=>window.SUNNY_SITE_CONFIG?.giftTransferEnabled===true&&!!transferConfig;
const transferIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M3 7h18v4H3zM12 7v14M12 7C6 7 6 2 9 3c2 0 3 4 3 4s1-4 3-4c3-1 3 4-3 4Z"/></svg>';
function configureGiftTransfer(c){
 if(c==null){transferConfig=null;}else{
  const field=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
  const bank=field(c.bank,100),account=field(c.account,64),beneficiary=field(c.beneficiary,100);
  if(!bank||!account||!beneficiary)throw new TypeError('Cần ngân hàng, số tài khoản và tên người nhận.');
  const qr=typeof c.qrImage==='string'?c.qrImage:'';
  // Render only a supplied image, not executable markup. Never embed credentials.
  const qrImage=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(qr)||/^https:\/\/[^\s]+$/i.test(qr)?qr:'';
  transferConfig={bank,account,beneficiary,qrImage,memo:field(c.memo,80)||'Mung Sunny'};
 }
 if(world.classList.contains('open')&&tab==='send'&&(!activeKind||activeKind==='transfer'))render();
}
function transferView(){const c=transferConfig;main.innerHTML=back()+`<div class="sw-transfer-head"><span class="sw-transfer-illustration" aria-hidden="true">${transferIcon}</span><div><h3>Quà mừng Sunny</h3><p>Một lời chúc cũng đã là một món quà quý giá.</p></div></div>${c?`<div class="sw-transfer-body ${c.qrImage?'has-qr':''}">${c.qrImage?`<div class="sw-transfer-qr"><img src="${esc(c.qrImage)}" alt="Mã QR nhận quà mừng Sunny"><small>Quét bằng ứng dụng ngân hàng</small></div>`:''}<div class="sw-transfer-info"><dl><div><dt>Ngân hàng</dt><dd>${esc(c.bank)}</dd></div><div><dt>Người nhận</dt><dd>${esc(c.beneficiary)}</dd></div><div><dt>Số tài khoản</dt><dd><span>${esc(c.account)}</span><button type="button" class="sw-copy-transfer" id="swCopyAccount">Sao chép</button></dd></div><div><dt>Nội dung (tùy chọn)</dt><dd><span>${esc(c.memo)}</span><button type="button" class="sw-copy-transfer" id="swCopyMemo">Sao chép</button></dd></div></dl></div></div><p class="sw-transfer-note">Số tiền do bạn tự chọn trong ứng dụng ngân hàng. Website không tự xác nhận giao dịch.</p>`:`<p class="sw-transfer-note">Thông tin nhận quà chưa được thiết lập.</p>`}<div class="sw-transfer-bottom"><button type="button" class="sw-secondary" data-kind="preset:star">Để lại lời chúc ✧</button></div>`;
 if(!c)return;const copy=async value=>{try{if(!navigator.clipboard)throw Error('clipboard');await navigator.clipboard.writeText(value);toast('Đã sao chép.');}catch{toast('Bạn có thể chọn và sao chép thông tin trực tiếp.');}};
 $('swCopyAccount').onclick=()=>copy(c.account);$('swCopyMemo').onclick=()=>copy(c.memo);
}

function sendView(){draftImport=null;main.innerHTML=`<div class="sw-template-head"><h3>${tr('Chọn món quà','Choose a gift')}</h3><button type="button" class="sw-import-action" id="swImportBtn" title="${tr('Nhập tệp bất kỳ','Import any file')}"><b>+</b> ${tr('Nhập file','Import')}</button></div><div class="sw-template-grid">${presets.map(p=>`<button type="button" class="sw-template" data-preset="${p[0]}">${visual49(presetData(p))}<strong>${esc(tr(p[2],p[3]))}</strong></button>`).join('')}</div><input type="file" id="swImportFile" accept="image/*,audio/*,video/*" hidden aria-label="${tr('Chọn tệp bất kỳ','Choose any file')}"><div class="sw-special">${['signature','letter','voice','photo'].map(k=>`<button type="button" class="sw-secondary" data-kind="${k}">${types[k][0]} ${shortKind(k)}</button>`).join('')}</div>${giftTransferAvailable()?`<button class="sw-transfer-entry" type="button" data-kind="transfer"><span class="sw-transfer-icon" aria-hidden="true">${transferIcon}</span><span>Quà mừng Sunny</span><small>Chuyển khoản</small><span aria-hidden="true">›</span></button>`:''}`;main.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{activeKind='preset:'+b.dataset.preset;render();});$('swImportBtn').onclick=()=>$('swImportFile').click();$('swImportFile').onchange=e=>{const file=e.target.files?.[0];if(!file)return;if(!isMyLoveUpload(file)){toast('Định dạng ảnh, âm thanh hoặc video này chưa được hỗ trợ.','This media format is unsupported.');e.target.value='';return;}if(file.size>20*1024*1024){toast('Tệp tối đa 20 MB.','Files are limited to 20 MB.');e.target.value='';return;}draftImport=file;activeKind='preset:import';render();};}

const mediaIcons62={mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',video:'<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 5-3v10l-5-3"/>',file:'<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10zM13 3v7h7M9 15h6M12 12v6"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>'};
const mediaIcon62=k=>`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${mediaIcons62[k]}</svg>`;
function mediaPanel62(){return `<div class="sw-media-panel"><label>Đính kèm</label><div class="sw-media-tools"><button type="button" data-media="audio">${mediaIcon62('mic')}<span>Ghi âm</span></button><button type="button" data-media="video">${mediaIcon62('video')}<span>Quay video</span></button><button type="button" data-media="file">${mediaIcon62('file')}<span>Chọn file</span></button></div><input type="file" id="swMedia" accept="image/*,audio/*,video/*" hidden aria-label="Chọn tệp đính kèm"><input type="file" id="swCameraFile" accept="video/*" capture="user" hidden aria-label="Quay hoặc chọn video"><div class="sw-media-status" role="status" hidden></div><video class="sw-camera-live" autoplay muted playsinline hidden></video><div class="sw-media-preview" hidden></div></div>`;}
function bindMedia62(initial=null,onChange=()=>{}){
 const panel=main.querySelector('.sw-media-panel'),file=panel.querySelector('#swMedia'),cameraFile=panel.querySelector('#swCameraFile'),status=panel.querySelector('.sw-media-status'),preview=panel.querySelector('.sw-media-preview'),live=panel.querySelector('.sw-camera-live'),audioBtn=panel.querySelector('[data-media=audio]'),videoBtn=panel.querySelector('[data-media=video]'),fileBtn=panel.querySelector('[data-media=file]');
 let media=null,rec=null,stream=null,timer=0,tick=0,disposed=false,busy=false,mode='',previewUrl='',started=0;
 const limit=20*1024*1024;
 const say=(text)=>{status.textContent=text;status.hidden=!text;};
 const tracks=()=>{if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;live.srcObject=null;live.hidden=true;};
 function buttons(){audioBtn.disabled=busy&&mode!=='audio';videoBtn.disabled=busy&&mode!=='video';fileBtn.disabled=busy;audioBtn.innerHTML=mediaIcon62(busy&&mode==='audio'?'stop':'mic')+`<span>${busy&&mode==='audio'?'Dừng':'Ghi âm'}</span>`;videoBtn.innerHTML=mediaIcon62(busy&&mode==='video'?'stop':'video')+`<span>${busy&&mode==='video'?'Dừng':'Quay video'}</span>`;audioBtn.classList.toggle('recording',busy&&mode==='audio');videoBtn.classList.toggle('recording',busy&&mode==='video');}
 function setMedia(blob){if(disposed)return;if(blob&&!isMyLoveUpload(blob)){say('Định dạng ảnh, âm thanh hoặc video này chưa được hỗ trợ.');return;}if(blob&&(!blob.size||blob.size>limit)){say('Tệp phải có dung lượng từ 1 byte đến 20 MB.');return;}if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl='';media=blob;giftVisibility.unobserve(preview);preview.removeAttribute('data-gift-anchor');preview.removeAttribute('data-gift-visible');preview.replaceChildren();preview.hidden=!blob;file.value='';cameraFile.value='';if(!blob){onChange(null);return;}previewUrl=URL.createObjectURL(blob);const info=document.createElement('div');info.className='sw-media-info';const label=document.createElement('span');label.textContent=blob.name||('sunny-'+(blob.type.startsWith('video/')?'video':'audio'));const size=document.createElement('small');size.textContent=(blob.size/1024/1024).toFixed(2)+' MB';const remove=document.createElement('button');remove.type='button';remove.className='sw-media-remove';remove.setAttribute('aria-label','Xóa tệp');remove.innerHTML=mediaIcon62('close');remove.onclick=()=>{setMedia(null);say('');};info.append(label,size,remove);preview.append(info);let el;if(/^image\/(png|jpeg|gif|webp|avif|bmp|svg\+xml)$/.test(blob.type)){el=document.createElement('img');el.alt='Ảnh đính kèm';}else if(blob.type.startsWith('video/')){el=document.createElement('video');el.controls=true;el.playsInline=true;el.preload='metadata';}else if(blob.type.startsWith('audio/')){el=document.createElement('audio');el.controls=true;el.preload='metadata';}if(el){el.src=previewUrl;preview.append(el);if(el.tagName==='IMG'){
  el.classList.add('sw-gift-motion');el.dataset.giftType='photo';
  preview.setAttribute('data-gift-anchor','');preview.style.setProperty('--gift-phase',-hashGift(blob.name||'photo'));
  giftVisibility.observe(preview);
 }}say('');onChange(blob);}
 function stop(){if(rec&&rec.state!=='inactive')rec.stop();}
 async function capture(kind){if(disposed)return;if(busy){if(mode===kind&&rec?.state==='recording')stop();return;}mode=kind;busy=true;buttons();say('Đang mở '+(kind==='video'?'camera…':'micro…'));try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('unsupported');const acquired=await navigator.mediaDevices.getUserMedia(kind==='video'?{audio:true,video:{width:{ideal:640},height:{ideal:480},facingMode:'user'}}:{audio:true});if(disposed){acquired.getTracks().forEach(t=>t.stop());return;}stream=acquired;const candidates=kind==='video'?['video/webm;codecs=vp8,opus','video/webm','video/mp4']:['audio/webm;codecs=opus','audio/webm','audio/mp4'];const mime=candidates.find(x=>MediaRecorder.isTypeSupported?.(x));rec=mime?new MediaRecorder(stream,{mimeType:mime,...(kind==='video'?{videoBitsPerSecond:750000}:{audioBitsPerSecond:64000})}):new MediaRecorder(stream);let chunks=[],bytes=0;rec.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>limit)stop();}};rec.onerror=()=>{say('Không ghi được. Bạn có thể chọn file.');stop();};rec.onstop=()=>{clearTimeout(timer);clearInterval(tick);tracks();busy=false;buttons();if(disposed)return;const type=rec.mimeType||chunks[0]?.type||(kind==='video'?'video/webm':'audio/webm'),ext=type.includes('mp4')?(kind==='video'?'mp4':'m4a'):'webm';const blob=new Blob(chunks,{type});if(blob.size&&blob.size<=limit)setMedia(new File([blob],'sunny-'+kind+'-'+Date.now()+'.'+ext,{type}));else say('Bản ghi trống hoặc quá lớn. Vui lòng thử lại.');rec=null;};if(kind==='video'){live.srcObject=stream;live.hidden=false;live.play().catch(()=>{});}rec.start(250);started=Date.now();const label=kind==='video'?'Đang quay':'Đang ghi âm';say(label+' · 0:00');tick=setInterval(()=>{const t=Math.floor((Date.now()-started)/1000);say(label+' · '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));},500);timer=setTimeout(stop,30000);}catch(e){tracks();busy=false;rec=null;buttons();if(!disposed){say(kind==='video'?'Không mở được camera. Bạn có thể chọn video có sẵn.':'Không mở được micro. Bạn có thể chọn file âm thanh.');if(kind==='video')cameraFile.click();}}}
 audioBtn.onclick=()=>capture('audio');videoBtn.onclick=()=>capture('video');fileBtn.onclick=()=>file.click();file.onchange=()=>{const f=file.files?.[0];if(f)setMedia(f);};cameraFile.onchange=()=>{const f=cameraFile.files?.[0];if(f)setMedia(f);};if(initial)setMedia(initial);
 return {get media(){return media;},get busy(){return busy;},dispose(){disposed=true;clearTimeout(timer);clearInterval(tick);try{stop();}catch{}tracks();if(previewUrl)URL.revokeObjectURL(previewUrl);}};
}

function presetOptions(r){
 const placements=[
  ['sky','Bầu trời','<path d="M6 16h11a3.5 3.5 0 0 0 .2-7 5 5 0 0 0-9.4 1.5A2.8 2.8 0 1 0 6 16Z"/>'],
  ['water','Mặt nước','<path d="M3 9c2.2 0 2.2-2 4.5-2s2.2 2 4.5 2 2.2-2 4.5-2S18.8 9 21 9M3 15c2.2 0 2.2-2 4.5-2s2.2 2 4.5 2 2.2-2 4.5-2S18.8 15 21 15"/>'],
  ['ground','Mặt đất','<path d="M4 18h16m-8 0v-6m0 2a6 6 0 0 1-6-6 6 6 0 0 1 6 6Zm0-2a6 6 0 0 1 6-6 6 6 0 0 1-6 6Z"/>']
 ];
 return `<div class="sw-gift-options">
  <fieldset class="sw-placement">
   <legend>Vị trí đặt quà</legend>
   <div class="sw-placement-choices">${placements.map(([value,label,icon])=>`<label>
    <input type="radio" name="swPresetPlacement" value="${value}" ${r.placement===value?'checked':''}>
    <span class="sw-placement-tile"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><span>${label}</span></span>
   </label>`).join('')}</div>
  </fieldset>
  <label class="sw-gift-color">
   <span>Màu quà</span>
   <span class="sw-gift-color-value" aria-hidden="true"><span class="sw-gift-color-swatch" style="--swatch-color:${r.color}"></span><span id="swPresetColorCode">${r.color.toUpperCase()}</span></span>
   <input id="swPresetColor" type="color" value="${r.color}">
  </label>
  <label class="sw-gift-visibility">
   <span><strong id="swPresetPublicTitle">Hiển thị công khai</strong><small id="swPresetPublicHelp">Mọi người thấy quà sau khi được duyệt.</small></span>
   <input type="checkbox" id="swPresetPublic" aria-labelledby="swPresetPublicTitle" aria-describedby="swPresetPublicHelp">
  </label>
 </div>`;
}
function templateView(key){const p=presets.find(v=>v[0]===key),file=key==='import'?draftImport:null;if(!p&&!file){activeKind='';return sendView();}const r=p?presetData(p):{kind:'creative',shape:'file',title:'Món quà dành cho Sunny',text:tr('Một món quà đặc biệt dành cho Sunny, với tất cả yêu thương.','A special gift for Sunny, with love.'),color:'#d8b8f4',placement:'sky',media:file,mediaName:file.name,mediaType:file.type,mediaSize:file.size};if(file&&imageMedia(r))r.shape='photo';main.innerHTML=back()+`<div class="sw-detail-layout"><div><div class="sw-detail-visual" id="swPresetPreview">${visual49(r,'',true)}<h3 id="swPreviewTitle">${esc(r.title)}</h3></div></div><form id="swPresetForm"><div class="sw-preset-fields"><div><label for="swPresetTitle">${tr('Tên quà','Gift name')}</label><input id="swPresetTitle" maxlength="80" value="${esc(r.title)}"></div><div><label for="swPresetName">${tr('Người gửi','From')}</label><input id="swPresetName" maxlength="60" placeholder="Ẩn danh"></div></div>${namePicker('swPresetName')}<label for="swPresetText">${tr('Lời nhắn','Message')}</label><textarea id="swPresetText" maxlength="600" rows="3">${esc(r.text)}</textarea>${mediaPanel62()}${presetOptions(r)}<div class="sw-preset-actions"><span id="swPresetError" class="sw-preset-error" role="status"></span><button type="button" id="swPresetSave" class="sw-primary">${tr('Gửi ngay','Send now')} ✦</button></div></form></div>`;
 const form=$('swPresetForm');form.noValidate=true;const attachment=bindMedia62(file,blob=>{if(blob){r.media=blob;r.mediaName=blob.name;r.mediaType=blob.type;r.mediaSize=blob.size;}else{delete r.media;delete r.mediaName;delete r.mediaType;delete r.mediaSize;} });cleanupMedia=()=>attachment.dispose();if(innerWidth>700){$('swPresetPreview').parentElement.append(main.querySelector('.sw-media-panel'));}bindNamePicker('swPresetName');$('swPresetTitle').oninput=e=>{$('swPreviewTitle').textContent=e.target.value.trim()||r.title;};$('swPresetColor').oninput=e=>{r.color=e.target.value;$('swPresetColorCode').textContent=r.color.toUpperCase();form.querySelector('.sw-gift-color-swatch').style.setProperty('--swatch-color',r.color);const v=$('swPresetPreview').querySelector('.sw-visual');v.style.setProperty('--gift-color',r.color);const cv=v.querySelector('canvas');if(cv){cv.dataset.color=r.color;paintedGiftCanvases.delete(cv);if(cv.closest('[data-gift-visible]')){previewGiftCanvases.add(cv);scheduleGiftPaint();}}const obj=v.querySelector('.sw-object');if(obj)obj.style.setProperty('--gift-color',r.color);};
 const submitPreset=e=>{e.preventDefault();e.stopPropagation();const save=$('swPresetSave');if(save.disabled)return;const name=$('swPresetName').value.trim(),title=$('swPresetTitle').value.trim()||r.title,text=$('swPresetText').value.trim(),pub=!!$('swPresetPublic')?.checked,err=$('swPresetError');err.textContent='';if(attachment.busy){err.textContent='Hãy dừng ghi âm hoặc quay video trước.';return;}if(r.kind==='wish'&&!text){err.textContent=tr('Hãy viết lời chúc.','Please write a wish.');return;}save.disabled=true;save.textContent=tr('Đang lưu…','Saving…');try{const item={...r,id:uid(),title,name,nameStyle:validNameStyle($('swPresetNameStyle').value),text,color:$('swPresetColor').value,placement:form.elements.swPresetPlacement.value,country:'',public:pub,state:pub?'pending':'private',created:now().toISOString()};const saved=put(item);finishGift(saved);}catch(error){console.error('Sunny gift submit:',error);err.textContent=tr('Chưa lưu được. Vui lòng thử lại.','Unable to save. Please try again.');save.disabled=false;save.textContent=tr('Gửi ngay','Send now')+' ✦';}};form.addEventListener('submit',submitPreset,true);$('swPresetSave').addEventListener('click',submitPreset);
}
function formView(k){if(k==='transfer'){if(giftTransferAvailable())return transferView();activeKind='';return sendView();}if(k.startsWith('preset:'))return templateView(k.slice(7));const v=types[k];if(!v){activeKind='';return sendView();}const evs=[['birth','Ngày con chào đời','The day you are born'],['1','Sinh nhật 1 tuổi','1st birthday'],['school','Ngày đầu đi học','First school day'],['18','Sinh nhật 18 tuổi','18th birthday'],['date','Ngày tự chọn','A special date']];main.innerHTML=back()+`<h3>${v[0]} ${typeName(k)}</h3><form id="swForm"><label for="swGiftTitle">Tên quà</label><input id="swGiftTitle" maxlength="80" value="${esc(shortKind(k))}"><label for="swName">${tr('Tên (tùy chọn)','Name (optional)')}</label><input id="swName" maxlength="60" placeholder="Ẩn danh">${namePicker('swName')}<label for="swText">${k==='letter'?tr('Lá thư của bạn','Your letter'):k==='signature'?tr('Một dòng chữ ký','Your signature text'):tr('Lời nhắn','Your message')}${['wish','letter'].includes(k)?' *':''}</label><textarea id="swText" maxlength="${k==='letter'?3000:600}" ${['wish','letter'].includes(k)?'required':''} placeholder="${tr('Gửi Sunny thân yêu...','Dear little Sunny...')}"></textarea>`+(k==='signature'?`<label>${tr('Hoặc ký bằng tay','Or draw your signature')}</label><div class="sw-signpad"><canvas id="swPad" aria-label="${tr('Khu vực ký tên','Signature pad')}"></canvas><span>${tr('Ký nhẹ bằng chuột hoặc ngón tay','Draw with your mouse or finger')}</span></div>${btn(tr('Xóa nét vẽ','Clear signature'),'clearpad')}`:'')+(k==='letter'?`<label for="swEvent">${tr('Khi nào Sunny được đọc?','When should Sunny read it?')}</label><select id="swEvent">${evs.map(([i,a,b])=>`<option value="${i}">${tr(a,b)}</option>`).join('')}</select><label for="swDate" id="swDateLabel" hidden>${tr('Ngày mở thư','Unlock date')}</label><input id="swDate" type="date" hidden>`:'')+mediaPanel62()+(k==='gift'||k==='creative'?`<label>${tr('Kiểu dáng và màu sắc','Shape and color')}</label><div class="sw-select-row"><select id="swShape">${[['gift','🎁 Hộp quà','Gift box'],['heart','♡ Trái tim','Heart'],['star','✦ Ngôi sao','Star'],['flower','❀ Hoa','Flower'],['moon','☾ Mặt trăng','Moon'],['butterfly','🦋 Bướm','Butterfly'],['rainbow','🌈 Cầu vồng','Rainbow'],['crystal','◇ Pha lê','Crystal']].map(([a,b,c])=>`<option value="${a}">${tr(b,c)}</option>`).join('')}</select><input id="swColor" type="color" value="#ffcba5" aria-label="${tr('Màu quà','Gift color')}"></div><label for="swPlacement">${tr('Đặt ở đâu?','Where to place it?')}</label><select id="swPlacement"><option value="ground">${tr('Mặt đất','Ground')}</option><option value="sky">${tr('Bầu trời','Sky')}</option><option value="water">${tr('Mặt nước','Water')}</option></select><div id="swGiftPreview" style="height:54px;display:grid;place-items:center;margin:7px 0"></div><p class="sw-muted" style="margin-top:6px">${tr('Quà ảo, không giao dịch tiền.','Virtual gift, no payment.')}</p>`:'')+(k!=='letter'?`<label class="sw-check sw-public-consent"><input id="swPublic" type="checkbox"><span>Cho phép mọi người xem quà sau khi được duyệt.</span></label>`:'')+`<div class="sw-row sw-form-actions"><span id="swFormError" role="status"></span><button class="sw-primary" id="swSave" type="button">${tr('Gửi cho Sunny','Send to Sunny')}</button></div></form>`;
 let drawing=false,hasInk=false;const attachment=bindMedia62();const pad=$('swPad');if(pad){pad.width=900;pad.height=270;const c=pad.getContext('2d');c.strokeStyle='#ffe3b4';c.lineWidth=5;c.lineCap=c.lineJoin='round';const xy=e=>{let r=pad.getBoundingClientRect();return[(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height];};pad.onpointerdown=e=>{e.preventDefault();drawing=true;hasInk=true;pad.setPointerCapture(e.pointerId);c.beginPath();c.moveTo(...xy(e));c.lineTo(...xy(e));c.stroke();};pad.onpointermove=e=>{if(drawing){c.lineTo(...xy(e));c.stroke();}};pad.onpointerup=pad.onpointercancel=()=>drawing=false;main.querySelector('[data-action=clearpad]').onclick=()=>{c.clearRect(0,0,pad.width,pad.height);hasInk=false;};}
 const event=$('swEvent');if(event)event.onchange=()=>{let yes=event.value==='date';$('swDate').hidden=$('swDateLabel').hidden=!yes;$('swDate').required=yes;};
 cleanupMedia=()=>attachment.dispose();
 if($('swGiftPreview')){const preview=$('swGiftPreview');preview.setAttribute('data-gift-anchor','');const drawGift=()=>{const shape=$('swShape').value;preview.style.setProperty('--gift-phase',-hashGift(shape));preview.innerHTML=giftMotionArt(shape,objectArt({kind:k,shape,color:$('swColor').value}));};$('swShape').addEventListener('change',drawGift);$('swColor').addEventListener('input',drawGift);drawGift();}
 const form=$('swForm');bindNamePicker('swName');form.noValidate=true;form.addEventListener('input',()=>{if($('swFormError'))$('swFormError').textContent='';});const submitForm=e=>{e.preventDefault();e.stopPropagation();const save=$('swSave');if(save.disabled)return;const media=attachment.media,err=$('swFormError'),name=$('swName').value.trim(),text=$('swText').value.trim();const fail=(a,b)=>{err.textContent=tr(a,b);};err.textContent='';if(['wish','letter'].includes(k)&&!text)return fail('Hãy viết một lời nhắn.','Please write a message.');if(k==='signature'&&!hasInk&&!text&&!name)return fail('Hãy thêm tên hoặc chữ ký.','Please leave a name or signature.');if(['voice','photo'].includes(k)&&!media)return fail('Hãy thêm tệp trước.','Please attach a file.');if(k==='letter'&&event.value==='date'&&!$('swDate').value)return fail('Hãy chọn ngày mở thư.','Choose an unlock date.');if(attachment.busy)return fail('Hãy dừng ghi âm hoặc quay video trước.','Stop recording first.');save.disabled=true;save.textContent=tr('Đang lưu…','Saving…');try{const pub=!!$('swPublic')?.checked,r={id:uid(),kind:k,title:$('swGiftTitle').value.trim()||shortKind(k),name,nameStyle:validNameStyle($('swNameStyle').value),text,country:$('swCountry')?.value||'',public:pub,state:pub?'pending':'private',created:now().toISOString()};if(k==='letter'){r.event=event.value;r.unlockDate=$('swDate').value||'';}if(k==='gift'||k==='creative'){r.shape=$('swShape').value;r.color=$('swColor').value;r.placement=$('swPlacement').value;}if(hasInk)r.signature=pad.toDataURL('image/png');if(media){r.media=media;r.mediaName=media.name;r.mediaType=media.type;r.mediaSize=media.size;}const saved=put(r);finishGift(saved);}catch(error){console.error('Sunny gift submit:',error);fail('Chưa lưu được. Vui lòng thử lại.','Unable to save. Please try again.');save.disabled=false;save.textContent=tr('Gửi cho Sunny','Send to Sunny');}};form.addEventListener('submit',submitForm,true);$('swSave').addEventListener('click',submitForm);

}
function isUnlocked(r){if(r.kind!=='letter')return true;let d=r.unlockDate;if(!d&&settings.birth&&['birth','1','18'].includes(r.event)){const birth=new Date(settings.birth+'T00:00:00');birth.setFullYear(birth.getFullYear()+(r.event==='birth'?0:Number(r.event)));d=birth.toISOString().slice(0,10);}if(!d&&r.event==='school')d=settings.school||'';return !!d&&new Date(d+'T00:00:00')<=now();}
const eventLabel=r=>r.event==='birth'?tr('Ngày chào đời','Birth day'):r.event==='1'?tr('Sinh nhật 1 tuổi','1st birthday'):r.event==='18'?tr('Sinh nhật 18 tuổi','18th birthday'):r.event==='school'?tr('Ngày đầu đi học','First school day'):r.unlockDate||tr('Chưa đặt ngày','Date not set');
function row(r){return `<button type="button" class="sw-record sw-click" data-id="${esc(r.id)}"><span class="sw-symbol">${types[r.kind][0]}</span><span class="sw-detail"><strong>${esc(r.name||tr('Một người bạn','A friend'))} · ${typeName(r.kind)}</strong><small>${r.state==='pending'?tr('Chờ duyệt','Pending · private preview'):r.state==='private'?tr('Riêng tư','Private'):tr('Đã duyệt','Approved · local preview')} · ${fmt(r.created)}</small></span><span class="sw-arrow">›</span></button>`;}
const shortNames={wish:['Lời chúc','Wish'],signature:['Chữ ký','Signature'],letter:['Lá thư','Letter'],voice:['Giọng nói','Voice'],photo:['Ảnh','Photo'],gift:['Hộp quà','Gift'],creative:['Sáng tạo','Creative']};
const shortKind=k=>tr(...(shortNames[k]||[k,k]));
const author=r=>String(r.name||'').trim()||'Ẩn danh';
const nameStyles=[['classic','Thanh lịch'],['script','Thư pháp'],['bold','Đậm hiện đại'],['gold','Ánh kim'],['rose','Hồng viết tay'],['rainbow','Cầu vồng'],['mono','Máy chữ'],['retro','Retro'],['pearl','Ngọc trai'],['neon','Neon tím'],['royal','Hoàng gia'],['soft','Dịu dàng'],['bubble','Tròn đáng yêu'],['ice','Băng tuyết'],['outline','Viền sáng'],['sunset','Hoàng hôn'],['hand','Nét tay'],['editorial','Tạp chí'],['mint','Ngọc lục bảo'],['condensed','Thanh mảnh'],['ribbon','Nơ hồng'],['cosmic','Vũ trụ'],['ink','Mực cổ điển'],['pixel','Kỹ thuật số']];
const validNameStyle=s=>nameStyles.some(v=>v[0]===s)?s:'classic';
const styledName=(r,cls='')=>`<span class="sw-name ${cls}" data-name-style="${validNameStyle(r.nameStyle)}">${esc(author(r))}</span>`;
function namePicker(id){return `<div class="sw-name-picker"><div class="sw-style-head"><span>Kiểu chữ tên</span><small class="sw-style-current-label">Thanh lịch</small></div><input type="hidden" id="${id}Style" value="classic"><div class="sw-name-grid" role="group" aria-label="Chọn kiểu chữ tên người gửi">${nameStyles.map(([key,label],i)=>`<button type="button" class="sw-name-option" data-name-choice="${key}" aria-pressed="${i===0}"><span class="sw-name" data-name-style="${key}">Ẩn danh</span><small>${label}</small></button>`).join('')}</div></div>`;}
function bindNamePicker(id){if(!document.getElementById("sw56Fonts")){const link=document.createElement("link");link.id="sw56Fonts";link.rel="stylesheet";link.href='https://fonts.googleapis.com/css2?family=Baloo+2:wght@400;800&family=Be+Vietnam+Pro:wght@400;900&family=Cormorant+Garamond:ital,wght@0,500;1,700&family=Lobster&family=Lora:ital,wght@0,500;1,500&family=Montserrat:wght@400;800&family=Nunito:ital,wght@0,800;1,300&family=Oswald:wght@400;700&family=Pacifico&family=Patrick+Hand&family=Playfair+Display:ital,wght@0,800;1,700&family=Quicksand:wght@700&family=Roboto+Mono:wght@500;800&display=swap';document.head.append(link);}const input=$(id),hidden=$(id+'Style');if(!input||!hidden)return;const picker=hidden.closest('.sw-name-picker');const refresh=()=>{const name=input.value.trim()||'Ẩn danh';picker.querySelectorAll('.sw-name').forEach(x=>x.textContent=name);picker.querySelector('.sw-style-current-label').textContent=nameStyles.find(v=>v[0]===hidden.value)?.[1]||'Thanh lịch';picker.querySelectorAll('[data-name-choice]').forEach(x=>{x.setAttribute('aria-pressed',String(x.dataset.nameChoice===hidden.value));x.title=name;});};picker.querySelectorAll('[data-name-choice]').forEach(b=>b.onclick=()=>{hidden.value=b.dataset.nameChoice;refresh();});input.addEventListener('input',refresh);refresh();}

const giftColor=r=>/^#[a-f0-9]{6}$/i.test(r.color||'')?r.color:({wish:'#ffdf9e',signature:'#ffc0df',letter:'#cbb9ff',voice:'#9edafc',photo:'#ffd2b3',gift:'#ffc49c',creative:'#f6b1d7'}[r.kind]||'#ffe0ad');
const shapeOf=r=>r.shape||({wish:'star',signature:'flower',letter:'letter',voice:'bubble',photo:'photo',gift:'gift',creative:'heart'}[r.kind]||'star');
function objectArt(r){const kind=shapeOf(r),base=(body)=>`<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`,gold='currentColor';const sv={sun:base(`<g class="sw-gift-sun-rays" stroke="${gold}" stroke-width="2.8" stroke-linecap="round">${Array.from({length:12},(_,i)=>`<path d="M24 3v6" transform="rotate(${i*30} 24 24)"/>`).join('')}</g><circle cx="24" cy="24" r="12" fill="${gold}" stroke="#fff0bd"/><circle cx="20" cy="20" r="3" fill="#fff9df" opacity=".65"/>`),lantern:base(`<path d="M19 8Q24 1 29 8" fill="none" stroke="#ffe8be" stroke-width="2"/><path d="M12 12Q24 7 36 12L39 31Q24 42 9 31Z" fill="${gold}" fill-opacity=".8" stroke="#fff2cd"/><path d="M16 12Q12 24 16 34M32 12Q36 24 32 34M24 10v28" fill="none" stroke="#ffedba" stroke-width="1.2"/><ellipse class="sw-gift-lantern-light" cx="24" cy="25" rx="6" ry="10" fill="#fff9da" opacity=".65"/><path d="M11 12h26M10 32q14 9 28 0" fill="none" stroke="#ffebbf" stroke-width="2.8"/>`),cloud:base(`<path d="M8 35C0 35-1 23 8 20 6 9 23 5 28 16 38 10 47 18 44 26 50 32 43 39 35 38H10Z" fill="${gold}" stroke="#f8f5ff" stroke-width="1.2"/><path d="M7 23q4-6 9-3M18 14q4-3 8 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`),file:base(`<path d="M10 3h18l10 10v29q0 3-3 3H13q-3 0-3-3Z" fill="${gold}" fill-opacity=".58" stroke="#ffe9fc" stroke-width="1.1"/><path d="M28 3v10h10" fill="none" stroke="#fff0fc" stroke-width="1.4"/><path d="m24 17 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#fff0d8"/>`),star:base(`<path fill="${gold}" d="M24 2Q26 20 46 24Q26 27 24 46Q20 27 2 24Q20 20 24 2Z"/><path fill="#fff8df" d="M24 12L27 22L36 24L26 26L24 35L22 26L12 24L22 22Z"/>`),gift:base(`<rect x="8" y="19" width="32" height="23" rx="3" fill="${gold}" fill-opacity=".82" stroke="#ffe9c6" stroke-opacity=".65"/><path d="M8 22h32M24 19v23" stroke="#fff4d0" stroke-width="3"/><rect x="5" y="14" width="38" height="9" rx="2" fill="${gold}" stroke="#fff3d3"/><path d="M24 14C3 17 10 1 18 6Q24 9 24 14C45 17 38 1 30 6Q24 9 24 14Z" fill="none" stroke="#fff1d3" stroke-width="2.8"/>`),heart:base(`<path d="M24 42C17 34 4 27 4 16 4 5 17 2 24 13 31 2 44 5 44 16 44 27 31 35 24 42Z" fill="${gold}" stroke="#fff5e4" stroke-opacity=".7"/><path d="M10 17Q8 9 17 9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`),flower:base(`<g fill="${gold}" fill-opacity=".83" stroke="#fff4e1" stroke-width=".6">${[0,60,120,180,240,300].map(a=>`<ellipse cx="24" cy="13" rx="7" ry="12" transform="rotate(${a} 24 24)"/>`).join('')}</g><circle cx="24" cy="24" r="6" fill="#fff0bf"/>`),moon:base(`<path d="M30 3C4 0-4 36 24 44 34 47 43 41 46 31 24 39 11 14 30 3Z" fill="${gold}"/><circle cx="34" cy="13" r="2" fill="#fff9df"/>`),crystal:base(`<path d="m24 2 18 16-18 28L6 18Z" fill="${gold}" fill-opacity=".65" stroke="#fff2ee" stroke-width="1"/><path d="m24 2 7 16-7 28-8-28Z M6 18h36" fill="none" stroke="#fff2ee" stroke-opacity=".8"/>`),letter:base(`<rect x="5" y="10" width="38" height="28" rx="4" fill="${gold}" fill-opacity=".7" stroke="#fff2e0"/><path d="m6 12 18 15 18-15" fill="none" stroke="#fff1df" stroke-width="1.6"/><path d="m24 25 4 4-4 4-4-4Z" fill="#ffdfab"/>`),bubble:base(`<circle cx="24" cy="24" r="20" fill="${gold}" fill-opacity=".12" stroke="${gold}" stroke-width="1.4"/><path d="M12 24v-2m6 8V18m6 15V15m6 14V19m6 7v-4" stroke="${gold}" stroke-width="2" stroke-linecap="round"/><path d="M10 17Q12 8 22 7" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`),photo:base(`<rect x="6" y="6" width="36" height="36" rx="5" fill="${gold}" fill-opacity=".3" stroke="#ffe5cf"/><circle cx="16" cy="17" r="5" fill="#ffe4af"/><path d="m8 37 11-13 7 7 6-12 8 18Z" fill="${gold}"/>`),butterfly:base(`<path class="sw-gift-wings" d="M24 26C8-3-7 8 7 26 14 34 18 32 24 26 4 30 13 48 24 33 35 48 44 30 24 26 30 32 34 34 41 26 55 8 40-3 24 26Z" fill="${gold}" fill-opacity=".84" stroke="#fff3e6"/><path d="M24 20v18" stroke="#fff3e6" stroke-width="2"/>`),rainbow:base(`<g fill="none" stroke-linecap="round" stroke-width="3.3">${['#ffacbf','#ffd1a1','#ffe5a0','#bce9a9','#b2dafe','#d0b7ff'].map((c,i)=>`<path d="M${4+i*3.4} 33a${20-i*3.4} ${20-i*3.4} 0 0 1 ${40-i*6.8} 0" stroke="${c}"/>`).join('')}</g>`) };return `<span class="sw-object" style="--gift-color:${giftColor(r)}">${Object.hasOwn(sv,kind)?sv[kind]:sv.star}</span>`;}
function giftCard(r){const sealed=!isUnlocked(r);return `<button type="button" class="sw-giftcard" data-id="${esc(r.id)}">${visual49(r,'sw-cardart')}<span class="sw-cardbody"><strong class="sw-gift-title">${esc(giftTitle(r))}</strong><span class="sw-card-meta">${styledName(r,'sw-card-author')}<time class="sw-gift-date">${esc(fmt(r.created))}</time></span><span class="sw-cardtext">${sealed?tr('Thư niêm phong','Sealed letter'):esc(r.text||tr('Dành tặng Sunny','For Sunny'))}</span></span></button>`;}
function gallery(){const list=all();return list.length?list.map(giftCard).join(''):`<p class="sw-list-empty">Chưa có món quà nào.</p>`;}
function explore(){const count=all().length;main.innerHTML=`<div class="sw-collection-head"><div><h3>Những món quà Sunny nhận được</h3><small class="sw-count">${count} món quà</small></div></div><div id="swRecords" class="sw-gallery">${initialized?gallery():'<p class="sw-muted">Đang tải quà của Sunny…</p>'}</div>`;}


function detail(id){const r=all().find(v=>v.id===id);if(!r){activeId='';return render();}const sealed=!isUnlocked(r),media=r.media&&!sealed?assetURL(r.media):'';main.innerHTML=`<div class="sw-detail-layout sw-gift-detail"><div><div class="sw-detail-visual">${visual49(r,'',true)}</div>${media&&audioMedia(r)?`<audio controls preload="metadata" src="${esc(media)}"></audio>`:media&&videoMedia(r)?`<video controls playsinline preload="metadata" src="${esc(media)}"></video>`:''}</div><div class="sw-gift-detail-text"><h3 class="sw-gift-title">${esc(giftTitle(r))}</h3><div class="sw-detail-sender">${styledName(r,'sw-detail-author')}</div><p class="sw-muted sw-gift-date">${esc(fmt(r.created))}</p><p class="sw-detail-copy">${sealed?tr('Lá thư đang được niêm phong.','This letter is sealed.'):esc(r.text||tr('Dành tặng Sunny.','For Sunny.'))}</p>${!sealed&&imageMedia(r)&&signatureURL(r.signature)?`<img class="sw-full-signature" src="${esc(signatureURL(r.signature))}" alt="Chữ ký">`:''}</div></div>`;}

const cardArt='./assets/images/share-art.jpg';
function shareView(){main.innerHTML=`<div class="sw-share-head"><h3>Gửi lời chúc đến Sunny</h3><p>Tạo một tấm thiệp để gửi hoặc chia sẻ cùng bạn bè.</p></div><div class="sw-card-preview"><span class="sw-card-spark" aria-hidden="true">✧</span><div class="sw-card-title">Dear Sunny</div><p>Gửi con những điều đẹp nhất</p><div class="sw-card-art-space" aria-hidden="true"></div><p id="swCardPreview" class="sw-card-wish">Mong mọi điều dịu dàng nhất sẽ đến với con.</p></div><label for="swCardText">Lời chúc của bạn</label><textarea id="swCardText" maxlength="420" rows="5">Mong mọi điều dịu dàng nhất sẽ đến với con.</textarea><div class="sw-share-actions">${btn('Lưu thiệp','card','sw-primary')}${btn('Chia sẻ liên kết','sharelink')}</div>`;main.querySelector('.sw-card-preview').style.setProperty('--card-art',`url(${cardArt})`);$('swCardText').oninput=e=>$('swCardPreview').textContent=e.target.value;}

function sceneNotice(text,success=false){const n=$('swSceneNotice');n.textContent=text;n.dataset.success=String(success);n.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{n.hidden=true;delete n.dataset.success;},success?4500:3300);}
function finishGift(item){latestGiftId=item.id;draftImport=null;tab='explore';activeKind=activeId='';collectionFilter='all';setScene(true,false);close();sceneNotice('✓ Đã gửi quà!',true);const mark=sceneGiftMarks.get(item.id)||appendMark(item);if(mark){mark.classList.add('just-added');const depthOrder=mark.style.zIndex;mark.style.zIndex='80';const halo=document.createElement('span');halo.className='sw-arrival-glow';halo.setAttribute('aria-hidden','true');mark.append(halo);setTimeout(()=>{halo.remove();mark.classList.remove('just-added');mark.style.zIndex=depthOrder;},2300);}window.SunnyAngelChat?.say?.('Cảm ơn bạn đã gửi yêu thương cho Sunny! ✨');document.dispatchEvent(new CustomEvent('sunny:memory-saved',{detail:{kind:item.kind,id:item.id,layout:item.layout}}));}
let peekURLs=[];function clearPeekMedia(){for(const media of $('swPeekContent').querySelectorAll('audio,video'))media.pause();peekURLs.forEach(u=>URL.revokeObjectURL(u));peekURLs=[];$('swPeekContent').textContent='';}function hidePeek(){clearTimeout(peekTimer);clearTimeout(peekOpenTimer);hoveredGift=null;const old=marks.querySelector('.sw-mark[aria-expanded=true]');if(old)old.setAttribute('aria-expanded','false');const box=$('swPeek');box.hidden=true;delete box.dataset.mode;clearPeekMedia();peekId='';peekPinned=false;}
function setScene(on,announce=true){sceneOn=!!on;marks.classList.toggle('scene-on',sceneOn);$('swEye').setAttribute('aria-pressed',String(sceneOn));const label=sceneOn?tr('Ẩn quà trong không gian','Hide gifts'):tr('Hiện quà trong không gian','Show gifts');$('swEye').title=label;$('swEye').setAttribute('aria-label',label);if(!on)hidePeek();refreshGiftMotion();if(on&&announce)sceneNotice(matchMedia('(hover: hover) and (pointer: fine)').matches?'Rê chuột để xem nhanh, bấm để mở chi tiết.':'Chạm vào quà để xem chi tiết.');}
// Spatial gifts: genuine local 3D geometry projected into the existing cinematic scene.
// The lake itself is a layered 2.5D illustration; the gifts have independent depth, light and contact.
function zone(r){if(shapeOf(r)==='gift'&&!r.placement)return 'water';return r.placement||({gift:'water',creative:'ground',letter:'ground',signature:'water',photo:'water',voice:'sky',wish:'sky'}[r.kind]||'sky');}
const sceneGiftMarks=new Map();const giftReducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const hashGift=id=>{let h=2166136261;for(const ch of String(id))h=Math.imul(h^ch.charCodeAt(0),16777619);return (h>>>0)/4294967296;};
const clamp48=(v,a,b)=>Math.max(a,Math.min(b,v));
function color48(hex,f){const a=hex.match(/[a-f\d]{2}/gi)||['ff','dd','aa'];return `rgb(${a.map(v=>Math.round(clamp48(parseInt(v,16)*f+(f>1?(f-1)*30:0),0,255))).join(',')})`;}
function meshGift(kind){let faces=[];const face=(pts,mat='body')=>faces.push({pts,mat});
 function cube(x,y,z,w,h,d,mat='body'){const p=[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]];[[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[4,5,1,0],[3,2,6,7]].forEach(ix=>face(ix.map(i=>p[i]),mat));}
 if(kind==='gift'){
  cube(-.60,-.26,-.51,1.2,.87,1.02);cube(-.67,-.43,-.58,1.34,.19,1.16,'lid');
  // Ribbon wraps all six surfaces, including the top of the lid.
  cube(-.115,-.446,-.594,.23,1.076,.018,'ribbon');cube(-.115,-.446,.576,.23,1.076,.018,'ribbon');cube(-.684,-.446,-.115,.018,1.076,.23,'ribbon');cube(.666,-.446,-.115,.018,1.076,.23,'ribbon');cube(-.117,-.452,-.58,.234,.016,1.16,'ribbon');cube(-.67,-.453,-.116,1.34,.016,.232,'ribbon');
  // Two satin bow loops, each modelled as a curved ribbon strip.
  for(const side of [-1,1]){for(let j=0;j<18;j++){const pt=(a,edge)=>{let u=Math.PI*2*a;return [side*(.035+.49*(1-Math.cos(u))/2),-.47-.26*Math.sin(u/2)-.13*Math.sin(u),.12*Math.sin(u)+edge*.09];};face([pt(j/18,-1),pt((j+1)/18,-1),pt((j+1)/18,1),pt(j/18,1)],'bow');}}
  cube(-.10,-.57,-.10,.2,.13,.2,'ribbon');
 }else{
  const outline=[];let count=10;if(kind==='star'){for(let i=0;i<count;i++){let a=-Math.PI/2+i*2*Math.PI/count,rad=i%2?.37:.90;outline.push([Math.cos(a)*rad,Math.sin(a)*rad]);}}
  else if(kind==='heart'){count=28;for(let i=0;i<count;i++){let t=i*2*Math.PI/count;outline.push([.053*16*Math.sin(t)**3,-.053*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))+.08]);}}
  else if(kind==='crystal'){outline.push([0,-.90],[.53,-.28],[.43,.42],[0,.85],[-.43,.42],[-.53,-.28]);count=outline.length;}
  else return null;
  const depth=kind==='crystal'?.28:.19,front=[0,0,depth*1.65],back=[0,0,-depth*1.65];for(let i=0;i<count;i++){let a=outline[i],b=outline[(i+1)%count];face([front,[...a,depth*.48],[...b,depth*.48]],i%2?'facet':'body');face([back,[...b,-depth*.48],[...a,-depth*.48]],'side');face([[...a,-depth*.48],[...b,-depth*.48],[...b,depth*.48],[...a,depth*.48]],'side');}
 }
 return faces;
}
const geometry48={gift:meshGift('gift'),star:meshGift('star'),heart:meshGift('heart'),crystal:meshGift('crystal')};
// Static meshes are painted once. Only visible crystals need new Canvas shading.
const previewGiftCanvases=new Set(),sceneGiftCanvases=new Set();
const paintedGiftCanvases=new WeakSet(),crystalClocks=new WeakMap();
let activeGiftCanvases=null,giftPaintFrame=0,giftLastPaint=0;
const giftPaintInterval=1000/24;
const giftVisibility=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!target.isConnected)continue;
  const inScene=marks.contains(target);
  if(!inScene&&!world.classList.contains('open'))continue;
  const visible=isIntersecting;
  target.toggleAttribute('data-gift-visible',visible);
  const canvas=target.querySelector('canvas[data-gift-mesh]');
  if(!canvas)continue;
  const queue=inScene?sceneGiftCanvases:previewGiftCanvases;
  if(visible&&(!paintedGiftCanvases.has(canvas)||canvas.dataset.giftMesh==='crystal'))queue.add(canvas);
  if(!visible){
   queue.delete(canvas);
   const clock=crystalClocks.get(canvas);
   if(clock)clock.last=null;
  }
 }
 scheduleGiftPaint();
});
function clearGiftArt(root){
 root.querySelectorAll('[data-gift-anchor]').forEach(anchor=>{
  giftVisibility.unobserve(anchor);
  anchor.removeAttribute('data-gift-visible');
 });
 (root===marks?sceneGiftCanvases:previewGiftCanvases).clear();
}
function refreshGiftMotion(){
 const previewVisible=!document.hidden&&world.classList.contains('open');
 const sceneVisible=!document.hidden&&!previewVisible&&sceneOn&&document.body.classList.contains('story-done')&&!document.body.classList.contains('prologue-active');
 world.toggleAttribute('data-gift-playing',previewVisible);
 marks.toggleAttribute('data-gift-playing',sceneVisible);
 const queue=previewVisible?previewGiftCanvases:sceneVisible?sceneGiftCanvases:null;
 if(queue!==activeGiftCanvases){
  for(const canvas of activeGiftCanvases||[]){
   const clock=crystalClocks.get(canvas);
   if(clock)clock.last=null;
  }
  activeGiftCanvases=queue;
  giftLastPaint=0;
 }
 scheduleGiftPaint();
}
function scheduleGiftPaint(){
 if(activeGiftCanvases?.size){
  if(!giftPaintFrame)giftPaintFrame=requestAnimationFrame(paintGiftCanvases);
 }else if(giftPaintFrame){
  cancelAnimationFrame(giftPaintFrame);
  giftPaintFrame=0;
 }
}
function paintGiftCanvases(t){
 giftPaintFrame=0;
 if(t-giftLastPaint>=giftPaintInterval){
  giftLastPaint=t-(t-giftLastPaint)%giftPaintInterval;
  const count=Math.min(activeGiftCanvases.size,8);
  const batch=activeGiftCanvases.values();
  for(let i=0;i<count;i++){
   const canvas=batch.next().value;
   activeGiftCanvases.delete(canvas);
   let turn=null;
   if(canvas.dataset.giftMesh==='crystal'&&!giftReducedMotion.matches){
    let clock=crystalClocks.get(canvas);
    if(!clock){clock={last:null,elapsed:0};crystalClocks.set(canvas,clock);}
    if(clock.last!==null)clock.elapsed+=Math.min(t-clock.last,120);
    clock.last=t;
    turn=clock.elapsed*.001+Number(canvas.dataset.phase)*Math.PI*2;
    activeGiftCanvases.add(canvas);
   }
   drawVolume(canvas,turn);
   paintedGiftCanvases.add(canvas);
  }
 }
 scheduleGiftPaint();
}
function drawVolume(cv,turn){
 const ctx=cv.getContext('2d');if(!ctx)return;
 const n=cv.width,kind=cv.dataset.giftMesh,mesh=geometry48[kind],color=cv.dataset.color;
 ctx.clearRect(0,0,n,n);
 const yaw=kind==='gift'?.6:turn===null?.25:.25+.54*Math.sin(turn*.94);
 const pitch=kind==='gift'?-.38:turn===null?.06:.06+.13*Math.sin(turn*.94);
 const co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 function rotate([x,y,z]){const X=x*co+z*si,Z=z*co-x*si;return [X,y*cp-Z*sp,y*sp+Z*cp];}
 const scale=n*(kind==='gift'?.35:.42),project=p=>{let k=4/(4-p[2]);return [n*.5+p[0]*k*scale,n*(kind==='gift'?.45:.5)+p[1]*k*scale];};
 const fs=mesh.map(f=>({mat:f.mat,pts:f.pts.map(rotate)})).sort((a,b)=>a.pts.reduce((s,p)=>s+p[2],0)/a.pts.length-b.pts.reduce((s,p)=>s+p[2],0)/b.pts.length);
 for(const f of fs){let [a,b,c]=f.pts,u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);let nn=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...nn)||1;let light=.58+.49*Math.abs((nn[0]*-.45+nn[1]*-.66+nn[2]*.68)/l);if(kind==='star')light*=1.32;if(f.mat==='facet')light*=1.15;if(f.mat==='side')light*=.69;if(f.mat==='lid')light*=1.10;let base=f.mat==='ribbon'||f.mat==='bow'?'#ffe9bd':color;const pp=f.pts.map(project);let g=ctx.createLinearGradient(pp[0][0],Math.min(...pp.map(p=>p[1])),pp[0][0]+.1,Math.max(...pp.map(p=>p[1]))+.1);g.addColorStop(0,color48(base,light*1.12));g.addColorStop(1,color48(base,light*.79));ctx.beginPath();pp.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=color48(base,light*.93);ctx.lineWidth=.55;ctx.stroke();}
 // Soft specular halo makes the gift pick up the warm light of the surrounding lotus.
 if(kind==='star'||kind==='crystal'){const gl=ctx.createRadialGradient(n*.48,n*.4,0,n*.48,n*.4,n*.22);gl.addColorStop(0,'#fff8da88');gl.addColorStop(1,'#fff8da00');ctx.fillStyle=gl;ctx.fillRect(0,0,n,n);}
 const ref=cv.closest('.sw-mark')?.querySelector('.sw-reflection canvas');
 if(ref){const rc=ref.getContext('2d');rc.clearRect(0,0,n,n);rc.drawImage(cv,0,0);}
}
function safeSlots(z,mobile){
 // All lanes are outside the protected mother/baby area. Water slots are on the lower lake, not on the lotus.
 if(mobile){if(z==='sky')return [[.085,.18,.20],[.92,.23,.42],[.075,.29,.64],[.09,.38,.32],[.91,.13,.15],[.08,.10,.1]];
 return [[.085,.86,.94],[.915,.806,.48],[.085,.78,.39],[.915,.875,.86],[.085,.91,1],[.915,.93,1]];}
 if(z==='sky')return [[.69,.14,.15],[.79,.22,.35],[.89,.37,.52],[.69,.30,.39],[.88,.10,.12],[.80,.08,.10],[.93,.43,.65],[.76,.36,.44],[.08,.43,.44],[.21,.44,.5]];
 return z==='ground'?[[.075,.815,.76],[.19,.85,.94],[.28,.80,.65],[.92,.745,.48],[.83,.752,.50],[.12,.74,.36],[.21,.76,.50],[.035,.86,1]]:[[.105,.787,.55],[.26,.835,.89],[.035,.76,.40],[.17,.868,1],[.92,.75,.52],[.83,.751,.52],[.23,.746,.35],[.065,.87,1]];
}
// Layout is expressed in normalized viewport coordinates; size is CSS pixels at reference viewport.
function validLayout(v){return v?.version===1&&['desktop','mobile'].every(k=>{const a=v[k];return a&&Number.isFinite(a.x)&&a.x>=0&&a.x<=1&&Number.isFinite(a.y)&&a.y>=0&&a.y<=1&&Number.isFinite(a.size)&&a.size>=12&&a.size<=120&&Number.isFinite(a.depth)&&a.depth>=0&&a.depth<=1;});}
function makeLayout(r,list){const z=zone(r)==='sky'?'sky':'water',shape=shapeOf(r),base=z==='sky'?(shape==='star'?37:43):(shape==='gift'?66:48),out={version:1};for(const mobile of [false,true]){const key=mobile?'mobile':'desktop',slots=safeSlots(z,mobile),occupied=list.filter(v=>v.id!==r.id&&(zone(v)==='sky'?'sky':'water')===z&&validLayout(v.layout)).map(v=>v.layout[key]);let best=null,score=-Infinity;for(let i=0;i<slots.length*4;i++){const a=slots[i%slots.length],layer=Math.floor(i/slots.length),x=a[0]+(a[0]<.5?-.006:.006)*layer,y=a[1]-.009*layer,depth=clamp48(a[2]+layer*.04,0,1),size=(mobile?(z==='sky'?.81:.64):1)*base*(.61+.53*depth)*Math.max(.72,1-layer*.07);let c={x:clamp48(x,.025,.975),y:clamp48(y,.06,.94),size:+size.toFixed(2),depth:+depth.toFixed(3)};let d=occupied.length?Math.min(...occupied.map(p=>Math.hypot((p.x-c.x)*(mobile?390:1366),(p.y-c.y)*(mobile?844:768))-(p.size+c.size)*.58)):1000;d-=i*.001+layer*5;if(d>score){score=d;best=c;}}out[key]=best;}return out;}
function layoutAt(r,mobile){if(!validLayout(r.layout))r.layout=makeLayout(r,records);const a=r.layout[mobile?'mobile':'desktop'],scale=clamp48(Math.min(innerWidth,innerHeight)/(mobile?390:768),.78,1.20),sz=mobile&&innerHeight>innerWidth&&zone(r)!=='sky'?Math.min(43,a.size*scale):a.size*scale,m=sz*.5+(mobile?7:12),water=zone(r)!=='sky';let x=clamp48(a.x*innerWidth,m,innerWidth-m),y=clamp48(a.y*innerHeight,m,innerHeight-m-(water?sz*.42:0));if(mobile&&innerHeight>innerWidth&&water){const edge=m+1;x=a.x<.5?edge:innerWidth-edge;y=Math.min(y,innerHeight-66-sz*.16);}return {x,y,sz,depth:a.depth};}
function updateMarks(){
 hidePeek();clearGiftArt(marks);sceneURLs.forEach(u=>URL.revokeObjectURL(u));sceneURLs=[];
 sceneGiftMarks.clear();marks.replaceChildren();
 const grouped={sky:[],ground:[],water:[]};
 displayRecords().forEach(r=>(grouped[zone(r)]||grouped.sky).push(r));
 const mobile=innerWidth<=700;
 for(const [z,list] of [['sky',grouped.sky],['water',[...grouped.water,...grouped.ground]]]){
  for(const r of list)appendMark(r,z,mobile);
 }
 marks.dataset.spatialCount=String(sceneGiftMarks.size);
 scheduleGiftPaint();
}
function appendMark(r,z=zone(r)==='sky'?'sky':'water',mobile=innerWidth<=700){
 const phase=hashGift(r.id),shape=shapeOf(r),water=z!=='sky',{x,y,sz,depth}=layoutAt(r,mobile),color=giftColor(r);
 let pic='';
 if(['photo','creative','gift'].includes(r.kind)&&imageMedia(r)){
  if(r.media instanceof Blob){pic=URL.createObjectURL(r.media);sceneURLs.push(pic);}
  else pic=attachmentURL(r.media);
 }
 const b=document.createElement('button');
 b.type='button';
 b.className=`sw-mark ${z} ${r.kind}${pic?' photo':''}${shape==='star'?' starfield':''}`;
 b.dataset.id=r.id;b.dataset.shape=shape;b.setAttribute('data-gift-anchor','');
 b.setAttribute('aria-label',giftTitle(r)+' - '+author(r));b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','sunnyWorld');b.setAttribute('aria-haspopup','dialog');
 b.style.cssText=`--size:${sz}px;--x:${x}px;--y:${y}px;--gift-color:${color};--gift-phase:${-phase};--surface:${shape==='gift'?'82%':'91%'};z-index:${Math.round(1+depth*20)};`;
 const mesh=!pic&&Object.hasOwn(geometry48,shape);
 const art=pic?`<span class="sw-object"><img src="${esc(pic)}" alt=""></span>`:mesh?'':objectArt(r);
 const reflection=water?`<span class="sw-water-shadow"></span><span class="sw-ripple"></span><span class="sw-reflection" aria-hidden="true">${mesh?'<canvas></canvas>':art}</span>`:'<span class="sw-aura"></span>';
 const resolution=Math.max(64,Math.min(180,Math.round(sz*Math.min(devicePixelRatio||1,2)*1.5)));
 const face=mesh?`<canvas class="sw-volume" width="${resolution}" height="${resolution}" data-gift-mesh="${shape}" data-color="${color}" data-phase="${phase}" aria-hidden="true"></canvas>`:`<span class="sw-shape">${art}</span>`;
 b.innerHTML=reflection+`<span class="sw-motion">${giftMotionArt(pic?'photo':shape,face)}</span>`+styledName(r,'sw-world-name');
 const ref=b.querySelector('.sw-reflection canvas');
 if(ref)ref.width=ref.height=resolution;
 marks.append(b);
 sceneGiftMarks.set(r.id,b);
 marks.dataset.spatialCount=String(sceneGiftMarks.size);
 giftVisibility.observe(b);
 return b;
}
function peekAsset(v){if(v instanceof Blob){const u=URL.createObjectURL(v);peekURLs.push(u);return u;}return attachmentURL(v);}
function showPeek(id,anchor,pinned=false){
 if(!sceneOn||!anchor?.isConnected||world.classList.contains('open')||!document.body.classList.contains('story-done')||document.body.classList.contains('prologue-active'))return;
 const r=all().find(v=>v.id===id);if(!r)return;clearTimeout(peekTimer);clearTimeout(peekOpenTimer);
 const box=$('swPeek');if(peekId===id&&!box.hidden)return;
 const old=marks.querySelector('.sw-mark[aria-expanded=true]');if(old)old.setAttribute('aria-expanded','false');anchor.setAttribute('aria-expanded','true');clearPeekMedia();peekId=id;peekPinned=false;box.dataset.mode='hover';
 const sealed=!isUnlocked(r),content=$('swPeekContent'),msg=sealed?'Lá thư đang niêm phong.':String(r.text||'Dành tặng Sunny.'),chars=Array.from(msg),short=chars.length>76?chars.slice(0,76).join('').trimEnd()+'…':msg;
 content.innerHTML=`${styledName(r,'sw-peek-author')}<small class="sw-peek-title">${esc(giftTitle(r))}</small><p class="sw-peek-text">${esc(short)}</p>`;
 if(!sealed){const src=imageMedia(r)?peekAsset(r.media):signatureURL(r.signature);if(src){const img=document.createElement('img');img.src=src;img.alt=imageMedia(r)?'Ảnh kỷ niệm':'Chữ ký';img.className='sw-peek-thumb';content.append(img);}const items=[];if(r.signature)items.push('Chữ ký');if(imageMedia(r))items.push('Ảnh');else if(audioMedia(r))items.push('Lời chúc âm thanh');else if(videoMedia(r))items.push('Video');else if(r.media)items.push('Tệp đính kèm');if(items.length){const meta=document.createElement('small');meta.className='sw-peek-meta';meta.textContent=items.join(' · ');content.append(meta);}}
 box.hidden=false;const text=content.querySelector('.sw-peek-text'),more=$('swPeekMore');more.hidden=false;more.textContent=chars.length>76||text.scrollHeight>text.clientHeight+1?'Xem thêm ›':'Xem chi tiết ›';
 const ar=anchor.getBoundingClientRect(),bw=box.offsetWidth,bh=box.offsetHeight;box.style.left=clamp48(ar.left+ar.width/2-bw/2,10,innerWidth-bw-10)+'px';box.style.top=clamp48(ar.top-bh-13>8?ar.top-bh-13:ar.bottom+8,8,innerHeight-bh-8)+'px';
}
function updateWorld(){const h=now().getHours(),season=settings.season==='auto'?['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][now().getMonth()]:settings.season;const tint=$('sunnyWorldTint');tint.dataset.light=settings.lighting==='auto'?(h<5||h>=20?'night':h<8?'dawn':h>=17?'dusk':'day'):settings.lighting;tint.dataset.season=season;tint.style.boxShadow=season==='winter'?'inset 0 0 100px #8e9feb12':season==='summer'?'inset 0 0 100px #ffe2a415':season==='autumn'?'inset 0 0 100px #ffab8619':'inset 0 0 100px #f4a8e419';}
function celebrate(){let b=$('sunnyBirthday');b.innerHTML=Array.from({length:25},(_,i)=>`<span style="left:${(i*29)%100}%;animation-delay:${(i*0.61)%4}s;animation-duration:${4+(i%5)*.45}s">${['✦','❀','✧','♡'][i%4]}</span>`).join('');b.hidden=false;clearTimeout(celebrateTimer);celebrateTimer=setTimeout(()=>{b.hidden=true;b.innerHTML='';},12000);window.SunnyAngelChat?.say?.(tr('Chúc mừng sinh nhật, mặt trời bé nhỏ! ✨','Happy birthday, little sunshine! ✨'));}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);}
async function card(){
 const wish=$('swCardText').value.trim(),c=document.createElement('canvas'),ctx=c.getContext('2d'),img=new Image();img.src=cardArt;await img.decode();
 // Wrap every paragraph, including long words, without dropping any text.
 const width=1200,font=26,lineHeight=34;ctx.font=font+'px sans-serif';let lines=[];
 for(const paragraph of wish.split(/\r?\n/)){let line='';for(const word of paragraph.split(/[^\S\r\n]+/).filter(Boolean)){const candidate=line?line+' '+word:word;if(ctx.measureText(candidate).width<=1000){line=candidate;continue;}if(line){lines.push(line);line='';}for(const char of word){if(line&&ctx.measureText(line+char).width>1000){lines.push(line);line='';}line+=char;}}lines.push(line);}
 const height=Math.max(800,636+lines.length*lineHeight+70),scale=Math.min(1,4096/height);c.width=Math.round(width*scale);c.height=Math.round(height*scale);ctx.scale(scale,scale);
 ctx.fillStyle='#1c142d';ctx.fillRect(0,0,width,height);ctx.drawImage(img,0,0,width,img.height*width/img.width);
 const g=ctx.createLinearGradient(0,480,0,646);g.addColorStop(0,'#1c142d00');g.addColorStop(1,'#1c142d');ctx.fillStyle=g;ctx.fillRect(0,480,width,166);ctx.fillStyle='#1c142d';ctx.fillRect(0,646,width,height-646);
 ctx.textAlign='center';ctx.shadowColor='#190d23';ctx.shadowBlur=12;ctx.fillStyle='#ffe5b6';ctx.font='italic 66px Georgia';ctx.fillText('Dear Sunny',600,105);ctx.font='24px sans-serif';ctx.fillText('Gửi con những điều đẹp nhất',600,143);
 ctx.font=font+'px sans-serif';ctx.fillStyle='#fff1e4';const start=Math.max(646,(height-55-636-lines.length*lineHeight)/2+646);lines.forEach((l,i)=>ctx.fillText(l,600,start+i*lineHeight,1000));
 ctx.shadowBlur=0;ctx.font='16px sans-serif';ctx.fillStyle='#e6ccdf';ctx.fillText('SUNNY’S LITTLE UNIVERSE',600,height-25);c.toBlob(b=>{if(b)download(b,'sunny-love-card.png');},'image/png');
}
async function exportAll(){const blobToData=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b);});const exported=[];for(let r of records.filter(r=>!r.sample)){let x={...r};if(r.media instanceof Blob)x.media=await blobToData(r.media);exported.push(x);}download(new Blob([JSON.stringify({version:1,exportedAt:now().toISOString(),settings,records:exported},null,2)],{type:'application/json'}),'sunny-memories-backup.json');toast('Đã tạo bản sao. Giữ tệp ở nơi riêng tư.','Backup created. Keep it somewhere private.');}
entry.onclick=()=>{collectionFilter='all';open('send');};$('swEye').onclick=()=>setScene(!sceneOn);$('swPeekClose').onclick=hidePeek;$('swPeekMore').onclick=()=>openGiftDetail(peekId);window.addEventListener('resize',updateMarks,{passive:true});$('swClose').onclick=close;
$('swResize').onclick=({currentTarget:button})=>{
 const expanded=world.classList.toggle('expanded');
 const label=expanded?'Thu nhỏ hộp thoại':'Mở rộng hộp thoại';
 button.setAttribute('aria-label',label);button.title=label;
};
world.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const t=b.dataset.tab,k=b.dataset.kind,id=b.dataset.id,a=b.dataset.action;if(t){tab=t;activeKind=activeId='';render();return;}if(k){activeKind=k;render();return;}if(id){activeId=id;render();return;}if(!a)return;try{if(a==='back'){activeKind=activeId='';render();}else if(a==='send'||a==='explore'){tab=a;activeKind=activeId='';render();}else if(a==='clearfilter'){collectionFilter='all';render();}else if(a==='scene'){close();setScene(true,false);}else if(a==='close')close();else if(a==='birthday'){close();celebrate();}else if(a==='card')await card();else if(a==='sharelink'){if(!/^https?:$/.test(location.protocol))return toast('Cần triển khai website trước khi chia sẻ liên kết.','Deploy the website before sharing its URL.');if(navigator.share)await navigator.share({title:'Welcome, Sunny!',url:location.href});else if(navigator.clipboard)await navigator.clipboard.writeText(location.href),toast('Đã sao chép liên kết.','Link copied.');else toast('Hãy sao chép địa chỉ từ thanh trình duyệt.','Copy the address from your browser.');}}catch(err){if(err.name!=='AbortError')toast(err.message||tr('Có lỗi xảy ra.','Something went wrong.'));}});
// Hover is transient; clicking any gift opens its full detail.
const peekBox=$('swPeek');
function openGiftDetail(id,anchor){if(!id||!all().some(r=>r.id===id))return;hidePeek();open('explore');if(!world.classList.contains('open'))return;if(anchor)previousFocus=anchor;activeId=id;render();$('swClose').focus({preventScroll:true});}
function leavePeekSoon(){clearTimeout(peekTimer);peekTimer=setTimeout(()=>{if(!peekPinned&&!hoveredGift&&!peekBox.matches(':hover'))hidePeek();},220);}
marks.addEventListener('pointerover',e=>{const b=e.target.closest('.sw-mark');if(!b||e.pointerType!=='mouse'||b.contains(e.relatedTarget))return;clearTimeout(peekTimer);clearTimeout(peekOpenTimer);if(peekId&&peekId!==b.dataset.id)hidePeek();hoveredGift=b;peekOpenTimer=setTimeout(()=>{if(hoveredGift===b&&b.matches(':hover'))showPeek(b.dataset.id,b,false);},95);});
marks.addEventListener('pointerout',e=>{const b=e.target.closest('.sw-mark');if(!b||e.pointerType!=='mouse'||b.contains(e.relatedTarget))return;clearTimeout(peekOpenTimer);if(hoveredGift===b)hoveredGift=null;if(peekId===b.dataset.id&&!peekPinned&&!e.relatedTarget?.closest?.('#swPeek'))leavePeekSoon();});
peekBox.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')clearTimeout(peekTimer);});
peekBox.addEventListener('pointerleave',e=>{if(!peekPinned&&e.pointerType==='mouse'&&!e.relatedTarget?.closest?.('#sunnyWorldMarks .sw-mark'))leavePeekSoon();});
marks.addEventListener('pointerdown',e=>{lastGiftPointer=e.pointerType||'mouse';});
marks.addEventListener('click',e=>{const b=e.target.closest('.sw-mark');if(!b)return;e.stopPropagation();e.preventDefault();openGiftDetail(b.dataset.id,b);});
document.addEventListener('pointerdown',e=>{if((peekId||hoveredGift)&&!e.target.closest('#swPeek,#sunnyWorldMarks .sw-mark'))hidePeek();});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget&&e.pointerType==='mouse'&&!peekPinned)hidePeek();});
window.addEventListener('blur',hidePeek);document.addEventListener('visibilitychange',()=>{if(document.hidden)hidePeek();refreshGiftMotion();});
const storyGiftVisibility=new MutationObserver(refreshGiftMotion);
storyGiftVisibility.observe(document.body,{attributes:true,attributeFilter:['class']});
giftReducedMotion.addEventListener('change',()=>{
 for(const root of [main,marks]){
  const queue=root===main?previewGiftCanvases:sceneGiftCanvases;
  root.querySelectorAll('[data-gift-visible] canvas[data-gift-mesh="crystal"]').forEach(canvas=>{
   crystalClocks.delete(canvas);
   queue.add(canvas);
  });
 }
 scheduleGiftPaint();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&peekId){e.preventDefault();hidePeek();}},true);
world.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Tab'){const nodes=[...world.querySelectorAll('button,input,textarea,select,summary,a')].filter(x=>!x.disabled&&!x.hidden&&x.getClientRects().length);const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}});
window.SunnyUniverse={configureGiftTransfer,get giftTransferAvailable(){return giftTransferAvailable();},open(kind=''){if(kind==='transfer')open('send','transfer');else if(types[kind])open('send',kind);else open(['send','explore','share'].includes(kind)?kind:'send');},close,getPublicMemories:()=>publicRecords().map(({id,kind,name,nameStyle,text,country,created})=>({id,kind,name,nameStyle:validNameStyle(nameStyle),text,country,created})),getCounts:()=>({approved:publicRecords().length}),showGifts:setScene,get mode(){return storageMode;}};
setInterval(()=>{updateWorld();const b=settings.birth?new Date(settings.birth+'T00:00:00'):null,n=now(),key=n.toDateString();if(b&&b<n&&b.getMonth()===n.getMonth()&&b.getDate()===n.getDate()&&document.body.classList.contains('story-done')&&!document.body.classList.contains('prologue-active')&&world.dataset.celebrated!==key){world.dataset.celebrated=key;celebrate();}},15000);
const browserGiftOwners=new Map();
refreshGiftMotion();
const storageReady=init();
function httpScope(base){try{return 'http:'+new URL(String(base).replace(/\/$/,''),location.href).href;}catch{return 'http:'+String(base);}}
function myLoveOwner(origin){
 const key='sunny.mylove.owner.v1:'+origin;
 if(browserGiftOwners.has(origin))return browserGiftOwners.get(origin);
 let token;
 try{token=localStorage.getItem(key);}catch{}
 if(!/^[0-9a-f]{64}$/.test(token||'')){
  token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  try{localStorage.setItem(key,token);}catch{}
 }
 browserGiftOwners.set(origin,token);
 return token;
}
function httpGiftAdapter(base,options={}){const root=String(base).replace(/\/$/,'');const apiUrl=new URL(root,location.href),myLove=apiUrl.pathname==='/api/my-love';
 const owner=myLove?myLoveOwner(apiUrl.origin):null;
 const resolveAttachments=gift=>{
  for(const field of ['media','signature'])if(typeof gift[field]==='string'&&gift[field].startsWith('/api/my-love/gifts/'))gift[field]=new URL(gift[field],apiUrl).href;
  return gift;
 };
 const request=async(path,method='GET',data,meta={})=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);try{const response=await fetch(root+path,{method,signal:controller.signal,credentials:options.credentials||'same-origin',headers:{Accept:'application/json',...(data?{'Content-Type':'application/json'}:{}),...options.headers,...(owner?{'X-My-Love-Owner':owner}:{}),...(meta.idempotencyKey?{'Idempotency-Key':meta.idempotencyKey}:{})},...(data?{body:JSON.stringify(data)}:{})});if(!response.ok)throw Error('HTTP '+response.status);if(response.status===204)return null;const result=await response.json();return !myLove?result:Array.isArray(result)?result.map(resolveAttachments):resolveAttachments(result);}finally{clearTimeout(timer);}};return {myLove,list:()=>request('/gifts'),create:(r,m)=>request('/gifts','POST',r,m),update:(id,r,m)=>request('/gifts/'+encodeURIComponent(id),'PUT',r,m),remove:(id,m)=>request('/gifts/'+encodeURIComponent(id),'DELETE',undefined,m)};}
function useGiftAdapter(adapter,options={}){if(!adapter||!['list','create','update','remove'].every(k=>typeof adapter[k]==='function'))throw new TypeError('Expected list/create/update/remove adapter');const c=activate(adapter,options.scope||'remote:adapter');return c.networkReady;}
window.SunnyGiftAPI={ready:()=>activeStore?.localReady||storageReady,list:async()=> (await encodeRecords(records)).map(cloneGift),create:async data=>{if(!data||!Object.prototype.hasOwnProperty.call(types,data.kind))throw Error('Invalid gift kind');const saved=put({...data,id:data.id||uid()});setScene(true,false);if(!sceneGiftMarks.has(saved.id))appendMark(saved);else updateMarks();return cloneGift(saved);},update:async(id,patch)=>{const r=records.find(v=>v.id===id);if(!r)throw Error('Gift not found');const saved=put({...r,...patch,id});updateMarks();return cloneGift(saved);},remove,use:useGiftAdapter,useHTTP:(base,options={})=>useGiftAdapter(httpGiftAdapter(base,options),{scope:options.scope||httpScope(base)}),refresh:()=>fetchList(activeStore),pending:()=>sortedJobs(activeStore).map(({key,id,op,status,attempts,nextRetryAt,lastError})=>({operationId:key,id,op,status,attempts,nextRetryAt,lastError})),get mode(){return activeStore?.scope==='local'?storageMode:'remote';}};
window.addEventListener('online',()=>{if(activeStore){scheduleDrain(activeStore,0);fetchList(activeStore).catch(()=>{});}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&activeStore)scheduleDrain(activeStore,0);});
window.addEventListener('pageshow',()=>{if(activeStore)scheduleDrain(activeStore,0);});
document.addEventListener('sunny:gift-sync',e=>{const d=e.detail;if(d.id===latestGiftId&&d.status==='synced'&&d.op==='create'&&activeStore?.scope!=='local')sceneNotice('✓ Đã gửi quà thành công!',true);});

})();

