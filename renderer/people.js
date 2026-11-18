'use strict';
// People, faces and objects in images (offline, inside this window), plus books (ISBN), QR codes and video-player screenshots.
// Privacy: this only finds WHETHER and WHERE people appear. It never identifies anyone and keeps no face data,
// only counts and outline boxes. Nothing is uploaded. Loaded after detect.js; shares app globals.

const objectsEnabled = () => { try { return localStorage.getItem('objects') !== 'off'; } catch { return true; } };

/* =====================================================================
   The detection engine (loaded the first time it is needed)
   ===================================================================== */
const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(`missing ${src}`)); document.head.append(s); });
let humanP = null, objectsBroken = false;
function humanConfig(backend) {
  return {
    backend, modelBasePath: 'mind-model://m/', cacheModels: false, debug: false, async: true, warmup: 'none', softwareKernels: true, filter: { enabled: false },
    face: { enabled: true, detector: { modelPath: 'blazeface.json', maxDetected: 12, minConfidence: 0.5, rotation: false },
      mesh: { enabled: false }, iris: { enabled: false }, description: { enabled: false }, emotion: { enabled: false }, antispoof: { enabled: false }, liveness: { enabled: false } },
    body: { enabled: false }, hand: { enabled: false }, gesture: { enabled: false }, segmentation: { enabled: false },
    object: { enabled: true, modelPath: 'centernet.json', minConfidence: 0.45, maxDetected: 20, iouThreshold: 0.4 },
  };
}
function loadHuman() {
  if (humanP) return humanP;
  humanP = (async () => {
    await loadScript('vendor/human/human.js');
    const H = window.Human;
    let human = new H.Human(humanConfig('webgl'));
    try { await human.init(); await human.load(); } catch { human = new H.Human(humanConfig('cpu')); await human.init(); await human.load(); } // no usable GPU: slower but works
    return human;
  })();
  humanP.catch(() => { humanP = null; }); // allow a retry next time
  return humanP;
}
async function detectObjects(src) {
  const human = await loadHuman(), img = await loadImg(src), W = img.naturalWidth, H = img.naturalHeight;
  const sc = Math.min(1, 640 / Math.max(W, H)), c = document.createElement('canvas'); // big photos are shrunk first: faster, less memory
  c.width = Math.max(1, Math.round(W * sc)); c.height = Math.max(1, Math.round(H * sc));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const r = await human.detect(c);
  return {
    objects: (r.object || []).map((o) => ({ label: String(o.label || o.class || '').toLowerCase(), score: o.score, box: o.boxRaw })),
    faces: (r.face || []).map((f) => ({ score: f.boxScore || f.score || 0, box: f.boxRaw })),
  };
}

/* =====================================================================
   What the findings mean: tags and sections
   ===================================================================== */
const mk = (tag, section, weight) => ({ tag, section, weight });
const group = (labels, info) => Object.fromEntries(labels.map((l) => [l, info]));
const OBJ_INFO = {
  person: mk('person', 'people', 4), book: mk('book', 'reading', 3.5), laptop: mk('laptop', 'work', 1.5), keyboard: mk('computer', 'work', 1), mouse: mk('computer', 'work', 1),
  tv: mk('screen', '', 0), 'cell phone': mk('phone', '', 0), 'potted plant': mk('plant', 'nature', 2.5), suitcase: mk('luggage', 'travel', 3), backpack: mk('bag', 'travel', 1),
  ...group(['banana', 'apple', 'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake'], mk('food', 'food', 3)),
  ...group(['cup', 'bottle', 'wine glass', 'bowl', 'fork', 'knife', 'spoon'], mk('tableware', 'food', 1.2)),
  ...group(['bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe'], mk('animal', 'nature', 3)),
  ...group(['bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat'], mk('vehicle', 'travel', 2)),
  ...group(['sports ball', 'frisbee', 'skis', 'snowboard', 'kite', 'baseball bat', 'baseball glove', 'skateboard', 'surfboard', 'tennis racket'], mk('sports', 'health', 2)),
  ...group(['chair', 'couch', 'bed', 'dining table', 'toilet'], mk('furniture', '', 0)),
};
const needsObjects = (it) => !it.trashed && it.type === 'image' && it.objDone !== 1 && localImg(it) && !/\.svg$/i.test(it.image);

