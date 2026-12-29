/* main.js — Cicle 桌面版主进程：窗口、托盘、关闭行为、原生文件选择、启动游戏 / 助手 */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, Tray, nativeImage, net, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { buildQuitDialog, canQuit } = require('./quit-guard');
const { normalizeCreds, createClient } = require('./igdb');

// 界面源码统一放在 desktop/renderer（桌面版是唯一维护版本；game-library 仅作早期网页设计稿存档）
const RENDERER_DIR = path.join(__dirname, 'renderer');

// 轻量检查更新的 GitHub 仓库：首次推送后替换为 '<你的 GitHub 用户名>/cicle'，也可用环境变量覆盖
const UPDATE_REPO = process.env.CICLE_UPDATE_REPO || 'Nobuna/Cicle';

let mainWin = null;
let tray = null;
let trayRecent = []; // 渲染层同步的最近游玩游戏：[{ id, title, path, runAsAdmin }]
let isQuitting = false;
let trayHintShown = false;
let closeDialogOpen = false;
let closeAction = 'ask'; // 'ask' 每次询问 | 'tray' 最小化到托盘 | 'quit' 直接退出

/* ---------- 设置持久化（%APPDATA%/Cicle/cicle-settings.json） ---------- */
function settingsFile() { return path.join(app.getPath('userData'), 'cicle-settings.json'); }
function loadSettings() {
  try {
    const o = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    return o && typeof o === 'object' ? o : {};
  } catch (e) { return {}; }
}
function saveSettings(patch) {
  try {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(Object.assign(loadSettings(), patch), null, 2), 'utf8');
    return true;
  } catch (e) { return false; }
}
function normalizeCloseAction(v) { return v === 'tray' || v === 'quit' ? v : 'ask'; }

/* ---------- 外观主题：右上角系统按钮由渲染层自绘玻璃按钮，避免原生覆盖层色块割裂 ---------- */
function currentTheme() { return loadSettings().theme === 'light' ? 'light' : 'dark'; }

/* ---------- 系统托盘 ---------- */
function createTray() {
  if (tray) return;
  let icon = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.ico'));
  if (icon.isEmpty()) icon = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png'));
  tray = new Tray(icon);
  tray.setToolTip('Cicle 游戏库');
  refreshTrayMenu();
  tray.on('click', () => showMainWindow());
  tray.on('double-click', () => showMainWindow());
}

/* 托盘右键菜单：列出最近游玩的游戏，点一下直接启动/停止，不打开主界面 */
function buildTrayMenu() {
  const tpl = [
    { label: '显示主界面', click: () => showMainWindow() },
    { type: 'separator' }
  ];
  if (trayRecent.length) {
    tpl.push({ label: '最近游玩', enabled: false });
    trayRecent.slice(0, 6).forEach(item => {
      const running = runningGames.has(item.id);
      tpl.push({
        label: (running ? '■ 停止 · ' : '') + item.title,
        click: () => {
          if (runningGames.has(item.id)) stopGameById(item.id);
          else launchGameOpts(item);
        }
      });
    });
    tpl.push({ type: 'separator' });
  }
  tpl.push({ label: '退出 Cicle', click: () => requestQuit() });
  return tpl;
}
function refreshTrayMenu() {
  if (!tray) return;
  try { tray.setContextMenu(Menu.buildFromTemplate(buildTrayMenu())); } catch (e) { /* ignore */ }
}
function notifyGameStarted(payload) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('cicle:game-started', payload);
}

/* 窗口淡入/淡出：托盘唤出与收回时避免硬切，用缓出曲线过渡 */
let fadeTimer = 0;
function setWindowFade(to, ms, done) {
  if (!mainWin || mainWin.isDestroyed()) return;
  clearTimeout(fadeTimer);
  const start = Date.now();
  let from = 1;
  try { from = mainWin.getOpacity(); } catch (e) {}
  const step = () => {
    if (!mainWin || mainWin.isDestroyed()) return;
    const t = Math.min(1, (Date.now() - start) / ms);
    const eased = 1 - Math.pow(1 - t, 3);
    try { mainWin.setOpacity(Math.max(0, Math.min(1, from + (to - from) * eased))); } catch (e) {}
    if (t < 1) fadeTimer = setTimeout(step, 16);
    else if (done) done();
  };
  step();
}

function showMainWindow(soft) {
  if (!mainWin || mainWin.isDestroyed()) { createWindow(); return; }
  const wasHidden = !mainWin.isVisible();
  if (soft && wasHidden) { try { mainWin.setOpacity(0); } catch (e) {} }
  if (wasHidden) mainWin.show();
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.focus();
  if (soft && wasHidden) setWindowFade(1, 260);
}

function hideToTray(soft) {
  if (!mainWin || mainWin.isDestroyed()) return;
  createTray();
  if (soft) {
    setWindowFade(0, 180, () => {
      if (!mainWin || mainWin.isDestroyed()) return;
      mainWin.hide();
      try { mainWin.setOpacity(1); } catch (e) {}
    });
  } else {
    mainWin.hide();
    try { mainWin.setOpacity(1); } catch (e) {}
  }
  if (!trayHintShown && tray && process.platform === 'win32' && typeof tray.displayBalloon === 'function') {
    trayHintShown = true;
    try {
      tray.displayBalloon({
        iconType: 'info',
        title: 'Cicle',
        content: 'Cicle 已最小化到系统托盘，点击托盘图标可重新打开。'
      });
    } catch (e) { /* 某些系统不支持气泡提示，忽略 */ }
  }
}

function quitApp() {
  isQuitting = true;
  app.quit();
}

/* ---------- 统一确认弹窗：主进程发起、渲染层毛玻璃弹窗显示、IPC 回传结果 ---------- */
let confirmSeq = 0;
const pendingConfirms = new Map();
function askRendererConfirm(opts, fallback) {
  return new Promise(resolve => {
    if (!mainWin || mainWin.isDestroyed() || !mainWin.webContents) { resolve(fallback); return; }
    const id = ++confirmSeq;
    const timer = setTimeout(() => {
      if (pendingConfirms.delete(id)) resolve(fallback);
    }, 120000);
    pendingConfirms.set(id, r => { clearTimeout(timer); resolve(r || fallback); });
    try { mainWin.webContents.send('cicle:show-confirm', Object.assign({ id: id }, opts)); }
    catch (e) { pendingConfirms.delete(id); clearTimeout(timer); resolve(fallback); }
  });
}

/* 有游戏正在运行时，真正退出前再确认一次：说明游戏不会被关闭，但 Cicle 不再计时/停止 */
async function confirmGamesRunning() {
  const opts = buildQuitDialog(runningGames);
  if (!opts) return true;
  // 主窗口藏在托盘里时，先柔和唤出窗口并等首帧稳定，再让确认弹窗浮现
  showMainWindow(true);
  await new Promise(r => setTimeout(r, 180));
  let response = 1;
  try {
    const r = await askRendererConfirm({
      title: opts.message,
      detail: opts.detail,
      icon: 'danger',
      buttons: [{ label: '取消', value: 1, primary: true }, { label: '仍要退出', value: 0, danger: true }],
      cancelIndex: 0
    }, { response: 1 });
    response = r && Number.isFinite(r.response) ? r.response : 1;
  } catch (e) { response = 1; }
  return canQuit(response);
}

async function requestQuit() {
  if (closeDialogOpen) return;
  closeDialogOpen = true;
  const wasTray = !!(mainWin && !mainWin.isDestroyed() && !mainWin.isVisible());
  let allow = false;
  try {
    allow = await confirmGamesRunning();
  } finally {
    closeDialogOpen = false;
  }
  if (!allow) {
    // 原本是最小化到托盘的，取消退出后柔和收回，避免窗口莫名弹着
    if (wasTray) hideToTray(true);
    return;
  }
  quitApp();
}

/* ---------- 点击关闭按钮：询问 / 最小化到托盘 / 直接退出 ---------- */
async function handleWindowClose(e) {
  if (isQuitting) return; // 真正退出时放行
  e.preventDefault();
  if (closeDialogOpen) return;
  if (closeAction === 'tray') { hideToTray(); return; }
  if (closeAction === 'quit') { requestQuit(); return; }

  closeDialogOpen = true;
  let result = { response: 2, checkboxChecked: false };
  try {
    result = await askRendererConfirm({
      title: '要退出 Cicle，还是最小化到系统托盘？',
      detail: '最小化到托盘后程序继续在后台运行，点击任务栏右下角的 Cicle 图标即可重新打开。',
      icon: 'info',
      buttons: [
        { label: '最小化到托盘', value: 0, primary: true },
        { label: '退出 Cicle', value: 1 },
        { label: '取消', value: 2 }
      ],
      checkbox: true,
      cancelIndex: 2
    }, { response: 2, checkboxChecked: false });
    result = { response: result.response, checkboxChecked: !!result.checkboxChecked };
  } catch (e) {
    result = { response: 2, checkboxChecked: false };
  } finally {
    closeDialogOpen = false;
  }

  if (result.response === 2) return; // 取消：什么都不做
  const action = result.response === 1 ? 'quit' : 'tray';
  if (result.checkboxChecked) {
    closeAction = action;
    saveSettings({ closeAction: action });
    if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('cicle:close-action-changed', action);
  }
  if (action === 'tray') hideToTray();
  else requestQuit();
}

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 900,
    minHeight: 620,
    show: false,
    backgroundColor: currentTheme() === 'light' ? '#f7f9fd' : '#14151a',
    title: 'Cicle',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  });

  try { mainWin.setWindowButtonVisibility(false); } catch (e) { /* 忽略不支持的平台 */ }
  mainWin.on('maximize', () => {
    if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('cicle:win-state-changed', { maximized: true });
  });
  mainWin.on('unmaximize', () => {
    if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('cicle:win-state-changed', { maximized: false });
  });
  mainWin.once('ready-to-show', () => mainWin.show());
  mainWin.loadFile(path.join(RENDERER_DIR, 'index.html'));

  // 页面内 window.open / target=_blank 交给系统默认浏览器
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWin.on('close', handleWindowClose);
  mainWin.on('closed', () => { mainWin = null; });
}

