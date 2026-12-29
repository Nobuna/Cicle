/* preload.js — 向渲染进程暴露桌面能力（contextIsolation 安全隔离） */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cicle', {
  isDesktop: true,
  platform: process.platform,
  pickPath: opts => ipcRenderer.invoke('cicle:pick-path', opts || {}),
  checkPaths: list => ipcRenderer.invoke('cicle:check-paths', list || []),
  openPath: target => ipcRenderer.invoke('cicle:open-path', target),
  openPathAs: opts => ipcRenderer.invoke('cicle:open-path-as', opts || {}),
  openExternal: url => ipcRenderer.invoke('cicle:open-external', url),
  showInFolder: target => ipcRenderer.invoke('cicle:show-in-folder', target),
  extractIcon: target => ipcRenderer.invoke('cicle:extract-icon', target),
  scanCovers: target => ipcRenderer.invoke('cicle:scan-covers', target),
  scanGames: dir => ipcRenderer.invoke('cicle:scan-games', dir),
  exportData: json => ipcRenderer.invoke('cicle:export-data', json),
  importData: json => ipcRenderer.invoke('cicle:import-data', json),
  getVersion: () => ipcRenderer.invoke('cicle:version'),
  checkUpdate: force => ipcRenderer.invoke('cicle:check-update', !!force),
  getCloseAction: () => ipcRenderer.invoke('cicle:close-action-get'),
  setCloseAction: action => ipcRenderer.invoke('cicle:close-action-set', action),
  onCloseActionChange: cb => ipcRenderer.on('cicle:close-action-changed', (_event, action) => cb(action)),
  dpapiSeal: text => ipcRenderer.invoke('cicle:dpapi-seal', text),
  dpapiUnseal: data => ipcRenderer.invoke('cicle:dpapi-unseal', data),
  getTheme: () => ipcRenderer.invoke('cicle:theme-get'),
  setTheme: theme => ipcRenderer.invoke('cicle:theme-set', theme),
  winControl: action => ipcRenderer.invoke('cicle:win-control', action),
  winState: () => ipcRenderer.invoke('cicle:win-state'),
  onWinStateChanged: cb => ipcRenderer.on('cicle:win-state-changed', (_event, state) => cb(state || {})),
  onShowConfirm: cb => ipcRenderer.on('cicle:show-confirm', (_event, payload) => cb(payload || {})),
  sendConfirmResult: payload => ipcRenderer.invoke('cicle:confirm-result', payload || {}),
  launchGame: opts => ipcRenderer.invoke('cicle:launch-game', opts || {}),
  launchAssistant: opts => ipcRenderer.invoke('cicle:launch-assistant', opts || {}),
  stopGame: id => ipcRenderer.invoke('cicle:stop-game', id),
  getRunningGames: () => ipcRenderer.invoke('cicle:running-games'),
  onGameExited: cb => ipcRenderer.on('cicle:game-exited', (_event, payload) => cb(payload || {})),
  onGameStarted: cb => ipcRenderer.on('cicle:game-started', (_event, payload) => cb(payload || {})),
  setTrayRecent: list => ipcRenderer.invoke('cicle:set-tray-recent', list || []),
  getTrayMenuLabels: () => ipcRenderer.invoke('cicle:tray-menu-labels'),
  activateTrayItem: label => ipcRenderer.invoke('cicle:tray-activate', label),
  hideToTray: () => ipcRenderer.invoke('cicle:hide-to-tray'),
  getTrayState: () => ipcRenderer.invoke('cicle:tray-state'),
  igdbStatus: () => ipcRenderer.invoke('cicle:igdb-status'),
  igdbSave: opts => ipcRenderer.invoke('cicle:igdb-save', opts || {}),
  igdbClear: () => ipcRenderer.invoke('cicle:igdb-clear'),
  igdbSearch: query => ipcRenderer.invoke('cicle:igdb-search', { query }),
  igdbCover: url => ipcRenderer.invoke('cicle:igdb-cover', url)
});

// 给页面打上桌面端标记（用于标题栏拖拽区域与窗口按钮留白）
window.addEventListener('DOMContentLoaded', () => {
  document.body.classList.add('is-electron');
});
