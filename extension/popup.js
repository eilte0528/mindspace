const $ = (id) => document.getElementById(id);
chrome.storage.local.get('token', (s) => { if (s.token) $('token').value = s.token; });

$('save').onclick = async () => {
  const token = $('token').value.trim();
  if (!token) { $('msg').textContent = 'Paste the token first.'; return; }
  chrome.storage.local.set({ token });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let selection = '';
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => String(getSelection()) });
    selection = (r.result || '').trim();
  } catch { /* restricted page */ }
  try {
    const res = await fetch('http://127.0.0.1:47321/save', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-mind-token': token },
      body: JSON.stringify({ url: tab.url, title: tab.title, selection }),
    });
    $('msg').textContent = res.ok ? (selection ? 'Highlight saved.' : 'Page saved.') : 'Rejected. Check the token and that the app is running.';
  } catch { $('msg').textContent = 'Could not reach the app. Is Mindspace running?'; }
};
