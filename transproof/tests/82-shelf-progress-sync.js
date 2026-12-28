// v4.68：书架章节进度实时同步（竞态、自动刷新、断点续译不重翻）
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let pass = 0, fail = 0;
function T(name, ok, extra){ if(ok){ pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL  ' + name + (extra ? ' :: ' + extra : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html');
  await page.waitForTimeout(900);

  const init = await page.evaluate(async () => {
    localStorage.clear();
    try{ if(typeof fvClearAll === 'function') await fvClearAll(); }catch(e){}
    try{ if(typeof fvDeleteTask === 'function') await fvDeleteTask(); }catch(e){}
    return { ver: (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '' };
  });
  T('版本 4.71.0', init.ver === '4.71.0', init.ver);

  // 1) 保存后立刻点开书架：必须读到最新快照，而不是 0/3 旧值
  const first = await page.evaluate(async () => {
    const f = new File(['x'], '进度同步.epub', { type: 'application/epub+zip' });
    TS_FILES.src = { kind:'epub', fileName:'进度同步.epub', fullText:'AAA BBB CCC', file:f, chapters:[
      { title:'第1章', text:'AAA' }, { title:'第2章', text:'BBB' }, { title:'第3章', text:'CCC' }
    ]};
    saveTask();
    await dockTouchTask(JSON.parse(localStorage.getItem('tp.task')));
    await dockRenderShelf();
    await new Promise(r => setTimeout(r, 100));
    const before = document.querySelector('#shelf-list .dock-card .dock-meta').textContent;

    TS_FILES.src.chapters[0]._translated = true;
    TS_FILES.src.chapters[0]._transText = '甲';
    saveTask();
    // 不等 touch 链完成，立刻切换页面
    document.querySelector('nav button[data-page="p-dock"]').click();
    await new Promise(r => setTimeout(r, 900));
    const meta = document.querySelector('#shelf-list .dock-card .dock-meta');
    const btn = document.querySelector('#shelf-list .dock-card [data-open]');
    return { before, meta: meta ? meta.textContent : '', btn: btn ? btn.textContent : '' };
  });
  T('初始书架为 0/3', /已译 0 \/ 3 章（0%）/.test(first.before), first.before);
  T('切换书架立即显示 1/3（无旧进度竞态）', /已译 1 \/ 3 章（33%）/.test(first.meta), first.meta);
  T('继续按钮指向第 2 章', /继续翻译 · 第 2 章/.test(first.btn), first.btn);

  // 2) 停在书架页时继续保存：页面应自动刷新
  const live = await page.evaluate(async () => {
    TS_FILES.src.chapters[1]._translated = true;
    TS_FILES.src.chapters[1]._transText = '乙';
    saveTask();
    const t0 = Date.now();
    let text = '';
    for(let i = 0; i < 40; i++){
      await new Promise(r => setTimeout(r, 100));
      const m = document.querySelector('#shelf-list .dock-card .dock-meta');
      text = m ? m.textContent : '';
      if(/已译 2 \/ 3 章（67%）/.test(text)) break;
    }
    const rec = await fvBookAll();
    const chs = rec[0] && rec[0].snapshot && rec[0].snapshot.files && rec[0].snapshot.files.tsSrc && rec[0].snapshot.files.tsSrc.chapters || [];
    return { text, ms: Date.now() - t0, flags: chs.map(c => !!(c && c._translated)) };
  });
  T('书架页自动刷新到 2/3', /已译 2 \/ 3 章（67%）/.test(live.text), live.text + ' after ' + live.ms + 'ms');
  T('书架快照保存各章已译标记', JSON.stringify(live.flags) === JSON.stringify([true, true, false]), JSON.stringify(live.flags));

  // 3) 文件柜页也读取最新进度
  const store = await page.evaluate(async () => {
    document.querySelector('nav button[data-page="p-store"]').click();
    for(let i = 0; i < 30; i++){
      await new Promise(r => setTimeout(r, 100));
      const folder = document.querySelector('#store-books .store-folder');
      if(folder && /已译 2 \/ 3 章（67%）/.test(folder.textContent)) break;
    }
    const folder = document.querySelector('#store-books .store-folder');
    return folder ? folder.textContent : '';
  });
  T('文件柜文件夹同步显示 2/3', /已译 2 \/ 3 章（67%）/.test(store), store.slice(0, 200));

  // 4) 整书翻译中断后续译：不重复翻译已完成章节，完成后书架 2/2
  const resume = await page.evaluate(async () => {
    document.querySelector('nav button[data-page="p-trans"]').click();
    localStorage.removeItem('tp.book');
    const calls = [];
    let failSecond = true;
    window.callModel = async function(sys, user){
      const m = /【外文原文】\n([\s\S]*)$/.exec(user);
      const txt = m ? m[1] : user;
      calls.push(txt);
      if(txt === 'BBB' && failSecond){ failSecond = false; throw new Error('模拟中断'); }
      return { text: '〔译〕' + txt, usage: { prompt_tokens: 1, completion_tokens: 1 } };
    };
    const f = new File(['x'], '断点续译.epub', { type: 'application/epub+zip' });
    TS_FILES.src = { kind:'epub', fileName:'断点续译.epub', fullText:'AAA BBB', file:f, chapters:[
      { title:'第1章', text:'AAA' }, { title:'第2章', text:'BBB' }
    ]};
    TS_RUNNING = false;
    await bookRun('fast');
    await new Promise(r => setTimeout(r, 300));
    const afterFirst = TS_FILES.src.chapters.map(c => c.text);
    TS_RUNNING = false;
    await bookRun('fast');
    await new Promise(r => setTimeout(r, 600));
    document.querySelector('nav button[data-page="p-dock"]').click();
    for(let i = 0; i < 40; i++){
      await new Promise(r => setTimeout(r, 100));
      const m = document.querySelector('#shelf-list .dock-card[data-id] .dock-meta');
      if(m && /已译 2 \/ 2 章/.test(m.textContent)) break;
    }
    const cards = Array.from(document.querySelectorAll('#shelf-list .dock-card')).map(function(c){ return c.textContent; });
    return { afterFirst, calls, cards, chapters: TS_FILES.src.chapters.map(c => ({ text:c.text, src:c._srcText, tr:c._translated })) };
  });
  T('首次中断后第1章已保存译文', resume.afterFirst[0] === '〔译〕AAA', JSON.stringify(resume.afterFirst));
  T('续译跳过已完成章节（不重复翻译）', JSON.stringify(resume.calls) === JSON.stringify(['AAA','BBB','BBB']), JSON.stringify(resume.calls));
  T('两章最终均标记完成且译文未被二次包裹', resume.chapters[0].text === '〔译〕AAA' && resume.chapters[1].text === '〔译〕BBB' && resume.chapters.every(c => c.tr), JSON.stringify(resume.chapters));
  T('整书完成后书架显示 2/2', resume.cards.some(function(x){ return /断点续译\.epub/.test(x) && /已译 2 \/ 2 章（100%）/.test(x); }), JSON.stringify(resume.cards).slice(0, 300));

  T('页面全程无 JS 报错', errs.length === 0, errs.join(' | ').slice(0, 300));
  console.log(`PASS=${pass} FAIL=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FATAL', e && e.message); process.exit(1); });
