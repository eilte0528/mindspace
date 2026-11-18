// Offline text recognition for images (Tesseract, English). Runs entirely on this computer; nothing is uploaded.
// One recognition at a time, in a background worker, so the window stays responsive.
const path = require('path');

let worker = null;
let chain = Promise.resolve();

const langDir = () => path.join(path.dirname(require.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int');

async function ensure() {
  if (!worker) {
    const { createWorker } = require('tesseract.js');
    worker = await createWorker('eng', 1, { langPath: langDir(), gzip: true, cacheMethod: 'none', logger: () => {} });
  }
  return worker;
}

function recognize(buffer) {
  const run = chain.then(async () => {
    const w = await ensure();
    const { data } = await w.recognize(buffer);
    return { text: (data.text || '').trim(), confidence: Math.round(data.confidence || 0) };
  });
  chain = run.catch(() => {}); // a failed image must not block the ones behind it
  return run;
}

async function stop() { if (worker) { try { await worker.terminate(); } catch { /* already gone */ } worker = null; } }

module.exports = { recognize, stop };
