// v4.60：套模板导出 Word / PDF 新功能回归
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

  const r = await page.evaluate(async () => {
    const out = {};
    const NL = String.fromCharCode(10);
    out.ver = (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '';
    out.hasFmt = !!(window.FMTExport && typeof window.FMTExport.buildDocxBlob === 'function');
    out.fns = !!window.FMTExport;
    out.btn1 = !!document.querySelector('#btn-docfmt');
    out.btn2 = !!document.querySelector('#ts-btn-docfmt');
    out.card = !!document.querySelector('#fmt-card') && !!document.querySelector('#fmt-set-file') && !!document.querySelector('#fmt-set-clear');
    out.key = ALL_KEYS.indexOf('tp.docfmt') >= 0;

    const blocks = FMTExport.parseMs('# 第一章 起' + NL + NL + '这是**第一段**正文，讲一件很长的事情。' + NL + NL + '## 小节' + NL + NL + '第二段正文。');
    out.bCount = blocks.length;
    out.b0 = blocks[0] && blocks[0].kind;
    out.b0t = blocks[0] ? blocks[0].runs.map(function(x){return x.text;}).join('') : '';
    out.b2 = blocks[2] && blocks[2].kind;
    out.bold = !!(blocks[1] && blocks[1].runs && blocks[1].runs.some(function(x){ return x.bold && x.text === '第一段'; }));
    let allTxt = blocks.map(b => b.runs.map(x => x.text).join('')).join('');
    out.parseKeep = allTxt.indexOf('第一章 起') >= 0 && allTxt.indexOf('第一段正文') >= 0 && allTxt.indexOf('第二段正文') >= 0;

    const prof = FMTExport.defaultProfile();
    out.pageW = Math.round(prof.page.w);
    out.pageH = Math.round(prof.page.h);
    out.bodySz = prof.pdf.body.fontSize;

    const xml = FMTExport.buildDocumentXml(prof, blocks);
    const xmlTxt = xml.replace(/<[^>]+>/g, ''); out.xmlHas = xmlTxt.indexOf('第一章 起') >= 0 && xmlTxt.indexOf('第一段正文') >= 0 && xmlTxt.indexOf('第二段正文') >= 0;
    out.xmlW = xml.indexOf('<w:body>') >= 0 && xml.indexOf('<w:sectPr') >= 0;

    // 大量文字排版：必须不丢字且多页
    const longBlocks = [];
    for(let i = 0; i < 120; i++) longBlocks.push(FMTExport.parseMs('第' + i + '段：这是一个用来测试分页的中文段落，包含 English words 和数字 123。' + NL)[0]);
    let layOk = true, pagesN = 0, layMsg = '';
    try { const lay = FMTExport.layoutPages(longBlocks, prof); pagesN = lay.pages.length; } catch(e){ layOk = false; layMsg = String(e && e.message || e); }
    out.layOk = layOk; out.pagesN = pagesN; out.layMsg = layMsg;
    let tokenTxt = '';
    try {
      const lay = FMTExport.layoutPages(longBlocks, prof);
      for(const pg of lay.pages) for(const ln of pg.lines) for(const t of ln.tokens) tokenTxt += t.text;
    } catch(e) {}
    const want = longBlocks.map(b => b.runs.map(x => x.text).join('')).join('').replace(/\s+/g, '');
    out.layTextOk = tokenTxt.replace(/\s+/g, '') === want;

    // 模板解析：造一个带格式的 docx
    await loadLib('JSZip', FMT_JSZIP_URLS);
    const JSZip = window.JSZip;
    const z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      '<w:p><w:pPr><w:spacing w:line="480" w:lineRule="auto"/><w:ind w:firstLine="640"/></w:pPr><w:r><w:rPr><w:rFonts w:eastAsia="楷体" w:ascii="Times New Roman"/><w:sz w:val="32"/></w:rPr><w:t>样例正文第一段</w:t></w:r></w:p>' +
      '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="40"/></w:rPr><w:t>样例标题</w:t></w:r></w:p>' +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="851" w:footer="992" w:gutter="0"/></w:sectPr>' +
      '</w:body></w:document>');
    const zb = await z.generateAsync({ type: 'arraybuffer' });
    let tpl = null, tplErr = '';
    try { tpl = await FMTExport.parseTemplateBuffer(zb, '样例.docx'); } catch(e){ tplErr = String(e && e.message || e); }
    out.tplOk = !!tpl;
    out.tplErr = tplErr;
    if(tpl){
      out.tplW = Math.round(tpl.page.w);
      out.tplSummary = (tpl.summary || '');
      out.tplBodyRPr = tpl.formats && tpl.formats.body && tpl.formats.body.rPr || '';
      out.tplBodyPPr = tpl.formats && tpl.formats.body && tpl.formats.body.pPr || '';
      out.tplSz = tpl.pdf && tpl.pdf.body && tpl.pdf.body.fontSize;
      out.tplFont = tpl.pdf && tpl.pdf.body && tpl.pdf.body.fontEastAsia;
      out.tplFirst = tpl.pdf && tpl.pdf.body && tpl.pdf.body.firstLine;
      // 用模板生成 xml → 应带楷体
      const tx = FMTExport.buildDocumentXml(tpl, blocks);
      out.tplXmlFont = tx.indexOf('楷体') >= 0;
      // 新文档不能带样例正文
      out.tplNoSampleText = tx.indexOf('样例正文第一段') < 0 && tx.indexOf('样例标题') < 0;
    }

    // 生成 docx 包：JSZip 解包验证
    let docxSize = 0, docxXml = '', docxErr = '';
    try {
      const blob = await FMTExport.buildDocxBlob(prof, blocks);
      docxSize = blob.size;
      const arr = await blob.arrayBuffer();
      const zz = await JSZip.loadAsync(arr);
      docxXml = await zz.file('word/document.xml').async('string');
      out.docxHasRel = !!zz.file('_rels/.rels') && !!zz.file('[Content_Types].xml');
    } catch(e){ docxErr = String(e && e.message || e); }
    out.docxSize = docxSize; out.docxErr = docxErr;
    const docxTxt = docxXml.replace(/<[^>]+>/g, ''); out.docxTextOk = docxTxt.indexOf('第一章 起') >= 0 && docxTxt.indexOf('第一段正文') >= 0 && docxTxt.indexOf('第二段正文') >= 0 && docxTxt.indexOf('样例正文第一段') < 0;

    // 生成 pdf：检查魔数与大小
    let pdfSize = 0, pdfHead = '', pdfErr = '', pdfPages = 0;
    try {
      const small = FMTExport.parseMs('中文测试 PDF 生成，English and 123。' + NL + NL + '第二段。');
      const res = await FMTExport.renderPdf(small, prof);
      pdfSize = res.blob.size; pdfPages = res.pages;
      const headBuf = await res.blob.slice(0, 8).arrayBuffer();
      pdfHead = String.fromCharCode.apply(null, new Uint8Array(headBuf));
    } catch(e){ pdfErr = String(e && e.message || e); }
    out.pdfSize = pdfSize; out.pdfHead = pdfHead; out.pdfErr = pdfErr; out.pdfPages = pdfPages;

    // 来源：翻译多章不丢
    const oldTS = (typeof TS_LAST_OUT !== 'undefined') ? TS_LAST_OUT : '';
    TS_LAST_OUT = '# 译文' + NL + NL + '第一章译文。' + NL + NL + '# 译注建议' + NL + '- 词 → 译：类别=概念' + NL + NL + '# 译文' + NL + NL + '第二章译文。';
    const s1 = FMTExport.sourceInfo('trans');
    out.srcTransOk = s1.text.indexOf('第一章译文') >= 0 && s1.text.indexOf('第二章译文') >= 0 && s1.text.indexOf('译注建议') < 0;
    TS_LAST_OUT = oldTS;

    const oldL = (typeof LAST_OUT !== 'undefined') ? LAST_OUT : '';
    LAST_OUT = '## 一、修订后译文' + NL + '校对后的第一段。' + NL + NL + '校对后的第二段。' + NL + NL + '## 二、逐处修订说明' + NL + '- 说明不算正文';
    const s2 = FMTExport.sourceInfo('work');
    out.srcWorkOk = s2.text.indexOf('校对后的第一段') >= 0 && s2.text.indexOf('校对后的第二段') >= 0;
    LAST_OUT = oldL;

    return out;
  });

  T('FMTExport 已加载', r.hasFmt && r.fns);
  T('校对工具栏有「按模板生成」按钮', r.btn1);
  T('翻译工具栏有「套模板出 Word/PDF」按钮', r.btn2);
  T('设置页模板卡完整', r.card);
  T('备份键包含 tp.docfmt', r.key);
  T('parseMs：标题与段落正确', r.bCount === 4 && r.b0 === 1 && String(r.b0t||'').indexOf('第一章 起') >= 0 && r.b2 === 2, JSON.stringify([r.bCount, r.b0, r.b0t, r.b2]));
  T('parseMs：粗体切分', r.bold);
  T('parseMs：文字不丢', r.parseKeep);
  T('默认版式 A4', Math.abs(r.pageW - 595) <= 2 && Math.abs(r.pageH - 842) <= 2, r.pageW + 'x' + r.pageH);
  T('默认正文字号 10.5', Math.abs(r.bodySz - 10.5) < 0.01);
  T('Word 文档 XML 含全部正文与 sectPr', r.xmlHas && r.xmlW);
  T('长文排版多页且不丢字', r.layOk && r.pagesN >= 2 && r.layTextOk, r.layMsg + ' pages=' + r.pagesN);
  T('样例 .docx 识别成功', r.tplOk, r.tplErr);
  T('模板页面/字体/字号读出', r.tplOk && Math.abs(r.tplW - 595) <= 2 && String(r.tplFont).indexOf('楷体') >= 0 && Math.abs(r.tplSz - 16) < 0.2 && r.tplFirst > 0, JSON.stringify([r.tplW, r.tplFont, r.tplSz, r.tplFirst]));
  T('模板摘要包含字体与行距', r.tplOk && r.tplSummary.indexOf('楷体') >= 0 && r.tplSummary.indexOf('2.0') >= 0, r.tplSummary);
  T('新文档套用模板字体', r.tplOk && r.tplXmlFont);
  T('新文档不带入样例正文', r.tplOk && r.tplNoSampleText);
  T('docx 包结构完整且正文完整', r.docxSize > 3000 && r.docxHasRel && r.docxTextOk, r.docxErr + ' size=' + r.docxSize);
  T('PDF 魔数与大小正确', r.pdfSize > 1500 && r.pdfHead.indexOf('%PDF') === 0, r.pdfErr + ' head=' + r.pdfHead + ' size=' + r.pdfSize);
  T('翻译来源：多章全含、译注剔除', r.srcTransOk);
  T('校对来源：修订后译文全含', r.srcWorkOk);
  T('页面无 JS 报错', errs.length === 0, errs.join(' | '));

  await browser.close();
  console.log('PASS=' + pass + ' FAIL=' + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(1); });
