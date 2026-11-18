// Detectors that read a fetched web page: videos, prices, authors, recipes. Pure functions, no network.
const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function meta(html, ...names) {
  for (const n of names) {
    const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name|itemprop)=["']${n}["']`, 'i');
    const m = html.match(re);
    if (m) return decode(m[1] || m[2]);
  }
  return '';
}

// "PT1H4M13S" -> seconds
function isoDuration(s) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i.exec(String(s || '').trim());
  if (!m) return null;
  const secs = (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + Math.round(+m[4] || 0);
  return secs > 0 ? secs : null;
}

const VIDEO_FILE = /\.(mp4|webm|mov|m4v|mkv|avi|m3u8|mpd)(\?|#|$)/i;

// Which video service a URL belongs to, and the video's id.
function videoFromUrl(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase(), p = u.pathname;
  let m;
  if (host === 'youtu.be') return (m = /^\/([\w-]{6,})/.exec(p)) ? { provider: 'YouTube', id: m[1] } : null;
  if (/(^|\.)youtube\.com$/.test(host)) {
    if (p === '/watch' && u.searchParams.get('v')) return { provider: 'YouTube', id: u.searchParams.get('v') };
    if ((m = /^\/(?:shorts|embed|live|v)\/([\w-]{6,})/.exec(p))) return { provider: 'YouTube', id: m[1] };
    return null; // channel / playlist / home pages are not a single video
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') return (m = /\/(\d{5,})/.exec(p)) ? { provider: 'Vimeo', id: m[1] } : null;
  if (host === 'twitch.tv' || host === 'clips.twitch.tv') return (m = /\/(?:videos|clip)\/([\w-]+)/.exec(p) || /^\/([\w-]+)$/.exec(p)) ? { provider: 'Twitch', id: m[1] } : null;
  if (host === 'tiktok.com') return (m = /\/video\/(\d+)/.exec(p)) ? { provider: 'TikTok', id: m[1] } : null;
  if (host === 'dailymotion.com' || host === 'dai.ly') return (m = /\/(?:video\/)?([a-z0-9]+)$/i.exec(p)) ? { provider: 'Dailymotion', id: m[1] } : null;
  if (host === 'loom.com') return (m = /\/share\/([\w]+)/.exec(p)) ? { provider: 'Loom', id: m[1] } : null;
  if (host === 'bilibili.com') return (m = /\/video\/(BV[\w]+)/.exec(p)) ? { provider: 'Bilibili', id: m[1] } : null;
  if (host === 'instagram.com') return (m = /\/(?:reel|reels|tv)\/([\w-]+)/.exec(p)) ? { provider: 'Instagram', id: m[1] } : null;
  if (host === 'facebook.com' || host === 'fb.watch') return /\/(watch|videos|reel)/.test(p) || host === 'fb.watch' ? { provider: 'Facebook', id: p.split('/').filter(Boolean).pop() || '' } : null;
  if (host === 'streamable.com') return (m = /^\/(\w+)/.exec(p)) ? { provider: 'Streamable', id: m[1] } : null;
  if (host === 'ted.com') return /^\/talks\//.test(p) ? { provider: 'TED', id: p.split('/').pop() } : null;
  if (VIDEO_FILE.test(p)) return { provider: 'Video file', id: p.split('/').pop() };
  return null;
}

// JSON-LD blocks (how most sites describe videos, products, articles and recipes to search engines)
function parseLd(html) {
  const out = { video: null, product: null, article: null, recipe: null, book: null };
  const blocks = [...String(html).matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const visit = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(visit);
    const types = [].concat(o['@type'] || []).map(String);
    if (types.includes('VideoObject')) out.video ||= o;
    if (types.includes('Product')) out.product ||= o;
    if (types.some((t) => /^(News|Blog|Scholarly|Tech)?Article$|^BlogPosting$/.test(t))) out.article ||= o;
    if (types.includes('Recipe')) out.recipe ||= o;
    if (types.includes('Book')) out.book ||= o;
    if (o['@graph']) visit(o['@graph']);
  };
  blocks.forEach((b) => { try { visit(JSON.parse(b[1].trim())); } catch { /* malformed block: ignore */ } });
  return out;
}

const personName = (a) => (Array.isArray(a) ? personName(a[0]) : a && typeof a === 'object' ? a.name || '' : String(a || ''));

function parseVideo(html, url, ld = parseLd(html)) {
  const fromUrl = videoFromUrl(url);
  const ogType = meta(html, 'og:type').toLowerCase();
  const ogVideo = meta(html, 'og:video', 'og:video:url', 'og:video:secure_url', 'twitter:player', 'twitter:player:stream');
  const hasTag = /<video[\s>]/i.test(html);
  const v = ld.video;
  if (!fromUrl && !ogVideo && !v && !/^video/.test(ogType) && !hasTag) return null;
  const durationAttr = meta(html, 'og:video:duration', 'video:duration');
  const duration = (v && isoDuration(v.duration)) || (durationAttr && +durationAttr > 0 ? Math.round(+durationAttr) : null) || isoDuration(meta(html, 'duration'));
  const thumb = (v && [].concat(v.thumbnailUrl || [])[0]) || '';
  return {
    provider: fromUrl?.provider || (ogVideo ? 'Video' : v ? 'Video' : 'Video'),
    id: fromUrl?.id || '',
    duration,
    author: personName(v?.author) || meta(html, 'og:video:director', 'author') || '',
    published: (v && v.uploadDate) || meta(html, 'video:release_date', 'uploadDate') || '',
    thumb: typeof thumb === 'string' ? thumb : '',
  };
}

// Price from product metadata (no guessing from page text, which is too error-prone)
function parsePrice(html, ld = parseLd(html)) {
  let amount = meta(html, 'product:price:amount', 'og:price:amount', 'price'), currency = meta(html, 'product:price:currency', 'og:price:currency', 'priceCurrency');
  const offers = ld.product && [].concat(ld.product.offers || [])[0];
  if (!amount && offers) { amount = offers.price ?? offers.lowPrice ?? (offers.priceSpecification && offers.priceSpecification.price); currency = currency || offers.priceCurrency || (offers.priceSpecification && offers.priceSpecification.priceCurrency); }
  const n = parseFloat(String(amount).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? { amount: n, currency: /^[A-Za-z]{3}$/.test(currency || '') ? currency.toUpperCase() : '' } : null;
}

function parseAuthorDate(html, ld = parseLd(html)) {
  const a = ld.article || {};
  return {
    author: personName(a.author) || meta(html, 'article:author', 'author', 'og:article:author'),
    published: a.datePublished || meta(html, 'article:published_time', 'datePublished', 'og:article:published_time'),
  };
}

const readingMinutes = (text) => { const w = (String(text).match(/\S+/g) || []).length; return w >= 150 ? Math.max(1, Math.round(w / 220)) : null; };

module.exports = { meta, isoDuration, videoFromUrl, parseLd, parseVideo, parsePrice, parseAuthorDate, readingMinutes, VIDEO_FILE };
