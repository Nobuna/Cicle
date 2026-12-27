/* igdb.js — IGDB 元数据查询（纯逻辑，fetch 由主进程注入以便单测）
 * 认证：Twitch OAuth2 client_credentials；查询：Apicalypse POST body
 */

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const GAMES_URL = 'https://api.igdb.com/v4/games';
const FIELDS = 'name,first_release_date,summary,cover.url,total_rating,involved_companies.company.name,genres.name';

function normalizeCreds(o) {
  const clientId = String((o && o.clientId) || '').trim();
  const clientSecret = String((o && o.clientSecret) || '').trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/* Apicalypse 查询串；转义引号与反斜杠 */
function makeSearchBody(query, limit) {
  const q = String(query || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').trim().slice(0, 100);
  return 'search "' + q + '"; fields ' + FIELDS + '; limit ' + (Number(limit) > 0 ? Math.min(30, Number(limit)) : 8) + ';';
}

/* cover.url 形如 //images.igdb.com/.../t_thumb.jpg → 补协议并换尺寸 */
function parseCoverUrl(url, size) {
  if (typeof url !== 'string' || !url) return '';
  const full = /^https?:/i.test(url) ? url : 'https:' + url;
  return full.replace(/t_thumb|t_cover_small|t_cover_big|t_1080p/, size || 't_cover_big');
}

/* 把 IGDB 的一行压成界面要用的候选对象 */
function parseGame(row) {
  if (!row || !row.id) return null;
  const companies = Array.isArray(row.involved_companies) ? row.involved_companies : [];
  const dev = companies.map(c => c && c.company && c.company.name).filter(Boolean).slice(0, 2).join('、');
  const genres = Array.isArray(row.genres) ? row.genres.map(g => g && g.name).filter(Boolean).slice(0, 4) : [];
  const year = Number(row.first_release_date) > 0
    ? new Date(Number(row.first_release_date) * 1000).getFullYear()
    : null;
  return {
    id: row.id,
    name: String(row.name || '').trim(),
    year: Number.isFinite(year) ? year : null,
    summary: String(row.summary || '').replace(/\s+/g, ' ').trim().slice(0, 1500),
    developer: dev,
    genres,
    rating: typeof row.total_rating === 'number' ? Math.round(row.total_rating) : null,
    coverUrl: parseCoverUrl(row.cover && row.cover.url)
  };
}

function createClient(opts) {
  const fetchImpl = opts && opts.fetchImpl;
  const creds = normalizeCreds(opts && opts.credentials);
  const now = (opts && opts.now) || Date.now;
  if (typeof fetchImpl !== 'function') throw new Error('缺少 fetch 实现');
  if (!creds) throw new Error('尚未配置 IGDB 凭证');

  // token 可外部持久化：Twitch 授权域名在大陆被墙，缓存后约 60 天内无需再出境
  const store = opts && opts.tokenStore;
  let token = '', expiresAt = 0;
  if (store && typeof store.get === 'function') {
    const saved = store.get();
    if (saved && typeof saved.token === 'string' && Number(saved.expiresAt) > now()) {
      token = saved.token;
      expiresAt = Number(saved.expiresAt);
    }
  }

  async function getToken(force) {
    if (!force && token && now() < expiresAt) return token;
    const url = TOKEN_URL + '?client_id=' + encodeURIComponent(creds.clientId)
      + '&client_secret=' + encodeURIComponent(creds.clientSecret)
      + '&grant_type=client_credentials';
    const res = await fetchImpl(url, { method: 'POST' });
    if (!res || !res.ok) throw new Error('获取 IGDB 令牌失败（' + (res && res.status || '网络错误') + '）：Twitch 授权域名在大陆需代理，请挂代理后重试');
    const data = await res.json();
    if (!data || !data.access_token) throw new Error('IGDB 令牌为空');
    token = data.access_token;
    expiresAt = now() + Math.max(60, Number(data.expires_in || 3600) - 300) * 1000;
    if (store && typeof store.set === 'function') store.set({ token, expiresAt });
    return token;
  }

  async function search(query, limit) {
    const t = await getToken(false);
    const res = await fetchImpl(GAMES_URL, {
      method: 'POST',
      headers: { 'Client-ID': creds.clientId, 'Authorization': 'Bearer ' + t, 'Content-Type': 'text/plain' },
      body: makeSearchBody(query, limit)
    });
    if (res && res.status === 401) {
      // 令牌过期：需重新访问 Twitch 授权域名（大陆需代理）
      const t2 = await getToken(true);
      const retry = await fetchImpl(GAMES_URL, {
        method: 'POST',
        headers: { 'Client-ID': creds.clientId, 'Authorization': 'Bearer ' + t2, 'Content-Type': 'text/plain' },
        body: makeSearchBody(query, limit)
      });
      return finishSearch(retry);
    }
    return finishSearch(res);
  }

  async function finishSearch(res) {
    if (!res || !res.ok) throw new Error('IGDB 搜索失败（' + (res && res.status || '网络错误') + '）');
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows.map(parseGame).filter(Boolean);
  }

  async function downloadCover(url) {
    const safe = parseCoverUrl(url, 't_cover_big');
    if (!/^https:\/\/images\.igdb\.com\//i.test(safe)) throw new Error('封面地址无效');
    const res = await fetchImpl(safe);
    if (!res || !res.ok) throw new Error('封面下载失败（' + (res && res.status || '网络错误') + '）');
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 2 * 1024 * 1024) throw new Error('封面文件过大');
    return 'data:image/jpeg;base64,' + buf.toString('base64');
  }

  return { getToken, search, downloadCover, hasToken: () => !!token && now() < expiresAt };
}

module.exports = { normalizeCreds, makeSearchBody, parseCoverUrl, parseGame, createClient };
