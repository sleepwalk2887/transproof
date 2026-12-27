// v4.67：译者注术语卡进入「输出与文档」工作台（可勾选/复制/导出）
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
      '## 一、修订后译文', '', '这里是校对后的正文。', '',
      '## 二、译者注 · 术语', '',
      '### 词条：representation', '本语境推荐：「表征」', '理由：强调概念的中介性。', '',
      '### 词条：agency', '本语境推荐：「能动性」', ''
    ].join(NL);
    LAST_OUT = proof;
    document.querySelector('#src').value = 'representation agency';
    document.querySelector('#dst').value = '表征 能动性';
    TranslatorNotes.render({ proof, src: 'representation agency', dst: '表征 能动性' });
    const sections = FMTExport.workspaceSections('work');
    const noteSec = sections.filter(function(s){ return s.notes === true; })[0] || null;
    const itemSame = TranslatorNotes.formatItem({ name: '旧金山', orig: 'San Francisco', what: '美国加州城市', zh: '在本语境中译为「旧金山」' });
    const itemDiff = TranslatorNotes.formatItem({ name: '表征', orig: 'representation', what: '术语', zh: '在本语境中译为「表征」：强调中介性' });

    window.__dl = [];
    window.dl = function(n, c, t){ window.__dl.push({ n: n, c: c }); };
    document.querySelector('#btn-copy').click();
    await new Promise(r => setTimeout(r, 120));
    const modalOpen = document.querySelector('#modal').classList.contains('on');
    const labels = Array.from(document.querySelectorAll('.copy-sec')).map(function(cb){
      const lbl = cb.closest('label');
      return lbl ? lbl.textContent : '';
    });
    const noteCb = Array.from(document.querySelectorAll('.copy-sec')).filter(function(cb){
      const lbl = cb.closest('label');
      return lbl && /译者注/.test(lbl.textContent);
    })[0] || null;
    const noteChecked = !!(noteCb && noteCb.checked);
    document.querySelector('#copy-all').click();
    document.querySelector('#out-filename').value = '带译者注的校对稿';
    document.querySelector('#out-md').click();
    await new Promise(r => setTimeout(r, 120));
    const md = window.__dl[0] || null;
    closeModal();
    return {
      nSections: sections.length,
      noteTitle: noteSec ? noteSec.title : '',
      noteContent: noteSec ? noteSec.content : '',
      itemSame: itemSame,
      itemDiff: itemDiff,
      modalOpen: modalOpen,
      labels: labels,
      noteChecked: noteChecked,
      md: md
    };
  });

  T('输出与文档中自动出现译者注节', res.nSections >= 2 && /译者注（2 条）/.test(res.noteTitle), JSON.stringify({ n: res.nSections, t: res.noteTitle }));
  T('译者注内容为箭头格式且保留中文语境', /表征 →（representation）：/.test(res.noteContent) && /强调概念的中介性/.test(res.noteContent), res.noteContent);
  T('中文语境与名称一致时省略', res.itemSame === '旧金山 →（San Francisco）：美国加州城市' && res.itemSame.indexOf('中文语境') < 0, res.itemSame);
  T('中文语境有额外解释时保留', res.itemDiff.indexOf('强调中介性') >= 0 && res.itemDiff.indexOf('表征 →（representation）：术语') === 0, res.itemDiff);
  T('输出弹窗列出译者注节且默认勾选', res.modalOpen && res.noteChecked && res.labels.some(function(x){ return /译者注（2 条）/.test(x); }), JSON.stringify(res.labels));
  T('导出 Markdown 包含箭头译者注', !!(res.md && res.md.n === '带译者注的校对稿.md' && res.md.c.indexOf('## 译者注') >= 0 && res.md.c.indexOf('表征 →（representation）：') >= 0 && res.md.c.indexOf('名称：表征') < 0), JSON.stringify(res.md));
  T('页面全程无 JS 报错', errs.length === 0, errs.join(' | ').slice(0, 200));
  console.log(`PASS=${pass} FAIL=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FATAL', e && e.message); process.exit(1); });
