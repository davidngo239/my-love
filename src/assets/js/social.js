
(function(){
  'use strict';
  // Fill in Sunny's real channel URLs here before publishing, or configure at runtime.
  var channels = {tiktok:'',facebook:''};
  var root=document.getElementById('sunnySocial');
  var note=document.getElementById('sunnySocialNote');
  var links=Array.from(root.querySelectorAll('[data-social]'));
  var noteTimer=0;
  function verifiedURL(value,platform){
    if(typeof value!=='string'||!value.trim())return '';
    try{
      var u=new URL(value.trim());
      var allowed=platform==='tiktok'?['tiktok.com']:['facebook.com','fb.com','fb.me'];
      var hostname=u.hostname.toLowerCase();
      if(u.protocol!=='https:'||u.username||u.password||u.port||!allowed.some(function(domain){return hostname===domain||hostname.endsWith('.'+domain);}))return '';
      return u.href;
    }catch(_){return '';}
  }
  function configure(values){
    values=values||{};
    ['tiktok','facebook'].forEach(function(key){
      if(Object.prototype.hasOwnProperty.call(values,key))channels[key]=verifiedURL(values[key],key);
    });
    links.forEach(function(link){
      var url=channels[link.dataset.social];
      if(url)link.setAttribute('href',url);
      else link.removeAttribute('href');
    });
    return Object.assign({},channels);
  }
  function showNote(platform){
    note.textContent=(platform==='tiktok'?'TikTok':'Facebook')+' của Sunny sẽ sớm được cập nhật.';
    note.hidden=false;
    clearTimeout(noteTimer);noteTimer=setTimeout(function(){note.hidden=true;},2400);
  }
  links.forEach(function(link){
    link.addEventListener('click',function(e){
      if(!link.hasAttribute('href')){e.preventDefault();showNote(link.dataset.social);}
    });
    link.addEventListener('keydown',function(e){
      if(e.key==='Enter'&&!link.hasAttribute('href')){e.preventDefault();showNote(link.dataset.social);}
    });
  });
  window.SunnySocial={configure:configure,getChannels:function(){return Object.assign({},channels);}};
  configure(Object.assign({},channels,window.SUNNY_SOCIAL_CHANNELS||{}));
})();
