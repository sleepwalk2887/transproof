/* ═══════════════════════════════════════════════════════════════
   v4.69.0 译者注（校对完成后直接出现在结果框中）
   - 从校对输出（「术语与争议点」「术语总览」「注释建议」）解析词条与注释
   - 合并本地已批准专有译词库 + 术语库中出现在原文里的词条
   - 每条按「名称 →（原文，生卒年/年份/必要限定）：是什么」显示
   - 中文语境与释义重复时省略；每条可直接选中、单独复制或全部复制
   ═══════════════════════════════════════════════════════════════ */
(function(){
  var LS_TN = 'tp.tnotes';
  var MAX_ITEMS = 30;
  var lastItems = [];

  function _clean(s){
    return String(s || '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^[\s·•\-*>]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function _clip(s, n){ s = _clean(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function _normKey(s){ return _clean(s).toLowerCase().replace(/[\s「」『』“”"'《》【】（）()：:，,；;。.·\-—]/g, ''); }
  /* 中文语境与「是什么」或名称说的是同一件事时，按用户要求省略 */
  function _zhText(it){
    var zh = (it && it.zh ? it.zh : '').trim();
    if(!zh) return '';
    var nz = _normKey(zh);
    if(nz === _normKey(it.what) || nz === _normKey(it.name) || nz === _normKey(it.orig)) return '';
    // 「在本语境中译为「X」」而无额外解释时，与名称本身等价，省略
    var core = zh.replace(/^在本语境中译为\s*[「『“"]?[^」』”"]+[」』”"]?[：:]?/, '').trim();
    if(!core) return '';
    if(_normKey(core) === _normKey(it.what) || _normKey(core) === _normKey(it.name) || _normKey(core) === _normKey(it.orig)) return '';
    return zh;
  }
  function _hasCJK(s){ return /[\u3400-\u9fff]/.test(s || ''); }
  function _stripNotePrefix(s){
    return _clean(s).replace(/^(?:[①-⑳]|\d+[.、）)])\s*/, '');
  }
  function _splitOrigMeta(content){
    content = _clean(content || '');
    if(!content) return { orig: '', meta: '' };
    var re = /^(.*?)[，,]\s*((?:约)?\d{3,4}(?:\s*[-—–~～]\s*\d{2,4})?\s*(?:年|年代)?.*)$/;
    var m = re.exec(content);
    if(m && m[1].trim()) return { orig: m[1].trim(), meta: m[2].trim() };
    return { orig: content, meta: '' };
  }
  function _pushArrowNote(raw, items, seen){
    var s = _stripNotePrefix(raw);
    var pos = s.indexOf('→'), arrowLen = 1;
    if(pos < 0){ pos = s.indexOf('->'); arrowLen = 2; }
    if(pos < 0) return null;
    var name = _clean(s.slice(0, pos)).replace(/^[「『“"]|[」』”"]$/g, '');
    if(!name || name.length > 80) return null;
    var rest = s.slice(pos + arrowLen).trim();
    var content = '', desc = '';
    var m = /^[（(]\s*([\s\S]*?)\s*[）)]\s*[:：]?\s*([\s\S]*)$/.exec(rest);
    if(!m) m = /^([^：:（(]{1,100})[）)]\s*[:：]?\s*([\s\S]*)$/.exec(rest);
    if(m){ content = _clean(m[1]); desc = _clean(m[2]); }
    else { desc = _clean(rest).replace(/^[:：]\s*/, ''); }
    if(!desc) return null;
    var parts = _splitOrigMeta(content);
    var orig = parts.orig || '', meta = parts.meta || '';
    var key = _normKey(orig || name) + '|' + _normKey(name);
    if(seen[key]) return null;
    seen[key] = 1;
    var it = { name: _clip(name, 60), orig: _clip(orig, 80), meta: _clip(meta, 60), what: _clip(desc, 300), zh: '' };
    items.push(it);
    return it;
  }

  /* 翻译阶段产出的「译注建议」→ 校对译者注：以同一份推荐译注为准，避免两套注各说各话 */
  function _pushRecommendedNote(raw, items, seen){
    var s = _stripNotePrefix(raw);
    if(!s) return false;
    // 译文「# 译注建议」的结构化行：
    // 名称 → 中文译名（原文，生卒年/年份）：类别=人物，备注=说明；建议入库=术语库/专有译词库
    if(/类别\s*[=＝]|备注\s*[=＝]|建议入库\s*[=＝]/.test(s)){
      var ai = s.indexOf('→');
      var al = 1;
      if(ai < 0){ ai = s.indexOf('->'); al = 2; }
      if(ai < 0) return false;
      var left = _clean(s.slice(0, ai)).replace(/^[「『“"]|[」』”"]$/g, '');
      var rest = s.slice(ai + al).trim();
      var ci = rest.search(/[：:]/);
      var namePart = ci >= 0 ? rest.slice(0, ci).trim() : rest.trim();
      var metaPart = ci >= 0 ? rest.slice(ci + 1).trim() : '';
      var zh = '', orig = '', meta = '';
      var pi = namePart.search(/[（(]/);
      if(pi >= 0){
        zh = _clean(namePart.slice(0, pi));
        var inside = _clean(namePart.slice(pi + 1).replace(/[)）]\s*$/, ''));
        var sp = _splitOrigMeta(inside);
        orig = sp.orig || '';
        meta = sp.meta || '';
      } else {
        zh = _clean(namePart);
      }
      // 兼容「外文 → 中文译名（外文）」的反向写法
      var rightLatin = zh && !_hasCJK(zh);
      if(rightLatin && _hasCJK(left)){
        var oldZh = zh;
        zh = left;
        if(!orig && /[A-Za-z]/.test(oldZh)) orig = oldZh;
      }
      if(!zh) return false;
      var note = '';
      var nm = /备注\s*[=＝]\s*([\s\S]*?)(?=(?:\s*[；;，,]\s*)?(?:类别|建议入库)\s*[=＝]|$)/.exec(metaPart);
      if(nm) note = _clean(nm[1]).replace(/[；;，,\s]+$/, '');
      if(!note) note = _clean(metaPart).replace(/^(?:类别|备注|建议入库)\s*[=＝]\s*/g, '').slice(0, 300);
      var catm = /类别\s*[=＝]\s*([^，,；;]+)/.exec(metaPart);
      var cat = catm ? _clean(catm[1]) : '';
      if(!note && cat) note = cat;
      if(!note && !orig) return false;
      if(!note) note = '译注推荐条目';
      var key = _normKey(orig || zh) + '|' + _normKey(zh);
      if(seen[key]) return true;
      seen[key] = 1;
      items.push({ name: _clip(zh, 60), orig: _clip(orig, 80), meta: _clip(meta, 60), what: _clip(note, 300), zh: '' });
      return true;
    }
    // 若翻译输出已采用新箭头格式，直接复用现有解析
    if(s.indexOf('→') >= 0 || s.indexOf('->') >= 0) return !!_pushArrowNote(raw, items, seen);
    return false;
  }
  function _translationNoteLines(){
    var out = [];
    try{
      if(typeof collectAllTransNotes === 'function'){
        var arr = collectAllTransNotes();
        if(Array.isArray(arr)) arr.forEach(function(x){ out.push(x); });
      } else if(typeof TS_LAST_OUT !== 'undefined' && typeof extractTransNotes === 'function'){
        var a = extractTransNotes(TS_LAST_OUT);
        if(Array.isArray(a)) a.forEach(function(x){ out.push(x); });
      }
    }catch(e){}
    return out;
  }
  function _recommendedItems(src, dst){
    var items = [], seen = {}, lines = _translationNoteLines();
    var hay = (String(src || '') + '\n' + String(dst || '')).toLowerCase();
    var hayN = _normKey(hay);
    lines.forEach(function(line){
      try{
        var one = [], ls = {};
        if(!_pushRecommendedNote(line, one, ls)) return;
        if(hay && one.length){
          var it = one[0];
          var f = _normKey(it.orig || ''), n = _normKey(it.name || '');
          if(hayN && (f || n) && (!f || hayN.indexOf(f) < 0) && (!n || hayN.indexOf(n) < 0)) return;
        }
        one.forEach(function(it){
          var k = _normKey(it.orig || it.name) + '|' + _normKey(it.name);
          if(seen[k]) return;
          seen[k] = 1; items.push(it);
        });
      }catch(e){}
    });
    // 已通过「提取译注入库」转入专有译词库的推荐条目：仅在仍出现于当前原文时补入，避免串书
    if(!items.length){
      try{
        var gl = (typeof GLOSS !== 'undefined' && GLOSS && Array.isArray(GLOSS.terms)) ? GLOSS.terms : [];
        gl.forEach(function(t){
          if(!t || !Array.isArray(t.tags) || t.tags.indexOf('译注建议') < 0) return;
          var f = _clean(t.foreign || ''), n = _clean(t.zh || '');
          if(!f || !n) return;
          var fN = _normKey(f), nN = _normKey(n);
          if(hayN && (!fN || hayN.indexOf(fN) < 0) && (!nN || hayN.indexOf(nN) < 0)) return;
          var note = _clean(t.note || t.brief || '');
          var key = _normKey(f) + '|' + _normKey(n);
          if(seen[key]) return;
          seen[key] = 1;
          items.push({ name: _clip(n, 60), orig: _clip(f, 80), meta: '', what: _clip(note || '译注推荐条目', 300), zh: '' });
        });
      }catch(e){}
    }
    return items;
  }

  function _sections(md){
    var lines = String(md || '').replace(/\r/g, '').split('\n');
    var out = [], cur = null;
    for(var i = 0; i < lines.length; i++){
      var m = /^\s*#{2,4}\s*(.+?)\s*$/.exec(lines[i]);
      if(m){
        cur = { title: _clean(m[1]), lines: [] };
        out.push(cur);
      } else if(cur){
        cur.lines.push(lines[i]);
      }
    }
    return out;
  }
  function _splitRow(line){
    var s = line.trim();
    if(!s) return null;
    if(s.charAt(0) !== '|') return null;
    if(/^\|?\s*:?-{2,}/.test(s)) return null;
    var cells = s.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(function(x){ return _clean(x); });
    return cells;
  }
  function _pickName(text, cands){
    if(!text && !(cands && cands.length)) return '';
    var s = _clean(text || '');
    // 1) 引号里的译名最可靠：译为「表征」 / 推荐「X」
    var q = /[「『“"《]([^」』”"》]{1,40})[」』”"》]/.exec(s);
    if(q && _hasCJK(q[1])) return q[1].trim();
    // 2) 去掉常见前缀
    s = s.replace(/^(?:明确)?(?:(?:本语境)?推荐(?:一个)?(?:译法|译名|译为)?|建议(?:译名|译为|译作)?|可?译为|可?译作|采用|使用)\s*[:：]?\s*/, '');
    // 3) 取第一个短句（排除「理由/结合/该词」等说明性起头）
    var seg = s.split(/[，,；;。:：（(—\-]/)[0].trim();
    if(seg && _hasCJK(seg) && seg.length <= 24 && !/^(?:明确|推荐|一个|译法|理由|结合|该词|此译|最贴切|在本|根据)/.test(seg)) return seg;
    // 4) 从通行译法候选里取第一个
    if(cands && cands.length) return cands[0];
    return '';
  }

  /* 把一个词条块（### 词条：X / · 词条：X / **词条：X** 后的正文）解析成卡片 */
  function _pushTermBlock(origRaw, bodyLines, items, seen, headText){
    var orig = _clean(origRaw || '').split(/\s*[+＋]\s*/)[0].split(/[（(：:，,；;]/)[0].replace(/^[「『“"]|[」』”"]$/g, '').trim();
    if(!orig || orig.length > 80) return;
    var full = (bodyLines || []).join('\n').replace(/\*\*/g, '').replace(/`/g, '');
    function grab(re){ var m = re.exec(full); return m ? _clean(m[1]) : ''; }
    function grabRaw(re){ var m = re.exec(full); return m ? String(m[1] || '').replace(/\r/g, '').trim() : ''; }
    var etym = grab(/(?:字面\s*[\/／]\s*词源|词源\s*[\/／]\s*字面义|字面义|词源)\s*[:：]\s*([^\n]+)/);
    var optRaw = grabRaw(/通行译法\s*[:：]?\s*([\s\S]*?)(?=\n\s*(?:本语境推荐|理由|代价说明|建议处理|辨析)\s*[:：]?|\n\s*#{1,4}\s|$)/);
    var cands = [];
    if(optRaw){
      String(optRaw).split('\n').forEach(function(ln){
        var m = /^\s*[-*·•]\s+(.+)/.exec(ln);
        if(!m) return;
        var c = _clean(m[1]).split(/[（(:：;；\/]/)[0].trim();
        if(c && c.length <= 24 && _hasCJK(c) && !/^(译法|其一|其二)/.test(c)) cands.push(c);
      });
    }
    var analysis = grab(/辨析\s*[:：]\s*([^\n]+)/);
    var recommend = grab(/本语境推荐\s*[:：]\s*([^\n]+)/).split(/理由\s*[:：]/)[0].trim();
    var reason = grab(/理由\s*[:：]\s*([^\n]+)/);
    var cost = grab(/代价说明\s*[:：]\s*([^\n]+)/);
    var sug = grab(/(?:建议译名|推荐译名|中文译名|译名)\s*[:：]\s*([^\n]+)/);
    var name = _pickName(recommend, cands) || _pickName(sug, cands) || _pickName(headText, cands) || '';
    if(!name) return;
    if(name === orig && !_hasCJK(name)) return;
    var parts = [];
    if(etym) parts.push('字面／词源：' + etym);
    if(cands.length) parts.push('通行译法：' + cands.join('、'));
    else if(optRaw) parts.push('通行译法：' + optRaw.replace(/\s+/g, ' ').slice(0, 120));
    if(analysis) parts.push('辨析：' + analysis);
    if(cost) parts.push('代价说明：' + cost);
    var what = _clip(parts.join('；') || ('术语／专名，原文为「' + orig + '」，本段译作「' + name + '」。'), 280);
    // 「中文语境」：本语境里它被译成什么、为什么这样译；与「是什么」重复或译名即原文时省略
    var zh = '';
    if(recommend){
      var extra = recommend;
      // 去掉重复的「推荐译为 name」这类壳，保留解释
      extra = extra.replace(/^(?:明确)?(?:本语境)?推荐(?:一个)?(?:译法|译名|译为|译作)?\s*[:：]?\s*/, '').replace(/^(?:可)?(?:译为|译作|用|取|选)\s*[「『“"]?[^」』”"，,。;；：:\s]{1,24}[」』”"]?\s*/, '').replace(/^[。；;，,\s]+/, '');
      if(extra && _normKey(extra) === _normKey(name)) extra = '';
      zh = '在本语境中译为「' + name + '」' + (extra ? '：' + extra : '') + (reason ? '（理由：' + reason + '）' : '');
    }
    if(zh && (_normKey(zh) === _normKey(what) || _normKey(zh) === _normKey(orig) || _normKey(zh) === _normKey(name))) zh = '';
    var key = _normKey(orig) + '|' + _normKey(name);
    if(seen[key]) return;
    seen[key] = 1;
    items.push({ name: _clip(name, 60), orig: _clip(orig, 80), meta: '', what: what, zh: _clip(zh, 240) });
  }

  function _parseTermSection(sec, items, seen){
    var lines = sec.lines;
    // 1) markdown 表格：原文词 | 建议译名 | ...
    for(var i = 0; i < lines.length; i++){
      var cells = _splitRow(lines[i]);
      if(!cells || cells.length < 2) continue;
      var a = cells[0], b = cells[1];
      if(!a || !b) continue;
      if(/^(原文词?|术语|词条|原文|序号|名称)$/.test(a)) continue; // 表头
      if(/^(建议译名|中文|译名|中文译名)$/.test(b)) continue;
      if(/^[-—\s]+$/.test(a) || /^[-—\s]+$/.test(b)) continue;
      var orig = _clip(a, 80), name = _clip(b, 60);
      if(!orig || !name) continue;
      if(!_normKey(orig) || !_normKey(name)) continue;
      var key = _normKey(orig) + '|' + _normKey(name);
      if(seen[key]) continue;
      seen[key] = 1;
      var extra = cells.slice(2).filter(Boolean).join('；');
      items.push({ name: name, orig: orig, meta: '', what: _clip(extra || ('原文「' + orig + '」在本段译作「' + name + '」。'), 260), zh: '' });
    }
    // 2) 词条块：· 词条：xxx / 词源 / 现有译法 / 辨析 / 本语境推荐
    var blocks = [], cur = null;
    for(var j = 0; j < lines.length; j++){
      var ln = lines[j];
      var c = /^\s*(?:[·•\-*]\s*)?(?:\*\*)?词条(?:\*\*)?\s*[:：]\s*(.+)$/.exec(ln);
      var h = /^\s*(?:[·•\-*]|\d+[.、])\s*\*\*([^*：:]{2,48})\*\*\s*[:：]?\s*(.*)$/.exec(ln);
      if(c || h){
        if(cur) blocks.push(cur);
        cur = { head: c ? c[1] : h[1], body: c ? '' : (h[2] || ''), lines: [] };
      } else if(cur){
        cur.lines.push(ln);
      }
    }
    if(cur) blocks.push(cur);
    blocks.forEach(function(b){
      if(_splitRow(b.head)) return; // 表格行不重复处理
      _pushTermBlock(b.head, b.lines, items, seen, b.body || b.head);
    });
  }

  function _parseTermHeading(title, lines, items, seen){
    var m = /^词条\s*[:：]\s*(.+)$/.exec(title);
    if(!m) return;
    _pushTermBlock(m[1], lines, items, seen, m[1]);
  }

  function _parseNoteSection(sec, items, seen){
    var lines = (sec && sec.lines) ? sec.lines : [];
    var cur = null;
    for(var li = 0; li < lines.length; li++){
      var raw = lines[li];
      var s = _stripNotePrefix(raw);
      if(!s){ cur = null; continue; }
      if(/^(?:无需加注|无需加注。|无。?|无)$/.test(s)) continue;
      if(s.indexOf('→') >= 0 || s.indexOf('->') >= 0){
        cur = _pushArrowNote(raw, items, seen);
        if(items.length >= MAX_ITEMS) return;
      } else if(cur && !/^\s*#{1,4}\s/.test(raw)){
        if(s.length <= 200) cur.what = _clip((cur.what || '') + (cur.what ? ' ' : '') + s, 300);
      } else {
        cur = null;
      }
    }
    // 兼容旧格式：「X」译为「Y」……
    var txt = lines.filter(function(l){ return !/[→]|->/.test(l); }).join('\n');
    var re = /[「『“"]([^」』”"]{1,60})[」』”"]\s*(?:译为|译作|可译为)\s*[「『“"]([^」』”"]{1,40})[」』”"]\s*[，,：:]?\s*([^\n①-⑩]{0,200})/g;
    var m;
    while((m = re.exec(txt))){
      var orig = _clean(m[1]), name = _clean(m[2]), why = _clean(m[3]);
      if(!orig || !name) continue;
      var key = _normKey(orig) + '|' + _normKey(name);
      if(seen[key]) continue;
      seen[key] = 1;
      items.push({ name: _clip(name, 60), orig: _clip(orig, 80), meta: '', what: _clip('原文「' + orig + '」在本文中译作「' + name + '」' + (why ? '，' + why : '。'), 240), zh: '' });
    }
  }

  function _libraryItems(src, proof, items, seen){
    var srcLow = String(src || '').toLowerCase();
    // 专有译词库：优先已批准
    try{
      var gl = (typeof GLOSS !== 'undefined' && GLOSS && Array.isArray(GLOSS.terms)) ? GLOSS.terms : [];
      var confirmed = gl.filter(function(t){ return t && t.status === 'confirmed' && t.foreign && t.zh; });
      confirmed.concat(gl.filter(function(t){ return t && t.status !== 'confirmed' && t.foreign && t.zh; }));
      var list = confirmed.slice(0, 40);
      for(var i = 0; i < list.length; i++){
        var t = list[i];
        var f = String(t.foreign || '').trim();
        if(!f || srcLow.indexOf(f.toLowerCase()) < 0) continue;
        var name = _clean(t.zh), orig = _clean(f);
        var key = _normKey(orig) + '|' + _normKey(name);
        if(seen[key]) continue;
        seen[key] = 1;
        var note = _clean(t.brief || t.note || '');
        var type = _clean(t.type || '');
        var what = note || (type ? type + '，原文「' + orig + '」在本段译作「' + name + '」。' : '原文「' + orig + '」在本段译作「' + name + '」。');
        items.push({ name: _clip(name, 60), orig: _clip(orig, 80), meta: '', what: _clip(what, 260), zh: '' });
        if(items.length >= MAX_ITEMS) return;
      }
    }catch(e){}
    // 术语库
    try{
      var terms = (typeof TERMS !== 'undefined' && Array.isArray(TERMS)) ? TERMS : [];
      for(var j = 0; j < terms.length && items.length < MAX_ITEMS; j++){
        var tm = terms[j]; if(!tm || !tm.src || !tm.dst) continue;
        var s = String(tm.src).trim();
        if(!s || srcLow.indexOf(s.toLowerCase()) < 0) continue;
        var name2 = _clean(tm.dst), orig2 = _clean(s);
        var key2 = _normKey(orig2) + '|' + _normKey(name2);
        if(seen[key2]) continue;
        seen[key2] = 1;
        var nt = _clean(tm.note || ''), ct = _clean(tm.cat || '');
        var what2 = nt || (ct ? ct + '术语' : '原文「' + orig2 + '」在本段统一译为「' + name2 + '」。');
        items.push({ name: _clip(name2, 60), orig: _clip(orig2, 80), meta: '', what: _clip(what2, 260), zh: '' });
      }
    }catch(e){}
  }

  function parse(proofMd, src, dst){
    var items = [], seen = {};
    // 翻译功能产出的推荐译注是校对译者注的唯一主来源；有推荐译注时两边保持同一份，
    // 不再混入校对模型临时另抽的一套注释。旧任务没有推荐译注时，才退回校对输出/词库解析。
    var recommended = _recommendedItems(src, dst);
    if(recommended.length) return recommended.slice(0, MAX_ITEMS);
    var secs = _sections(proofMd);
    secs.forEach(function(sec){
      if(/^词条\s*[:：]/.test(sec.title)){
        _parseTermHeading(sec.title, sec.lines, items, seen);
        return;
      }
      if(/术语|争议|延伸/.test(sec.title)) _parseTermSection(sec, items, seen);
      if(/注释建议|译者注|尾注/.test(sec.title)) _parseNoteSection(sec, items, seen);
    });
    // 兜底：输出里若用粗体「**词条：X**」而不是标题，直接从全文扫块
    var plain = String(proofMd || '').replace(/\*\*/g, '');
    var reB = /(?:^|\n)\s*(?:[·•\-*]\s*)?词条\s*[:：]\s*([^\n]{1,80})\n([\s\S]*?)(?=\n\s*(?:[·•\-*]\s*)?词条\s*[:：]|\n\s*#{1,4}\s|$)/g;
    var mb;
    while((mb = reB.exec(plain))){
      _pushTermBlock(mb[1], mb[2].split('\n'), items, seen, mb[1]);
    }
    // 输出里没有术语段时，从译文前的原文里补本地词库
    if(src) _libraryItems(src, proofMd, items, seen);
    return items.slice(0, MAX_ITEMS);
  }

  function _descText(it){
    it = it || {};
    var what = _clean(it.what || '');
    var zh = _zhText(it);
    if(zh && _normKey(zh) !== _normKey(what)){
      if(what && !/[。！？；;]$/.test(what)) what += '；';
      what += zh;
    }
    return what;
  }
  function formatItem(it){
    it = it || {};
    var name = _clean(it.name || '');
    var orig = _clean(it.orig || '');
    var meta = _clean(it.meta || '');
    if(orig && !meta){
      var sp = _splitOrigMeta(orig);
      orig = sp.orig;
      meta = sp.meta;
    }
    var inside = orig;
    if(meta) inside = inside ? inside + '，' + meta : meta;
    var desc = _descText(it);
    if(inside) return name + ' →（' + inside + '）：' + desc;
    return name + '：' + desc;
  }
  function _itemHtml(it, i){
    return '<div class="tn-item" data-i="' + i + '" tabindex="0">' +
      '<div class="tn-body"><div class="tn-note">' + esc(formatItem(it)) + '</div></div>' +
      '<button class="btn gray sm tn-copy" data-ci="' + i + '">复制</button>' +
    '</div>';
  }

  function _copy(text){
    var done = function(){ try{ if(typeof toast === 'function') toast('已复制到剪贴板'); }catch(e){} };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done).catch(function(){ _copyFallback(text); done(); });
    } else { _copyFallback(text); done(); }
  }
  function _copyFallback(text){
    try{
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }catch(e){}
  }

  function _ensureBox(out){
    var old = out.querySelector('#tn-box'); if(old) old.remove();
    var box = document.createElement('div');
    box.id = 'tn-box'; box.className = 'tn-box';
    out.appendChild(box);
    return box;
  }

  function render(opts){
    opts = opts || {};
    var out = document.getElementById('out'); if(!out) return [];
    var items = parse(opts.proof || '', opts.src || '', opts.dst || '');
    lastItems = items;
    var box = out.querySelector('#tn-box');
    if(!items.length){ if(box) box.remove(); return []; }
    box = _ensureBox(out);
    box.innerHTML =
      '<div class="tn-head">' +
        '<span class="tn-title">📝 译者注 <span class="tn-count">' + items.length + ' 条</span></span>' +
        '<span class="tn-hint">正文可选中复制；也可点选条目后批量复制</span>' +
        '<span class="tn-btns"><button class="btn gray sm" id="tn-copy-sel">复制选中</button><button class="btn pri sm" id="tn-copy-all">复制全部</button></span>' +
      '</div>' +
      '<div class="tn-list">' + items.map(_itemHtml).join('') + '</div>';
    function bind(){
      box.querySelectorAll('.tn-item').forEach(function(el){
        el.onclick = function(e){
          if(e.target && e.target.closest && e.target.closest('.tn-copy')) return;
          el.classList.toggle('sel');
        };
      });
      box.querySelectorAll('.tn-copy').forEach(function(btn){
        btn.onclick = function(e){
          e.stopPropagation();
          var it = items[+btn.dataset.ci]; if(it) _copy(formatItem(it));
        };
      });
      var all = box.querySelector('#tn-copy-all');
      if(all) all.onclick = function(){ _copy(items.map(formatItem).join('\n\n')); };
      var sel = box.querySelector('#tn-copy-sel');
      if(sel) sel.onclick = function(){
        var picked = Array.from(box.querySelectorAll('.tn-item.sel')).map(function(el){ return items[+el.dataset.i]; }).filter(Boolean);
        if(!picked.length){ if(typeof toast === 'function') toast('先点选要复制的条目', 'w'); return; }
        _copy(picked.map(formatItem).join('\n\n'));
      };
    }
    bind();
    try{ localStorage.setItem(LS_TN, JSON.stringify({ t: Date.now(), src: String(opts.src || '').slice(0, 120), items: items })); }catch(e){}
    return items;
  }

  function restore(proof, src, dst){
    // 重新解析（不调模型）；若解析不到则沿用本会话缓存
    var items = parse(proof || '', src || '', dst || '');
    if(!items.length){
      try{
        var c = JSON.parse(localStorage.getItem(LS_TN) || 'null');
        if(c && Array.isArray(c.items) && c.src === String(src || '').slice(0, 120)) items = c.items;
      }catch(e){}
    }
    lastItems = items;
    var out = document.getElementById('out'); if(!out) return items;
    if(!items.length){ var ob = out.querySelector('#tn-box'); if(ob) ob.remove(); return []; }
    var box = _ensureBox(out);
    box.innerHTML =
      '<div class="tn-head"><span class="tn-title">📝 译者注 <span class="tn-count">' + items.length + ' 条</span></span>' +
      '<span class="tn-hint">上次校对生成；正文可选中复制</span><span class="tn-btns"><button class="btn gray sm" id="tn-copy-sel">复制选中</button><button class="btn pri sm" id="tn-copy-all">复制全部</button></span></div>' +
      '<div class="tn-list">' + items.map(_itemHtml).join('') + '</div>';
    box.querySelectorAll('.tn-item').forEach(function(el){
      el.onclick = function(e){ if(e.target && e.target.closest && e.target.closest('.tn-copy')) return; el.classList.toggle('sel'); };
    });
    box.querySelectorAll('.tn-copy').forEach(function(btn){ btn.onclick = function(e){ e.stopPropagation(); var it = items[+btn.dataset.ci]; if(it) _copy(formatItem(it)); }; });
    var all = box.querySelector('#tn-copy-all'); if(all) all.onclick = function(){ _copy(items.map(formatItem).join('\n\n')); };
    var sel = box.querySelector('#tn-copy-sel');
    if(sel) sel.onclick = function(){
      var picked = Array.from(box.querySelectorAll('.tn-item.sel')).map(function(el){ return items[+el.dataset.i]; }).filter(Boolean);
      if(!picked.length){ if(typeof toast === 'function') toast('先点选要复制的条目', 'w'); return; }
      _copy(picked.map(formatItem).join('\n\n'));
    };
    return items;
  }

  function current(proof, src, dst){
    var items = parse(proof || '', src || '', dst || '');
    if(!items.length && lastItems.length) items = lastItems;
    if(!items.length){
      try{
        var c = JSON.parse(localStorage.getItem(LS_TN) || 'null');
        if(c && Array.isArray(c.items) && c.items.length && (!src || c.src === String(src || '').slice(0, 120))) items = c.items;
      }catch(e){}
    }
    return items || [];
  }
  function toMarkdown(list){
    list = list || lastItems || [];
    if(!list.length) return '';
    return '## 译者注\n\n' + list.map(formatItem).join('\n\n');
  }
  window.TranslatorNotes = { render: render, restore: restore, parse: parse, current: current, toMarkdown: toMarkdown, formatItem: formatItem, copyAll: function(){ var box = document.getElementById('tn-box'); if(box){ var b = box.querySelector('#tn-copy-all'); if(b) b.click(); } } };
})();
