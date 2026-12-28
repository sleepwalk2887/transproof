// v4.65：进度待办书架 + 文件柜 + 译者注术语卡 回归
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let pass = 0, fail = 0;
function T(name, ok, extra){ if(ok){ pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL  ' + name + (extra ? ' :: ' + extra : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html');
  await page.waitForTimeout(900);

  const init = await page.evaluate(async () => {
    localStorage.removeItem('tp.task');
    try{ if(typeof fvDeleteTask === 'function') await fvDeleteTask(); }catch(e){}
    try{ if(typeof fvClearAll === 'function') await fvClearAll(); }catch(e){}
    return {
      ver: (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '',
      hasNotes: !!(window.TranslatorNotes && typeof TranslatorNotes.parse === 'function' && typeof TranslatorNotes.render === 'function'),
      hasDock: typeof dockTouchTask === 'function' && typeof dockOpenBook === 'function' && typeof dockRenderShelf === 'function' && typeof storeRender === 'function',
      hasStore: typeof dockExportAll === 'function' && typeof dockImportBundle === 'function' && typeof storeClearTemp === 'function'
    };
  });
  T('版本 4.72.0', init.ver === '4.72.0', init.ver);
  T('译者注接口就绪', init.hasNotes);
  T('书架/文件柜接口就绪', init.hasDock);
  T('备份导入与缓存清理接口就绪', init.hasStore);

  // 术语解析与渲染
  const notes = await page.evaluate(() => {
    const proof = '### 词条：representation\n本语境推荐：「表征」\n理由：强调概念的中介性。\n\n### 词条：agency\n本语境推荐：「能动性」\n理由：指行动能力而非机构。\n';
    const items = TranslatorNotes.parse(proof, 'representation agency', '');
    const out = document.getElementById('out');
    out.innerHTML = '';
    TranslatorNotes.render({ proof, src: 'representation agency', dst: '' });
    const box = document.querySelector('#tn-box');
    return {
      n: items.length,
      names: items.map(x => x.name),
      rows: box ? box.querySelectorAll('.tn-item').length : 0,
      copy: box ? box.querySelectorAll('.tn-copy').length : 0,
      hasFields: box ? (box.textContent.indexOf('→（') >= 0 && box.textContent.indexOf('representation') >= 0 && box.textContent.indexOf('名称') < 0) : false
    };
  });
  T('术语解析出 2 条', notes.n === 2, JSON.stringify(notes.names));
  T('术语名称正确', notes.names.indexOf('表征') >= 0 && notes.names.indexOf('能动性') >= 0);
  T('结果框渲染 2 张术语卡', notes.rows === 2);
  T('每张卡有复制按钮', notes.copy === 2);
  T('卡片按箭头格式含原文与释义', notes.hasFields);

  // 造一个任务，保存后应自动进入书架与文件柜
  const made = await page.evaluate(async () => {
    const f = new File(['Hello world'], '回归样本.txt', { type: 'text/plain' });
    TS_FILES.src = { kind: 'txt', fileName: '回归样本.txt', fullText: '已翻译正文', file: f, chapters: [{ title: '第 1 章', text: '已翻译正文' }] };
    TS_LAST_OUT = '已翻译正文';
    saveTask();
    await new Promise(r => setTimeout(r, 700));
    await dockBoot();
    await dockRenderShelf();
    storeRender();
    await new Promise(r => setTimeout(r, 500));
    const st = (typeof _dockState === 'function') ? _dockState() : { books: [] };
    return {
      shelfCards: document.querySelectorAll('#shelf-list .dock-card').length,
      folders: document.querySelectorAll('#store-books .store-folder').length,
      books: st.books ? st.books.length : 0,
      firstId: st.books && st.books[0] ? st.books[0].id : ''
    };
  });
  T('保存任务后进入书架', made.shelfCards >= 1, 'cards=' + made.shelfCards);
  T('保存任务后进入文件柜', made.folders >= 1, 'folders=' + made.folders);
  T('书架有书名记录', made.books >= 1 && !!made.firstId);

  // 从书架续译应恢复原文件
  const resumed = await page.evaluate(async (id) => {
    await dockOpenBook(id);
    await new Promise(r => setTimeout(r, 500));
    const s = TS_FILES.src;
    return {
      name: s && s.fileName,
      text: TS_LAST_OUT,
      page: document.querySelector('.page.on') ? document.querySelector('.page.on').id : ''
    };
  }, made.firstId);
  T('续译恢复原文件名', resumed.name === '回归样本.txt', String(resumed.name));
  T('续译恢复上次译文', resumed.text === '已翻译正文', String(resumed.text));
  T('续译切到翻译页', resumed.page === 'p-trans', String(resumed.page));

  T('页面全程无 JS 报错', errs.length === 0, errs.join(' | ').slice(0, 200));
  console.log(`PASS=${pass} FAIL=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FATAL', e && e.message); process.exit(1); });
