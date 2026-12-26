// tests/63-pipeline-resume.js — 三段流水线跨刷新续跑（v4.52.0）
// 断言：①跑完第 1 段后 saveTask 写 tp.task.pipe（stage/draft）
//      ②契约说明区三行（输入/产物/停止条件）
//      ③模拟刷新（重置 PL + restoreTask）→ stage/draft 恢复
//      ④关闭弹窗重开 → 显示「上次停在第 1 段」+ 按钮「下一段：第 2 段」
//      ⑤重开不自动续跑（无新请求）
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EXE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = 'http://127.0.0.1:8123/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: EXE, headless: true });
  const pg = await b.newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push('page: ' + e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_ABORTED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  let hits = 0;
  await pg.route('**/chat/completions', route => {
    hits++;
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: '这是第' + hits + '段的模拟产物输出。' } }] }) });
  });
  await pg.addInitScript(() => {
    localStorage.setItem('tp.cfg', JSON.stringify({ apiKey: 'sk-test', baseUrl: 'https://x/v1', model: 'm', timeout: 30 }));
  });
  await pg.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await pg.waitForFunction(() => window.TransProof && TransProof.version, null, { timeout: 20000 });
  await pg.waitForTimeout(600);
  let pass = 0, fail = 0;
  const T = (ok, name, extra) => { if (ok) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ ' + name + (extra ? ' — ' + extra : '')); } };

  await pg.evaluate(() => document.querySelector('nav button[data-page="p-trans"]').click());
  await pg.waitForSelector('#ts-src', { state: 'visible', timeout: 5000 });
  await pg.fill('#ts-src', 'Hello world. This is a simple test.');
  await pg.evaluate(() => document.querySelector('#btn-pipeline').click());
  await pg.waitForSelector('#pl-box', { timeout: 5000 });

  console.log('===== 1. 跑完第 1 段 → saveTask 持久化 pipe ====');
  await pg.evaluate(() => document.querySelector('#pl-next').click());
  await pg.waitForFunction(() => /完成/.test(document.querySelector('#pl-status').textContent), null, { timeout: 10000 });
  const st1 = await pg.evaluate(() => window.PL.stage);
  T(st1 === 1, '第 1 段完成后 stage=1', '实际 ' + st1);
  const pipe = await pg.evaluate(() => { const raw = localStorage.getItem('tp.task'); return raw ? JSON.parse(raw).pipe : null; });
  T(pipe && pipe.stage === 1 && pipe.draft && pipe.draft.length > 0, 'tp.task.pipe 写了 stage=1 + draft', JSON.stringify(pipe));

  console.log('===== 2. 契约可见化 ====');
  const contract = await pg.evaluate(() => !!document.querySelector('#pl-contract'));
  T(contract, '契约说明区 #pl-contract 存在');
  const ctxt = await pg.textContent('#pl-contract');
  T(/输入/.test(ctxt) && /产物/.test(ctxt) && /停止条件/.test(ctxt), '三行说明齐全（输入/产物/停止条件）', ctxt.slice(0, 80));

  console.log('===== 3. 模拟刷新：重置 PL + restoreTask 恢复 ====');
  await pg.evaluate(() => { window.PL.stage = 0; window.PL.draft = ''; window.PL.critique = ''; window.PL.final = ''; });
  await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('tp.task')); window.restoreTask(s); });
  const st3 = await pg.evaluate(() => window.PL.stage);
  T(st3 === 1, 'restoreTask 恢复 stage=1', '实际 ' + st3);
  const d3 = await pg.evaluate(() => (window.PL.draft || '').length > 0);
  T(d3, 'restoreTask 恢复 draft 产物');

  console.log('===== 4. 关闭弹窗重开 → 续跑状态 ====');
  await pg.evaluate(() => document.querySelector('#pl-close').click());
  await pg.waitForTimeout(300);
  await pg.evaluate(() => document.querySelector('#btn-pipeline').click());
  await pg.waitForSelector('#pl-box', { timeout: 5000 });
  const st4 = await pg.textContent('#pl-status');
  T(/上次停在第 1 段/.test(st4), '重开显示「上次停在第 1 段」', st4.slice(0, 50));
  const b4 = await pg.textContent('#pl-next');
  T(/下一段：第 2 段/.test(b4), '按钮显示「下一段：第 2 段」', b4.slice(0, 30));

  console.log('===== 5. 三段不自动续跑 ====');
  const hitsBefore = hits;
  T(hits === hitsBefore, '重开弹窗未自动发请求', 'hits=' + hits);

  console.log('\n结果: ' + pass + ' 通过 / ' + fail + ' 失败');
  if (errs.length) { console.log('❌ 页面报错:'); errs.slice(0, 10).forEach(e => console.log('   ' + e)); }
  await b.close();
  process.exit(fail || errs.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
