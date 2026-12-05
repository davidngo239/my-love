(() => {
 const angel = document.getElementById('angelCompanion');
 const panel = document.getElementById('angel-chat-panel');
 const speech = document.getElementById('angelSpeech');
 const log = panel.querySelector('.cp-log');
 const form = panel.querySelector('.cp-form');
 const input = form.querySelector('.cp-input');
 const send = form.querySelector('.cp-send');
 const settings = form.querySelector('.cp-settings');
 const autoTag = panel.querySelector('.cp-auto-tag input');
 const status = panel.querySelector('.cp-status');
 const typing = panel.querySelector('.cp-typing');
 const profileDialog = document.getElementById('angelChatProfile');
 const profileForm = profileDialog.querySelector('form');
 const nameInput = document.getElementById('angelChatName');
 const descriptionInput = document.getElementById('angelChatDescription');
 const angelDescription = 'Người bạn đồng hành của Sunny';
 const profileError = profileDialog.querySelector('.cp-profile-error');
 const profileKey = 'sunny.chat.profile.v1';
 const autoTagKey = 'sunny.chat.auto-tag.v1';
 const angelMention = /(?<![\p{L}\p{N}_.@+-])@thienthan(?![\p{L}\p{N}_-])/iu;
 const loopback = ['localhost', '127.0.0.1'].includes(location.hostname);
 const baseURL = window.SUNNY_SITE_CONFIG?.chatApiBaseURL || (loopback ? 'http://127.0.0.1:3000/api/my-love' : '');
 const endpoint = baseURL ? baseURL.replace(/\/$/, '') + '/chat' : '';
 const mobileChat = window.matchMedia('(max-width:700px) and (orientation:portrait), (max-width:1000px) and (max-height:530px) and (orientation:landscape)');
 const isReady = () => document.body.matches('.story-done:not(.prologue-active)');
 const angelBusy = 'Thiên thần đang bận, bạn thử lại nhé!';
 const messages = new Map();
 let profile = null;
 let resumeDraft = false;
 let retry = null;
 let busy = false;
 let composing = false;
 let welcomed = false;
 let refreshInFlight = false;
 let refreshTimer;
 let speechTimer;

 try {
  autoTag.checked = localStorage.getItem(autoTagKey) === 'on';
  const saved = JSON.parse(localStorage.getItem(profileKey));
  if (saved && (typeof saved.name === 'string' || saved.name === null)) profile = saved;
 } catch {}

 function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
 }

 let browserId;
 try { browserId = localStorage.getItem('sunny.chat.browser.v1'); } catch {}
 if (!/^[a-f0-9]{32}$/.test(browserId || '')) {
  browserId = randomId();
  try { localStorage.setItem('sunny.chat.browser.v1', browserId); } catch {}
 }

 function scrollToLatest() {
  log.classList.toggle('has-overflow', log.scrollHeight > log.clientHeight + 2);
  const message = log.lastElementChild;
  if (mobileChat.matches && message && message.offsetHeight > log.clientHeight) {
   log.scrollTop += message.getBoundingClientRect().top - log.getBoundingClientRect().top;
  } else {
   log.scrollTop = log.scrollHeight;
  }
 }

 // Assistant messages can use this small Markdown subset and a single site action.
 const assistantTokens = /\[\[gui-qua\]\]|\[([^\]\r\n]+)\]\(([^)\s]+)\)|\*\*([^*\r\n]+)\*\*/gu;
 const giftAction = '[[gui-qua]]';

 function assistantLink(raw) {
  try {
   const url = new URL(raw, location.href);
   if (url.username || url.password) return null;
   if (raw.startsWith('/') && !raw.startsWith('//') && url.origin === location.origin) return url;
   return raw.startsWith('https://') && url.protocol === 'https:' ? url : null;
  } catch {
   return null;
  }
 }

 function renderAssistantText(content, text) {
  let offset = 0;
  let addedGiftAction = false;
  for (const token of text.matchAll(assistantTokens)) {
   const [markup, label, rawLink, bold] = token;
   content.append(document.createTextNode(text.slice(offset, token.index)));
   offset = token.index + markup.length;
   if (markup === giftAction) {
    if (addedGiftAction) continue;
    addedGiftAction = true;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cp-reply-action';
    button.textContent = 'Gửi quà';
    button.setAttribute('aria-controls', 'sunnyWorld');
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', event => {
     event.stopPropagation();
     hideSpeech();
     window.SunnyUniverse?.open('send');
    });
    content.append(button);
   } else if (bold) {
    const strong = document.createElement('strong');
    strong.textContent = bold;
    content.append(strong);
   } else {
    const url = assistantLink(rawLink);
    if (!url) {
     content.append(document.createTextNode(markup));
     continue;
    }
    const link = document.createElement('a');
    link.href = url.href;
    link.textContent = label;
    if (url.origin !== location.origin) {
     link.target = '_blank';
     link.rel = 'noopener noreferrer';
    }
    content.append(link);
   }
  }
  content.append(document.createTextNode(text.slice(offset)));
 }

 function assistantSpeech(text) {
  return text.replace(assistantTokens, (markup, label, _link, bold) => markup === giftAction ? '' : label || bold).trim();
 }

 function messageNode({ role, name, description, text, guest, mine }) {
  const message = document.createElement('p');
  message.className = 'cp-message ' + (role === 'assistant' ? 'assistant' : 'user');
  if (role === 'user' && mine) message.classList.add('mine');
  const avatar = document.createElement('span');
  avatar.className = 'cp-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  if (guest) {
   avatar.innerHTML = '<svg viewBox="3 3 18 19" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="3"/><path d="M5 20v-1a7 7 0 0 1 14 0v1" stroke-linecap="round"/></svg>';
  } else if (role === 'assistant') {
   avatar.classList.add('cp-avatar-angel');
  } else {
   const lastWord = name.trim().split(/\s+/u).at(-1);
   const initial = document.createElement('span');
   initial.className = 'cp-avatar-initial';
   initial.textContent = Array.from(lastWord || '?')[0].toLocaleUpperCase('vi');
   avatar.append(initial);
  }
  const content = document.createElement('span');
  content.className = 'cp-message-content';
  const author = document.createElement('span');
  author.className = 'cp-name';
  author.textContent = name;
  content.append(author);
  const caption = role === 'assistant' ? angelDescription : description;
  if (typeof caption === 'string' && caption.trim()) {
   const subtitle = document.createElement('span');
   subtitle.className = 'cp-description';
   subtitle.textContent = caption;
   content.append(subtitle);
  }
  if (role === 'assistant') renderAssistantText(content, text);
  else content.append(document.createTextNode(text));
  message.append(avatar, content);
  return message;
 }

 function mergeMessages(items, stickToLatest = false) {
  const wasAtEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 25;
  const previousTop = log.scrollTop;
  let updated = false;
  for (const item of items) {
   if (!item) continue;
   const previous = messages.get(item.id);
   if (!previous || previous.mine !== item.mine) updated = true;
   const settled = previous?.replyStatus === 'answered' || previous?.replyStatus === 'unavailable';
   messages.set(item.id, settled && item.replyStatus === 'pending'
    ? { ...item, replyStatus: previous.replyStatus } : item);
  }
  if (updated) {
   const ordered = [...messages.values()].sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id));
   for (const item of ordered.splice(0, Math.max(0, ordered.length - 60))) messages.delete(item.id);
   log.replaceChildren(log.firstElementChild, ...ordered.map(messageNode));
   if (stickToLatest || wasAtEnd) scrollToLatest();
   else log.scrollTop = previousTop;
  }
  typing.hidden = ![...messages.values()].some(message => message.replyStatus === 'pending');
 }

 function resize() {
  input.style.height = '40px';
  input.style.height = Math.min(100, Math.max(40, input.scrollHeight)) + 'px';
  send.disabled = busy || !input.value.trim();
  send.setAttribute('aria-busy', String(busy));
 }

 function tell(text) {
  status.textContent = text;
  status.hidden = !text;
 }

 function hideSpeech() {
  clearTimeout(speechTimer);
  speech.classList.remove('show');
  document.body.classList.remove('sunny-speech-visible');
 }

 function positionSpeech() {
  if (!speech.classList.contains('show')) return;
  const rect = angel.getBoundingClientRect();
  const width = speech.offsetWidth;
  const height = speech.offsetHeight;
  const left = Math.min(innerWidth - width - 8, Math.max(8, rect.left + rect.width * .55 - width / 2));
  const above = rect.top - height - 7;
  const top = above < 8 ? Math.min(innerHeight - height - 8, rect.bottom + 6) : above;
  speech.style.left = left + 'px';
  speech.style.top = top + 'px';
 }

 // Other scene interactions can still show their own short acknowledgement.
 function say(text) {
  if (!isReady() || document.hidden || document.querySelector('#sunnyWorld.open') ||
      typeof text !== 'string' || !text.trim()) return;
  clearTimeout(speechTimer);
  const words = document.createElement('span');
  words.className = 'angel-speech-words';
  words.textContent = text;
  speech.replaceChildren(words);
  speech.classList.add('show');
  document.body.classList.add('sunny-speech-visible');
  positionSpeech();
  speechTimer = setTimeout(hideSpeech, 5200);
 }

 async function request(options = {}) {
  if (!endpoint) throw new Error('Chat endpoint missing');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
   const response = await fetch(endpoint, { ...options, signal: controller.signal });
   if (!response.ok) throw new Error('HTTP ' + response.status);
   return await response.json();
  } finally {
   clearTimeout(timer);
  }
 }

 function scheduleRefresh() {
  clearTimeout(refreshTimer);
  if (!document.hidden && endpoint) refreshTimer = setTimeout(refresh, typing.hidden ? 5000 : 1000);
 }

 async function refresh() {
  if (!welcomed || document.hidden || refreshInFlight || !endpoint) return;
  refreshInFlight = true;
  try {
   const items = await request({ headers: { 'X-My-Love-Chat-Client': browserId } });
   const reply = items.find(item => item.role === 'assistant' && !messages.has(item.id) && messages.get(item.replyTo)?.mine);
   const failed = items.some(item => item.mine && item.replyStatus === 'unavailable' && messages.get(item.id)?.replyStatus === 'pending');
   mergeMessages(items);
   if (reply) say(assistantSpeech(reply.text));
   if (failed) tell(angelBusy);
  } catch {
   // Keep the displayed conversation during a temporary connection failure.
  } finally {
   refreshInFlight = false;
   scheduleRefresh();
  }
 }

 function tick() {
  requestAnimationFrame(tick);
  if (!isReady()) {
   if (speech.classList.contains('show')) hideSpeech();
   return;
  }
  if (!welcomed) {
   welcomed = true;
   log.append(messageNode({
    role: 'assistant', name: 'Thiên thần', text: 'Chào bạn! Gõ @thienthan khi muốn gọi mình nhé. ✨',
   }));
   refresh();
  }
  if (document.querySelector('#sunnyWorld.open') && speech.classList.contains('show')) hideSpeech();
  positionSpeech();
 }
 requestAnimationFrame(tick);

 function editProfile(sendDraft = false) {
  resumeDraft = sendDraft;
  profileError.textContent = '';
  nameInput.value = profile?.name || '';
  descriptionInput.value = profile?.description || '';
  profileDialog.showModal();
  nameInput.focus();
 }

 function saveProfile(name) {
  const description = descriptionInput.value.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (description.length > descriptionInput.maxLength || /\p{C}/u.test(description)) {
   profileError.textContent = 'Giới thiệu ngắn chứa ký tự không hợp lệ hoặc dài quá 80 ký tự.';
   descriptionInput.focus();
   return;
  }
  profile = { name, description };
  try { localStorage.setItem(profileKey, JSON.stringify(profile)); } catch {}
  const shouldSend = resumeDraft;
  resumeDraft = false;
  profileDialog.close();
  if (shouldSend) submitMessage();
 }

 profileForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = nameInput.value.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const canonical = name.normalize('NFD').replace(/\p{M}|[\s@]/gu, '').toLowerCase();
  if (!name || name.length > 40 || /\p{C}/u.test(name) || /^(thienthan|andanh|khachghetham|khachso[0-9]+)$/.test(canonical)) {
   profileError.textContent = 'Chọn tên khác hoặc dùng tên khách.';
   return;
  }
  saveProfile(name);
 });
 profileDialog.querySelector('.cp-profile-anonymous').addEventListener('click', () => saveProfile(null));
 profileDialog.querySelector('.cp-profile-close').addEventListener('click', () => profileDialog.close());
 settings.addEventListener('click', () => editProfile());
 autoTag.addEventListener('change', () => {
  try { localStorage.setItem(autoTagKey, autoTag.checked ? 'on' : 'off'); } catch {}
 });

 async function submitMessage() {
  const draft = input.value.trim();
  if (!draft || busy || !isReady()) return;
  const text = autoTag.checked && !angelMention.test(draft) ? '@thienthan ' + draft : draft;
  if (text.length > input.maxLength) {
   tell('Tin nhắn quá dài khi gắn thẻ Thiên thần.');
   return;
  }
  if (!profile) {
   if (!profileDialog.open) editProfile(true);
   return;
  }
  const { name, description = '' } = profile;
  if (!retry || retry.text !== text || retry.name !== name || retry.description !== description) {
   const key = randomId();
   retry = { text, name, description, key };
  }
  busy = true;
  resize();
  hideSpeech();
  tell('');
  try {
   const { message, reply, replyStatus } = await request({
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': retry.key },
    body: JSON.stringify({ name, text, browserId, ...(description && { description }) }),
   });
   mergeMessages([message, reply], true);
   if (replyStatus === 'pending') scheduleRefresh();
   if (input.value.trim() === draft) input.value = '';
   retry = null;
   if (reply) say(assistantSpeech(reply.text));
   else if (replyStatus === 'unavailable') tell(angelBusy);
  } catch {
   tell('Chưa xác nhận được tin nhắn. Bạn có thể gửi lại.');
  } finally {
   busy = false;
   resize();
  }
 }

 input.addEventListener('input', resize);
 input.addEventListener('focus', hideSpeech);
 input.addEventListener('compositionstart', () => { composing = true; });
 input.addEventListener('compositionend', () => { composing = false; resize(); });
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key !== 'Enter' || event.shiftKey || composing || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  if (!event.repeat) submitMessage();
 });
 form.addEventListener('submit', event => {
  event.preventDefault();
  event.stopPropagation();
  submitMessage();
 });
 document.addEventListener('visibilitychange', () => { if (document.hidden) hideSpeech(); else refresh(); });

 function focus() {
  if (isReady()) input.focus({ preventScroll: true });
 }
 angel.removeAttribute('aria-haspopup');
 angel.setAttribute('aria-controls', 'angel-chat-panel');
 angel.removeAttribute('aria-expanded');
 angel.addEventListener('click', event => {
  event.preventDefault();
  event.stopImmediatePropagation();
  focus();
 }, true);
 window.SunnyAngelChat = { open: focus, close: () => input.blur(), say };
 if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => {
  document.documentElement.style.setProperty('--sunny-chat-height', panel.offsetHeight + 'px');
  log.classList.toggle('has-overflow', log.scrollHeight > log.clientHeight + 2);
 }).observe(panel);
 resize();
})();
