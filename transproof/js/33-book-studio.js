/* ═══════════════════════════════════════════════════════════════
   v4.75.0 · 成书工坊（DOCX 整书收集 · 以优带劣回炉 · 译者注统一 · 成书体检 · Word/PDF）
   纯本地：书稿只存在浏览器 localStorage，不上传。
   ═══════════════════════════════════════════════════════════════ */
var STUDIO_KEY = 'tp.studio';
var ST_BUSY = false;
var ST_STOP = false;
var ST_LAST_CHECK = null;
var ST_MSG = '';

var STUDIO_NOTE_EXAMPLES = [
  '唐纳德·里奇 →（Donald Richie，1924-2013）：美国作家、日本电影研究专家，长期旅居日本。',
  '釜崎 →（Kamagasaki）：大阪日结劳工聚居区，1960年代改名\u201c爱邻\u201d。',
  '《蟹工船》 →（Kanikōsen / The Crab Cannery Ship，1929）：小林多喜二的无产阶级小说。'
];

var STUDIO_NOTE_RULES = [
  '正文只做忠实、通顺、规范的修订：不增删情节、事实与段落，不改原意，不写总结或评论。',
  '把生硬、翻译腔的表达改成自然中文；统一人名、地名、机构、作品、事件等译名，与标杆章节保持一致。',
  '保留原有分段、数字、年代、引号、专名原文；不随意合并或拆分段落。',
  '所有译者注统一放在章末，标题为「译者注（N 条）」。',
  '每条译者注一行，基本格式为：名称 →（原文信息）：说明。',
  '人物：写清原文名、生卒年（确定时）、身份，并挑最重要的作品、思想、行动或事件简述。',
  '地名/街区/机构/事件：写清外文或罗马字，并用一句话说明它在原文语境中是什么、为什么值得注。',
  '作品：写《中文名》→（原文名 / 英文名，年份）：作者、体裁与地位；冷门作品选择性概括主题，耳熟能详的不用过多介绍。',
  '只注普通中文读者可能不知道的专名、背景与语境；中文语境与其一致或属于常识的不注。',
  '宁缺毋滥：对原文拼写、生卒年、年份、数字或事实没有把握时不要编造，宁可不注。',
  '与章节中已有合格译者注合并去重；删掉「建议入库」「待补」「TODO」「（此处）」之类操作残留。'
];

