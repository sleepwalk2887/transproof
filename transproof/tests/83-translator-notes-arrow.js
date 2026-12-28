// v4.69：译者注改为「名称 →（原文，生卒年/年份）：是什么」箭头格式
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
    const proof = [
      '## 四、注释建议', '',
      '① 唐纳德·里奇 →（Donald Richie，1924-2013）：美国作家、日本电影研究专家，长期旅居日本。',
      '② 釜崎 →（Kamagasaki）：大阪日结劳工聚居区，1960年代改名“爱邻”。',
      '③ 《蟹工船》 →（Kanikōsen / The Crab Cannery Ship，1929）：小林多喜二的无产阶级小说。'
    ].join(NL);
    const items = TranslatorNotes.parse(proof, 'Donald Richie Kamagasaki 蟹工船', '');
    const lines = items.map(function(it){ return TranslatorNotes.formatItem(it); });
    const malformed = TranslatorNotes.parse('## 四、注释建议' + NL + '釜崎 →Kamagasaki）：大阪日结劳工聚居区，1960年代改名“爱邻”', '', '');
    const out = document.getElementById('out');
    out.innerHTML = '';
    TranslatorNotes.render({ proof: proof, src: 'Donald Richie Kamagasaki 蟹工船', dst: '' });
    const box = document.querySelector('#tn-box');
    const noteNodes = Array.from(box.querySelectorAll('.tn-note')).map(function(n){ return n.textContent; });
    const hasOldRows = box.querySelectorAll('.tn-row').length;
    let copied = '';
    try {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function(t){ copied = String(t); return Promise.resolve(); } } });
    } catch (e) {}
    const allBtn = box.querySelector('#tn-copy-all');
    if (allBtn) allBtn.click();
    await new Promise(function(r){ setTimeout(r, 40); });
    LAST_OUT = proof;
    document.querySelector('#src').value = 'Donald Richie Kamagasaki 蟹工船';
    document.querySelector('#dst').value = '唐纳德·里奇 釜崎 《蟹工船》';
    TranslatorNotes.render({ proof: proof, src: 'Donald Richie Kamagasaki 蟹工船', dst: '唐纳德·里奇 釜崎 《蟹工船》' });
    const sections = FMTExport.workspaceSections('work');
    const noteSec = sections.filter(function(s){ return s.notes === true; })[0] || null;
    const md = TranslatorNotes.toMarkdown(items);
    const noteTpl = TPL.note || '';
    const p1 = (TPL.outPass1 || []).join(NL);
    const p2 = (TPL.outPass2 || []).join(NL);
    return {
      ver: APP_VERSION,
      names: items.map(function(it){ return it.name; }),
      origs: items.map(function(it){ return it.orig; }),
      metas: items.map(function(it){ return it.meta; }),
      lines: lines,
      malformed: malformed.map(function(it){ return TranslatorNotes.formatItem(it); }),
      noteNodes: noteNodes,
      copyButtons: box.querySelectorAll('.tn-copy').length,
      hasOldRows: hasOldRows,
      copied: copied,
      md: md,
      noteTitle: noteSec ? noteSec.title : '',
      noteContent: noteSec ? noteSec.content : '',
      noteTpl: noteTpl,
      p1: p1,
      p2: p2
    };
  });

  T('版本 4.72.0', res.ver === '4.72.0', res.ver);
  T('解析三条箭头译者注', res.names.length === 3 && res.names[0] === '唐纳德·里奇' && res.names[1] === '釜崎' && res.names[2] === '《蟹工船》', JSON.stringify(res.names));
  T('原文与生卒年/年份分开保留', res.origs[0] === 'Donald Richie' && res.metas[0] === '1924-2013' && res.metas[2] === '1929', JSON.stringify({ o: res.origs, m: res.metas }));
  T('人物格式正确', res.lines[0] === '唐纳德·里奇 →（Donald Richie，1924-2013）：美国作家、日本电影研究专家，长期旅居日本。', res.lines[0]);
  T('地点格式正确', res.lines[1] === '釜崎 →（Kamagasaki）：大阪日结劳工聚居区，1960年代改名“爱邻”。', res.lines[1]);
  T('作品格式正确', res.lines[2] === '《蟹工船》 →（Kanikōsen / The Crab Cannery Ship，1929）：小林多喜二的无产阶级小说。', res.lines[2]);
  T('缺左括号的箭头行也能解析', res.malformed.length === 1 && res.malformed[0].indexOf('釜崎 →（Kamagasaki）：') === 0, JSON.stringify(res.malformed));
  T('结果框渲染三条箭头注且无旧四栏', res.noteNodes.length === 3 && res.noteNodes.join('|') === res.lines.join('|') && res.hasOldRows === 0, JSON.stringify({ n: res.noteNodes.length, rows: res.hasOldRows }));
  T('每条有复制按钮，复制全部为箭头文本', res.copyButtons === 3 && res.copied.indexOf('唐纳德·里奇 →（Donald Richie，1924-2013）：') >= 0 && res.copied.indexOf('《蟹工船》 →（Kanikōsen / The Crab Cannery Ship，1929）：') >= 0, res.copied);
  T('导出 Markdown 使用箭头译者注', res.md.indexOf('## 译者注') === 0 && res.md.indexOf('唐纳德·里奇 →（Donald Richie，1924-2013）：') >= 0, res.md);
  T('输出工作台自动挂出译者注节', /^译者注（3 条）$/.test(res.noteTitle) && res.noteContent.indexOf('釜崎 →（Kamagasaki）：') >= 0, JSON.stringify({ t: res.noteTitle, c: res.noteContent }));
  T('提示词要求箭头格式、三类示例与不确定不编', res.noteTpl.indexOf('→（') >= 0 && res.noteTpl.indexOf('唐纳德·里奇') >= 0 && res.noteTpl.indexOf('釜崎') >= 0 && res.noteTpl.indexOf('蟹工船') >= 0 && res.noteTpl.indexOf('生卒年') >= 0 && res.noteTpl.indexOf('中文语境') >= 0 && res.noteTpl.indexOf('不确定') >= 0 && res.noteTpl.indexOf('宁缺毋滥') >= 0, res.noteTpl.slice(0, 400));
  T('一校/二校输出格式都含注释建议节', /## 四、注释建议/.test(res.p1) && /## 四、注释建议/.test(res.p2));
  T('页面全程无 JS 报错', errs.length === 0, errs.join(' | ').slice(0, 200));
  console.log(`PASS=${pass} FAIL=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FATAL', e && e.message); process.exit(1); });
