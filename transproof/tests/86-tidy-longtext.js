// 86：原文/译文整理不再截断长文，逐块校验并拒绝不完整输出（v4.74.0）
const path = require('path');
const { chromium } = require(path.join('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core'));
const EXE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = 'http://127.0.0.1:8123/index.html';
let pass = 0, fail = 0;
function T(name, ok, extra){ if(ok){ pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL  ' + name + (extra ? ' :: ' + extra : '')); } }

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('tp.cfg') || '{}');
    c.apiKey = 'test-key'; c.baseUrl = 'https://api.example.com'; c.model = 'test-model'; c.timeout = 60;
    localStorage.setItem('tp.cfg', JSON.stringify(c));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(700);

  const ver = await page.evaluate(() => APP_VERSION);
  T('版本 4.74.0', ver === '4.74.0', ver);

  // 1) 超过旧上限 12000 字的长文：按块调用模型，结果完整且每块都小于上限
  const longRes = await page.evaluate(async () => {
    const NL = String.fromCharCode(10);
    const paras = [];
    for (let i = 0; i < 30; i++) {
      const tag = '【P' + String(i).padStart(2, '0') + '】';
      paras.push(tag + '这是一段用于测试长文整理的内容。  '.repeat(36) + '【END' + String(i).padStart(2, '0') + '】。');
    }
    const before = paras.join(NL + NL);
    window.__tidyCalls = [];
    window.callModelSimple = async (sys, user, maxTok) => {
      window.__tidyCalls.push({ len: user.length, maxTok });
      return { text: user.replace(/ {2,}/g, ' '), finishReason: 'stop' };
    };
    document.getElementById('src').value = before;
    await tidyText('src');
    const after = document.getElementById('src').value;
    const positions = [];
    for (let i = 0; i < 30; i++) positions.push(after.indexOf('【P' + String(i).padStart(2, '0') + '】'));
    return {
      beforeLen: before.length,
      afterLen: after.length,
      after: after,
      calls: window.__tidyCalls,
      positions: positions,
      maxCall: Math.max.apply(null, window.__tidyCalls.map(c => c.len)),
      toast: [...document.querySelectorAll('body > div.alert')].map(d => d.textContent).join('|')
    };
  });
  T('超 12000 字长文没有被截断，30 个段落标记按顺序全部保留',
    longRes.beforeLen > 12000 && longRes.afterLen > 12000 &&
    longRes.positions.every((p, i) => p >= 0 && (i === 0 || p > longRes.positions[i - 1])),
    JSON.stringify({ beforeLen: longRes.beforeLen, afterLen: longRes.afterLen, firstBad: longRes.positions.findIndex(p => p < 0) }));
  T('长文按块调用模型，每块输入不超过 2400 字且多块处理',
    longRes.calls.length > 1 && longRes.maxCall <= 2400,
    JSON.stringify({ calls: longRes.calls.length, maxCall: longRes.maxCall }));
  T('整理后的多余空格被清理并提示整理完成',
    !/ {2,}/.test(longRes.after) && longRes.toast.includes('整理完成'),
    longRes.toast);

  // 2) 模型每块都只返回残文（finishReason=length）：原文必须原样保留，不能越理越少
  const truncRes = await page.evaluate(async () => {
    const NL = String.fromCharCode(10);
    const paras = [];
    for (let i = 0; i < 4; i++) paras.push('【T' + i + '】' + '模型会截断这段文字。'.repeat(58) + '【E' + i + '】。');
    const before = paras.join(NL + NL);
    window.callModelSimple = async (sys, user) => ({
      text: user.slice(0, Math.max(8, Math.ceil(user.length * 0.4))),
      finishReason: 'length'
    });
    document.getElementById('src').value = before;
    await tidyText('src');
    const after = document.getElementById('src').value;
    const okMarks = [0,1,2,3].every(i => after.includes('【T' + i + '】') && after.includes('【E' + i + '】'));
    return { beforeLen: before.length, afterLen: after.length, same: after === before, okMarks,
      toast: [...document.querySelectorAll('body > div.alert')].map(d => d.textContent).join('|') };
  });
  T('模型持续截断时原文完整保留（不写回残文）',
    truncRes.same && truncRes.okMarks && truncRes.toast.includes('原文已完整保留'),
    JSON.stringify({ same: truncRes.same, beforeLen: truncRes.beforeLen, afterLen: truncRes.afterLen, toast: truncRes.toast }));

  // 3) 首次被截断（finishReason=length），自动拆成小块后恢复完整并完成整理
  const recoverRes = await page.evaluate(async () => {
    const NL = String.fromCharCode(10);
    const paras = [];
    for (let i = 0; i < 3; i++) paras.push('【R' + i + '】' + '这一段可以在拆小后完整整理。  '.repeat(34) + '【RE' + i + '】。');
    const before = paras.join(NL + NL);
    window.__recoverCalls = 0;
    window.callModelSimple = async (sys, user) => {
      window.__recoverCalls++;
      if (user.length > 1200) return { text: user.slice(0, Math.ceil(user.length / 2)), finishReason: 'length' };
      return { text: user.replace(/ {2,}/g, ' '), finishReason: 'stop' };
    };
    document.getElementById('src').value = before;
    await tidyText('src');
    const after = document.getElementById('src').value;
    return {
      beforeLen: before.length, afterLen: after.length, after: after, calls: window.__recoverCalls,
      marks: [0,1,2].every(i => after.includes('【R' + i + '】') && after.includes('【RE' + i + '】')),
      noDouble: !/ {2,}/.test(after)
    };
  });
  T('首次输出被截断会自动二分重试并完整整理', recoverRes.marks && recoverRes.noDouble && recoverRes.calls >= 3 && recoverRes.afterLen <= recoverRes.beforeLen,
    JSON.stringify({ calls: recoverRes.calls, marks: recoverRes.marks, noDouble: recoverRes.noDouble, beforeLen: recoverRes.beforeLen, afterLen: recoverRes.afterLen }));

  // 4) 模型漏掉其中一段（整体覆盖率仍可能 >72%）：按段校验必须拦住，递归补救后一段不少
  const dropRes = await page.evaluate(async () => {
    const NL = String.fromCharCode(10);
    const paras = [];
    for (let i = 0; i < 5; i++) {
      let body = '';
      for (let j = 0; j < 24; j++) body += '段' + i + '文' + j + '字。  ';
      paras.push('【D' + i + '】' + body + '【DE' + i + '】。');
    }
    const before = paras.join(NL + NL);
    let firstLen = 0;
    window.callModelSimple = async (sys, user) => {
      const ps = user.split(/\n\s*\n/).filter(Boolean);
      if (!firstLen) firstLen = user.length;
      if (ps.length >= 2) ps.splice(1, 1);
      return { text: ps.join(NL + NL).replace(/ {2,}/g, ' '), finishReason: 'stop' };
    };
    document.getElementById('src').value = before;
    await tidyText('src');
    const after = document.getElementById('src').value;
    return {
      firstLen: firstLen, beforeLen: before.length, afterLen: after.length,
      marks: [0,1,2,3,4].every(i => after.includes('【D' + i + '】') && after.includes('【DE' + i + '】')),
      noDouble: !/ {2,}/.test(after)
    };
  });
  T('模型漏段时按段校验拦截并拆块补救，五段全部保留', dropRes.marks && dropRes.noDouble && dropRes.firstLen <= 2400,
    JSON.stringify({ marks: dropRes.marks, noDouble: dropRes.noDouble, firstLen: dropRes.firstLen, afterLen: dropRes.afterLen }));

  // 5) 单个超长段落也必须拆成多块，不能超长整段硬塞
  const singleRes = await page.evaluate(async () => {
    const para = '这是一句没有空行的超长段落。'.repeat(180) + '【SINGLE-END】';
    window.__singleCalls = [];
    window.callModelSimple = async (sys, user) => { window.__singleCalls.push(user.length); return { text: user, finishReason: 'stop' }; };
    document.getElementById('src').value = para;
    await tidyText('src');
    const after = document.getElementById('src').value;
    return { beforeLen: para.length, afterLen: after.length, calls: window.__singleCalls, end: after.includes('【SINGLE-END】') };
  });
  T('单个超长段落被拆块处理，尾标记不丢', singleRes.calls.length > 1 && Math.max.apply(null, singleRes.calls) <= 2400 && singleRes.end && singleRes.afterLen >= singleRes.beforeLen - 2,
    JSON.stringify({ calls: singleRes.calls, beforeLen: singleRes.beforeLen, afterLen: singleRes.afterLen, end: singleRes.end }));

  T('全程 0 页面报错', errs.length === 0, errs.join(' | ').slice(0, 300));
  console.log('PASS=' + pass + ' FAIL=' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FATAL', e && e.stack || e); process.exit(1); });
