/* app.js — 游戏库单页逻辑：筛选、搜索、排序、分组、批量管理、右侧详情卡片、自定义封面、设置 */

(function () {
  'use strict';

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

  // 桌面版（Electron）注入 window.cicle；浏览器打开时走降级逻辑
  const DESKTOP = !!(window.cicle && window.cicle.isDesktop);
  if (DESKTOP) document.body.classList.add('is-electron');

  const SORT_LABEL = { time: '总时长', recent: '最近游玩', name: '名称', custom: '自定义' };
  const CLOSE_ACTION_LABEL = { ask: '每次询问', tray: '最小化到托盘', quit: '直接退出' };
  const CLOSE_ACTION_ORDER = ['ask', 'tray', 'quit'];

  const COVER_KEY = 'gamedock:covers:v1';
  const GROUPS_KEY = 'gamedock:groups:v1';
  const GROUP_VIEW_KEY = 'gamedock:group-view:v1';
  const COLLAPSED_KEY = 'gamedock:group-collapsed:v1';
  const GAMES_KEY = 'gamedock:games:v1';
  const PATHS_KEY = 'gamedock:paths:v1';
  const ASSIST_KEY = 'gamedock:assistants:v1';
  const ADMIN_ALL_KEY = 'gamedock:admin-all:v1';
  const ADMIN_GAMES_KEY = 'gamedock:admin-games:v1';
  const ORDER_KEY = 'gamedock:order:v1';
  const SORT_KEY = 'gamedock:sort:v1';
  const REMOVED_KEY = 'gamedock:removed:v1';
  const AVATAR_KEY = 'gamedock:avatar:v1';
  const BACKGROUND_KEY = 'gamedock:background:v1';
  const BG_BLUR_KEY = 'gamedock:bg-blur:v1';
  const BG_IMAGES_KEY = 'gamedock:bg-images:v1';
  const BG_FADE_KEY = 'gamedock:bg-fade:v1';
  const SCAN_DIR_KEY = 'gamedock:scan-dir:v1';
  const DEFAULT_BG_BLUR = 12;
  const DEFAULT_BG_FADE = 1000;
  const DYNAMIC_BG_KEY = 'gamedock:dynamic-bg:v1';
  const STATUS_KEY = 'gamedock:status:v1';
  const FAV_KEY = 'gamedock:favs:v1';
  const STATUS_ORDER = ['want', 'playing', 'done', 'hold'];
  const STATUS_LABEL = { want: '想玩', playing: '在玩', done: '已通关', hold: '搁置' };
  const THEME_KEY = 'gamedock:theme:v1';
  const ACCENT_KEY = 'gamedock:accent:v1';
  const DEFAULT_ACCENT = '#1ee3b0';
  const ACCENT_PRESETS = [
    { hex: '#1ee3b0', name: '青绿 · 默认' },
    { hex: '#3b9dff', name: '蔚蓝' },
    { hex: '#9b7bff', name: '靛紫' },
    { hex: '#ff5c8a', name: '玫红' },
    { hex: '#ffb84d', name: '琥珀' },
    { hex: '#ff6b6b', name: '珊瑚红' }
  ];
  const META_KEY = 'gamedock:meta:v1';
  // 游玩计时：累计秒数 / 最近游玩时间 / 尚未结算的会话
  const PLAYTIME_KEY = 'gamedock:playtime:v1';
  const LASTPLAY_KEY = 'gamedock:lastplay:v1';
  const SESSION_KEY = 'gamedock:sessions:v1';
  const DAILY_KEY = 'gamedock:daily:v1';
  // 备注：v1 为旧版单条纯文本（只用于迁移），v2 为逐条 + 可选保密加密
  const NOTES_KEY = 'gamedock:notes:v1';
  const NOTES2_KEY = 'gamedock:notes:v2';
  const VAULT_KEY = 'gamedock:vault:v1';
  const VAULT_ITER = 200000;
  const VAULT_IDLE_MS = 10 * 60 * 1000;

  // 新增游戏未上传封面时轮流使用的原创海报母题与配色
  const ART_PRESETS = [
    { art: 'space', pal: ['#080b22', '#231a5c', '#6b4dff', '#ffd166', '#ff8a5b'] },
    { art: 'peaks', pal: ['#052a2b', '#0f5c58', '#3fb8a0', '#f4e7c3', '#ffd27a'] },
    { art: 'neon', pal: ['#07030f', '#1a0b3a', '#00e5ff', '#ff2ea6', '#7a3cff'] },
    { art: 'wave', pal: ['#1a0608', '#5e0f14', '#c9282d', '#ff7a45', '#ffd9c2'] },
    { art: 'sky', pal: ['#0a4a94', '#1b8fe0', '#8fd8ff', '#ffffff', '#ffd97a'] },
    { art: 'dream', pal: ['#2b1e44', '#7b5ea7', '#f3a6c8', '#ffe0ef', '#bfe3ff'] }
  ];

  const ICON = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.53.85l10.2-6.5a1 1 0 0 0 0-1.7L9.53 4.65A1 1 0 0 0 8 5.5z"/></svg>',
    playRound: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" aria-hidden="true"><path d="M6.6 6.6 L17.4 12 L6.6 17.4 Z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5.5" y="5.5" width="13" height="13" rx="3"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l4.6-4.4 3.5 3.4 2.7-2.4L20 18"/></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 5v5h5"/><path d="M5.6 14.5a7 7 0 1 0 .6-6.3L4.5 10"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7M6.5 7l.8 11.2a1.8 1.8 0 0 0 1.8 1.6h5.8a1.8 1.8 0 0 0 1.8-1.6L17.5 7M10 11v5M14 11v5"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5A1.8 1.8 0 0 1 5.3 5.7h3.6l1.8 2h7.9a1.8 1.8 0 0 1 1.8 1.8v7.4a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8V7.5z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5.5 12h13"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    bot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="8" width="15" height="11" rx="4"/><path d="M12 8V4.5M9 20v-1M15 20v-1"/><circle cx="9.5" cy="13" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="13" r="1.1" fill="currentColor" stroke="none"/><path d="M9.5 16h5"/></svg>',
    route: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H14a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h5.8"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 4.5h13a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/></svg>'
  };

  /* ---------- 自定义封面存储 ---------- */
  /* ---------- 自定义头像（方形压缩图 data URL） ---------- */
  /* IGDB 补全的详情字段：id -> { name, year, summary, developer, genres, rating, igdbId } */
  function loadMeta() {
    const o = readJSON(META_KEY, {});
    return o && typeof o === 'object' ? o : {};
  }
  function saveMeta() { return writeJSON(META_KEY, state.meta); }

  function loadAvatar() {
    try {
      const v = localStorage.getItem(AVATAR_KEY);
      return typeof v === 'string' && /^data:image\//.test(v) ? v : '';
    } catch (e) { return ''; }
  }
  function saveAvatar() {
    try {
      if (state.avatar) localStorage.setItem(AVATAR_KEY, state.avatar);
      else localStorage.removeItem(AVATAR_KEY);
      return true;
    } catch (e) { return false; }
  }
  function applyAvatar() {
    const btn = $('#settingsBtn');
    const prev = $('#spAvatarPreview');
    [btn, prev].forEach(el => {
      if (!el) return;
      if (state.avatar) {
        el.style.backgroundImage = 'url("' + state.avatar + '")';
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
      } else {
        el.style.backgroundImage = '';
        el.style.backgroundSize = '';
        el.style.backgroundPosition = '';
      }
    });
    const reset = $('#spAvatarResetBtn');
    if (reset) reset.hidden = !state.avatar;
  }

  /* ---------- 自定义背景（压缩图 data URL + 模糊像素） ---------- */
  function loadBackground() {
    try {
      const v = localStorage.getItem(BACKGROUND_KEY);
      return typeof v === 'string' && /^data:image\//.test(v) ? v : '';
    } catch (e) { return ''; }
  }
  function saveBackground() {
    try {
      if (state.background) localStorage.setItem(BACKGROUND_KEY, state.background);
      else localStorage.removeItem(BACKGROUND_KEY);
      return true;
    } catch (e) { return false; }
  }
  function loadBgBlur() {
    try {
      const raw = localStorage.getItem(BG_BLUR_KEY);
      if (raw === null || raw === '') return DEFAULT_BG_BLUR;
      const n = Number(raw);
      return Number.isFinite(n) ? Math.max(0, Math.min(40, Math.round(n))) : DEFAULT_BG_BLUR;
    } catch (e) { return DEFAULT_BG_BLUR; }
  }
  function saveBgBlur() {
    try { localStorage.setItem(BG_BLUR_KEY, String(state.bgBlur)); return true; } catch (e) { return false; }
  }
  function loadBgFade() {
    try {
      const raw = localStorage.getItem(BG_FADE_KEY);
      if (raw === null || raw === '') return DEFAULT_BG_FADE;
      const n = Number(raw);
      return Number.isFinite(n) ? Math.max(200, Math.min(3000, Math.round(n))) : DEFAULT_BG_FADE;
    } catch (e) { return DEFAULT_BG_FADE; }
  }
  function saveBgFade() {
    try { localStorage.setItem(BG_FADE_KEY, String(state.bgFade)); return true; } catch (e) { return false; }
  }
  function setBgFade(ms) {
    const n = Number(ms);
    state.bgFade = Number.isFinite(n) ? Math.max(200, Math.min(3000, Math.round(n))) : DEFAULT_BG_FADE;
    document.documentElement.style.setProperty('--bg-fade', state.bgFade + 'ms');
    saveBgFade();
    $$('[data-bg-fade]').forEach(b => {
      const on = Number(b.dataset.bgFade) === state.bgFade;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function saveDynamicBg() {
    try { localStorage.setItem(DYNAMIC_BG_KEY, state.dynamicBg ? '1' : '0'); return true; } catch (e) { return false; }
  }
  function loadBgImages() {
    const o = readJSON(BG_IMAGES_KEY, {});
    return o && typeof o === 'object' ? o : {};
  }
  function saveBgImages() { return writeJSON(BG_IMAGES_KEY, state.bgImages); }
  /* 动态背景：优先用该游戏单独指定的背景图，其次自定义封面，最后程序化封面 SVG */
  function dynamicCoverURL() {
    if (!state.dynamicBg || state.detailId == null) return '';
    const g = state.library.find(x => x.id === state.detailId);
    if (!g) return '';
    if (state.bgImages[g.id]) return state.bgImages[g.id];
    if (g.custom) return g.custom;
    const svg = $('#detailPanel .dp-cover svg');
    if (!svg) return '';
    try {
      const s = new XMLSerializer().serializeToString(svg);
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    } catch (e) { return ''; }
  }
  /* 背景解码预载：新图解码完成后才启动过渡，避免未解码时露出空白底 */
  function preloadBgImage(src) {
    if (!src) return Promise.resolve(true);
    return new Promise(resolve => {
      const pre = new Image();
      let done = false;
      const finish = ok => { if (!done) { done = true; resolve(ok); } };
      pre.onload = () => { if (pre.decode) pre.decode().then(() => finish(true), () => finish(true)); else finish(true); };
      pre.onerror = () => finish(false);
      pre.src = src;
      setTimeout(() => finish(true), 1500); // 个别 SVG 解码异常时兜底，避免卡住
    });
  }
  /* 背景层交叉淡入淡出：旧层满不透明托底，新图解码完成后从 0→1 覆盖，全程不露白 */
  let currentBgSrc = null;
  let visualBgSrc = null;
  let bgSeq = 0;
  function setBgLayer(src) {
    const img = $('#userBgImg');
    if (!img) return;
    if (currentBgSrc === null) {
      currentBgSrc = src;
      visualBgSrc = src;
      img.style.backgroundImage = src ? 'url("' + src + '")' : '';
      img.style.backgroundSize = src ? 'cover' : '';
      img.style.backgroundPosition = src ? 'center' : '';
      return;
    }
    if (currentBgSrc === src) return;
    currentBgSrc = src;
    const seq = ++bgSeq;
    const from = visualBgSrc;
    preloadBgImage(src).then(ok => {
      if (seq !== bgSeq || !img.parentNode) return;
      if (!ok && src) return; // 新图解码失败：保留当前背景，不闪白
      const parent = img.parentNode;
      let old = null;
      if (from) {
        // 旧图克隆层以 opacity:1 入场托底，先清掉更早的淡出层，保证任一帧都有满不透明背景
        old = img.cloneNode(false);
        old.removeAttribute('id');
        old.className = 'user-bg-img is-fading-out';
        old.style.backgroundImage = 'url("' + from + '")';
        old.style.backgroundSize = 'cover';
        old.style.backgroundPosition = 'center';
        parent.insertBefore(old, img);
        $$('.user-bg-img.is-fading-out', parent).forEach(el => {
          if (el !== old && el.parentNode) el.parentNode.removeChild(el);
        });
      }
      visualBgSrc = src;
      img.classList.add('is-fading-in');
      void img.offsetWidth;
      img.style.backgroundImage = src ? 'url("' + src + '")' : '';
      img.style.backgroundSize = src ? 'cover' : '';
      img.style.backgroundPosition = src ? 'center' : '';
      if (!src && old) {
        void old.offsetWidth;
        old.classList.add('is-clear'); // 恢复默认背景：托底旧层淡出到透明
      } else {
        const reveal = () => { if (seq === bgSeq) img.classList.remove('is-fading-in'); };
        requestAnimationFrame(reveal);
        setTimeout(reveal, 80); // 窗口未激活时 rAF 可能延迟，兜底解除淡入
      }
      if (old) {
        let dropped = false;
        const drop = () => { if (!dropped) { dropped = true; if (old.parentNode) old.parentNode.removeChild(old); } };
        const onEnd = e => { if (e.propertyName === 'opacity') drop(); };
        old.addEventListener('transitionend', onEnd, { once: true });
        img.addEventListener('transitionend', onEnd, { once: true });
        setTimeout(drop, state.bgFade + 220);
      }
    });
  }
  function applyBackground() {
    const root = document.documentElement;
    const dyn = dynamicCoverURL();
    const src = dyn || state.background;
    root.classList.toggle('has-user-bg', !!src);
    root.classList.toggle('is-dynamic-bg', !!dyn);
    root.style.setProperty('--user-bg-blur', state.bgBlur + 'px');
    root.style.setProperty('--bg-fade', state.bgFade + 'ms');
    setBgLayer(src);
    const prev = $('#spBgPreview');
    if (prev) {
      prev.style.backgroundImage = state.background ? 'url("' + state.background + '")' : '';
      prev.style.backgroundSize = state.background ? 'cover' : '';
      prev.style.backgroundPosition = state.background ? 'center' : '';
    }
    const reset = $('#spBgResetBtn');
    if (reset) reset.hidden = !state.background;
    const row = $('#spBgBlurRow');
    if (row) row.hidden = !(state.background || state.dynamicBg);
    const fadeRow = $('#spBgFadeRow');
    if (fadeRow) fadeRow.hidden = false;
    $$('[data-bg-fade]').forEach(b => {
      const on = Number(b.dataset.bgFade) === state.bgFade;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const rng = $('#bgBlurRange');
    if (rng) rng.value = String(state.bgBlur);
    const val = $('#spBgBlurVal');
    if (val) val.textContent = state.bgBlur + ' px';
    const sw = $('.sp-switch[data-setting="dynamic-bg"]');
    if (sw) sw.setAttribute('aria-checked', String(state.dynamicBg === true));
  }

  function setBgBlur(v) {
    state.bgBlur = Math.max(0, Math.min(40, Math.round(Number(v) || 0)));
    document.documentElement.style.setProperty('--user-bg-blur', state.bgBlur + 'px');
    document.documentElement.style.setProperty('--crop-bg-blur', state.bgBlur + 'px');
    [['#bgBlurRange', '#spBgBlurVal'], ['#cropBgBlur', '#cropBgBlurVal']].forEach(pair => {
      const el = $(pair[0]); if (el) el.value = String(state.bgBlur);
      const lb = $(pair[1]); if (lb) lb.textContent = state.bgBlur + ' px';
    });
    saveBgBlur();
  }

  /* ---------- 游玩状态 / 星标收藏 ---------- */
  function loadStatus() {
    const o = readJSON(STATUS_KEY, {});
    return o && typeof o === 'object' ? o : {};
  }
  function saveStatus() { return writeJSON(STATUS_KEY, state.status); }
  function loadFavs() {
    const a = readJSON(FAV_KEY, []);
    return new Set(Array.isArray(a) ? a.map(Number).filter(Number.isFinite) : []);
  }
  function saveFavs() { return writeJSON(FAV_KEY, Array.from(state.favs)); }
  function setGameStatus(id, st) {
    if (st && !STATUS_LABEL[st]) return;
    if (st) state.status[id] = st; else delete state.status[id];
    saveStatus();
    render();
    refreshDetail();
  }
  function toggleFav(id) {
    if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
    saveFavs();
    render();
    refreshDetail();
    showToast(state.favs.has(id) ? '已加星标' : '已取消星标');
  }
  /* ---------- 路径体检：主进程批量核对文件是否存在 ---------- */
  let checkingPaths = false;
  async function runPathCheck(onlyIds) {
    if (!DESKTOP || !window.cicle || !window.cicle.checkPaths || checkingPaths) return;
    const ids = Array.isArray(onlyIds) ? onlyIds.map(Number) : null;
    const list = state.library
      .filter(g => (ids ? ids.indexOf(g.id) !== -1 : true) && (g.path || '').trim())
      .map(g => ({ id: g.id, path: g.path }));
    if (!list.length) {
      state.checkedPaths = true;
      if (!ids) state.broken.clear();
      else ids.forEach(id => state.broken.delete(id));
      render();
      refreshDetail();
      showToast('没有已设置的游戏路径');
      return;
    }
    checkingPaths = true;
    try {
      const res = await window.cicle.checkPaths(list);
      const miss = new Set(Array.isArray(res && res.missing) ? res.missing.map(Number) : []);
      if (ids) {
        ids.forEach(id => { if (miss.has(id)) state.broken.add(id); else state.broken.delete(id); });
      } else {
        state.broken = miss;
      }
      state.checkedPaths = true;
      if (state.broken.size === 0) state.onlyBroken = false;
      render();
      refreshDetail();
      const hint = $('#spPathCheckHint');
      if (hint) hint.textContent = state.broken.size ? '发现 ' + state.broken.size + ' 个失效路径' : '已检查 ' + list.length + ' 个，均正常';
      showToast(state.broken.size ? '路径体检完成：' + state.broken.size + ' 个失效' : '路径体检完成：' + list.length + ' 个均正常');
    } catch (e) {
      showToast('路径体检失败');
    } finally {
      checkingPaths = false;
    }
  }

  function loadCovers() {
    try {
      const raw = JSON.parse(localStorage.getItem(COVER_KEY) || '{}');
      if (!raw || typeof raw !== 'object') return {};
      const out = {};
      Object.keys(raw).forEach(k => {
        if (typeof raw[k] === 'string' && /^data:image\//.test(raw[k])) out[k] = raw[k];
      });
      return out;
    } catch (e) { return {}; }
  }
  function saveCovers() {
    try {
      localStorage.setItem(COVER_KEY, JSON.stringify(state.customCovers));
      return true;
    } catch (e) { return false; }
  }

  /* ---------- 自定义分组存储 ---------- */
  function loadGroups() {
    try {
      const arr = JSON.parse(localStorage.getItem(GROUPS_KEY) || '[]');
      if (!Array.isArray(arr)) return [];
      return arr
        .filter(g => g && typeof g.id === 'string' && typeof g.name === 'string' && Array.isArray(g.ids))
        .map(g => ({
          id: g.id,
          name: String(g.name).replace(/\s+/g, ' ').trim().slice(0, 16) || '未命名分组',
          ids: g.ids.map(Number).filter(n => Number.isFinite(n))
        }));
    } catch (e) { return []; }
  }
  function saveGroups() {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(state.groups));
      return true;
    } catch (e) { return false; }
  }
  function loadCollapsed() {
    try {
      const arr = JSON.parse(localStorage.getItem(COLLAPSED_KEY) || '[]');
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch (e) { return []; }
  }
  function saveCollapsed() {
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(Array.from(state.collapsed)));
      return true;
    } catch (e) { return false; }
  }

  /* ---------- 自定义游戏 / 游戏路径 / 游戏助手 存储 ---------- */
  function readJSON(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function loadCustomGames() {
    const arr = readJSON(GAMES_KEY, []);
    if (!Array.isArray(arr)) return [];
    return arr.filter(g => g && Number.isFinite(Number(g.id)) && typeof g.title === 'string')
      .map(g => {
        const id = Number(g.id);
        const preset = ART_PRESETS[Math.abs(id) % ART_PRESETS.length];
        return {
          id,
          title: String(g.title).slice(0, 30),
          en: String(g.en || 'CUSTOM GAME').slice(0, 40),
          platform: PLATFORMS[g.platform] ? g.platform : 'pc',
          minutes: Number.isFinite(Number(g.minutes)) ? Math.max(0, Number(g.minutes)) : 0,
          daysAgo: Number.isFinite(Number(g.daysAgo)) ? Number(g.daysAgo) : 9999,
          installed: true,
          art: typeof g.art === 'string' ? g.art : preset.art,
          pal: Array.isArray(g.pal) && g.pal.length >= 5 ? g.pal.slice(0, 5) : preset.pal.slice()
        };
      });
  }
  function loadPaths() {
    const o = readJSON(PATHS_KEY, {});
    const out = {};
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(k => { if (typeof o[k] === 'string' && o[k].trim()) out[k] = o[k]; });
    }
    return out;
  }
  function loadAssistants() {
    const o = readJSON(ASSIST_KEY, {});
    const out = {};
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(k => {
        if (!Array.isArray(o[k])) return;
        const list = o[k].filter(a => a && typeof a.id === 'string' && typeof a.name === 'string')
          .map(a => ({
            id: a.id,
            name: String(a.name).replace(/\s+/g, ' ').trim().slice(0, 20) || '游戏助手',
            icon: (typeof a.icon === 'string' && /^data:image\//.test(a.icon)) ? a.icon : '',
            target: typeof a.target === 'string' ? a.target.trim().slice(0, 300) : '',
            admin: a.admin === true
          }));
        if (list.length) out[k] = list;
      });
    }
    return out;
  }
  function saveCustomGames() { return writeJSON(GAMES_KEY, state.customGames); }
  function savePaths() { return writeJSON(PATHS_KEY, state.paths); }
  function saveAssistants() {
    const out = {};
    Object.keys(state.assistants).forEach(k => {
      if (Array.isArray(state.assistants[k]) && state.assistants[k].length) out[k] = state.assistants[k];
    });
    return writeJSON(ASSIST_KEY, out);
  }
  /* 已从游戏库移除的演示游戏 id（演示数据本身不落盘，靠它记住删过哪些） */
  function loadRemoved() {
    const arr = readJSON(REMOVED_KEY, []);
    if (!Array.isArray(arr)) return [];
    const demo = new Set(GAMES.map(g => g.id));
    return arr.map(Number).filter(n => demo.has(n));
  }
  function saveRemoved() { return writeJSON(REMOVED_KEY, Array.from(state.removed)); }

  /* ---------- 游玩计时数据 ----------
   * playtime: id -> 累计秒数（含演示游戏原有的 minutes 基数），统一覆盖到 library
   * lastPlay: id -> 最近一次启动的时间戳，用于重启后还原 daysAgo
   * sessions: id -> { startedAt, base }，记录「本次会话开始时刻 + 会话开始前的累计秒数」，
   *           软件关掉/游戏仍在跑、或刷新页面后据此续算，既不重复累计也不丢时长
   */
  function loadPlaytime() {
    const o = readJSON(PLAYTIME_KEY, {});
    const out = {};
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(k => {
        const id = Number(k), sec = Number(o[k]);
        if (Number.isFinite(id) && Number.isFinite(sec) && sec >= 0) out[id] = sec;
      });
    }
    return out;
  }
  function loadLastPlay() {
    const o = readJSON(LASTPLAY_KEY, {});
    const out = {};
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(k => {
        const id = Number(k), t = Number(o[k]);
        if (Number.isFinite(id) && Number.isFinite(t) && t > 0) out[id] = t;
      });
    }
    return out;
  }
  function loadSessions() {
    const o = readJSON(SESSION_KEY, {});
    const out = {};
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(k => {
        const id = Number(k), v = o[k];
        if (Number.isFinite(id) && v && Number.isFinite(Number(v.startedAt)) && Number.isFinite(Number(v.base))) {
          const row = { startedAt: Number(v.startedAt), base: Math.max(0, Number(v.base)) };
          if (Number.isFinite(Number(v.dailyAt))) row.dailyAt = Number(v.dailyAt);
          out[id] = row;
        }
      });
    }
    return out;
  }
  function savePlaytime() { return writeJSON(PLAYTIME_KEY, state.playtime); }
  function saveLastPlay() { return writeJSON(LASTPLAY_KEY, state.lastPlay); }
  function saveSessions() { return writeJSON(SESSION_KEY, state.sessions); }

  /* 每日游玩时长：{ 'YYYY-MM-DD': { gameId: 秒 } }，按自然日切分累计，只留最近 30 天 */
  function dayKey(ts) {
    const d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function loadDaily() {
    const o = readJSON(DAILY_KEY, {});
    const out = {};
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(k => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !o[k] || typeof o[k] !== 'object') return;
        const row = {};
        Object.keys(o[k]).forEach(idStr => {
          const id = Number(idStr), sec = Number(o[k][idStr]);
          if (Number.isFinite(id) && Number.isFinite(sec) && sec > 0) row[id] = sec;
        });
        if (Object.keys(row).length) out[k] = row;
      });
    }
    // 只保留最近 30 天，避免长期运行后无限增长
    const keys = Object.keys(out).sort().slice(-30);
    const trimmed = {};
    keys.forEach(k => { trimmed[k] = out[k]; });
    return trimmed;
  }
  function saveDaily() { return writeJSON(DAILY_KEY, state.daily); }
  // 把 [from, to] 这段游玩时间按自然日 00:00 切开，累加到对应日期，避免跨零点算错
  function creditDaily(id, from, to) {
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return;
    let cur = from;
    while (cur < to) {
      const d = new Date(cur);
      const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const end = Math.min(to, next);
      const k = dayKey(cur);
      if (!state.daily[k]) state.daily[k] = {};
      state.daily[k][id] = (state.daily[k][id] || 0) + (end - cur) / 1000;
      cur = end;
    }
    const keys = Object.keys(state.daily).sort();
    if (keys.length > 30) keys.slice(0, keys.length - 30).forEach(k => { delete state.daily[k]; });
  }
  function dailySeconds(id) {
    const row = state.daily[dayKey()];
    return row && row[id] ? row[id] : 0;
  }
  // 今日游玩时长（含尚未到下一拍的实时增量）
  function todayLiveSeconds(id) {
    const t = state.timing.get(id);
    const pending = t && Number.isFinite(t.dailyAt) ? Math.max(0, Date.now() - t.dailyAt) / 1000 : 0;
    return dailySeconds(id) + pending;
  }
  function todayLabel(id) {
    const sec = todayLiveSeconds(id);
    return sec < 1 ? '0 秒' : formatLive(sec / 60);
  }

  /* 逐条备注：{ [gameId]: [{ id, text, enc:{iv,ct}|null, secret, at }] }
   * 保密条目只存 AES-GCM 密文，明文永不落盘；密码派生密钥只在内存里。 */
  function loadNotes() {
    const raw = readJSON(NOTES2_KEY, null);
    const out = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      Object.keys(raw).forEach(k => {
        const id = Number(k), arr = raw[k];
        if (!Number.isFinite(id) || !Array.isArray(arr)) return;
        out[id] = arr.filter(n => n && typeof n === 'object').map((n, i) => ({
          id: String(n.id || ('n-' + id + '-' + i)),
          text: typeof n.text === 'string' ? n.text.slice(0, 500) : '',
          enc: (n.enc && typeof n.enc.iv === 'string' && typeof n.enc.ct === 'string') ? { iv: n.enc.iv, ct: n.enc.ct } : null,
          secret: !!n.secret,
          at: Number(n.at) || 0
        }));
      });
    }
    // 旧版单条纯文本备注迁移为第一条明文（不覆盖已有 v2 数据）
    const legacy = readJSON(NOTES_KEY, {});
    let migrated = false;
    if (legacy && typeof legacy === 'object') {
      Object.keys(legacy).forEach(k => {
        const id = Number(k), v = legacy[k];
        if (!Number.isFinite(id) || typeof v !== 'string' || !v.trim()) return;
        if (!out[id]) out[id] = [];
        if (!out[id].length) { out[id].push({ id: 'legacy-' + id, text: v.slice(0, 500), enc: null, secret: false, at: 0 }); migrated = true; }
      });
    }
    if (migrated) writeJSON(NOTES2_KEY, out);
    return out;
  }
  function saveNotes() { return writeJSON(NOTES2_KEY, state.notes); }
  function notesOf(id) { return Array.isArray(state.notes[id]) ? state.notes[id] : []; }
  function noteSummary(id) {
    const list = notesOf(id);
    if (!list.length) return '未添加';
    const secret = list.filter(n => n.secret).length;
    return list.length + ' 条' + (secret ? ' · ' + secret + ' 保密' : '');
  }

  /* ---------- 保密备注：密码 + Windows DPAPI + AES-256-GCM 双层 ---------- */
  let vaultKey = null;              // CryptoKey，仅内存
  let vaultPlain = new Map();       // noteId -> 明文，仅内存
  let vaultIdleTimer = 0;
  function b64(bytes) {
    let s = '';
    const a = new Uint8Array(bytes);
    for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s);
  }
  function unb64(str) {
    const s = atob(String(str || ''));
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function vaultCfg() { const c = readJSON(VAULT_KEY, null); return (c && typeof c.salt === 'string' && typeof c.verifier === 'string') ? c : null; }
  async function deriveVaultBits(pwd, salt, iter) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pwd), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, 256));
  }
  async function deriveVaultKey(pwd, salt, iter) {
    return importRawKey(await deriveVaultBits(pwd, salt, iter));
  }
  // 固定 IV + 固定标记加密出的密文前 16 字节作为校验值，同一密码派生结果稳定
  async function vaultVerifier(key) {
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, key, new TextEncoder().encode('cicle-vault-v1'));
    return b64(new Uint8Array(ct).slice(0, 16));
  }
  function touchVault() {
    clearTimeout(vaultIdleTimer);
    if (!vaultKey) return;
    vaultIdleTimer = setTimeout(() => {
      lockVault();
      refreshNotesDlg();
      showToast('长时间未操作，保密备注已自动锁定');
    }, VAULT_IDLE_MS);
  }
  function lockVault() {
    vaultKey = null;
    vaultPlain.clear();
    clearTimeout(vaultIdleTimer);
  }
  function hasDpapi() { return !!(DESKTOP && window.cicle && window.cicle.dpapiSeal && window.cicle.dpapiUnseal); }
  async function dpapiSeal(rawB64) {
    if (!hasDpapi()) throw new Error('当前不是桌面版，无法启用系统级加密');
    const r = await window.cicle.dpapiSeal(rawB64);
    if (!r || !r.ok) throw new Error((r && r.error) || '系统加密不可用');
    return r.data;
  }
  async function dpapiUnseal(blob) {
    if (!hasDpapi()) throw new Error('当前不是桌面版，无法解密');
    const r = await window.cicle.dpapiUnseal(blob);
    if (!r || !r.ok) throw new Error((r && r.error) || '系统解密失败');
    return r.data;
  }
  async function importRawKey(raw) {
    return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }
  async function setupVault(pwd) {
    // 数据密钥与用户密码解耦：DPAPI(CurrentUser) 绑定本机 + 当前 Windows 账户，
    // 再用 PBKDF2 派生的密码密钥包装它 → 必须同时具备「密码」和「本机当前账户」才能解密
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const key = await importRawKey(raw);
    const dpapi = await dpapiSeal(b64(raw));
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const pwdKey = await deriveVaultKey(pwd, salt, VAULT_ITER);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, pwdKey, raw);
    const cfg = {
      salt: b64(salt), verifier: await vaultVerifier(key), iter: VAULT_ITER,
      dpapi, wrap: { iv: b64(iv), ct: b64(new Uint8Array(ct)) }
    };
    if (!writeJSON(VAULT_KEY, cfg)) throw new Error('存储写入失败');
    vaultKey = key;
    touchVault();
  }
  async function unlockVault(pwd) {
    const cfg = vaultCfg();
    if (!cfg) throw new Error('尚未设置密码');
    const pwdKey = await deriveVaultKey(pwd, unb64(cfg.salt), Number(cfg.iter) || VAULT_ITER);
    let key;
    if (cfg.dpapi && cfg.wrap && cfg.wrap.iv && cfg.wrap.ct) {
      // 双层格式：密码解开 wrap 得到数据密钥；DPAPI 解封同一数据密钥并互校
      let raw;
      try {
        raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(cfg.wrap.iv) }, pwdKey, unb64(cfg.wrap.ct)));
      } catch (e) { throw new Error('密码不正确'); }
      if (await vaultVerifier(await importRawKey(raw)) !== cfg.verifier) throw new Error('密码校验失败');
      let raw2;
      try { raw2 = unb64(await dpapiUnseal(cfg.dpapi)); }
      catch (e) { throw new Error('无法解密：保密密码绑定了另一台电脑或 Windows 账户'); }
      if (raw2.length !== raw.length || !raw2.every((v, i) => v === raw[i])) throw new Error('系统密钥校验失败');
      key = await importRawKey(raw2);
    } else {
      // 旧版单层 vault：密码派生密钥即数据密钥；解锁成功后自动补 DPAPI 绑定，旧密文无缝兼容
      if (await vaultVerifier(pwdKey) !== cfg.verifier) throw new Error('密码不正确');
      key = pwdKey;
      const raw = await deriveVaultBits(pwd, unb64(cfg.salt), Number(cfg.iter) || VAULT_ITER);
      if (cfg.dpapi) {
        let raw2;
        try { raw2 = unb64(await dpapiUnseal(cfg.dpapi)); }
        catch (e) { throw new Error('无法解密：保密密码绑定了另一台电脑或 Windows 账户'); }
        if (raw2.length !== raw.length || !raw2.every((v, i) => v === raw[i])) throw new Error('系统密钥校验失败');
      } else if (hasDpapi()) {
        try { writeJSON(VAULT_KEY, Object.assign({}, cfg, { dpapi: await dpapiSeal(b64(raw)) })); } catch (e) { /* 升级失败不阻断本次解锁 */ }
      }
    }
    vaultKey = key;
    touchVault();
  }
  async function encryptNote(text) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vaultKey, new TextEncoder().encode(text));
    return { iv: b64(iv), ct: b64(new Uint8Array(ct)) };
  }
  async function decryptNote(n) {
    if (vaultPlain.has(n.id)) return vaultPlain.get(n.id);
    if (!vaultKey || !n.enc) return '';
    try {
      const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(n.enc.iv) }, vaultKey, unb64(n.enc.ct));
      const text = new TextDecoder().decode(buf);
      vaultPlain.set(n.id, text);
      return text;
    } catch (e) { return ''; }
  }

  const state = {
    library: [],
    customCovers: loadCovers(),
    groups: loadGroups(),
    customGames: loadCustomGames(),
    paths: loadPaths(),
    assistants: loadAssistants(),
    adminAll: readJSON(ADMIN_ALL_KEY, false) === true,
    adminGames: (() => {
      const o = readJSON(ADMIN_GAMES_KEY, {});
      return o && typeof o === 'object' ? o : {};
    })(),
    order: (() => {
      const a = readJSON(ORDER_KEY, []);
      return Array.isArray(a) ? a.map(Number).filter(n => Number.isFinite(n)) : [];
    })(),
    removed: new Set(loadRemoved()),
    avatar: loadAvatar(),
    background: loadBackground(),
    bgBlur: loadBgBlur(),
    bgFade: loadBgFade(),
    bgImages: loadBgImages(),
    scanDir: (() => { try { return localStorage.getItem(SCAN_DIR_KEY) || ''; } catch (e) { return ''; } })(),
    dynamicBg: (() => { try { return localStorage.getItem(DYNAMIC_BG_KEY) === '1'; } catch (e) { return false; } })(),
    status: loadStatus(),
    favs: loadFavs(),
    broken: new Set(),
    checkedPaths: false,
    statusFilter: 'all',
    onlyBroken: false,
    meta: loadMeta(),
    playtime: loadPlaytime(),
    lastPlay: loadLastPlay(),
    sessions: loadSessions(),
    daily: loadDaily(),
    notes: loadNotes(),
    timing: new Map(),
    tab: 'all',
    // 「全部」视图按分组分区显示（可选，默认关）
    groupView: (() => { try { return localStorage.getItem(GROUP_VIEW_KEY) === '1'; } catch (e) { return false; } })(),
    // 分区折叠状态（按分组 id 或 '__other__'）
    collapsed: new Set(loadCollapsed()),
    query: '',
    sort: (() => {
      const v = localStorage.getItem(SORT_KEY);
      return v && SORT_LABEL[v] ? v : 'time';
    })(),
    onlyRecent: false,
    closeAction: 'ask',
    running: new Set(),
    selecting: false,
    // 从空分组「去挑选游戏」进来时记住目标分组，选完一键加入，不必再选一次组名
    pickForGroup: null,
    selected: new Set(),
    detailId: null
  };
  function freshLibrary() {
    const now = Date.now();
    const mk = g => {
      const o = Object.assign({}, g, {
        custom: state.customCovers[g.id] || null,
        path: state.paths[g.id] || '',
        assistants: (state.assistants[g.id] || []).map(a => Object.assign({}, a))
      });
      // 计时结果覆盖原始数据（演示游戏的 minutes 基数已包含在累计秒数里）
      if (Object.prototype.hasOwnProperty.call(state.playtime, o.id)) o.minutes = state.playtime[o.id] / 60;
      if (state.lastPlay[o.id]) o.daysAgo = Math.max(0, Math.floor((now - state.lastPlay[o.id]) / 86400000));
      return o;
    };
    return GAMES.filter(g => !state.removed.has(g.id)).map(mk).concat(state.customGames.map(mk));
  }
  state.library = freshLibrary();

  let lastFocus = null;
  let toastTimer = 0;
  let closeTimer = 0;

  /* ---------- 工具函数 ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function formatTime(m) {
    m = Math.max(0, Number(m) || 0);
    if (m >= 60) {
      const h = Math.round(m / 60 * 10) / 10;
      return (Number.isInteger(h) ? h : h.toFixed(1)) + ' 小时';
    }
    // 玩了不到 1 分钟也要看得出变化，别再显示「0 分钟」
    if (m > 0 && m < 1) return Math.max(1, Math.round(m * 60)) + ' 秒';
    return Math.floor(m) + ' 分钟';
  }
  // 本次会话已玩时长（秒级，实时）
  function sessionTime(id) {
    const t = state.timing.get(id);
    if (!t) return '0 秒';
    const sec = Math.max(0, Math.floor((Date.now() - t.startedAt) / 1000));
    if (sec < 60) return sec + ' 秒';
    const min = Math.floor(sec / 60);
    if (min < 60) return min + ' 分 ' + (sec % 60) + ' 秒';
    return Math.floor(min / 60) + ' 小时 ' + (min % 60) + ' 分';
  }
  // 计时中的游戏用秒级实时显示，启动后立刻能看到数字在走
  function formatLive(m) {
    const sec = Math.max(0, Math.round((Number(m) || 0) * 60));
    if (sec < 60) return sec + ' 秒';
    const min = Math.floor(sec / 60);
    if (min >= 60) return formatTime(sec / 60);
    return min + ' 分 ' + (sec % 60) + ' 秒';
  }
  function relDays(d) {
    if (d >= 9000) return '从未游玩';
    return d <= 0 ? '今天' : d === 1 ? '昨天' : d + ' 天前';
  }
  function isTyping(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
  }

  /* ---------- 数据管线 ---------- */
  function baseFiltered() {
    const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return state.library.filter(g => {
      if (state.onlyRecent && g.daysAgo > 7) return false;
      if (state.statusFilter === 'fav') { if (!state.favs.has(g.id)) return false; }
      else if (state.statusFilter !== 'all' && state.status[g.id] !== state.statusFilter) return false;
      if (state.onlyBroken && !state.broken.has(g.id)) return false;
      if (tokens.length) {
        const hay = (g.title + ' ' + g.en).toLowerCase();
        if (!tokens.every(t => hay.indexOf(t) !== -1)) return false;
      }
      return true;
    });
  }
  function activeGroup() {
    if (state.tab === 'all') return null;
    return state.groups.find(g => g.id === state.tab) || null;
  }
  function visibleGames() {
    const grp = activeGroup();
    const list = baseFiltered().filter(g => !grp || grp.ids.indexOf(g.id) !== -1);
    return sortList(list);
  }
  function sortList(list) {
    const arr = list.slice();
    if (state.sort === 'time') arr.sort((a, b) => (b.minutes - a.minutes) || (a.id - b.id));
    else if (state.sort === 'recent') arr.sort((a, b) => (a.daysAgo - b.daysAgo) || (b.minutes - a.minutes));
    else if (state.sort === 'custom') {
      const pos = new Map(state.order.map((id, i) => [id, i]));
      arr.sort((a, b) => {
        const pa = pos.has(a.id) ? pos.get(a.id) : (Number.MAX_SAFE_INTEGER + a.id);
        const pb = pos.has(b.id) ? pos.get(b.id) : (Number.MAX_SAFE_INTEGER + b.id);
        return pa - pb;
      });
    } else arr.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'));
    return arr;
  }
  function saveOrder() { return writeJSON(ORDER_KEY, state.order); }
  function saveSort() { try { localStorage.setItem(SORT_KEY, state.sort); return true; } catch (e) { return false; } }

  /* ---------- 「全部」按分组显示 ---------- */
  function saveGroupView() {
    try { localStorage.setItem(GROUP_VIEW_KEY, state.groupView ? '1' : '0'); return true; } catch (e) { return false; }
  }
  // 只在「全部」tab、开关打开且确实有分组时生效；分组 tab 本身就是筛选，无需分区
  function groupedView() {
    return state.tab === 'all' && state.groupView && state.groups.length > 0;
  }
  function toggleGroupView() {
    if (!state.groups.length) { showToast('先新建一个分组，再开启按分组显示'); return; }
    state.groupView = !state.groupView;
    saveGroupView();
    render();
    showToast(state.groupView ? '已按分组显示' : '已恢复为统一列表');
  }
  // 把已排序的可见列表切成若干分区；一个游戏可同时属于多个分组，
  // 每个所属分组都显示它（不再「先到先得」），「未分组」只收不属于任何分组的游戏
  function groupSections(list) {
    const out = [];
    const groupedIds = new Set();
    state.groups.forEach(grp => {
      const ids = new Set(grp.ids);
      const items = list.filter(g => ids.has(g.id));
      items.forEach(g => groupedIds.add(g.id));
      if (items.length) out.push({ id: grp.id, name: grp.name, items, other: false });
    });
    const rest = list.filter(g => !groupedIds.has(g.id));
    if (rest.length) out.push({ id: '__other__', name: '未分组', items: rest, other: true });
    return out;
  }
  function toggleGroupCollapse(id) {
    const key = String(id);
    if (state.collapsed.has(key)) state.collapsed.delete(key);
    else state.collapsed.add(key);
    saveCollapsed();
    renderGrid();
  }
  // 分组拖动排序：tab 与分区标题共用，落点按 state.groups 顺序重排并落盘
  function reorderGroups(fromId, toId, after) {
    if (!fromId || !toId || fromId === toId) return false;
    const arr = state.groups.slice();
    const fi = arr.findIndex(g => g.id === fromId);
    if (fi < 0) return false;
    const item = arr.splice(fi, 1)[0];
    let ti = arr.findIndex(g => g.id === toId);
    if (ti < 0) return false;
    if (after) ti++;
    arr.splice(ti, 0, item);
    if (arr.every((g, i) => g.id === state.groups[i].id)) return false;
    state.groups = arr;
    saveGroups();
    return true;
  }

  /* ---------- 模板 ---------- */
  function coverArtHTML(g, prefix) {
    if (g.custom) {
      return '<img class="cover-art cover-img" src="' + esc(g.custom) + '" alt="" draggable="false">';
    }
    return renderCoverArt(g, prefix);
  }
  function cardHTML(g) {
    const sel = state.selected.has(g.id);
    const running = state.running.has(g.id);
    const timing = state.timing.has(g.id);
    const broken = state.broken.has(g.id);
    const st = state.status[g.id];
    const badges = [];
    if (broken) badges.push('<span class="card-badge is-broken" title="游戏路径不存在">路径失效</span>');
    if (state.favs.has(g.id)) badges.push('<span class="card-badge is-fav" title="星标收藏">★</span>');
    if (st && STATUS_LABEL[st]) badges.push('<span class="card-badge is-status st-' + esc(st) + '">' + esc(STATUS_LABEL[st]) + '</span>');
    return '<div class="game-card' + (sel ? ' is-selected' : '') + (broken ? ' is-broken' : '') + '" role="button" tabindex="0" data-id="' + g.id + '"' +
      ' title="单击查看详情 · 双击启动/停止游戏"' +
      ' aria-label="' + esc(g.title) + '，' + (timing ? formatLive(g.minutes) + '，计时中' : formatTime(g.minutes)) + (sel ? '，已选中' : '') + '"' +
      ' aria-pressed="' + (state.selecting ? sel : 'false') + '">' +
      '<span class="cover">' + coverArtHTML(g, 'g') +
      (badges.length ? '<span class="card-badges">' + badges.join('') + '</span>' : '') +
      '<span class="card-bar">' +
        '<span class="card-name' + (g.title.length >= 5 ? ' long' : '') + '">' + esc(g.title) + '</span>' +
        '<button type="button" class="card-play' + (running ? ' is-running' : '') + '" data-play="' + g.id + '" aria-label="' + (running ? '停止游戏：' : '开始游戏：') + esc(g.title) + '" title="' + (running ? '停止游戏' : '开始游戏') + '">' + (running ? ICON.stop : ICON.playRound) + '</button>' +
      '</span>' +
      '<span class="pick" aria-hidden="true">' + ICON.check + '</span>' +
      '</span>' +
      '<span class="game-caption' + (timing ? ' is-timing' : '') + '">' + ICON.clock + '<span>' + (timing ? formatLive(g.minutes) : formatTime(g.minutes)) + '</span></span>' +
      '</div>';
  }
  function emptyHTML(kind, group) {
    if (kind === 'library') {
      return '<div class="empty"><div class="empty-ico">' + ICON.box + '</div><h3>游戏库是空的</h3>' +
        '<p>添加自己的游戏，或把演示游戏加回来。</p>' +
        '<div class="empty-actions">' +
          '<button type="button" class="btn btn-primary" data-action="add-game">添加游戏</button>' +
          '<button type="button" class="btn btn-ghost" data-action="restore">恢复演示数据</button>' +
        '</div></div>';
    }
    if (kind === 'group') {
      return '<div class="empty"><div class="empty-ico">' + ICON.folder + '</div><h3>分组「' + esc(group.name) + '」还是空的</h3>' +
        '<p>点下方按钮去「全部」勾选游戏，选完直接加入本分组。</p>' +
        '<button type="button" class="btn btn-primary" data-action="pick-for-group">去挑选游戏</button></div>';
    }
    return '<div class="empty"><div class="empty-ico">' + ICON.search + '</div><h3>没有找到符合条件的游戏</h3>' +
      '<p>换个关键词，或清除当前的搜索与筛选条件。</p>' +
      '<button type="button" class="btn btn-ghost" data-action="clear-filters">清除搜索与筛选</button></div>';
  }

  /* ---------- 渲染 ---------- */
  // 目标分组被删 / 退出批量 / 切到别的 tab 时，挑选上下文自动失效，避免残留
  function pickGroup() {
    if (!state.pickForGroup || !state.selecting || state.tab !== 'all') return null;
    return state.groups.find(g => g.id === state.pickForGroup) || null;
  }
  function renderTabs() {
    if (state.tab !== 'all' && state.tab !== 'stats' && !state.groups.some(g => g.id === state.tab)) state.tab = 'all';
    const base = baseFiltered();
    const allTab = $('.tab[data-tab="all"]');
    const allCount = allTab.querySelector('.tab-count');
    if (allCount) allCount.textContent = base.length;
    const allOn = state.tab === 'all';
    allTab.classList.toggle('is-active', allOn);
    allTab.setAttribute('aria-selected', String(allOn));
    const statsTab = $('.tab[data-tab="stats"]');
    const statsOn = state.tab === 'stats';
    statsTab.classList.toggle('is-active', statsOn);
    statsTab.setAttribute('aria-selected', String(statsOn));

    $('#groupTabs').innerHTML = state.groups.map(grp => {
      const n = base.reduce((c, g) => c + (grp.ids.indexOf(g.id) !== -1 ? 1 : 0), 0);
      const on = state.tab === grp.id;
      return '<span class="tab-gwrap' + (on ? ' is-active' : '') + '">' +
        '<button type="button" class="tab tab-group' + (on ? ' is-active' : '') + '" role="tab" data-tab="' + esc(grp.id) + '" aria-selected="' + on + '" title="' + esc(grp.name) + '">' +
          '<span class="tab-name">' + esc(grp.name) + '</span><span class="tab-count">' + n + '</span>' +
        '</button>' +
      '</span>';
    }).join('');
  }

  function renderControls() {
    $('#sortLabel').textContent = SORT_LABEL[state.sort];
    $$('#sortMenu .menu-item').forEach(b => {
      const on = b.dataset.sort === state.sort;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', String(on));
    });
    const filterOn = state.onlyRecent || state.statusFilter !== 'all' || state.onlyBroken;
    $('#filterBtn').classList.toggle('has-dot', filterOn);
    $('#chkRecent').classList.toggle('checked', state.onlyRecent);
    $('#chkRecent').setAttribute('aria-checked', String(state.onlyRecent));
    $$('#filterStatus .fs-chip').forEach(b => {
      const on = b.dataset.status === state.statusFilter;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const chkB = $('#chkBroken');
    if (chkB) {
      chkB.hidden = !state.broken.size;
      chkB.classList.toggle('checked', state.onlyBroken);
      chkB.setAttribute('aria-checked', String(state.onlyBroken));
      const lbl = $('#chkBrokenLabel');
      if (lbl) lbl.textContent = '路径失效（' + state.broken.size + '）';
    }
    $('#batchBtn').classList.toggle('is-active', state.selecting);
    $('#batchBtn').setAttribute('aria-pressed', String(state.selecting));
    $('#batchLabel').textContent = state.selecting ? '退出批量' : '批量管理';
    document.body.classList.toggle('is-selecting', state.selecting);
    // 统计页不显示游戏库工具条
    const onStats = state.tab === 'stats';
    $('.controls').hidden = onStats;
    document.body.classList.toggle('is-stats', onStats);
    // 按分组显示的开关只在「全部」tab 出现：分组 tab 本身已是筛选视图
    $('#groupViewCtrl').hidden = state.tab !== 'all';
    $('#groupViewBtn').classList.toggle('is-active', state.groupView);
    $('#groupViewBtn').setAttribute('aria-pressed', String(state.groupView));
    $('#searchClear').hidden = !state.query;
    const coverHint = $('#coverCountHint');
    if (coverHint) coverHint.textContent = Object.keys(state.customCovers).length + ' 个';
  }

  /* ---------- 游玩统计视图：今日/本周/本月、排行、连续游玩天数、近 7 天 ---------- */
  function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function startOfWeek() { const d = startOfToday(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
  function startOfMonth() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); }
  function livePendingSeconds() {
    let sec = 0;
    state.timing.forEach(t => { sec += Math.max(0, (Date.now() - (t.dailyAt || Date.now())) / 1000); });
    return sec;
  }
  function dailyRangeSeconds(fromMs, toMs) {
    let sec = 0;
    const d = new Date(fromMs);
    d.setHours(0, 0, 0, 0);
    const end = new Date(toMs);
    for (; d <= end; d.setDate(d.getDate() + 1)) {
      const row = state.daily[dayKey(d.getTime())];
      if (!row) continue;
      Object.keys(row).forEach(id => { sec += Number(row[id]) || 0; });
    }
    if (fromMs <= startOfToday().getTime()) sec += livePendingSeconds();
    return sec;
  }
  function dayHasPlay(k) {
    const row = state.daily[k];
    return !!(row && Object.keys(row).some(id => Number(row[id]) > 0));
  }
  function streakDays() {
    const d = startOfToday();
    if (!dayHasPlay(dayKey(d.getTime()))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (dayHasPlay(dayKey(d.getTime()))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function statsData() {
    const rows = state.library
      .map(g => ({ g, sec: Math.max(0, (Number(g.minutes) || 0) * 60) }))
      .filter(r => r.sec > 0)
      .sort((a, b) => b.sec - a.sec);
    const total = rows.reduce((s, r) => s + r.sec, 0);
    const activeDays = Object.keys(state.daily).filter(dayHasPlay).length;
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = startOfToday();
      d.setDate(d.getDate() - i);
      const k = dayKey(d.getTime());
      const row = state.daily[k];
      let sec = row ? Object.keys(row).reduce((s, id) => s + (Number(row[id]) || 0), 0) : 0;
      if (i === 0) sec += livePendingSeconds();
      days.push({ label: (d.getMonth() + 1) + '/' + d.getDate(), sec, key: k });
    }
    return {
      today: dailyRangeSeconds(startOfToday().getTime(), Date.now()),
      week: dailyRangeSeconds(startOfWeek().getTime(), Date.now()),
      month: dailyRangeSeconds(startOfMonth().getTime(), Date.now()),
      streak: streakDays(),
      rows, total, activeDays, days
    };
  }
  function fmtDur(sec) { return formatTime((Number(sec) || 0) / 60); }
  function statsHTML() {
    const s = statsData();
    const top = s.rows.slice(0, 8);
    const maxDay = Math.max(1, ...s.days.map(d => d.sec));
    const kpi = [
      { key: 'today', label: '今日游玩', val: fmtDur(s.today), foot: s.today > 0 ? '继续保持' : '还没有开始' },
      { key: 'week', label: '本周累计', val: fmtDur(s.week), foot: '周一至今' },
      { key: 'month', label: '本月累计', val: fmtDur(s.month), foot: '本月 1 日至今' },
      { key: 'streak', label: '连续游玩', val: s.streak + ' 天', foot: '活跃 ' + s.activeDays + ' 天' }
    ];
    return '<div class="stats-view">' +
      '<div class="stats-head">' +
        '<div><h2 class="stats-title">游玩统计</h2><p class="stats-sub">只统计由 Cicle 启动的游戏时长</p></div>' +
        '<div class="stats-badge">累计 <b data-stat-kpi="total">' + fmtDur(s.total) + '</b> · <b data-stat-kpi="played">' + s.rows.length + '</b> 款游戏</div>' +
      '</div>' +
      '<div class="stats-kpis">' + kpi.map(k =>
        '<div class="stat-card"><span class="stat-card-label">' + k.label + '</span>' +
        '<strong class="stat-card-value" data-stat-kpi="' + k.key + '">' + k.val + '</strong>' +
        '<span class="stat-card-foot">' + k.foot + '</span></div>').join('') + '</div>' +
      '<div class="stats-panels">' +
        '<section class="stats-panel">' +
          '<h3 class="stats-panel-title">按游戏排行 <span>总时长 Top 8</span></h3>' +
          (top.length ? '<div class="stats-rank">' + top.map((r, i) =>
            '<div class="rank-row">' +
              '<span class="rank-i">' + (i + 1) + '</span>' +
              '<span class="rank-cover">' + coverArtHTML(r.g, 'r') + '</span>' +
              '<span class="rank-info"><span class="rank-name">' + esc(r.g.title) + '</span>' +
                '<span class="rank-track"><i style="width:' + Math.max(2, Math.round(r.sec / (top[0].sec || 1) * 100)) + '%"></i></span></span>' +
              '<span class="rank-val">' + fmtDur(r.sec) + '</span>' +
            '</div>').join('') + '</div>'
            : '<p class="stats-empty">还没有游玩记录，从游戏库启动一款游戏即可开始累积。</p>') +
        '</section>' +
        '<section class="stats-panel">' +
          '<h3 class="stats-panel-title">近 7 天 <span>每日时长</span></h3>' +
          '<div class="stats-bars">' + s.days.map(d =>
            '<div class="bar-col" title="' + d.key + '：' + fmtDur(d.sec) + '">' +
              '<span class="bar-val">' + (d.sec > 0 ? fmtDur(d.sec) : '') + '</span>' +
              '<span class="bar-track"><i style="height:' + (d.sec > 0 ? Math.max(4, Math.round(d.sec / maxDay * 100)) : 0) + '%"></i></span>' +
              '<span class="bar-label">' + d.label + '</span>' +
            '</div>').join('') + '</div>' +
        '</section>' +
      '</div>' +
    '</div>';
  }
  function renderStats() {
    if (state.tab === 'stats') $('#gridWrap').innerHTML = statsHTML();
  }
  function updateStatsLive() {
    if (state.tab !== 'stats') return;
    const s = statsData();
    const set = (k, v) => { const el = $('#gridWrap [data-stat-kpi="' + k + '"]'); if (el) el.textContent = v; };
    set('today', fmtDur(s.today));
    set('week', fmtDur(s.week));
    set('month', fmtDur(s.month));
    set('total', fmtDur(s.total));
    set('played', String(s.rows.length));
  }

  function renderGrid() {
    const wrap = $('#gridWrap');
    if (state.tab === 'stats') { wrap.innerHTML = statsHTML(); return; }
    const list = visibleGames();

    // 过滤后不可见的已选项自动剔除；但「去挑选游戏」流程允许跨搜索词累积多选
    if (!pickGroup()) {
      const vis = new Set(list.map(g => g.id));
      Array.from(state.selected).forEach(id => { if (!vis.has(id)) state.selected.delete(id); });
    }

    if (!state.library.length) { wrap.innerHTML = emptyHTML('library'); return; }
    if (!list.length) {
      const grp = activeGroup();
      if (grp && !grp.ids.some(id => state.library.some(g => g.id === id))) {
        wrap.innerHTML = emptyHTML('group', grp);
      } else {
        wrap.innerHTML = emptyHTML('filter');
      }
      return;
    }

    if (groupedView()) {
      const sections = groupSections(list);
      wrap.innerHTML = sections.map(sec => {
        const key = String(sec.id);
        const closed = state.collapsed.has(key);
        return '<section class="group-block' + (closed ? ' is-collapsed' : '') + '" data-group="' + esc(sec.id) + '">' +
          '<div class="group-head' + (sec.other ? ' is-other' : '') + (closed ? ' is-collapsed' : '') + '"' +
            ' role="button" tabindex="0" data-collapse="' + esc(sec.id) + '" aria-expanded="' + (!closed) + '"' +
            (sec.other ? '' : ' data-group-head="' + esc(sec.id) + '"') +
            ' title="点击折叠/展开' + (sec.other ? '' : ' · 长按拖动排序') + '">' +
            '<span class="group-caret" aria-hidden="true"></span>' +
            '<span class="dot" aria-hidden="true"></span>' +
            '<span class="group-title">' + esc(sec.name) + '</span>' +
            '<span class="n">' + sec.items.length + '</span>' +
          '</div>' +
          (closed ? '' : '<div class="grid">' + sec.items.map(cardHTML).join('') + '</div>') +
        '</section>';
      }).join('');
      return;
    }
    wrap.innerHTML = '<div class="grid">' + list.map(cardHTML).join('') + '</div>';
  }

  function renderSelBar() {
    const bar = $('#selBar');
    const n = state.selected.size;
    bar.classList.toggle('show', state.selecting && state.tab !== 'stats');
    bar.setAttribute('aria-hidden', String(!state.selecting));
    $('#selCount').innerHTML = '已选 <b>' + n + '</b><span class="sel-unit"> 个游戏</span>';
    const vis = visibleGames().map(g => g.id);
    const allOn = vis.length > 0 && vis.every(id => state.selected.has(id));
    $('#selAll').textContent = allOn ? '取消全选' : '全选当前';
    $('#selAll').disabled = !vis.length;
    $('#selRemove').disabled = n === 0;
    $('#selGroupBtn').disabled = n === 0;
    // 带目标分组的挑选流程：用「加入「X」」直接按钮替代「分组」下拉，不再二次选组名
    const pick = pickGroup();
    const join = $('#selJoinGroup');
    join.hidden = !pick;
    $('.sel-group-wrap').hidden = !!pick;
    if (pick) {
      const nm = pick.name.length > 8 ? pick.name.slice(0, 8) + '…' : pick.name;
      join.textContent = '加入「' + nm + '」';
      join.title = '把已选游戏加入「' + pick.name + '」';
      join.disabled = n === 0;
    }
    // 挑选流程里「完成」也当作完成添加，避免和主按钮混淆；主次用一个绿一个幽灵区分
    const done = $('#selDone');
    done.textContent = pick ? '完成添加' : '完成';
    done.classList.toggle('btn-primary', !pick);
    done.classList.toggle('btn-ghost', !!pick);
    if (!state.selecting || n === 0 || pick) closeSelGroupPop();
  }

  function render() {
    if (state.pickForGroup && !pickGroup()) state.pickForGroup = null;
    renderTabs();
    renderControls();
    renderGrid();
    renderSelBar();
    syncTrayRecent();
  }

  /* ---------- 提示 ---------- */
  function showToast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
  }

  /* ---------- 菜单 ---------- */
  function closeMenus() {
    $$('.ctrl.open').forEach(c => {
      c.classList.remove('open');
      const b = c.querySelector('.ctrl-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  function setSettings(open) {
    const pop = $('#settingsPop');
    const btn = $('#settingsBtn');
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.classList.toggle('is-open', open);
    if (open) {
      closeMenus();
      closeDetail();
      const coverHint = $('#coverCountHint');
      if (coverHint) coverHint.textContent = Object.keys(state.customCovers).length + ' 个';
      updateCloseActionHint();
      updateAdminAllHint();
      renderVaultUI();
      applyBackground();
    } else {
      hideVaultPwd();
      const pal = $('#spAccentPalette');
      if (pal) pal.hidden = true;
      const ab = $('#spAccentBtn');
      if (ab) ab.setAttribute('aria-expanded', 'false');
    }
  }
  function updateCloseActionHint() {
    $$('[data-close-action]').forEach(b => {
      const on = b.dataset.closeAction === state.closeAction;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function updateAdminAllHint() {
    const sw = $('.sp-switch[data-setting="admin-all"]');
    if (sw) sw.setAttribute('aria-checked', String(state.adminAll === true));
  }
  function shouldRunAdmin(g) {
    return state.adminAll === true || (g && state.adminGames[g.id] === true);
  }

  /* ---------- 外观：深色 / 浅色（白色磨砂亚克力）+ 主题色 ---------- */
  function isLight() { return document.documentElement.classList.contains('is-light'); }
  function hexRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbHex(rgb) { return '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
  function mixRgb(a, b, t) { return a.map((v, i) => v + (b[i] - v) * t); }
  function relLum(rgb) {
    const c = rgb.map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function applyAccent() {
    let saved = '';
    try { saved = localStorage.getItem(ACCENT_KEY) || ''; } catch (e) {}
    const base = hexRgb(saved) || hexRgb(DEFAULT_ACCENT);
    const light = isLight();
    // 深色模式仅对过暗的颜色提亮、浅色模式压暗过亮的颜色，保证 Logo / 按钮 / 文字都清晰
    let main = base.slice();
    for (let i = 0; i < 24 && (light ? relLum(main) > 0.26 : relLum(main) < 0.18); i++) {
      main = mixRgb(main, light ? [0, 0, 0] : [255, 255, 255], 0.08);
    }
    const st = document.documentElement.style;
    st.setProperty('--accent', rgbHex(main));
    st.setProperty('--accent-rgb', main.map(Math.round).join(', '));
    st.setProperty('--accent-light', rgbHex(mixRgb(main, [255, 255, 255], 0.22)));
    st.setProperty('--accent-ink', relLum(main) > 0.42 ? '#04231d' : '#ffffff');
    const preset = ACCENT_PRESETS.find(p => p.hex.toLowerCase() === (saved || DEFAULT_ACCENT).toLowerCase());
    const val = $('#spAccentVal');
    if (val) val.textContent = preset ? preset.name : (hexRgb(saved) ? '自定义 · ' + saved.toUpperCase() : '青绿 · 默认');
    const picker = $('#accentColor');
    if (picker) picker.value = rgbHex(base);
    $$('[data-accent]').forEach(b => b.classList.toggle('is-active', !!(preset && b.dataset.accent.toLowerCase() === preset.hex)));
  }
  function setAccent(hex) {
    const rgb = hexRgb(hex);
    if (!rgb) return;
    const val = rgbHex(rgb);
    try { localStorage.setItem(ACCENT_KEY, val === DEFAULT_ACCENT ? '' : val); } catch (e) {}
    applyAccent();
  }
  function applyTheme() {
    const light = isLight();
    const btn = $('#themeBtn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(light));
      btn.title = light ? '切换为深色模式' : '切换为浅色模式';
    }
    applyAccent();
  }
  function toggleTheme() {
    const light = !isLight();
    document.documentElement.classList.toggle('is-light', light);
    try { localStorage.setItem(THEME_KEY, light ? 'light' : 'dark'); } catch (e) {}
    // 同步原生窗口控件覆盖层颜色，避免浅色下右上角残留深色块
    if (DESKTOP && window.cicle.setTheme) {
      window.cicle.setTheme(light ? 'light' : 'dark').catch(() => {});
    }
    applyTheme();
    showToast(light ? '已切换为浅色模式' : '已切换为深色模式');
  }

  /* ---------- 统一确认弹窗（毛玻璃） ---------- */
  let confirmState = null, confirmTimer = 0;
  // buttons: [{ label, value, primary?, danger? }]；cancelIndex 为 X / Esc / 遮罩对应的按钮下标
  function openConfirm(opts) {
    return new Promise(resolve => {
      closeTabCtx();
      closeMenus();
      closeGroupPops();
      const dlg = $('#confirmDlg');
      const ico = $('#confirmIco');
      ico.className = 'confirm-ico' + (opts.icon === 'danger' ? ' is-danger' : '');
      ico.innerHTML = opts.icon === 'danger' ? ICON.trash : ICON.box;
      $('#confirmTitle').textContent = opts.title || '';
      const det = $('#confirmDetail');
      det.textContent = opts.detail || '';
      det.hidden = !opts.detail;
      const cw = $('#confirmCheckWrap');
      cw.hidden = !opts.checkbox;
      $('#confirmCheck').setAttribute('aria-checked', 'false');
      $('#confirmActions').innerHTML = (opts.buttons || []).map((b, i) =>
        '<button type="button" class="btn ' + (b.primary ? 'btn-primary' : (b.danger ? 'btn-ghost btn-danger' : 'btn-ghost')) + '" data-confirm="' + i + '">' + esc(b.label) + '</button>'
      ).join('');
      confirmState = { opts, resolve, checked: false };
      clearTimeout(confirmTimer);
      dlg.hidden = false;
      void dlg.offsetWidth; // 先提交初始样式，避免刚唤出窗口时过渡被合并成瞬间跳变
      requestAnimationFrame(() => dlg.classList.add('show'));
    });
  }
  function finishConfirm(idx) {
    if (!confirmState) return;
    const { opts, resolve, checked } = confirmState;
    const btn = (opts.buttons || [])[idx] || { value: -1 };
    confirmState = null;
    const dlg = $('#confirmDlg');
    dlg.classList.remove('show');
    clearTimeout(confirmTimer);
    confirmTimer = setTimeout(() => { dlg.hidden = true; }, 320);
    resolve({ value: btn.value, checked: !!checked });
  }

  /* ---------- 分组右键菜单（不再常驻 X 按钮，避免误点） ---------- */
  let tabCtxId = null;
  function openTabCtx(id, x, y) {
    const grp = state.groups.find(g => g.id === id);
    if (!grp) return;
    tabCtxId = id;
    $('#tabCtxDelLabel').textContent = '删除分组「' + grp.name + '」';
    const m = $('#tabCtxMenu');
    m.hidden = false;
    m.style.left = '0px';
    m.style.top = '0px';
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) + 'px';
  }
  function closeTabCtx() {
    const m = $('#tabCtxMenu');
    if (m) m.hidden = true;
    tabCtxId = null;
  }
  function askDeleteGroup(id) {
    const grp = state.groups.find(g => g.id === id);
    if (!grp) return;
    openConfirm({
      title: '删除分组「' + grp.name + '」？',
      detail: '分组删除后，其中的游戏仍会留在游戏库中，不会被移除。',
      icon: 'danger',
      buttons: [{ label: '取消', value: 0 }, { label: '删除分组', value: 1, danger: true }],
      cancelIndex: 0
    }).then(r => { if (r.value === 1) deleteGroup(id); });
  }

  /* ---------- 自定义分组 ---------- */
  let selGroupNew = false;

  function newGroupId() {
    return 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function createGroup(rawName, memberIds) {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!name) { showToast('请输入分组名称'); return null; }
    if (state.groups.some(g => g.name === name)) { showToast('已有同名分组「' + name + '」'); return null; }
    const grp = { id: newGroupId(), name, ids: (memberIds || []).slice() };
    state.groups.push(grp);
    if (!saveGroups()) showToast('分组已创建，但浏览器存储空间不足，刷新后不会保留');
    return grp;
  }
  function deleteGroup(id) {
    const i = state.groups.findIndex(g => g.id === id);
    if (i < 0) return;
    const grp = state.groups.splice(i, 1)[0];
    saveGroups();
    if (state.collapsed.delete(id)) saveCollapsed();
    if (state.tab === id) state.tab = 'all';
    closeGroupPops();
    render();
    showToast('已删除分组「' + grp.name + '」，游戏仍在库中');
  }
  function addSelectedToGroup(gid) {
    const grp = state.groups.find(g => g.id === gid);
    if (!grp) return;
    const ids = Array.from(state.selected);
    if (!ids.length) return;
    let added = 0;
    ids.forEach(id => { if (grp.ids.indexOf(id) === -1) { grp.ids.push(id); added++; } });
    if (added) {
      const ok = saveGroups();
      showToast(ok ? '已把 ' + added + ' 个游戏加入「' + grp.name + '」' : '已加入分组，但浏览器存储空间不足');
    } else {
      showToast('所选游戏已在「' + grp.name + '」中');
    }
    closeSelGroupPop();
    render();
  }
  // 挑选流程闭环：一键加入目标分组 → 退出批量 → 回到该分组查看结果
  function finishPickForGroup() {
    const grp = pickGroup();
    if (!grp) return;
    if (!state.selected.size) { showToast('先勾选要加入「' + grp.name + '」的游戏'); return; }
    const gid = grp.id;
    const count = state.selected.size;
    addSelectedToGroup(gid);
    state.pickForGroup = null;
    state.selected.clear();
    state.selecting = false;
    // 挑选时可能用过搜索/筛选，切回分组前清掉，否则刚加入的游戏会被过滤掉、看着像没进组
    state.query = '';
    state.onlyRecent = false;
    const si = $('#searchInput');
    if (si) si.value = '';
    state.tab = gid;
    closeSelGroupPop();
    render();
    $('#main').scrollTop = 0;
    showToast('已把 ' + count + ' 个游戏加入「' + grp.name + '」，已切回该分组');
  }
  function removeSelectedFromGroup(gid) {
    const grp = state.groups.find(g => g.id === gid);
    if (!grp) return;
    const before = grp.ids.length;
    grp.ids = grp.ids.filter(id => !state.selected.has(id));
    const n = before - grp.ids.length;
    if (n) saveGroups();
    closeSelGroupPop();
    render();
    showToast(n ? '已从「' + grp.name + '」移出 ' + n + ' 个游戏' : '所选游戏不在「' + grp.name + '」中');
  }

  function clampPopHoriz(pop) {
    if (!pop || pop.hidden) return;
    pop.style.marginLeft = '0px';
    const r = pop.getBoundingClientRect();
    const vw = window.innerWidth;
    let dx = 0;
    if (r.left < 8) dx = 8 - r.left;
    else if (r.right > vw - 8) dx = (vw - 8) - r.right;
    pop.style.marginLeft = dx ? Math.round(dx) + 'px' : '';
  }
  function setTabPop(open) {
    const pop = $('#tabPop');
    const btn = $('#tabAdd');
    if (!pop) return;
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.classList.toggle('is-open', open);
    if (open) {
      closeMenus();
      closeSelGroupPop();
      $('#groupNameInput').value = '';
      clampPopHoriz(pop);
      setTimeout(() => $('#groupNameInput').focus(), 30);
    } else {
      pop.style.marginLeft = '';
    }
  }
  function closeSelGroupPop() {
    const pop = $('#selGroupPop');
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    selGroupNew = false;
    const btn = $('#selGroupBtn');
    btn.setAttribute('aria-expanded', 'false');
    btn.classList.remove('is-open');
  }
  function renderSelGroupPop() {
    const pop = $('#selGroupPop');
    const grp = activeGroup();
    const ids = Array.from(state.selected);
    const n = ids.length;
    let html = '<div class="sg-head">已选 <b>' + n + '</b> 个游戏</div>';
    if (grp) {
      html += '<button type="button" class="sg-item sg-item-danger" data-sg-act="remove-current">' + ICON.minus +
        '<span>从「' + esc(grp.name) + '」移出</span></button>' +
        '<span class="sg-sep" aria-hidden="true"></span>';
    }
    html += '<div class="sg-title">加入分组</div>';
    if (state.groups.length) {
      html += state.groups.map(g => {
        const hasAll = n > 0 && ids.every(id => g.ids.indexOf(id) !== -1);
        const inN = ids.reduce((c, id) => c + (g.ids.indexOf(id) !== -1 ? 1 : 0), 0);
        const meta = hasAll ? '已含全部' : inN ? '已含 ' + inN : g.ids.length + ' 个';
        return '<button type="button" class="sg-item' + (hasAll ? ' is-in' : '') + '" data-sg-act="add" data-gid="' + esc(g.id) + '">' +
          ICON.folder + '<span class="sg-name">' + esc(g.name) + '</span><span class="sg-meta">' + meta + '</span></button>';
      }).join('');
    } else {
      html += '<p class="sg-empty">还没有自定义分组</p>';
    }
    html += '<span class="sg-sep" aria-hidden="true"></span>';
    if (selGroupNew) {
      html += '<form class="sg-new-form" id="sgNewForm" novalidate>' +
        '<input id="sgNewInput" type="text" maxlength="16" placeholder="新分组名称" autocomplete="off" spellcheck="false" aria-label="新分组名称">' +
        '<button type="submit" class="sg-new-btn">创建并加入</button></form>';
    } else {
      html += '<button type="button" class="sg-item sg-item-new" data-sg-act="new">' + ICON.plus + '<span>新建分组并加入</span></button>';
    }
    pop.innerHTML = html;
    clampPopHoriz(pop);
  }
  function setSelGroupPop(open) {
    const pop = $('#selGroupPop');
    const btn = $('#selGroupBtn');
    if (!pop) return;
    pop.hidden = !open;
    if (!open) pop.style.marginLeft = '';
    btn.setAttribute('aria-expanded', String(open));
    btn.classList.toggle('is-open', open);
    if (open) {
      selGroupNew = false;
      closeMenus();
      setTabPop(false);
      renderSelGroupPop();
    } else {
      selGroupNew = false;
    }
  }
  function closeGroupPops() {
    setTabPop(false);
    closeSelGroupPop();
    closeTabCtx();
  }

  /* ---------- 选择模式 ---------- */
  function setSelecting(on) {
    state.selecting = on;
    if (!on) { state.selected.clear(); state.pickForGroup = null; }
    render();
  }
  function toggleSelect(id, cardEl) {
    if (state.selected.has(id)) state.selected.delete(id); else state.selected.add(id);
    const on = state.selected.has(id);
    if (cardEl) {
      cardEl.classList.toggle('is-selected', on);
      cardEl.setAttribute('aria-pressed', String(on));
    }
    renderSelBar();
  }
  function removeGames(ids) {
    if (!ids.length) return;
    const set = new Set(ids);
    state.library = state.library.filter(g => !set.has(g.id));
    state.selected.clear();
    state.selecting = false;
    let grpChanged = false;
    state.groups.forEach(grp => {
      const before = grp.ids.length;
      grp.ids = grp.ids.filter(id => !set.has(id));
      if (grp.ids.length !== before) grpChanged = true;
    });
    if (grpChanged) saveGroups();
    const beforeOrder = state.order.length;
    state.order = state.order.filter(id => !set.has(id));
    if (state.order.length !== beforeOrder) saveOrder();

    // 自定义游戏、路径、助手、封面一并清理，避免刷新后残留
    const beforeCustom = state.customGames.length;
    state.customGames = state.customGames.filter(g => !set.has(g.id));
    if (state.customGames.length !== beforeCustom) saveCustomGames();
    // 演示游戏记下「已移出」，否则重启后 freshLibrary 会把它们加回来
    let removedChanged = false;
    ids.forEach(id => {
      if (GAMES.some(g => g.id === id) && !state.removed.has(id)) { state.removed.add(id); removedChanged = true; }
    });
    if (removedChanged) saveRemoved();
    let metaChanged = false, notesChanged = false, statusChanged = false, favChanged = false, bgImgChanged = false;
    ids.forEach(id => {
      if (state.paths[id] != null) { delete state.paths[id]; metaChanged = true; }
      if (state.assistants[id] != null) { delete state.assistants[id]; metaChanged = true; }
      if (state.customCovers[id] != null) { delete state.customCovers[id]; metaChanged = true; }
      if (state.bgImages[id] != null) { delete state.bgImages[id]; bgImgChanged = true; }
      if (state.notes[id] != null) { delete state.notes[id]; notesChanged = true; }
      if (state.status[id] != null) { delete state.status[id]; statusChanged = true; }
      if (state.favs.has(id)) { state.favs.delete(id); favChanged = true; }
      state.broken.delete(id);
    });
    if (notesChanged) saveNotes();
    if (statusChanged) saveStatus();
    if (favChanged) saveFavs();
    if (bgImgChanged) saveBgImages();
    if (metaChanged) { savePaths(); saveAssistants(); saveCovers(); }

    if (state.detailId != null && set.has(state.detailId)) closeDetail();
    showToast('已移出 ' + ids.length + ' 个游戏');
    render();
  }

  /* ---------- 自定义封面：选图 → 拖动/缩放裁剪 → 按 16:25 输出 ---------- */
  const CROP_RATIO = 16 / 25;   // 封面比例
  const CROP_W = 640, CROP_H = 1000; // 输出尺寸

  let cropState = null; // { img, src, done, stageW, stageH, baseScale, zoom, x, y, drag }

  function openCrop(src, done) {
    const img = $('#cropImg');
    const stage = $('#cropStage');
    const dlg = $('#cropDlg');
    const zoom = $('#cropZoom');
    if (!img || !stage || !dlg) return;
    img.src = src;
    // 横版动态背景预览：用原图铺满，与当前模糊值联动
    const bgImg = $('#cropBgImg');
    if (bgImg) bgImg.style.backgroundImage = 'url("' + src + '")';
    setBgBlur(state.bgBlur);
    const useBg = $('#cropUseAsBg');
    if (useBg) useBg.checked = true;
    dlg.hidden = false;
    void dlg.offsetWidth;
    requestAnimationFrame(() => dlg.classList.add('show'));
    // 等图片解码完，按 stage 尺寸算「刚好铺满」的基础缩放
    const setup = () => {
      const r = stage.getBoundingClientRect();
      const stageW = Math.max(1, Math.round(r.width));
      const stageH = Math.max(1, Math.round(r.height));
      const baseScale = Math.max(stageW / img.naturalWidth, stageH / img.naturalHeight);
      cropState = { img, src, done, stageW, stageH, baseScale, zoom: 1, x: 0, y: 0, drag: null };
      zoom.value = '100';
      layoutCrop();
    };
    if (img.complete && img.naturalWidth) setup();
    else img.onload = setup;
  }

  function layoutCrop() {
    if (!cropState) return;
    const s = cropState;
    const dw = s.img.naturalWidth * s.baseScale * s.zoom;
    const dh = s.img.naturalHeight * s.baseScale * s.zoom;
    // 居中 + 用户拖动偏移，限制不能拖出空白
    const minX = s.stageW - dw, maxX = 0;
    const minY = s.stageH - dh, maxY = 0;
    s.x = Math.min(maxX, Math.max(minX, s.x));
    s.y = Math.min(maxY, Math.max(minY, s.y));
    s.img.style.width = dw + 'px';
    s.img.style.height = dh + 'px';
    s.img.style.left = s.x + 'px';
    s.img.style.top = s.y + 'px';
  }

  function closeCrop() {
    const dlg = $('#cropDlg');
    if (!dlg || dlg.hidden) return;
    dlg.classList.remove('show');
    clearTimeout(cropTimer);
    cropTimer = setTimeout(() => { dlg.hidden = true; }, 180);
    cropState = null;
  }
  let cropTimer = 0;

  function confirmCrop() {
    if (!cropState) return;
    const s = cropState;
    // 用显示尺寸反推源图裁剪框（所见即所得）
    const dw = s.img.naturalWidth * s.baseScale * s.zoom;
    const dh = s.img.naturalHeight * s.baseScale * s.zoom;
    const srcW = (s.stageW / dw) * s.img.naturalWidth;
    const srcH = (s.stageH / dh) * s.img.naturalHeight;
    const srcX = (-s.x / dw) * s.img.naturalWidth;
    const srcY = (-s.y / dh) * s.img.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = CROP_W;
    cv.height = CROP_H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(0, 0, CROP_W, CROP_H);
    try {
      ctx.drawImage(s.img, srcX, srcY, srcW, srcH, 0, 0, CROP_W, CROP_H);
    } catch (e) { /* 极端尺寸下忽略 */ }
    let data;
    try { data = cv.toDataURL('image/jpeg', 0.88); } catch (e) { data = s.img.src; }
    const done = s.done;
    const useBg = !!($('#cropUseAsBg') && $('#cropUseAsBg').checked);
    closeCrop();
    const finish = bgData => { if (done) done(data, bgData); };
    if (useBg) compressImage(s.src, 1600, 1000, 0.72, finish);
    else finish('');
  }

  function importCover(file, done) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { showToast('请选择图片文件'); return; }
    const reader = new FileReader();
    reader.onerror = () => showToast('读取图片失败');
    reader.onload = () => openCrop(reader.result, done);
    reader.readAsDataURL(file);
  }
  function persistCovers() {
    return saveCovers();
  }
  /* ---------- 自动补齐封面：扫描游戏目录里的现成封面图，一键套用 ----------
   * 与「更换封面 → 裁剪」完全独立：这里用 canvas 自动按 16:25 居中裁切，不弹裁剪框。 */
  function autoFitCover(src, done) {
    const img = new Image();
    img.onerror = () => done('');
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = CROP_W;
      cv.height = CROP_H;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#1b1d24';
      ctx.fillRect(0, 0, CROP_W, CROP_H);
      const scale = Math.max(CROP_W / img.naturalWidth, CROP_H / img.naturalHeight);
      const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      try { ctx.drawImage(img, (CROP_W - dw) / 2, (CROP_H - dh) / 2, dw, dh); }
      catch (e) { done(''); return; }
      let data;
      try { data = cv.toDataURL('image/jpeg', 0.88); } catch (e) { data = ''; }
      done(data);
    };
    img.src = src;
  }

  // 返回 { ok, data, name }：目录里现成封面图优先，找不到才回退 exe 内嵌图标
  function autoCoverSource(g) {
    if (!DESKTOP || !window.cicle.scanCovers) return Promise.resolve({ ok: false });
    if (!(g.path || '').trim()) return Promise.resolve({ ok: false, error: '未设置游戏路径' });
    const fit = (src, name) => new Promise(r => autoFitCover(src, d => r({ ok: !!d, data: d, name })));
    return window.cicle.scanCovers(g.path).then(res => {
      const best = res && res.ok && Array.isArray(res.items) ? res.items[0] : null;
      if (best) return fit(best.dataUrl, best.name);
      if (window.cicle.extractIcon) {
        return window.cicle.extractIcon(g.path).then(ic =>
          ic && ic.ok ? fit(ic.dataUrl, '游戏图标') : { ok: false });
      }
      return { ok: false };
    }).catch(() => ({ ok: false, error: '扫描失败' }));
  }

  function applyAutoCover(g, r) {
    g.custom = r.data;
    state.customCovers[g.id] = r.data;
    const ok = persistCovers();
    render();
    refreshDetail();
    showToast(ok ? '已自动补齐封面（' + r.name + '）' : '封面已更新，但浏览器存储空间不足，刷新后不会保留');
    return ok;
  }

  function scanOneCover(g) {
    showToast('正在扫描游戏目录…');
    autoCoverSource(g).then(r => {
      if (r.ok) applyAutoCover(g, r);
      else if (r.error === '未设置游戏路径') showToast('请先在游戏路径设置里指定程序');
      else showToast('游戏目录里没找到合适的封面图');
    });
  }

  // 批量：只补没有自定义封面的游戏，绝不覆盖手动设过的封面
  async function scanAllCovers() {
    const targets = state.library.filter(g => (g.path || '').trim() && !state.customCovers[g.id]);
    if (!targets.length) { showToast('没有需要补齐封面的游戏（已有封面不会覆盖）'); return; }
    showToast('正在扫描 ' + targets.length + ' 个游戏目录…');
    let done = 0;
    for (const g of targets) {
      let r;
      try { r = await autoCoverSource(g); } catch (e) { r = { ok: false }; }
      if (r && r.ok) { g.custom = r.data; state.customCovers[g.id] = r.data; done++; }
      if (done && done % 5 === 0) saveCovers();
    }
    saveCovers();
    render();
    refreshDetail();
    showToast('已为 ' + done + '/' + targets.length + ' 个游戏自动补齐封面（已有封面未改动）');
  }

  /* 助手图标：居中裁切成方形并压缩 */
  function importSquareIcon(file, done) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { showToast('请选择图片文件'); return; }
    const reader = new FileReader();
    reader.onerror = () => showToast('读取图片失败');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => showToast('无法解析这张图片');
      img.onload = () => {
        const size = 96;
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        const cv = document.createElement('canvas');
        cv.width = size;
        cv.height = size;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#1b1d24';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        let data;
        try { data = cv.toDataURL('image/jpeg', 0.9); } catch (e) { data = reader.result; }
        done(data);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }
  /* 背景图：等比缩放到 1600×1000 内，JPEG 压缩后存 localStorage，避免占满配额 */
  function compressImage(src, maxW, maxH, quality, done) {
    const img = new Image();
    img.onerror = () => done('');
    img.onload = () => {
      const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      if (!w || !h) { done(''); return; }
      const scale = Math.min(1, maxW / w, maxH / h);
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * scale));
      cv.height = Math.max(1, Math.round(h * scale));
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#16171c';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      let data;
      try { data = cv.toDataURL('image/jpeg', quality); } catch (e) { data = ''; }
      done(data);
    };
    img.src = src;
  }
  function importBackgroundImage(file, done) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { showToast('请选择图片文件'); done(''); return; }
    const reader = new FileReader();
    reader.onerror = () => { showToast('读取图片失败'); done(''); };
    reader.onload = () => {
      compressImage(reader.result, 1600, 1000, 0.72, data => {
        if (!data) showToast('无法解析这张图片');
        done(data);
      });
    };
    reader.readAsDataURL(file);
  }

  /* ---------- 游戏助手 ---------- */
  function assistIconHTML(a) {
    if (a.icon) return '<img src="' + esc(a.icon) + '" alt="" draggable="false">';
    const ch = String(a.name || '助').trim().charAt(0) || '助';
    return '<span class="dp-assist-char">' + esc(ch) + '</span>';
  }
  function assistRowHTML(g) {
    const list = Array.isArray(g.assistants) ? g.assistants : [];
    if (!list.length) return '';
    return '<div class="dp-assistants" aria-label="游戏助手">' + list.map(a =>
      '<button type="button" class="dp-assist" data-assist="' + esc(a.id) + '" title="打开助手：' + esc(a.name) + (a.track ? '（启动即计时）' : '') + '" aria-label="打开助手 ' + esc(a.name) + '">' +
        '<span class="dp-assist-ic">' + assistIconHTML(a) + '</span>' +
      '</button>'
    ).join('') + '</div>';
  }
  function openAssistant(g, aid) {
    const list = Array.isArray(g.assistants) ? g.assistants : [];
    const a = list.find(x => x.id === aid);
    if (!a) return;
    const target = (a.target || '').trim();
    // 助手启动器模式：助手纳入游戏进程树监控，开始计时并联动红色停止按钮
    if (DESKTOP && a.track === true && window.cicle.launchAssistant) {
      if (!target) { showToast('助手「' + a.name + '」未设置路径，无法计时'); return; }
      const runAsAdmin = state.adminAll === true || a.admin === true;
      window.cicle.launchAssistant({
        id: g.id, target, runAsAdmin,
        gameProcess: a.gameProcess || '',
        title: g.title || ''
      }).then(res => {
        if (res && res.ok) {
          showToast(res.tracked ? '已启动助手「' + a.name + '」并开始计时' : '已打开助手「' + a.name + '」');
        } else {
          showToast('无法启动助手「' + a.name + '」：' + ((res && res.error) || '未知错误'));
        }
      }).catch(() => showToast('启动助手失败'));
      return;
    }
    if (DESKTOP && (window.cicle.openPathAs || window.cicle.openPath)) {
      if (!target) { showToast('已打开助手「' + a.name + '」'); return; }
      const runAsAdmin = state.adminAll === true || a.admin === true;
      const call = window.cicle.openPathAs
        ? window.cicle.openPathAs({ target, runAsAdmin })
        : window.cicle.openPath(target);
      call.then(res => {
        if (res && res.ok) {
          showToast(res.external ? '正在打开助手「' + a.name + '」' : '已启动助手「' + a.name + '」');
        } else {
          showToast('无法启动助手「' + a.name + '」：' + ((res && res.error) || '未知错误'));
        }
      });
      return;
    }
    if (/^https?:\/\//i.test(target)) {
      window.open(target, '_blank', 'noopener,noreferrer');
      showToast('正在打开助手「' + a.name + '」');
    } else if (target) {
      showToast('已请求打开助手「' + a.name + '」（浏览器演示无法直接启动本地程序）');
    } else {
      showToast('已打开助手「' + a.name + '」');
    }
  }

  /* ---------- 详情浮层（贴卡片弹出） ---------- */
  const PANEL_GAP = 10;
  const VIEW_PAD = 12;

  function detailHTML(g) {
    const total = state.library.reduce((s, x) => s + x.minutes, 0) || 1;
    const share = g.minutes > 0 ? Math.max(1, Math.round(g.minutes / total * 1000) / 10) : 0;
    const assists = Array.isArray(g.assistants) ? g.assistants : [];
    return (
      '<button type="button" class="dp-close" id="dpClose" aria-label="关闭详情">' + ICON.x + '</button>' +
      '<div class="dp-cover cover">' + coverArtHTML(g, 'd') + '</div>' +
      '<div class="dp-body">' +
        // 不显示平台与安装状态标签（添加的游戏都是已安装、不关联平台），顶部只保留右侧 ··· 按钮
        '<div class="dp-top">' +
          '<div class="dp-status-row" role="group" aria-label="游玩状态">' +
            STATUS_ORDER.map(st => '<button type="button" class="dp-stat-chip' + (state.status[g.id] === st ? ' is-active is-' + st : '') + '" data-dp-status="' + st + '" aria-pressed="' + (state.status[g.id] === st) + '">' + STATUS_LABEL[st] + '</button>').join('') +
            '<button type="button" class="dp-fav-btn' + (state.favs.has(g.id) ? ' is-on' : '') + '" id="dpFav" aria-pressed="' + state.favs.has(g.id) + '" title="星标收藏" aria-label="星标收藏">★</button>' +
          '</div>' +
          '<div class="dp-more-wrap">' +
            '<button type="button" class="dp-more" id="dpMore" aria-haspopup="true" aria-expanded="false" aria-controls="dpMenu" aria-label="更多操作" title="更多操作">' + ICON.more + '</button>' +
          '</div>' +
        '</div>' +
        (state.broken.has(g.id) ? '<div class="dp-broken" title="游戏路径不存在，可在 ··· 菜单中重新设置"><span>!</span>游戏路径失效，请重新设置</div>' : '') +
        // 菜单参与文档流：展开时卡片自动变高，不再出现卡片内滚动条
        '<div class="dp-menu" id="dpMenu" role="menu" aria-label="更多操作" hidden>' +
          '<button type="button" class="dp-mi" role="menuitem" data-dp-action="cover">' + ICON.image + '<span>更换封面</span></button>' +
          (DESKTOP && window.cicle.scanCovers && (g.path || '').trim()
            ? '<button type="button" class="dp-mi" role="menuitem" data-dp-action="auto-cover">' + ICON.bot + '<span>自动补齐封面</span><span class="dp-mi-meta">扫描游戏目录</span></button>' : '') +
          (g.custom ? '<button type="button" class="dp-mi" role="menuitem" data-dp-action="reset-cover">' + ICON.reset + '<span>恢复默认封面</span></button>' : '') +
          '<span class="dp-mi-sep" aria-hidden="true"></span>' +
          (DESKTOP && window.cicle.igdbSearch ? '<button type="button" class="dp-mi" role="menuitem" data-dp-action="igdb">' + ICON.bot + '<span>从 IGDB 补全资料</span><span class="dp-mi-meta">' + (state.meta[g.id] ? '已补全' : '联网获取') + '</span></button>' : '') +
          '<button type="button" class="dp-mi" role="menuitem" data-dp-action="path">' + ICON.route + '<span>游戏路径设置</span><span class="dp-mi-meta">' + (state.broken.has(g.id) ? '路径失效' : (g.path ? '已设置' : '未设置')) + '</span></button>' +
          '<button type="button" class="dp-mi" role="menuitem" data-dp-action="assist">' + ICON.bot + '<span>绑定游戏助手</span><span class="dp-mi-meta">' + (assists.length ? assists.length + ' 个' : '未绑定') + '</span></button>' +
          '<button type="button" class="dp-mi" role="menuitem" data-dp-action="notes">' + ICON.note + '<span>备注</span><span class="dp-mi-meta">' + esc(noteSummary(g.id)) + '</span></button>' +
          '<span class="dp-mi-sep" aria-hidden="true"></span>' +
          '<button type="button" class="dp-mi dp-mi-danger" role="menuitem" data-dp-action="remove">' + ICON.trash + '<span>移出游戏库</span></button>' +
        '</div>' +
        '<h2 class="dp-title">' + esc(g.title) + '</h2>' +
        '<p class="dp-en">' + esc(g.en || 'CUSTOM GAME') + '</p>' +
        assistRowHTML(g) +
        '<div class="dp-stats">' +
          '<div class="dp-stat"><span class="dp-stat-label">总时长</span><span class="dp-stat-value" data-stat="total">' + (state.timing.has(g.id) ? formatLive(g.minutes) : formatTime(g.minutes)) + '</span></div>' +
          '<div class="dp-stat"><span class="dp-stat-label">今日游玩</span><span class="dp-stat-value" data-stat="today">' + todayLabel(g.id) + '</span></div>' +
          '<div class="dp-stat"><span class="dp-stat-label">最近游玩</span><span class="dp-stat-value">' + relDays(g.daysAgo) + '</span></div>' +
          '<div class="dp-stat"><span class="dp-stat-label">时长占比</span><span class="dp-stat-value" data-stat="share">' + share + '%</span></div>' +
        '</div>' +
        (state.timing.has(g.id)
          ? '<div class="dp-timing">' + ICON.clock + '<span>计时中 · 本次已玩 <b data-stat="session">' + sessionTime(g.id) + '</b></span></div>'
          : '') +
        metaHTML(g) +
        '<div class="dp-actions">' +
          (state.running.has(g.id)
            ? '<button type="button" class="dp-btn dp-btn-stop" id="dpPlay">' + ICON.stop + '<span>停止游戏</span></button>'
            : '<button type="button" class="dp-btn dp-btn-primary" id="dpPlay">' + ICON.play + '<span>开始游戏</span></button>') +
        '</div>' +
        '<input type="file" id="dpFile" accept="image/*" hidden>' +
      '</div>'
    );
  }

  /* IGDB 补全的详情：开发商/发行年/评分/类型 + 限高简介，避免详情卡溢出 */
  function metaHTML(g) {
    const m = state.meta[g.id];
    if (!m) return '';
    const bits = [];
    if (m.developer) bits.push(esc(m.developer));
    if (m.year) bits.push(String(m.year));
    if (m.rating != null) bits.push('评分 ' + m.rating);
    return '<div class="dp-meta">' +
      (bits.length ? '<div class="dp-meta-line">' + bits.join(' · ') + '</div>' : '') +
      (Array.isArray(m.genres) && m.genres.length ? '<div class="dp-meta-genres">' + m.genres.map(x => '<span>' + esc(x) + '</span>').join('') + '</div>' : '') +
      (m.summary ? '<p class="dp-summary">' + esc(m.summary) + '</p>' : '') +
      '<button type="button" class="dp-meta-clear" id="dpMetaClear">清除资料</button>' +
      '</div>';
  }

  /* 计算浮层位置：优先贴在对应卡片右侧，右侧放不下则贴左侧，纵向与卡片顶部对齐并夹在视口内 */
  function positionPanel() {
    const panel = $('#detailPanel');
    if (panel.hidden || state.detailId == null) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pw = panel.offsetWidth;
    const ph = panel.offsetHeight;
    const topbarH = $('.topbar').offsetHeight;
    // 卡片变高（如展开 ··· 菜单）时允许上移到顶栏上方，始终整体留在视口内
    const maxTop = Math.max(VIEW_PAD, vh - ph - VIEW_PAD);
    const minTop = Math.min(topbarH + VIEW_PAD, maxTop);
    const card = $('.game-card[data-id="' + state.detailId + '"]');

    let left, top, side;
    if (!card || vw <= 640) {
      // 窄屏或卡片不可见：水平居中，纵向居中
      left = Math.round((vw - pw) / 2);
      top = Math.round(Math.max(minTop, Math.min(maxTop, (vh - ph) / 2)));
      side = 'center';
    } else {
      const r = card.getBoundingClientRect();
      const rightPos = r.right + PANEL_GAP;
      const leftPos = r.left - pw - PANEL_GAP;
      if (rightPos + pw <= vw - VIEW_PAD) {
        left = rightPos;
        side = 'right';
      } else if (leftPos >= VIEW_PAD) {
        left = leftPos;
        side = 'left';
      } else {
        // 左右都不够：贴视口内并尽量靠卡片近的一侧
        left = Math.max(VIEW_PAD, Math.min(vw - pw - VIEW_PAD, rightPos + pw <= vw ? rightPos : leftPos));
        side = 'center';
      }
      top = Math.max(minTop, Math.min(maxTop, r.top));
    }
    panel.style.left = Math.round(left) + 'px';
    panel.style.top = Math.round(top) + 'px';
    panel.dataset.side = side;
  }

  function closePanelMenu() {
    const menu = $('#dpMenu');
    if (menu) menu.hidden = true;
    const btn = $('#dpMore');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    // 菜单收起后卡片高度回落，重新贴回卡片顶部
    if (menu) positionPanel();
  }

  function renderDetail(g, animate) {
    const panel = $('#detailPanel');
    panel.innerHTML = detailHTML(g);
    panel.setAttribute('aria-label', g.title + ' 详情');

    const doResetCover = () => {
      g.custom = null;
      delete state.customCovers[g.id];
      delete state.bgImages[g.id];
      persistCovers();
      saveBgImages();
      render();
      refreshDetail();
      applyBackground();
      showToast('已恢复《' + g.title + '》的默认封面');
    };
    const doRemove = () => {
      delete state.customCovers[g.id];
      persistCovers();
      removeGames([g.id]);
    };

    $('#dpClose').addEventListener('click', closeDetail);
    $('#dpPlay').addEventListener('click', () => {
      if (state.running.has(g.id)) stopGame(g.id);
      else startGame(g.id);
    });

    // ··· 更多菜单：更换封面 / 恢复默认封面 / 游戏路径 / 绑定助手 / 移出游戏库
    const moreBtn = $('#dpMore');
    const menu = $('#dpMenu');
    moreBtn.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      moreBtn.setAttribute('aria-expanded', String(willOpen));
      // 菜单展开/收起会改变卡片高度：重新计算位置，保持整张卡片在视口内
      positionPanel();
    });
    menu.addEventListener('click', e => {
      const item = e.target.closest('[data-dp-action]');
      if (!item) return;
      const action = item.dataset.dpAction;
      closePanelMenu();
      if (action === 'igdb') startIgdbFlow(g);
      else if (action === 'auto-cover') scanOneCover(g);
      else if (action === 'cover') $('#dpFile').click();
      else if (action === 'reset-cover') doResetCover();
      else if (action === 'path') openDlg('path', g);
      else if (action === 'assist') openDlg('assist', g);
      else if (action === 'notes') openDlg('notes', g);
      else if (action === 'remove') doRemove();
    });

    // 资料区里的「清除资料」按钮（不在 ··· 菜单内，需单独绑定）
    const metaClear = $('#dpMetaClear', panel);
    if (metaClear) metaClear.addEventListener('click', () => {
      delete state.meta[g.id];
      saveMeta();
      refreshDetail();
      showToast('已清除《' + g.title + '》的 IGDB 资料');
    });

    // 名字下方的助手图标：点击打开助手
    $$('.dp-assist', panel).forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      openAssistant(g, btn.dataset.assist);
    }));

    $('#dpFile').addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      importCover(file, (data, bgData) => {
        g.custom = data;
        state.customCovers[g.id] = data;
        const ok = persistCovers();
        if (bgData) {
          state.bgImages[g.id] = bgData;
          if (!state.dynamicBg) { state.dynamicBg = true; saveDynamicBg(); }
        } else {
          delete state.bgImages[g.id];
        }
        saveBgImages();
        render();
        refreshDetail();
        applyBackground();
        showToast(ok ? '已应用封面' + (bgData ? '与动态背景' : '') : '封面已更新，但浏览器存储空间不足，刷新后不会保留');
      });
    });

    // 游玩状态胶囊 + 星标收藏
    const statusRow = $('.dp-status-row', panel);
    if (statusRow) statusRow.addEventListener('click', e => {
      const chip = e.target.closest('[data-dp-status]');
      if (chip) {
        const st = chip.dataset.dpStatus;
        setGameStatus(g.id, state.status[g.id] === st ? '' : st);
        return;
      }
      if (e.target.closest('#dpFav')) toggleFav(g.id);
    });

    applyBackground();
    positionPanel();

    if (animate) {
      panel.classList.remove('swap');
      void panel.offsetWidth;
      panel.classList.add('swap');
      positionPanel();
    }
  }

  function refreshDetail() {
    if (state.detailId == null) return;
    const g = state.library.find(x => x.id === state.detailId);
    if (g && !$('#detailPanel').hidden) renderDetail(g, false);
  }

  function openDetail(id) {
    const g = state.library.find(x => x.id === id);
    if (!g) return;
    const panel = $('#detailPanel');
    const wasHidden = panel.hidden || !panel.classList.contains('show');
    setSettings(false);
    lastFocus = document.activeElement;
    state.detailId = id;
    clearTimeout(closeTimer);
    panel.hidden = false;
    renderDetail(g, !wasHidden);
    if (wasHidden) {
      void panel.offsetWidth;
      panel.classList.add('show');
    }
  }

  function closeDetail() {
    const panel = $('#detailPanel');
    if (panel.hidden) return;
    closePanelMenu();
    state.detailId = null;
    applyBackground();
    panel.classList.remove('show');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (state.detailId == null) {
        panel.hidden = true;
        panel.innerHTML = '';
      }
    }, 220);
    if (lastFocus && document.contains(lastFocus)) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    lastFocus = null;
  }

  /* ---------- IGDB 补全 ---------- */
  let igdbResults = [];

  function applyIgdbPick(item) {
    const g = dlgGame();
    if (!g || !item) return;
    const doApply = dataUrl => {
      state.meta[g.id] = {
        name: item.name, year: item.year, summary: item.summary,
        developer: item.developer, genres: item.genres, rating: item.rating, igdbId: item.id
      };
      saveMeta();
      if (dataUrl) {
        state.customCovers[g.id] = dataUrl;
        saveCovers();
      }
      closeDlg();
      render();
      refreshDetail();
      showToast('已补全《' + g.title + '》的资料' + (dataUrl ? '与封面' : '（无封面）'));
    };
    if (!item.coverUrl) { doApply(''); return; }
    showToast('正在下载封面…');
    window.cicle.igdbCover(item.coverUrl).then(res => {
      doApply(res && res.ok ? res.dataUrl : '');
    }).catch(() => doApply(''));
  }

  function renderIgdbResults() {
    const box = $('#igdbResults');
    const hint = $('#igdbHint');
    if (!box) return;
    if (!igdbResults.length) {
      box.innerHTML = '<p class="igdb-empty">没有找到匹配结果，试试英文名或更短的关键词。</p>';
      return;
    }
    box.innerHTML = igdbResults.map((r, i) =>
      '<button type="button" class="igdb-item" data-pick="' + i + '">' +
        '<span class="igdb-thumb">' + (r.coverUrl ? '<img src="' + esc(r.coverUrl) + '" alt="" loading="lazy">' : '') + '</span>' +
        '<span class="igdb-info"><span class="igdb-name">' + esc(r.name) + (r.year ? ' <em>' + r.year + '</em>' : '') + '</span>' +
        '<span class="igdb-sub">' + esc([r.developer, r.rating != null ? '评分 ' + r.rating : '', (r.genres || []).slice(0, 2).join(' / ')].filter(Boolean).join(' · ') || 'IGDB 条目') + '</span>' +
        (r.summary ? '<span class="igdb-desc">' + esc(r.summary.slice(0, 70)) + '…</span>' : '') + '</span>' +
      '</button>').join('');
    $$('.igdb-item', box).forEach(btn => btn.addEventListener('click', () => applyIgdbPick(igdbResults[Number(btn.dataset.pick)])));
    if (hint) hint.textContent = '共 ' + igdbResults.length + ' 条结果，点选一条即应用。';
  }

  function runIgdbSearch(query) {
    const hint = $('#igdbHint');
    const box = $('#igdbResults');
    if (hint) hint.textContent = '正在搜索 IGDB…';
    if (box) box.innerHTML = '';
    window.cicle.igdbSearch(query).then(res => {
      if (!res || !res.ok) {
        if (hint) hint.textContent = (res && res.error) || '搜索失败';
        return;
      }
      igdbResults = Array.isArray(res.results) ? res.results : [];
      renderIgdbResults();
    }).catch(e => { if (hint) hint.textContent = (e && e.message) || '搜索失败'; });
  }

  function startIgdbFlow(g) {
    if (!DESKTOP || !window.cicle.igdbStatus) return;
    window.cicle.igdbStatus().then(st => {
      if (!st || !st.configured) {
        openDlg('igdb', g);
        showToast('请先配置 IGDB 凭证');
        return;
      }
      // 令牌已缓存时明确提示无需代理，避免用户误以为每次都要挂梯子
      if (st.tokenReady) showToast('令牌已缓存，本次补全无需代理');
      igdbResults = [];
      openDlg('igdb-result', g);
      const input = $('#fIgdbQuery');
      if (input) { input.value = g.en && g.en !== 'CUSTOM GAME' ? g.en : g.title; input.focus(); }
      runIgdbSearch(input ? input.value : g.title);
    }).catch(() => openDlg('igdb', g));
  }

  /* ---------- 通用弹窗（添加游戏 / 路径设置 / 绑定助手 / IGDB） ---------- */
  let dlgType = null, dlgGameId = null, dlgPendingIcon = '', dlgPendingCover = '', dlgPendingBg = '', dlgTimer = 0, browseTargetId = '';
  const DLG_TITLE = { 'add-game': '添加游戏', path: '游戏路径设置', assist: '绑定游戏助手', igdb: 'IGDB 凭证设置', 'igdb-result': '从 IGDB 补全资料', notes: '备注', update: '检查更新', 'scan-games': '扫描文件夹入库', about: '关于 CiCle' };
  let updateInfo = null;
  let appVersion = '1.1.1';
  async function refreshAppVersion() {
    if (DESKTOP && window.cicle && window.cicle.getVersion) {
      try { const v = await window.cicle.getVersion(); if (v) appVersion = String(v); } catch (e) {}
    }
    const el = $('#spAboutVer');
    if (el) el.textContent = 'v' + appVersion + ' · 本地游戏库';
    return appVersion;
  }
  const scanState = { root: '', loading: false, result: null, showAll: false, query: '', selected: new Set(), existed: new Set() };

  /* 资源管理器选中的文件只回传文件名：保留已填写的目录，仅替换文件名 */
  function mergePickedPath(current, fileName) {
    const cur = String(current || '').trim();
    if (!cur) return fileName;
    if (/[\\/]$/.test(cur)) return cur + fileName;
    const sep = cur.indexOf('\\') !== -1 ? '\\' : '/';
    const parts = cur.split(/[\\/]/);
    const last = parts[parts.length - 1] || '';
    if (last && last.indexOf('.') === -1) return cur + sep + fileName;
    const cut = Math.max(cur.lastIndexOf('\\'), cur.lastIndexOf('/'));
    return cut >= 0 ? cur.slice(0, cut + 1) + fileName : fileName;
  }

  function dlgGame() { return state.library.find(x => x.id === dlgGameId) || null; }
  function nextGameId() {
    let m = 0;
    GAMES.forEach(g => { if (g.id > m) m = g.id; });
    state.removed.forEach(id => { if (id > m) m = id; });
    state.library.forEach(g => { if (g.id > m) m = g.id; });
    state.customGames.forEach(g => { if (g.id > m) m = g.id; });
    return m + 1;
  }

  function renderDlg() {
    const titleEl = $('#dlgTitle'), body = $('#dlgBody');
    const dlgBox = $('#dlgBox');
    if (dlgBox) {
      dlgBox.classList.toggle('dlg-notes', dlgType === 'notes');
      dlgBox.classList.toggle('scan-dlg', dlgType === 'scan-games');
    }
    browseTargetId = '';
    titleEl.textContent = DLG_TITLE[dlgType] || '';
    const g = dlgGame();
    if (dlgType === 'add-game') {
      body.innerHTML =
        '<form class="dlg-form" id="addGameForm" novalidate>' +
          '<label class="dlg-field"><span>游戏名称 <i>*</i></span><input id="fTitle" type="text" maxlength="30" placeholder="例如：我的新游戏" autocomplete="off"></label>' +
          '<label class="dlg-field"><span>英文名（可选）</span><input id="fEn" type="text" maxlength="40" placeholder="MY NEW GAME" autocomplete="off"></label>' +
          '<label class="dlg-field"><span>封面图片（可选）</span><input id="fCover" class="dlg-file" type="file" accept="image/*"></label>' +
          '<div class="dlg-field"><span>游戏路径（可选，可稍后设置）</span><div class="dlg-path-row"><input id="fPath" type="text" placeholder="例如 D:\\Games\\MyGame\\game.exe" autocomplete="off"><button type="button" class="dlg-browse" data-browse="fPath" title="通过资源管理器选择文件">浏览…</button></div></div>' +
          (DESKTOP ? '<label class="dlg-check"><input id="fAddAdmin" type="checkbox"' + (state.adminAll ? ' checked disabled' : '') + '> 以管理员身份运行此游戏（启动时弹 UAC 确认）' + (state.adminAll ? '<span class="dlg-check-note">已在设置中开启「全部以管理员运行」，所有游戏默认提权</span>' : '') + '</label>' : '') +
          '<p class="dlg-hint">添加后会出现在「全部」末尾，可在卡片详情里继续设置路径、绑定游戏助手。<button type="button" class="dlg-scan-link" data-scan-folders>或从文件夹扫描入库…</button></p>' +
          '<div class="dlg-foot"><button type="button" class="btn btn-ghost" data-dlg-cancel>取消</button><button type="submit" class="btn btn-primary">添加游戏</button></div>' +
        '</form>';
    } else if (dlgType === 'path') {
      if (!g) { closeDlg(); return; }
      body.innerHTML =
        '<form class="dlg-form" id="pathForm" novalidate>' +
          '<div class="dlg-sub">《' + esc(g.title) + '》</div>' +
          '<div class="dlg-field"><span>游戏路径</span><div class="dlg-path-row"><input id="fPath" type="text" value="' + esc(g.path || '') + '" placeholder="例如 D:\\Games\\MyGame\\game.exe" autocomplete="off"><button type="button" class="dlg-browse" data-browse="fPath" title="通过资源管理器选择文件">浏览…</button></div></div>' +
          '<p class="dlg-hint">' + (DESKTOP
            ? '点「浏览…」通过系统资源管理器选择文件，会填入完整路径；留空保存可清除路径。'
            : '点「浏览…」通过资源管理器选择文件；浏览器只回传文件名，已有目录会自动保留。留空保存可清除路径。') + '</p>' +
          (DESKTOP ? '<label class="dlg-check"><input id="fAdmin" type="checkbox"' + (state.adminAll || state.adminGames[g.id] === true ? ' checked' : '') + (state.adminAll ? ' disabled' : '') + '> 以管理员身份运行此游戏（启动时弹 UAC 确认）' + (state.adminAll ? '<span class="dlg-check-note">已在设置中开启「全部以管理员运行」</span>' : '') + '</label>' : '') +
          '<div class="dlg-foot">' +
            (DESKTOP ? '<button type="button" class="btn btn-ghost dlg-foot-left" data-dlg-reveal>打开所在位置</button>' : '') +
            '<button type="button" class="btn btn-ghost" data-dlg-cancel>取消</button>' +
            '<button type="submit" class="btn btn-primary">保存路径</button>' +
          '</div>' +
        '</form>';
    } else if (dlgType === 'assist') {
      if (!g) { closeDlg(); return; }
      const list = Array.isArray(g.assistants) ? g.assistants : [];
      const listHTML = list.length
        ? list.map(a =>
            '<div class="as-item">' +
              '<span class="dp-assist-ic">' + assistIconHTML(a) + '</span>' +
              '<span class="as-info"><span class="as-name">' + esc(a.name) + (a.admin ? ' <span class="as-admin">管理员</span>' : '') + (a.track ? ' <span class="as-track-badge">计时</span>' : '') + '</span>' + (a.target ? '<span class="as-target">' + esc(a.target) + '</span>' : '') + (a.track && a.gameProcess ? '<span class="as-target">结束判据：' + esc(a.gameProcess) + '</span>' : '') + '</span>' +
              (DESKTOP ? '<button type="button" class="as-track-btn' + (a.track ? ' is-on' : '') + '" data-as-track="' + esc(a.id) + '" title="切换打开此助手时是否开始计时">' + (a.track ? '计时开' : '计时关') + '</button>' : '') +
              '<button type="button" class="as-unbind" data-unbind="' + esc(a.id) + '">解绑</button>' +
            '</div>').join('')
        : '<p class="as-empty">还没有绑定助手，在下方添加一个吧。</p>';
      body.innerHTML =
        '<div class="dlg-sub">《' + esc(g.title) + '》</div>' +
        '<div class="dlg-sec-title">已绑定助手</div>' +
        '<div class="as-list">' + listHTML + '</div>' +
        '<form class="dlg-form" id="assistForm" novalidate>' +
          '<div class="dlg-sec-title">添加并绑定助手</div>' +
          '<div class="dlg-row">' +
            '<label class="dlg-field"><span>助手名称 <i>*</i></span><input id="fAsName" type="text" maxlength="20" placeholder="例如：速通助手" autocomplete="off"></label>' +
            '<label class="dlg-field"><span>助手图标（可选）</span><input id="fAsIcon" class="dlg-file" type="file" accept="image/*"></label>' +
          '</div>' +
          '<div class="dlg-field"><span>打开地址或路径（可选）</span><div class="dlg-path-row"><input id="fAsTarget" type="text" placeholder="https://... 或 D:\\Tools\\assistant.exe" autocomplete="off"><button type="button" class="dlg-browse" data-browse="fAsTarget" title="通过资源管理器选择程序或文件夹">浏览…</button></div></div>' +
          (DESKTOP ? '<label class="dlg-check"><input id="fAsAdmin" type="checkbox"> 以管理员身份运行此助手（启动时弹 UAC 确认）</label>' : '') +
          (DESKTOP ? '<label class="dlg-check"><input id="fAsTrack" type="checkbox"> 打开此助手时开始计时（助手用于启动本游戏）</label>' : '') +
          (DESKTOP ? '<div class="dlg-field" id="fAsProcWrap" hidden><span>游戏进程名（可选，常驻助手填写，如 YuanShen.exe）</span><input id="fAsProc" type="text" maxlength="80" placeholder="例如 YuanShen.exe" autocomplete="off"></div>' : '') +
          '<p class="dlg-hint">绑定后助手图标会显示在详情页游戏名下方，点击即可打开助手；开启「计时」后助手启动会联动游戏运行状态与计时。</p>' +
          '<div class="dlg-foot"><button type="button" class="btn btn-ghost" data-dlg-cancel>关闭</button><button type="submit" class="btn btn-primary">绑定助手</button></div>' +
        '</form>';
    } else if (dlgType === 'igdb') {
      body.innerHTML =
        '<form class="dlg-form" id="igdbForm" novalidate>' +
          '<p class="dlg-hint">IGDB 由 Twitch 提供，需在 <b>dev.twitch.tv/console</b> 注册应用（Client Type 选 Confidential），拿到 Client ID 与 Client Secret 后填入。凭证只保存在本机 %APPDATA%/Cicle，不上传。</p>' +
          '<label class="dlg-field"><span>Client ID <i>*</i></span><input id="fIgdbId" type="text" placeholder="Twitch 应用的 Client ID" autocomplete="off"></label>' +
          '<label class="dlg-field"><span>Client Secret <i>*</i></span><input id="fIgdbSecret" type="password" placeholder="Twitch 应用的 Client Secret" autocomplete="new-password"></label>' +
          '<p class="dlg-hint">保存时会联网验证凭证；国内网络若无法访问 Twitch，请先配置系统代理。</p>' +
          '<div class="dlg-foot"><button type="button" class="btn btn-ghost" data-dlg-cancel>取消</button><button type="submit" class="btn btn-primary">保存并验证</button></div>' +
        '</form>';
    } else if (dlgType === 'igdb-result') {
      body.innerHTML =
        '<form class="dlg-form" id="igdbResultForm" novalidate>' +
          '<div class="dlg-sub">《' + esc(g ? g.title : '') + '》</div>' +
          '<div class="dlg-row"><input id="fIgdbQuery" type="text" class="igdb-query" placeholder="搜索关键词，默认用游戏名" autocomplete="off"><button type="button" class="btn btn-primary igdb-search-btn" id="igdbSearchBtn">搜索</button></div>' +
          '<p class="dlg-hint" id="igdbHint">选择一条结果，封面与资料会写入游戏库。</p>' +
          '<div class="igdb-results" id="igdbResults"></div>' +
          '<div class="dlg-foot"><button type="button" class="btn btn-ghost" data-dlg-cancel>取消</button><button type="button" class="btn btn-ghost" id="igdbConfigBtn">凭证设置</button></div>' +
        '</form>';
    } else if (dlgType === 'notes') {
      if (!g) { closeDlg(); return; }
      body.innerHTML =
        '<div class="dlg-sub">《' + esc(g.title) + '》· 逐条记录，保密条目加密保存</div>' +
        '<div class="nt-vault" id="ntVault">' +
          '<span class="nt-vault-state" id="ntVaultState"></span>' +
          '<button type="button" class="sp-mini" id="ntVaultBtn" data-nt="goto-vault">前往全局设置</button>' +
        '</div>' +
        '<div class="dlg-sec-title">已保存的备注 <span class="nt-count" id="ntCount"></span></div>' +
        '<div class="nt-list" id="ntList"></div>' +
        '<form class="dlg-form" id="notesForm" novalidate>' +
          '<div class="dlg-sec-title">新增一条备注</div>' +
          '<label class="dlg-field"><span>内容</span><textarea id="fNoteText" class="nt-input" rows="2" maxlength="500" placeholder="通关进度、CDKEY、攻略链接…"></textarea></label>' +
          '<label class="nt-secret"><input id="fNoteSecret" type="checkbox"><span>保密保存（加密后存储，查看需输入密码）</span></label>' +
          '<p class="dlg-hint">保密密码在右上角「设置 → 保密密码」统一设置与解锁，密钥绑定当前 Windows 账户；密码不落盘，忘记密码无法恢复保密内容。</p>' +
          '<div class="dlg-foot"><button type="button" class="btn btn-ghost" data-dlg-cancel>关闭</button><button type="submit" class="btn btn-primary">添加备注</button></div>' +
        '</form>';
      renderVaultUI();
      renderNotesList();
    } else if (dlgType === 'update') {
      const u = updateInfo || {};
      const has = !!(u.ok && u.hasUpdate);
      titleEl.textContent = has ? '发现新版本' : '检查更新';
      const msg = has
        ? '不会自动下载或安装；点「前往下载」打开 GitHub 发布页，下载新版便携包覆盖原文件夹即可，游戏库与设置会自动保留。'
        : (u.ok
            ? '当前已是最新版本，无需更新。'
            : (u.configured === false
                ? '尚未配置更新仓库，可在 GitHub 发布页手动查看新版本。'
                : '暂时无法连接更新服务器（' + esc(u.reason || '网络不可用') + '），可稍后重试或在 GitHub 发布页查看。'));
      body.innerHTML =
        '<div class="upd-card">' +
          '<div class="upd-ver"><span>当前版本</span><b>v' + esc(u.current || '1.0.0') + '</b></div>' +
          (has ? '<div class="upd-ver is-new"><span>最新版本</span><b>v' + esc(u.latest) + '</b></div>' : '') +
          (has && u.notes ? '<div class="upd-notes"><div class="dlg-sec-title">更新说明</div><div class="upd-notes-body">' + esc(u.notes) + '</div></div>' : '') +
          '<p class="dlg-hint">' + msg + '</p>' +
          '<div class="dlg-foot"><button type="button" class="btn btn-ghost" data-dlg-cancel>关闭</button>' +
            (has ? '<button type="button" class="btn btn-primary" data-update="open">前往下载</button>' : '') +
          '</div>' +
        '</div>';
    } else if (dlgType === 'about') {
      const ver = esc(appVersion || '1.1.1');
      body.innerHTML =
        '<div class="about-card">' +
          '<div class="about-hero">' +
            '<div><div class="about-logo">CiCle</div><div class="about-tagline">本地游戏库 · 把已安装的游戏整理成一面封面墙</div></div>' +
            '<span class="about-badge">v' + ver + '</span>' +
          '</div>' +
          '<div class="about-grid">' +
            '<div class="about-kv"><span>当前版本</span><b>v' + ver + '</b></div>' +
            '<div class="about-kv"><span>更新来源</span><b>Nobuna/Cicle · GitHub Releases</b></div>' +
            '<div class="about-kv"><span>数据存储</span><b>本机 %APPDATA%\\Cicle</b></div>' +
            '<div class="about-kv"><span>开源许可</span><b>MIT License</b></div>' +
          '</div>' +
          '<p class="about-desc">纯本地运行，无账号、无云端同步、不上传任何数据。只统计由 CiCle 启动（或开启助手启动器模式）的游戏时长；保密备注使用用户密码 + Windows DPAPI 双层加密，密钥不落盘。</p>' +
          '<div class="about-links">' +
            '<button type="button" class="about-link" data-about-url="https://github.com/Nobuna/Cicle">GitHub 仓库</button>' +
            '<button type="button" class="about-link" data-about-url="https://github.com/Nobuna/Cicle/releases/latest">下载最新版</button>' +
            '<button type="button" class="about-link" data-about-url="https://github.com/Nobuna/Cicle/blob/main/docs/index.html">功能图文说明</button>' +
          '</div>' +
          '<div class="about-foot"><span class="about-foot-copy">© 2026 KEVIN · Windows x64</span>' +
            '<div style="display:flex;gap:8px">' +
              '<button type="button" class="btn btn-ghost" data-dlg-cancel>关闭</button>' +
              '<button type="button" class="btn btn-primary" data-about="update">检查更新</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    } else if (dlgType === 'scan-games') {
      renderScanDlg();
    }
  }

  /* ---------- 扫描文件夹入库：分层识别 + 用户勾选确认 ---------- */
  const normScanPath = p => String(p || '').replace(/\//g, '\\').toLowerCase().replace(/\\+$/, '');
  const TIER_META = {
    A: { label: '确定', cls: 'is-a' },
    B: { label: '高', cls: 'is-b' },
    C: { label: '待确认', cls: 'is-c' },
    D: { label: '其他程序', cls: 'is-d' }
  };
  function scanCandidates() {
    const res = scanState.result;
    if (!res || !Array.isArray(res.items)) return [];
    const q = (scanState.query || '').trim().toLowerCase();
    return res.items.filter(it => {
      if (scanState.existed.has(normScanPath(it.path))) return false;
      if (!scanState.showAll && it.tier === 'D') return false;
      if (q && !(it.name + ' ' + it.path + ' ' + (it.reasons || []).join(' ')).toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function scanRowsHTML() {
    const list = scanCandidates();
    if (!list.length) return '<p class="scan-empty">没有符合条件的候选程序，可尝试换一个文件夹或开启「显示全部程序」。</p>';
    return list.map(it => {
      const meta = TIER_META[it.tier] || TIER_META.D;
      const on = scanState.selected.has(normScanPath(it.path));
      return '<label class="scan-item' + (on ? ' is-checked' : '') + '">' +
        '<input type="checkbox" class="scan-cb" data-scan-path="' + esc(normScanPath(it.path)) + '"' + (on ? ' checked' : '') + '>' +
        '<span class="scan-info"><span class="scan-name">' + esc(it.name) + '</span>' +
        '<span class="scan-path" title="' + esc(it.path) + '">' + esc(it.path) + '</span>' +
        (it.reasons && it.reasons.length ? '<span class="scan-reason">' + esc(it.reasons.join(' · ')) + '</span>' : '') +
        '</span>' +
        '<span class="scan-tier ' + meta.cls + '">' + meta.label + '</span>' +
      '</label>';
    }).join('');
  }
  function renderScanDlg() {
    if (dlgType !== 'scan-games') return;
    const body = $('#dlgBody');
    if (!body) return;
    const res = scanState.result;
    const counts = res ? { ...(res.tiers || { A: 0, B: 0, C: 0, D: 0 }) } : null;
    const skip = res ? res.items.filter(it => scanState.existed.has(normScanPath(it.path))).length : 0;
    body.innerHTML =
      '<div class="scan-bar">' +
        '<span class="scan-root" title="' + esc(scanState.root) + '">' + (scanState.root ? esc(scanState.root) : '尚未选择目标文件夹') + '</span>' +
        '<button type="button" class="sp-mini" data-scan-pick>' + (scanState.root ? '换文件夹' : '选择文件夹') + '</button>' +
      '</div>' +
      (scanState.loading
        ? '<p class="scan-empty">正在扫描游戏目录…</p>'
        : !res
          ? '<p class="scan-empty">点击「选择文件夹」开始扫描，例如 Steam 库目录、Epic 游戏目录或绿色版游戏所在文件夹。</p>'
          : '<div class="scan-summary">默认不勾选，请手动确认：识别为游戏 <b>' + ((counts.A || 0) + (counts.B || 0)) + '</b> 个 · 待确认 <b>' + (counts.C || 0) + '</b> 个' +
              (skip ? ' · 已在库中 ' + skip + ' 个已跳过' : '') +
              (res.scannedDirs != null ? '<span class="scan-stat">（扫描 ' + res.scannedDirs + ' 个目录 / ' + res.scannedExe + ' 个程序）</span>' : '') + '</div>' +
            '<div class="scan-tools">' +
              '<input id="scanQuery" type="text" placeholder="筛选名称或路径" value="' + esc(scanState.query) + '" autocomplete="off">' +
              '<label class="scan-all-toggle"><input type="checkbox" id="scanShowAll"' + (scanState.showAll ? ' checked' : '') + '> 显示全部程序</label>' +
            '</div>' +
            '<div class="scan-quick"><button type="button" class="sp-mini" data-scan-select="ab">全选已识别</button><button type="button" class="sp-mini" data-scan-select="none">清空选择</button></div>' +
            '<div class="scan-list" id="scanList">' + scanRowsHTML() + '</div>') +
      '<div class="dlg-foot"><button type="button" class="btn btn-ghost" data-dlg-cancel>取消</button>' +
        '<button type="button" class="btn btn-primary" id="scanConfirmBtn" data-scan-confirm' + (!scanState.selected.size ? ' disabled' : '') + '>确认入库 ' + scanState.selected.size + ' 个</button>' +
      '</div>';
  }
  function refreshScanSelection() {
    $$('.scan-item').forEach(el => {
      const cb = $('.scan-cb', el);
      if (cb) el.classList.toggle('is-checked', !!cb.checked);
    });
    const btn = $('#scanConfirmBtn');
    if (btn) {
      btn.disabled = !scanState.selected.size;
      btn.textContent = '确认入库 ' + scanState.selected.size + ' 个';
    }
  }
  async function doScanGames(dir) {
    if (!DESKTOP || !window.cicle || !window.cicle.scanGames) { showToast('仅桌面版支持扫描文件夹入库'); return; }
    scanState.root = dir;
    state.scanDir = dir;
    try { localStorage.setItem(SCAN_DIR_KEY, dir); } catch (e) {}
    scanState.loading = true;
    scanState.result = null;
    scanState.query = '';
    scanState.showAll = false;
    scanState.selected.clear();
    scanState.existed = new Set(state.library.map(g => normScanPath(g.path)).filter(Boolean));
    renderScanDlg();
    try {
      const res = await window.cicle.scanGames(dir);
      scanState.loading = false;
      if (!res || !res.ok) { scanState.result = null; renderScanDlg(); showToast((res && res.error) || '扫描失败'); return; }
      scanState.result = res;
      scanState.existed = new Set(state.library.map(g => normScanPath(g.path)).filter(Boolean));
      // 默认一律不勾选：分级只是参考，入库必须逐项由用户确认
      scanState.selected.clear();
      renderScanDlg();
      if (!res.items || !res.items.length) showToast('这个文件夹里没找到候选程序');
    } catch (e) {
      scanState.loading = false;
      scanState.result = null;
      renderScanDlg();
      showToast('扫描失败：' + (e.message || '未知错误'));
    }
  }
  function pickScanFolder() {
    if (!DESKTOP || !window.cicle || !window.cicle.pickPath) { showToast('无法打开文件夹选择器'); return; }
    window.cicle.pickPath({ mode: 'folder', title: '选择要扫描的游戏文件夹', buttonLabel: '扫描此文件夹' }).then(res => {
      if (!res || res.canceled || !res.path) return;
      if (dlgType !== 'scan-games') openDlg('scan-games');
      doScanGames(res.path);
    }).catch(() => {});
  }
  function openScanDialog() {
    if (!DESKTOP || !window.cicle || !window.cicle.scanGames) { showToast('仅桌面版支持扫描文件夹入库'); return; }
    if (state.scanDir) {
      openDlg('scan-games');
      doScanGames(state.scanDir);
    } else {
      pickScanFolder();
    }
  }
  function confirmScanGames() {
    const res = scanState.result;
    if (!res || !scanState.selected.size) return;
    const picked = (res.items || []).filter(it => scanState.selected.has(normScanPath(it.path)) && !scanState.existed.has(normScanPath(it.path)));
    if (!picked.length) { showToast('没有可入库的游戏'); return; }
    const existingTitles = new Set(state.library.map(g => g.title));
    const created = [];
    for (const it of picked) {
      let title = String(it.name || pathBase(it.path)).replace(/\s+/g, ' ').trim().slice(0, 30) || pathBase(it.path);
      let n = 2;
      while (existingTitles.has(title)) { title = (String(it.name || pathBase(it.path)).slice(0, 27) + ' ' + n).slice(0, 30); n++; }
      existingTitles.add(title);
      const id = nextGameId();
      const preset = ART_PRESETS[Math.abs(id) % ART_PRESETS.length];
      const base = { id, title, en: title.toUpperCase().slice(0, 40), platform: 'pc', minutes: 0, daysAgo: 9999, installed: true, art: preset.art, pal: preset.pal.slice() };
      state.customGames.push(base);
      state.paths[id] = it.path;
      state.library.push(Object.assign({}, base, { custom: null, path: it.path, assistants: [] }));
      if (state.order.indexOf(id) === -1) state.order.push(id);
      created.push({ id, g: state.library[state.library.length - 1] });
    }
    saveCustomGames(); savePaths(); saveOrder();
    scanState.selected.clear();
    closeDlg();
    state.tab = 'all'; state.query = ''; state.onlyRecent = false; state.selecting = false; state.selected.clear();
    const si = $('#searchInput'); if (si) si.value = '';
    render();
    showToast('已入库 ' + created.length + ' 个游戏，正在自动补齐封面…');
    // 复用现有自动补封面流程：优先目录封面图，exe 图标兜底，不弹裁剪框
    (async () => {
      let done = 0;
      for (const c of created) {
        try {
          const r = await autoCoverSource(c.g);
          if (r && r.ok) { c.g.custom = r.data; state.customCovers[c.id] = r.data; done++; }
        } catch (e) {}
      }
      if (done) { saveCovers(); render(); refreshDetail(); }
    })();
  }
  function pathBase(p) {
    const s = String(p || '');
    const cut = Math.max(s.lastIndexOf('\\'), s.lastIndexOf('/'));
    const name = cut >= 0 ? s.slice(cut + 1) : s;
    return name.replace(/\.[^.]+$/, '');
  }

  /* 轻量检查更新：启动时静默检查（仅有新版本才提示），设置里手动检查总是显示结果 */
  let updateChecking = false;
  async function checkUpdate(manual) {
    if (!DESKTOP || !window.cicle || !window.cicle.checkUpdate) {
      if (manual) showToast('仅桌面版支持检查更新');
      return;
    }
    if (updateChecking) return;
    updateChecking = true;
    const btn = $('#spUpdateBtn');
    if (btn) { btn.disabled = true; btn.textContent = '检查中…'; }
    try {
      const r = await window.cicle.checkUpdate(!!manual);
      updateInfo = r || { ok: false, current: appVersion };
      if (manual || (updateInfo.ok && updateInfo.hasUpdate)) openDlg('update');
    } catch (e) {
      updateInfo = { ok: false, current: appVersion, reason: '检查失败' };
      if (manual) openDlg('update');
    } finally {
      updateChecking = false;
      if (btn) { btn.disabled = false; btn.textContent = '检查更新'; }
    }
  }

  /* ---------- 保密密码：右上角全局设置统一入口 ---------- */
  let vaultPwdMode = '';   // '' | 'setup' | 'unlock'

  function renderVaultUI() {
    const cfg = vaultCfg();
    const spState = $('#spVaultState'), spBtn = $('#spVaultBtn');
    if (spState && spBtn) {
      if (!cfg) { spState.textContent = '未设置 · 密码 + Windows 账户加密'; spBtn.textContent = '设置密码'; }
      else if (vaultKey) { spState.textContent = '已解锁 · 10 分钟无操作自动锁定'; spBtn.textContent = '立即锁定'; }
      else { spState.textContent = '已锁定 · 保密内容不可见'; spBtn.textContent = '输入密码解锁'; }
    }
    const stateEl = $('#ntVaultState'), box = $('#ntVault');
    if (stateEl && box) {
      box.classList.toggle('is-unlocked', !!vaultKey);
      if (!cfg) stateEl.textContent = '保密密码未设置 · 请到右上角「设置 → 保密密码」设置';
      else if (vaultKey) stateEl.textContent = '保密密码已解锁 · 10 分钟无操作自动锁定';
      else stateEl.textContent = '保密密码已锁定 · 请到右上角「设置 → 保密密码」解锁';
    }
  }
  function showVaultPwd(mode) {
    vaultPwdMode = mode;
    const box = $('#spVaultPwd');
    if (!box) return;
    // 与主题色色卡互斥展开，避免设置菜单过长
    const pal = $('#spAccentPalette');
    if (pal) pal.hidden = true;
    const ab = $('#spAccentBtn');
    if (ab) ab.setAttribute('aria-expanded', 'false');
    box.hidden = false;
    box.innerHTML =
      '<div class="nt-pwd-title">' + (mode === 'setup' ? '设置保密密码' : '输入密码解锁') + '</div>' +
      (mode === 'setup' ? '<p class="nt-pwd-hint">密码不会保存到磁盘，也无法找回；密钥经 Windows 加密绑定当前账户，换电脑或换 Windows 账户无法解密。所有游戏共用这一个密码。</p>' : '') +
      '<input id="spVaultPwd1" type="password" class="nt-pwd-input" placeholder="' + (mode === 'setup' ? '至少 4 位密码' : '保密密码') + '" autocomplete="new-password">' +
      (mode === 'setup' ? '<input id="spVaultPwd2" type="password" class="nt-pwd-input" placeholder="再输入一次" autocomplete="new-password">' : '') +
      '<p class="nt-pwd-err" id="spVaultPwdErr" hidden></p>' +
      '<div class="nt-pwd-foot">' +
        (mode === 'unlock' ? '<button type="button" class="nt-pwd-reset" data-nt="pwd-reset">忘记密码：重置并清空保密备注</button>' : '') +
        '<button type="button" class="sp-mini" data-nt="pwd-cancel">取消</button><button type="button" class="sp-mini sp-mini-primary" data-nt="pwd-ok">' + (mode === 'setup' ? '设置密码' : '解锁') + '</button>' +
      '</div>';
    setTimeout(() => { const i = $('#spVaultPwd1'); if (i) i.focus(); }, 40);
  }
  function hideVaultPwd() {
    vaultPwdMode = '';
    const box = $('#spVaultPwd');
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }
  function vaultPwdError(msg) {
    const el = $('#spVaultPwdErr');
    if (el) { el.textContent = msg; el.hidden = false; }
  }
  async function applyVaultPwd() {
    const pwd = String(($('#spVaultPwd1') || {}).value || '');
    if (vaultPwdMode === 'setup') {
      if (pwd.length < 4) { vaultPwdError('密码至少 4 位'); return; }
      if (pwd !== String(($('#spVaultPwd2') || {}).value || '')) { vaultPwdError('两次输入不一致'); return; }
      try { await setupVault(pwd); } catch (e) { vaultPwdError('设置失败：' + e.message); return; }
      showToast('保密密码已设置，本次会话已解锁');
    } else {
      try { await unlockVault(pwd); } catch (e) { vaultPwdError(e.message || '密码不正确'); return; }
      showToast('已解锁保密备注');
    }
    hideVaultPwd();
    refreshNotesDlg();
  }
  async function handleVaultAction(nt) {
    const a = nt.dataset.nt;
    if (a === 'vault') {
      if (vaultKey) { lockVault(); hideVaultPwd(); refreshNotesDlg(); showToast('保密备注已锁定'); }
      else showVaultPwd(vaultCfg() ? 'unlock' : 'setup');
    } else if (a === 'lock') {
      lockVault(); hideVaultPwd(); refreshNotesDlg(); showToast('保密备注已锁定');
    } else if (a === 'pwd-cancel') { hideVaultPwd(); }
    else if (a === 'pwd-ok') { await applyVaultPwd(); }
    else if (a === 'pwd-reset') {
      const count = Object.keys(state.notes).reduce((n, k) => n + notesOf(Number(k)).filter(x => x.secret).length, 0);
      openConfirm({
        title: '重置保密密码？',
        detail: '将永久删除全部 ' + count + ' 条保密备注（无法解密），然后可以重新设置密码。普通备注不受影响。',
        icon: 'danger',
        buttons: [{ label: '取消', value: 0 }, { label: '重置并清空', value: 1, danger: true }]
      }).then(r => {
        if (r.value !== 1) return;
        Object.keys(state.notes).forEach(k => {
          const arr = notesOf(Number(k)).filter(x => !x.secret);
          if (arr.length) state.notes[Number(k)] = arr;
          else delete state.notes[Number(k)];
        });
        saveNotes();
        lockVault();
        vaultPlain.clear();
        try { localStorage.removeItem(VAULT_KEY); } catch (e) {}
        hideVaultPwd();
        refreshNotesDlg();
        refreshDetail();
        showToast('已重置保密密码，保密备注已清空');
      });
    }
  }
  async function addNote(text, secret) {
    const gid = dlgGameId;
    if (gid == null) return;
    const body = String(text || '').trim().slice(0, 500);
    if (!body) { showToast('请先输入备注内容'); return; }
    if (secret && (!vaultCfg() || !vaultKey)) {
      showToast('请先到右上角「设置 → 保密密码」' + (vaultCfg() ? '解锁' : '设置密码'));
      return;
    }
    const n = { id: 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8), text: '', enc: null, secret: !!secret, at: Date.now() };
    if (secret) {
      try { n.enc = await encryptNote(body); } catch (e) { showToast('加密失败，请重试'); return; }
      vaultPlain.set(n.id, body);
      touchVault();
    } else n.text = body;
    if (!state.notes[gid]) state.notes[gid] = [];
    state.notes[gid].push(n);
    if (!saveNotes()) { state.notes[gid].pop(); showToast('存储空间不足，备注未保存'); return; }
    const inp = $('#fNoteText');
    if (inp) inp.value = '';
    const chk = $('#fNoteSecret');
    if (chk) chk.checked = false;
    renderNotesList();
    refreshDetail();
    showToast(secret ? '已添加保密备注' : '已添加备注');
  }
  async function renderNotesList() {
    const list = $('#ntList'), cnt = $('#ntCount');
    if (!list) return;
    const gid = dlgGameId;
    const notes = notesOf(gid);
    if (cnt) cnt.textContent = notes.length ? '(' + notes.length + ')' : '';
    // 已解锁时先把保密条目解密到内存，再统一渲染
    if (vaultKey) {
      for (const n of notes) if (n.secret && n.enc) await decryptNote(n);
      touchVault();
    }
    if (!notes.length) { list.innerHTML = '<p class="nt-empty">还没有备注，在下方添加一条吧。</p>'; return; }
    list.innerHTML = notes.map((n, i) => {
      const hidden = n.secret && !vaultKey;
      let body;
      if (hidden) body = '<span class="nt-masked">••••••••••••</span>';
      else body = '<span class="nt-text">' + esc(n.secret ? (vaultPlain.get(n.id) || '') : n.text) + '</span>';
      return '<div class="nt-item' + (n.secret ? ' is-secret' : '') + '">' +
        '<span class="nt-idx">' + (i + 1) + '</span>' +
        '<span class="nt-body">' + body + (n.secret ? '<span class="nt-badge">' + ICON.lock + '保密</span>' : '') + '</span>' +
        '<button type="button" class="nt-del" data-nt="del" data-id="' + esc(n.id) + '" title="删除这条备注" aria-label="删除这条备注">' + ICON.del + '</button>' +
      '</div>';
    }).join('');
  }
  function refreshNotesDlg() {
    renderVaultUI();
    if (dlgType === 'notes' && !$('#dlg').hidden) renderNotesList();
  }

  function openDlg(type, g) {
    dlgType = type;
    dlgGameId = g ? g.id : null;
    dlgPendingIcon = '';
    dlgPendingCover = '';
    dlgPendingBg = '';
    closePanelMenu();
    closeMenus();
    closeGroupPops();
    renderDlg();
    const dlg = $('#dlg');
    clearTimeout(dlgTimer);
    dlg.hidden = false;
    void dlg.offsetWidth;
    requestAnimationFrame(() => dlg.classList.add('show'));
    setTimeout(() => {
      const first = dlg.querySelector('input[type="text"], textarea, select');
      if (first) { first.focus(); if (first.select) first.select(); }
    }, 70);
  }

  function closeDlg() {
    const dlg = $('#dlg');
    if (dlg.hidden) return;
    dlg.classList.remove('show');
    clearTimeout(dlgTimer);
    dlgTimer = setTimeout(() => {
      if (!$('#dlg').classList.contains('show')) {
        dlg.hidden = true;
        $('#dlgBody').innerHTML = '';
        dlgType = null;
        dlgGameId = null;
      }
    }, 180);
  }

  function submitAddGame() {
    const titleInput = $('#fTitle');
    const title = (titleInput.value || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!title) { showToast('请输入游戏名称'); titleInput.focus(); return; }
    if (state.library.some(g => g.title === title)) { showToast('已有同名游戏「' + title + '」'); titleInput.focus(); return; }
    const en = ($('#fEn').value || '').replace(/\s+/g, ' ').trim().slice(0, 40).toUpperCase() || 'CUSTOM GAME';
    // 不关联平台：新游戏统一记为 pc，且一律视为已安装
    const platform = 'pc';
    const path = ($('#fPath').value || '').trim().slice(0, 300);
    const id = nextGameId();
    const preset = ART_PRESETS[Math.abs(id) % ART_PRESETS.length];
    const base = { id, title, en, platform, minutes: 0, daysAgo: 9999, installed: true, art: preset.art, pal: preset.pal.slice() };
    state.customGames.push(base);
    const saved = saveCustomGames();
    if (state.order.indexOf(id) === -1) { state.order.push(id); saveOrder(); }
    if (dlgPendingCover) { state.customCovers[id] = dlgPendingCover; saveCovers(); }
    if (dlgPendingBg) {
      state.bgImages[id] = dlgPendingBg;
      saveBgImages();
      if (!state.dynamicBg) { state.dynamicBg = true; saveDynamicBg(); }
    }
    if (path) { state.paths[id] = path; savePaths(); }
    // 添加界面上的「以管理员身份运行」：写进单游戏管理员表，shouldRunAdmin() 会读到
    const adminBox = $('#fAddAdmin');
    const addAdmin = !!(adminBox && !adminBox.disabled && adminBox.checked);
    if (addAdmin) { state.adminGames[id] = true; writeJSON(ADMIN_GAMES_KEY, state.adminGames); }
    const ng = Object.assign({}, base, { custom: dlgPendingCover || null, path, assistants: [] });
    state.library.push(ng);
    closeDlg();
    state.tab = 'all';
    state.query = '';
    state.onlyRecent = false;
    state.selecting = false;
    state.selected.clear();
    const si = $('#searchInput');
    if (si) si.value = '';
    render();
    const card = $('.game-card[data-id="' + id + '"]');
    if (card) { try { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { card.scrollIntoView(); } }
    openDetail(id);
    if (path) runPathCheck([id]);
    showToast('已添加《' + title + '》' + (addAdmin ? '（管理员运行）' : '') + (saved ? '' : '，但浏览器存储空间不足，刷新后不会保留'));
  }

  function submitPath() {
    const g = dlgGame();
    if (!g) return;
    const path = ($('#fPath').value || '').trim().slice(0, 300);
    if (path) state.paths[g.id] = path; else delete state.paths[g.id];
    g.path = path;
    savePaths();
    const adminBox = $('#fAdmin');
    // 全局已开启管理员时勾选框被锁定，不改动单游戏表
    if (adminBox && !adminBox.disabled) {
      if (adminBox.checked) state.adminGames[g.id] = true;
      else delete state.adminGames[g.id];
      writeJSON(ADMIN_GAMES_KEY, state.adminGames);
    }
    closeDlg();
    runPathCheck([g.id]);
    refreshDetail();
    showToast(path ? '已保存《' + g.title + '》的游戏路径' : '已清除《' + g.title + '》的游戏路径');
  }

  function submitAssist() {
    const g = dlgGame();
    if (!g) return;
    const nameInput = $('#fAsName');
    const name = (nameInput.value || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!name) { showToast('请输入助手名称'); nameInput.focus(); return; }
    const target = ($('#fAsTarget').value || '').trim().slice(0, 300);
    const adminBox = $('#fAsAdmin');
    const admin = !!(adminBox && adminBox.checked);
    const trackBox = $('#fAsTrack');
    const track = !!(trackBox && trackBox.checked);
    const procWrap = $('#fAsProcWrap');
    if (procWrap) procWrap.hidden = !track;
    const gameProcess = track ? String(($('#fAsProc') || {}).value || '').trim().replace(/.*[\\/]/, '') : '';
    const list = Array.isArray(g.assistants) ? g.assistants : [];
    list.push({ id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, icon: dlgPendingIcon || '', target, admin, track, gameProcess });
    g.assistants = list;
    state.assistants[g.id] = list.map(a => Object.assign({}, a));
    saveAssistants();
    refreshDetail();
    dlgPendingIcon = '';
    renderDlg();
    setTimeout(() => { const i = $('#fAsName'); if (i) i.focus(); }, 50);
    showToast('已绑定助手「' + name + '」');
  }

  function unbindAssistant(id) {
    const g = dlgGame();
    if (!g) return;
    const list = Array.isArray(g.assistants) ? g.assistants : [];
    const i = list.findIndex(a => a.id === id);
    if (i < 0) return;
    const removed = list.splice(i, 1)[0];
    g.assistants = list;
    if (list.length) state.assistants[g.id] = list.map(a => Object.assign({}, a));
    else delete state.assistants[g.id];
    saveAssistants();
    refreshDetail();
    dlgPendingIcon = '';
    renderDlg();
    showToast('已解绑助手「' + removed.name + '」');
  }

  function toggleAssistantTrack(aid) {
    const g = dlgGame();
    if (!g) return;
    const list = Array.isArray(g.assistants) ? g.assistants : [];
    const a = list.find(x => x.id === aid);
    if (!a) return;
    a.track = a.track !== true;
    if (!a.track) a.gameProcess = '';
    state.assistants[g.id] = list.map(x => Object.assign({}, x));
    saveAssistants();
    renderDlg();
    showToast(a.track ? '已开启「' + a.name + '」启动计时（可在绑定时填游戏进程名做常驻助手结束判据）' : '已关闭「' + a.name + '」启动计时');
  }

  /* ---------- 游玩计时 ----------
   * 一次游戏的时长 = 会话开始前的累计秒数 base + (当前时间 - startedAt)。
   * 每秒刷新界面（轻量 DOM 更新，不重绘网格），每 10 秒 + 退出/停止时落盘，
   * 关闭软件或刷新页面由 sessions 记录续算，保证时长不丢、不重复累计。
   */
  let timingTimer = 0;
  let lastFlush = 0;

  function syncCustomMinutes(id, seconds) {
    const cg = state.customGames.find(x => x.id === id);
    if (cg) cg.minutes = seconds / 60;
  }
  function flushPlaytime() {
    savePlaytime();
    saveDaily();
    saveSessions();
    saveCustomGames();
    lastFlush = Date.now();
  }
  // 把最近游玩的 6 个游戏同步给主进程，供托盘右键菜单直接启动
  let traySyncTimer = 0;
  function syncTrayRecent() {
    if (!DESKTOP || !window.cicle.setTrayRecent) return;
    clearTimeout(traySyncTimer);
    traySyncTimer = setTimeout(() => {
      const list = state.library
        .filter(g => (g.path || '').trim())
        .sort((a, b) => (state.lastPlay[b.id] || 0) - (state.lastPlay[a.id] || 0) || (Number(b.minutes) || 0) - (Number(a.minutes) || 0))
        .slice(0, 6)
        .map(g => ({ id: g.id, title: g.title, path: g.path, runAsAdmin: shouldRunAdmin(g) }));
      window.cicle.setTrayRecent(list).catch(() => {});
    }, 120);
  }
  function markPlayed(id) {
    const g = state.library.find(x => x.id === id);
    if (!g) return;
    g.daysAgo = 0;
    g.installed = true;
    state.lastPlay[id] = Date.now();
    saveLastPlay();
    const cg = state.customGames.find(x => x.id === id);
    if (cg) cg.daysAgo = 0;
    saveCustomGames();
    syncTrayRecent();
  }
  function startTimingLoop() {
    if (timingTimer) return;
    timingTimer = setInterval(tickTiming, 1000);
  }
  function stopTimingLoop() {
    if (!timingTimer) return;
    clearInterval(timingTimer);
    timingTimer = 0;
  }
  function beginTiming(id, startedAt) {
    const g = state.library.find(x => x.id === id);
    if (!g || state.timing.has(id)) return;
    const base = Math.max(0, Number(g.minutes) || 0) * 60;
    const t = Number(startedAt);
    const start = (Number.isFinite(t) && t > 0 && t <= Date.now() + 5000) ? t : Date.now();
    const entry = { startedAt: start, base: base, dailyAt: start };
    state.timing.set(id, entry);
    state.sessions[id] = Object.assign({}, entry);
    saveSessions();
    state.playtime[id] = base;
    markPlayed(id);
    flushPlaytime();
    startTimingLoop();
    updateTimingUI();
  }
  // 页面重载后主进程仍在跑的游戏：用保存的会话续算，不重新取基数
  function restoreTiming(id, startedAt) {
    if (state.timing.has(id)) return;
    const saved = state.sessions[id];
    if (saved) {
      state.timing.set(id, { startedAt: saved.startedAt, base: saved.base, dailyAt: saved.dailyAt || saved.startedAt });
      startTimingLoop();
      tickTiming();
      return;
    }
    // 没有会话记录（旧数据 / 用户清过缓存）：从当下起算，避免把已落盘时长重复计入
    beginTiming(id);
  }
  function endTiming(id) {
    const t = state.timing.get(id);
    if (!t) return;
    creditDaily(id, t.dailyAt, Date.now());
    const total = t.base + Math.max(0, Date.now() - t.startedAt) / 1000;
    state.playtime[id] = total;
    const g = state.library.find(x => x.id === id);
    if (g) g.minutes = total / 60;
    syncCustomMinutes(id, total);
    state.timing.delete(id);
    delete state.sessions[id];
    saveSessions();
    flushPlaytime();
    if (!state.timing.size) stopTimingLoop();
    clearTimingUI(id);
  }
  function tickTiming() {
    if (!state.timing.size) { stopTimingLoop(); return; }
    const now = Date.now();
    state.timing.forEach((t, id) => {
      creditDaily(id, t.dailyAt, now);
      t.dailyAt = now;
      if (state.sessions[id]) state.sessions[id].dailyAt = now;
      const total = t.base + Math.max(0, now - t.startedAt) / 1000;
      state.playtime[id] = total;
      const g = state.library.find(x => x.id === id);
      if (g) g.minutes = total / 60;
      syncCustomMinutes(id, total);
    });
    updateTimingUI();
    if (now - lastFlush >= 10000) flushPlaytime();
  }
  // 只改时长文字，不动卡片结构，避免悬停/菜单/拖拽态被打断
  function updateTimingUI() {
    state.timing.forEach((t, id) => {
      const g = state.library.find(x => x.id === id);
      if (!g) return;
      // 按分组显示时同一游戏可能出现在多个分区，所有副本都要同步
      $$('.game-card[data-id="' + id + '"]').forEach(card => {
        const cap = card.querySelector('.game-caption');
        if (cap) {
          cap.classList.add('is-timing');
          const span = cap.querySelector('span');
          if (span) span.textContent = formatLive(g.minutes);
        }
        card.setAttribute('aria-label', g.title + '，' + formatLive(g.minutes) + '，计时中');
      });
      if (state.detailId === id && !$('#detailPanel').hidden) {
        const v = $('#detailPanel [data-stat="total"]');
        if (v) v.textContent = formatLive(g.minutes);
        const totalAll = state.library.reduce((s, x) => s + (Number(x.minutes) || 0), 0) || 1;
        const share = g.minutes > 0 ? Math.max(1, Math.round(g.minutes / totalAll * 1000) / 10) : 0;
        const sv = $('#detailPanel [data-stat="share"]');
        if (sv) sv.textContent = share + '%';
        const td = $('#detailPanel [data-stat="today"]');
        if (td) td.textContent = todayLabel(id);
        const ss = $('#detailPanel [data-stat="session"]');
        if (ss) ss.textContent = sessionTime(id);
      }
    });
    updateStatsLive();
  }
  function clearTimingUI(id) {
    const g = state.library.find(x => x.id === id);
    $$('.game-card[data-id="' + id + '"]').forEach(card => {
      const cap = card.querySelector('.game-caption');
      if (cap) {
        cap.classList.remove('is-timing');
        const span = cap.querySelector('span');
        if (span) span.textContent = formatTime(g ? g.minutes : 0);
      }
      if (g) card.setAttribute('aria-label', g.title + '，' + formatTime(g.minutes));
    });
    if (state.detailId === id) {
      const td = $('#detailPanel [data-stat="today"]');
      if (td) td.textContent = todayLabel(id);
    }
  }

  /* ---------- 动作 ---------- */
  // 只更新这一张卡片的播放/停止按钮，不重绘整个网格（避免悬停态丢失、按钮闪一下）
  function updateCardPlay(id) {
    const btns = $$('.game-card[data-id="' + id + '"] .card-play');
    if (!btns.length) return;
    const g = state.library.find(x => x.id === id);
    const running = state.running.has(id);
    const title = g ? g.title : '';
    btns.forEach(btn => {
      btn.classList.toggle('is-running', running);
      btn.innerHTML = running ? ICON.stop : ICON.playRound;
      btn.setAttribute('aria-label', (running ? '停止游戏：' : '开始游戏：') + title);
      btn.title = running ? '停止游戏' : '开始游戏';
    });
  }

  function startGame(id) {
    const g = state.library.find(x => x.id === id);
    if (!g) return;
    if (state.running.has(id)) return;
    // 桌面版：设置了游戏路径就启动本地程序，并跟踪运行状态（运行中按钮变为红色停止键）
    if (DESKTOP && window.cicle.launchGame && (g.path || '').trim()) {
      window.cicle.launchGame({ id: id, path: g.path, title: g.title, runAsAdmin: shouldRunAdmin(g) }).then(res => {
        if (res && res.ok) {
          markPlayed(id);
          if (res.tracked) {
            state.running.add(id);
            beginTiming(id, res.startedAt);
            updateCardPlay(id);
          }
          refreshDetail();
          showToast('已启动《' + g.title + '》' + (res.tracked ? '，开始计时' : '（无法跟踪进程，不计时长）'));
        } else {
          showToast('无法启动《' + g.title + '》：' + ((res && res.error) || '启动失败'));
        }
      }).catch(e => showToast('无法启动《' + g.title + '》：' + ((e && e.message) || '启动失败')));
      return;
    }
    markPlayed(id);
    refreshDetail();
    showToast('已启动《' + g.title + '》');
  }

  function stopGame(id) {
    const g = state.library.find(x => x.id === id);
    if (!g) return;
    if (!state.running.has(id)) return;
    const done = (ok, err) => {
      state.running.delete(id);
      endTiming(id);
      updateCardPlay(id);
      refreshDetail();
      showToast(ok ? '已停止《' + g.title + '》' : '无法停止《' + g.title + '》：' + (err || '未知错误'));
    };
    if (DESKTOP && window.cicle.stopGame) {
      window.cicle.stopGame(id).then(res => done(!!(res && res.ok), res && res.error))
        .catch(e => done(false, (e && e.message) || '停止失败'));
      return;
    }
    done(true);
  }

  // 托盘直接启动（主界面可处于隐藏态）：同步运行状态与计时起点
  function handleGameStarted(payload) {
    if (!payload || payload.id == null) return;
    const id = Number(payload.id);
    if (!Number.isFinite(id)) return;
    if (!state.library.some(x => x.id === id)) return;
    state.running.add(id);
    beginTiming(id, payload.startedAt);
    updateCardPlay(id);
    refreshDetail();
    if (state.tab === 'stats') renderStats();
  }

  // 游戏进程退出（正常退出 / 被停止 / 启动失败）：把按钮切回播放键
  function handleGameExited(payload) {
    if (!payload || payload.id == null) return;
    const id = Number(payload.id);
    if (!Number.isFinite(id)) return;
    const wasRunning = state.running.delete(id);
    endTiming(id);
    updateCardPlay(id);
    refreshDetail();
    if (state.tab === 'stats') renderStats();
    if (payload.error && wasRunning) {
      const g = state.library.find(x => x.id === id);
      showToast('《' + (g ? g.title : '游戏') + '》启动失败：' + payload.error);
    }
  }

  function switchTab(tab) {
    if (state.tab === tab) { closeMenus(); closeGroupPops(); return; }
    if (tab === 'stats' && state.selecting) setSelecting(false);
    state.pickForGroup = null;
    state.tab = tab;
    closeMenus();
    closeGroupPops();
    render();
    $('#main').scrollTop = 0;
  }

  function focusSearch() {
    const input = $('#searchInput');
    input.focus();
    input.select();
  }

  function clearFilters() {
    state.query = '';
    state.onlyRecent = false;
    $('#searchInput').value = '';
    render();
  }

  function resetView() {
    state.query = '';
    state.onlyRecent = false;
    state.onlyBroken = false;
    state.statusFilter = 'all';
    state.tab = 'all';
    state.sort = 'time';
    saveSort();
    $('#searchInput').value = '';
    closeGroupPops();
    render();
    $('#main').scrollTop = 0;
    showToast('已重置筛选与排序');
  }

  function restoreLibrary() {
    state.removed.clear();
    saveRemoved();
    state.library = freshLibrary();
    state.query = '';
    state.onlyRecent = false;
    state.selected.clear();
    state.selecting = false;
    $('#searchInput').value = '';
    render();
    refreshDetail();
    showToast('已恢复 38 个演示游戏');
  }

  /* ---------- 游戏库导出 / 导入（换机迁移） ---------- */
  const DATA_KEYS = [
    COVER_KEY, GROUPS_KEY, GROUP_VIEW_KEY, COLLAPSED_KEY, GAMES_KEY, PATHS_KEY, ASSIST_KEY,
    ADMIN_ALL_KEY, ADMIN_GAMES_KEY, ORDER_KEY, SORT_KEY, REMOVED_KEY, AVATAR_KEY, BACKGROUND_KEY, BG_BLUR_KEY, BG_FADE_KEY, BG_IMAGES_KEY, DYNAMIC_BG_KEY, THEME_KEY, ACCENT_KEY, SCAN_DIR_KEY,
    META_KEY, PLAYTIME_KEY, LASTPLAY_KEY, SESSION_KEY, DAILY_KEY, NOTES_KEY, NOTES2_KEY, VAULT_KEY, STATUS_KEY, FAV_KEY
  ];
  function exportLibrary() {
    if (!DESKTOP || !window.cicle.exportData) { showToast('请在桌面版中导出游戏库'); return; }
    const data = { app: 'Cicle', version: 1, exportedAt: new Date().toISOString(), data: {} };
    DATA_KEYS.forEach(k => {
      const raw = localStorage.getItem(k);
      if (raw !== null) data.data[k] = raw;
    });
    window.cicle.exportData(JSON.stringify(data, null, 2)).then(res => {
      if (!res || res.canceled) return;
      if (res.error) { showToast('导出失败：' + res.error); return; }
      showToast('已导出 ' + Object.keys(data.data).length + ' 项数据到游戏库文件');
    }).catch(() => showToast('导出失败'));
  }
  function importLibrary() {
    if (!DESKTOP || !window.cicle.importData) { showToast('请在桌面版中导入游戏库'); return; }
    window.cicle.importData().then(res => {
      if (!res || res.canceled || !res.json) {
        if (res && res.error) showToast('读取失败：' + res.error);
        return;
      }
      let parsed;
      try { parsed = JSON.parse(res.json); } catch (e) { showToast('文件格式不正确，不是有效的 JSON'); return; }
      const d = parsed && parsed.data;
      if (!d || typeof d !== 'object' || Array.isArray(d)) { showToast('这不是 Cicle 游戏库备份文件'); return; }
      const valid = DATA_KEYS.filter(k => Object.prototype.hasOwnProperty.call(d, k) && typeof d[k] === 'string');
      if (!valid.length) { showToast('备份文件中没有可恢复的数据'); return; }
      openConfirm({
        title: '导入游戏库？',
        detail: '将用备份文件覆盖当前的 ' + valid.length + ' 项数据（游戏、分组、封面、计时等），当前数据无法撤销。导入后软件会自动重启。',
        icon: 'danger',
        buttons: [{ label: '取消', value: 0 }, { label: '确认导入', value: 1, danger: true }],
        cancelIndex: 0
      }).then(r => {
        if (r.value !== 1) return;
        try {
          valid.forEach(k => localStorage.setItem(k, d[k]));
          showToast('导入成功，正在重新载入…');
          setTimeout(() => { try { location.reload(); } catch (e) {} }, 500);
        } catch (e) { showToast('导入失败：浏览器存储空间不足'); }
      });
    }).catch(() => showToast('导入失败'));
  }

  function clearAllCovers() {
    const n = Object.keys(state.customCovers).length;
    if (!n) { showToast('当前没有自定义封面'); return; }
    state.customCovers = {};
    state.library.forEach(g => { g.custom = null; });
    persistCovers();
    render();
    refreshDetail();
    showToast('已清除 ' + n + ' 个自定义封面');
  }

  /* ---------- 事件绑定 ---------- */
  // 分组拖动排序：顶部分组 tab 与「按分组显示」的分区标题共用
  // 长按启动，移动超过 8px 提前取消，避开单击切换 tab / 单击折叠分区
  function bindGroupDrag(container, opts) {
    let drag = null;
    let suppressClick = false;
    const clearHints = () => $$(opts.target + '.drop-target').forEach(el => el.classList.remove('drop-target'));
    function begin() {
      if (!drag) return;
      drag.active = true;
      const r = drag.src.getBoundingClientRect();
      drag.offsetX = drag.x - r.left;
      drag.offsetY = drag.y - r.top;
      const ghost = drag.src.cloneNode(true);
      ghost.classList.add('group-drag-ghost');
      ghost.classList.remove('drop-target');
      ghost.style.width = r.width + 'px';
      ghost.style.left = r.left + 'px';
      ghost.style.top = r.top + 'px';
      document.body.appendChild(ghost);
      drag.ghost = ghost;
      drag.src.classList.add('is-dragging');
      document.body.classList.add('is-reordering');
    }
    function update(x, y) {
      if (!drag || !drag.active) return;
      const el = document.elementFromPoint(x, y);
      const t = el && el.closest(opts.target);
      clearHints();
      drag.toId = null;
      if (t && t !== drag.src && container.contains(t)) {
        const id = t.dataset[opts.idKey];
        if (id && id !== drag.fromId) {
          const r = t.getBoundingClientRect();
          t.classList.add('drop-target');
          drag.toId = id;
          drag.after = opts.horizontal ? (x > r.left + r.width / 2) : (y > r.top + r.height / 2);
        }
      }
    }
    function finish() {
      if (!drag || !drag.active) return;
      const { fromId, toId, after } = drag;
      if (drag.ghost) drag.ghost.remove();
      drag.src.classList.remove('is-dragging');
      document.body.classList.remove('is-reordering');
      clearHints();
      if (reorderGroups(fromId, toId, after)) {
        render();
        showToast('已调整分组顺序');
      }
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 140);
    }
    container.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('input, select, textarea')) return;
      const src = e.target.closest(opts.source);
      if (!src || !container.contains(src)) return;
      const fromId = src.dataset[opts.idKey];
      if (!fromId || fromId === 'all' || fromId === '__other__') return;
      drag = { src, fromId, x: e.clientX, y: e.clientY, active: false, timer: 0, ghost: null, offsetX: 0, offsetY: 0, toId: null, after: false };
      drag.timer = setTimeout(begin, opts.delay || 320);
    });
    document.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.active) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
          clearTimeout(drag.timer);
          drag = null;
        }
        return;
      }
      if (drag.ghost) {
        drag.ghost.style.left = (e.clientX - drag.offsetX) + 'px';
        drag.ghost.style.top = (e.clientY - drag.offsetY) + 'px';
      }
      update(e.clientX, e.clientY);
      e.preventDefault();
    }, { passive: false });
    const end = () => {
      if (!drag) return;
      clearTimeout(drag.timer);
      if (drag.active) finish();
      drag = null;
    };
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    return () => suppressClick;
  }

  function bind() {
    const suppressTabClick = bindGroupDrag($('.tabs'), {
      source: '.tab-group[data-tab]', target: '.tab-group[data-tab]', idKey: 'tab', horizontal: true, delay: 300
    });
    const suppressHeadClick = bindGroupDrag($('#gridWrap'), {
      source: '.group-head[data-group-head]', target: '.group-head[data-group-head]', idKey: 'groupHead', horizontal: false, delay: 360
    });
    // 顶部分类标签（含动态自定义分组）：统一事件委托
    $('.tabs').addEventListener('click', e => {
      if (suppressTabClick()) return;
      const tab = e.target.closest('.tab[data-tab]');
      if (tab) switchTab(tab.dataset.tab);
    });
    // 删除分组只在右键分组标签时出现，避免 X 常驻导致的误点
    $('.tabs').addEventListener('contextmenu', e => {
      const tab = e.target.closest('.tab[data-tab]');
      if (!tab || tab.dataset.tab === 'all' || tab.dataset.tab === 'stats') return;
      e.preventDefault();
      closeMenus();
      closeGroupPops();
      openTabCtx(tab.dataset.tab, e.clientX, e.clientY);
    });
    $('#tabCtxDel').addEventListener('click', () => {
      const id = tabCtxId;
      closeTabCtx();
      if (id) askDeleteGroup(id);
    });
    $('#confirmActions').addEventListener('click', e => {
      const b = e.target.closest('[data-confirm]');
      if (b) finishConfirm(Number(b.dataset.confirm));
    });
    $('#confirmCheck').addEventListener('click', () => {
      if (!confirmState) return;
      confirmState.checked = !confirmState.checked;
      $('#confirmCheck').setAttribute('aria-checked', String(confirmState.checked));
    });
    $('#confirmDlg').addEventListener('mousedown', e => {
      if (e.target === $('#confirmDlg') && confirmState) finishConfirm(confirmState.opts.cancelIndex == null ? -1 : confirmState.opts.cancelIndex);
    });

    $('#tabAdd').addEventListener('click', e => {
      e.stopPropagation();
      setTabPop($('#tabPop').hidden);
    });
    $('#tabForm').addEventListener('submit', e => {
      e.preventDefault();
      const grp = createGroup($('#groupNameInput').value, []);
      if (!grp) { $('#groupNameInput').focus(); return; }
      setTabPop(false);
      state.tab = grp.id;
      render();
      showToast('已创建分组「' + grp.name + '」，点「去挑选游戏」即可添加');
    });

    // 搜索
    const input = $('#searchInput');
    input.addEventListener('input', () => {
      state.query = input.value;
      render();
    });
    $('#searchClear').addEventListener('click', () => {
      state.query = '';
      input.value = '';
      input.focus();
      render();
    });

    // 控件菜单：统一开合
    document.addEventListener('click', e => {
      // 「按分组显示」是开关而不是下拉菜单，先截住，避免把所在 .ctrl 置成 open
      if (e.target.closest('#groupViewBtn')) { closeMenus(); toggleGroupView(); return; }
      const ctrl = e.target.closest('.ctrl');
      if (!ctrl) { closeMenus(); return; }
      $$('.ctrl.open').forEach(c => {
        if (c !== ctrl) {
          c.classList.remove('open');
          const b = c.querySelector('.ctrl-btn');
          if (b) b.setAttribute('aria-expanded', 'false');
        }
      });
      const btn = e.target.closest('.ctrl-btn');
      if (btn) {
        const willOpen = !ctrl.classList.contains('open');
        ctrl.classList.toggle('open', willOpen);
        btn.setAttribute('aria-expanded', String(willOpen));
      }
    });

    // 排序选项
    $$('#sortMenu .menu-item').forEach(b => b.addEventListener('click', () => {
      state.sort = b.dataset.sort;
      saveSort();
      closeMenus();
      render();
    }));

    // 快速筛选
    $('#chkRecent').addEventListener('click', () => { state.onlyRecent = !state.onlyRecent; render(); });
    $('#chkBroken').addEventListener('click', () => { state.onlyBroken = !state.onlyBroken; render(); });
    $('#filterStatus').addEventListener('click', e => {
      const chip = e.target.closest('[data-status]');
      if (!chip) return;
      const st = chip.dataset.status;
      state.statusFilter = state.statusFilter === st && st !== 'all' ? 'all' : st;
      render();
    });
    $('#filterReset').addEventListener('click', () => {
      state.onlyRecent = false;
      state.onlyBroken = false;
      state.statusFilter = 'all';
      render();
    });

    // 批量管理
    $('#batchBtn').addEventListener('click', () => { cancelDetailSoon(); setSelecting(!state.selecting); });

    // 添加游戏入口（工具栏右侧）
    $('#addGameBtn').addEventListener('click', () => openDlg('add-game'));
    $('#themeBtn').addEventListener('click', toggleTheme);

    // 自绘窗口按钮（仅桌面版显示），与玻璃顶栏统一材质
    const winControls = $('#winControls');
    if (DESKTOP && winControls && window.cicle.winControl) {
      winControls.hidden = false;
      const syncWinState = s => winControls.classList.toggle('is-max', !!(s && s.maximized));
      if (window.cicle.winState) window.cicle.winState().then(syncWinState).catch(() => {});
      if (window.cicle.onWinStateChanged) window.cicle.onWinStateChanged(syncWinState);
      $('#winMin').addEventListener('click', () => window.cicle.winControl('min'));
      $('#winMax').addEventListener('click', () => window.cicle.winControl('max'));
      $('#winClose').addEventListener('click', () => window.cicle.winControl('close'));
    }

    // 通用弹窗：关闭 / 遮罩 / 取消 / 解绑 / 文件选择 / 表单提交
    $('#dlgClose').addEventListener('click', closeDlg);
    $('#dlg').addEventListener('mousedown', e => {
      if (e.target === $('#dlg')) closeDlg();
    });
    $('#dlg').addEventListener('click', e => {
      const browse = e.target.closest('[data-browse]');
      if (browse) {
        // 桌面版：从资源管理器（系统原生对话框）选择路径
        browseTargetId = browse.dataset.browse;
        if (DESKTOP && window.cicle.pickPath) {
          const targetId = browseTargetId;
          window.cicle.pickPath({ title: targetId === 'fAsTarget' ? '选择助手程序' : '选择游戏程序' }).then(res => {
            if (!res || res.canceled || !res.path) return;
            const inp = $('#' + targetId);
            if (inp) { inp.value = res.path; inp.focus(); }
          }).catch(() => {});
          return;
        }
        const fi = $('#dlgPathFile');
        fi.value = '';
        fi.click();
        return;
      }
      const reveal = e.target.closest('[data-dlg-reveal]');
      if (reveal) {
        const p = ($('#fPath')?.value || '').trim();
        if (!p) { showToast('请先选择或填写路径'); return; }
        if (DESKTOP && window.cicle.showInFolder) {
          window.cicle.showInFolder(p).then(res => {
            if (res && !res.ok) showToast('无法打开所在位置：' + (res.error || '路径不存在'));
          });
        } else {
          showToast('仅桌面版支持打开所在位置');
        }
        return;
      }
      if (e.target.closest('[data-scan-folders]')) { openScanDialog(); return; }
      if (e.target.closest('[data-scan-pick]')) { pickScanFolder(); return; }
      const scanSel = e.target.closest('[data-scan-select]');
      if (scanSel) {
        if (scanSel.dataset.scanSelect === 'ab') {
          scanState.selected.clear();
          scanCandidates().forEach(it => { if (it.tier === 'A' || it.tier === 'B') scanState.selected.add(normScanPath(it.path)); });
          $$('.scan-cb').forEach(cb => { cb.checked = scanState.selected.has(cb.dataset.scanPath); });
        } else {
          scanState.selected.clear();
          $$('.scan-cb').forEach(cb => { cb.checked = false; });
        }
        refreshScanSelection();
        return;
      }
      if (e.target.closest('[data-scan-confirm]')) { confirmScanGames(); return; }
      if (e.target.closest('[data-dlg-cancel]')) { closeDlg(); return; }
      const unbind = e.target.closest('[data-unbind]');
      if (unbind) unbindAssistant(unbind.dataset.unbind);
      const trackBtn = e.target.closest('[data-as-track]');
      if (trackBtn) toggleAssistantTrack(trackBtn.dataset.asTrack);
    });
    $('#dlg').addEventListener('change', e => {
      if (e.target.id === 'dlgPathFile') {
        const f = e.target.files && e.target.files[0];
        const inp = browseTargetId ? $('#' + browseTargetId) : null;
        if (!f || !inp) return;
        inp.value = mergePickedPath(inp.value, f.name);
        e.target.value = '';
        inp.focus();
        return;
      }
      if (e.target.id === 'fAsIcon') {
        const f = e.target.files && e.target.files[0];
        if (!f) { dlgPendingIcon = ''; return; }
        importSquareIcon(f, data => { dlgPendingIcon = data; });
      } else if (e.target.id === 'fCover') {
        const f = e.target.files && e.target.files[0];
        if (!f) { dlgPendingCover = ''; dlgPendingBg = ''; return; }
        importCover(f, (data, bgData) => { dlgPendingCover = data; dlgPendingBg = bgData || ''; });
      } else if (e.target.classList && e.target.classList.contains('scan-cb')) {
        const k = e.target.dataset.scanPath;
        if (e.target.checked) scanState.selected.add(k); else scanState.selected.delete(k);
        refreshScanSelection();
      } else if (e.target.id === 'fAsTrack') {
        const wrap = $('#fAsProcWrap');
        if (wrap) wrap.hidden = !e.target.checked;
      } else if (e.target.id === 'scanShowAll') {
        scanState.showAll = !!e.target.checked;
        const list = $('#scanList');
        if (list) list.innerHTML = scanRowsHTML();
        refreshScanSelection();
      }
    });
    $('#dlg').addEventListener('input', e => {
      if (e.target.id === 'scanQuery') {
        scanState.query = e.target.value || '';
        const list = $('#scanList');
        if (list) list.innerHTML = scanRowsHTML();
        refreshScanSelection();
      }
    });
    $('#dlg').addEventListener('click', e => {
      const nt = e.target.closest && e.target.closest('[data-nt]');
      if (nt) {
        const a = nt.dataset.nt;
        if (a === 'goto-vault') {
          closeDlg();
          setTimeout(() => {
            setSettings(true);
            showVaultPwd(vaultCfg() ? 'unlock' : 'setup');
          }, 190);
          return;
        }
        if (a === 'del') {
          const gid = dlgGameId, nid = nt.dataset.id;
          const arr = notesOf(gid);
          const n = arr.find(x => x.id === nid);
          if (!n) return;
          openConfirm({
            title: '删除这条备注？',
            detail: n.secret ? '这是一条保密备注，删除后无法恢复。' : '删除后无法恢复。',
            icon: 'danger',
            buttons: [{ label: '取消', value: 0 }, { label: '删除', value: 1, danger: true }]
          }).then(r => {
            if (r.value !== 1) return;
            const i = notesOf(gid).findIndex(x => x.id === nid);
            if (i < 0) return;
            notesOf(gid).splice(i, 1);
            vaultPlain.delete(nid);
            if (!notesOf(gid).length) delete state.notes[gid];
            saveNotes();
            renderNotesList();
            refreshDetail();
            showToast('已删除备注');
          });
        }
        return;
      }
      if (e.target.id === 'igdbSearchBtn') {
        const input = $('#fIgdbQuery');
        runIgdbSearch(input ? input.value.trim() : '');
        return;
      }
      if (e.target.id === 'igdbConfigBtn') {
        openDlg('igdb', dlgGame());
        return;
      }
      const upd = e.target.closest && e.target.closest('[data-update]');
      if (upd && upd.dataset.update === 'open') {
        const u = updateInfo || {};
        if (u.url && window.cicle.openExternal) window.cicle.openExternal(u.url);
        closeDlg();
        return;
      }
      const aboutAct = e.target.closest && e.target.closest('[data-about]');
      if (aboutAct && aboutAct.dataset.about === 'update') { checkUpdate(true); return; }
      const aboutUrl = e.target.closest && e.target.closest('[data-about-url]');
      if (aboutUrl && window.cicle.openExternal) { window.cicle.openExternal(aboutUrl.dataset.aboutUrl); return; }
    });
    $('#dlg').addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.id === 'fIgdbQuery') {
        e.preventDefault();
        runIgdbSearch(e.target.value.trim());
      }
    });
    $('#dlg').addEventListener('submit', e => {
      const id = e.target.id;
      if (id === 'notesForm') {
        e.preventDefault();
        addNote(($('#fNoteText') || {}).value, !!($('#fNoteSecret') || {}).checked);
        return;
      }
      if (id === 'igdbForm') {
        e.preventDefault();
        window.cicle.igdbSave({ clientId: $('#fIgdbId').value, clientSecret: $('#fIgdbSecret').value }).then(res => {
          if (!res || !res.ok) { showToast((res && res.error) || '保存失败'); return; }
          showToast('IGDB 凭证已保存并验证通过');
          if (dlgGameId != null) startIgdbFlow(dlgGame());
        }).catch(() => showToast('保存失败'));
        return;
      }
      if (id !== 'addGameForm' && id !== 'pathForm' && id !== 'assistForm') return;
      e.preventDefault();
      if (id === 'addGameForm') submitAddGame();
      else if (id === 'pathForm') submitPath();
      else submitAssist();
    });

    // 长按游戏卡片拖动：自定义排序（松手后写入 gamedock:order:v1）
    let reorder = null;
    let suppressCardClick = false;
    const clearDropHints = () => $$('.game-card.drop-target').forEach(el => el.classList.remove('drop-target'));

    function beginReorder() {
      if (!reorder) return;
      reorder.active = true;
      const r = reorder.card.getBoundingClientRect();
      reorder.offsetX = reorder.x - r.left;
      reorder.offsetY = reorder.y - r.top;
      const ghost = reorder.card.cloneNode(true);
      ghost.classList.add('drag-ghost');
      ghost.style.width = r.width + 'px';
      ghost.style.height = r.height + 'px';
      ghost.style.left = r.left + 'px';
      ghost.style.top = r.top + 'px';
      document.body.appendChild(ghost);
      reorder.ghost = ghost;
      reorder.card.classList.add('is-dragging');
      document.body.classList.add('is-reordering');
      showToast('长按拖动中：松手放到想要的位置');
    }
    function updateDropTarget(x, y) {
      if (!reorder || !reorder.active) return;
      const el = document.elementFromPoint(x, y);
      const target = el && el.closest('.game-card');
      clearDropHints();
      reorder.dropId = null;
      // 按分组显示时，拖动只在同一个分区内生效（跨分区落点会让卡片跳回原组，容易误解）
      const sameBlock = !groupedView() || target.closest('.group-block') === reorder.card.closest('.group-block');
      if (target && target !== reorder.card && sameBlock && $('#gridWrap').contains(target)) {
        const r = target.getBoundingClientRect();
        target.classList.add('drop-target');
        reorder.dropId = Number(target.dataset.id);
        reorder.dropAfter = x > r.left + r.width / 2;
      }
    }
    function finishReorder() {
      if (!reorder || !reorder.active) return;
      const { dropId, dropAfter, id } = reorder;
      if (reorder.ghost) reorder.ghost.remove();
      reorder.card.classList.remove('is-dragging');
      document.body.classList.remove('is-reordering');
      clearDropHints();
      if (dropId != null && dropId !== id) {
        // 按分组显示时同一游戏会在多个分区重复出现，先去重再算顺序
        const visibleIds = Array.from(new Set($$('.game-card').map(c => Number(c.dataset.id))));
        const next = visibleIds.filter(v => v !== id);
        const at = next.indexOf(dropId);
        next.splice(at < 0 ? next.length : at + (dropAfter ? 1 : 0), 0, id);
        // 把可见范围内的新顺序映射回全局顺序，不可见的游戏位置保持不变
        const vis = new Set(visibleIds);
        let k = 0;
        state.order = state.order.map(v => vis.has(v) ? next[k++] : v);
        next.forEach(v => { if (state.order.indexOf(v) === -1) state.order.push(v); });
        state.sort = 'custom';
        saveOrder();
        saveSort();
        showToast('已自定义排序');
      }
      render();
      suppressCardClick = true;
      setTimeout(() => { suppressCardClick = false; }, 120);
    }

    $('#gridWrap').addEventListener('pointerdown', e => {
      if (state.selecting || e.button !== 0 || e.target.closest('.card-play, button, input')) return;
      const card = e.target.closest('.game-card');
      if (!card) return;
      reorder = { card, id: Number(card.dataset.id), x: e.clientX, y: e.clientY, active: false, timer: 0, ghost: null, dropId: null, dropAfter: false };
      reorder.timer = setTimeout(beginReorder, 420);
    });
    document.addEventListener('pointermove', e => {
      if (!reorder) return;
      if (!reorder.active) {
        if (Math.hypot(e.clientX - reorder.x, e.clientY - reorder.y) > 8) {
          clearTimeout(reorder.timer);
          reorder = null;
        }
        return;
      }
      if (reorder.ghost) {
        reorder.ghost.style.left = (e.clientX - reorder.offsetX) + 'px';
        reorder.ghost.style.top = (e.clientY - reorder.offsetY) + 'px';
      }
      updateDropTarget(e.clientX, e.clientY);
      e.preventDefault();
    }, { passive: false });
    const endReorder = () => {
      if (!reorder) return;
      clearTimeout(reorder.timer);
      if (reorder.active) finishReorder();
      reorder = null;
    };
    document.addEventListener('pointerup', endReorder);
    document.addEventListener('pointercancel', endReorder);

    // 双击卡片启动/停止游戏：单击延后 210ms 执行，320ms 内第二次点同一张卡则判定为双击
    // 这样单击看详情、双击启动、长按拖动排序三者互不误触
    let cardClickId = null, cardClickAt = 0, cardClickTimer = 0;
    function cancelDetailSoon() { clearTimeout(cardClickTimer); cardClickTimer = 0; }
    function toggleByCard(id) {
      if (state.running.has(id)) stopGame(id);
      else startGame(id);
    }

    // 网格点击
    $('#gridWrap').addEventListener('click', e => {
      if (suppressHeadClick()) return;
      if (suppressCardClick) { suppressCardClick = false; return; }
      const head = e.target.closest('.group-head[data-collapse]');
      if (head) { toggleGroupCollapse(head.dataset.collapse); return; }
      const play = e.target.closest('.card-play');
      if (play) {
        e.stopPropagation();
        cancelDetailSoon();
        if (!state.selecting) {
          const pid = Number(play.dataset.play);
          toggleByCard(pid);
        }
        return;
      }
      const action = e.target.closest('[data-action]');
      if (action) {
        if (action.dataset.action === 'restore') restoreLibrary();
        else if (action.dataset.action === 'clear-filters') clearFilters();
        else if (action.dataset.action === 'add-game') openDlg('add-game');
        else if (action.dataset.action === 'pick-for-group') {
          const grp = activeGroup();
          state.tab = 'all';
          state.selecting = true;
          state.selected.clear();
          // 带上目标分组：底部直接给「加入「X」」，不用选完再挑一次组名
          state.pickForGroup = grp ? grp.id : null;
          render();
          if (grp) showToast('勾选游戏后，点「加入「' + grp.name + '」」即可');
        }
        return;
      }
      const card = e.target.closest('.game-card');
      if (!card) return;
      const id = Number(card.dataset.id);
      if (state.selecting) { cancelDetailSoon(); toggleSelect(id, card); return; }
      const now = Date.now();
      if (cardClickId === id && now - cardClickAt < 320) {
        // 双击：取消尚未执行的单击打开详情；若详情已开（慢双击）则关掉，再启动/停止
        cancelDetailSoon();
        cardClickId = null;
        cardClickAt = 0;
        if (state.detailId != null && !$('#detailPanel').hidden) closeDetail();
        toggleByCard(id);
        return;
      }
      cardClickId = id;
      cardClickAt = now;
      cancelDetailSoon();
      cardClickTimer = setTimeout(() => { cardClickTimer = 0; openDetail(id); }, 210);
    });
    // 键盘：分区标题与卡片本体支持 Enter / Space（内部开始按钮由原生 button 处理）
    $('#gridWrap').addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const head = e.target.closest('.group-head[data-collapse]');
      if (head && e.target === head) { e.preventDefault(); toggleGroupCollapse(head.dataset.collapse); return; }
      const card = e.target.closest('.game-card');
      if (!card || e.target !== card) return;
      e.preventDefault();
      const id = Number(card.dataset.id);
      cancelDetailSoon();
      if (state.selecting) toggleSelect(id, card);
      else openDetail(id);
    });

    // 批量操作栏
    $('#selAll').addEventListener('click', () => {
      const vis = visibleGames().map(g => g.id);
      const allOn = vis.length > 0 && vis.every(id => state.selected.has(id));
      if (allOn) state.selected.clear();
      else vis.forEach(id => state.selected.add(id));
      renderGrid();
      renderSelBar();
    });

    // 批量分组：把已选游戏加入某个分组 / 移出当前分组 / 新建分组并加入
    $('#selGroupBtn').addEventListener('click', e => {
      e.stopPropagation();
      if ($('#selGroupPop').hidden) setSelGroupPop(true);
      else closeSelGroupPop();
    });
    $('#selGroupPop').addEventListener('click', e => {
      const act = e.target.closest('[data-sg-act]');
      if (!act) return;
      const a = act.dataset.sgAct;
      if (a === 'add') addSelectedToGroup(act.dataset.gid);
      else if (a === 'remove-current') removeSelectedFromGroup(state.tab);
      else if (a === 'new') {
        selGroupNew = true;
        renderSelGroupPop();
        setTimeout(() => { const i = $('#sgNewInput'); if (i) i.focus(); }, 30);
      }
    });
    $('#selGroupPop').addEventListener('submit', e => {
      if (e.target.id !== 'sgNewForm') return;
      e.preventDefault();
      const input = $('#sgNewInput');
      const grp = createGroup(input ? input.value : '', Array.from(state.selected));
      if (!grp) { if (input) input.focus(); return; }
      const count = grp.ids.length;
      closeSelGroupPop();
      state.selected.clear();
      state.selecting = false;
      state.tab = grp.id;
      render();
      setTabPop(false);
      showToast('已创建分组「' + grp.name + '」并加入 ' + count + ' 个游戏');
    });

    $('#selJoinGroup').addEventListener('click', finishPickForGroup);
    $('#selRemove').addEventListener('click', () => removeGames(Array.from(state.selected)));
    $('#selDone').addEventListener('click', () => {
      // 从空分组进来的挑选流程：点「完成添加」与点「加入「X」」等价
      if (pickGroup() && state.selected.size) { finishPickForGroup(); return; }
      setSelecting(false);
    });

    // 设置菜单（头像点击展开）
    $('#settingsBtn').addEventListener('click', e => {
      e.stopPropagation();
      setSettings($('#settingsPop').hidden);
    });
    $('#settingsPop').addEventListener('click', e => {
      const sw = e.target.closest('[data-accent]');
      if (sw) {
        setAccent(sw.dataset.accent);
        const p = ACCENT_PRESETS.find(x => x.hex.toLowerCase() === sw.dataset.accent.toLowerCase());
        showToast('主题色：' + (p ? p.name : sw.dataset.accent.toUpperCase()));
        return;
      }
      const vaultBtn = e.target.closest('[data-nt]');
      if (vaultBtn) { handleVaultAction(vaultBtn); return; }
      // 三态胶囊：点击直接设置「关闭窗口时」的行为
      const seg = e.target.closest('[data-close-action]');
      if (seg) {
        if (!DESKTOP || !window.cicle.setCloseAction) return;
        const v = seg.dataset.closeAction;
        window.cicle.setCloseAction(v).then(saved => {
          state.closeAction = CLOSE_ACTION_LABEL[saved] ? saved : v;
          updateCloseActionHint();
          showToast('关闭窗口时：' + CLOSE_ACTION_LABEL[state.closeAction] + '（已记住）');
        }).catch(() => {});
        return;
      }
      const fadeBtn = e.target.closest('[data-bg-fade]');
      if (fadeBtn) {
        setBgFade(fadeBtn.dataset.bgFade);
        showToast('背景切换时长：' + (state.bgFade / 1000).toFixed(1) + ' 秒');
        return;
      }
      const item = e.target.closest('[data-setting]');
      if (!item) return;
      const action = item.dataset.setting;
      if (action === 'accent-toggle') {
        const pal = $('#spAccentPalette');
        if (!pal) return;
        const willOpen = pal.hidden;
        if (willOpen) hideVaultPwd();
        pal.hidden = !willOpen;
        item.setAttribute('aria-expanded', String(willOpen));
        return;
      }
      if (action === 'accent-custom') {
        const c = $('#accentColor');
        if (c) c.click();
        return;
      }
      if (action === 'admin-all') {
        // 全局管理员运行：对所有游戏/助手生效（单独的设置在「游戏路径设置 / 绑定助手」里）
        state.adminAll = !state.adminAll;
        writeJSON(ADMIN_ALL_KEY, state.adminAll);
        updateAdminAllHint();
        showToast(state.adminAll ? '已开启：所有游戏与助手以管理员身份运行' : '已关闭全局管理员运行');
        return;
      }
      if (action === 'avatar-change') {
        const f = $('#avatarFile');
        if (f) f.click();
        return;
      }
      if (action === 'avatar-reset') {
        state.avatar = '';
        const ok = saveAvatar();
        applyAvatar();
        showToast(ok ? '已恢复默认头像' : '头像已恢复默认，但浏览器存储写入失败');
        return;
      }
      if (action === 'bg-change') {
        const f = $('#bgFile');
        if (f) f.click();
        return;
      }
      if (action === 'bg-reset') {
        state.background = '';
        const ok = saveBackground();
        applyBackground();
        showToast(ok ? '已恢复默认背景' : '已恢复默认背景，但浏览器存储写入失败');
        return;
      }
      if (action === 'dynamic-bg') {
        state.dynamicBg = !state.dynamicBg;
        saveDynamicBg();
        applyBackground();
        showToast(state.dynamicBg ? '已开启：选中游戏时背景跟随其封面' : '已关闭动态背景');
        return;
      }
      if (action === 'about') { setSettings(false); refreshAppVersion().then(() => openDlg('about')); return; }
      if (action === 'update-check') { setSettings(false); checkUpdate(true); return; }
      if (action === 'path-check') { setSettings(false); runPathCheck(); return; }
      if (action === 'data-export') { setSettings(false); exportLibrary(); return; }
      if (action === 'data-import') { setSettings(false); importLibrary(); return; }
      if (action === 'scan-games') { setSettings(false); openScanDialog(); return; }
      if (action === 'cover-scan-all') { setSettings(false); scanAllCovers(); return; }
      setSettings(false);
      if (action === 'restore') restoreLibrary();
      else if (action === 'clear-covers') clearAllCovers();
      else if (action === 'reset-view') resetView();
    });
    $('#settingsPop').addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.target.id === 'spVaultPwd1' || e.target.id === 'spVaultPwd2')) {
        e.preventDefault();
        applyVaultPwd();
      }
    });
    const accentColor = $('#accentColor');
    if (accentColor) accentColor.addEventListener('input', e => setAccent(e.target.value));

    // 自定义头像：选图后居中裁成方形压缩，存 localStorage
    const avatarFile = $('#avatarFile');
    if (avatarFile) avatarFile.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      importSquareIcon(file, data => {
        state.avatar = data;
        const ok = saveAvatar();
        applyAvatar();
        showToast(ok ? '头像已更新' : '头像已更新，但浏览器存储空间不足，刷新后不会保留');
      });
      e.target.value = '';
    });
    applyAvatar();

    // 自定义背景：选图压缩落盘 + 模糊程度实时调节
    const bgFile = $('#bgFile');
    if (bgFile) bgFile.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      importBackgroundImage(file, data => {
        if (!data) { showToast('无法使用这张图片'); return; }
        const old = state.background;
        state.background = data;
        const ok = saveBackground();
        if (!ok) {
          state.background = old;
          showToast('图片过大或浏览器存储空间不足，请换一张小图');
          return;
        }
        applyBackground();
        showToast('背景已更新，可拖动滑块调节模糊');
      });
      e.target.value = '';
    });
    const bgBlurRange = $('#bgBlurRange');
    if (bgBlurRange) bgBlurRange.addEventListener('input', e => setBgBlur(e.target.value));
    const cropBgBlur = $('#cropBgBlur');
    if (cropBgBlur) cropBgBlur.addEventListener('input', e => setBgBlur(e.target.value));
    applyBackground();

    // 封面裁剪：拖动定位 + 缩放滑块
    const cropStage = $('#cropStage');
    const cropImg = $('#cropImg');
    const cropZoom = $('#cropZoom');
    if (cropStage && cropImg && cropZoom) {
      cropStage.addEventListener('pointerdown', e => {
        if (!cropState || e.button !== 0) return;
        cropState.drag = { x: e.clientX, y: e.clientY, ox: cropState.x, oy: cropState.y };
        cropStage.setPointerCapture(e.pointerId);
        cropStage.classList.add('is-dragging');
      });
      cropStage.addEventListener('pointermove', e => {
        if (!cropState || !cropState.drag) return;
        cropState.x = cropState.drag.ox + (e.clientX - cropState.drag.x);
        cropState.y = cropState.drag.oy + (e.clientY - cropState.drag.y);
        layoutCrop();
      });
      const endDrag = () => {
        if (!cropState) return;
        cropState.drag = null;
        cropStage.classList.remove('is-dragging');
      };
      cropStage.addEventListener('pointerup', endDrag);
      cropStage.addEventListener('pointercancel', endDrag);
      cropZoom.addEventListener('input', () => {
        if (!cropState) return;
        // 以 stage 中心为缩放锚点，保持当前画面中心大致不动
        const oldZoom = cropState.zoom;
        const next = Number(cropZoom.value) / 100;
        const cx = cropState.stageW / 2, cy = cropState.stageH / 2;
        cropState.x = cx - (cx - cropState.x) * (next / oldZoom);
        cropState.y = cy - (cy - cropState.y) * (next / oldZoom);
        cropState.zoom = next;
        layoutCrop();
      });
      $('#cropReset').addEventListener('click', () => {
        if (!cropState) return;
        cropState.zoom = 1;
        cropState.x = 0;
        cropState.y = 0;
        cropZoom.value = '100';
        layoutCrop();
      });
      $('#cropClose').addEventListener('click', closeCrop);
      $('#cropCancel').addEventListener('click', closeCrop);
      $('#cropConfirm').addEventListener('click', confirmCrop);
      $('#cropDlg').addEventListener('click', e => { if (e.target.id === 'cropDlg') closeCrop(); });
    }

    // 桌面版专属菜单项：浏览器/预览下隐藏
    if (!DESKTOP) $$('[data-desktop-only]').forEach(el => el.remove());
    if (DESKTOP && window.cicle.getCloseAction) {
      window.cicle.getCloseAction().then(v => {
        state.closeAction = CLOSE_ACTION_LABEL[v] ? v : 'ask';
        updateCloseActionHint();
      }).catch(() => {});
      if (window.cicle.onCloseActionChange) {
        window.cicle.onCloseActionChange(v => {
          state.closeAction = CLOSE_ACTION_LABEL[v] ? v : 'ask';
          updateCloseActionHint();
        });
      }
    }
    updateAdminAllHint();

    // 正在运行的游戏：启动时同步一次（含会话起点，用于续算时长），退出/停止时由主进程通知
    if (DESKTOP && window.cicle.getRunningGames) {
      window.cicle.getRunningGames().then(rows => {
        const list = Array.isArray(rows) ? rows : [];
        const alive = new Set();
        list.forEach(row => {
          const id = Number(row && typeof row === 'object' ? row.id : row);
          if (!Number.isFinite(id)) return;
          alive.add(id);
          state.running.add(id);
          restoreTiming(id, row && typeof row === 'object' ? row.startedAt : null);
        });
        // 清理「软件关闭期间游戏已结束」留下的僵尸会话，避免下次误续算
        Object.keys(state.sessions).forEach(k => {
          const id = Number(k);
          if (!alive.has(id)) delete state.sessions[id];
        });
        saveSessions();
        if (alive.size) { render(); refreshDetail(); }
      }).catch(() => {});
      if (window.cicle.onGameExited) window.cicle.onGameExited(handleGameExited);
      if (window.cicle.onGameStarted) window.cicle.onGameStarted(handleGameStarted);
      // 主进程发起的确认（关闭窗口 / 有游戏在运行时退出）：用统一毛玻璃弹窗展示并回传结果
      if (window.cicle.onShowConfirm) {
        window.cicle.onShowConfirm(payload => {
          openConfirm({
            title: payload.title,
            detail: payload.detail,
            icon: payload.icon,
            buttons: payload.buttons,
            checkbox: payload.checkbox,
            cancelIndex: payload.cancelIndex
          }).then(r => {
            if (window.cicle.sendConfirmResult) {
              window.cicle.sendConfirmResult({ id: payload.id, response: r.value, checkboxChecked: r.checked });
            }
          });
        });
      }
    }
    // 关窗 / 切到后台前结算一次，最多丢 10 秒
    window.addEventListener('beforeunload', () => { if (state.timing.size) flushPlaytime(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.timing.size) flushPlaytime();
    });

    // 点击空白处：收起各类浮层 / 关闭详情卡片（点卡片本身用于切换详情）
    document.addEventListener('mousedown', e => {
      if (e.target.closest('#dlg')) return;
      if (!e.target.closest('.settings-wrap')) setSettings(false);
      if (!e.target.closest('.dp-more-wrap') && !e.target.closest('#dpMenu')) closePanelMenu();
      if (!e.target.closest('.tab-add-wrap')) setTabPop(false);
      if (!e.target.closest('.sel-group-wrap')) closeSelGroupPop();
      if (!e.target.closest('.tab-ctx')) closeTabCtx();
      if (state.detailId != null && !e.target.closest('#detailPanel') && !e.target.closest('.game-card')) {
        closeDetail();
      }
    });

    // 详情浮层跟随卡片：窗口变化 / 列表滚动时重新定位
    window.addEventListener('resize', () => {
      if (state.detailId != null) positionPanel();
      closeGroupPops();
    });
    let posRaf = 0;
    $('#main').addEventListener('scroll', () => {
      if (state.detailId == null || posRaf) return;
      posRaf = requestAnimationFrame(() => { posRaf = 0; positionPanel(); });
    }, { passive: true });

    $('#brand').addEventListener('click', e => {
      e.preventDefault();
      switchTab('all');
    });

    // 键盘
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!$('#cropDlg').hidden) { closeCrop(); return; }
        if (!$('#dlg').hidden) { closeDlg(); return; }
        if (confirmState) { finishConfirm(confirmState.opts.cancelIndex == null ? -1 : confirmState.opts.cancelIndex); return; }
        if (!$('#tabCtxMenu').hidden) { closeTabCtx(); return; }
        const menu = $('#dpMenu');
        if (state.detailId != null && menu && !menu.hidden) { closePanelMenu(); return; }
        if (state.detailId != null) { closeDetail(); return; }
        if (!$('#settingsPop').hidden) { setSettings(false); return; }
        if (!$('#tabPop').hidden) { setTabPop(false); return; }
        if (!$('#selGroupPop').hidden) { closeSelGroupPop(); return; }
        if ($('.ctrl.open')) { closeMenus(); return; }
        if (state.selecting) { setSelecting(false); return; }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        focusSearch();
      } else if (e.key === '/' && !isTyping(e.target) && state.detailId == null) {
        e.preventDefault();
        focusSearch();
      }
    });
  }

  bind();
  // 主进程 settings 决定窗口控件覆盖层颜色，启动时以它为准校正页面主题，避免两处不同步
  if (DESKTOP && window.cicle.getTheme) {
    window.cicle.getTheme().then(t => {
      const want = t === 'light';
      if (want !== isLight()) {
        document.documentElement.classList.toggle('is-light', want);
        try { localStorage.setItem(THEME_KEY, want ? 'light' : 'dark'); } catch (e) {}
      }
      applyTheme();
    }).catch(() => { applyTheme(); });
  }
  applyTheme();
  render();
  refreshAppVersion();
  // 启动后静默检查一次更新：网络失败或未配置仓库时不打扰，只有发现新版本才弹窗
  if (DESKTOP) setTimeout(() => checkUpdate(false), 1500);
})();
