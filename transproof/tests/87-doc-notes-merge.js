// v4.73：生成文档时把「译者注」和校对输出的「注释建议」合并为同一节，避免重复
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
  await page.waitForTimeout(800);

  const res = await page.evaluate(async () => {
    const NL = String.fromCharCode(10);
    localStorage.removeItem('tp.tnotes');
    const legacyProof = [
      '## 一、修订后译文', '', '旧任务译文。', '',
      '## 四、注释建议', '', '① 福柯 →（Michel Foucault，1926-1984）：法国哲学家。'
    ].join(NL);
    TS_LAST_OUT = '';
    TS_FILES.src = null;
    LAST_OUT = legacyProof;
    document.querySelector('#src').value = 'Michel Foucault';
    document.querySelector('#dst').value = '福柯';
    const legacySections = FMTExport.workspaceSections('work');
    const legacyNote = legacySections.filter(function(s){ return s.notes === true; })[0] || null;
    const legacyTitles = legacySections.map(function(s){ return s.title; });

    const rec = [
      '# 译注建议', '',
      '- 唐纳德·里奇 → 唐纳德·里奇（Donald Richie，1924-2013）：类别=人物，备注=美国作家、日本电影研究专家，长期旅居日本；建议入库=术语库',
      '- 釜崎 → 釜崎（Kamagasaki）：类别=其他，备注=大阪日结劳工聚居区，1960年代改名“爱邻”；建议入库=术语库'
    ].join(NL);
    TS_LAST_OUT = rec;
    TS_FILES.src = null;
    const proof = [
      '## 一、修订后译文', '', '校对正文。', '',
      '## 二、逐条批注', '', '- [误译] 示例批注。', '',
      '## 三、术语与争议点', '', '无', '',
      '## 四、注释建议', '', '① 唐纳德·里奇 →（Donald Richie）：校对模型另写的一套解释。', '② 校对模型多塞的一条 →（Extra）：应被合并去掉。'
    ].join(NL);
    LAST_OUT = proof;
    document.querySelector('#src').value = 'Donald Richie Kamagasaki';
    document.querySelector('#dst').value = '唐纳德·里奇 釜崎';
    const sections = FMTExport.workspaceSections('work');
    const noteSecs = sections.filter(function(s){ return /注释建议|译者注|尾注/.test(s.title); });
    const noteSec = noteSecs[0] || null;
    const titles = sections.map(function(s){ return s.title; });

    window.__dl = [];
    window.dl = function(n, c){ window.__dl.push({ n: n, c: c }); };
    FMTExport.openModal('work');
    const labels = Array.from(document.querySelectorAll('.copy-sec')).map(function(cb){
      const lbl = cb.closest('label');
      return lbl ? lbl.textContent : '';
    });
    const noteLabels = labels.filter(function(x){ return /注释建议|译者注|尾注/.test(x); });
    document.querySelector('#copy-all').click();
    document.querySelector('#out-filename').value = '合并译者注的校对稿';
    document.querySelector('#out-md').click();
    await new Promise(function(r){ setTimeout(r, 120); });
    const md = window.__dl[0] || null;
    if(typeof closeModal === 'function') closeModal();
    return {
      ver: APP_VERSION,
      legacyTitles: legacyTitles,
      legacyNoteTitle: legacyNote ? legacyNote.title : '',
      legacyNoteContent: legacyNote ? legacyNote.content : '',
      legacyNoteCount: legacySections.filter(function(s){ return /注释建议|译者注|尾注/.test(s.title); }).length,
      titles: titles,
      noteCount: noteSecs.length,
      noteTitle: noteSec ? noteSec.title : '',
      noteContent: noteSec ? noteSec.content : '',
      labels: labels,
      noteLabels: noteLabels,
      md: md
    };
  });

  T('版本 4.74.0', res.ver === '4.74.0', res.ver);
  T('旧任务只有一节译者注（不再保留注释建议原节）', res.legacyNoteCount === 1 && res.legacyTitles.indexOf('四、注释建议') < 0 && /^译者注（1 条）$/.test(res.legacyNoteTitle), JSON.stringify({ n: res.legacyNoteCount, t: res.legacyNoteTitle, all: res.legacyTitles }));
  T('旧任务注释内容仍完整保留', /^## 译者注/.test(res.legacyNoteContent) && res.legacyNoteContent.indexOf('福柯 →（Michel Foucault，1926-1984）：法国哲学家。') >= 0, res.legacyNoteContent);
  T('有推荐译注时文档只列一节译者注', res.noteCount === 1 && /^译者注（2 条）$/.test(res.noteTitle) && res.titles.indexOf('四、注释建议') < 0, JSON.stringify({ n: res.noteCount, t: res.noteTitle, all: res.titles }));
  T('合并后采用推荐译注，校对另写的注释被去掉', res.noteContent.indexOf('唐纳德·里奇 →（Donald Richie，1924-2013）：美国作家、日本电影研究专家，长期旅居日本') >= 0 && res.noteContent.indexOf('校对模型另写') < 0 && res.noteContent.indexOf('Extra') < 0, res.noteContent);
  T('弹窗标签中注释类只出现一次', res.noteLabels.length === 1 && /译者注（2 条）/.test(res.noteLabels[0]) && !/注释建议/.test(res.noteLabels[0]), JSON.stringify(res.noteLabels));
  T('导出 Markdown 只含一个译者注节', !!(res.md && res.md.c.indexOf('## 译者注') >= 0 && res.md.c.split('## 译者注').length === 2 && res.md.c.indexOf('注释建议') < 0 && res.md.c.indexOf('唐纳德·里奇 →（Donald Richie，1924-2013）') >= 0), JSON.stringify(res.md));
  T('页面全程无 JS 报错', errs.length === 0, errs.join(' | ').slice(0, 200));
  console.log('PASS=' + pass + ' FAIL=' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(function(e){ console.log('FATAL', e && e.message); process.exit(1); });
