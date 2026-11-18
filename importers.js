// Reads bookmarks, notes and images from files/folders the user picks. Pure file reading, no network.
const fs = require('fs');
const path = require('path');

const IMG_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif', 'bmp']);
const NOTE_EXT = new Set(['md', 'markdown', 'txt']);
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// Netscape bookmark export (Chrome, Edge, Firefox, Safari). Folder names become tags.
function parseBookmarks(html) {
  const out = [], stack = []; let pending = null, m;
  const re = /<H3[^>]*>([\s\S]*?)<\/H3>|<A\s([^>]*)>([\s\S]*?)<\/A>|<DL[^>]*>|<\/DL>/gi;
  while ((m = re.exec(html))) {
    if (m[1] !== undefined) pending = decode(m[1].replace(/<[^>]+>/g, '').trim());
    else if (m[2] !== undefined) {
      const href = /HREF="([^"]*)"/i.exec(m[2])?.[1];
      if (href && /^https?:/i.test(href)) {
        const added = /ADD_DATE="(\d+)"/i.exec(m[2])?.[1];
        out.push({ url: decode(href), title: decode(m[3].replace(/<[^>]+>/g, '').trim()), created: added ? +added * 1000 : Date.now(), folders: stack.filter(Boolean) });
      }
    } else if (/^<DL/i.test(m[0])) { stack.push(pending); pending = null; } else stack.pop();
  }
  return out;
}

function walk(paths) {
  const files = [];
  const visit = (p, depth) => {
    let st; try { st = fs.statSync(p); } catch { return; }
    if (st.isDirectory()) { if (depth < 8) for (const n of fs.readdirSync(p)) visit(path.join(p, n), depth + 1); } else files.push({ p, st });
  };
  paths.forEach((p) => visit(p, 0));
  return files;
}

function scan(paths, media) {
  const res = { notes: [], images: [], bookmarks: [], pdfs: [] };
  for (const { p, st } of walk(paths)) {
    const ext = path.extname(p).slice(1).toLowerCase(), name = path.basename(p, path.extname(p));
    try {
      if (NOTE_EXT.has(ext)) res.notes.push({ title: name, text: fs.readFileSync(p, 'utf8'), created: st.mtimeMs });
      else if (IMG_EXT.has(ext)) res.images.push({ title: name, image: media.put(fs.readFileSync(p), ext === 'jpeg' ? 'jpg' : ext), created: st.mtimeMs });
      else if (ext === 'pdf') res.pdfs.push({ path: p, name: path.basename(p), created: st.mtimeMs });
      else if (ext === 'html' || ext === 'htm') {
        const html = fs.readFileSync(p, 'utf8');
        if (/NETSCAPE-Bookmark|<DT><A/i.test(html)) res.bookmarks.push(...parseBookmarks(html));
      }
    } catch { /* unreadable file: skip it, keep going */ }
  }
  return res;
}

module.exports = { parseBookmarks, scan, IMG_EXT, NOTE_EXT };
