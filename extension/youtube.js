// Adds a "Mindspace" button to YouTube's Share popup (and next to the Share button) that saves the video to the Mindspace app.
(() => {
  const MARK = 'data-mindspace';
  const ICON = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="#1a1a1a"/><path d="M24 11l3.2 8.8L36 23l-8.8 3.2L24 35l-3.2-8.8L12 23l8.8-3.2z" fill="#f5c451"/></svg>');

  // The link shown in the Share popup is the video you actually shared (it can differ from the page you are on, e.g. a thumbnail in the feed).
  function cleanYoutube(raw) {
    try {
      const u = new URL(raw);
      if (u.hostname === 'youtu.be') return u.pathname.length > 1 ? `https://www.youtube.com/watch?v=${u.pathname.slice(1)}` : '';
      if (/youtube\.com$/.test(u.hostname)) {
        if (u.pathname === '/watch' && u.searchParams.get('v')) return `https://www.youtube.com/watch?v=${u.searchParams.get('v')}`;
        if (/^\/(shorts|live)\//.test(u.pathname)) return `https://www.youtube.com${u.pathname}`;
        if (u.pathname === '/playlist' && u.searchParams.get('list')) return `https://www.youtube.com/playlist?list=${u.searchParams.get('list')}`;
      }
    } catch { /* not a link */ }
    return '';
  }
  function sharedUrl() {
    for (const i of document.querySelectorAll('ytd-unified-share-panel-renderer input, yt-copy-link-renderer input, yt-share-panel-view-model input, tp-yt-paper-dialog input')) {
      const u = cleanYoutube(i.value || '');
      if (u) return u;
    }
    return '';
  }
  function videoUrl() {
    const shared = sharedUrl();
    if (shared) return shared;
    const v = new URL(location.href);
    if (v.pathname === '/watch' && v.searchParams.get('v')) return `https://www.youtube.com/watch?v=${v.searchParams.get('v')}`;
    if (v.pathname.startsWith('/shorts/')) return `https://www.youtube.com${v.pathname}`;
    return v.href;
  }

  function toast(text, bad) {
    const t = document.createElement('div');
    t.textContent = text;
    t.style.cssText = `position:fixed;left:50%;bottom:32px;transform:translateX(-50%);z-index:2147483647;padding:10px 18px;border-radius:999px;font:500 14px/1.2 Roboto,Arial,sans-serif;color:#fff;background:${bad ? '#b3261e' : '#1a1a1a'};box-shadow:0 6px 24px rgba(0,0,0,.35)`;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  function send(el) {
    const url = videoUrl();
    const fromPopup = !!sharedUrl(); // the page title belongs to the page, not necessarily the shared video: let Mindspace read the title itself
    const onThisPage = /\/(watch|shorts)/.test(location.pathname) && url.includes(new URL(location.href).searchParams.get('v') || location.pathname);
    const title = (!fromPopup || onThisPage) && !/^\/?$/.test(location.pathname) ? (document.title || '').replace(/^\(\d+\)\s*/, '').replace(/ - YouTube$/, '') : '';
    try {
      chrome.runtime.sendMessage({ type: 'save', url, title }, (r) => {
        const ok = r && r.ok;
        if (el) el.setAttribute('data-state', ok ? 'done' : 'error');
        toast(ok ? 'Saved to Mindspace' : ((r && r.error) || 'Could not save to Mindspace'), !ok);
        // closes the share popup after a successful save
        if (ok) document.querySelector('ytd-unified-share-panel-renderer #close-button button, yt-share-panel-view-model [aria-label="Close"], tp-yt-paper-dialog #close-button button')?.click();
      });
    } catch { toast('Reload the page, then try again', true); }
  }

  function tile() {
    const b = document.createElement('button');
    b.setAttribute(MARK, 'tile');
    b.type = 'button';
    b.title = 'Save to Mindspace';
    b.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;background:none;border:0;cursor:pointer;padding:6px 10px;min-width:72px;color:inherit;font:400 12px Roboto,Arial,sans-serif';
    const img = document.createElement('img');
    img.src = ICON; img.width = 48; img.height = 48; img.alt = '';
    img.style.cssText = 'width:48px;height:48px;border-radius:50%';
    const label = document.createElement('span');
    label.textContent = 'Mindspace';
    b.append(img, label);
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); send(b); });
    return b;
  }

  // The row of share targets (WhatsApp, Facebook, X, Email...) inside the Share popup.
  function targetsRow() {
    const first = document.querySelector('yt-share-target-renderer, yt-share-target-view-model, ytd-unified-share-panel-renderer #targets, yt-share-panel-view-model #targets');
    if (!first) return null;
    return first.matches('#targets') ? first : (first.closest('#targets') || first.parentElement);
  }

  function inject() {
    const row = targetsRow();
    if (row && !row.querySelector(`[${MARK}="tile"]`)) row.insertBefore(tile(), row.firstChild);
  }

  // A small button next to the video's own Share button, for when the popup layout is different.
  function bar() {
    const buttons = document.querySelector('#top-level-buttons-computed, ytd-menu-renderer #top-level-buttons-computed');
    if (!buttons || buttons.querySelector(`[${MARK}="bar"]`)) return;
    const b = document.createElement('button');
    b.setAttribute(MARK, 'bar');
    b.type = 'button';
    b.title = 'Save this video to Mindspace';
    b.textContent = '✦ Mindspace';
    b.style.cssText = 'margin-left:8px;height:36px;padding:0 14px;border:0;border-radius:18px;cursor:pointer;font:500 14px Roboto,Arial,sans-serif;background:var(--yt-spec-badge-chip-background,#f2f2f2);color:var(--yt-spec-text-primary,#0f0f0f)';
    b.addEventListener('click', () => send(b));
    buttons.appendChild(b);
  }

  let timer = 0;
  new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => { timer = 0; inject(); bar(); }, 150);
  }).observe(document.documentElement, { childList: true, subtree: true });
  inject(); bar();
})();
