const dns = require('node:dns').promises;
const net = require('node:net');

function isPrivateIp(ip) {
  if (!net.isIP(ip)) return true;
  if (ip === '127.0.0.1' || ip === '::1') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  return false;
}

async function validatePublicUrl(rawUrl) {
  let url;
  try { url = new URL(rawUrl); } catch { throw new Error('Enter a valid website URL'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Website must use http or https');
  if (!url.hostname || url.hostname === 'localhost') throw new Error('Website host is not allowed');
  const results = await dns.lookup(url.hostname, { all: true });
  if (!results.length || results.some((r) => isPrivateIp(r.address))) throw new Error('Website host is not allowed');
  return url;
}

function htmlToText(html) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ')
    .replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;/gi,"'").replace(/\s+/g,' ').trim();
}

function pageTitle(html, fallback) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? htmlToText(m[1]).slice(0,120) : fallback;
}

function sameOriginLinks(html, baseUrl) {
  const out=[]; const seen=new Set(); const origin=new URL(baseUrl).origin;
  const re=/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>/gi; let m;
  while((m=re.exec(html))){
    try {
      const u=new URL(m[1],baseUrl); u.hash='';
      if(u.origin!==origin || !['http:','https:'].includes(u.protocol)) continue;
      if(/\.(png|jpe?g|gif|svg|pdf|zip|css|js|ico|woff2?)$/i.test(u.pathname)) continue;
      const key=u.href.replace(/\/$/,''); if(seen.has(key)) continue; seen.add(key); out.push(u.href);
    } catch {}
  }
  return out;
}

async function fetchPage(url, timeoutMs=7000) {
  const controller=new AbortController(); const timeout=setTimeout(()=>controller.abort(),timeoutMs);
  try {
    const r=await fetch(url,{signal:controller.signal,redirect:'follow',headers:{'User-Agent':'OpnameBusinessImporter/0.3.4 (+business onboarding)'}});
    if(!r.ok) throw new Error(`Website returned ${r.status}`);
    const type=r.headers.get('content-type')||'';
    if(!type.includes('text/html')&&!type.includes('text/plain')) throw new Error('Website did not return readable text');
    const html=(await r.text()).slice(0,300000);
    return {url:r.url,html,text:htmlToText(html).slice(0,18000),title:pageTitle(html,new URL(r.url).pathname||'Website')};
  } finally { clearTimeout(timeout); }
}

async function fetchWebsiteBundle(rawUrl,{maxPages=6}={}) {
  const seed=await validatePublicUrl(rawUrl);
  const first=await fetchPage(seed.href);
  const queue=sameOriginLinks(first.html,first.url).filter(x=>x!==first.url).slice(0,Math.max(0,maxPages-1));
  const pages=[first];
  for(const link of queue){
    try { pages.push(await fetchPage(link)); } catch {}
    if(pages.length>=maxPages) break;
  }
  const text=pages.map(p=>`SOURCE: ${p.url}\nTITLE: ${p.title}\n${p.text}`).join('\n\n---\n\n').slice(0,65000);
  return {finalUrl:first.url,text,sources:pages.map(p=>({title:p.title,url:p.url,characters:p.text.length}))};
}

async function fetchWebsiteText(rawUrl) {
  const b=await fetchWebsiteBundle(rawUrl,{maxPages:1});
  return {finalUrl:b.finalUrl,text:b.text};
}

module.exports={fetchWebsiteText,fetchWebsiteBundle,htmlToText,validatePublicUrl,sameOriginLinks};
