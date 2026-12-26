// 72-proof-terms.js — 逐章校对 + 术语铁律 + 体检整合（v4.58.0）
const path = require('path');
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');

(async () => {
  let pass = 0, fail = 0;
  const ok = (c, m) => { if(c){ pass++; } else { fail++; console.log('  ✗ ' + m); } };

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(800);

  // 1. 函数导出
  const fn = await page.evaluate(() => ({
    termEnforce: typeof termEnforce,
    bookProofRun: typeof bookProofRun,
    bpParse: typeof bpParse,
    bpSys: typeof bpSys,
    extractTransText: typeof extractTransText,
    punctAudit: typeof punctAudit,
    version: (typeof APP_VERSION === 'string') ? APP_VERSION : ''
  }));
  ok(fn.termEnforce === 'function', 'termEnforce 导出');
  ok(fn.bookProofRun === 'function', 'bookProofRun 导出');
  ok(fn.bpParse === 'function', 'bpParse 导出');
  ok(fn.bpSys === 'function', 'bpSys 导出');
  ok(fn.extractTransText === 'function', 'extractTransText 导出');
  ok(fn.punctAudit === 'function', 'punctAudit 导出');
  ok(fn.version.split('.').length === 3, '版本三段式 ' + fn.version);

  // 2. extractTransText 多章全文（不遇第二个「# 译文」就停）
  const ext = await page.evaluate(() => {
    const md = '# 译文\n第一章译文内容\n\n## 二、xxx\n# 译文\n第二章译文内容\n\n# 译注\n这是译注';
    return extractTransText(md);
  });
  ok(ext && ext.indexOf('第一章译文内容') >= 0 && ext.indexOf('第二章译文内容') >= 0, 'extractTransText 提取多章全文');
  ok(ext && ext.indexOf('这是译注') < 0, 'extractTransText 剔除译注');

  // 3. termEnforce：禁用译法替换 + 术语表未译替换
  const tf = await page.evaluate(() => {
    GLOSS.terms = [{ id: 1, foreign: 'recuperation', zh: '复原', status: 'rejected', recommend: 'ban' }];
    TERMS = [{ src: 'postcolonial', dst: '后殖民', cat: '概念', note: '' }];
    const r = termEnforce('文中 recuperation 和 postcolonial 反复出现');
    return { out: r.out, fixed: r.fixed };
  });
  ok(tf.out.indexOf('复原') >= 0 && tf.out.indexOf('recuperation') < 0, 'termEnforce 禁用译法替换');
  ok(tf.out.indexOf('后殖民') >= 0 && tf.out.indexOf('postcolonial') < 0, 'termEnforce 术语表替换');
  ok(tf.fixed.length === 2, 'termEnforce 记录 2 条修正');

  // 4. bpParse 解析修订译文 + 批注
  const bp = await page.evaluate(() => {
    const raw = '【修订译文】\n修订后的译文内容\n【批注】\n- 误译一处\n- 术语不一致';
    return bpParse(raw);
  });
  ok(bp.text === '修订后的译文内容', 'bpParse 提取修订译文');
  ok(bp.notes.length === 2 && bp.notes[0].indexOf('误译') >= 0, 'bpParse 提取 2 条批注');

  // 5. DOM：新按钮/开关 + 旧锚点
  const dom = await page.evaluate(() => ({
    btnProof: !!document.getElementById('ts-btn-proof'),
    btnProofDisabled: (document.getElementById('ts-btn-proof')||{}).disabled,
    aoPunct: !!document.getElementById('ao-punct'),
    aoPunctChecked: (document.getElementById('ao-punct')||{}).checked,
    aoStyle: !!document.getElementById('ao-style'),
    btnSampleQa: !!document.getElementById('btn-sample-qa'),
    btnSampleLoad: !!document.getElementById('btn-sample'),
    btnPnoun: !!document.getElementById('btn-pnoun'),
    aoPnoun: !!document.getElementById('ao-pnoun'),
    btnRun: !!document.getElementById('btn-run')
  }));
  ok(dom.btnProof, '#ts-btn-proof 存在');
  ok(dom.btnProofDisabled === true, '#ts-btn-proof 默认禁用（未上传 EPUB）');
  ok(dom.aoPunct, '#ao-punct 存在');
  ok(dom.aoPunctChecked === true, '#ao-punct 默认勾选');
  ok(dom.aoStyle, '#ao-style 存在');
  ok(dom.btnSampleQa, '#btn-sample-qa 存在（抽样质检新 id）');
  ok(dom.btnSampleLoad, '#btn-sample 存在（载入示例保留）');
  ok(dom.btnPnoun && dom.aoPnoun && dom.btnRun, '旧锚点 #btn-pnoun/#ao-pnoun/#btn-run 未动');

  // 6. 无页面错误
  ok(errs.length === 0, '无页面错误（' + errs.length + '）');

  await browser.close();
  console.log('PASS ' + pass + ' / FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
