/* covers.js — 原创封面绘制：用内联 SVG 为每款游戏生成独一无二的抽象海报（无任何版权美术） */
(function (global) {
  'use strict';

  /* ---------- 基础工具 ---------- */
  const stop = s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`;
  const lgrad = (id, x1, y1, x2, y2, stops) =>
    `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(stop).join('')}</linearGradient>`;
  const rUser = (id, cx, cy, r, stops) =>
    `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stops.map(stop).join('')}</radialGradient>`;
  const blur = (id, sd) =>
    `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function starField(rnd, n, w, h, rMax, color) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = (rnd() * w).toFixed(1), y = (rnd() * h).toFixed(1);
      const r = (0.35 + rnd() * rMax).toFixed(2), o = (0.25 + rnd() * 0.7).toFixed(2);
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color || '#ffffff'}" opacity="${o}"/>`;
    }
    return s;
  }
  function puffCloud(x, y, s, color, opacity) {
    return `<g transform="translate(${x} ${y}) scale(${s})" fill="${color}" opacity="${opacity == null ? 1 : opacity}">` +
      `<circle cx="0" cy="0" r="15"/><circle cx="18" cy="-9" r="19"/><circle cx="40" cy="0" r="14"/>` +
      `<circle cx="22" cy="7" r="15"/><rect x="-13" y="-1" width="66" height="17" rx="8.5"/></g>`;
  }
  function pine(x, base, h, fill, op) {
    return `<g opacity="${op == null ? 1 : op}" fill="${fill}"><polygon points="${x},${base - h} ${x - h * 0.34},${base - h * 0.42} ${x - h * 0.2},${base - h * 0.42} ${x - h * 0.46},${base} ${x + h * 0.46},${base} ${x + h * 0.2},${base - h * 0.42} ${x + h * 0.34},${base - h * 0.42}"/></g>`;
  }
  function camel(x, y, s, color) {
    return `<g transform="translate(${x} ${y}) scale(${s})" fill="${color}">` +
      `<ellipse cx="0" cy="-11" rx="11" ry="6"/><circle cx="-4" cy="-16" r="4.6"/><circle cx="4" cy="-16" r="4.6"/>` +
      `<path d="M8 -12 Q15 -17 14 -26 L17 -26 Q18 -16 11 -9 Z"/>` +
      `<ellipse cx="17.5" cy="-27" rx="4.2" ry="2.6"/>` +
      `<rect x="-8" y="-7" width="2" height="11" rx="1"/><rect x="-3" y="-7" width="2" height="11" rx="1"/>` +
      `<rect x="3" y="-7" width="2" height="11" rx="1"/><rect x="8" y="-7" width="2" height="11" rx="1"/>` +
      `<path d="M-11 -12 Q-15 -9 -14 -4" stroke="${color}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>`;
  }
  function ridge(y, amp, color, op) {
    return `<path d="M0 ${y} Q 50 ${y - amp} 100 ${y} T 200 ${y - amp * 0.4} L200 300 L0 300 Z" fill="${color}" opacity="${op == null ? 1 : op}"/>`;
  }
  function birds(x, y, s, color, op) {
    return `<g stroke="${color}" stroke-width="${s * 0.9}" fill="none" stroke-linecap="round" opacity="${op == null ? 0.8 : op}">` +
      `<path d="M${x} ${y} q ${3 * s} ${-2.4 * s} ${5 * s} 0 q ${2 * s} ${-2.4 * s} ${5 * s} 0"/>` +
      `<path d="M${x + 12 * s} ${y + 5 * s} q ${2.2 * s} ${-1.8 * s} ${3.6 * s} 0 q ${1.6 * s} ${-1.8 * s} ${3.6 * s} 0"/></g>`;
  }
  function rainLines(rnd, n, x0, x1, y0, y1, color, op) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = (x0 + rnd() * (x1 - x0)).toFixed(1), y = (y0 + rnd() * (y1 - y0)).toFixed(1);
      const len = (8 + rnd() * 14).toFixed(1);
      s += `<line x1="${x}" y1="${y}" x2="${(x - 2.5).toFixed(1)}" y2="${(+y + +len).toFixed(1)}" stroke="${color}" stroke-width="0.9" stroke-linecap="round" opacity="${(op == null ? 0.5 : op) * (0.4 + rnd() * 0.6)}"/>`;
    }
    return s;
  }
  function gears(cx, cy, r, teeth, fill, op) {
    let d = '';
    const n = teeth * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.8;
      const x = (cx + Math.cos(a) * rr).toFixed(1), y = (cy + Math.sin(a) * rr).toFixed(1);
      d += (i === 0 ? 'M' : 'L') + x + ' ' + y;
    }
    return `<path d="${d}Z" fill="${fill}" opacity="${op == null ? 1 : op}"/>`;
  }

  /* ---------- 38 个原创封面母题 ---------- */
  const ARTS = {};

  /* 极昼竞速 · 烈日与赛道 */
  ARTS.speed = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let streaks = '';
    for (let i = 0; i < 14; i++) {
      const y = 150 + r() * 90, x = r() * 150, w = 30 + r() * 80;
      streaks += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${(1 + r() * 2).toFixed(1)}" rx="1" fill="${i % 3 ? c4 : c3}" opacity="${(0.2 + r() * 0.45).toFixed(2)}"/>`;
    }
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.45', c1], ['1', c2]]) +
        rUser(`${u}-sun`, 100, 128, 92, [['0', c4], ['.28', c3], ['.55', c2], ['1', c2, 0]]) +
        lgrad(`${u}-road`, '0', '0', '0', '1', [['0', c1], ['1', c0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="128" r="92" fill="url(#${u}-sun)"/>
        <circle cx="100" cy="128" r="40" fill="${c4}"/>
        <circle cx="100" cy="128" r="40" fill="none" stroke="${c3}" stroke-width="3" opacity=".6"/>
        <path d="M0 150 L200 150 L200 300 L0 300 Z" fill="url(#${u}-road)"/>
        <path d="M86 150 L114 150 L176 300 L24 300 Z" fill="${c0}" opacity=".92"/>
        <path d="M100 152 L100 300" stroke="${c3}" stroke-width="3" stroke-dasharray="14 10" opacity=".85"/>
        <path d="M0 150 L86 150 L24 300 L0 300 Z" fill="${c1}" opacity=".55"/>
        <path d="M114 150 L200 150 L200 300 L176 300 Z" fill="${c1}" opacity=".55"/>
        ${streaks}
        <g fill="${c0}" opacity=".8"><path d="M0 176 L38 170 L30 186 L0 190 Z"/><path d="M200 176 L164 170 L172 186 L200 190 Z"/></g>
      `
    };
  };

  /* 雾港来信 · 雾中灯塔 */
  ARTS.fog = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.5', c1], ['1', c2]]) +
        rUser(`${u}-lt`, 62, 96, 78, [['0', c3, .75], ['.4', c3, .25], ['1', c3, 0]]) +
        blur(`${u}-b`, 4),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="62" cy="96" r="78" fill="url(#${u}-lt)"/>
        <path d="M62 96 L10 70 L10 122 Z" fill="${c3}" opacity=".3" filter="url(#${u}-b)"/>
        <path d="M62 96 L200 62 L200 130 Z" fill="${c3}" opacity=".28" filter="url(#${u}-b)"/>
        <g fill="${c4}" opacity=".85"><rect x="54" y="104" width="16" height="86" rx="2"/><path d="M52 104 L62 86 L72 104 Z"/><rect x="56" y="92" width="12" height="8" fill="${c3}"/></g>
        <circle cx="62" cy="96" r="5" fill="${c3}"/>
        <g fill="${c4}" opacity=".9">
          <path d="M112 190 L132 176 L140 190 Z"/><rect x="114" y="190" width="24" height="18" rx="2"/>
          <path d="M148 196 L164 186 L170 196 Z"/><rect x="150" y="196" width="18" height="12" rx="2"/>
          <rect x="122" y="196" width="4" height="6" fill="${c3}"/><rect x="130" y="196" width="4" height="6" fill="${c3}"/>
        </g>
        <rect x="0" y="208" width="200" height="92" fill="${c4}" opacity=".82"/>
        <g stroke="${c2}" stroke-width="1.4" opacity=".45">
          <path d="M18 226 H66"/><path d="M96 232 H150"/><path d="M40 246 H92"/><path d="M128 254 H184"/><path d="M20 266 H70"/>
        </g>
        <g fill="${c2}" opacity=".3" filter="url(#${u}-b)">
          <ellipse cx="60" cy="170" rx="70" ry="12"/><ellipse cx="140" cy="200" rx="80" ry="10"/><ellipse cx="90" cy="132" rx="60" ry="8"/>
        </g>
        ${birds(140, 62, 1.1, c3, 0.55)}
      `
    };
  };

  /* 星渊行者 · 行星与星环 */
  ARTS.space = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const st = starField(mulberry32(k), 46, 200, 300, 1.2, '#ffffff');
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '1', '1', [['0', c0], ['.55', c1], ['1', '#070617']]) +
        rUser(`${u}-pl`, 82, 76, 86, [['0', c3], ['.32', c2], ['.78', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 122, 104, 108, [['0', c2, .55], ['.5', c2, .18], ['1', c2, 0]]) +
        lgrad(`${u}-hz`, '0', '0', '1', '0', [['0', c4, 0], ['.5', c4, .55], ['1', c3, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${st}
        <circle cx="122" cy="104" r="108" fill="url(#${u}-gl)"/>
        <ellipse cx="122" cy="104" rx="86" ry="20" fill="none" stroke="${c3}" stroke-opacity=".35" stroke-width="2" transform="rotate(-22 122 104)"/>
        <circle cx="122" cy="104" r="54" fill="url(#${u}-pl)"/>
        <path d="M42 135 C 76 151 152 135 202 72" fill="none" stroke="${c3}" stroke-opacity=".8" stroke-width="2.6"/>
        <path d="M48 138 C 82 151 148 134 196 78" fill="none" stroke="${c4}" stroke-opacity=".4" stroke-width="1"/>
        <circle cx="38" cy="58" r="7" fill="${c4}" opacity=".9"/>
        <circle cx="43" cy="54" r="6.5" fill="${c0}" opacity=".55"/>
        <path d="M150 32 L112 88" stroke="${c3}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
        <circle cx="150" cy="32" r="2.4" fill="${c4}"/>
        <path d="M0 264 Q58 214 118 244 T200 226 L200 300 L0 300 Z" fill="#060918"/>
        <path d="M0 264 Q58 214 118 244 T200 226" fill="none" stroke="url(#${u}-hz)" stroke-width="2.2"/>
        <g fill="${c4}" opacity=".55">
          <circle cx="30" cy="250" r="1.4"/><circle cx="148" cy="238" r="1.2"/><circle cx="176" cy="252" r="1"/>
        </g>
      `
    };
  };

  /* 苍蓝纪事 · 云海浮空岛 */
  ARTS.sky = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c2]]) +
        rUser(`${u}-sun`, 150, 70, 70, [['0', c4], ['.4', c4, .55], ['1', c4, 0]]) +
        lgrad(`${u}-is`, '0', '0', '0', '1', [['0', c1], ['1', c0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="150" cy="70" r="70" fill="url(#${u}-sun)"/>
        <circle cx="150" cy="70" r="22" fill="${c4}"/>
        ${puffCloud(18, 84, 1.1, c3, 0.85)}
        ${puffCloud(104, 56, 0.8, c3, 0.6)}
        <g>
          <path d="M56 160 L140 152 L124 178 L96 196 L76 178 Z" fill="url(#${u}-is)"/>
          <path d="M56 160 L140 152 L132 158 L64 165 Z" fill="${c2}"/>
          <path d="M84 152 L92 122 L96 150 Z" fill="${c0}"/>
          <circle cx="86" cy="146" r="9" fill="${c0}" opacity=".85"/><rect x="85" y="146" width="2.4" height="10" fill="${c0}"/>
        </g>
        ${puffCloud(-8, 196, 1.3, c3, 0.55)}
        ${puffCloud(112, 214, 1.5, c3, 0.45)}
        <path d="M0 262 Q50 240 100 256 T200 248 L200 300 L0 300 Z" fill="${c0}" opacity=".55"/>
        ${birds(40, 108, 1.1, c3, 0.8)}
        ${birds(118, 128, 0.8, c3, 0.6)}
      `
    };
  };

  /* 机械心跳 · 机甲与齿轮 */
  ARTS.mecha = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.6', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 132, 90, [['0', c3, .5], ['.5', c3, .16], ['1', c3, 0]]) +
        lgrad(`${u}-mt`, '0', '0', '0', '1', [['0', c2], ['1', c1]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="132" r="90" fill="url(#${u}-gl)"/>
        <g opacity=".5">${gears(38, 76, 30, 10, c2)}${gears(166, 206, 26, 9, c2)}${gears(42, 228, 20, 8, c2)}</g>
        <circle cx="38" cy="76" r="12" fill="${c0}" opacity=".9"/><circle cx="166" cy="206" r="10" fill="${c0}" opacity=".9"/>
        <g>
          <path d="M70 118 L100 92 L130 118 L138 170 L120 202 L80 202 L62 170 Z" fill="url(#${u}-mt)" stroke="${c4}" stroke-width="1.4" stroke-opacity=".5"/>
          <rect x="74" y="132" width="52" height="20" rx="6" fill="${c0}"/>
          <rect x="80" y="138" width="40" height="7" rx="3.5" fill="${c3}"/>
          <path d="M84 172 H116 L110 184 H90 Z" fill="${c0}"/>
          <circle cx="100" cy="206" r="8" fill="${c3}"/>
          <circle cx="100" cy="206" r="16" fill="none" stroke="${c3}" stroke-width="1.6" opacity=".5"/>
          <path d="M62 170 L40 190 L48 206" fill="none" stroke="${c2}" stroke-width="8" stroke-linecap="round"/>
          <path d="M138 170 L160 190 L152 206" fill="none" stroke="${c2}" stroke-width="8" stroke-linecap="round"/>
        </g>
        <path d="M28 132 H58 M142 132 H172" stroke="${c3}" stroke-width="1.4" opacity=".45" stroke-dasharray="3 5"/>
      `
    };
  };

  /* 赤潮回声 · 巨浪 */
  ARTS.wave = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let spray = '';
    for (let i = 0; i < 18; i++) spray += `<circle cx="${(130 + r() * 60).toFixed(0)}" cy="${(74 + r() * 46).toFixed(0)}" r="${(0.8 + r() * 2).toFixed(1)}" fill="${c4}" opacity="${(0.4 + r() * 0.5).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.5', c1], ['1', c0]]) +
        rUser(`${u}-sun`, 100, 76, 66, [['0', c4], ['.3', c3], ['.6', c3, .35], ['1', c3, 0]]) +
        lgrad(`${u}-wv`, '0', '0', '0', '1', [['0', c2], ['1', c1]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="76" r="66" fill="url(#${u}-sun)"/>
        <circle cx="100" cy="76" r="26" fill="${c3}"/>
        <path d="M-10 250 C 20 190 70 150 120 150 C 158 150 184 130 200 88 C 196 150 172 186 138 200 C 176 200 190 222 200 240 L200 300 L-10 300 Z" fill="url(#${u}-wv)"/>
        <path d="M118 152 C 156 150 186 128 200 88 C 196 118 178 142 148 154 Z" fill="${c4}" opacity=".75"/>
        <path d="M-10 264 C 40 226 90 222 130 244 C 160 260 184 258 200 252 L200 300 L-10 300 Z" fill="${c1}"/>
        <path d="M-10 268 C 40 232 88 228 128 248" fill="none" stroke="${c4}" stroke-width="2" opacity=".55"/>
        ${spray}
        ${birds(48, 62, 1, c4, 0.6)}
      `
    };
  };

  /* 银翼残响 · 剑翼 */
  ARTS.blade = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const st = starField(mulberry32(k), 30, 200, 180, 1, '#ffffff');
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '1', '1', [['0', c0], ['.6', c1], ['1', c0]]) +
        lgrad(`${u}-bl`, '0', '0', '1', '1', [['0', c4], ['.5', c3], ['1', c2]]) +
        rUser(`${u}-gl`, 100, 150, 96, [['0', c3, .45], ['.5', c2, .16], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${st}
        <circle cx="100" cy="150" r="96" fill="url(#${u}-gl)"/>
        <g transform="rotate(32 100 150)">
          <path d="M100 40 L112 176 L100 194 L88 176 Z" fill="url(#${u}-bl)"/>
          <path d="M100 40 L100 190" stroke="${c4}" stroke-width="1.2" opacity=".6"/>
          <rect x="76" y="190" width="48" height="7" rx="3" fill="${c2}"/>
          <rect x="93" y="197" width="14" height="36" rx="4" fill="${c1}"/>
          <circle cx="100" cy="240" r="6" fill="${c3}"/>
        </g>
        <g transform="rotate(-32 100 150)" opacity=".78">
          <path d="M100 60 L110 176 L100 192 L90 176 Z" fill="url(#${u}-bl)"/>
          <rect x="78" y="190" width="44" height="6" rx="3" fill="${c2}"/>
          <rect x="94" y="196" width="12" height="32" rx="4" fill="${c1}"/>
        </g>
        <path d="M18 150 H70 M130 150 H182" stroke="${c3}" stroke-width="1.2" opacity=".35" stroke-dasharray="2 6"/>
        <g fill="none" stroke="${c3}" stroke-width="1.4" opacity=".4">
          <circle cx="100" cy="150" r="66"/><circle cx="100" cy="150" r="84"/>
        </g>
      `
    };
  };

  /* 琥珀纪元 · 琥珀结晶 */
  ARTS.amber = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let dust = '';
    for (let i = 0; i < 24; i++) dust += `<circle cx="${(20 + r() * 160).toFixed(0)}" cy="${(30 + r() * 240).toFixed(0)}" r="${(0.5 + r() * 1.6).toFixed(1)}" fill="${c4}" opacity="${(0.2 + r() * 0.5).toFixed(2)}"/>`;
    return {
      defs: rUser(`${u}-bg`, 100, 150, 180, [['0', c1], ['.55', c0], ['1', '#0a0503']]) +
        rUser(`${u}-am`, 100, 150, 86, [['0', c4], ['.35', c3], ['.75', c2], ['1', c1]]) +
        lgrad(`${u}-hi`, '0', '0', '1', '1', [['0', '#ffffff', .65], ['1', '#ffffff', 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${dust}
        <circle cx="100" cy="150" r="92" fill="${c2}" opacity=".22"/>
        <path d="M100 62 L150 104 L162 160 L132 222 L100 242 L68 222 L38 160 L50 104 Z" fill="url(#${u}-am)"/>
        <path d="M100 62 L50 104 L74 140 Z" fill="${c4}" opacity=".42"/>
        <path d="M100 62 L150 104 L126 140 Z" fill="${c4}" opacity=".22"/>
        <path d="M74 140 L100 170 L126 140 L100 62 Z" fill="url(#${u}-hi)" opacity=".55"/>
        <path d="M38 160 L74 140 L100 170 L100 242 L68 222 Z" fill="${c0}" opacity=".22"/>
        <path d="M162 160 L126 140 L100 170 L100 242 L132 222 Z" fill="${c0}" opacity=".34"/>
        <g fill="${c0}" opacity=".6"><ellipse cx="100" cy="176" rx="4" ry="7"/><path d="M96 168 l-6 -8 M104 168 l6 -8 M100 166 v-10" stroke="${c0}" stroke-width="1.4" stroke-linecap="round"/></g>
        <circle cx="76" cy="96" r="3" fill="${c4}" opacity=".8"/>
        <g fill="${c4}" opacity=".5"><circle cx="40" cy="228" r="1.4"/><circle cx="164" cy="70" r="1.2"/><circle cx="156" cy="238" r="1.6"/></g>
      `
    };
  };

  /* 墨色黎明 · 水墨远山 */
  ARTS.ink = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-rd`, 136, 86, 60, [['0', c3, .55], ['.5', c3, .2], ['1', c3, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="136" cy="86" r="60" fill="url(#${u}-rd)"/>
        <circle cx="136" cy="86" r="24" fill="${c3}"/>
        <path d="M0 190 L46 120 L78 168 L112 104 L154 176 L182 140 L200 170 L200 300 L0 300 Z" fill="${c4}" opacity=".22"/>
        <path d="M0 216 L40 160 L74 202 L112 146 L150 210 L200 170 L200 300 L0 300 Z" fill="${c2}" opacity=".55"/>
        <path d="M0 250 Q60 214 120 240 T200 226 L200 300 L0 300 Z" fill="${c2}" opacity=".82"/>
        <g stroke="${c0}" stroke-width="1.6" stroke-linecap="round" opacity=".35">
          <path d="M22 92 Q56 86 86 92"/><path d="M40 106 Q70 100 104 106"/><path d="M120 128 Q148 124 176 128"/>
        </g>
        <path d="M154 226 l0 -26 l10 10 l-10 -22" fill="none" stroke="${c0}" stroke-width="1.4" opacity=".6"/>
        <rect x="150" y="232" width="30" height="12" rx="2" fill="${c3}" opacity=".85"/>
        <path d="M28 252 l16 -14 l14 14 M44 238 v22" fill="none" stroke="${c2}" stroke-width="1.4" opacity=".5"/>
      `
    };
  };

  /* 霓虹深潜 · 霓虹网格与潜水员 */
  ARTS.neon = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.5', c1], ['1', c0]]) +
        lgrad(`${u}-fl`, '0', '0', '0', '1', [['0', c2, .85], ['1', c3, .35]]) +
        rUser(`${u}-gl`, 100, 116, 96, [['0', c2, .45], ['.5', c4, .18], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="116" r="96" fill="url(#${u}-gl)"/>
        <circle cx="100" cy="116" r="34" fill="${c0}" stroke="${c3}" stroke-width="2.4"/>
        <circle cx="100" cy="116" r="42" fill="none" stroke="${c2}" stroke-width="1.2" opacity=".5"/>
        <g stroke="${c3}" stroke-width="1.2" opacity=".8">
          <path d="M0 220 H200"/><path d="M0 240 H200"/><path d="M0 262 H200"/><path d="M0 286 H200"/>
          <path d="M100 220 L40 300"/><path d="M100 220 L160 300"/><path d="M100 220 L-20 300"/><path d="M100 220 L220 300"/>
        </g>
        <rect x="0" y="218" width="200" height="2" fill="${c2}"/>
        <g fill="${c1}" stroke="${c2}" stroke-width="1.2">
          <rect x="92" y="140" width="16" height="40" rx="8"/>
          <rect x="90" y="180" width="6" height="30" rx="3" transform="rotate(18 93 180)"/>
          <rect x="104" y="180" width="6" height="30" rx="3" transform="rotate(-18 107 180)"/>
        </g>
        <circle cx="100" cy="134" r="9" fill="${c0}" stroke="${c2}" stroke-width="1.4"/>
        <circle cx="112" cy="112" r="2.4" fill="${c2}"/><circle cx="118" cy="100" r="1.6" fill="${c3}"/>
        <circle cx="80" cy="124" r="1.8" fill="${c3}"/><circle cx="74" cy="108" r="1.2" fill="${c2}"/>
      `
    };
  };

  /* 风起云川 · 层叠山峦与流云 */
  ARTS.peaks = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.5', c1], ['1', c0]]) +
        rUser(`${u}-sun`, 142, 92, 62, [['0', c4], ['.35', c4, .6], ['1', c4, 0]]) +
        lgrad(`${u}-m1`, '0', '0', '0', '1', [['0', c2], ['1', c1]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="142" cy="92" r="62" fill="url(#${u}-sun)"/>
        <circle cx="142" cy="92" r="24" fill="${c4}"/>
        ${puffCloud(14, 80, 0.9, c3, 0.6)}
        <path d="M0 196 L34 140 L58 172 L88 120 L120 176 L150 138 L200 200 L200 300 L0 300 Z" fill="${c1}" opacity=".8"/>
        <path d="M0 226 L42 172 L72 204 L106 154 L142 212 L174 178 L200 214 L200 300 L0 300 Z" fill="url(#${u}-m1)"/>
        <path d="M0 250 Q50 226 100 246 T200 234 L200 300 L0 300 Z" fill="${c0}" opacity=".85"/>
        <g fill="none" stroke="${c3}" stroke-width="1.6" stroke-linecap="round" opacity=".55">
          <path d="M18 206 q20 -8 44 0 t40 0"/><path d="M110 222 q18 -7 38 0 t36 0"/><path d="M36 232 q14 -6 30 0"/>
        </g>
        ${birds(96, 84, 0.9, c3, 0.7)}
        <g fill="${c0}" opacity=".7"><path d="M120 262 l8 -16 l8 16 Z"/><path d="M136 262 l7 -13 l7 13 Z"/><rect x="116" y="262" width="44" height="3" rx="1.5"/></g>
      `
    };
  };

  /* 孤岛电台 · 电台塔与海面 */
  ARTS.radio = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 118, 80, [['0', c3, .5], ['.5', c2, .2], ['1', c2, 0]]) +
        lgrad(`${u}-sea`, '0', '0', '0', '1', [['0', c1], ['1', c0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="118" r="80" fill="url(#${u}-gl)"/>
        <circle cx="148" cy="68" r="20" fill="${c3}" opacity=".9"/>
        <g stroke="${c2}" fill="none" stroke-width="1.6" opacity=".65">
          <path d="M100 92 a16 16 0 0 1 0 0"/><path d="M84 106 a26 26 0 0 1 32 0" opacity=".5"/>
          <path d="M72 118 a42 42 0 0 1 56 0" opacity=".32"/><path d="M60 132 a58 58 0 0 1 80 0" opacity=".2"/>
        </g>
        <g stroke="${c3}" stroke-width="2.4" stroke-linecap="round" fill="none">
          <path d="M100 100 V196"/><path d="M84 196 L100 108 L116 196"/><path d="M88 168 H112 M92 146 H108 M95 126 H105"/>
        </g>
        <circle cx="100" cy="98" r="4" fill="${c4}"/>
        <rect x="0" y="196" width="200" height="104" fill="url(#${u}-sea)"/>
        <g fill="${c0}" opacity=".85"><path d="M14 198 L46 184 L66 198 Z"/><rect x="20" y="198" width="40" height="10" rx="2"/><rect x="36" y="190" width="8" height="8" fill="${c3}" opacity=".8"/></g>
        <g stroke="${c2}" stroke-width="1.3" opacity=".45" fill="none">
          <path d="M20 224 H78"/><path d="M104 234 H166"/><path d="M44 248 H110"/><path d="M126 262 H186"/><path d="M24 272 H76"/>
        </g>
      `
    };
  };

  /* 白昼梦游 · 梦幻云朵与月亮 */
  ARTS.dream = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let dots = '';
    for (let i = 0; i < 20; i++) dots += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(r() * 180).toFixed(0)}" r="${(0.6 + r() * 1.8).toFixed(1)}" fill="${c3}" opacity="${(0.4 + r() * 0.5).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '1', '1', [['0', c0], ['.5', c1], ['1', c4]]) +
        rUser(`${u}-mo`, 136, 84, 70, [['0', c3], ['.4', c2], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${dots}
        <circle cx="136" cy="84" r="70" fill="url(#${u}-mo)"/>
        <circle cx="136" cy="84" r="32" fill="${c3}"/>
        <circle cx="126" cy="76" r="30" fill="${c1}" opacity=".55"/>
        ${puffCloud(6, 150, 1.3, c2, 0.85)}
        ${puffCloud(90, 190, 1.7, c3, 0.7)}
        ${puffCloud(-16, 232, 1.5, c2, 0.6)}
        <path d="M0 268 Q50 250 100 262 T200 252 L200 300 L0 300 Z" fill="${c0}" opacity=".55"/>
        <path d="M56 110 q10 -14 20 0 q10 -14 20 0" fill="none" stroke="${c3}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
      `
    };
  };

  /* 霜降之时 · 冰晶与雪峰 */
  ARTS.frost = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let flake = '';
    for (let i = 0; i < 6; i++) {
      const a = (i * 60) * Math.PI / 180;
      const x = (100 + Math.cos(a) * 42).toFixed(1), y = (112 + Math.sin(a) * 42).toFixed(1);
      flake += `<line x1="100" y1="112" x2="${x}" y2="${y}" stroke="${c3}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<line x1="${(100 + Math.cos(a) * 30).toFixed(1)}" y1="${(112 + Math.sin(a) * 30).toFixed(1)}" x2="${(100 + Math.cos(a + 0.5) * 38).toFixed(1)}" y2="${(112 + Math.sin(a + 0.5) * 38).toFixed(1)}" stroke="${c3}" stroke-width="1.2" stroke-linecap="round"/>`;
    }
    let snow = '';
    for (let i = 0; i < 26; i++) snow += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(r() * 300).toFixed(0)}" r="${(0.5 + r() * 1.5).toFixed(1)}" fill="${c3}" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 112, 80, [['0', c2, .55], ['.5', c4, .2], ['1', c4, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="112" r="80" fill="url(#${u}-gl)"/>
        ${flake}
        <circle cx="100" cy="112" r="8" fill="${c3}"/>
        <path d="M0 230 L38 182 L64 210 L96 166 L130 214 L164 180 L200 226 L200 300 L0 300 Z" fill="${c1}"/>
        <path d="M96 166 L112 188 L100 198 L88 184 Z M38 182 L50 198 L40 204 L30 194 Z M164 180 L176 198 L166 202 L156 192 Z" fill="${c3}" opacity=".8"/>
        <path d="M0 254 Q50 232 100 250 T200 238 L200 300 L0 300 Z" fill="${c0}" opacity=".85"/>
        ${snow}
      `
    };
  };

  /* 夏夜列车 · 夜行列车与月 */
  ARTS.train = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const st = starField(mulberry32(k), 26, 200, 150, 1, '#ffffff');
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-mo`, 152, 70, 60, [['0', c4], ['.4', c3, .5], ['1', c3, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${st}
        <circle cx="152" cy="70" r="60" fill="url(#${u}-mo)"/>
        <circle cx="152" cy="70" r="20" fill="${c3}"/>
        <g fill="${c1}"><path d="M0 190 L40 150 L72 176 L110 140 L150 180 L200 156 L200 300 L0 300 Z"/></g>
        <g>
          <rect x="14" y="186" width="172" height="44" rx="10" fill="${c2}"/>
          <rect x="14" y="186" width="172" height="12" rx="6" fill="${c4}" opacity=".3"/>
          <g fill="${c3}"><rect x="26" y="200" width="22" height="18" rx="3"/><rect x="56" y="200" width="22" height="18" rx="3"/><rect x="86" y="200" width="22" height="18" rx="3"/><rect x="116" y="200" width="22" height="18" rx="3"/><rect x="146" y="200" width="22" height="18" rx="3"/></g>
          <circle cx="42" cy="234" r="8" fill="${c0}"/><circle cx="42" cy="234" r="3" fill="${c2}"/>
          <circle cx="70" cy="234" r="8" fill="${c0}"/><circle cx="70" cy="234" r="3" fill="${c2}"/>
          <circle cx="138" cy="234" r="8" fill="${c0}"/><circle cx="138" cy="234" r="3" fill="${c2}"/>
          <circle cx="166" cy="234" r="8" fill="${c0}"/><circle cx="166" cy="234" r="3" fill="${c2}"/>
        </g>
        <path d="M0 248 H200" stroke="${c2}" stroke-width="2"/>
        <path d="M0 262 H200" stroke="${c2}" stroke-width="1.4" opacity=".5" stroke-dasharray="10 8"/>
        <g stroke="${c3}" stroke-width="1.4" opacity=".4"><path d="M10 276 H60"/><path d="M80 276 H150"/><path d="M170 276 H196"/></g>
      `
    };
  };

  /* 地心回声 · 同心岩层与核心 */
  ARTS.core = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: rUser(`${u}-bg`, 100, 150, 190, [['0', c1], ['.55', c0], ['1', '#080403']]) +
        rUser(`${u}-core`, 100, 150, 74, [['0', c4], ['.3', c3], ['.7', c2], ['1', c2, 0]]) +
        lgrad(`${u}-rk`, '0', '0', '0', '1', [['0', c2], ['1', c0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="150" r="112" fill="none" stroke="${c1}" stroke-width="14" opacity=".7"/>
        <circle cx="100" cy="150" r="92" fill="none" stroke="${c2}" stroke-width="5" opacity=".28" stroke-dasharray="26 12"/>
        <circle cx="100" cy="150" r="74" fill="url(#${u}-core)"/>
        <circle cx="100" cy="150" r="66" fill="none" stroke="${c2}" stroke-width="2" opacity=".55"/>
        <circle cx="100" cy="150" r="40" fill="none" stroke="${c3}" stroke-width="1.6" opacity=".55"/>
        <path d="M100 96 C 124 120 128 142 118 162 C 132 158 136 176 122 194 C 114 206 86 206 78 194 C 64 176 68 158 82 162 C 72 142 76 120 100 96 Z" fill="${c3}" opacity=".85"/>
        <path d="M100 122 C 112 136 114 148 108 160 C 116 160 118 172 110 184 C 104 190 96 190 90 184 C 82 172 84 160 92 160 C 86 148 88 136 100 122 Z" fill="${c4}"/>
        <g stroke="${c2}" stroke-width="1.4" opacity=".4" fill="none">
          <path d="M0 64 L38 80 L62 60 L92 82"/><path d="M112 86 L140 66 L168 84 L200 68"/>
          <path d="M0 236 L34 218 L64 238 L96 220"/><path d="M108 224 L140 240 L172 220 L200 236"/>
        </g>
      `
    };
  };

  /* 拾光旅人 · 提灯与微光 */
  ARTS.light = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let motes = '';
    for (let i = 0; i < 20; i++) motes += `<circle cx="${(20 + r() * 160).toFixed(0)}" cy="${(40 + r() * 200).toFixed(0)}" r="${(0.6 + r() * 1.8).toFixed(1)}" fill="${c3}" opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.6', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 140, 96, [['0', c3, .65], ['.35', c2, .3], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="140" r="96" fill="url(#${u}-gl)"/>
        <path d="M0 248 Q56 222 112 242 T200 230 L200 300 L0 300 Z" fill="${c4}" opacity=".22"/>
        <g>
          <path d="M100 96 v14" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M84 110 h32 l-5 -8 h-22 Z" fill="${c2}"/>
          <rect x="82" y="110" width="36" height="58" rx="8" fill="${c3}" opacity=".92"/>
          <rect x="82" y="110" width="36" height="58" rx="8" fill="none" stroke="${c2}" stroke-width="2.4"/>
          <path d="M100 110 V168 M82 139 H118" stroke="${c2}" stroke-width="1.6" opacity=".6"/>
          <path d="M94 152 q6 -18 12 0 q-6 10 -12 0 Z" fill="${c0}" opacity=".65"/>
          <rect x="86" y="168" width="28" height="7" rx="3" fill="${c2}"/>
        </g>
        <g fill="${c1}" opacity=".9">
          <circle cx="66" cy="226" r="7"/><path d="M66 233 v14" stroke="${c1}" stroke-width="4" stroke-linecap="round"/>
        </g>
        <g stroke="${c2}" stroke-width="1.2" opacity=".35" fill="none"><path d="M34 250 q8 -12 16 0"/><path d="M148 244 q8 -12 16 0"/><path d="M116 252 q8 -12 16 0"/></g>
        ${motes}
      `
    };
  };

  /* 纸上王国 · 纸船与折纸山 */
  ARTS.paper = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.6', c1], ['1', c0]]) +
        lgrad(`${u}-sea`, '0', '0', '0', '1', [['0', c3, .55], ['1', c3, .15]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <path d="M0 150 L34 118 L58 140 L92 96 L128 138 L160 112 L200 148 L200 300 L0 300 Z" fill="${c1}"/>
        <path d="M0 150 L34 118 L34 150 Z M58 140 L92 96 L92 140 Z M128 138 L160 112 L160 138 Z" fill="${c0}" opacity=".55"/>
        <circle cx="152" cy="66" r="20" fill="${c2}"/>
        <rect x="0" y="186" width="200" height="114" fill="url(#${u}-sea)"/>
        <g>
          <path d="M56 206 L142 206 L124 232 L74 232 Z" fill="${c2}"/>
          <path d="M100 170 L128 206 H72 Z" fill="${c0}"/>
          <path d="M100 170 L100 206 H72 Z" fill="${c1}" opacity=".65"/>
          <path d="M100 184 L100 206" stroke="${c2}" stroke-width="1.4" opacity=".5"/>
        </g>
        <g stroke="${c2}" stroke-width="1.6" opacity=".5" fill="none" stroke-linecap="round">
          <path d="M30 244 q12 -6 24 0 t24 0"/><path d="M118 246 q12 -6 24 0 t24 0"/><path d="M60 260 q12 -6 24 0 t24 0"/>
        </g>
        <path d="M0 276 H200" stroke="${c3}" stroke-width="1.2" opacity=".35" stroke-dasharray="4 6"/>
        ${birds(40, 74, 0.9, c4, 0.6)}
      `
    };
  };

  /* 灰烬信标 · 烽火塔与灰烬 */
  ARTS.ash = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let ash = '';
    for (let i = 0; i < 34; i++) ash += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(r() * 240).toFixed(0)}" r="${(0.5 + r() * 1.7).toFixed(1)}" fill="${i % 3 ? c4 : c3}" opacity="${(0.25 + r() * 0.55).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.6', c1], ['1', c0]]) +
        rUser(`${u}-fire`, 100, 96, 76, [['0', c3, .8], ['.35', c2, .45], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${ash}
        <circle cx="100" cy="96" r="76" fill="url(#${u}-fire)"/>
        <path d="M88 118 C 82 96 94 86 94 70 C 102 80 104 72 104 58 C 116 76 118 92 114 106 C 120 100 124 108 122 118 Z" fill="${c3}"/>
        <path d="M94 118 C 92 104 100 98 102 88 C 108 98 110 108 108 118 Z" fill="${c2}"/>
        <g fill="${c1}">
          <path d="M78 126 H122 L130 168 H70 Z"/>
          <rect x="74" y="168" width="52" height="10" rx="2"/>
          <rect x="66" y="178" width="68" height="10" rx="2"/>
        </g>
        <g fill="${c0}"><rect x="90" y="142" width="8" height="14" rx="2"/><rect x="104" y="142" width="8" height="14" rx="2"/></g>
        <path d="M0 232 L40 210 L84 228 L128 204 L200 230 L200 300 L0 300 Z" fill="${c0}" opacity=".9"/>
        <g stroke="${c4}" stroke-width="1.2" opacity=".35" fill="none"><path d="M10 250 H60"/><path d="M140 258 H190"/><path d="M70 270 H130"/></g>
      `
    };
  };

  /* 云上牧场 · 云朵与牧场 */
  ARTS.cloud = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c2]]) +
        rUser(`${u}-sun`, 152, 76, 66, [['0', c3], ['.4', c3, .6], ['1', c3, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="152" cy="76" r="66" fill="url(#${u}-sun)"/>
        <circle cx="152" cy="76" r="22" fill="${c3}"/>
        ${puffCloud(10, 84, 1.1, c2, 0.9)}
        ${puffCloud(108, 54, 0.8, c2, 0.65)}
        <path d="M0 240 Q60 190 120 220 T200 200 L200 300 L0 300 Z" fill="${c4}"/>
        <path d="M0 264 Q60 226 120 248 T200 236 L200 300 L0 300 Z" fill="${c0}" opacity=".55"/>
        <g>
          <rect x="60" y="182" width="44" height="34" fill="${c3}" opacity=".92"/>
          <path d="M54 182 L82 160 L110 182 Z" fill="${c4}"/>
          <rect x="78" y="196" width="12" height="20" rx="2" fill="${c0}"/>
          <rect x="88" y="168" width="8" height="14" fill="${c0}" opacity=".6"/>
        </g>
        <g stroke="${c3}" stroke-width="2" opacity=".85" fill="none" stroke-linecap="round"><path d="M126 214 V230 M140 212 V228 M154 214 V230"/><path d="M126 220 H154"/></g>
        ${puffCloud(120, 250, 1.2, c2, 0.55)}
      `
    };
  };

  /* 深海邮差 · 鲸与气泡 */
  ARTS.deep = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let bubbles = '';
    for (let i = 0; i < 20; i++) bubbles += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(30 + r() * 250).toFixed(0)}" r="${(1 + r() * 3.4).toFixed(1)}" fill="none" stroke="${c3}" stroke-width="0.9" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c2], ['.4', c1], ['1', c0]]) +
        rUser(`${u}-ray`, 100, 0, 170, [['0', c3, .4], ['.5', c3, .12], ['1', c3, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="0" r="170" fill="url(#${u}-ray)"/>
        <g opacity=".18" stroke="${c3}" stroke-width="1"><path d="M60 0 L20 300"/><path d="M100 0 L80 300"/><path d="M140 0 L180 300"/></g>
        <g>
          <path d="M34 176 C 54 140 112 134 142 162 C 152 172 152 184 140 190 C 110 206 60 204 34 176 Z" fill="${c2}"/>
          <path d="M34 176 C 20 168 12 152 10 140 C 24 148 34 152 44 160 Z" fill="${c2}"/>
          <path d="M56 188 C 80 198 112 196 132 186" fill="none" stroke="${c3}" stroke-width="2" opacity=".5"/>
          <circle cx="126" cy="166" r="2.6" fill="${c0}"/>
          <path d="M96 188 q6 12 14 18" fill="none" stroke="${c2}" stroke-width="3" stroke-linecap="round"/>
        </g>
        <g fill="${c1}" opacity=".8"><path d="M18 236 q14 -10 28 0 q14 -10 28 0" fill="none" stroke="${c3}" stroke-width="1.6" stroke-linecap="round"/><path d="M130 232 q14 -10 28 0 q14 -10 28 0" fill="none" stroke="${c3}" stroke-width="1.6" stroke-linecap="round"/></g>
        ${bubbles}
        <rect x="142" y="120" width="22" height="16" rx="2" fill="${c4}" opacity=".85" transform="rotate(-8 153 128)"/>
        <path d="M146 124 l14 8 M160 122 l-14 10" stroke="${c1}" stroke-width="1.1" opacity=".6"/>
      `
    };
  };

  /* 午夜修理工 · 车库与灯 */
  ARTS.garage = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.6', c1], ['1', c0]]) +
        rUser(`${u}-lamp`, 100, 84, 90, [['0', c3, .75], ['.4', c2, .32], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="84" r="90" fill="url(#${u}-lamp)"/>
        <path d="M100 60 V74" stroke="${c4}" stroke-width="2.4"/>
        <path d="M84 74 H116 L122 90 H78 Z" fill="${c2}"/>
        <rect x="88" y="86" width="24" height="6" rx="2" fill="${c3}"/>
        <g fill="none" stroke="${c2}" stroke-width="1.6" opacity=".45"><path d="M72 96 L44 200"/><path d="M128 96 L156 200"/></g>
        <rect x="30" y="120" width="140" height="130" rx="8" fill="${c1}" stroke="${c4}" stroke-width="1.4" stroke-opacity=".3"/>
        <g stroke="${c2}" stroke-width="1.2" opacity=".4"><path d="M30 144 H170"/><path d="M30 168 H170"/><path d="M30 192 H170"/><path d="M30 216 H170"/></g>
        <rect x="30" y="120" width="140" height="26" fill="${c0}" opacity=".6"/>
        <g fill="${c2}">
          <rect x="58" y="196" width="10" height="40" rx="3"/>
          <path d="M52 196 h22 l-4 -10 h-14 Z"/>
        </g>
        <g fill="${c4}" opacity=".85"><circle cx="120" cy="222" r="14" fill="none" stroke="${c4}" stroke-width="5"/><circle cx="120" cy="222" r="3" fill="${c4}"/></g>
        <rect x="0" y="250" width="200" height="50" fill="${c0}" opacity=".85"/>
        <path d="M0 250 H200" stroke="${c4}" stroke-width="1.2" opacity=".25"/>
      `
    };
  };

  /* 幻境物语 · 浮空城堡 */
  ARTS.fantasy = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const st = starField(mulberry32(k), 34, 200, 200, 1.2, '#ffffff');
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-mo`, 100, 96, 74, [['0', c4], ['.35', c3], ['1', c3, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${st}
        <circle cx="100" cy="96" r="74" fill="url(#${u}-mo)"/>
        <circle cx="100" cy="96" r="32" fill="${c4}" opacity=".9"/>
        <g fill="${c1}">
          <path d="M40 208 L72 176 L96 202 L124 164 L160 206 L160 218 L40 218 Z"/>
          <rect x="62" y="146" width="22" height="46" rx="3"/>
          <path d="M58 146 L73 118 L88 146 Z" fill="${c2}"/>
          <rect x="104" y="132" width="26" height="60" rx="3"/>
          <path d="M100 132 L117 98 L134 132 Z" fill="${c2}"/>
          <rect x="110" y="88" width="3" height="14" fill="${c3}"/><path d="M113 88 L126 92 L113 96 Z" fill="${c3}"/>
        </g>
        <g fill="${c3}"><rect x="68" y="158" width="8" height="12" rx="2"/><rect x="112" y="146" width="9" height="14" rx="2"/><rect x="112" y="168" width="9" height="14" rx="2"/></g>
        <g fill="${c2}" opacity=".55"><path d="M26 250 L42 232 L58 250 Z"/><path d="M142 244 L160 224 L178 244 Z"/></g>
        <g fill="${c2}" opacity=".5"><path d="M44 76 l6 -10 l6 10 l-6 10 Z"/><path d="M156 150 l5 -8 l5 8 l-5 8 Z"/><path d="M22 160 l4 -7 l4 7 l-4 7 Z"/></g>
      `
    };
  };

  /* 机神纪元 · 神装机甲剪影 */
  ARTS.godframe = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 130, 96, [['0', c3, .55], ['.45', c2, .25], ['1', c2, 0]]) +
        lgrad(`${u}-body`, '0', '0', '0', '1', [['0', c2], ['1', c0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="130" r="96" fill="url(#${u}-gl)"/>
        <circle cx="100" cy="130" r="70" fill="none" stroke="${c3}" stroke-width="2" opacity=".55"/>
        <circle cx="100" cy="130" r="82" fill="none" stroke="${c3}" stroke-width="1" opacity=".3" stroke-dasharray="4 7"/>
        <g fill="${c1}" stroke="${c3}" stroke-width="1.2" stroke-opacity=".55">
          <path d="M100 74 L114 88 L110 110 L90 110 L86 88 Z"/>
          <path d="M70 116 L130 116 L142 158 L122 186 L78 186 L58 158 Z"/>
          <path d="M58 124 L30 142 L38 176 L62 166 Z"/>
          <path d="M142 124 L170 142 L162 176 L138 166 Z"/>
        </g>
        <path d="M82 94 L118 94 L112 102 L88 102 Z" fill="${c3}"/>
        <circle cx="100" cy="146" r="12" fill="${c0}" stroke="${c3}" stroke-width="2"/>
        <circle cx="100" cy="146" r="5" fill="${c4}"/>
        <path d="M78 186 L88 230 L100 214 L112 230 L122 186 Z" fill="${c2}"/>
        <path d="M86 64 L100 36 L114 64" fill="none" stroke="${c3}" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="100" cy="34" r="4" fill="${c4}"/>
      `
    };
  };

  /* 星屑牧场 · 粉彩山丘 */
  ARTS.pastel = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const st = starField(mulberry32(k), 30, 200, 150, 1.4, c3);
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-mo`, 100, 82, 72, [['0', c3], ['.4', c2], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${st}
        <circle cx="100" cy="82" r="72" fill="url(#${u}-mo)"/>
        <circle cx="100" cy="82" r="28" fill="${c3}"/>
        <circle cx="90" cy="74" r="26" fill="${c1}" opacity=".55"/>
        <path d="M0 208 Q50 170 100 200 T200 186 L200 300 L0 300 Z" fill="${c4}" opacity=".8"/>
        <path d="M0 236 Q60 200 120 228 T200 214 L200 300 L0 300 Z" fill="${c1}"/>
        <path d="M0 268 Q50 246 100 262 T200 252 L200 300 L0 300 Z" fill="${c0}" opacity=".7"/>
        <g fill="${c3}" opacity=".9"><circle cx="146" cy="206" r="3"/><circle cx="156" cy="198" r="2.4"/><circle cx="52" cy="216" r="2.6"/></g>
        <g fill="${c2}" opacity=".85"><path d="M64 196 l8 -16 l8 16 Z"/><rect x="66" y="196" width="12" height="10" fill="${c4}"/></g>
      `
    };
  };

  /* 龙脉编年 · 龙形曲线 */
  ARTS.dragon = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-sun`, 152, 76, 66, [['0', c3], ['.35', c3, .6], ['1', c3, 0]]) +
        lgrad(`${u}-dr`, '0', '0', '1', '1', [['0', c2], ['.6', c3], ['1', c4]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="152" cy="76" r="66" fill="url(#${u}-sun)"/>
        <circle cx="152" cy="76" r="22" fill="${c3}"/>
        <path d="M16 240 C 48 208 44 176 76 156 C 104 138 104 112 132 100 C 150 92 166 98 174 112 C 156 108 146 118 144 132 C 142 156 118 162 104 184 C 88 208 72 236 36 252 C 30 246 22 244 16 240 Z" fill="url(#${u}-dr)"/>
        <path d="M170 108 C 178 104 186 104 190 108 M170 112 C 178 116 182 122 182 128" stroke="${c3}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        <g fill="${c0}" opacity=".55"><circle cx="152" cy="104" r="2"/><path d="M118 142 q10 10 4 24" fill="none" stroke="${c0}" stroke-width="1.2"/></g>
        <path d="M0 258 Q50 236 100 252 T200 240 L200 300 L0 300 Z" fill="${c0}" opacity=".85"/>
        <g fill="${c4}" opacity=".7"><circle cx="36" cy="222" r="1.4"/><circle cx="62" cy="196" r="1.2"/><circle cx="88" cy="166" r="1.4"/><circle cx="116" cy="128" r="1.2"/></g>
      `
    };
  };

  /* 像素勇者传 · 像素方块 */
  ARTS.pixel = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const px = (x, y, w, h, f, o) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${o != null ? ` opacity="${o}"` : ''}/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.6', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 150, 110, [['0', c2, .35], ['.5', c3, .12], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="150" r="110" fill="url(#${u}-gl)"/>
        ${px(28, 240, 144, 12, c1)}${px(44, 228, 112, 12, c2, .5)}
        <g>
          ${px(88, 96, 24, 12, c3)}${px(80, 108, 40, 12, c3)}${px(76, 120, 48, 12, c4)}${px(80, 132, 12, 12, c0)}${px(108, 132, 12, 12, c0)}${px(84, 144, 32, 12, c3)}
          ${px(72, 156, 56, 36, c2)}${px(88, 164, 24, 12, c4)}${px(64, 168, 12, 24, c2)}${px(124, 168, 12, 24, c2)}
          ${px(80, 192, 16, 12, c1)}${px(104, 192, 16, 12, c1)}${px(76, 204, 16, 12, c0)}${px(108, 204, 16, 12, c0)}
          ${px(136, 132, 8, 72, c4)}${px(128, 132, 24, 8, c3)}${px(132, 196, 16, 8, c3)}
        </g>
        <g opacity=".7">${px(24, 48, 6, 6, c4)}${px(160, 60, 6, 6, c3)}${px(40, 100, 5, 5, c3)}${px(170, 140, 5, 5, c4)}${px(30, 180, 4, 4, c4)}${px(168, 210, 4, 4, c3)}</g>
        <path d="M0 252 H200" stroke="${c3}" stroke-width="2" opacity=".4" stroke-dasharray="8 8"/>
      `
    };
  };

  /* 潮汐物语 · 月与潮汐 */
  ARTS.tide = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.5', c1], ['1', c0]]) +
        rUser(`${u}-mo`, 100, 90, 76, [['0', c3], ['.4', c3, .55], ['1', c3, 0]]) +
        lgrad(`${u}-w1`, '0', '0', '0', '1', [['0', c2], ['1', c1]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="90" r="76" fill="url(#${u}-mo)"/>
        <circle cx="100" cy="90" r="30" fill="${c3}"/>
        <path d="M0 180 Q25 160 50 180 T100 180 T150 180 T200 180 L200 300 L0 300 Z" fill="${c1}"/>
        <path d="M0 204 Q25 184 50 204 T100 204 T150 204 T200 204 L200 300 L0 300 Z" fill="url(#${u}-w1)"/>
        <path d="M0 232 Q25 212 50 232 T100 232 T150 232 T200 232 L200 300 L0 300 Z" fill="${c2}" opacity=".75"/>
        <path d="M0 262 Q25 244 50 262 T100 262 T150 262 T200 262 L200 300 L0 300 Z" fill="${c0}" opacity=".8"/>
        <g fill="none" stroke="${c3}" stroke-width="1.4" opacity=".5" stroke-linecap="round">
          <path d="M20 196 q12 -8 24 0"/><path d="M118 214 q12 -8 24 0"/><path d="M62 246 q12 -8 24 0"/><path d="M140 262 q12 -8 24 0"/>
        </g>
        <g fill="${c3}" opacity=".75"><circle cx="150" cy="66" r="1.6"/><circle cx="48" cy="72" r="1.3"/><circle cx="166" cy="120" r="1.2"/></g>
        <path d="M74 150 q10 -12 22 0 q10 -12 22 0" fill="none" stroke="${c4}" stroke-width="2" stroke-linecap="round" opacity=".75"/>
      `
    };
  };

  /* 月下棋士 · 月与棋盘 */
  ARTS.moon = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const st = starField(mulberry32(k), 24, 200, 140, 1, '#ffffff');
    let board = '';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      if ((i + j) % 2 === 0) board += `<rect x="${54 + i * 19}" y="${188 + j * 19}" width="19" height="19" fill="${c3}" opacity=".9"/>`;
    }
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-mo`, 100, 84, 76, [['0', c3], ['.4', c2], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${st}
        <circle cx="100" cy="84" r="76" fill="url(#${u}-mo)"/>
        <circle cx="100" cy="84" r="34" fill="${c3}"/>
        <circle cx="90" cy="76" r="28" fill="${c1}" opacity=".5"/>
        <g transform="rotate(-10 100 240)">
          <rect x="48" y="182" width="104" height="104" rx="4" fill="${c0}" opacity=".85"/>
          ${board}
          <rect x="48" y="182" width="104" height="104" rx="4" fill="none" stroke="${c2}" stroke-width="1.6"/>
          <circle cx="86.5" cy="220.5" r="9" fill="${c2}"/>
          <circle cx="124.5" cy="258.5" r="9" fill="${c4}"/>
          <circle cx="105.5" cy="239.5" r="9" fill="${c3}" opacity=".95"/>
        </g>
        <g fill="${c4}" opacity=".6"><circle cx="40" cy="150" r="1.4"/><circle cx="160" cy="140" r="1.2"/><circle cx="30" cy="86" r="1"/></g>
      `
    };
  };

  /* 森林合唱 · 松林与萤火 */
  ARTS.forest = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let flies = '';
    for (let i = 0; i < 26; i++) flies += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(60 + r() * 200).toFixed(0)}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="${c3}" opacity="${(0.3 + r() * 0.65).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 150, 100, [['0', c3, .28], ['.5', c2, .12], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="150" r="100" fill="url(#${u}-gl)"/>
        <g opacity=".55">${pine(28, 240, 110, c1)}${pine(58, 240, 86, c1)}${pine(172, 240, 120, c1)}${pine(144, 240, 92, c1)}</g>
        <g>${pine(44, 248, 150, c2)}${pine(96, 248, 190, c2)}${pine(150, 248, 138, c2)}${pine(186, 248, 104, c2)}</g>
        <path d="M0 248 H200 V300 H0 Z" fill="${c0}"/>
        <g fill="${c3}" opacity=".85"><path d="M40 248 l6 -12 l6 12 Z"/><path d="M156 248 l5 -10 l5 10 Z"/></g>
        ${flies}
      `
    };
  };

  /* 铁轨小镇 · 小镇与铁轨 */
  ARTS.town = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let stars = '';
    for (let i = 0; i < 20; i++) stars += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(r() * 90).toFixed(0)}" r="${(0.5 + r() * 1.2).toFixed(1)}" fill="${c3}" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.6', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 140, 100, [['0', c3, .35], ['.5', c2, .15], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${stars}
        <circle cx="100" cy="140" r="100" fill="url(#${u}-gl)"/>
        <g fill="${c4}">
          <path d="M22 168 L38 146 L54 168 Z"/><rect x="26" y="168" width="24" height="40"/>
          <path d="M60 176 L78 152 L96 176 Z"/><rect x="64" y="176" width="28" height="34"/>
          <path d="M108 166 L126 140 L144 166 Z"/><rect x="112" y="166" width="28" height="44"/>
          <path d="M150 178 L164 160 L178 178 Z"/><rect x="154" y="178" width="20" height="32"/>
        </g>
        <g fill="${c3}">
          <rect x="32" y="178" width="8" height="10"/><rect x="74" y="186" width="8" height="10"/><rect x="122" y="176" width="8" height="10"/><rect x="160" y="186" width="8" height="10"/>
        </g>
        <g>
          <rect x="130" y="110" width="4" height="60" fill="${c4}"/>
          <path d="M134 110 L158 116 L134 124 Z" fill="${c2}"/>
          <circle cx="132" cy="108" r="4" fill="${c3}"/>
        </g>
        <rect x="0" y="210" width="200" height="90" fill="${c0}" opacity=".85"/>
        <g stroke="${c2}" stroke-width="2" opacity=".55"><path d="M0 236 H200"/><path d="M0 246 H200"/></g>
        <g stroke="${c3}" stroke-width="3" opacity=".4">${Array.from({ length: 9 }, (_, i) => `<path d="M${10 + i * 24} 232 V250"/>`).join('')}</g>
      `
    };
  };

  /* 旧日回廊 · 拱廊透视 */
  ARTS.corridor = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c1], ['.5', c0], ['1', c4]]) +
        rUser(`${u}-lt`, 100, 160, 70, [['0', c3, .75], ['.4', c3, .25], ['1', c3, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="160" r="70" fill="url(#${u}-lt)"/>
        <g fill="${c1}" stroke="${c2}" stroke-width="1.4" stroke-opacity=".4">
          <path d="M0 300 V60 Q100 -20 200 60 V300 H168 V96 Q100 40 32 96 V300 Z" opacity=".95"/>
          <path d="M32 300 V96 Q100 40 168 96 V300 H146 V118 Q100 76 54 118 V300 Z" fill="${c0}"/>
          <path d="M54 300 V118 Q100 76 146 118 V300 H130 V138 Q100 108 70 138 V300 Z" fill="${c1}" opacity=".7"/>
        </g>
        <path d="M100 108 L100 300 L140 300 L100 200 L60 300 L100 300" fill="none" stroke="${c2}" stroke-width="1" opacity=".3"/>
        <ellipse cx="100" cy="300" rx="60" ry="22" fill="${c0}" opacity=".7"/>
        <g fill="${c3}" opacity=".85"><rect x="92" y="148" width="16" height="22" rx="3"/><circle cx="100" cy="146" r="6"/></g>
        <circle cx="100" cy="160" r="34" fill="none" stroke="${c3}" stroke-width="1" opacity=".35"/>
        <g fill="${c2}" opacity=".55"><circle cx="36" cy="64" r="2"/><circle cx="164" cy="64" r="2"/></g>
      `
    };
  };

  /* 雨夜书店 · 雨窗与暖灯 */
  ARTS.rain = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-warm`, 100, 150, 96, [['0', c3, .65], ['.4', c2, .35], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="150" r="96" fill="url(#${u}-warm)"/>
        <rect x="34" y="88" width="132" height="132" rx="8" fill="${c1}" stroke="${c2}" stroke-width="2"/>
        <rect x="42" y="96" width="116" height="116" rx="4" fill="${c2}" opacity=".28"/>
        <g fill="${c3}">
          <rect x="56" y="168" width="90" height="10" rx="2"/>
          <rect x="64" y="152" width="10" height="16"/><rect x="78" y="148" width="8" height="20"/><rect x="90" y="154" width="12" height="14"/><rect x="106" y="146" width="9" height="22"/><rect x="120" y="152" width="12" height="16"/>
        </g>
        <g fill="${c0}" opacity=".85"><path d="M56 178 h90 v30 h-90 Z"/></g>
        <path d="M100 96 V212 M42 154 H158" stroke="${c2}" stroke-width="2" opacity=".7"/>
        <g fill="${c3}" opacity=".8"><circle cx="70" cy="196" r="3"/><circle cx="130" cy="196" r="3"/></g>
        ${rainLines(mulberry32(k + 7), 46, 0, 200, 0, 260, c3, 0.4)}
        <path d="M0 256 H200" stroke="${c2}" stroke-width="1.4" opacity=".45"/>
        <path d="M60 256 v14 M140 256 v14" stroke="${c2}" stroke-width="3" opacity=".5"/>
      `
    };
  };

  /* 北境哨站 · 雪原与极光 */
  ARTS.snow = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let snow = '';
    for (let i = 0; i < 40; i++) snow += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(r() * 300).toFixed(0)}" r="${(0.5 + r() * 1.6).toFixed(1)}" fill="${c3}" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        lgrad(`${u}-au`, '0', '0', '1', '0', [['0', c4, 0], ['.4', c4, .55], ['1', c4, 0]]) +
        lgrad(`${u}-au2`, '0', '0', '1', '0', [['0', c2, 0], ['.5', c2, .45], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <path d="M-10 70 Q50 40 110 62 T210 46 L210 96 Q140 108 70 88 T-10 108 Z" fill="url(#${u}-au)"/>
        <path d="M-10 92 Q60 66 120 84 T210 72 L210 112 Q150 120 80 104 T-10 120 Z" fill="url(#${u}-au2)" opacity=".7"/>
        <path d="M0 208 L40 176 L70 200 L104 158 L138 204 L170 178 L200 206 L200 300 L0 300 Z" fill="${c1}"/>
        <path d="M104 158 L116 180 L104 190 L92 178 Z M40 176 L52 190 L42 196 L32 188 Z" fill="${c3}" opacity=".85"/>
        <path d="M0 240 Q60 216 120 236 T200 226 L200 300 L0 300 Z" fill="${c3}" opacity=".22"/>
        <g>
          <rect x="74" y="176" width="52" height="34" rx="3" fill="${c0}"/>
          <path d="M68 176 L100 158 L132 176 Z" fill="${c2}"/>
          <rect x="96" y="188" width="8" height="22" fill="${c4}" opacity=".8"/>
          <rect x="80" y="186" width="8" height="8" fill="${c4}" opacity=".6"/>
          <rect x="112" y="186" width="8" height="8" fill="${c4}" opacity=".6"/>
          <rect x="124" y="160" width="3" height="34" fill="${c2}"/>
          <path d="M127 160 L144 165 L127 170 Z" fill="${c4}" opacity=".8"/>
        </g>
        ${snow}
      `
    };
  };

  /* 微光花园 · 花朵与微光 */
  ARTS.garden = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let flowers = '';
    for (let i = 0; i < 9; i++) {
      const x = 20 + r() * 160, y = 150 + r() * 100, s = 0.6 + r() * 0.6;
      const col = i % 2 ? c2 : c3;
      flowers += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})">` +
        `<path d="M0 0 V34" stroke="${c3}" stroke-width="2" stroke-linecap="round" opacity=".7"/>` +
        `<circle cx="0" cy="-6" r="6" fill="${col}" opacity=".9"/><circle cx="-8" cy="0" r="6" fill="${col}" opacity=".8"/><circle cx="8" cy="0" r="6" fill="${col}" opacity=".8"/>` +
        `<circle cx="0" cy="2" r="6" fill="${col}" opacity=".85"/><circle cx="0" cy="-2" r="3" fill="${c4}"/></g>`;
    }
    let glow = '';
    for (let i = 0; i < 22; i++) glow += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(40 + r() * 220).toFixed(0)}" r="${(0.6 + r() * 1.8).toFixed(1)}" fill="${c4}" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 170, 110, [['0', c2, .35], ['.5', c3, .15], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="170" r="110" fill="url(#${u}-gl)"/>
        <path d="M0 250 Q50 230 100 244 T200 234 L200 300 L0 300 Z" fill="${c1}"/>
        <path d="M0 268 Q60 252 120 264 T200 256 L200 300 L0 300 Z" fill="${c0}" opacity=".7"/>
        ${flowers}
        ${glow}
        <path d="M156 96 q8 -14 16 0 q8 -14 16 0" fill="none" stroke="${c3}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
      `
    };
  };

  /* 钟楼谜影 · 钟面与塔楼 */
  ARTS.clock = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    let ticks = '';
    for (let i = 0; i < 12; i++) {
      const a = (i * 30) * Math.PI / 180;
      const x1 = (100 + Math.cos(a) * 32).toFixed(1), y1 = (118 + Math.sin(a) * 32).toFixed(1);
      const x2 = (100 + Math.cos(a) * 38).toFixed(1), y2 = (118 + Math.sin(a) * 38).toFixed(1);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c2}" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 118, 92, [['0', c3, .45], ['.5', c2, .16], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="118" r="92" fill="url(#${u}-gl)"/>
        <g fill="${c1}">
          <path d="M66 220 L100 62 L134 220 Z"/>
          <rect x="58" y="220" width="84" height="56" rx="4"/>
          <path d="M74 220 L100 74 L126 220 Z" fill="${c0}" opacity=".5"/>
        </g>
        <circle cx="100" cy="118" r="44" fill="${c0}" stroke="${c2}" stroke-width="3"/>
        <circle cx="100" cy="118" r="38" fill="${c4}" opacity=".12"/>
        ${ticks}
        <path d="M100 118 L100 88 M100 118 L122 128" stroke="${c2}" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="100" cy="118" r="4" fill="${c2}"/>
        <rect x="84" y="240" width="32" height="26" rx="4" fill="${c0}" stroke="${c2}" stroke-width="1.4" stroke-opacity=".4"/>
        <path d="M0 276 H200 V300 H0 Z" fill="${c0}"/>
        <g fill="${c3}" opacity=".75"><circle cx="40" cy="54" r="1.4"/><circle cx="162" cy="70" r="1.2"/><circle cx="28" cy="170" r="1"/></g>
      `
    };
  };

  /* 沙海商路 · 沙丘与驼队 */
  ARTS.dune = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const st = starField(mulberry32(k), 24, 200, 130, 1, '#ffffff');
    return {
      defs: lgrad(`${u}-bg`, '0', '0', '0', '1', [['0', c0], ['.55', c1], ['1', c0]]) +
        rUser(`${u}-mo`, 146, 70, 62, [['0', c3], ['.4', c2], ['1', c2, 0]]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        ${st}
        <circle cx="146" cy="70" r="62" fill="url(#${u}-mo)"/>
        <circle cx="146" cy="70" r="24" fill="${c3}"/>
        <path d="M0 196 Q50 150 100 184 T200 170 L200 300 L0 300 Z" fill="${c4}"/>
        <path d="M0 226 Q60 186 120 216 T200 200 L200 300 L0 300 Z" fill="${c1}" opacity=".9"/>
        <path d="M0 258 Q50 234 100 250 T200 240 L200 300 L0 300 Z" fill="${c2}" opacity=".85"/>
        <path d="M0 226 Q60 186 120 216 T200 200" fill="none" stroke="${c3}" stroke-width="1.6" opacity=".55"/>
        ${camel(52, 196, 0.9, c0)}${camel(76, 192, 0.8, c0)}${camel(96, 196, 0.72, c0)}
        <g fill="${c0}" opacity=".6"><circle cx="30" cy="240" r="1.4"/><circle cx="160" cy="250" r="1.2"/><circle cx="120" cy="270" r="1"/></g>
      `
    };
  };

  /* 星火厨房 · 火焰与平底锅 */
  ARTS.kitchen = (p, k, u) => {
    const [c0, c1, c2, c3, c4] = p;
    const r = mulberry32(k);
    let sparks = '';
    for (let i = 0; i < 22; i++) {
      const x = (60 + r() * 90).toFixed(0), y = (60 + r() * 130).toFixed(0), rr = (0.6 + r() * 1.8).toFixed(1);
      sparks += `<circle cx="${x}" cy="${y}" r="${rr}" fill="${i % 3 ? c2 : c3}" opacity="${(0.35 + r() * 0.6).toFixed(2)}"/>`;
    }
    return {
      defs: rUser(`${u}-bg`, 100, 140, 220, [['0', '#8a2420'], ['.5', c1], ['1', c0]]) +
        rUser(`${u}-gl`, 100, 140, 96, [['0', c3, .45], ['.5', c2, .2], ['1', c2, 0]]) +
        lgrad(`${u}-fl`, '0', '0', '0', '1', [['0', c3], ['.45', c2], ['1', c4]]) +
        rUser(`${u}-hg`, 100, 152, 64, [['0', c2, .65], ['.5', c2, .25], ['1', c2, 0]]) +
        lgrad(`${u}-pn`, '0', '0', '0', '1', [['0', '#3a1a18'], ['1', '#160808']]),
      body: `
        <rect width="200" height="300" fill="url(#${u}-bg)"/>
        <circle cx="100" cy="140" r="96" fill="url(#${u}-gl)"/>
        <g opacity=".85">
          <ellipse cx="40" cy="46" rx="4.5" ry="4.5" fill="${c4}"/><ellipse cx="140" cy="64" rx="4" ry="4" fill="${c4}"/>
          <ellipse cx="168" cy="112" rx="3.6" ry="3.6" fill="${c4}"/><ellipse cx="24" cy="128" rx="3" ry="3" fill="${c4}" opacity=".7"/>
          <ellipse cx="104" cy="32" rx="3" ry="3" fill="${c4}" opacity=".6"/>
        </g>
        <ellipse cx="100" cy="152" rx="64" ry="58" fill="url(#${u}-hg)"/>
        <g transform="rotate(-10 100 196)">
          <path d="M66 196 C 58 162 76 146 78 116 C 90 134 96 120 94 92 C 110 112 114 130 112 152 C 122 144 128 156 126 172 C 134 170 136 184 128 196 Z" fill="url(#${u}-fl)"/>
          <path d="M78 194 C 74 172 86 160 88 140 C 96 150 100 140 100 122 C 110 138 114 152 112 166 C 120 162 122 180 116 194 Z" fill="${c2}"/>
          <path d="M88 194 C 86 180 94 172 96 160 C 102 170 106 180 104 194 Z" fill="${c3}"/>
          <path d="M92 194 C 92 186 97 182 98 176 C 102 182 103 188 101 194 Z" fill="#fff4d6"/>
          <ellipse cx="100" cy="198" rx="56" ry="13" fill="${c4}" opacity=".85"/>
          <ellipse cx="100" cy="198" rx="56" ry="13" fill="url(#${u}-pn)"/>
          <ellipse cx="100" cy="196" rx="46" ry="8.4" fill="#241010"/>
          <ellipse cx="100" cy="197" rx="40" ry="6" fill="#3a1c14" opacity=".8"/>
          <rect x="152" y="192" width="52" height="10" rx="5" fill="#1c0c0c"/>
          <rect x="196" y="192" width="8" height="10" rx="4" fill="${c0}"/>
          <ellipse cx="70" cy="190" rx="10" ry="5" fill="${c3}" opacity=".7"/>
          <ellipse cx="128" cy="190" rx="9" ry="4.4" fill="${c3}" opacity=".6"/>
        </g>
        ${sparks}
        <path d="M0 272 Q50 258 100 268 T200 262 L200 300 L0 300 Z" fill="${c0}" opacity=".85"/>
      `
    };
  };

  /* ---------- 对外入口 ---------- */
  function renderCoverArt(game, prefix) {
    const art = ARTS[game.art] || ARTS.space;
    const u = (prefix || 'c') + game.id;
    const res = art(game.pal || ['#080b22', '#231a5c', '#6b4dff', '#ffd166', '#ff8a5b'], game.id, u);
    return `<svg class="cover-art" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
      `<defs>${res.defs}</defs>${res.body}</svg>`;
  }

  global.renderCoverArt = renderCoverArt;
})(typeof window !== 'undefined' ? window : this);
