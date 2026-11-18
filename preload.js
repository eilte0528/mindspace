const { contextBridge, ipcRenderer, webUtils } = require('electron');

const inv = (c) => (...a) => ipcRenderer.invoke(c, ...a);
const on = (c) => (cb) => ipcRenderer.on(c, (_e, p) => cb(p));

contextBridge.exposeInMainWorld('mind', {
  load: inv('db:load'),
  save: inv('db:save'),
  saveSync: (c) => ipcRenderer.sendSync('db:saveSync', c),
  revealDb: inv('db:reveal'),
  fetchPage: inv('web:fetch'),
  openExternal: inv('open:external'),
  setTheme: inv('theme:set'),
  getSettings: inv('settings:get'),
  setKey: inv('settings:setKey'),
  chooseSync: inv('sync:choose'),
  stopSync: inv('sync:stop'),
  syncPull: inv('sync:pull'),
  syncPush: inv('sync:push'),
  exportHtml: inv('export:html'),
  storeImage: inv('media:put'),
  ocr: inv('ocr:run'),
  detectUrls: inv('detect:urls'),
  pickVideos: inv('video:pick'),
  fileUrl: inv('file:url'),
  openPath: inv('path:open'),
  pathForFile: (f) => webUtils.getPathForFile(f),
  getStats: inv('stats:get'),
  importPick: inv('import:pick'),
  exportBackup: inv('backup:export'),
  importBackup: inv('backup:import'),
  aiEnrich: inv('ai:enrich'),
  onQuickSave: on('quick-save'),
  onExtSave: on('ext-save'),
});
