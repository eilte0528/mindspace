// Sends saves to the Mindspace desktop app (only on this computer, 127.0.0.1) and adds a right-click menu.
const ENDPOINT = 'http://127.0.0.1:47321/save';

async function save(payload) {
  const { token } = await chrome.storage.local.get('token');
  if (!token) return { ok: false, error: 'Open the Mindspace Saver icon once and paste the token from Mindspace settings.' };
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-mind-token': token },
      body: JSON.stringify(payload),
    });
    return res.ok ? { ok: true } : { ok: false, error: 'Rejected. Check the token.' };
  } catch {
    return { ok: false, error: 'Could not reach Mindspace. Is the app running?' };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg && msg.type === 'save') {
    save({ url: String(msg.url || ''), title: String(msg.title || ''), selection: String(msg.selection || '') }).then(reply);
    return true; // answer asynchronously
  }
  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'mindspace-save', title: 'Save to Mindspace', contexts: ['page', 'link', 'selection', 'image', 'video'] });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'mindspace-save') return;
  const url = info.linkUrl || info.srcUrl || info.pageUrl || (tab && tab.url) || '';
  const r = await save({ url, title: info.linkUrl ? '' : (tab && tab.title) || '', selection: info.selectionText || '' });
  if (tab && tab.id != null) {
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (text) => alert(text),
      args: [r.ok ? 'Saved to Mindspace' : r.error],
    }).catch(() => {});
  }
});
