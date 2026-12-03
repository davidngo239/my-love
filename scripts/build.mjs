import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.join(root,'src'), output=path.join(root,'dist');
const cfg=JSON.parse(await fs.readFile(path.join(root,'site.config.json'),'utf8'));
const preview=process.argv.includes('--preview');
const rawUrl=(process.env.SUNNY_SITE_URL||cfg.siteUrl||'').trim();
let siteUrl='';
if(rawUrl){let u=new URL(rawUrl);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/'||u.port)throw Error('siteUrl must be the real HTTPS origin, without a path.');siteUrl=u.origin;}
if(!preview&&!siteUrl)console.warn('siteUrl is empty. Building a noindex preview. Set siteUrl or SUNNY_SITE_URL for a production build.');
const publish=!preview&&!!siteUrl;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=s=>JSON.stringify(s).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const validSocial=(s,hosts)=>{if(!s)return '';const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password||u.port||!hosts.some(h=>u.hostname===h||u.hostname.endsWith('.'+h)))throw Error('Invalid social channel URL: '+s);return u.href;};
const social={tiktok:validSocial(cfg.social?.tiktok,['tiktok.com']),facebook:validSocial(cfg.social?.facebook,['facebook.com','fb.com','fb.me'])};
const api=(process.env.SUNNY_GIFT_API||(publish?cfg.giftApiBaseURL:'')||'').trim();
const localApi=!publish&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/[^\s]*$/.test(api);
if(api&&!localApi&&!/^\/(?!\/)[^\s]*$/.test(api)&&!/^https:\/\/[^\s]+$/.test(api))throw Error('giftApiBaseURL must be a same-origin path or HTTPS URL (loopback HTTP is allowed in preview).');
await fs.rm(output,{recursive:true,force:true});await fs.mkdir(output,{recursive:true});
const manifest={};
async function walk(dir){const files=[];for(const entry of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())files.push(...await walk(p));else files.push(p);}return files;}
async function write(rel,content){const dest=path.join(output,rel);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,content);}
async function emit(rel,bytes){const ext=path.extname(rel);const hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);const target=rel.slice(0,-ext.length)+'.'+hash+ext;manifest[rel]=target;await write(target,bytes);}
function rewrite(text){for(const [original,target] of Object.entries(manifest)){const base=path.posix.basename(original),newBase=path.posix.basename(target);text=text.split('/'+base).join('/'+newBase);}return text;}
const chatApi=(process.env.SUNNY_CHAT_API||(publish?cfg.chatApiBaseURL||cfg.giftApiBaseURL:'')||'').trim();
if(chatApi&&!/^\/(?!\/)[^\s]*$/.test(chatApi)&&!/^https:\/\/[^\s]+$/.test(chatApi)&&!( !publish&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/[^\s]*$/.test(chatApi)))throw Error('SUNNY_CHAT_API must be a same-origin path or HTTPS URL (loopback HTTP is allowed in preview).');
const localSite=publish?{}:await fs.readFile(path.join(root,'site.config.local.json'),'utf8').then(JSON.parse).catch(error=>{
  if(error.code==='ENOENT')return {};
  throw error;
});
const websiteProof=(process.env.SUNNY_MONITOR_PROOF||(publish?cfg.monitorSiteProof:localSite.monitorSiteProof)||'').trim();
const giftTransferEnabled=cfg.giftTransferEnabled===true;
const files=await walk(path.join(source,'assets'));
for(const p of files.filter(p=>!['.js','.css'].includes(path.extname(p))))await emit(path.relative(source,p).split(path.sep).join('/'),await fs.readFile(p));
for(const p of files.filter(p=>['.js','.css'].includes(path.extname(p))))await emit(path.relative(source,p).split(path.sep).join('/'),rewrite(await fs.readFile(p,'utf8')));
await emit('assets/js/config.js',`// Public runtime config generated at build; never store secrets here.\nwindow.SUNNY_SOCIAL_CHANNELS=${json(social)};\nwindow.SunnyGiftConfig=${json(api?{baseURL:api}:{})};\nwindow.SUNNY_SITE_CONFIG=${json({chatApiBaseURL:chatApi,giftTransferEnabled,giftTransfer:giftTransferEnabled?cfg.giftTransfer||null:null})};\n`);
// Configure optional bank recipient through existing public interface after the deferred scripts run.
await emit('assets/js/integrations.js',`document.addEventListener('DOMContentLoaded',()=>{const t=window.SUNNY_SITE_CONFIG?.giftTransfer;if(t)window.SunnyUniverse?.configureGiftTransfer?.(t);});\n`);
const ogPath=manifest['assets/images/og-sunny.jpg'];const iconPath=manifest['assets/images/favicon.svg'];
function head(page){const url=publish?siteUrl+page.route:'';const image=publish?siteUrl+'/'+ogPath:page.prefix+ogPath;const tags=[`<title>${esc(page.title)}</title>`,`<meta name="description" content="${esc(page.description)}">`,`<meta name="robots" content="${publish?'index,follow,max-image-preview:large':'noindex,follow'}">`,`<link rel="icon" type="image/svg+xml" href="${page.prefix+iconPath}">`,`<meta property="og:type" content="website">`,`<meta property="og:locale" content="vi_VN">`,`<meta property="og:site_name" content="${esc(cfg.siteName)}">`,`<meta property="og:title" content="${esc(page.title)}">`,`<meta property="og:description" content="${esc(page.description)}">`,`<meta property="og:image" content="${esc(image)}">`,`<meta property="og:image:width" content="1200">`,`<meta property="og:image:height" content="630">`,`<meta property="og:image:alt" content="Hoa sen bảy sắc và thế giới yêu thương của Sunny">`,`<meta name="twitter:card" content="summary_large_image">`,`<meta name="twitter:title" content="${esc(page.title)}">`,`<meta name="twitter:description" content="${esc(page.description)}">`,`<meta name="twitter:image" content="${esc(image)}">`];
if(publish){tags.push(`<link rel="canonical" href="${esc(url)}">`,`<meta property="og:url" content="${esc(url)}">`);const graph=[{'@type':'WebSite','@id':siteUrl+'/#website',url:siteUrl+'/',name:cfg.siteName,inLanguage:'vi',...(Object.values(social).some(Boolean)?{sameAs:Object.values(social).filter(Boolean)}:{})},{'@type':page.route==='/'?'WebPage':'AboutPage','@id':url+'#webpage',url,name:page.title,description:page.description,inLanguage:'vi',isPartOf:{'@id':siteUrl+'/#website'},primaryImageOfPage:{'@type':'ImageObject',url:image,width:1200,height:630}}];tags.push(`<script type="application/ld+json">${json({'@context':'https://schema.org','@graph':graph})}</script>`);}return tags.join('\n');}
const pages=[{file:'index.html',route:'/',prefix:'./',title:cfg.title,description:cfg.description},{file:'about/index.html',route:'/about/',prefix:'../',title:'Câu chuyện của Sunny - Món quà đầu tiên của ba',description:'Vì sao ba mẹ đặt tên con là Sunny và câu chuyện về món quà đầu tiên ba dành cho bé.'}];
for(const page of pages){let html=await fs.readFile(path.join(source,page.file),'utf8');html=rewrite(html);html=html.replace('<!-- SEO_HEAD -->',head(page)).replaceAll('__TIKTOK_ATTR__',social.tiktok?`href="${esc(social.tiktok)}"`:'').replaceAll('__FACEBOOK_ATTR__',social.facebook?`href="${esc(social.facebook)}"`:'');if(page.route==='/'&&websiteProof)html=html.replace('</head>',`<meta name="coolkits-site-verification" content="${esc(websiteProof)}">\n</head>`);if(page.route==='/')html=html.replace('</head>',`<script src="./${manifest['assets/js/integrations.js']}" defer></script>\n</head>`);await write(page.file,html);}
// Crawlable noindex preview. Production robots permits JS/CSS; privacy is enforced by API authorization.
await write('robots.txt','User-agent: *\nAllow: /\n'+(publish?`Sitemap: ${siteUrl}/sitemap.xml\n`:''));
if(publish)await write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p=>`  <url><loc>${esc(siteUrl+p.route)}</loc></url>`).join('\n')}\n</urlset>\n`);
await write('asset-manifest.json',JSON.stringify(manifest,null,2));
await write('404.html','<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Không tìm thấy trang | Sunny</title><body style="background:#170e25;color:#ffe1ab;font:16px system-ui;text-align:center;padding:3rem"><h1>Không tìm thấy trang</h1><a style="color:inherit" href="/">Về thế giới Sunny</a></body></html>');
console.log(`${publish?'Production':'Preview (noindex)'} build: dist/ (${Object.keys(manifest).length} fingerprinted assets)`);
if(publish&&!api)console.warn('Gift API is not configured; do not launch public gift submissions until the backend is connected.');
