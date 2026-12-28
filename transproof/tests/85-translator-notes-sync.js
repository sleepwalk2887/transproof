// v4.71：校对译者注与翻译阶段的「译注建议」保持同一份，避免各抽各的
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
  await page.waitForTimeout(800);

  const res = await page.evaluate(async () => {
    const NL = String.fromCharCode(10);
    localStorage.removeItem('tp.tnotes');
    const rec = [
      '# 译注建议', '',
      '- 唐纳德·里奇 → 唐纳德·里奇（Donald Richie，1924-2013）：类别=人物，备注=美国作家、日本电影研究专家，长期旅居日本；建议入库=术语库',
      '- 釜崎 → 釜崎（Kamagasaki）：类别=其他，备注=大阪日结劳工聚居区，1960年代改名“爱邻”；建议入库=术语库',
      '- 《蟹工船》 → 《蟹工船》（Kanikōsen / The Crab Cannery Ship，1929）：类别=著作，备注=小林多喜二的无产阶级小说；建议入库=专有译词库'
    ].join(NL);
    TS_LAST_OUT = rec;
    TS_FILES.src = null;
    const proof = [
      '## 四、注释建议', '',
      '① 唐纳德·里奇 →（Donald Richie）：校对模型另写的一套解释。',
      '② 校对模型自己多塞的一条 →（Extra）：不应覆盖推荐译注。'
    ].join(NL);
    const items = TranslatorNotes.parse(proof, 'Donald Richie Kamagasaki 蟹工船', '');
    const lines = items.map(function(it){ return TranslatorNotes.formatItem(it); });
    document.getElementById('out').innerHTML = '';
    TranslatorNotes.render({ proof: proof, src: 'Donald Richie Kamagasaki 蟹工船', dst: '' });
    const box = document.querySelector('#tn-box');
    const shown = box ? Array.from(box.querySelectorAll('.tn-note')).map(function(n){ return n.textContent; }) : [];
    const importParsed = tsParseNoteLine('- 唐纳德·里奇 → 唐纳德·里奇（Donald Richie，1924-2013）：类别=人物，备注=美国作家、日本电影研究专家，长期旅居日本；建议入库=术语库');

    // 整本模式：TS_LAST_OUT 只有正文，逐章译注保存在 chapters[]._notes
    TS_LAST_OUT = '译文正文';
    TS_FILES.src = { chapters: [{ _notes: ['- 釜崎 → 釜崎（Kamagasaki）：类别=其他，备注=大阪日结劳工聚居区，1960年代改名“爱邻”；建议入库=术语库'] }] };
    const bookItems = TranslatorNotes.parse('## 四、注释建议' + NL + '① 釜崎 →（Kamagasaki）：错的说明', 'Kamagasaki', '');
    const bookLines = bookItems.map(function(it){ return TranslatorNotes.formatItem(it); });

    // 旧任务没有推荐译注：保留原行为，解析校对输出
    TS_LAST_OUT = '';
    TS_FILES.src = null;
    const fallback = TranslatorNotes.parse('## 四、注释建议' + NL + '① 福柯 →（Michel Foucault，1926-1984）：法国哲学家。', 'Michel Foucault', '');
    const fallbackLines = fallback.map(function(it){ return TranslatorNotes.formatItem(it); });

    return {
      ver: APP_VERSION,
      n: items.length,
      names: items.map(function(it){ return it.name; }),
      lines: lines,
      shown: shown,
      importNote: importParsed ? importParsed.note : '',
      importZh: importParsed ? importParsed.zh : '',
      bookLines: bookLines,
      fallbackLines: fallbackLines
    };
  });

  T('版本 4.73.0', res.ver === '4.73.0', res.ver);
  T('有推荐译注时译者注与推荐译注完全同一份', res.n === 3 && res.names.join('|') === '唐纳德·里奇|釜崎|《蟹工船》', JSON.stringify({ n: res.n, names: res.names }));
  T('推荐译注的原文、生卒年/年份与说明搬入箭头格式', res.lines[0] === '唐纳德·里奇 →（Donald Richie，1924-2013）：美国作家、日本电影研究专家，长期旅居日本' && res.lines[1] === '釜崎 →（Kamagasaki）：大阪日结劳工聚居区，1960年代改名“爱邻”' && res.lines[2] === '《蟹工船》 →（Kanikōsen / The Crab Cannery Ship，1929）：小林多喜二的无产阶级小说', JSON.stringify(res.lines));
  T('结果框直接显示与推荐译注一致的译文', res.shown.length === 3 && res.shown.join('|') === res.lines.join('|'), JSON.stringify(res.shown));
  T('翻译阶段入库解析不再把带逗号的备注截断', res.importZh === '唐纳德·里奇' && res.importNote === '美国作家、日本电影研究专家，长期旅居日本', JSON.stringify({ zh: res.importZh, note: res.importNote }));
  T('整本模式从章节 _notes 同步推荐译注并用它覆盖校对另写的注释', res.bookLines.length === 1 && res.bookLines[0] === '釜崎 →（Kamagasaki）：大阪日结劳工聚居区，1960年代改名“爱邻”', JSON.stringify(res.bookLines));
  T('没有推荐译注的旧任务仍可解析校对输出的注释', res.fallbackLines.length === 1 && /^福柯 →（Michel Foucault，1926-1984）：法国哲学家。$/.test(res.fallbackLines[0]), JSON.stringify(res.fallbackLines));
  T('页面全程无 JS 报错', errs.length === 0, errs.join(' | ').slice(0, 200));
  console.log(`PASS=${pass} FAIL=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FATAL', e && e.message); process.exit(1); });
