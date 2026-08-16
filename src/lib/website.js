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
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWebsiteText(rawUrl) {
  const url = await validatePublicUrl(rawUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'OpnameBusinessImporter/0.3 (+business onboarding)' },
    });
    if (!response.ok) throw new Error(`Website returned ${response.status}`);
    const type = response.headers.get('content-type') || '';
    if (!type.includes('text/html') && !type.includes('text/plain')) throw new Error('Website did not return readable text');
    const html = (await response.text()).slice(0, 300000);
    return { finalUrl: response.url, text: htmlToText(html).slice(0, 40000) };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { fetchWebsiteText, htmlToText, validatePublicUrl };
