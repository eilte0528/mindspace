/* ---------- search by meaning (all on this computer) ----------
   Ranked search (BM25) over everything saved, that also understands related words:
   "dessert" finds cake and chocolate, "laptop" finds computers, "bug" finds errors.
   The same index finds related cards and picks better automatic tags. */

// Words that mean nearly the same thing or belong together. A search word also finds its group, a little less strongly.
const CONCEPTS = [
  'dessert cake cookie cookies chocolate pastry sweet sugar icecream brownie pie candy',
  'food recipe cooking cook meal dinner lunch breakfast ingredient kitchen restaurant eat',
  'drink coffee tea beer wine cocktail juice smoothie beverage',
  'car vehicle automobile truck motorcycle bike driving',
  'laptop computer pc desktop notebook macbook workstation',
  'phone smartphone iphone android mobile',
  'bug error exception crash fix issue failure debug',
  'code programming developer software function script coding snippet',
  'javascript js typescript node react vue angular',
  'python django flask pandas numpy',
  'money finance budget invest investing stock stocks savings bank tax',
  'job career hiring resume interview salary work',
  'workout exercise fitness gym running training health',
  'travel trip vacation flight hotel holiday itinerary destination',
  'music song album band playlist artist concert',
  'movie film cinema trailer actor director',
  'book novel reading author library',
  'design typography font layout palette color colour logo ui ux',
  'photo picture image photograph camera',
  'idea inspiration concept thought brainstorm',
  'learn learning course tutorial lesson study education class',
  'startup business company founder product marketing',
  'ai artificial intelligence machine model gpt llm neural',
  'news article story report journalism',
  'house home apartment rent real estate furniture interior',
  'plant garden flower tree nature outdoors',
  'dog cat pet animal puppy kitten',
  'game gaming videogame console play',
  'shoe shoes sneaker sneakers footwear boots',
  'clothes clothing fashion shirt jacket dress outfit',
  'gift present birthday wedding party',
  'email mail message inbox newsletter',
  'meeting call schedule calendar appointment agenda',
  'security password privacy encryption hack vulnerability',
  'video youtube clip stream watch',
  'quote saying proverb wisdom',
];
const CONCEPT_OF = new Map();
const _stem = (w) => {
  w = w.toLowerCase();
  if (w.length <= 3) return w;
  return w.replace(/(ational|ization|iveness|fulness)$/, 'ate').replace(/(ies)$/, 'y').replace(/(ing|edly|edly|ness|ment|tion|sion|able|ible|ers|ed|er|ly|es|s)$/, (m, a, off, str) => (str.length - m.length >= 3 ? '' : m));
};
CONCEPTS.forEach((g, gi) => g.split(' ').forEach((w) => { const s = _stem(w); if (!CONCEPT_OF.has(s)) CONCEPT_OF.set(s, []); CONCEPT_OF.get(s).push(gi); }));
const GROUP_STEMS = CONCEPTS.map((g) => [...new Set(g.split(' ').map(_stem))]);

