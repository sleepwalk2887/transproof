// v4.75 成书工坊：收集书稿、以优带劣回炉、统一译者注、成书体检与 Word / PDF 整书生成
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const NL0 = String.fromCharCode(10);
let pass = 0, fail = 0;
function T(name, ok, extra){ if(ok){ pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e && e.stack || e)));
  await page.goto('http://127.0.0.1:8123/index.html');
  await page.waitForTimeout(900);
  await page.click('[data-page="p-studio"]');
  await page.waitForTimeout(250);
  const r = await page.evaluate(async () => {
    const NL = String.fromCharCode(10);
    const out = {};
    try{
      out.ver = APP_VERSION;
      out.pageVisible = getComputedStyle(document.getElementById('p-studio')).display !== 'none';
      out.rules = (document.getElementById('st-rules-box') || {}).textContent || '';
      out.inKeys = (typeof ALL_KEYS !== 'undefined') && ALL_KEYS.indexOf('tp.studio') >= 0;
      const ex = [
        '唐纳德·里奇 →（Donald Richie，1924-2013）：美国作家、日本电影研究专家，长期旅居日本。',
        '釜崎 →（Kamagasaki）：大阪日结劳工聚居区，1960年代改名“爱邻”。',
        '《蟹工船》 →（Kanikōsen / The Crab Cannery Ship，1929）：小林多喜二的无产阶级小说。'
      ];
      out.ex = ex;
      out.parse1 = studioParseNoteLine('唐纳德·里奇 -> (Donald Richie，1924-2013) : 美国作家、日本电影研究专家，长期旅居日本');
      out.parsedThree = ex.map(studioParseNoteLine);
      out.badNote = studioParseNoteLine('这条不是译者注，只是普通正文。');
      const real7 = studioSplitTitle('异议日本第七章.docx', ['【版权声明】','本文遵循 CC BY-NC-SA 4.0 协议发布，仅供个人学习使用。','异议日本第七章','日本新左翼的奇异消亡','正文第一段。'].join(NL));
      const real1 = studioSplitTitle('异议日本第一章.docx', ['一．忍受不可忍受之事','正文第一段。'].join(NL));
      const real0 = studioSplitTitle('异议日本导言.docx', ['导论 挑战宁静崇拜','正文第一段。'].join(NL));
      const realN = studioSplitTitle('异议日本结论.docx', ['结论','若干主导动机','正文第一段。'].join(NL));
      out.realTitle = { r7: real7, r1: real1, r0: real0, rn: realN };
      const legacyNotes = studioSplitNotes(['正文。','','译者注释','1：abc（A）：说明','2：def（D）：说明','参考书目','《某书》'].join(NL));
      out.legacyNotes = { main:legacyNotes.main, notes:legacyNotes.notesBlock };
      out.bulletNote = studioParseNoteLine('\uf0b7 阿莱夫 →（Aleph）：奥姆真理教被剥夺法人地位后的新名称');
      out.bookGuess = studioGuessBookTitle(['异见日本第五章.docx','异议日本第一章.docx','异议日本导言.docx']);
      out.sortedTitles = (function(){ const tmp = { chapters:[ {title:'结论：若干主导动机'},{title:'第十二章 东京'},{title:'导论 挑战宁静崇拜'},{title:'第一章 起始'} ] }; studioSortChapters(tmp); return tmp.chapters.map(c=>c.title); })();
      out.dedupe = studioDedupeNotes(['1. 唐纳德·里奇 -> (Donald Richie，1924-2013) : 美国作家、日本电影研究专家，长期旅居日本', ex[1], ex[2], '- 釜崎 → (Kamagasaki)：大阪日结劳工聚居区，1960年代改名“爱邻”'].join(NL));
      const withTail = '正文第一段。' + NL + NL + '## 译者注（2 条）' + NL + NL + ex[0] + NL + ex[1] + NL + NL + '参考书目' + NL + '《某参考文献》';
      const sn = studioSplitNotes(withTail);
      out.splitMain = sn.main; out.splitNotes = sn.notesBlock;
      out.splitHeadings = studioSplitByChapters(['第一章 开始','甲章正文。','','第二章 继续','乙章正文。','','第三章 结束','丙章正文。'].join(NL)).map(c => ({ title: c.title, text: c.text }));
      const longRaw = (['甲'.repeat(55) + '。', '乙'.repeat(50) + '！', '丙'.repeat(70) + '？'].join(NL + NL));
      const chunks = studioSplitText(longRaw, 80);
      out.chunkInfo = { lens: chunks.map(x => x.length), allFit: chunks.every(x => x.length <= 80), sameText: chunks.join('').replace(/\s+/g, '') === longRaw.replace(/\s+/g, '') };
      const baseBook = { title:'异议日本', subtitle:'', author:'作者', translator:'译者', publisher:'', year:'', isbn:'' };
      const mk = (chapters) => ({ v:1, book:Object.assign({}, baseBook), chapters: chapters });
      const ckGood = studioCheck(mk([
        { id:'a', title:'第一章 开端', originalText:'第一章正文。', text:'第一章正文。' + NL + NL + '译者注（1 条）' + NL + NL + ex[0], benchmark:false, target:true, reviewed:true },
        { id:'b', title:'第二章 发展', originalText:'第二章正文。', text:'第二章正文。' + NL + NL + '译者注（1 条）' + NL + NL + ex[1], benchmark:true, target:false, reviewed:true }
      ]));
      out.ckGood = { ok:ckGood.ok, errors:ckGood.errors.map(x => x.text), warnings:ckGood.warnings.map(x => x.text) };
      const ckMissing = studioCheck(mk([
        { id:'a', title:'第八章 甲', originalText:'正文。', text:'正文。' + NL + NL + '译者注（1 条）' + NL + NL + ex[0], benchmark:true, target:false, reviewed:true },
        { id:'b', title:'第十章 乙', originalText:'正文。', text:'正文。' + NL + NL + '译者注（1 条）' + NL + NL + ex[2], benchmark:false, target:false, reviewed:true }
      ]));
      out.ckMissing = { ok:ckMissing.ok, warnings:ckMissing.warnings.map(x => x.text) };
      const ckEmpty = studioCheck(mk([{ id:'a', title:'第一章 空', originalText:'', text:'', benchmark:true, target:false, reviewed:false }]));
      out.ckEmpty = { ok:ckEmpty.ok, errors:ckEmpty.errors.map(x => x.text) };
      // 回炉流程（mock 模型）：正文修订 + 旧注与新注合并去重
      STUDIO = mk([
        { id:'c1', title:'第一章 早期', fileName:'1.docx', originalText:'这是第一章的旧译文。它有一些不够自然的地方，需要按照标杆章节的质量修改。第二段旧译文也同样需要处理，使语言更通顺自然，同时保持原意不变。' + NL + NL + '译者注（1 条）' + NL + NL + '旧注 →（Old）：旧注说明。', text:'这是第一章的旧译文。它有一些不够自然的地方，需要按照标杆章节的质量修改。第二段旧译文也同样需要处理，使语言更通顺自然，同时保持原意不变。' + NL + NL + '译者注（1 条）' + NL + NL + '旧注 →（Old）：旧注说明。', benchmark:false, target:true, reviewed:false },
        { id:'c2', title:'第二章 标杆', fileName:'2.docx', originalText:'标杆章节的正文写得很自然，句式简洁，译名统一。', text:'标杆章节的正文写得很自然，句式简洁，译名统一。' + NL + NL + '译者注（1 条）' + NL + NL + '标杆注 →（Bench）：标杆说明。', benchmark:true, target:false, reviewed:false }
      ]);
      out.profileText = studioProfileText(STUDIO);
      let calls = 0;
      const origCall = callModelSimple;
      callModelSimple = async function(sys, user, maxTok){
        calls++;
        if(String(sys).indexOf('回炉精校') >= 0){
          return { text:'【修订正文】' + NL + '这是第一章回炉后的译文。原先不够自然的地方已经按标杆章节的质量修改。第二段也已处理，语言更通顺自然，同时保持原意不变。', finishReason:'stop', usage:null };
        }
        return { text:'【译者注】' + NL + '旧注 →（Old）：旧注说明。' + NL + ex[0] + NL + ex[1] + NL + ex[2], finishReason:'stop', usage:null };
      };
      let rev = null;
      try{ rev = await studioReviewChapter(STUDIO.chapters[0], out.profileText); }
      finally{ callModelSimple = origCall; }
      const ch0 = STUDIO.chapters[0];
      const chNotes = studioSplitNotes(ch0.text);
      out.review = { calls:calls, rev:rev, reviewed:ch0.reviewed, text:ch0.text, summary:ch0.reviewSummary, notes:studioDedupeNotes(chNotes.notesBlock), notesBefore:ch0.notesBefore, notesAfter:ch0.notesAfter, saved:JSON.parse(localStorage.getItem('tp.studio') || 'null') };
      studioRender();
      out.uiAfterReview = { listHasDone: document.getElementById('st-list').textContent.indexOf('已回炉') >= 0, summaryHas: document.getElementById('st-summary').textContent.indexOf('已完成 1 章') >= 0 };
      const blocks = studioBuildBookBlocks(STUDIO);
      out.blocks = blocks;
      const prof = studioBookProfile(false);
      const xml = fmtBuildDocumentXml(prof, blocks);
      out.xml = { len:xml.length, pageBreak:xml.indexOf('w:type="page"') >= 0, center:xml.indexOf('w:jc w:val="center"') >= 0, titleSize:xml.indexOf('w:sz w:val="56"') >= 0, outline:xml.indexOf('w:outlineLvl') >= 0, noteSize:xml.indexOf('w:sz w:val="20"') >= 0, jcLeft:xml.indexOf('w:jc w:val="left"') >= 0 };
      const profPdf = studioBookProfile(true);
      const origFill = CanvasRenderingContext2D.prototype.fillText;
      const pageNumDraws = [];
      CanvasRenderingContext2D.prototype.fillText = function(text, x, y){ if(y > 780 && /^\d+$/.test(String(text))) pageNumDraws.push(String(text)); return origFill.apply(this, arguments); };
      let pr = null;
      try{ pr = await fmtRenderPdf(blocks, profPdf, null); } finally { CanvasRenderingContext2D.prototype.fillText = origFill; }
      out.pdf = { pages:pr.pages, chars:pr.chars, size:pr.blob ? pr.blob.size : 0, skipFirst:profPdf.pageNumbers && profPdf.pageNumbers.skipFirst, pageNumDraws:pageNumDraws };
      out.finalStud = { reviewed:ch0.reviewed, notes:ch0.notesAfter };
    }catch(e){ out.fatal = String(e && e.stack || e); }
    return out;
  });
  T('版本 4.75.0', r.ver === '4.75.0', r.ver || JSON.stringify(r));
  T('成书工坊页面可通过导航打开', r.pageVisible === true, String(r.pageVisible));
  T('规则与三个译者注示例已填入界面', /名称 →（原文信息）：说明/.test(r.rules || '') && /唐纳德·里奇/.test(r.rules || '') && /釜崎/.test(r.rules || '') && /蟹工船/.test(r.rules || ''), (r.rules || '').slice(0, 200));
  T('完整备份键包含成书工坊项目', r.inKeys === true, String(r.inKeys));
  T('旧式箭头与半角括号被规范成统一译者注格式', r.parse1 === '唐纳德·里奇 →（Donald Richie，1924-2013）：美国作家、日本电影研究专家，长期旅居日本', String(r.parse1));
  T('用户三种示例都符合新格式', JSON.stringify(r.parsedThree) === JSON.stringify(r.ex), JSON.stringify(r.parsedThree));
  T('普通句子不会被误认成译者注', r.badNote === '', String(r.badNote));
  T('真实书稿：版权页后的章标题与副标题正确识别，正文不含版权文字', r.realTitle && r.realTitle.r7.title === '第七章 日本新左翼的奇异消亡' && r.realTitle.r7.text === '正文第一段。' && r.realTitle.r1.title === '第一章 忍受不可忍受之事' && r.realTitle.r0.title === '导论 挑战宁静崇拜' && r.realTitle.rn.title === '结论：若干主导动机', JSON.stringify(r.realTitle));
  T('旧式「译者注释」小节被识别且不吞掉参考书目', r.legacyNotes && r.legacyNotes.main === '正文。' && r.legacyNotes.notes.indexOf('abc') >= 0 && r.legacyNotes.notes.indexOf('参考书目') < 0, JSON.stringify(r.legacyNotes));
  T('带私有区项目符号的旧注也能规范化', r.bulletNote === '阿莱夫 →（Aleph）：奥姆真理教被剥夺法人地位后的新名称', String(r.bulletNote));
  T('能从多个文件名推断书名，且结论排在所有章节之后', r.bookGuess === '异议日本' && r.sortedTitles[0] === '导论 挑战宁静崇拜' && r.sortedTitles[r.sortedTitles.length-1] === '结论：若干主导动机', JSON.stringify({g:r.bookGuess,s:r.sortedTitles}));
  T('重复和不同写法的同一条译者注会去重（保留 3 条）', Array.isArray(r.dedupe) && r.dedupe.length === 3 && r.dedupe[0].indexOf('唐纳德·里奇 →（Donald Richie，1924-2013）：') === 0, JSON.stringify(r.dedupe));
  T('章末译者注分节与正文分离，且不吞掉后面的参考书目', r.splitMain === '正文第一段。' && r.splitNotes.indexOf('唐纳德·里奇') >= 0 && r.splitNotes.indexOf('参考书目') < 0 && r.splitNotes.indexOf('某参考文献') < 0, JSON.stringify({ main:r.splitMain, notes:r.splitNotes }));
  T('整本书 DOCX 文本能按「第X章」切成 3 章', Array.isArray(r.splitHeadings) && r.splitHeadings.length === 3 && r.splitHeadings[1].title === '第二章 继续' && r.splitHeadings[2].text === '丙章正文。', JSON.stringify(r.splitHeadings));
  T('长文按 80 字分块且不丢字', r.chunkInfo && r.chunkInfo.allFit && r.chunkInfo.lens.length >= 3 && r.chunkInfo.sameText, JSON.stringify(r.chunkInfo));
  T('完整合格的书稿体检无错误无提醒', r.ckGood && r.ckGood.ok === true && r.ckGood.errors.length === 0 && r.ckGood.warnings.length === 0, JSON.stringify(r.ckGood));
  T('缺第九章会被体检提醒（不阻止生成前核对）', r.ckMissing && r.ckMissing.ok === true && r.ckMissing.warnings.some(x => x.indexOf('缺少 第 9 章') >= 0), JSON.stringify(r.ckMissing));
  T('空正文会被体检判为错误', r.ckEmpty && r.ckEmpty.ok === false && r.ckEmpty.errors.some(x => x.indexOf('正文为空') >= 0), JSON.stringify(r.ckEmpty));
  T('标杆档案包含标杆正文与译者注样例', /标杆章节/.test(r.profileText || '') && /标杆章节的正文写得很自然/.test(r.profileText || '') && /标杆注 →（Bench）：标杆说明/.test(r.profileText || ''), (r.profileText || '').slice(0, 160));
  T('回炉调用模型两次（正文一次 + 译者注一次）', r.review && r.review.calls === 2, JSON.stringify(r.review && { calls:r.review.calls, fatal:r.fatal }));
  T('回炉后正文被替换且标记为已回炉', r.review && r.review.reviewed === true && r.review.text.indexOf('这是第一章回炉后的译文。') === 0 && r.review.text.indexOf('这是第一章的旧译文') < 0, (r.review && r.review.text || '').slice(0, 120));
  T('旧注与新注合并去重为 4 条，全部符合统一格式', r.review && r.review.notes.length === 4 && r.review.notes.join(NL0).indexOf('唐纳德·里奇') >= 0 && r.review.notes.join(NL0).indexOf('釜崎') >= 0 && r.review.notes.join(NL0).indexOf('蟹工船') >= 0 && r.review.notes.join(NL0).indexOf('旧注 →（Old）：旧注说明。') >= 0, JSON.stringify(r.review && r.review.notes));
  T('章末只出现一个「译者注（4 条）」标题', r.review && r.review.text.split('译者注（').length === 2 && r.review.text.indexOf('译者注（4 条）') >= 0, (r.review && r.review.text || '').slice(-160));
    T('回炉统计写入章节摘要与本地存储', r.review && /回炉完成：正文 1 段/.test(r.review.summary) && /译者注 1 → 4 条/.test(r.review.summary) && !!(r.review.saved && r.review.saved.chapters && r.review.saved.chapters[0] && r.review.saved.chapters[0].reviewed), JSON.stringify({ summary:r.review && r.review.summary, saved:!!(r.review && r.review.saved) }));
  T('回炉后列表显示「已回炉」与完成统计', r.uiAfterReview && r.uiAfterReview.listHasDone && r.uiAfterReview.summaryHas, JSON.stringify(r.uiAfterReview));
  T('整书排版块含扉页、版权页、目录、章标题（另起页）与译者注', Array.isArray(r.blocks) && r.blocks[0].text === '异议日本' && r.blocks[0].fontSize === 28 && r.blocks.some(b => b.text === '版权信息' && b.pageBreak) && r.blocks.some(b => b.text === '目录' && b.pageBreak) && r.blocks.some(b => b.text === '第一章 早期' && b.pageBreak) && r.blocks.some(b => b.text === '译者注（4 条）' && b.kind === 2), JSON.stringify((r.blocks || []).slice(0, 12)));
  T('Word XML 支持分页、居中、字号与大纲级别', r.xml && r.xml.len > 3000 && r.xml.pageBreak && r.xml.center && r.xml.titleSize && r.xml.outline && r.xml.noteSize && r.xml.jcLeft, JSON.stringify(r.xml));
  T('PDF 整书成功渲染且首页不显示页码、后续页自动编号', r.pdf && r.pdf.pages >= 4 && r.pdf.chars > 50 && r.pdf.size > 1000 && r.pdf.skipFirst === 1 && r.pdf.pageNumDraws.indexOf('1') < 0 && r.pdf.pageNumDraws.indexOf('2') >= 0 && r.pdf.pageNumDraws.indexOf(String(r.pdf.pages)) >= 0, JSON.stringify(r.pdf));
  T('页面全程无 JS 报错', errs.length === 0, errs.join(' | ').slice(0, 300));
  if(r.fatal) console.log('FATAL: ' + r.fatal);
  console.log('PASS=' + pass + ' FAIL=' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FATAL', e && e.stack || e); process.exit(1); });