function studioDefaults(){
  return {
    v: 1,
    book: { title:'', subtitle:'', author:'', translator:'', publisher:'', year:'', isbn:'' },
    chapters: [],
    updatedAt: 0
  };
}
function studioNewId(){
  return 'st_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}
function studioNorm(s){
  return String(s == null ? '' : s).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}
function studioNormalizeState(obj){
  var d = studioDefaults();
  if(!obj || typeof obj !== 'object') return d;
  var st = Object.assign({}, d, obj);
  st.book = Object.assign({}, d.book, (obj.book && typeof obj.book === 'object') ? obj.book : {});
  st.chapters = Array.isArray(obj.chapters) ? obj.chapters : [];
  st.chapters.forEach(function(c){
    if(!c || typeof c !== 'object') return;
    if(!c.id) c.id = studioNewId();
    if(typeof c.text !== 'string') c.text = String(c.text == null ? '' : c.text);
    if(typeof c.originalText !== 'string') c.originalText = c.text;
    c.title = String(c.title == null ? '' : c.title);
    c.benchmark = !!c.benchmark;
    c.target = !!c.target;
    c.reviewed = !!c.reviewed;
    c.reviewWarnings = Array.isArray(c.reviewWarnings) ? c.reviewWarnings : [];
    c.reviewSummary = String(c.reviewSummary || '');
  });
  return st;
}
function studioLoad(){
  try{
    var raw = localStorage.getItem(STUDIO_KEY);
    if(!raw) return studioDefaults();
    return studioNormalizeState(JSON.parse(raw));
  }catch(e){ return studioDefaults(); }
}
function studioSave(){
  try{
    STUDIO.updatedAt = Date.now();
    localStorage.setItem(STUDIO_KEY, JSON.stringify(STUDIO));
    return true;
  }catch(e){
    try{ toast('保存书稿失败：浏览器存储空间不足，请先导出项目备份', 'e'); }catch(_){}
    return false;
  }
}
var STUDIO = studioLoad();function studioEsc(s){
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function studioSafeName(s){
  return String(s || '书稿').replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '').slice(0, 60) || '书稿';
}
function studioBookTitle(st){
  var t = st && st.book && String(st.book.title || '').trim();
  return t || '未命名书稿';
}
function studioCnNum(s){
  s = String(s || '').trim();
  if(/^\d+$/.test(s)) return parseInt(s, 10);
  if(/^[０-９]+$/.test(s)) return parseInt(s.replace(/[０-９]/g, function(ch){ return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); }), 10);
  var map = { '零':0, '〇':0, '一':1, '二':2, '两':2, '三':3, '四':4, '五':5, '六':6, '七':7, '八':8, '九':9 };
  var n = 0, cur = 0;
  for(var i = 0; i < s.length; i++){
    var ch = s.charAt(i);
    if(ch === '十'){ n += (cur || 1) * 10; cur = 0; }
    else if(ch === '百'){ n += (cur || 1) * 100; cur = 0; }
    else if(map[ch] != null){ cur = map[ch]; }
  }
  return n + cur;
}
function studioTitleRank(title){
  var t = String(title || '').replace(/\s+/g, '');
  t = t.replace(/^[一二三四五六七八九十]+[、.．]/, '').replace(/^(?:异议|异见)(?:日本)?/, '');
  if(/^(导言|导论|引言|前言|序言|自序|译者序|译序|绪论|绪言|楔子|序幕)/.test(t)) return 100;
  if(/^(结论|结语|后记|跋|尾声|终章)/.test(t)) return 2000;
  var m = t.match(/^第\s*([0-9０-９一二三四五六七八九十百零〇两]+)\s*[章回节卷部篇]/);
  if(m) return 1000 + studioCnNum(m[1]);
  return 5000;
}
function studioCleanTitle(t){
  t = String(t || '').replace(/^\uFEFF/, '').replace(/^#+\s*/, '').trim();
  t = t.replace(/^[一二三四五六七八九十]+[、.．]\s*/, '').replace(/^(?:异议|异见)(?:日本)?\s*/, '');
  var m = t.match(/^(第\s*[0-9０-９一二三四五六七八九十百零〇两]+\s*[章回节卷部篇](?:\s+.+)?)$/);
  if(m && t.length <= 50) return m[1].replace(/\s+/g, ' ').trim();
  return t.replace(/^《|》$/g, '').trim();
}
function studioTitleFromFile(fileName){
  var base = String(fileName || '').replace(/\.[^.]+$/, '').replace(/^.*[\\\/]/, '').trim();
  var m = base.match(/第\s*[0-9０-９一二三四五六七八九十百零〇两]+\s*[章回节卷部篇](?:[\s_\-—]+.*)?$/);
  if(m) return m[0].replace(/[\s_]+/g, ' ').trim();
  return base || '未命名章节';
}
function studioChapterLabelFromFile(fileName){
  var base = String(fileName || '').replace(/\.[^.]+$/, '').replace(/^.*[\\\/]/, '').trim();
  var m = base.match(/第\s*([0-9０-９一二三四五六七八九十百零〇两]+)\s*[章回节卷部篇]/);
  if(m) return '第' + m[1] + '章';
  if(/导言|导论/.test(base)) return '导言';
  if(/结论|结语/.test(base)) return '结论';
  return '';
}
function studioCleanSubtitle(t){
  return String(t || '').replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').replace(/^《|》$/g, '').replace(/\s+/g, ' ').trim();
}
function studioGuessBookTitle(fileNames){
  var cnt = {}, order = [];
  (fileNames || []).forEach(function(n){
    var base = String(n || '').replace(/\.[^.]+$/, '').replace(/^.*[\\\/]/, '').trim();
    var m = base.match(/^(.+?)(?:\s*(?:第\s*[0-9０-９一二三四五六七八九十百零〇两]+\s*[章回节卷部篇]|导言|导论|前言|序言|结论|结语|后记))/);
    if(!m) return;
    var k = studioCleanSubtitle(m[1]).replace(/[_\-\s]+$/, '');
    if(!k) return;
    if(!cnt[k]){ cnt[k] = 0; order.push(k); }
    cnt[k]++;
  });
  var best = '', bn = 0;
  order.forEach(function(k){ if(cnt[k] > bn){ best = k; bn = cnt[k]; } });
  return best;
}
function studioSortChapters(st){
  st = st || STUDIO;
  var arr = st.chapters.map(function(c, i){ return { c:c, i:i, r:studioTitleRank(c.title) }; });
  arr.sort(function(a, b){
    if(a.r === 5000 && b.r === 5000) return a.i - b.i;
    if(a.r !== b.r) return a.r - b.r;
    return a.i - b.i;
  });
  st.chapters = arr.map(function(x){ return x.c; });
}
var STUDIO_SECTION_RE = /^(?:#{1,6}\s*)?(?:\*\*)?(?:译者注释|译者注|注释建议|尾注|注释)(?:\s*[：:]\s*|\s*[·・•][^\n]{0,24}|\s*[（(]\s*[0-9一二三四五六七八九十百零〇两]*\s*条?\s*[）)])?\s*(?:\*\*)?\s*$/;
var STUDIO_HEAD_RE = /^(译名对照表?|注释|尾注|参考书目|参考文献|参考资料|延伸阅读|致谢|索引|人物表|大事记)\s*$/;
function studioNoteRegex(){
  return /^[\s>*\-]*[《「【]?[^→\n]{1,48}[》」】]?\s*→\s*[（(][^）)\n]{1,160}[）)]\s*[：:]\s*\S/;
}
function studioParseNoteLine(line){
  var s = String(line || '').replace(/^[\s\ufeff>*\-•·◦▪\uf0b7\uf0a7\uf0d8]+/, '').replace(/^(?:\d+[.、)）]|[（(]\d+[）)]|[一二三四五六七八九十]+[、．.])\s*/, '').replace(/^>\s*/, '').trim();
  if(!s) return '';
  if(/^(建议入库|待补|待确认|TODO|TBD|占位|示例文本|（此处）|\(此处\))/i.test(s)) return '';
  s = s.replace(/\s*(?:→|->)\s*/, ' → ').replace(/\s*[：:]\s*/, function(){ return '：'; });
  var m = s.match(/^(.+?)\s*→\s*[（(]\s*([^）)]+?)\s*[）)]\s*[：:]\s*(.+)$/);
  if(!m) return '';
  return m[1].trim() + ' →（' + m[2].trim() + '）：' + m[3].trim();
}
function studioSplitNotes(text){
  var body = studioNorm(text);
  var lines = body.split('\n');
  var idx = -1;
  lines.forEach(function(ln, i){ if(idx < 0 && STUDIO_SECTION_RE.test(ln.trim())) idx = i; });
  var notesBlock = '', main = body;
  if(idx >= 0){
    var nl2 = [];
    for(var j = idx + 1; j < lines.length; j++){
      if(STUDIO_HEAD_RE.test(lines[j].trim())) break;
      nl2.push(lines[j]);
    }
    notesBlock = nl2.join('\n');
    main = lines.slice(0, idx).join('\n');
  }else{
    var nl = [];
    var keep = [];
    var inNotes = false;
    lines.forEach(function(ln){
      var t = ln.trim();
      if(STUDIO_SECTION_RE.test(t)){ inNotes = true; return; }
      if(inNotes && STUDIO_HEAD_RE.test(t)){ inNotes = false; keep.push(ln); return; }
      if(inNotes){
        if(studioParseNoteLine(ln)) nl.push(ln);
        else if(t === '') nl.push('');
        else { inNotes = false; keep.push(ln); }
      }else keep.push(ln);
    });
    if(nl.filter(function(x){ return x.trim(); }).length >= 2){
      notesBlock = nl.join('\n');
      main = keep.join('\n');
    }
  }
  return { main: main.trim(), notesBlock: notesBlock };
}
function studioDedupeNotes(text){
  var seen = {};
  var list = Array.isArray(text) ? text : String(text || '').split(/\n+/);
  return list.map(function(ln){ return studioParseNoteLine(ln); }).filter(function(ln){
    if(!ln) return false;
    var key = ln.replace(/\s+/g, '').replace(/[，,。.；;：:、（）()「」《》【】\u201c\u201d"']/g, '').toLowerCase();
    if(seen[key]) return false;
    seen[key] = true;
    return true;
  });
}
function studioHeadingLine(line){
  var t = String(line || '').trim();
  if(!t || t.length > 44) return '';
  if(/[。！？；，,]$/.test(t)) return '';
  var u = t.replace(/^[一二三四五六七八九十]+[、.．]\s*/, '').replace(/^(?:异议|异见)(?:日本)?\s*/, '').replace(/^\*+|\*+$/g, '').trim();
  if(/^(导言|导论|引言|序言|前言|自序|译者序|译序|绪论|绪言|楔子|序幕|结论|结语|后记|跋|尾声|终章)(\s|$)/.test(u)) return u;
  if(/^第\s*[0-9０-９一二三四五六七八九十百零〇两]+\s*[章回节卷部篇](\s+.*)?$/.test(u)) return u;
  return '';
}
function studioSplitByChapters(raw){
  var text = studioNorm(raw);
  var lines = text.split('\n');
  var out = [];
  var cur = null;
  var pre = [];
  lines.forEach(function(ln){
    var h = studioHeadingLine(ln);
    if(h){
      if(cur) out.push(cur);
      cur = { title:h.replace(/\s+/g, ' ').trim(), lines:[] };
    }else if(cur){
      cur.lines.push(ln);
    }else pre.push(ln);
  });
  if(cur) out.push(cur);
  if(!out.length) return [];
  var res = out.map(function(x){
    return { title:studioCleanTitle(x.title), text:x.lines.join('\n').trim() };
  }).filter(function(x){ return x.title || x.text; });
  if(pre.join('').trim() && res.length){
    res[0].text = pre.join('\n').trim() + '\n\n' + res[0].text;
  }
  return res.length >= 2 ? res : [];
}
function studioSplitTitle(fileName, raw){
  var text = studioNorm(raw).replace(/^\s+/, '');
  var lines = text.split('\n');
  var fnLabel = studioChapterLabelFromFile(fileName);
  var fnTitle = studioTitleFromFile(fileName);
  var nonEmpty = [];
  for(var i = 0; i < lines.length && nonEmpty.length < 16; i++){
    var tt = lines[i].trim();
    if(tt) nonEmpty.push({ i:i, t:tt });
  }
  function isFront(t){
    var v = t.trim();
    return /^【?版权声明】?$/.test(v) || /^本文遵循|CC BY-NC-SA|仅供个人学习/.test(v);
  }
  function looksTitle(t){
    var v = studioCleanSubtitle(t);
    return v.length > 0 && v.length <= 36 && !/[。！？；]/.test(v) && !/[，,]$/.test(v);
  }
  function findBodyStart(from){
    for(var k = from; k < lines.length; k++){
      var v = lines[k].trim();
      if(!v || isFront(v)) continue;
      return k;
    }
    return from;
  }
  var title = '', start = 0, found = false;
  var idx = 0;
  while(idx < nonEmpty.length && isFront(nonEmpty[idx].t)) idx++;
  if(idx < nonEmpty.length){
    var first = nonEmpty[idx];
    var cleanFirst = first.t.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim();
    var chapterRe = /^(?:[一二三四五六七八九十]+[、.．]\s*)?(?:(?:异议|异见)(?:日本)?\s*)?(第\s*[0-9０-９一二三四五六七八九十百零〇两]+\s*[章回节卷部篇])(?:\s+(.+))?$/;
    var hm = cleanFirst.match(chapterRe);
    if(hm){
      var label = hm[1].replace(/\s+/g, '');
      var sub = hm[2] ? studioCleanSubtitle(hm[2]) : '';
      var used = first.i;
      if(!sub){
        var nxt = nonEmpty[idx + 1];
        if(nxt && !isFront(nxt.t) && looksTitle(nxt.t) && studioTitleRank(studioCleanSubtitle(nxt.t)) === 5000 && !/^(导言|导论|结论|结语)/.test(studioCleanSubtitle(nxt.t))){
          sub = studioCleanSubtitle(nxt.t);
          used = nxt.i;
        }
      }
      title = label + (sub ? ' ' + sub : '');
      start = used + 1;
      found = true;
    }else if(fnLabel === '导言' || fnLabel === '结论'){
      var baseT = studioCleanSubtitle(first.t);
      var ttl = baseT, used2 = first.i;
      if(/^(导言|导论|结论|结语)$/.test(baseT)){
        var nx = nonEmpty[idx + 1];
        if(nx && !isFront(nx.t) && looksTitle(nx.t)){
          ttl = baseT + '：' + studioCleanSubtitle(nx.t);
          used2 = nx.i;
        }
      }
      title = ttl; start = used2 + 1; found = true;
    }else if(fnLabel){
      var numM = first.t.trim().match(/^(?:[0-9０-９]+|[一二三四五六七八九十]+)\s*[．.、]?\s*(.+)$/);
      if(numM && looksTitle(numM[1]) && first.t.trim().length <= 36 && !/[。！？]/.test(first.t)){
        title = fnLabel + ' ' + studioCleanSubtitle(numM[1]);
        start = first.i + 1; found = true;
      }else{
        title = fnLabel; start = first.i; found = true;
      }
    }
  }
  if(!found || !title){
    title = fnTitle || fnLabel || '未命名章节';
    var fIdx = 0;
    while(fIdx < nonEmpty.length && isFront(nonEmpty[fIdx].t)) fIdx++;
    start = nonEmpty[fIdx] ? nonEmpty[fIdx].i : 0;
  }
  start = findBodyStart(start);
  var body = lines.slice(start).join('\n').replace(/^\s*\n+/, '').trim();
  return { title:studioCleanTitle(title), text:body || text };
}
async function studioImportFileText(file){
  var name = String(file.name || '').toLowerCase();
  if(/\.docx$/.test(name)){
    var mammoth = await loadLib('mammoth', [
      'https://registry.npmmirror.com/mammoth/1.8.0/files/mammoth.browser.min.js',
      'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js',
      'https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js'
    ]);
    var r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return studioNorm(r.value || '');
  }
  if(/\.(txt|md|markdown|text)$/.test(name)) return studioNorm(await file.text());
  if(/\.html?$/.test(name)){
    var h = await file.text();
    var d = document.createElement('div'); d.innerHTML = h;
    return studioNorm(d.innerText || d.textContent || '');
  }
  throw new Error('只支持 .docx / .txt / .md 文件');
}
function studioAddChapter(title, text, fileName, benchmark, target){
  var body = studioNorm(text).trim();
  if(!body) return null;
  var c = {
    id: studioNewId(), title: String(title || '').trim() || '未命名章节', fileName: fileName || '',
    originalText: body, text: body,
    benchmark: !!benchmark, target: !!target, reviewed: false, reviewedAt: 0,
    reviewWarnings: [], reviewSummary: '', notesBefore: studioSplitNotes(body).notesBlock
  };
  STUDIO.chapters.push(c);
  return c;
}
async function studioImportFiles(fileList){
  var files = Array.prototype.slice.call(fileList || []);
  if(!files.length) return;
  var added = 0, failed = [];
  for(var i = 0; i < files.length; i++){
    try{
      var raw = await studioImportFileText(files[i]);
      if(!raw.trim()) throw new Error('文档没有可读取的文字');
      var split = studioSplitByChapters(raw);
      if(split.length >= 2){
        split.forEach(function(ch){
          if(studioAddChapter(ch.title, ch.text, files[i].name, false, false)) added++;
        });
      }else{
        var one = studioSplitTitle(files[i].name, raw);
        if(studioAddChapter(one.title, one.text, files[i].name, false, false)) added++;
      }
    }catch(e){ failed.push(files[i].name + '：' + (e && e.message || e)); }
  }
  studioSortChapters(STUDIO);
  if(added && !STUDIO.book.title){
    var g = studioGuessBookTitle(files.map(function(f){ return f.name || ''; }));
    if(!g){
      var t = studioTitleFromFile(files[0].name);
      if(!studioTitleRank(t) || studioTitleRank(t) === 5000) g = String(files[0].name || '').replace(/\.[^.]+$/, '').trim();
    }
    if(g) STUDIO.book.title = g;
  }
  studioSave(); studioRender();
  ST_MSG = added ? ('已收集 ' + added + ' 章' + (failed.length ? ('；' + failed.length + ' 个文件失败：' + failed.join('；')) : '')) : ('导入失败：' + failed.join('；'));
  studioShowMsg();
  if(added) try{ toast('已收集 ' + added + ' 章', 's'); }catch(_){}
  if(STUDIO.chapters.length && !STUDIO.chapters.some(function(c){ return c.benchmark || c.target; })) studioSmartSplit();
}
function studioSmartSplit(){
  var chs = STUDIO.chapters;
  if(!chs.length) return;
  var n = chs.length, cut = Math.max(1, Math.floor(n * 0.4));
  if(n === 1){ chs[0].benchmark = true; chs[0].target = false; }
  else{
    chs.forEach(function(c, i){
      c.target = i < cut;
      c.benchmark = !c.target;
    });
  }
  studioSave(); studioRender();
}
function studioSplitText(text, maxLen){
  text = studioNorm(text).trim();
  maxLen = maxLen || 3200;
  if(text.length <= maxLen) return text ? [text] : [];
  var paras = text.split(/\n+/);
  var chunks = [], cur = '';
  function flush(){ if(cur.trim()) chunks.push(cur.trim()); cur = ''; }
  paras.forEach(function(p){
    p = p.trim();
    if(!p) return;
    if(p.length > maxLen){
      flush();
      var parts = p.match(/[^。！？；\n]+[。！？；]?["\u201d\u2019」』）)]?/g) || [p];
      var buf = '';
      parts.forEach(function(s){
        if(buf.length + s.length > maxLen){ if(buf) chunks.push(buf.trim()); buf = ''; }
        if(s.length > maxLen){
          for(var i = 0; i < s.length; i += maxLen) chunks.push(s.slice(i, i + maxLen));
        }else buf += s;
      });
      if(buf.trim()) chunks.push(buf.trim());
      return;
    }
    if(cur.length + p.length + 2 > maxLen) flush();
    cur += (cur ? '\n\n' : '') + p;
  });
  flush();
  return chunks;
}
function studioChapterStats(c){
  var sn = studioSplitNotes(c.text);
  var body = (c.reviewed ? sn.main : c.originalText).replace(/\s+/g, '');
  return { chars: body.length, notes: studioDedupeNotes(sn.notesBlock).length };
}
function studioExtractProse(text){
  var sn = studioSplitNotes(text);
  return (sn.main || studioNorm(text)).trim();
}
function studioProfileFromChapters(st){
  st = st || STUDIO;
  var bs = st.chapters.filter(function(c){ return c.benchmark && studioExtractProse(c.text).trim(); });
  if(!bs.length && st.chapters.length >= 3){
    var n = st.chapters.length, cut = Math.max(1, Math.floor(n * 0.6));
    bs = st.chapters.slice(cut).filter(function(c){ return studioExtractProse(c.text).trim(); });
  }
  if(!bs.length && st.chapters.length) bs = [st.chapters[st.chapters.length - 1]];
  var samples = [], notes = [];
  bs.forEach(function(c){
    var prose = studioExtractProse(c.text);
    if(samples.join('\n\n').length < 2600 && prose.trim()){
      samples.push('〔' + c.title + '〕\n' + prose.slice(0, 700).trim());
    }
    var sn = studioSplitNotes(c.text);
    studioDedupeNotes(sn.notesBlock).forEach(function(n){ if(notes.length < 16) notes.push(n); });
  });
  return { samples:samples.join('\n\n'), notes:notes, count:bs.length, titles:bs.map(function(c){ return c.title; }) };
}
function studioProfileText(st){
  var p = studioProfileFromChapters(st);
  var s = '【标杆章节（共 ' + p.count + ' 章：' + p.titles.join('、') + '）】\n';
  if(p.samples) s += '■ 标杆正文节选（请学习其译名、语气、句式与段落节奏）：\n' + p.samples + '\n\n';
  if(p.notes.length) s += '■ 标杆译者注样例（请对齐其格式、信息密度与取舍标准）：\n' + p.notes.join('\n') + '\n\n';
  return s;
}
function studioProseSys(profileText){
  return [
    '你是资深图书译者兼终审编辑。现在对同一本书里质量较弱的章节做「回炉精校」，让它达到本书后几章的质量。',
    '下面是本书质量较高的标杆章节节选与译者注样例；标杆只用来对齐译名、语气、句式与注释标准，不要照抄其内容，也不要提标杆章节。',
    profileText,
    '【翻译与修订标准】',
    '1. 忠实：不增删情节、事实、人物、数字和段落；不改原意；不写总结、赏析、评论或编者按。',
    '2. 通顺：把翻译腔、生硬句、欧化长句改成自然、克制、准确的书面中文；不口语化，不加入网络语。',
    '3. 统一：人名、地名、机构、作品、事件译名以标杆章节为准；同一概念前后一致；必要时首次出现附原文。',
    '4. 标点与格式：中文标点规范，引号、书名号、括号、破折号正确配对；保留原有分段与空行，不随意合并或拆分段落。',
    '5. 克制：不做无必要的重写；原文通顺且准确的地方保持不动。',
    '【译者注】正文里不要插入脚注、括号注释或译者注；译者注统一在下一步生成并放在章末。',
    '【输出】只输出修订后的正文，不要标题、不要说明、不要前后缀、不要代码块。'
  ].join('\n');
}
function studioNotesSys(profileText){
  return [
    '你是资深图书译者兼特约编辑，负责为整本书统一制作章末译者注。',
    profileText,
    '【任务】读本章修订后的正文，产出适合普通中文读者、简明准确的章末译者注；同时整理本章已有的旧注。',
    '【译者注格式】每条一行：名称 →（原文信息）：说明',
    '标准示例：',
    STUDIO_NOTE_EXAMPLES.join('\n'),
    '【取舍与写法】',
    '· 人物：原文名、生卒年（确定时）、身份，挑最重要的作品、思想、行动或事件简述。',
    '· 地名/街区/机构/事件：外文或罗马字，用一句话说明它在原文语境中是什么、为什么值得注。',
    '· 作品：原文名或英文名、年份、作者、体裁与地位；冷门作品选择性概括主题，耳熟能详的不用过多介绍。',
    '· 中文读者常识、中文语境与原文一致的不注；宁缺毋滥，不确定的拼写、年份、数字、事实不要编造。',
    '· 与本章旧注合并、去重、统一格式；删掉「建议入库」「待补」「TODO」「占位」「（此处）」等残留。',
    '· 只写正文里确实出现、需要解释的内容；不要给普通词语作注，不要重复正文已有信息。',
    '【输出】先输出一行「【译者注】」，然后每行一条；不要编号，不要解释，不要空话。若没有值得注的，只输出「【译者注】」并在下一行写「（无）」，不要输出其他内容。'
  ].join('\n');
}
function studioStripThink(s){
  return String(s || '').replace(/^\s*<think>[\s\S]*?<\/think>\s*/i, '').trim();
}
function studioExtractProseResult(raw){
  var t = studioStripThink(raw);
  var m = t.match(/【(?:修订正文|正文)】\s*([\s\S]*?)(?=\n【[^】\n]{1,12}】\s*(?:\n|$)|$)/);
  if(m) t = m[1];
  else t = t.replace(/^【[^】\n]{1,12}】\s*/, '');
  t = t.replace(/^```[a-z]*\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();
  var sn = studioSplitNotes(t);
  if(sn.notesBlock && /译者注/.test(t.slice(-4000))) t = sn.main;
  t = t.replace(/^译者注[（(]?\s*\d*\s*条?[）)]?\s*$/m, '').trim();
  return t.trim();
}
function studioExtractNotesResult(raw){
  var t = studioStripThink(raw);
  var m = t.match(/【译者注】\s*([\s\S]*)$/);
  if(m) t = m[1];
  else t = t.replace(/^\s*#{0,6}\s*译者注.*$/m, '');
  t = t.replace(/^```[a-z]*\s*\n?/i, '').replace(/\n?```\s*$/, '');
  return studioDedupeNotes(t);
}
async function studioCallText(sys, user, maxTok){
  if(ST_STOP) throw new Error('__STOP__');
  var r = await callModelSimple(sys, user, maxTok);
  if(r && typeof r === 'object'){
    return { text:String(r.text == null ? '' : r.text), finishReason:String(r.finishReason || ''), usage:r.usage || null };
  }
  return { text:String(r == null ? '' : r), finishReason:'', usage:null };
}
function studioShowMsg(){
  var el = document.getElementById('st-review-msg');
  if(el) el.textContent = ST_MSG;
  var el2 = document.getElementById('st-build-msg');
  if(el2) el2.textContent = ST_MSG;
}
function studioSetBusy(on){
  ST_BUSY = !!on;
  ['st-import-btn','st-review-btn','st-stop','st-build-docx','st-build-pdf','st-check-btn','st-smart','st-clear'].forEach(function(id){
    var el = document.getElementById(id);
    if(el) el.disabled = !!on && id !== 'st-stop';
  });
  var stopEl = document.getElementById('st-stop');
  if(stopEl) stopEl.disabled = !on;
}
async function studioReviewProseChunk(chunk, sys, bookTitle, chapterTitle, idx, total, warnings, depth){
  var user = '书名：《' + bookTitle + '》；章节：「' + chapterTitle + '」。\n' +
    '这是该章待回炉修订的正文第 ' + (idx + 1) + ' / ' + total + ' 段。请按标杆章节的质量要求修订它。\n' +
    '只输出修订后的正文，不要标题、不要译者注、不要任何说明。\n\n【待修订正文】\n' + chunk;
  var r = await studioCallText(sys, user, 8000);
  var out = studioExtractProseResult(r.text);
  var inLen = chunk.replace(/\s+/g, '').length;
  var outLen = out.replace(/\s+/g, '').length;
  var bad = !out || outLen < inLen * 0.55 || outLen > inLen * 1.9;
  if((r.finishReason === 'length' || bad) && chunk.length > 1000 && (depth || 0) < 2){
    var half = Math.ceil(chunk.length / 2) + 80;
    var pieces = studioSplitText(chunk, half);
    if(pieces.length >= 2){
      var joined = [];
      for(var i = 0; i < pieces.length; i++){
        joined.push(await studioReviewProseChunk(pieces[i], sys, bookTitle, chapterTitle, idx, total, warnings, (depth || 0) + 1));
      }
      return joined.join('\n\n');
    }
  }
  if(r.finishReason === 'length' || bad){
    warnings.push('第 ' + (idx + 1) + ' 段模型返回异常（结束原因：' + (r.finishReason || '未知') + '，原 ' + inLen + ' 字 / 回 ' + outLen + ' 字），已保留原段');
    return chunk;
  }
  return out;
}
async function studioReviewChapterNotes(ch, revisedBody, existing, profileText, warnings){
  var chunks = studioSplitText(revisedBody, 10000);
  var notes = existing.slice();
  var gotTotal = 0;
  for(var i = 0; i < chunks.length; i++){
    if(ST_STOP) throw new Error('__STOP__');
    var user = '书名：《' + studioBookTitle(STUDIO) + '》；章节：「' + ch.title + '」。\n' +
      '下面是该章修订后的正文' + (chunks.length > 1 ? ('（第 ' + (i + 1) + ' / ' + chunks.length + ' 部分）') : '') + '。\n' +
      (notes.length ? ('【已有译者注（来自旧稿或前面段落；请保留合格条目，不要重复）】\n' + notes.join('\n') + '\n\n') : '') +
      '请提取并整理本章末应出现的译者注。只输出「【译者注】」和其后每行一条的译者注；没有可注内容则输出「【译者注】」加一行（无）。\n\n【修订后正文】\n' + chunks[i];
    try{
      var r = await studioCallText(studioNotesSys(profileText), user, 4000);
      var got = studioExtractNotesResult(r.text);
      if(got.length){
        gotTotal += got.length;
        notes = studioDedupeNotes(notes.concat(got));
      }else if(!/（无）|\(无\)|无译者注/.test(r.text)){
        warnings.push('第 ' + (i + 1) + ' 部分注释未解析到合格条目（结束原因：' + (r.finishReason || '未知') + '）');
      }
    }catch(e){
      if(e && e.message === '__STOP__') throw e;
      warnings.push('第 ' + (i + 1) + ' 部分注释生成失败：' + (e && e.message || e) + '；保留已有译者注');
    }
  }
  return { notes:notes, got:gotTotal };
}
async function studioReviewChapter(ch, profileText){
  var base = ch.text || ch.originalText || '';
  var sn = studioSplitNotes(base);
  var body = (sn.main || base).trim();
  if(!body) throw new Error('章节正文为空');
  var existing = studioDedupeNotes(sn.notesBlock);
  var chunks = studioSplitText(body, 3200);
  var sys = studioProseSys(profileText);
  var warnings = [];
  var parts = [];
  var title = studioBookTitle(STUDIO);
  for(var i = 0; i < chunks.length; i++){
    ST_MSG = '正在回炉「' + ch.title + '」正文 ' + (i + 1) + ' / ' + chunks.length + '…';
    studioShowMsg();
    parts.push(await studioReviewProseChunk(chunks[i], sys, title, ch.title, i, chunks.length, warnings, 0));
  }
  var revisedBody = parts.join('\n\n');
  var revisedSn = studioSplitNotes(revisedBody);
  if(revisedSn.notesBlock && revisedSn.main.trim()) revisedBody = revisedSn.main.trim();
  var bodyChars = revisedBody.replace(/\s+/g, '').length;
  ST_MSG = '正在整理「' + ch.title + '」的章末译者注…';
  studioShowMsg();
  var nr = await studioReviewChapterNotes(ch, revisedBody, existing, profileText, warnings);
  var notes = nr.notes;
  if(!notes.length) warnings.push('本章没有识别到合格译者注（需按「名称 →（原文信息）：说明」格式）；可稍后单独重试');
  var finalText = revisedBody.trim() + (notes.length ? ('\n\n译者注（' + notes.length + ' 条）\n\n' + notes.join('\n')) : '');
  ch.text = finalText;
  ch.reviewed = true;
  ch.reviewedAt = Date.now();
  ch.reviewWarnings = warnings;
  ch.notesBefore = existing.length;
  ch.notesAfter = notes.length;
  ch.reviewSummary = '回炉完成：正文 ' + chunks.length + ' 段，' + bodyChars + ' 字；译者注 ' + existing.length + ' → ' + notes.length + ' 条' + (warnings.length ? ('；提醒 ' + warnings.length + ' 条') : '');
  studioSave();
  return { warnings:warnings, notes:notes.length, chunks:chunks.length, chars:bodyChars };
}
async function studioReviewAll(){
  if(ST_BUSY) return;
  var targets = STUDIO.chapters.filter(function(c){ return c.target; });
  if(!targets.length){ ST_MSG = '请先在章节列表里勾选「回炉」章节'; studioShowMsg(); try{ toast('请先勾选要回炉的章节', 'e'); }catch(_){} return; }
  ST_STOP = false;
  studioSetBusy(true);
  ST_MSG = '正在整理标杆章节档案…';
  studioShowMsg();
  var profileText = studioProfileText(STUDIO);
  var ok = 0, fail = 0, stopped = false, totalWarn = 0;
  for(var i = 0; i < targets.length; i++){
    if(ST_STOP){ stopped = true; break; }
    var ch = targets[i];
    try{
      var r = await studioReviewChapter(ch, profileText);
      ok++; totalWarn += r.warnings.length;
    }catch(e){
      if(e && e.message === '__STOP__'){ stopped = true; break; }
      fail++;
      ch.reviewWarnings = ['回炉失败：' + (e && e.message || e)];
      ch.reviewSummary = '回炉失败，正文未改动';
      studioSave();
    }
  }
  ST_MSG = (stopped ? '已停止回炉（完成的章节已保存）' : '回炉完成') + '：成功 ' + ok + ' 章' + (fail ? ('，失败 ' + fail + ' 章') : '') + (totalWarn ? ('，提醒 ' + totalWarn + ' 条，请逐条检查') : '') + '。';
  studioSetBusy(false);
  studioRender();
  studioShowMsg();
  try{ toast(stopped ? '已停止，已完成的章节已保存' : '回炉完成：成功 ' + ok + ' 章', fail ? 'e' : 's'); }catch(_){}
}
async function studioReviewOne(id){
  if(ST_BUSY) return;
  var ch = null;
  STUDIO.chapters.forEach(function(c){ if(c.id === id) ch = c; });
  if(!ch) return;
  if(ch.benchmark){ try{ toast('标杆章节不参与回炉，请先取消其标杆标记', 'e'); }catch(_){} return; }
  if(!ch.target && !confirm('该章没有勾选「回炉」，仍要回炉这一章吗？')) return;
  ch.target = true;
  ST_STOP = false;
  studioSetBusy(true);
  ST_MSG = '正在整理标杆章节档案…';
  studioShowMsg();
  var profileText = studioProfileText(STUDIO);
  try{
    var r = await studioReviewChapter(ch, profileText);
    ST_MSG = '「' + ch.title + '」回炉完成：' + r.chars + ' 字，译者注 ' + r.notes + ' 条' + (r.warnings.length ? ('，提醒 ' + r.warnings.length + ' 条') : '') + '。';
  }catch(e){
    if(e && e.message === '__STOP__') ST_MSG = '已停止回炉（未保存本章改动）';
    else {
      ch.reviewWarnings = ['回炉失败：' + (e && e.message || e)];
      ch.reviewSummary = '回炉失败，正文未改动';
      studioSave();
      ST_MSG = '「' + ch.title + '」回炉失败：' + (e && e.message || e);
    }
  }
  studioSetBusy(false);
  studioRender();
  studioShowMsg();
}
function studioStop(){
  if(ST_BUSY){ ST_STOP = true; ST_MSG = '正在停止（当前请求结束后停下）…'; studioShowMsg(); }
}
function studioRestore(id){
  var ch = null;
  STUDIO.chapters.forEach(function(c){ if(c.id === id) ch = c; });
  if(!ch || !ch.reviewed) return;
  if(!confirm('撤回「' + ch.title + '」的回炉结果，恢复为导入时的原稿？')) return;
  ch.text = ch.originalText;
  ch.reviewed = false;
  ch.reviewedAt = 0;
  ch.reviewWarnings = [];
  ch.reviewSummary = '';
  ch.notesAfter = 0;
  studioSave(); studioRender();
}
function studioCheck(st){
  st = st || STUDIO;
  var issues = [];
  function add(level, msg, chId){ issues.push({ level:level, text:msg, chId:chId || '' }); }
  var chs = st.chapters || [];
  if(!chs.length){ add('error', '还没有导入任何章节'); return { issues:issues, errors:issues, warnings:[], ok:false }; }
  if(!String(st.book.title || '').trim()) add('warning', '书名还没有填写，扉页与文件名将使用「未命名书稿」');
  var seen = {}, chapterNums = [], numTitles = {};
  chs.forEach(function(c, i){
    var t = String(c.title || '').trim() || ('未命名章节 ' + (i + 1));
    var key = t.replace(/\s+/g, '');
    if(seen[key]) add('warning', '章节标题重复：「' + t + '」', c.id);
    seen[key] = 1;
    var text = String(c.text || '');
    if(!studioExtractProse(text).trim()) add('error', '「' + t + '」正文为空', c.id);
    var m = t.match(/^第\s*([0-9０-９一二三四五六七八九十百零〇两]+)\s*章/);
    if(m){
      var num = studioCnNum(m[1]);
      chapterNums.push({ num:num, idx:i, title:t, id:c.id });
      if(numTitles[num]) add('error', '章节编号重复：第 ' + num + ' 章（「' + numTitles[num] + '」与「' + t + '」）', c.id);
      numTitles[num] = t;
    }
    var sn = studioSplitNotes(text);
    var rawNotes = (sn.notesBlock || '').split(/\n+/).map(function(x){ return x.trim(); }).filter(Boolean);
    var good = studioDedupeNotes(nrBlockSafe(sn.notesBlock));
    var noteIds = {};
    var badLines = 0;
    rawNotes.forEach(function(ln){
      if(/^（无）$|^\(无\)$/.test(ln)) return;
      var p = studioParseNoteLine(ln);
      if(!p){ badLines++; return; }
      var k = p.replace(/\s+/g, '');
      if(noteIds[k]) add('warning', '「' + t + '」译者注重复：' + p.slice(0, 40), c.id);
      noteIds[k] = 1;
      var open = (p.match(/（/g) || []).length + (p.match(/\(/g) || []).length;
      var close = (p.match(/）/g) || []).length + (p.match(/\)/g) || []).length;
      if(open !== close) add('warning', '「' + t + '」译者注括号不配对：' + p.slice(0, 50), c.id);
    });
    if(badLines) add('warning', '「' + t + '」有 ' + badLines + ' 行译者注不符合「名称 →（原文信息）：说明」格式', c.id);
    if(!sn.notesBlock && !/译者注/.test(text)) add('warning', '「' + t + '」还没有译者注', c.id);
    else if(!good.length && !badLines) add('warning', '「' + t + '」的译者注为空', c.id);
    if(/建议入库|待补|待确认|TODO|TBD|占位|示例文本|（此处）|\(此处\)/.test(text)) add('warning', '「' + t + '」残留「待补/建议入库/占位/示例文本」等操作痕迹', c.id);
    var prose = studioExtractProse(text);
    if(prose.length > 80){
      var lastCh = prose.charAt(prose.length - 1);
      if(/[A-Za-z0-9\u4e00-\u9fa5]/.test(lastCh)) add('warning', '「' + t + '」正文末尾没有句末标点（可能被截断）', c.id);
      var qOpen = (prose.match(/\u201c/g) || []).length, qClose = (prose.match(/\u201d/g) || []).length;
      if(qOpen !== qClose) add('warning', '「' + t + '」正文的弯引号不配对（' + qOpen + ' 个左引号 / ' + qClose + ' 个右引号）', c.id);
      var dq = (prose.match(/"/g) || []).length;
      if(dq) add('warning', '「' + t + '」正文含 ' + dq + ' 个英文直引号，建议改成中文弯引号', c.id);
    }
  });
  function nrBlockSafe(x){ return x || ''; }
  if(chapterNums.length){
    var nums = chapterNums.map(function(x){ return x.num; });
    var max = Math.max.apply(null, nums);
    var min = Math.min.apply(null, nums);
    var missing = [];
    for(var n = min; n <= max; n++){ if(!numTitles[n]) missing.push(n); }
    if(missing.length) add('warning', '章节编号不连续：缺少 ' + missing.map(function(n){ return '第 ' + n + ' 章'; }).join('、'));
    var sortedNums = nums.slice().sort(function(a, b){ return a - b; });
    for(var k = 1; k < sortedNums.length; k++){
      if(sortedNums[k] === sortedNums[k-1]) { add('warning', '章节编号有重复，请核对'); break; }
    }
    var outOfOrder = false;
    for(var j = 1; j < chapterNums.length; j++){
      if(chapterNums[j].num < chapterNums[j-1].num) outOfOrder = true;
    }
    if(outOfOrder) add('warning', '章节排列顺序与编号不一致，可在列表中用 ↑ ↓ 调整');
  }
  var bench = chs.filter(function(c){ return c.benchmark; }).length;
  var targ = chs.filter(function(c){ return c.target; });
  var unreviewed = chs.filter(function(c){ return !c.reviewed; });
  if(!bench) add('warning', '还没有设置标杆章节，回炉将以最后几章作参考；建议勾选后几章为「标杆」');
  if(!targ.length && unreviewed.length) add('warning', '还没有勾选「回炉」章节，所有章节都尚未回炉');
  if(targ.length){
    var notDone = targ.filter(function(c){ return !c.reviewed; });
    if(notDone.length) add('warning', '还有 ' + notDone.length + ' 章勾选了「回炉」但尚未完成（' + notDone.map(function(c){ return c.title; }).join('、') + '）');
  }
  if(unreviewed.length) add('warning', '有 ' + unreviewed.length + ' 章从未回炉；如前几章质量偏低，建议先用标杆章节回炉');
  chs.forEach(function(c){
    if(c.reviewWarnings && c.reviewWarnings.length) add('warning', '「' + c.title + '」回炉时有 ' + c.reviewWarnings.length + ' 条提醒：' + c.reviewWarnings.slice(0, 2).join('；'), c.id);
  });
  var errors = issues.filter(function(x){ return x.level === 'error'; });
  var warnings = issues.filter(function(x){ return x.level === 'warning'; });
  return { issues:issues, errors:errors, warnings:warnings, ok:errors.length === 0 };
}
function studioBookProfile(forPdf){
  var base = (typeof fmtGetTemplate === 'function' && fmtGetTemplate()) || fmtDefaultProfile();
  var p = JSON.parse(JSON.stringify(base));
  if(forPdf){
    if(!p.page) p.page = { w:595.3, h:841.9, margin:72 };
    p.pageNumbers = { skipFirst: 1 };
  }
  return p;
}
function studioBuildBookBlocks(st){
  st = st || STUDIO;
  var b = [];
  var meta = st.book || {};
  var title = studioBookTitle(st);
  var now = new Date();
  var dateStr = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日';
  function spacer(h){ b.push({ kind:0, text:'', spacer:true, height:h || 24, noIndent:true }); }
  function line(text, opts){ b.push(Object.assign({ kind:0, text:String(text || '') }, opts || {})); }
  // 扉页
  b.push({ kind:1, text:title, align:'center', fontSize:28, bold:true, spaceAfter:14, noIndent:true, outline:0 });
  if(meta.subtitle) line(meta.subtitle, { align:'center', fontSize:15, spaceAfter:8, noIndent:true });
  spacer(120);
  if(meta.author) line(meta.author + '　著', { align:'center', fontSize:14, spaceAfter:6, noIndent:true });
  if(meta.translator) line(meta.translator + '　译', { align:'center', fontSize:14, spaceAfter:6, noIndent:true });
  spacer(160);
  if(meta.publisher || meta.year){
    line([meta.publisher, meta.year].filter(Boolean).join('　'), { align:'center', fontSize:11.5, spaceAfter:4, noIndent:true });
  }
  // 版权页
  b.push({ kind:1, text:'版权信息', pageBreak:true, align:'center', fontSize:18, bold:true, spaceAfter:16, noIndent:true, outline:0 });
  line('书名：' + title, { align:'left', fontSize:11, spaceAfter:5, noIndent:true });
  if(meta.subtitle) line('副题：' + meta.subtitle, { align:'left', fontSize:11, spaceAfter:5, noIndent:true });
  if(meta.author) line('作者：' + meta.author, { align:'left', fontSize:11, spaceAfter:5, noIndent:true });
  if(meta.translator) line('译者：' + meta.translator, { align:'left', fontSize:11, spaceAfter:5, noIndent:true });
  if(meta.publisher) line('出版方：' + meta.publisher, { align:'left', fontSize:11, spaceAfter:5, noIndent:true });
  if(meta.year) line('出版年份：' + meta.year, { align:'left', fontSize:11, spaceAfter:5, noIndent:true });
  if(meta.isbn) line('ISBN：' + meta.isbn, { align:'left', fontSize:11, spaceAfter:5, noIndent:true });
  line('成书日期：' + dateStr, { align:'left', fontSize:11, spaceAfter:5, noIndent:true });
  spacer(28);
  line('说明：本书由译校助手「成书工坊」离线收集、排版生成；书稿保存在本机浏览器，仅供个人翻译、校对、学习与研究使用。', { align:'left', fontSize:10, noIndent:true, spaceAfter:6 });
  // 目录
  b.push({ kind:1, text:'目录', pageBreak:true, align:'center', fontSize:18, bold:true, spaceAfter:16, noIndent:true, outline:0 });
  (st.chapters || []).forEach(function(c, i){
    line(c.title || ('未命名章节 ' + (i + 1)), { align:'left', fontSize:11.5, spaceAfter:5, noIndent:true });
  });
  // 各章
  (st.chapters || []).forEach(function(c){
    var ctitle = c.title || '未命名章节';
    b.push({ kind:1, text:ctitle, pageBreak:true, align:'center', fontSize:19, bold:true, spaceAfter:16, noIndent:true, outline:0 });
    var sn = typeof studioSplitNotes === 'function' ? studioSplitNotes(c.text || '') : { main:c.text || '', notesBlock:'' };
    var body = (sn.main || studioExtractProse(c.text || '')).trim();
    body.split(/\n+/).forEach(function(rawP){
      var p = rawP.trim();
      if(!p) return;
      var mh = p.match(/^(#{1,3})\s+(.+)$/);
      if(mh){
        var lv = Math.min(3, mh[1].length);
        var hs = [0, 15, 13.5, 12.5][lv];
        b.push({ kind:lv, text:mh[2].trim(), fontSize:hs, bold:true, spaceBefore:10, spaceAfter:6, noIndent:true, outline:lv });
      }else{
        b.push({ kind:0, text:p });
      }
    });
    var notes = studioDedupeNotes(sn.notesBlock);
    if(notes.length){
      b.push({ kind:2, text:'译者注（' + notes.length + ' 条）', fontSize:14, bold:true, spaceBefore:16, spaceAfter:8, noIndent:true, outline:1 });
      notes.forEach(function(n){
        b.push({ kind:0, text:n, fontSize:10, bold:false, spaceAfter:4, noIndent:true });
      });
    }
  });
  return b;
}
async function studioBuild(kind){
  if(ST_BUSY) return;
  ST_LAST_CHECK = studioCheck(STUDIO);
  studioRenderCheck();
  if(!ST_LAST_CHECK.ok){
    ST_MSG = '成书体检发现错误，暂时不能生成；请先处理红色问题。';
    studioShowMsg();
    try{ toast('成书体检未通过：请先处理错误', 'e'); }catch(_){}
    var cl = document.getElementById('st-check-list'); if(cl && cl.scrollIntoView) cl.scrollIntoView({ behavior:'smooth', block:'center' });
    return;
  }
  var forceEl = document.getElementById('st-force');
  if(ST_LAST_CHECK.warnings.length && !(forceEl && forceEl.checked)){
    ST_MSG = '成书体检还有 ' + ST_LAST_CHECK.warnings.length + ' 条提醒：请逐条核对；确认无误后勾选「我已逐条核对以上提醒」再生成。';
    studioShowMsg();
    try{ toast('请先逐条核对体检提醒，或勾选确认后再生成', 'e'); }catch(_){}
    var cl2 = document.getElementById('st-check-list'); if(cl2 && cl2.scrollIntoView) cl2.scrollIntoView({ behavior:'smooth', block:'center' });
    return;
  }
  studioSetBusy(true);
  var title = studioBookTitle(STUDIO);
  try{
    ST_MSG = '正在按书稿结构排版…';
    studioShowMsg();
    var blocks = studioBuildBookBlocks(STUDIO);
    var profile = studioBookProfile(kind === 'pdf');
    if(kind === 'docx'){
      var blob = await fmtBuildDocxBlob(profile, blocks);
      dlBlob(studioSafeName(title) + '_整书成型_' + today() + '.docx', blob);
      ST_MSG = 'Word 整书已生成：' + blocks.length + ' 个排版块，约 ' + blocks.reduce(function(sum, x){ return sum + String(x.text || '').replace(/\s+/g, '').length; }, 0) + ' 字。请在浏览器下载中查看。';
    }else{
      ST_MSG = '正在渲染 PDF…'; studioShowMsg();
      var r = await fmtRenderPdf(blocks, profile, function(p){
        ST_MSG = '正在渲染 PDF ' + Math.min(100, Math.round((p || 0) * 100)) + '%…';
        studioShowMsg();
      });
      dlBlob(studioSafeName(title) + '_整书成型_' + today() + '.pdf', r.blob);
      ST_MSG = 'PDF 整书已生成：' + r.pages + ' 页，约 ' + r.chars + ' 字。请在浏览器下载中查看。';
    }
    try{ toast('整书已生成', 's'); }catch(_){}
  }catch(e){
    ST_MSG = '整书生成失败：' + (e && e.message || e);
    try{ toast(ST_MSG, 'e'); }catch(_){}
  }
  studioSetBusy(false);
  studioShowMsg();
}
var ST_PREVIEW_ID = '';
var ST_SAVE_T = 0;
var ST_META_FIELDS = [
  ['st-book-title', 'title'], ['st-book-subtitle', 'subtitle'], ['st-book-author', 'author'],
  ['st-book-translator', 'translator'], ['st-book-publisher', 'publisher'],
  ['st-book-year', 'year'], ['st-book-isbn', 'isbn']
];
function studioSaveSoon(){
  clearTimeout(ST_SAVE_T);
  ST_SAVE_T = setTimeout(function(){ studioSave(); }, 500);
}
function studioRender(){
  var listEl = document.getElementById('st-list');
  if(!listEl) return;
  var chs = STUDIO.chapters || [];
  ST_META_FIELDS.forEach(function(pair){
    var el = document.getElementById(pair[0]);
    if(el && document.activeElement !== el) el.value = String(STUDIO.book[pair[1]] || '');
  });
  var sumEl = document.getElementById('st-summary');
  if(sumEl){
    var totalChars = 0, totalNotes = 0, nb = 0, nt = 0, nr = 0;
    chs.forEach(function(c){
      var sn = studioSplitNotes(c.text || '');
      var prose = c.reviewed ? (sn.main || '') : (c.originalText || c.text || '');
      totalChars += prose.replace(/\s+/g, '').length;
      totalNotes += studioDedupeNotes(sn.notesBlock).length;
      if(c.benchmark) nb++;
      if(c.target) nt++;
      if(c.reviewed) nr++;
    });
    sumEl.innerHTML = '<b>' + studioEsc(studioBookTitle(STUDIO)) + '</b>：已收集 <b>' + chs.length + '</b> 章，合计约 <b>' + totalChars.toLocaleString() + '</b> 字；标杆 ' + nb + ' 章，回炉 ' + nt + ' 章（已完成 ' + nr + ' 章），共识别译者注 <b>' + totalNotes + '</b> 条。';
  }
  if(!chs.length){
    listEl.innerHTML = '<div class="st-empty">还没有书稿。点击上方「导入 DOCX / TXT」，可一次选择多章，也可以直接导入整本书的 DOCX（识别到「第一章…」等标题会自动切章）。书稿只保存在本机浏览器，不会上传。</div>';
    studioRenderProfile();
    return;
  }
  var html = '';
  chs.forEach(function(c, i){
    var sn = studioSplitNotes(c.text || '');
    var prose = c.reviewed ? (sn.main || '') : (c.originalText || c.text || '');
    var chars = prose.replace(/\s+/g, '').length;
    var notes = studioDedupeNotes(sn.notesBlock);
    var tags = '';
    if(c.benchmark) tags += '<span class="st-tag bench">标杆</span>';
    if(c.target) tags += '<span class="st-tag targ">回炉</span>';
    if(!c.benchmark && !c.target) tags += '<span class="st-tag none">未分档</span>';
    if(c.reviewed) tags += '<span class="st-tag done">已回炉</span>';
    else if(c.target) tags += '<span class="st-tag wait">待回炉</span>';
    var warnHtml = '';
    if(c.reviewWarnings && c.reviewWarnings.length){
      var wl = c.reviewWarnings.slice(0, 4).map(function(x){ return '<div>· ' + studioEsc(x) + '</div>'; }).join('');
      if(c.reviewWarnings.length > 4) wl += '<div>· 另有 ' + (c.reviewWarnings.length - 4) + ' 条，见下方成书体检</div>';
      warnHtml = '<div class="st-warnbox">' + wl + '</div>';
    }
    var preview = '';
    if(ST_PREVIEW_ID === c.id){
      preview = '<div class="st-preview"><div class="st-prev-head">正文预览（前 2200 字）</div>' + studioEsc(prose.slice(0, 2200)) + (prose.length > 2200 ? '\n……' : '') + '</div>';
    }
    html += '<div class="st-row' + (c.benchmark ? ' is-bench' : '') + (c.target ? ' is-targ' : '') + '" data-id="' + studioEsc(c.id) + '">' +
      '<div class="st-row-top">' +
        '<div class="st-title"><span class="st-idx">' + (i + 1) + '</span>' + studioEsc(c.title || '未命名章节') + ' ' + tags + '</div>' +
        '<div class="st-meta">' + chars.toLocaleString() + ' 字 · 译者注 ' + notes.length + ' 条' + (c.fileName ? ' · ' + studioEsc(c.fileName) : '') + '</div>' +
      '</div>' +
      (c.reviewSummary ? '<div class="st-sub">' + studioEsc(c.reviewSummary) + '</div>' : '') +
      warnHtml + preview +
      '<div class="st-acts">' +
        '<button class="btn sm" data-act="bench" data-id="' + studioEsc(c.id) + '">' + (c.benchmark ? '取消标杆' : '设为标杆') + '</button>' +
        '<button class="btn sm" data-act="target" data-id="' + studioEsc(c.id) + '">' + (c.target ? '取消回炉' : '设为回炉') + '</button>' +
        '<button class="btn sm" data-act="up" data-id="' + studioEsc(c.id) + '"' + (i === 0 ? ' disabled' : '') + '>↑ 上移</button>' +
        '<button class="btn sm" data-act="down" data-id="' + studioEsc(c.id) + '"' + (i === chs.length - 1 ? ' disabled' : '') + '>↓ 下移</button>' +
        '<button class="btn sm" data-act="preview" data-id="' + studioEsc(c.id) + '">' + (ST_PREVIEW_ID === c.id ? '收起预览' : '预览') + '</button>' +
        (c.target && !c.benchmark ? '<button class="btn sm primary" data-act="review" data-id="' + studioEsc(c.id) + '"' + (ST_BUSY ? ' disabled' : '') + '>回炉这一章</button>' : '') +
        (c.reviewed ? '<button class="btn sm" data-act="restore" data-id="' + studioEsc(c.id) + '"' + (ST_BUSY ? ' disabled' : '') + '>撤回回炉</button>' : '') +
        '<button class="btn sm danger" data-act="del" data-id="' + studioEsc(c.id) + '"' + (ST_BUSY ? ' disabled' : '') + '>删除</button>' +
      '</div>' +
    '</div>';
  });
  listEl.innerHTML = html;
  var msgEl = document.getElementById('st-review-msg');
  if(msgEl) msgEl.textContent = ST_MSG;
  studioRenderProfile();
  if(document.getElementById('st-check-list')){ ST_LAST_CHECK = studioCheck(STUDIO); studioRenderCheck(); }
}
function studioRenderProfile(){
  var el = document.getElementById('st-profile');
  if(!el) return;
  var p = studioProfileFromChapters(STUDIO);
  if(!STUDIO.chapters.length){ el.innerHTML = '导入书稿后，这里会显示标杆章节档案摘要。'; return; }
  el.innerHTML = '<b>当前标杆：</b>' + studioEsc(p.titles.length ? p.titles.join('、') : '（没有，将自动用最后几章作参考）') +
    '<br>取用正文样本约 ' + p.samples.length + ' 字，译者注样例 ' + p.notes.length + ' 条。' +
    '<details style="margin-top:6px"><summary style="cursor:pointer">查看标杆里取出的译者注样例</summary><div class="st-sample">' + (p.notes.length ? studioEsc(p.notes.join('\n')) : '（标杆章节暂时没有识别到译者注）') + '</div></details>';
}
function studioRenderCheck(){
  var el = document.getElementById('st-check-list');
  if(!el) return;
  var ck = ST_LAST_CHECK || studioCheck(STUDIO);
  if(!ck.issues.length){
    el.innerHTML = '<div class="st-ok">✓ 成书体检通过：没有发现错漏或格式问题。</div>';
    return;
  }
  var h = '<div class="st-check-head">共 ' + ck.errors.length + ' 个错误（必须处理） · ' + ck.warnings.length + ' 条提醒（逐条核对后可生成）</div>';
  ck.issues.forEach(function(it){
    h += '<div class="st-check-item ' + (it.level === 'error' ? 'err' : 'warn') + '">' + (it.level === 'error' ? '✕ ' : '! ') + studioEsc(it.text) + '</div>';
  });
  el.innerHTML = h;
}
function studioRunCheck(){
  ST_LAST_CHECK = studioCheck(STUDIO);
  var forceEl = document.getElementById('st-force');
  if(forceEl) forceEl.checked = false;
  studioRenderCheck();
  ST_MSG = '成书体检完成：' + ST_LAST_CHECK.errors.length + ' 个错误，' + ST_LAST_CHECK.warnings.length + ' 条提醒。' +
    (ST_LAST_CHECK.ok ? (ST_LAST_CHECK.warnings.length ? '请逐条核对提醒；确认后勾选方框即可生成。' : '可以直接生成整书。') : '请先处理错误。');
  var el = document.getElementById('st-review-msg');
  if(el) el.textContent = ST_MSG;
  var cl = document.getElementById('st-check-list'); if(cl && cl.scrollIntoView) cl.scrollIntoView({ behavior:'smooth', block:'center' });
}
function studioBackup(){
  if(!STUDIO.chapters.length){ try{ toast('还没有书稿可以备份', 'e'); }catch(_){} return; }
  var data = JSON.stringify(STUDIO, null, 2);
  dlBlob('成书工坊_项目备份_' + today() + '.json', new Blob([data], { type:'application/json' }));
  ST_MSG = '已导出成书工坊项目备份（含 ' + STUDIO.chapters.length + ' 章）。';
  var el = document.getElementById('st-review-msg'); if(el) el.textContent = ST_MSG;
  try{ toast('项目备份已导出', 's'); }catch(_){}
}
async function studioRestoreBackup(file){
  try{
    var txt = await file.text();
    var obj = JSON.parse(txt);
    if(!obj || !Array.isArray(obj.chapters)) throw new Error('这不是成书工坊的项目备份文件');
    if(STUDIO.chapters.length && !confirm('导入备份会覆盖当前成书工坊里的 ' + STUDIO.chapters.length + ' 章书稿，继续吗？')) return;
    STUDIO = studioNormalizeState(obj);
    ST_LAST_CHECK = null;
    studioSave(); studioRender();
    ST_MSG = '已恢复项目备份：' + STUDIO.chapters.length + ' 章。';
    var el = document.getElementById('st-review-msg'); if(el) el.textContent = ST_MSG;
    try{ toast('项目备份已恢复', 's'); }catch(_){}
  }catch(e){
    ST_MSG = '恢复失败：' + (e && e.message || e);
    var el2 = document.getElementById('st-review-msg'); if(el2) el2.textContent = ST_MSG;
    try{ toast(ST_MSG, 'e'); }catch(_){}
  }
}
function studioClearAll(){
  if(!STUDIO.chapters.length && !Object.keys(STUDIO.book || {}).some(function(k){ return STUDIO.book[k]; })){ try{ toast('成书工坊已经是空的', 'e'); }catch(_){} return; }
  if(!confirm('确定清空成书工坊里的 ' + STUDIO.chapters.length + ' 章书稿和书籍信息吗？\n\n这不会影响翻译主项目、进度待办和文件柜；建议先点「备份项目」留一份。')) return;
  STUDIO = studioDefaults();
  ST_LAST_CHECK = null;
  try{ localStorage.removeItem(STUDIO_KEY); }catch(_){}
  studioSave(); studioRender();
  ST_MSG = '成书工坊已清空。';
  var el = document.getElementById('st-review-msg'); if(el) el.textContent = ST_MSG;
}
function studioHandleAction(act, id){
  var chs = STUDIO.chapters || [];
  var idx = -1;
  for(var i = 0; i < chs.length; i++){ if(chs[i].id === id){ idx = i; break; } }
  if(idx < 0) return;
  var c = chs[idx];
  if(act === 'bench'){
    c.benchmark = !c.benchmark;
    if(c.benchmark) c.target = false;
  }else if(act === 'target'){
    c.target = !c.target;
    if(c.target) c.benchmark = false;
  }else if(act === 'up' && idx > 0){
    chs[idx] = chs[idx - 1]; chs[idx - 1] = c;
  }else if(act === 'down' && idx < chs.length - 1){
    chs[idx] = chs[idx + 1]; chs[idx + 1] = c;
  }else if(act === 'preview'){
    ST_PREVIEW_ID = (ST_PREVIEW_ID === id) ? '' : id;
    studioRender();
    return;
  }else if(act === 'del'){
    if(!confirm('确定从成书工坊删除「' + (c.title || '未命名章节') + '」吗？此操作不会删除你电脑上的原 DOCX 文件。')) return;
    chs.splice(idx, 1);
    if(ST_PREVIEW_ID === id) ST_PREVIEW_ID = '';
  }else if(act === 'review'){
    studioReviewOne(id);
    return;
  }else if(act === 'restore'){
    studioRestore(id);
    return;
  }
  ST_LAST_CHECK = null;
  studioSave(); studioRender();
}
var ST_UI_BOUND = false;
function studioInitUI(){
  if(ST_UI_BOUND) return;
  if(!document.getElementById('p-studio')) return;
  ST_UI_BOUND = true;
  var imp = document.getElementById('st-import-btn');
  var fileEl = document.getElementById('st-files');
  if(imp && fileEl){
    imp.addEventListener('click', function(){ fileEl.click(); });
    fileEl.addEventListener('change', function(){
      var fs = fileEl.files;
      if(fs && fs.length){ studioImportFiles(fs); }
      fileEl.value = '';
    });
  }
  var bind = function(id, ev, fn){ var el = document.getElementById(id); if(el) el.addEventListener(ev, fn); };
  bind('st-smart', 'click', function(){
    if(!STUDIO.chapters.length){ try{ toast('请先导入书稿', 'e'); }catch(_){} return; }
    var nb = STUDIO.chapters.filter(function(c){ return c.benchmark; }).length, nt = STUDIO.chapters.filter(function(c){ return c.target; }).length;
    if((nb || nt) && !confirm('智能分档会重新指定标杆与回炉章节（前 40% 回炉、后 60% 标杆），继续吗？')) return;
    studioSmartSplit();
    ST_MSG = '已智能分档：前 40% 为回炉章节，后 60% 为标杆章节；可随时点每章的按钮调整。';
    var el = document.getElementById('st-review-msg'); if(el) el.textContent = ST_MSG;
  });
  bind('st-backup', 'click', studioBackup);
  var restoreBtn = document.getElementById('st-restore');
  var restoreFile = document.getElementById('st-restore-file');
  if(restoreBtn && restoreFile){
    restoreBtn.addEventListener('click', function(){ restoreFile.click(); });
    restoreFile.addEventListener('change', function(){
      var f = restoreFile.files && restoreFile.files[0];
      if(f) studioRestoreBackup(f);
      restoreFile.value = '';
    });
  }
  bind('st-clear', 'click', studioClearAll);
  bind('st-review-btn', 'click', studioReviewAll);
  bind('st-stop', 'click', studioStop);
  bind('st-check-btn', 'click', studioRunCheck);
  bind('st-build-docx', 'click', function(){ studioBuild('docx'); });
  bind('st-build-pdf', 'click', function(){ studioBuild('pdf'); });
  bind('st-force', 'change', function(ev){
    var el = ev.target;
    var msg = document.getElementById('st-review-msg');
    if(msg) msg.textContent = el.checked ? '已确认逐条核对体检提醒，可以生成整书。' : '生成前请逐条核对提醒，并勾选确认方框。';
  });
  var listEl = document.getElementById('st-list');
  if(listEl) listEl.addEventListener('click', function(ev){
    var btn = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if(!btn) return;
    studioHandleAction(btn.getAttribute('data-act'), btn.getAttribute('data-id'));
  });
  ST_META_FIELDS.forEach(function(pair){
    var el = document.getElementById(pair[0]);
    if(!el) return;
    el.addEventListener('input', function(){
      STUDIO.book[pair[1]] = el.value;
      ST_LAST_CHECK = null;
      studioSaveSoon();
    });
    el.addEventListener('change', function(){
      STUDIO.book[pair[1]] = el.value.trim();
      el.value = STUDIO.book[pair[1]];
      studioSave();
    });
  });
  var rulesBox = document.getElementById('st-rules-box');
  if(rulesBox){
    rulesBox.textContent = '【回炉与译者注规则】\n' + STUDIO_NOTE_RULES.join('\n') + '\n\n【译者注格式示例】\n' + STUDIO_NOTE_EXAMPLES.join('\n');
  }
  ST_LAST_CHECK = studioCheck(STUDIO);
  studioRender();
  studioRenderCheck();
}
if(document.getElementById('p-studio')) studioInitUI();
