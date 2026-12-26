#!/usr/bin/env node
/* ═══════ 交付闸门（2026-12-27 加）═══════
   作用：只要暂存区里动了 transproof/js/ 或 transproof/index.html，
   就必须同时完成最小发版收尾，否则拦截 git commit：
     1) APP_VERSION 相对 HEAD 已升版
     2) 插件 package.json 版本相对 HEAD 已 +1
     3) tips 与交接本已更新
   完整发布闭环仍以 _verify-release.js 全绿为准。 */
const { execFileSync } = require('child_process');

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}
function show(spec) {
  try { return git(['show', spec]); } catch (e) { return null; }
}
function appv(s) {
  if (!s) return null;
  const a = s.indexOf('APP_VERSION = ');
  if (a < 0) return null;
  const b = s.indexOf("'", a);
  const c = b >= 0 ? s.indexOf("'", b + 1) : -1;
  return (b >= 0 && c > 0) ? s.slice(b + 1, c) : null;
}
function pkgv(s) {
  try { return JSON.parse(s).version; } catch (e) { return null; }
}

const names = git(['-c', 'core.quotepath=false', 'diff', '--cached', '--name-only', '-z'])
  .split('\0').filter(Boolean);
const appFiles = names.filter(n => /^transproof\/js\/.+\.js$/.test(n) || n === 'transproof/index.html');
if (!appFiles.length) {
  console.log('release-gate: 没有暂存应用代码改动，放行。');
  process.exit(0);
}

const errs = [];
const vHead = appv(show('HEAD:transproof/js/01-core.js'));
const vIdx = appv(show(':transproof/js/01-core.js'));
if (!vIdx) errs.push('读不到暂存的 APP_VERSION');
else if (vHead && vIdx === vHead) errs.push('应用代码有改动，但 APP_VERSION 仍是 v' + vIdx + '（未升版）；先改 transproof/js/01-core.js 第 2 行');

const pHead = pkgv(show('HEAD:transproof-plugin/package.json'));
const pIdx = pkgv(show(':transproof-plugin/package.json'));
if (!pIdx) errs.push('读不到 transproof-plugin/package.json 的版本');
else if (pHead && pIdx === pHead) errs.push('插件包版本仍是 ' + pIdx + '（未 +1）；先改 transproof-plugin/package.json');

if (!names.includes('transproof/乱风企划tips.md')) errs.push('未更新 tips（transproof/乱风企划tips.md）：已上线表加行并改计数');
if (!names.includes('交接本.md')) errs.push('未更新交接本（交接本.md）');

if (errs.length) {
  console.error('\n[release-gate] 已拦截：功能代码改动还没完成发版收尾');
  errs.forEach(e => console.error('  - ' + e));
  console.error('  修完后再 git add / commit；完整发布后必须跑 node _verify-release.js 并全绿。\n');
  process.exit(1);
}
console.log('release-gate: 发版材料齐（v' + vHead + ' → v' + vIdx + '，插件 ' + pHead + ' → ' + pIdx + '），放行。');