function applyObjects(it, d) {
  it.objDone = 1;
  const strong = d.objects.filter((o) => o.score >= 0.5), faces = d.faces.filter((f) => f.score >= 0.5), counts = {};
  strong.forEach((o) => { const c = (counts[o.label] ||= { label: o.label, count: 0 }); c.count++; });
  const people = Math.max(counts.person ? counts.person.count : 0, faces.length);
  it.people = people; it.faces = faces.length;
  it.objects = Object.values(counts).filter((c) => c.label !== 'person').sort((a, b) => b.count - a.count).slice(0, 8);
  const r3 = (n) => Math.round(n * 1000) / 1000;
  it.boxes = [...strong.map((o) => ({ label: o.label, score: Math.round(o.score * 100), box: o.box.map(r3) })), ...faces.map((f) => ({ label: 'face', score: Math.round(f.score * 100), box: f.box.map(r3) }))].slice(0, 16);
  if (people) { addDetectTag(it, 'person'); if (people >= 2) addDetectTag(it, 'people'); if (people >= 3) addDetectTag(it, 'group'); }
  if (faces.length) addDetectTag(it, 'face');
  if (people === 1 && faces.length === 1 && faces[0].box[2] * faces[0].box[3] >= 0.04) addDetectTag(it, 'portrait-photo');
  it.objects.slice(0, 6).forEach((o) => { const inf = OBJ_INFO[o.label]; addDetectTag(it, o.label); if (inf && inf.tag !== o.label) addDetectTag(it, inf.tag); });
}
async function runObjects(it) {
  try { applyObjects(it, await detectObjects(it.image)); autoSection(it); }
  catch (e) {
    if (!humanP) { objectsBroken = true; toast('Finding people and objects is not available on this computer'); } // engine could not start
    else it.objDone = 1;                                                                                   // just this picture failed
  }
}

function imageWithBoxes(it) {
  const wrap = el('div', { className: 'imgwrap' }, el('img', { src: it.image }));
  (it.boxes || []).forEach((b) => wrap.append(el('div', { className: `box${b.label === 'face' ? ' face' : ''}`, style: `left:${b.box[0] * 100}%;top:${b.box[1] * 100}%;width:${b.box[2] * 100}%;height:${b.box[3] * 100}%` }, el('span', {}, `${b.label} ${b.score}%`))));
  return wrap;
}

/* =====================================================================
   Books (ISBN), video-player screenshots, QR codes
   ===================================================================== */
function isbnOk(d) {
  if (d.length === 13) { if (!/^97[89]/.test(d)) return false; let s = 0; for (let i = 0; i < 12; i++) s += +d[i] * (i % 2 ? 3 : 1); return (10 - (s % 10)) % 10 === +d[12]; }
  if (d.length === 10) { let s = 0; for (let i = 0; i < 9; i++) s += +d[i] * (10 - i); return (s + (d[9] === 'X' ? 10 : +d[9])) % 11 === 0; }
  return false;
}
function findIsbn(text) {
  for (const m of String(text).matchAll(/(ISBN(?:-1[03])?\s*:?\s*)?(?<![\d-])((?:97[89][- ]?)?(?:\d[- ]?){8,9}[\dXx])\b/gi)) {
    const digits = m[2].replace(/[- ]/g, '').toUpperCase();
    if (digits.length === 13 && isbnOk(digits)) return digits;
    if (digits.length === 10 && m[1] && isbnOk(digits)) return digits; // a bare 10-digit number needs the word ISBN, or phone numbers would match
  }
  return '';
}
const VIDEO_PLAYER = /\b\d{1,2}:\d{2}(?::\d{2})?\s*\/\s*\d{1,2}:\d{2}(?::\d{2})?\b/; // "1:23 / 4:56", the progress readout of a video player
function applyOcrExtras(it, text) {
  if (VIDEO_PLAYER.test(text)) { addDetectTag(it, 'video-player'); it.detected = { ...(it.detected || {}), video: true }; }
  const isbn = findIsbn(text); if (isbn) { it.isbn = isbn; addDetectTag(it, 'book'); }
}

let qrP = null;
async function scanQr(src) {
  await (qrP ||= loadScript('vendor/jsQR.js'));
  const img = await loadImg(src), sc = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(40, Math.round(img.naturalWidth * sc)), h = Math.max(40, Math.round(img.naturalHeight * sc));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), r = window.jsQR(d.data, w, h, { inversionAttempts: 'attemptBoth' });
  return r && r.data ? r.data.slice(0, 600) : '';
}
