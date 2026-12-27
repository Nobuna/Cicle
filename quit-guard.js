/* quit-guard.js — 退出前「有游戏正在运行」确认框的构造与判定（纯逻辑，便于单测） */
const path = require('path');

/* 没有运行中的游戏返回 null；有则返回 showMessageBox 参数 */
function buildQuitDialog(runningGames) {
  const size = runningGames && typeof runningGames.size === 'number' ? runningGames.size : 0;
  if (!size) return null;
  // 优先显示游戏名（renderer 启动游戏时传来的 title），没有才回退进程文件名
  const names = Array.from(new Set(Array.from(runningGames.values())
    .map(e => {
      if (!e) return '';
      const title = typeof e.title === 'string' ? e.title.trim() : '';
      return title || (e.path ? path.basename(e.path) : '');
    })
    .filter(Boolean)));
  const shown = names.slice(0, 5);
  const more = names.length - shown.length;
  const line = shown.join('、') + (more > 0 ? ' 等 ' + names.length + ' 个' : '');
  const detail = '退出 Cicle 不会关闭这些游戏，但将无法继续计时或用 Cicle 停止它们。'
    + (line ? '\n\n运行中：' + line : '');
  return {
    type: 'warning',
    title: 'Cicle · 游戏仍在运行',
    message: '有 ' + size + ' 个游戏正在运行，确定退出？',
    detail,
    buttons: ['仍要退出', '取消'],
    defaultId: 1,
    cancelId: 1,
    noLink: true
  };
}

/* 只有点「仍要退出」(response 0) 才放行；取消/关闭/异常一律不退出 */
function canQuit(response) { return response === 0; }

module.exports = { buildQuitDialog, canQuit };
