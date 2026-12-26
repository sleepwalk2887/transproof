const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let pass = 0, fail = 0;
function T(name, ok){ if(ok){ pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name); } }
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html');
  await page.waitForTimeout(1000);

  const api = await page.evaluate(() => ({
    appv: (typeof APP_VERSION !== 'undefined') ? APP_VERSION : null,
    bookRun: typeof window.bookRun,
    hasActions: !!document.querySelector('#ts-actions'),
    actionsHidden: (document.querySelector('#ts-actions')||{}).hidden,
    hasDocout: !!document.querySelector('#ts-btn-docout'),
    docoutDisabled: (document.querySelector('#ts-btn-docout')||{}).disabled,
    hasSendproof: !!document.querySelector('#ts-btn-sendproof'),
    hasExportMd: !!document.querySelector('#ts-btn-export-md'),
  }));
  T('APP_VERSION 三段式', typeof api.appv === 'string' && api.appv.split('.').length === 3);
  T('bookRun 导出', api.bookRun === 'function');
  T('#ts-actions 存在且初始 hidden', api.hasActions && api.actionsHidden === true);
  T('#ts-btn-docout 存在', api.hasDocout);
  T('旧锚点 #ts-btn-sendproof 未动', api.hasSendproof);
  T('旧锚点 #ts-btn-export-md 未动', api.hasExportMd);

  const run = await page.evaluate(async () => {
    TS_FILES.src = { fileName: 't.epub', kind: 'epub', _epub: {}, chapters: [
      { title: '第一章', text: 'hello one' },
      { title: '第二章', text: 'hello two' }
    ] };
    window.callModel = async () => ({ text: '译文X' });
    window.callModelSimple = async () => '[]';
    window.buildTransSystem = () => 'SYS';
    window.saveTask = () => {};
    window.toast = () => {};
    window.draftOv = () => ({});
    window.auditOv = () => ({});
    await window.bookRun('fast');
    const ta = document.querySelector('#ts-actions');
    const docout = document.querySelector('#ts-btn-docout');
    return {
      lastOut: TS_LAST_OUT,
      actionsHidden: ta.hidden,
      actionsDisplay: ta.style.display,
      docoutDisabled: docout.disabled,
    };
  });
  T('整本翻译后 TS_LAST_OUT 有全文（2 章拼接）', run.lastOut === '译文X\n\n译文X');
  T('整本翻译后动作栏显示', run.actionsHidden === false && run.actionsDisplay === 'flex');
  T('整本翻译后下载按钮启用（epub）', run.docoutDisabled === false);

  const exportEpub = await page.evaluate(async () => {
    let called = 0, clicked = 0, downloadName = '';
    window.buildEpubFromChapters = async (epub, chs) => { called++; return new Blob(['x']); };
    URL.createObjectURL = () => 'blob:fake';
    URL.revokeObjectURL = () => {};
    const _origCreate = document.createElement.bind(document);
    document.createElement = (tag) => {
      const el = _origCreate(tag);
      if(tag === 'a'){ el.click = () => { clicked++; downloadName = el.download; }; }
      return el;
    };
    await window.tsExportTransDocx();
    return { called, clicked, downloadName };
  });
  T('tsExportTransDocx 对 epub 走 buildEpubFromChapters', exportEpub.called === 1);
  T('下载触发 click 且文件名含 .epub', exportEpub.clicked === 1 && /\.epub$/.test(exportEpub.downloadName));

  T('无页面错误', pageErrors.length === 0);
  await browser.close();
  console.log('\nPASS=' + pass + '  FAIL=' + fail + '  TOTAL=' + (pass + fail));
  process.exit(fail > 0 ? 1 : 0);
})();