const _tok = (text) => (String(text || '').toLowerCase().match(/[a-z0-9][a-z0-9'+#.-]{1,}/g) || []).map((w) => w.replace(/^[-'.]+|[-'.]+$/g, '')).filter((w) => w.length > 1 && !STOP.has(w));

// One searchable record per item: the stems and how often each appears, with the title and tags counting more.
let _idx = { key: '', docs: new Map(), df: new Map(), n: 0, avg: 1 };
function _docOf(it) {
  const tf = new Map(); let len = 0;
  const add = (text, wt) => _tok(text).forEach((w) => { const s = _stem(w); tf.set(s, (tf.get(s) || 0) + wt); len += wt; });
  add(it.title, 4); add((it.tags || []).join(' '), 3); add(`${it.site || ''} ${it.author || ''} ${it.kind || ''} ${it.type} ${it.imageKind || ''} ${it.video ? it.video.provider : ''}`, 2);
  add(it.summary, 2); add(it.memo, 2); add(isSealed(it) ? '' : it.text, 1); add(it.ocr, 1); add(String(it.pdfText || '').slice(0, 30000), 0.5); add(it.url, 0.5);
  try { add(sectionById(sectionOf(it)).name, 2); } catch { /* sections not ready */ }
  const topics = new Set(); tf.forEach((_, s) => (CONCEPT_OF.get(s) || []).forEach((g) => topics.add(g)));
  topics.forEach((g) => tf.set(`§${g}`, 6)); // items about the same topic group count as similar even with no word in common
  return { tf, len: Math.max(len, 1) };
}
const _docCache = new Map(); // id -> { sig, doc }: an edit re-reads only that item, not the whole library
const _sig = (i) => `${i.updated || i.created || 0}|${(i.tags || []).length}|${(i.title || '').length}|${(i.text || '').length}|${i.section || ''}|${(i.ocr || '').length}|${(i.pdfText || '').length}|${(i.summary || '').length}|${(i.memo || '').length}`;
function _index() {
  const items = db.items.filter((i) => !i.trashed);
  const key = items.length + ':' + items.reduce((a, i) => a + (i.updated || i.created || 0) + (i.tags || []).length + (i.section ? 1 : 0) + (i.title || '').length + (i.text || '').length + (i.memo || '').length, 0);
  if (key === _idx.key) return _idx;
  const docs = new Map(), df = new Map(); let total = 0;
  items.forEach((it) => {
    const sig = _sig(it); let c = _docCache.get(it.id);
    if (!c || c.sig !== sig) { c = { sig, doc: _docOf(it) }; _docCache.set(it.id, c); }
    const d = c.doc; docs.set(it.id, d); total += d.len; d.tf.forEach((_, s) => df.set(s, (df.get(s) || 0) + 1));
  });
  if (_docCache.size > items.length + 200) { const ids = new Set(items.map((i) => i.id)); for (const k of _docCache.keys()) if (!ids.has(k)) _docCache.delete(k); }
  _idx = { key, docs, df, n: items.length, avg: total / Math.max(items.length, 1) };
  _qcache = { q: null };
  return _idx;
}
// Prepare the index while the app is idle, so the first search has nothing to wait for.
const _warm = () => { try { _index(); } catch { /* library not loaded yet */ } };
setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(_warm) : _warm()), 2500);

// What one search word stands for: itself, words that start with it, and its group of related words.
function _expand(word, idx) {
  const s = _stem(word), out = new Map([[s, 1]]);
  if (word.length >= 3) idx.df.forEach((_, k) => { if (k !== s && (k.startsWith(s) || (s.length >= 4 && s.startsWith(k) && k.length >= 4))) out.set(k, Math.max(out.get(k) || 0, 0.7)); });
  (CONCEPT_OF.get(s) || []).forEach((gi) => GROUP_STEMS[gi].forEach((k) => { if (!out.has(k)) out.set(k, 0.45); }));
  return out;
}
function _bm25(d, stem, idx) {
  const f = d.tf.get(stem); if (!f) return 0;
  const n = idx.df.get(stem) || 1, idf = Math.log(1 + (idx.n - n + 0.5) / (n + 0.5));
  return idf * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.len / idx.avg)));
}