/* ---------- 正在运行的游戏进程 ----------
 * runningGames: gameId -> { child, pid, path, pids[], monitor, finalize, rootExited }
 * 很多游戏是「启动器」：launcher.exe 拉起真正的游戏进程后自己就退出了。
 * 所以不能只看直接子进程的 exit，而是用 PowerShell 监控整棵进程树（含子孙进程）：
 * 根进程退出后只要还有子孙进程存活就仍算运行中，全部退出才通知界面恢复播放键。
 */
const runningGames = new Map();

function notifyGameExited(payload) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('cicle:game-exited', payload);
}

/* 把快捷方式的参数字符串拆成数组（支持带引号参数） */
function splitArgs(raw) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(String(raw || '')))) out.push(m[1] != null ? m[1] : (m[2] != null ? m[2] : m[3]));
  return out;
}

/* Windows Toolhelp32Snapshot 进程快照：比 WMI 的 Get-CimInstance 快一个数量级
 * （实测本机 WMI 单次约 9 秒，Toolhelp 约 0.5 秒），编译一次后每拍直接取全系统 PID/PPID。 */
const PROC_SNAP_TYPE = [
  "Add-Type -TypeDefinition @'",
  'using System;',
  'using System.Text;',
  'using System.Runtime.InteropServices;',
  'public static class CicleProcSnap {',
  '  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]',
  '  public struct ENTRY {',
  '    public uint dwSize, cntUsage, th32ProcessID, th32DefaultHeapID, th32ModuleID, cntThreads, th32ParentProcessID;',
  '    public int pcPriClassBase; public uint dwFlags;',
  '    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile;',
  '  }',
  '  [DllImport("kernel32.dll")] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);',
  '  [DllImport("kernel32.dll")] static extern bool Process32First(IntPtr h, ref ENTRY e);',
  '  [DllImport("kernel32.dll")] static extern bool Process32Next(IntPtr h, ref ENTRY e);',
  '  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);',
  '  public static string Dump() {',
  '    var sb = new StringBuilder();',
  '    IntPtr h = CreateToolhelp32Snapshot(2, 0);',
  '    if (h == new IntPtr(-1)) return "";',
  '    var e = new ENTRY(); e.dwSize = (uint)Marshal.SizeOf(typeof(ENTRY));',
  '    if (Process32First(h, ref e)) {',
  '      do { sb.Append(e.th32ProcessID).Append(",").Append(e.th32ParentProcessID).Append(",").Append(e.szExeFile).Append(";"); }',
  '      while (Process32Next(h, ref e));',
  '    }',
  '    CloseHandle(h);',
  '    return sb.ToString();',
  '  }',
  '}',
  "'@"
].join('\n');

/* 进程树监控：每拍刷新子孙进程集合，输出 "PIDS 1,2,3"；全部退出输出 "EXITED" 并结束 */
function buildTreeMonitorScript(rootPid, ownerPid, gameProcess) {
  const gp = cleanGameProcess(gameProcess);
  return [
    "$ErrorActionPreference = 'SilentlyContinue'",
    PROC_SNAP_TYPE,
    '$root = ' + rootPid,
    '$owner = ' + ownerPid,
    '$gameProc = ' + psQuote(gp.toLowerCase()),
    "$tracked = New-Object 'System.Collections.Generic.HashSet[int]'",
    '[void]$tracked.Add($root)',
    '$t0 = Get-Date',
    'while ($true) {',
    '  if (-not (Get-Process -Id $owner -ErrorAction SilentlyContinue)) { break }',
    '  $raw = [CicleProcSnap]::Dump()',
    "  $procs = foreach ($r in @($raw.Split(';') | Where-Object { $_ })) { $a = $r.Split(','); [pscustomobject]@{ C = [int]$a[0]; P = [int]$a[1]; N = $(if ($a.Length -gt 2) { ($a[2] -split '[\\\\/]')[-1].ToLower() } else { '' }) } }",
    "  $alive = New-Object 'System.Collections.Generic.HashSet[int]'",
    '  foreach ($p in $procs) { [void]$alive.Add($p.C) }',
    '  $changed = $true',
    '  while ($changed) {',
    '    $changed = $false',
    '    foreach ($p in $procs) {',
    '      if ($tracked.Contains($p.P) -and -not $tracked.Contains($p.C)) { [void]$tracked.Add($p.C); $changed = $true }',
    '    }',
    '  }',
    '  foreach ($id in @($tracked)) { if (-not $alive.Contains($id)) { [void]$tracked.Remove($id) } }',
    '  if ($gameProc -ne "" -and $tracked.Count -gt 0) {',
    '    $matched = @($procs | Where-Object { $_.N -eq $gameProc -and $tracked.Contains($_.C) })',
    '    if ($matched.Count -gt 0) {',
    "      $gameIds = New-Object 'System.Collections.Generic.HashSet[int]'",
    '      foreach ($m in $matched) { [void]$gameIds.Add($m.C) }',
    '      $changed = $true',
    '      while ($changed) {',
    '        $changed = $false',
    '        foreach ($p in $procs) {',
    '          if ($gameIds.Contains($p.P) -and -not $gameIds.Contains($p.C)) { [void]$gameIds.Add($p.C); $changed = $true }',
    '        }',
    '      }',
    '      $tracked = $gameIds',
    '    }',
    '  }',
    "  if ($tracked.Count -eq 0) { [Console]::Out.WriteLine('EXITED'); break }",
    "  $ids = ($tracked | Sort-Object) -join ','",
    "  [Console]::Out.WriteLine('PIDS ' + $ids)",
    '  $age = ((Get-Date) - $t0).TotalSeconds',
    '  if ($age -lt 20) { Start-Sleep -Milliseconds 600 } else { Start-Sleep -Milliseconds 1500 }',
    '}'
  ].join('\n');
}

/* 游戏进程名收敛为纯文件名（防 PowerShell 注入，也避免填了全路径匹配不上） */
function cleanGameProcess(raw) {
  const s = String(raw || '').trim().replace(/.*[\\/]/, '').toLowerCase();
  return /^[a-z0-9_.\-\u4e00-\u9fa5]+\.(exe|com)$/.test(s) ? s : '';
}

function startTreeMonitor(id, entry) {
  if (process.platform !== 'win32') return;
  let ps;
  try {
    ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', buildTreeMonitorScript(entry.pid, process.pid, entry.gameProcess)], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore']
    });
  } catch (e) { return; }
  entry.monitor = ps;
  let buf = '';
  const handleLine = line => {
    if (line.indexOf('PIDS ') === 0) {
      const list = line.slice(5).split(',').map(n => Number(n)).filter(n => Number.isFinite(n) && n > 0);
      if (list.length) entry.pids = list;
    } else if (line === 'EXITED') {
      entry.finalize({ code: 0, exited: true });
    }
  };
  ps.stdout.on('data', chunk => {
    buf += chunk.toString('utf8');
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      handleLine(buf.slice(0, idx).trim());
      buf = buf.slice(idx + 1);
    }
  });
  ps.once('error', () => {
    entry.monitor = null;
    if (entry.rootExited) entry.finalize({ code: 0 });
  });
  ps.once('exit', () => {
    entry.monitor = null;
    // 监控进程意外结束（且游戏还没被收尾）：直接收尾，避免按钮一直卡在停止态
    if (runningGames.get(id) === entry) entry.finalize({ code: 0 });
  });
}

/* ---------- 启动 / 停止游戏（含 UAC 提权支持） ---------- */
function makeEntry(id, pid, target, title, gameProcess) {
  const entry = { child: null, pid, path: target, title: title || '', pids: pid ? [pid] : [], monitor: null, finalize: null, rootExited: false, elevated: false, startedAt: Date.now(), gameProcess: cleanGameProcess(gameProcess) };
  runningGames.set(id, entry);
  refreshTrayMenu();
  let done = false;
  entry.finalize = payload => {
    if (done) return;
    done = true;
    if (runningGames.get(id) === entry) runningGames.delete(id);
    if (entry.monitor) { try { entry.monitor.kill(); } catch (e) { /* ignore */ } entry.monitor = null; }
    refreshTrayMenu();
    notifyGameExited(Object.assign({ id }, payload || {}));
  };
  return entry;
}

