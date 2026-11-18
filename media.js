// Image storage on disk. Files are named by content hash, so the same picture is only ever stored once,
// and they are served to the UI through the mind-media:// protocol. Nothing here ever deletes a file.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/avif': 'avif', 'image/bmp': 'bmp' };
const MIME = Object.fromEntries(Object.entries(EXT).map(([m, e]) => [e, m]));
const PREFIX = 'mind-media://f/';

class Media {
  constructor(dir) { this.dir = dir; fs.mkdirSync(dir, { recursive: true }); }

  put(buf, ext) {
    const name = `${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 40)}.${ext}`;
    const file = path.join(this.dir, name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, buf);
    return PREFIX + name;
  }

  putDataUrl(url) {
    const m = /^data:([\w/+.-]+)(;base64)?,([\s\S]*)$/.exec(url || '');
    const ext = m && EXT[m[1]];
    if (!ext) return null;
    try { return this.put(m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3])), ext); } catch { return null; }
  }

  // Resolves a file name to a path inside the media folder, or null (blocks path tricks like ..\..)
  path(name) { const n = path.basename(name || ''); return /^[\w.-]+$/.test(n) ? path.join(this.dir, n) : null; }

  toDataUrl(url) {
    if (!String(url).startsWith(PREFIX)) return url;
    const file = this.path(url.slice(PREFIX.length));
    if (!file || !fs.existsSync(file)) return url;
    return `data:${MIME[path.extname(file).slice(1)] || 'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`;
  }

  names() { return fs.readdirSync(this.dir).filter((f) => /^[\w.-]+$/.test(f)); }

  stats() {
    let bytes = 0; const names = this.names();
    names.forEach((n) => { try { bytes += fs.statSync(path.join(this.dir, n)).size; } catch { /* file vanished */ } });
    return { files: names.length, bytes };
  }

  // Copy any files the other folder lacks (used for sync between devices).
  mirrorTo(otherDir) { fs.mkdirSync(otherDir, { recursive: true }); this.names().forEach((n) => { const t = path.join(otherDir, n); if (!fs.existsSync(t)) fs.copyFileSync(path.join(this.dir, n), t); }); }
  mirrorFrom(otherDir) { if (!fs.existsSync(otherDir)) return; fs.readdirSync(otherDir).filter((f) => /^[\w.-]+$/.test(f)).forEach((n) => { const t = path.join(this.dir, n); if (!fs.existsSync(t)) fs.copyFileSync(path.join(otherDir, n), t); }); }
}

module.exports = { Media, EXT, MIME, PREFIX };