let _qcache = { q: null };
// Ranks everything for a search. Every word must be found (or something related to it); if nothing matches that strictly, items matching some of the words are shown instead.
function searchScores(q) {
  const now = performance.now();
  if (_qcache.q === q && now - _qcache.at < 60) return _qcache.res; // the list asks once per card: answer from the same ranking
  const idx = _index();
  if (_qcache.q === q && _qcache.key === idx.key) { _qcache.at = now; return _qcache.res; }
  const { rest, range } = dateRange(q);
  const phrases = []; const loose = rest.replace(/"([^"]+)"/g, (_, p) => { phrases.push(p.toLowerCase()); return ' '; });
  const words = loose.toLowerCase().split(/\s+/).filter(Boolean);
  const exp = words.map((w) => _expand(w.replace(/[^a-z0-9'+#.-]/g, ''), idx));
  const needSub = exp.map((m) => ![...m.keys()].some((k) => idx.df.has(k))); // plain substring search only for words nothing in the library is related to
  const strict = new Map(), partial = new Map();
  for (const it of db.items) {
    if (it.trashed) continue;
    if (range && !(it.created >= range[0] && it.created < range[1])) continue;
    const d = idx.docs.get(it.id); if (!d) continue;
    let rawText = null; // built only when really needed: it is the slow part
    const raw = () => rawText ??= `${it.title} ${isSealed(it) ? '' : it.text} ${it.url || ''} ${it.site || ''} ${(it.tags || []).join(' ')} ${it.ocr || ''} ${it.pdfText || ''}`.toLowerCase();
    if (phrases.length && phrases.some((p) => !raw().includes(p))) continue;
    let score = phrases.length * 5, hit = 0;
    words.forEach((w, i) => {
      let best = 0;
      exp[i].forEach((wt, stem) => { const b = _bm25(d, stem, idx) * wt; if (b > best) best = b; });
      if (!best && ((needSub[i] && raw().includes(w)) || colorMatches(it, w))) best = 1; // plain substring or a color word like "blue"
      if (best) { hit++; score += best; }
    });
    if (words.length && !hit && !phrases.length) continue;
    if (hit === words.length) strict.set(it.id, score); else partial.set(it.id, score * (hit / words.length));
  }
  const res = strict.size || words.length < 2 ? { map: strict, strict, fuzzy: false } : { map: partial, strict, fuzzy: partial.size > 0 };
  _qcache = { q, key: idx.key, res, at: performance.now() };
  return res;
}
function matches(it, q) { // replaces the plain word match in app.js; spaces still use it for their rules
  if (!String(q || '').trim()) return true;
  const r = searchScores(q);
  return (q === state.query ? r.map : r.strict).has(it.id); // only the search box falls back to close matches; a space's rule stays exact
}
const _visibleBase = visible;
visible = function () {
  const list = _visibleBase();
  if (state.query && !state.color && state.view !== 'moodboard') {
    const { map } = searchScores(state.query);
    list.sort((a, b) => (map.get(b.id) || 0) - (map.get(a.id) || 0));
  }
  return list;
};

// Related cards: the most similar items by shared meaning (not only shared tags), plus links between notes.
function similarItems(it, n = 6) {
  const idx = _index(), d = idx.docs.get(it.id); if (!d) return [];
  const weight = (doc) => { const v = new Map(); let norm = 0; doc.tf.forEach((f, s) => { const n2 = idx.df.get(s) || 1, w = f * Math.log(1 + idx.n / n2); v.set(s, w); norm += w * w; }); return { v, norm: Math.sqrt(norm) || 1 }; };
  const a = weight(d), back = backlinks(it), mine = new Set(it.tags || []);
  const out = [];
  for (const o of live()) {
    if (o.id === it.id) continue;
    const od = idx.docs.get(o.id); if (!od) continue;
    let dot = 0; const b = weight(od);
    a.v.forEach((w, s) => { const x = b.v.get(s); if (x) dot += w * x; });
    let s = dot / (a.norm * b.norm);
    s += (o.tags || []).filter((t) => mine.has(t) && !KINDS.includes(t)).length * 0.05 + (back.includes(o) ? 0.3 : 0);
    if (it.color && o.color && colorDist(it.color, o.color) < 50) s += 0.04;
    if (s > 0.1) out.push({ o, s });
  }
  return out.sort((x, y) => y.s - x.s).slice(0, n);
}
relatedEl = function (it) {
  const found = similarItems(it);
  if (!found.length) return null;
  return el('div', { className: 'related' }, el('span', { className: 'meta' }, 'Related'),
    ...found.map(({ o }) => el('span', { className: 'chip', onclick: () => openItem(o) }, (o.title || o.text || o.type).slice(0, 32))));
};

// Better automatic tags: single words plus two-word phrases that repeat ("machine learning"), instead of the most frequent words only.
const _keywordsBase = keywords;
keywords = function (text, n = 5) {
  const words = (String(text || '').toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []);
  const freq = new Map(), bi = new Map();
  words.forEach((w, i) => {
    if (STOP.has(w) || w.length < 4) return;
    freq.set(w, (freq.get(w) || 0) + 1);
    const nx = words[i + 1]; if (nx && !STOP.has(nx) && nx.length >= 4) bi.set(`${w} ${nx}`, (bi.get(`${w} ${nx}`) || 0) + 1);
  });
  const phrases = [...bi.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([p]) => p);
  const covered = new Set(phrases.flatMap((p) => p.split(' ')));
  const single = [...freq.entries()].filter(([w]) => !covered.has(w)).sort((a, b) => b[1] - a[1]).map(([w]) => w);
  const out = [...phrases, ...single].slice(0, n);
  return out.length ? out : _keywordsBase(text, n);
};