function attachChild(entry, child) {
  entry.child = child;
  child.unref();
  child.once('error', err => entry.finalize({ error: (err && err.message) || '启动失败' }));
  child.once('exit', (code, signal) => {
    entry.rootExited = true;
    // 有进程树监控时由监控判断「子孙进程是否还活着」；没有监控（非 Windows / 启动失败）则直接收尾
    if (!entry.monitor) entry.finalize({ code, signal });
  });
}

/* 直接 CreateProcess 启动，等待 spawn / error 事件确认是否成功 */
function trySpawnDirect(exe, target, args) {
  return new Promise(resolve => {
    let child;
    try {
      child = spawn(exe, args, {
        cwd: path.dirname(target),
        detached: true,       // 与 Cicle 解耦：退出 Cicle 不会连带关掉正在运行的游戏
        windowsHide: true,    // 批处理/控制台程序不弹黑框
        stdio: 'ignore'
      });
    } catch (e) { resolve({ ok: false, error: e }); return; }
    let settled = false;
    let lastErr = null;
    const finish = ok => {
      if (settled) return;
      settled = true;
      child.removeListener('spawn', onSpawn);
      child.removeListener('error', onError);
      resolve(ok ? { ok: true, child } : { ok: false, error: lastErr });
    };
    const onSpawn = () => finish(true);
    const onError = err => { lastErr = err; finish(false); };
    child.once('spawn', onSpawn);
    child.once('error', onError);
    setTimeout(() => { if (!settled) finish(true); }, 1500);
  });
}

function runPowerShell(script) {
  return new Promise(resolve => {
    let out = '';
    try {
      const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      ps.stdout.on('data', d => { out += d.toString('utf8'); });
      ps.once('error', () => resolve(''));
      ps.once('exit', () => resolve(out));
    } catch (e) { resolve(''); }
  });
}

function psQuote(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }

/* 把参数数组拼成 Windows 命令行字符串（带空格/引号的参数用双引号包住） */
function buildArgString(args) {
  return (args || []).map(a => {
    const s = String(a);
    if (s === '' || /[\s"]/.test(s)) return '"' + s.replace(/"/g, '\\"') + '"';
    return s;
  }).join(' ');
}

/* 需要管理员权限的程序（manifest 含 requireAdministrator）：普通 CreateProcess 会启动失败，
 * 改用 PowerShell Start-Process -Verb RunAs（弹 UAC 确认）启动并拿回 PID，再用同一套进程树监控跟踪 */
async function launchElevated(exe, target, args) {
  const argPart = (args && args.length) ? ' -ArgumentList ' + psQuote(buildArgString(args)) : '';
  const script = [
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    "$ErrorActionPreference = 'Stop'",
    'try {',
    '  $p = Start-Process -FilePath ' + psQuote(exe) + ' -WorkingDirectory ' + psQuote(path.dirname(target)) + ' -Verb RunAs -PassThru' + argPart,
    "  if ($p -ne $null -and $p.Id -gt 0) { Write-Output ('OK ' + $p.Id) } else { Write-Output 'ERR 无法获取进程号' }",
    '} catch {',
    "  Write-Output ('ERR ' + $_.Exception.Message)",
    '}'
  ].join('\n');
  const out = (await runPowerShell(script)).trim();
  const m = /OK\s+(\d+)/.exec(out);
  if (m) return { ok: true, pid: Number(m[1]) };
  let msg = (/ERR\s*(.*)/.exec(out) || [])[1] || '提权启动失败';
  msg = msg.replace(/\s+/g, ' ').trim();
  if (/cancel|取消/i.test(msg)) msg = '已取消管理员授权（UAC）';
  return { ok: false, error: msg };
}

/* 提权结束进程树（游戏进程以管理员身份运行时，普通 taskkill 无权结束） */
function elevatedKillPids(pids) {
  const inner = pids.map(p => 'taskkill /pid ' + Number(p) + ' /F').join('; ');
  const script = [
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    "$ErrorActionPreference = 'SilentlyContinue'",
    'try {',
    "  $p = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-NonInteractive','-Command', " + psQuote(inner) + ") -Verb RunAs -WindowStyle Hidden -Wait -PassThru",
    "  Write-Output ('EXIT ' + $p.ExitCode)",
    "} catch { Write-Output ('ERR ' + $_.Exception.Message) }"
  ].join('\n');
  return runPowerShell(script).then(out => /EXIT\s+0/.test(out));
}

/* 启动并跟踪游戏进程：forceElevated=true 时直接走 UAC 提权；否则先直接启动，失败再提权。
 * 返回 { entry } / { error } / null（不支持的格式） */
async function spawnGame(id, target, extraArgs, forceElevated, title, gameProcess) {
  const exeLike = /\.(exe|com)$/i.test(target);
  const batchLike = /\.(bat|cmd)$/i.test(target);
  if (!exeLike && !batchLike) return null;
  const exe = exeLike ? target : (process.env.ComSpec || 'cmd.exe');
  const args = batchLike ? ['/c', target] : (extraArgs || []);

  if (!forceElevated) {
    const direct = await trySpawnDirect(exe, target, args);
    if (direct.ok) {
      const entry = makeEntry(id, direct.child.pid, target, title, gameProcess);
      attachChild(entry, direct.child);
      startTreeMonitor(id, entry);
      return { entry };
    }
  }
  // 提权启动（用户设置了「以管理员身份运行」，或普通启动失败）
  const elev = await launchElevated(exe, target, args);
  if (elev.ok) {
    const entry = makeEntry(id, elev.pid, target, title, gameProcess);
    entry.elevated = true;
    startTreeMonitor(id, entry);
    return { entry };
  }
  return { error: elev.error || (direct.error && direct.error.message) || '启动失败' };
}

/* 退出 Cicle 时只停掉监控进程，不关掉用户正在运行的游戏 */
function stopAllTreeMonitors() {
  runningGames.forEach(entry => {
    if (entry.monitor) { try { entry.monitor.kill(); } catch (e) { /* ignore */ } entry.monitor = null; }
  });
}

/* 按需查询某进程当前仍在运行的整棵子孙进程（停止游戏时用，避免监控还没刷新到最新 PIDS） */
function queryTreePids(rootPid) {
  if (process.platform !== 'win32' || !rootPid) return Promise.resolve([]);
  const script = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    PROC_SNAP_TYPE,
    '$root = ' + Number(rootPid),
    "$t = New-Object 'System.Collections.Generic.HashSet[int]'",
    '[void]$t.Add($root)',
    '$raw = [CicleProcSnap]::Dump()',
    "  $procs = foreach ($r in @($raw.Split(';') | Where-Object { $_ })) { $a = $r.Split(','); [pscustomobject]@{ C = [int]$a[0]; P = [int]$a[1] } }",
    '$alive = New-Object \'System.Collections.Generic.HashSet[int]\'',
    'foreach ($p in $procs) { [void]$alive.Add($p.C) }',
    '$c = $true',
    'while ($c) {',
    '  $c = $false',
    '  foreach ($p in $procs) {',
    '    if ($t.Contains($p.P) -and -not $t.Contains($p.C)) { [void]$t.Add($p.C); $c = $true }',
    '  }',
    '}',
    '$out = @()',
    'foreach ($id in @($t)) { if ($alive.Contains($id)) { $out += $id } }',
    "($out | Sort-Object) -join ','"
  ].join('\n');
  return new Promise(resolve => {
    try {
      const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      let out = '';
      ps.stdout.on('data', d => { out += d.toString('utf8'); });
      ps.once('error', () => resolve([]));
      ps.once('exit', () => {
        const list = out.trim().split(/[\r\n,]+/).map(n => Number(n.trim())).filter(n => Number.isFinite(n) && n > 0);
        resolve(list);
      });
    } catch (e) { resolve([]); }
  });
}

/* ---------- 路径工具 ---------- */
function cleanPath(raw) {
  let p = String(raw || '').trim();
  if (!p) return '';
  if ((p.startsWith('"') && p.endsWith('"')) || (p.startsWith("'") && p.endsWith("'"))) p = p.slice(1, -1).trim();
  return p;
}

/* ---------- 扫描入库：分层识别文件夹里的游戏候选 ----------
 * A 平台清单（Steam/Epic/GOG）· B 游戏目录结构 · C 引擎/依赖特征 · D 仅裸 exe
 * 只做本地只读扫描，结果交给用户勾选确认，不自动入库。 */
const GAME_SYS_SEG = /^(windows|winsxs|system32|syswow64|drivers|driverstore|programdata|\$recycle\.bin|recovery|perflogs|msocache|appdata|application data)$/i;
const GAME_SKIP_DIR = /^(node_modules|__pycache__|\.git|cache|caches|logs?|temp|tmp|screenshots?|screens|crashdumps?|backup|fonts|audio|sounds?|videos?|movies|localization|locale|diagnosis|diagnosis_tool|hardware|repair|updater|downloads?|tools?|utils?|crashreport|installer|uninstall|_commonredist)$/i;
const GAME_HARD_SKIP = /^(unins000|uninst|uninstall|uninstaller|vcredist|dxsetup|directx|redist|crashhandler|crashreporter|keygen|activator|activation|patcher|reg|readme|license|eula|dnprepairer|hardwareupdatetool|diagnosis_tool|diagnosistool|tinydl|.*widgetlauncher)$/i;
const GAME_TOOL_HINT = /^(setup|install|update|updater|config|configure|settings|editor|server|dedicated|benchmark|bootstrap|helper|service|tools?|utils?|cleanup|repair|repairer|diagnos|hardware|download|widget|portfolio|crash|monitor|detect|fix|log|report|installscript|uninst)/i;
const GAME_LAUNCHER_DIR = /[\\/](wegamelauncher|ldplayer|mumuplayer|mumulauncher|bluestacks|noxplayer|steamclient|epicgameslauncher|goggalaxy|accelerator|diagnosis_tool|hardware)[\\/]/i;
const GAME_GENERIC_EXE = /^(game|launcher|start|run|main|client|bin|exe|play|app|bootstrap|loader)$/i;
const GAME_PLATFORM_DIR = /[\\/](steamapps[\\/]common|epic games|gog games|wegameapps|windowsapps|battle\.net|ubisoft connect|origin games|ea games|riot games|tencent games|game pass)[\\/]/i;
const GAME_STRUCT_DIR = /^(bin|bin32|bin64|binaries|binary|win32|win64|x86|x64|release|content|engine|game|data|pak|paks|resources|assets|_commonredist|redist|plugins|runtime|libs?)$/i;
const GAME_ENGINE_DLL = /^(steam_api(64)?|unityplayer|ue4|ue5|unreal|epiconlineservices|eossdk|sdl2?|galaxy64|fmod|wwise|bink2?|physx|cryengine|frostbite|gameoverlayrenderer|steamoverlayvideorenderer|vulkan-1|d3dcompiler_47)\.dll$/i;
const GAME_ASSET_EXT = /\.(pak|uasset|unity3d|assetbundle|bnk|wad|vis|vpk|gcf|npk|ipa|big|bsa|esm|arc|pakx|dat)$/i;
const GAME_ENGINE_SIG = /unityplayer|unrealengine|steamapi|epiconlineservices|frostbite|cryengine|gameengine|riot games|\bvalve\b|\bunity\b/i;

function normGamePath(p) { return String(p || '').replace(/\//g, '\\').toLowerCase().replace(/\\+$/, ''); }
function safeReadText(p, max) {
  try { return fs.readFileSync(p, 'utf8').slice(0, max || 512 * 1024); } catch (e) { return ''; }
}
function readDirSafe(d) {
  try { return fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return []; }
}
function walkManifests(root, depth, out) {
  if (depth > 3 || out.length > 60) return;
  for (const e of readDirSafe(root)) {
    if (GAME_SYS_SEG.test(e.name) || GAME_SKIP_DIR.test(e.name)) continue;
    const full = path.join(root, e.name);
    if (e.isFile() && /\.(item|info)$/i.test(e.name)) {
      const txt = safeReadText(full, 256 * 1024);
      if (e.name.toLowerCase().endsWith('.item')) {
        try {
          const j = JSON.parse(txt);
          if (j && j.DisplayName && j.InstallLocation && j.LaunchExecutable) {
            const exe = path.join(j.InstallLocation, j.LaunchExecutable);
            if (fs.existsSync(exe)) out.push({ dir: path.dirname(exe), exe, name: String(j.DisplayName).slice(0, 40), reason: 'Epic 清单' });
          }
        } catch (err) {}
      } else if (/^goggame-.*\.info$/i.test(e.name)) {
        try {
          const j = JSON.parse(txt);
          const task = j && Array.isArray(j.playTasks) && j.playTasks.find(t => t && t.path && !/^URL$/i.test(t.type || ''));
          if (j && j.name && task) {
            const exe = path.resolve(j.InstallLocation || path.dirname(full), task.path);
            if (fs.existsSync(exe)) out.push({ dir: path.dirname(exe), exe, name: String(j.name).slice(0, 40), reason: 'GOG 清单' });
          }
        } catch (err) {}
      }
    }
    if (e.isDirectory()) walkManifests(full, depth + 1, out);
  }
}
function collectSteamManifests(root, out) {
  // 兼容直接选 steamapps/common、steamapps 或 Steam 根目录
  const dirs = [root, path.join(root, 'steamapps'), path.dirname(root), path.join(path.dirname(root), 'steamapps')];
  for (const d of dirs) {
    let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { continue; }
    for (const e of ents) {
      if (!e.isFile() || !/^appmanifest_\d+\.acf$/i.test(e.name)) continue;
      const txt = safeReadText(path.join(d, e.name), 64 * 1024);
      const name = (txt.match(/"name"\s+"([^"]+)"/) || [])[1];
      const inst = (txt.match(/"installdir"\s+"([^"]+)"/) || [])[1];
      if (!name || !inst) continue;
      const gameDir = path.join(path.join(d, 'common'), inst);
      if (!fs.existsSync(gameDir)) continue;
      out.push({ dir: gameDir, exe: '', name: String(name).slice(0, 40), reason: 'Steam 清单' });
    }
  }
}
function scanGamesFolder(rawDir) {
  const root = cleanPath(rawDir);
  if (!root || !fs.existsSync(root)) return { ok: false, error: '文件夹不存在：' + root };
  let st; try { st = fs.statSync(root); } catch (e) { return { ok: false, error: '无法读取该文件夹' }; }
  if (!st.isDirectory()) return { ok: false, error: '请选择文件夹，而不是单个文件' };
  if (root.split(/[\\/]/).filter(Boolean).some(p => GAME_SYS_SEG.test(p))) {
    return { ok: true, root, scannedDirs: 0, scannedExe: 0, items: [] };
  }

  const manifests = [];
  collectSteamManifests(root, manifests);
  walkManifests(root, 0, manifests);
  const manByDir = new Map();
  for (const m of manifests) {
    const k = normGamePath(m.dir);
    if (!manByDir.has(k)) manByDir.set(k, m);
  }

  const exes = [];
  let scannedDirs = 0;
  const seenDir = new Set();
  function walk(dir, depth, inherited) {
    if (depth > 3 || exes.length > 500 || scannedDirs > 1500 || seenDir.size > 1500) return;
    const key = normGamePath(dir);
    if (seenDir.has(key)) return;
    seenDir.add(key); scannedDirs++;
    const ents = readDirSafe(dir);
    const prev = inherited || { struct: false, asset: false, engine: false, platform: false, manifest: null };
    let structHit = prev.struct, assetHit = prev.asset, engineDll = prev.engine;
    const platformHit = prev.platform || GAME_PLATFORM_DIR.test(dir + '\\');
    let manifest = prev.manifest || manByDir.get(key) || manByDir.get(normGamePath(path.dirname(dir))) || null;
    const subDirs = [];
    for (const e of ents) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (GAME_SYS_SEG.test(e.name) || GAME_SKIP_DIR.test(e.name)) continue;
        subDirs.push(full);
        if (GAME_STRUCT_DIR.test(e.name)) structHit = true;
      } else if (e.isFile()) {
        if (/\.exe$/i.test(e.name)) {
          const base = path.basename(e.name, '.exe');
          const launcherTool = GAME_LAUNCHER_DIR.test(full + '\\') && (GAME_TOOL_HINT.test(base) || GAME_GENERIC_EXE.test(base));
          if (!GAME_HARD_SKIP.test(base) && !launcherTool) {
            try {
              const s = fs.statSync(full);
              exes.push({ name: e.name, path: full, dir, size: s.size });
            } catch (err) {}
          }
        } else if (GAME_ENGINE_DLL.test(e.name)) engineDll = true;
        else if (GAME_ASSET_EXT.test(e.name)) assetHit = true;
      }
    }
    for (const e of exes) {
      if (e.dir !== dir) continue;
      const m = manifest;
      const base = path.basename(e.name, '.exe');
      const reasons = [];
      let tier = 'D';
      if (m && (!m.exe || normGamePath(m.exe) === normGamePath(e.path))) {
        tier = 'A';
        reasons.push(m.reason);
      } else if (platformHit) {
        tier = 'B'; reasons.push('平台游戏目录');
      } else if (structHit || assetHit) {
        tier = 'B'; reasons.push(structHit ? '游戏目录结构' : '游戏资源文件');
      } else if (engineDll) {
        tier = 'C'; reasons.push('含游戏引擎依赖');
      } else if (tier === 'D') {
        try {
          const fd = fs.openSync(e.path, 'r');
          const buf = Buffer.alloc(96 * 1024);
          const n = fs.readSync(fd, buf, 0, buf.length, 0);
          fs.closeSync(fd);
          if (GAME_ENGINE_SIG.test(buf.slice(0, n).toString('latin1'))) {
            tier = 'C'; reasons.push('含游戏引擎特征');
          }
        } catch (err) {}
      }
      if (tier !== 'A' && GAME_LAUNCHER_DIR.test(e.path)) {
        tier = 'C';
        reasons.push('启动器/模拟器组件');
      }
      if (tier !== 'A' && GAME_TOOL_HINT.test(base)) {
        tier = 'D';
        reasons.push('疑似工具程序');
      }
      e.score = (tier === 'A' ? 400 : tier === 'B' ? 300 : tier === 'C' ? 200 : 0) +
        (reasons.length > 1 ? 10 : 0) + Math.min(30, Math.round(e.size / 1024 / 1024)) +
        (base.toLowerCase() === path.basename(dir).toLowerCase() ? 20 : 0);
      e.tier = tier;
      e.reasons = reasons;
      e.gameName = (m && m.name) || (GAME_GENERIC_EXE.test(base) ? path.basename(dir) : base.replace(/[_-]+(win64|win32|x64|x86|64bit|release|retail)$/i, ''));
      e.gameName = String(e.gameName).replace(/\s+/g, ' ').trim().slice(0, 30) || path.basename(dir).slice(0, 30);
      e.manifestDir = m ? normGamePath(m.dir) : '';
    }
    const next = { struct: structHit, asset: assetHit, engine: engineDll, platform: platformHit, manifest };
    for (const sd of subDirs) walk(sd, depth + 1, next);
  }
  walk(root, 0);

  // 同一游戏目录只保留最可能的主程序（清单命中优先，其次体积/命名相近）
  const byGroup = new Map();
  for (const e of exes) {
    const group = e.manifestDir || (e.tier === 'A' || e.tier === 'B' ? normGamePath(path.dirname(e.dir)) : normGamePath(e.path));
    const prev = byGroup.get(group);
    if (!prev || e.score > prev.score) byGroup.set(group, e);
  }
  const items = Array.from(byGroup.values())
    .sort((a, b) => (a.tier.localeCompare(b.tier)) || b.score - a.score || a.gameName.localeCompare(b.gameName, 'zh-CN'))
    .slice(0, 160)
    .map(e => ({ name: e.gameName, path: e.path, tier: e.tier, reasons: e.reasons, size: e.size }));
  const tiers = { A: 0, B: 0, C: 0, D: 0 };
  items.forEach(x => { tiers[x.tier]++; });
  return { ok: true, root, scannedDirs, scannedExe: exes.length, items, tiers };
}

/* ---------- IPC ---------- */
function registerIpc() {
  // 通过系统资源管理器选择文件（返回完整绝对路径）
  ipcMain.handle('cicle:pick-path', async (event, opts = {}) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWin;
    const mode = opts.mode === 'folder' ? 'folder' : opts.mode === 'any' ? 'any' : 'file';
    const properties = mode === 'folder'
      ? ['openDirectory']
      : mode === 'any'
        ? ['openFile', 'openDirectory']
        : ['openFile'];
    const result = await dialog.showOpenDialog(win, {
      title: opts.title || '选择文件',
      buttonLabel: opts.buttonLabel || '选择',
      properties,
      filters: mode === 'folder' ? undefined : [
        { name: '程序与启动项', extensions: ['exe', 'bat', 'cmd', 'lnk', 'url', 'app', 'jar', 'sh'] },
        { name: '所有文件', extensions: ['*'] }
      ]
    });
    if (result.canceled || !result.filePaths || !result.filePaths.length) return { canceled: true, path: '' };
    return { canceled: false, path: result.filePaths[0] };
  });

  // 扫描入库：识别目标文件夹里的游戏候选（只读，返回分层结果供用户勾选）
  ipcMain.handle('cicle:scan-games', async (_event, rawDir) => {
    try { return scanGamesFolder(rawDir); }
    catch (e) { return { ok: false, error: e.message || '扫描失败' }; }
  });

  // 路径体检：批量检查游戏路径（.lnk 会解析到目标）是否仍然存在
  ipcMain.handle('cicle:check-paths', (_event, list) => {
    const items = Array.isArray(list) ? list : [];
    const missing = [];
    items.forEach(it => {
      if (!it || it.id == null) return;
      let p = cleanPath(it.path);
      if (!p) return; // 未设置路径不参与体检
      let ok = false;
      try {
        if (/\.lnk$/i.test(p)) {
          const sc = shell.readShortcutLink(p);
          if (sc && sc.target) p = cleanPath(sc.target);
        }
        ok = !!p && fs.existsSync(p);
      } catch (e) { ok = false; }
      if (!ok) missing.push(it.id);
    });
    return { ok: true, total: items.length, missing };
  });

  // 从游戏可执行文件提取内嵌图标，返回 PNG data URL（供自定义封面裁剪使用）
  ipcMain.handle('cicle:extract-icon', async (_event, rawTarget) => {
    let target = cleanPath(rawTarget);
    if (!target) return { ok: false, error: '未设置游戏路径' };
    // .lnk 快捷方式先解析真实目标
    if (/\.lnk$/i.test(target)) {
      try {
        const sc = shell.readShortcutLink(target);
        if (sc && sc.target && fs.existsSync(sc.target)) target = cleanPath(sc.target);
      } catch (e) { /* 解析失败按原路径尝试 */ }
    }
    if (!fs.existsSync(target)) return { ok: false, error: '路径不存在：' + target };
    const tmp = path.join(app.getPath('temp'), 'cicle-icon-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.png');
    const script = [
      "$ErrorActionPreference = 'Stop'",
      'Add-Type -AssemblyName System.Drawing',
      'try {',
      '  $ico = [System.Drawing.Icon]::ExtractAssociatedIcon(' + psQuote(target) + ')',
      '  if ($null -eq $ico) { throw "no icon" }',
      '  $bmp = $ico.ToBitmap()',
      '  $bmp.Save(' + psQuote(tmp) + ', [System.Drawing.Imaging.ImageFormat]::Png)',
      '  $bmp.Dispose(); $ico.Dispose()',
      '  Write-Output "OK"',
      '} catch { Write-Output ("ERR:" + $_.Exception.Message) }'
    ].join('\n');
    const out = await runPowerShell(script);
    try {
      if (!/OK/.test(out) || !fs.existsSync(tmp)) return { ok: false, error: '这个程序没有可用的图标' };
      const buf = fs.readFileSync(tmp);
      return { ok: true, dataUrl: 'data:image/png;base64,' + buf.toString('base64'), bytes: buf.length };
    } catch (e) {
      return { ok: false, error: e.message || '读取图标失败' };
    } finally {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (e) {}
    }
  });

  /* 扫描游戏目录里的现成封面图：主进程读文件头拿宽高 + 文件名打分，
   * 只把排好序的前几张以 data URL 返回，渲染层直接套用，不弹裁剪框。 */
  ipcMain.handle('cicle:scan-covers', async (_event, rawTarget) => {
    let target = cleanPath(rawTarget);
    if (!target) return { ok: false, error: '未设置游戏路径' };
    if (/\.lnk$/i.test(target)) {
      try {
        const sc = shell.readShortcutLink(target);
        if (sc && sc.target && fs.existsSync(sc.target)) target = cleanPath(sc.target);
      } catch (e) { /* 解析失败按原路径尝试 */ }
    }
    if (!fs.existsSync(target)) return { ok: false, error: '路径不存在：' + target };
    let dir;
    try { dir = fs.statSync(target).isDirectory() ? target : path.dirname(target); }
    catch (e) { return { ok: false, error: '无法读取路径' }; }
    // 可执行文件常在 bin / Binaries/Win64 之类的子目录里，向上找游戏根目录
    const SUB_DIR = /^(bin|bin32|bin64|binaries|binary|win32|win64|x86|x64|release|debug|engine|system)$/i;
    for (let i = 0; i < 2 && SUB_DIR.test(path.basename(dir)); i++) {
      const up = path.dirname(dir);
      if (!up || up === dir) break;
      dir = up;
    }
    const IMG_EXT = /\.(png|jpe?g|webp|bmp)$/i;
    const SKIP_DIR = /^(node_modules|__pycache__|\.git|cache|caches|logs?|temp|tmp|screenshots?|screens|save|saves|userdata|localization|locale|lang|fonts|audio|sounds?|videos?|movies|shaders?|crash|dump|backup)$/i;
    const GOOD_NAME = /(cover|poster|boxart|box_art|keyart|key_art|artwork|library_600x900|library_hero|vertical|portrait|banner|capsule|header|splash|title|front|packshot|jacket)/i;
    const BAD_NAME = /(icon|logo|avatar|emoji|thumb|thumbnail|sprite|texture|loading|cursor|badge|achievement|screenshot|wallpaper|background|bg_|ui_|tile|noise|mask)/i;
    const MAX_FILES = 600, MAX_BYTES = 3 * 1024 * 1024, MAX_RETURN = 6, MAX_TOTAL = 12 * 1024 * 1024, MIN_SCORE = 35;
    const mimeOf = n => /\.png$/i.test(n) ? 'image/png' : /\.webp$/i.test(n) ? 'image/webp' : /\.bmp$/i.test(n) ? 'image/bmp' : 'image/jpeg';
    const SYS_SEG = /^(windows|winsxs|system32|syswow64|drivers|driverstore)$/i;
    // 系统目录不可能是游戏目录，扫了只会误抓系统图标
    if (dir.split(/[\\/]/).filter(Boolean).some(p => SYS_SEG.test(p))) return { ok: true, dir, scanned: 0, items: [] };

    // 纯 Buffer 解析图片头，不引入图像库
    function imageSize(buf, name) {
      try {
        if (buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
          return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
        }
        if (buf[0] === 0xff && buf[1] === 0xd8) {
          let i = 2;
          while (i + 9 < buf.length) {
            if (buf[i] !== 0xff) { i++; continue; }
            const m = buf[i + 1];
            if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
              return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
            }
            const len = buf.readUInt16BE(i + 2);
            if (len < 2) break;
            i += 2 + len;
          }
        }
        if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
          const chunk = buf.toString('ascii', 12, 16);
          if (chunk === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
          if (chunk === 'VP8L') return { w: 1 + (buf[21] | ((buf[22] & 0x3f) << 8)), h: 1 + ((buf[22] >> 6) | (buf[23] << 2) | ((buf[24] & 0xf) << 10)) };
          if (chunk === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
        }
        if (buf[0] === 0x42 && buf[1] === 0x4d) return { w: Math.abs(buf.readInt32LE(18)), h: Math.abs(buf.readInt32LE(22)) };
      } catch (e) { /* 头损坏就当未知尺寸 */ }
      return { w: 0, h: 0 };
    }

    let seen = 0;
    const found = [];
    function walk(d, depth) {
      if (seen >= MAX_FILES) return;
      let entries;
      try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
      for (const ent of entries) {
        if (seen >= MAX_FILES) break;
        const full = path.join(d, ent.name);
        if (ent.isDirectory()) {
          if (depth < 2 && !SKIP_DIR.test(ent.name)) walk(full, depth + 1);
          continue;
        }
        if (!ent.isFile() || !IMG_EXT.test(ent.name)) continue;
        seen++;
        let st;
        try { st = fs.statSync(full); } catch (e) { continue; }
        if (!st.size || st.size < 4096 || st.size > MAX_BYTES) continue;
        // 只读头部 64KB 解析尺寸并打分，全文等排完序再读，避免大目录时内存/IPC 膨胀
        let head;
        try {
          const fd = fs.openSync(full, 'r');
          const b = Buffer.alloc(65536);
          const n = fs.readSync(fd, b, 0, 65536, 0);
          fs.closeSync(fd);
          head = b.subarray(0, n);
        } catch (e) { continue; }
        const { w, h } = imageSize(head);
        if (w && h && (w < 128 || h < 128)) continue;   // 小图标不做封面
        const ratio = w && h ? w / h : 0;
        let score = 0;
        if (GOOD_NAME.test(ent.name)) score += 45;
        if (BAD_NAME.test(ent.name)) score -= 35;
        if (ratio) {
          score += Math.max(0, 42 - Math.abs(ratio - 0.64) * 95);  // 越接近 16:25 越好
          if (ratio < 0.9) score += 14;
          if (ratio > 1.6) score -= 22;
        }
        if (w && h) {
          const short = Math.min(w, h);
          if (short >= 300) score += 8;
          if (short >= 600) score += 8;
        }
        score += (2 - depth) * 3;
        found.push({ name: ent.name, path: full, width: w, height: h, score, bytes: st.size });
      }
    }
    walk(dir, 0);
    found.sort((a, b) => b.score - a.score || b.bytes - a.bytes);
    let total = 0;
    const items = [];
    for (const it of found) {
      if (items.length >= MAX_RETURN || total + it.bytes > MAX_TOTAL) break;
      if (it.score < MIN_SCORE) continue;   // 不够像封面就不凑数，交给内嵌图标兜底
      let buf;
      try { buf = fs.readFileSync(it.path); } catch (e) { continue; }
      total += it.bytes;
      items.push({ name: it.name, path: it.path, width: it.width, height: it.height, score: Math.round(it.score),
        dataUrl: 'data:' + mimeOf(it.name) + ';base64,' + buf.toString('base64') });
    }
    return { ok: true, dir, scanned: seen, items };
  });

  // 导出游戏库：渲染层把 localStorage 数据打包成 JSON 字符串，这里存成文件
  ipcMain.handle('cicle:export-data', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWin;
    const json = typeof payload === 'string' ? payload : JSON.stringify(payload || {}, null, 2);
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const result = await dialog.showSaveDialog(win, {
      title: '导出 Cicle 游戏库',
      buttonLabel: '导出',
      defaultPath: 'Cicle-游戏库-' + stamp + '.json',
      filters: [{ name: 'JSON 数据', extensions: ['json'] }, { name: '所有文件', extensions: ['*'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    try {
      fs.writeFileSync(result.filePath, json, 'utf8');
      return { canceled: false, path: result.filePath };
    } catch (e) { return { canceled: false, error: e.message || '写入失败' }; }
  });

  // 导入游戏库：读取 JSON 文件，交回渲染层校验并恢复
  // 传入 json 字符串时跳过文件对话框（供程序化/测试调用）
  ipcMain.handle('cicle:import-data', async (event, inlineJson) => {
    if (typeof inlineJson === 'string' && inlineJson.trim()) {
      return { canceled: false, json: inlineJson, inline: true };
    }
    // 自动化测试：设置了该环境变量时跳过系统文件对话框
    if (process.env.CICLE_TEST_IMPORT_JSON) {
      return { canceled: false, json: process.env.CICLE_TEST_IMPORT_JSON, inline: true };
    }
    const win = BrowserWindow.fromWebContents(event.sender) || mainWin;
    const result = await dialog.showOpenDialog(win, {
      title: '导入 Cicle 游戏库',
      buttonLabel: '导入',
      properties: ['openFile'],
      filters: [{ name: 'JSON 数据', extensions: ['json'] }, { name: '所有文件', extensions: ['*'] }]
    });
    if (result.canceled || !result.filePaths || !result.filePaths.length) return { canceled: true };
    try {
      const raw = fs.readFileSync(result.filePaths[0], 'utf8');
      return { canceled: false, path: result.filePaths[0], json: raw };
    } catch (e) { return { canceled: false, error: e.message || '读取失败' }; }
  });

  // 启动本地程序 / 文件夹，或打开 http(s) 链接
  ipcMain.handle('cicle:open-path', async (_event, rawTarget) => {
    const target = cleanPath(rawTarget);
    if (!target) return { ok: false, error: '未设置路径' };
    if (/^https?:\/\//i.test(target)) {
      try {
        await shell.openExternal(target);
        return { ok: true, external: true };
      } catch (e) {
        return { ok: false, error: e.message || '无法打开链接' };
      }
    }
    if (!path.isAbsolute(target)) {
      return { ok: false, error: '请填写完整路径（例如 D:\\Games\\game.exe）' };
    }
    if (!fs.existsSync(target)) {
      return { ok: false, error: '路径不存在：' + target };
    }
    const err = await shell.openPath(target);
    return err ? { ok: false, error: err } : { ok: true };
  });

  /* 启动助手：可按设置走 UAC 提权（不跟踪进程，助手只是工具） */
  ipcMain.handle('cicle:open-path-as', async (_event, opts = {}) => {
    const target = cleanPath(opts && opts.target);
    if (!target) return { ok: false, error: '未设置路径' };
    if (/^https?:\/\//i.test(target)) {
      try { await shell.openExternal(target); return { ok: true, external: true }; } catch (e) { return { ok: false, error: e.message || '无法打开链接' }; }
    }
    if (!path.isAbsolute(target)) return { ok: false, error: '请填写完整路径（例如 D:\\Tools\\assistant.exe）' };
    if (!fs.existsSync(target)) return { ok: false, error: '路径不存在：' + target };
    if (opts.runAsAdmin && /\.(exe|com)$/i.test(target)) {
      const elev = await launchElevated(target, target, []);
      return elev.ok ? { ok: true, elevated: true } : { ok: false, error: elev.error };
    }
    const err = await shell.openPath(target);
    return err ? { ok: false, error: err } : { ok: true };
  });

  ipcMain.handle('cicle:open-external', async (_event, url) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return { ok: false, error: '仅支持 http(s) 链接' };
    try { await shell.openExternal(url); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
  });

  ipcMain.handle('cicle:show-in-folder', (_event, rawTarget) => {
    const target = cleanPath(rawTarget);
    if (!target) return { ok: false, error: '未设置路径' };
    if (!path.isAbsolute(target) || !fs.existsSync(target)) return { ok: false, error: '路径不存在' };
    shell.showItemInFolder(target);
    return { ok: true };
  });

  ipcMain.handle('cicle:version', () => app.getVersion());

  /* ---------- 轻量检查更新：只查 GitHub Releases，不静默下载/安装，不内置 Token ---------- */
  let lastUpdateCache = null;
  function parseSemver(v) {
    const m = String(v || '').trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  }
  function versionGt(a, b) {
    const x = parseSemver(a), y = parseSemver(b);
    if (!x || !y) return false;
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
    return false;
  }
  function parseUpdateResponse(data, current) {
    const latest = parseSemver(data && data.tag_name) ? String(data.tag_name).replace(/^v/i, '') : '';
    if (!latest || (data && (data.draft || data.prerelease))) {
      return { ok: false, current, reason: '没有可用的正式版本' };
    }
    const repoUrl = 'https://github.com/' + UPDATE_REPO + '/releases';
    const url = /^https:\/\/github\.com\//i.test((data && data.html_url) || '') ? data.html_url : repoUrl;
    return {
      ok: true, configured: true, current, latest,
      hasUpdate: versionGt(latest, current),
      url,
      name: String((data && data.name) || '').slice(0, 80),
      notes: String((data && data.body) || '').slice(0, 320).trim(),
      publishedAt: String((data && data.published_at) || '').slice(0, 10)
    };
  }
  async function checkForUpdate(force) {
    const current = app.getVersion();
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(UPDATE_REPO) || /^YOUR_/i.test(UPDATE_REPO)) {
      return { ok: false, configured: false, current, reason: '尚未配置更新仓库' };
    }
    const now = Date.now();
    if (!force && lastUpdateCache && now - lastUpdateCache.at < 10 * 60 * 1000) {
      return Object.assign({ cached: true }, lastUpdateCache.result);
    }
    if (process.env.CICLE_TEST_UPDATE_JSON) {
      try {
        const result = parseUpdateResponse(JSON.parse(process.env.CICLE_TEST_UPDATE_JSON), current);
        lastUpdateCache = { at: now, result };
        return result;
      } catch (e) { return { ok: false, current, reason: '测试数据格式错误' }; }
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 8000);
    try {
      const res = await net.fetch('https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest', {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Cicle/' + current },
        signal: ctrl.signal
      });
      if (!res.ok) return { ok: false, current, reason: res.status === 404 ? '尚未发布正式版本' : 'HTTP ' + res.status };
      const result = parseUpdateResponse(await res.json(), current);
      lastUpdateCache = { at: now, result };
      return result;
    } catch (e) {
      return { ok: false, current, reason: /abort/i.test(e.message || '') ? '检查超时' : '网络不可用' };
    } finally {
      clearTimeout(timer);
    }
  }
  ipcMain.handle('cicle:check-update', (_event, force) => checkForUpdate(!!force));

  /* ---------- IGDB 元数据：凭证存设置文件，请求走 net.fetch（自动用系统代理） ---------- */
  const igdbFetch = (...args) => net.fetch(...args);
  // token 落盘到设置文件：Twitch 授权域名被墙，缓存后约 60 天内补全无需代理
  const igdbTokenStore = {
    get: () => { const s = loadSettings(); return s.igdbToken || null; },
    set: v => saveSettings({ igdbToken: v })
  };
  function igdbClient() {
    const s = loadSettings();
    const creds = normalizeCreds(s.igdb);
    if (!creds) throw new Error('尚未配置 IGDB 凭证');
    return createClient({ fetchImpl: igdbFetch, credentials: creds, tokenStore: igdbTokenStore });
  }
  ipcMain.handle('cicle:igdb-status', () => {
    const s = loadSettings();
    const c = normalizeCreds(s.igdb);
    const t = s.igdbToken;
    return {
      configured: !!c,
      clientId: c ? c.clientId : '',
      tokenReady: !!(t && t.token && Number(t.expiresAt) > Date.now())
    };
  });
  ipcMain.handle('cicle:igdb-save', async (_event, opts) => {
    const creds = normalizeCreds(opts);
    if (!creds) return { ok: false, error: '请填写 Client ID 与 Client Secret' };
    // 先用新凭证试取 token（此时需要代理），通过才落盘并缓存 token
    try {
      const probe = createClient({ fetchImpl: igdbFetch, credentials: creds, tokenStore: igdbTokenStore });
      await probe.getToken(true);
    } catch (e) {
      return { ok: false, error: (e && e.message) || '凭证验证失败' };
    }
    const ok = saveSettings({ igdb: creds });
    return ok ? { ok: true } : { ok: false, error: '凭证保存失败（设置文件不可写）' };
  });
  ipcMain.handle('cicle:igdb-clear', () => {
    saveSettings({ igdb: null });
    return { ok: true };
  });
  ipcMain.handle('cicle:igdb-search', async (_event, opts) => {
    try {
      const q = String((opts && opts.query) || '').trim();
      if (!q) return { ok: false, error: '请输入搜索关键词' };
      const results = await igdbClient().search(q, 8);
      return { ok: true, results };
    } catch (e) {
      return { ok: false, error: (e && e.message) || '搜索失败' };
    }
  });
  ipcMain.handle('cicle:igdb-cover', async (_event, url) => {
    try {
      const dataUrl = await igdbClient().downloadCover(url);
      return { ok: true, dataUrl };
    } catch (e) {
      return { ok: false, error: (e && e.message) || '封面下载失败' };
    }
  });

  // 关闭窗口行为：ask / tray / quit
  ipcMain.handle('cicle:close-action-get', () => closeAction);
  ipcMain.handle('cicle:close-action-set', (_event, value) => {
    closeAction = normalizeCloseAction(value);
    saveSettings({ closeAction });
    return closeAction;
  });

  // 保密备注双层保护：Windows DPAPI（safeStorage，CurrentUser 作用域）绑定本机 + 当前 Windows 账户。
  // 渲染层再用用户密码派生密钥包装，文件拷到别的机器/账户后即使知道密码也解不开。
  ipcMain.handle('cicle:dpapi-seal', async (_event, text) => {
    try {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) return { ok: false, error: '当前系统不支持 Windows 凭据加密' };
      const buf = await safeStorage.encryptStringAsync(String(text || ''));
      return { ok: true, data: buf.toString('base64') };
    } catch (e) { return { ok: false, error: e.message || '加密失败' }; }
  });
  ipcMain.handle('cicle:dpapi-unseal', async (_event, data) => {
    try {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) return { ok: false, error: '当前系统不支持 Windows 凭据加密' };
      const r = await safeStorage.decryptStringAsync(Buffer.from(String(data || ''), 'base64'));
      return { ok: true, data: (r && typeof r === 'object') ? r.result : r };
    } catch (e) { return { ok: false, error: '无法解密：需在当前 Windows 账户和本机使用' }; }
  });

  ipcMain.handle('cicle:theme-get', () => currentTheme());
  ipcMain.handle('cicle:theme-set', (_event, value) => {
    const theme = value === 'light' ? 'light' : 'dark';
    saveSettings({ theme: theme });
    return theme;
  });

  // 自绘窗口按钮：最小化 / 最大化还原 / 关闭（关闭仍走 handleWindowClose 的托盘与运行游戏保护）
  ipcMain.handle('cicle:win-state', () => ({
    maximized: !!(mainWin && !mainWin.isDestroyed() && mainWin.isMaximized())
  }));
  ipcMain.handle('cicle:win-control', (_event, action) => {
    if (!mainWin || mainWin.isDestroyed()) return false;
    if (action === 'min') mainWin.minimize();
    else if (action === 'max') {
      if (mainWin.isMaximized()) mainWin.unmaximize(); else mainWin.maximize();
    } else if (action === 'close') {
      mainWin.close();
    } else return false;
    return true;
  });

  // 渲染层统一确认弹窗的结果回传
  ipcMain.handle('cicle:confirm-result', (_event, payload) => {
    const id = payload && payload.id;
    const cb = pendingConfirms.get(id);
    if (cb) { pendingConfirms.delete(id); cb(payload); }
    return true;
  });

  // 启动游戏（可跟踪运行状态）：返回 { ok, tracked, pid } 或 { ok:false, error }
  ipcMain.handle('cicle:launch-game', async (_event, opts = {}) => launchGameOpts(opts));
  ipcMain.handle('cicle:launch-assistant', async (_event, opts = {}) => launchAssistantOpts(opts));

  // 停止正在运行的游戏（结束整棵进程树：启动器 + 真正的游戏进程）
  ipcMain.handle('cicle:stop-game', async (_event, rawId) => stopGameById(rawId));

  // 托盘最近游戏列表同步（渲染层按最近游玩时间排好发过来）
  ipcMain.handle('cicle:set-tray-recent', (_event, list) => {
    const out = [];
    if (Array.isArray(list)) {
      const seen = new Set();
      for (const it of list) {
        const id = Number(it && it.id);
        const title = typeof it.title === 'string' ? it.title.trim().slice(0, 60) : '';
        const p = cleanPath(it && it.path);
        if (!Number.isFinite(id) || !title || !p || seen.has(id)) continue;
        seen.add(id);
        out.push({ id, title, path: p, runAsAdmin: !!(it && it.runAsAdmin) });
        if (out.length >= 6) break;
      }
    }
    trayRecent = out;
    refreshTrayMenu();
    return out.length;
  });

  // 当前正在运行的游戏（页面刷新/重载后恢复状态与计时起点）
  ipcMain.handle('cicle:running-games', () => Array.from(runningGames.entries()).map(([id, e]) => ({ id, startedAt: e.startedAt })));

  // 托盘菜单诊断/触发（供自动化验证托盘直启与托盘退出链路）
  ipcMain.handle('cicle:tray-menu-labels', () => buildTrayMenu().map(m => m.label || ''));
  ipcMain.handle('cicle:tray-activate', (_event, label) => {
    const item = buildTrayMenu().find(m => m.label === label && typeof m.click === 'function');
    if (!item) return { ok: false, error: '没有这个托盘菜单项' };
    item.click();
    return { ok: true };
  });
  ipcMain.handle('cicle:hide-to-tray', () => { hideToTray(); return true; });
  ipcMain.handle('cicle:tray-state', () => ({
    visible: !!(mainWin && !mainWin.isDestroyed() && mainWin.isVisible()),
    opacity: mainWin && !mainWin.isDestroyed() ? (() => { try { return mainWin.getOpacity(); } catch (e) { return 1; } })() : 0,
    running: runningGames.size,
    closeDialogOpen
  }));
}

/* 由 IPC 与托盘菜单共用的启动/停止实现；托盘直启不显示主窗口 */
async function launchGameOpts(opts = {}) {
  const id = Number(opts && opts.id);
  const target = cleanPath(opts && opts.path);
  if (!Number.isFinite(id)) return { ok: false, error: '参数错误' };
  if (!target) return { ok: false, error: '未设置游戏路径' };
  const exist = runningGames.get(id);
  if (exist) return { ok: true, tracked: true, already: true, pid: exist.pid, startedAt: exist.startedAt };
  if (/^https?:\/\//i.test(target)) {
    try { await shell.openExternal(target); return { ok: true, tracked: false }; } catch (e) { return { ok: false, error: e.message || '无法打开链接' }; }
  }
  if (!path.isAbsolute(target)) return { ok: false, error: '请填写完整路径（例如 D:\\Games\\game.exe）' };
  if (!fs.existsSync(target)) return { ok: false, error: '路径不存在：' + target };

  // 快捷方式（.lnk）：解析出真实目标再启动，这样也能跟踪运行状态
  let launchTarget = target;
  let extraArgs = [];
  if (/\.lnk$/i.test(target)) {
    try {
      const sc = shell.readShortcutLink(target);
      if (sc && sc.target && fs.existsSync(sc.target)) {
        launchTarget = cleanPath(sc.target);
        extraArgs = splitArgs(sc.args || '');
      }
    } catch (e) { /* 解析失败则按原路径交给系统打开 */ }
  }
  const runAsAdmin = !!(opts && opts.runAsAdmin);
  const title = typeof opts.title === 'string' && opts.title.trim() ? opts.title.trim().slice(0, 60) : '';
  const res = await spawnGame(id, launchTarget, extraArgs, runAsAdmin, title);
  if (!res) {
    // 解析后仍不是可执行文件（.url / 目录等）：交给系统打开，无法跟踪运行状态
    const err = await shell.openPath(target);
    return err ? { ok: false, error: err } : { ok: true, tracked: false };
  }
  if (res.error) return { ok: false, error: res.error };
  notifyGameStarted({ id, startedAt: res.entry.startedAt });
  return { ok: true, tracked: true, pid: res.entry.pid, elevated: !!res.entry.elevated, startedAt: res.entry.startedAt };
}

/* 助手启动器模式：把助手纳入该游戏的 runningGames 进程树监控，从而正常计时 / 显示停止按钮。
 * 常驻助手（WeGame / MuMu / 加速器等）可填 gameProcess，监控到该游戏进程后只跟踪游戏进程树，
 * 助手继续常驻也不影响结束判定。 */
async function launchAssistantOpts(opts = {}) {
  const id = Number(opts && opts.id);
  const target = cleanPath(opts && opts.target);
  if (!Number.isFinite(id)) return { ok: false, error: '参数错误' };
  if (!target) return { ok: false, error: '未设置助手路径' };
  if (/^https?:\/\//i.test(target)) {
    try { await shell.openExternal(target); return { ok: true, tracked: false, external: true }; }
    catch (e) { return { ok: false, error: e.message || '无法打开链接' }; }
  }
  if (!path.isAbsolute(target)) return { ok: false, error: '请填写完整路径' };
  if (!fs.existsSync(target)) return { ok: false, error: '路径不存在：' + target };
  const exist = runningGames.get(id);
  if (exist) return { ok: true, tracked: true, already: true, pid: exist.pid, startedAt: exist.startedAt };

  let launchTarget = target;
  let extraArgs = [];
  if (/\.lnk$/i.test(target)) {
    try {
      const sc = shell.readShortcutLink(target);
      if (sc && sc.target && fs.existsSync(sc.target)) {
        launchTarget = cleanPath(sc.target);
        extraArgs = splitArgs(sc.args || '');
      }
    } catch (e) {}
  }
  const title = typeof opts.title === 'string' && opts.title.trim() ? opts.title.trim().slice(0, 60) : '';
  const gp = cleanGameProcess(opts.gameProcess);
  const res = await spawnGame(id, launchTarget, extraArgs, !!opts.runAsAdmin, title, gp);
  if (!res) {
    const err = await shell.openPath(target);
    return err ? { ok: false, error: err } : { ok: true, tracked: false };
  }
  if (res.error) return { ok: false, error: res.error };
  notifyGameStarted({ id, startedAt: res.entry.startedAt });
  return { ok: true, tracked: true, pid: res.entry.pid, elevated: !!res.entry.elevated, startedAt: res.entry.startedAt };
}

async function stopGameById(rawId) {
  const t0 = Date.now();
  const id = Number(rawId);
  const entry = runningGames.get(id);
    if (!entry) return { ok: true, already: true };
    if (process.platform === 'win32') {
      // 直接用监控已记录的 PID + taskkill /T 递归结束整棵进程树，不再做全系统查询
      const merged = new Set(Array.isArray(entry.pids) ? entry.pids : []);
      if (entry.pid) merged.add(entry.pid);
      const pids = Array.from(merged).filter(n => Number.isFinite(n) && n > 0);
      if (!pids.length) return { ok: false, error: '无法获取进程号' };
      let anyOk = false;
      const codes = [];
      for (const pid of pids) {
        // 优先用 Node 原生 TerminateProcess（毫秒级）；监控已维护整棵树的 PID 列表，逐个结束即可覆盖子孙
        let code = -1;
        try { process.kill(pid); code = 0; }
        catch (e) {
          // 权限不足或进程已退出时回退 taskkill（不带 /T，避免全系统进程树扫描）
          code = await new Promise(resolve => {
            try {
              const tk = spawn('taskkill', ['/pid', String(pid), '/F'], { windowsHide: true, stdio: 'ignore' });
              tk.once('exit', c => resolve(c));
              tk.once('error', () => resolve(-1));
            } catch (e2) { resolve(-1); }
          });
        }
        codes.push(code);
        if (code === 0) anyOk = true;
      }
      const killMs = Date.now() - t0;
      // 普通 taskkill 全部失败：游戏很可能是以管理员身份运行的，请求一次 UAC 提权来结束进程树
      if (!anyOk) {
        const ek = await elevatedKillPids(pids);
        if (ek) anyOk = true;
      }
      const elevMs = Date.now() - t0 - killMs;
      await new Promise(r => setTimeout(r, 250));
      if (runningGames.get(id) !== entry) return { ok: true, ms: Date.now() - t0, pids, codes, killMs, elevMs };
      if (anyOk) {
        // taskkill 已成功就立即收尾，不等监控下一拍（监控随后输出 EXITED 会被 finalize 幂等忽略）
        entry.finalize({ code: 0, stopped: true });
        return { ok: true, ms: Date.now() - t0, pids, codes, killMs, elevMs };
      }
      return { ok: false, error: '停止失败（权限不足或进程无响应）', ms: Date.now() - t0, pids, codes, killMs, elevMs };
    }
    try { if (entry.child) { entry.child.kill('SIGTERM'); return { ok: true }; } return { ok: false, error: '无法停止' }; } catch (e) { return { ok: false, error: e.message || '停止失败' }; }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    // 已在托盘/后台时再次双击快捷方式：把主窗口唤回来
    showMainWindow();
  });

  app.whenReady().then(() => {
    if (process.platform === 'win32') app.setAppUserModelId('com.cicle.app');
    Menu.setApplicationMenu(null);
    closeAction = normalizeCloseAction(loadSettings().closeAction);
    registerIpc();
    createWindow();
    createTray();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
      else showMainWindow();
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    stopAllTreeMonitors(); // 只停监控，不关用户正在运行的游戏
  });

  app.on('will-quit', () => {
    stopAllTreeMonitors();
    if (tray) { try { tray.destroy(); } catch (e) { /* ignore */ } tray = null; }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
