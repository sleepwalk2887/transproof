// v4.59：译文提取/译注入库/体检误报/维基查证 修复回归
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let pass = 0, fail = 0;
function T(name, ok){ if(ok){ pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name); } }
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html');
  await page.waitForTimeout(800);

  const r = await page.evaluate(() => {
    const out = {};
    const NL = String.fromCharCode(10);
    out.appv = (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '';

    // 1) 多章译文提取：不能只留第一章，也不能带译注段
    const multi = '# 译文' + NL + NL + '第一段。' + NL + NL + '第二段。' + NL + NL + '# 译注建议' + NL + '- 福柯 → 米歇尔·福柯（Michel Foucault，1926-1984）：类别=人物，备注=法国哲学家；建议入库=术语库' + NL + NL + '# 译文' + NL + NL + '第三章正文。' + NL + NL + '# 译注建议' + NL + '- 巴黎 → 巴黎（Paris）：类别=其他，备注=法国首都；建议入库=术语库';
    const body = extractTransText(multi) || '';
    out.bodyHas1 = body.indexOf('第一段') >= 0;
    out.bodyHas2 = body.indexOf('第二段') >= 0;
    out.bodyHas3 = body.indexOf('第三章正文') >= 0;
    out.bodyNoNote = body.indexOf('Michel Foucault') < 0 && body.indexOf('译注') < 0;
    const notes = extractTransNotes(multi) || [];
    out.notesLen = notes.length;
    out.notesBoth = notes.join('|').indexOf('福柯') >= 0 && notes.join('|').indexOf('巴黎') >= 0;

    // 2) 译注解析方向：中文名=zh，外文=foreign
    const p = tsParseNoteLine(notes[0] || '');
    out.parseZh = p ? p.zh : '';
    out.parseFo = p ? p.foreign : '';
    out.parseCat = p ? p.cat : '';
    out.parseNote = p ? p.note : '';
    out.parseDest = p ? p.dest : '';

    // 3) 入库去重 + 方向
    const oldTerms = TERMS.slice();
    const oldGloss = GLOSS.terms.slice();
    TERMS = [];
    GLOSS.terms = [];
    const r1 = tsImportNotes([p], 'terms');
    const r2 = tsImportNotes([p], 'terms');
    out.termsAdded = r1.added;
    out.termsDupSkipped = r2.skipped;
    out.termSrc = TERMS[0] ? TERMS[0].src : '';
    out.termDst = TERMS[0] ? TERMS[0].dst : '';
    const g1 = tsImportNotes([p], 'gloss');
    const g2 = tsImportNotes([p], 'gloss');
    out.glossAdded = g1.added;
    out.glossDupSkipped = g2.skipped;
    out.glossZh = GLOSS.terms[0] ? GLOSS.terms[0].zh : '';
    out.glossFo = GLOSS.terms[0] ? GLOSS.terms[0].foreign : '';
    GLOSS.terms = oldGloss; TERMS = oldTerms;

    // 4) 同名异译：前文吞字不误报；真异译要报
    const a1 = proNounAudit('法国哲学家卢梭（Jean-Jacques Rousseau）认为……卢梭（Jean-Jacques Rousseau）还说……', '');
    out.falseSame = a1.filter(x => x.t === '同名异译').length;
    const a2 = proNounAudit('卢梭（Jean-Jacques Rousseau）与卢骚（Jean-Jacques Rousseau）', '');
    out.trueSame = a2.filter(x => x.t === '同名异译').length;

    // 5) 疑似未译：括号里（含空格）不算漏译
    const a3 = proNounAudit('他在（ Jean-Jacques Rousseau 的书中）指出。', 'Jean-Jacques Rousseau wrote this.');
    out.bracketBare = a3.filter(x => x.t === '疑似未译').length;

    // 6) 一词多译：前文吞字不误报；真多译要报
    const t3 = '法国哲学家卢梭（Jean-Jacques Rousseau）与卢梭（Jean-Jacques Rousseau）';
    const tr1 = termAudit(t3, '');
    out.multiFalse = tr1.multi.length;
    const t4 = '卢梭（Jean-Jacques Rousseau）与卢骚（Jean-Jacques Rousseau）';
    const tr2 = termAudit(t4, '');
    out.multiTrue = tr2.multi.length;

    // 7) 维基相关性
    out.wAnti = wikiRelevant('卢梭', '卢梭的思想') === false;
    out.wOk = wikiRelevant('让-雅克·卢梭', '卢梭') === true;
    out.wShort = wikiRelevant('a', 'ab') === true;
    out.wZh = wikiRelevant('认识论（哲学）', '认识论') === true;
    out.wNit = wikiRelevant('任天堂', '认识论') === false;
    out.hasWikiPage = (typeof window.wikiPage === 'function');

    // 8) 历史颠倒数据纠偏
    GLOSS.terms = [{ zh: 'Michel Foucault', foreign: '米歇尔·福柯', tags: [], updated: 0 }];
    TERMS = [{ src: '米歇尔·福柯（Michel Foucault）', dst: 'Michel Foucault', cat: '人物', note: '' }];
    const rn = repairInvertedLexicon();
    out.repairN = rn;
    out.repairZh = GLOSS.terms[0].zh;
    out.repairFo = GLOSS.terms[0].foreign;
    out.repairSrc = TERMS[0].src;
    out.repairDst = TERMS[0].dst;
    GLOSS.terms = oldGloss; TERMS = oldTerms;

    // 9) gvPendingTerms 去重
    GLOSS.terms = [
      { id: 1, zh: '福柯', foreign: 'Michel Foucault', status: 'pending', updated: 2 },
      { id: 2, zh: '傅柯', foreign: 'michel foucault', status: 'pending', updated: 1 }
    ];
    out.pendingDedup = gvPendingTerms().length;
    GLOSS.terms = oldGloss;

    return out;
  });

  T('版本号格式正确', String(r.appv).indexOf('4.') === 0 && String(r.appv).split('.').length === 3);
  T('多章提取含第一章/第二章', r.bodyHas1 && r.bodyHas2);
  T('多章提取含后续章', r.bodyHas3);
  T('多章提取不带译注段', r.bodyNoNote);
  T('多章译注两条都收集', r.notesLen === 2 && r.notesBoth);
  T('译注解析 zh=米歇尔·福柯', r.parseZh === '米歇尔·福柯');
  T('译注解析 foreign=Michel Foucault', r.parseFo === 'Michel Foucault');
  T('译注解析 类别=人物', r.parseCat === '人物');
  T('译注解析 备注=法国哲学家', r.parseNote === '法国哲学家');
  T('译注解析 建议入库=术语库', r.parseDest === '术语库');
  T('术语入库 1 条', r.termsAdded === 1 && r.termSrc === 'Michel Foucault' && r.termDst === '米歇尔·福柯');
  T('术语重复入库被跳过', r.termsDupSkipped === 1);
  T('词库入库 1 条且方向正确', r.glossAdded === 1 && r.glossZh === '米歇尔·福柯' && r.glossFo === 'Michel Foucault');
  T('词库重复入库被跳过', r.glossDupSkipped === 1);
  T('同名异译：吞字不误报', r.falseSame === 0);
  T('同名异译：卢梭/卢骚 仍会报', r.trueSame === 1);
  T('疑似未译：括号内带空格不误报', r.bracketBare === 0);
  T('一词多译：吞字不误报', r.multiFalse === 0);
  T('一词多译：卢梭/卢骚 仍会报', r.multiTrue === 1);
  T('维基相关：反查不长词', r.wAnti === true);
  T('维基相关：全名含查询词', r.wOk === true);
  T('维基相关：短词保留旧行为', r.wShort === true);
  T('维基相关：去括号匹配', r.wZh === true);
  T('维基相关：不相关挡掉', r.wNit === true);
  T('wikiPage 已导出', r.hasWikiPage === true);
  T('历史颠倒 GLOSS 纠偏', r.repairN === 2 && r.repairZh === '米歇尔·福柯' && r.repairFo === 'Michel Foucault');
  T('历史颠倒 TERMS 纠偏', r.repairSrc === 'Michel Foucault' && r.repairDst === '米歇尔·福柯');
  T('待核验列表按外文去重', r.pendingDedup === 1);

  // 源码级断言
  const src = await page.evaluate(async () => {
    const a = await (await fetch('js/21-book-run.js')).text();
    const b = await (await fetch('js/28-book-proof.js')).text();
    return { hasCleanInBook: a.includes('extractTransText(translated)'), proof6000: b.includes('slice(0, 6000)'), proofMaxin: b.includes('MAXIN') };
  });
  T('整本翻译存正文前先清洗', src.hasCleanInBook);
  T('逐章校对不再 6000 字截断', !src.proof6000 && src.proofMaxin);
  T('无页面错误', errs.length === 0);

  await browser.close();
  console.log('\n  通过 ' + pass + ' / 失败 ' + fail);
  process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
