// v4.61：原文件保险库（IndexedDB）回归 — 刷新/更新后原文件与任务快照不丢
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let pass = 0, fail = 0;
function T(name, ok, extra){ if(ok){ pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html');
  await page.waitForTimeout(900);

  const init = await page.evaluate(async () => {
    localStorage.removeItem('tp.task');
    if(typeof fvDeleteTask === 'function') await fvDeleteTask();
    if(typeof fvClearAll === 'function') await fvClearAll();
    const out = {};
    out.ver = (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '';
    out.hasVault = typeof fvPutFile === 'function' && typeof fvHydrateSide === 'function' && typeof fvLoadTask === 'function';
    // 造一本最小 EPUB
    await loadLib('JSZip', JSZIP_CDN);
    const z = new window.JSZip();
    z.file('META-INF/container.xml', '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>');
    z.file('OEBPS/content.opf', '<?xml version="1.0"?><package><metadata><title>测试书</title></metadata><manifest><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>');
    z.file('OEBPS/ch1.xhtml', '<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><body><h1>第一章</h1><p>原始正文</p></body></html>');
    const buf = await z.generateAsync({ type: 'arraybuffer' });
    const file = new File([buf], 'book.epub', { type: 'application/epub+zip' });
    out.put = await fvPutFile('tsSrc', file);
    TS_FILES.src = { kind:'epub', fileName:'book.epub', chapters:[{ title:'第一章', text:'已翻译正文', xhtml:'OEBPS/ch1.xhtml' }], fullText:'已翻译正文', hasImages:true };
    TS_LAST_OUT = '已翻译正文';
    saveTask();
    await new Promise(r => setTimeout(r, 450));
    out.localSnap = !!localStorage.getItem('tp.task');
    const idbSnap = await fvLoadTask();
    out.idbSnap = !!(idbSnap && idbSnap.files && idbSnap.files.tsSrc);
    out.snapNoXhtml = !!(idbSnap && idbSnap.files.tsSrc && idbSnap.files.tsSrc.chapters && idbSnap.files.tsSrc.chapters[0] && idbSnap.files.tsSrc.chapters[0]._xhtml === undefined);
    return out;
  });
  T('版本 4.75.0', init.ver === '4.75.0', init.ver);
  T('保险库接口就绪', init.hasVault);
  T('原文件写入 IndexedDB 成功', init.put === true);
  T('localStorage 任务快照已写', init.localSnap);
  T('IndexedDB 任务快照已写（含文件元数据）', init.idbSnap);
  T('快照不重复保存 _xhtml（防止撑爆）', init.snapNoXhtml);

  // 模拟页面更新/刷新 → 恢复任务
  await page.reload();
  await page.waitForTimeout(1200);
  const hasResume = await page.evaluate(() => !!document.querySelector('#resume-yes'));
  T('刷新后出现「继续上次任务」弹窗', hasResume);
  if(hasResume) await page.evaluate(() => document.querySelector('#resume-yes').click());
  await page.waitForTimeout(1200);
  const r = await page.evaluate(async () => {
    const s = (typeof TS_FILES !== 'undefined') ? TS_FILES.src : null;
    const out = {};
    out.file = !!(s && s.fileName === 'book.epub');
    out.text = !!(s && s.chapters && s.chapters[0] && s.chapters[0].text === '已翻译正文');
    out.epub = !!(s && s._epub && s._epub.zip);
    out.xhtml = !!(s && s.chapters && s.chapters[0] && String(s.chapters[0]._xhtml || '').indexOf('原始正文') >= 0);
    let blobOk = false, sz = 0;
    try{
      const blob = await buildEpubFromChapters(s._epub, s.chapters);
      sz = blob && blob.size || 0; blobOk = sz > 0;
    }catch(e){ out.blobErr = String(e && e.message || e); }
    out.blobOk = blobOk; out.sz = sz;
    out.docoutEnabled = !!(document.querySelector('#ts-btn-docout') && !document.querySelector('#ts-btn-docout').disabled);
    out.barShows = !!(document.querySelector('#ts-srcFileBar') && document.querySelector('#ts-srcFileBar').textContent.indexOf('book.epub') >= 0);
    out.lastout = TS_LAST_OUT === '已翻译正文';
    return out;
  });
  T('刷新恢复后原文件名仍在', r.file);
  T('已翻译正文未被原文件覆盖', r.text);
  T('EPUB 原包 _epub 已从保险库补回', r.epub);
  T('章节原 XHTML 已补回', r.xhtml);
  T('恢复后可直接重建 EPUB（不丢图/格式）', r.blobOk, r.blobErr || ('size=' + r.sz));
  T('恢复后「下载 EPUB 译文」按钮可用', r.docoutEnabled);
  T('恢复后文件条显示原文件名', r.barShows);
  T('恢复后译文 TS_LAST_OUT 保留', r.lastout);

  // 模拟 localStorage 写不进去（大书配额不足）→ 只靠 IndexedDB 备份也能恢复
  await page.evaluate(async () => {
    localStorage.removeItem('tp.task');
    if(typeof TS_FILES !== 'undefined') TS_FILES.src = null;
    localStorage.setItem('tp.task', '{bad'); // 无效残留
    await new Promise(r => setTimeout(r, 350));
  });
  await page.reload();
  await page.waitForTimeout(1200);
  const hasResume2 = await page.evaluate(() => !!document.querySelector('#resume-yes'));
  T('localStorage 无有效快照时仍能用 IndexedDB 快照恢复', hasResume2);
  if(hasResume2) await page.evaluate(() => document.querySelector('#resume-yes').click());
  await page.waitForTimeout(1200);
  const r2 = await page.evaluate(() => {
    const s = (typeof TS_FILES !== 'undefined') ? TS_FILES.src : null;
    return { file: !!(s && s.fileName === 'book.epub'), epub: !!(s && s._epub && s._epub.zip), text: !!(s && s.chapters[0].text === '已翻译正文') };
  });
  T('纯 IndexedDB 恢复：原文件在', r2.file);
  T('纯 IndexedDB 恢复：EPUB 运行时可用', r2.epub);
  T('纯 IndexedDB 恢复：译文还在', r2.text);

  // DOCX 原文件恢复：_zipBytes 必须补回
  await page.evaluate(async () => {
    await fvPutFile('dst', new File([new Uint8Array([80,75,3,4,5])], 'book.docx', { type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    __TP_FILES.dst = { kind:'docx', fileName:'book.docx', chapters:[{ title:'全文', text:'译文正文' }], fullText:'译文正文', hasImages:false };
    saveTask();
    await new Promise(r => setTimeout(r, 450));
  });
  await page.reload(); await page.waitForTimeout(1200);
  const hasResume3 = await page.evaluate(() => !!document.querySelector('#resume-yes'));
  if(hasResume3) await page.evaluate(() => document.querySelector('#resume-yes').click());
  await page.waitForTimeout(1200);
  const r3 = await page.evaluate(() => {
    const d = (typeof __TP_FILES !== 'undefined') ? __TP_FILES.dst : null;
    return { file: !!(d && d.fileName === 'book.docx'), zip: !!(d && d._zipBytes && d._zipBytes.byteLength === 5), text: !!(d && d.chapters && d.chapters[0].text === '译文正文') };
  });
  T('DOCX 原文件刷新恢复后 _zipBytes 补回', r3.file && r3.zip);
  T('DOCX 已保存译文未被覆盖', r3.text);

  T('刷新/恢复全程 0 页面报错', errs.length === 0, errs.join(' | '));
  console.log('PASS=' + pass + ' FAIL=' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
