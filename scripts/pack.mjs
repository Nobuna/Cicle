/* 打包 Windows x64 便携版 → dist/Cicle-win32-x64/
 * 用 @electron/packager 的 JS API（CLI --ignore 对目录正则不生效），
 * 排除 dist / docs / releases / .tmp / .shoots，避免把截图和旧打包结果塞进 app.asar。
 * 先打到 .tmp/cicle/stage-pack，再用 copyFileSync 覆盖同步到 dist：
 * 不触发 unlink（绕开 Windows 文件占用与 safe-delete 拦截），也不需要手工删目录。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STAGE = path.join(ROOT, '.tmp/cicle/stage-pack');
const DIST = path.join(ROOT, 'dist/Cicle-win32-x64');
const { packager } = await import(pathToFileURL(path.join(ROOT, 'node_modules/@electron/packager/dist/index.js')).href);

const dirs = await packager({
  dir: ROOT,
  name: 'Cicle',
  platform: 'win32',
  arch: 'x64',
  out: STAGE,
  overwrite: true,
  icon: path.join(ROOT, 'build/icon.ico'),
  asar: true,
  prune: true,
  appCopyright: 'Cicle',
  win32metadata: {
    ProductName: 'Cicle',
    FileDescription: 'Cicle · 本地游戏库',
    CompanyName: 'Cicle'
  },
  ignore: [/^\/dist($|\/)/, /^\/docs($|\/)/, /^\/releases($|\/)/, /^\/\.tmp($|\/)/, /^\/\.shoots($|\/)/, /^\/\.workbuddy($|\/)/]
});

const src = path.join(STAGE, 'Cicle-win32-x64');
fs.mkdirSync(DIST, { recursive: true });
let count = 0;
function syncDir(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const s = path.join(d, e.name);
    const t = path.join(DIST, path.relative(src, s));
    if (e.isDirectory()) { fs.mkdirSync(t, { recursive: true }); syncDir(s); }
    else { fs.copyFileSync(s, t); count++; }
  }
}
syncDir(src);
console.log('PACKED', JSON.stringify(dirs));
console.log('SYNCED', count, 'files →', DIST);
