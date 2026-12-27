// v4.64：输出/工具栏联合（勾选内容 + 文件名 + 复制/Markdown/Word/PDF）
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let pass=0, fail=0;
function T(name, ok, extra){ if(ok){ pass++; console.log('  ok  '+name); } else { fail++; console.log('  FAIL '+name+(extra?' :: '+extra:'')); } }
(async()=>{
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();
  const errs=[];
  page.on('pageerror', e=>errs.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html');
  await page.waitForTimeout(800);

  // 页面内测试（如上方偶然失败则直接执行）
  const res = await page.evaluate(async () => {
    const NL = String.fromCharCode(10);
    const out = {};
    LAST_OUT = '## 一、修订后译文' + NL + NL + '这里是校对后的正文。' + NL + NL + '## 二、逐条批注' + NL + NL + '- 这条批注不应被带进 Word。';
    window.__dl = [];
    window.__dlBlob = [];
    window.dl = function(n,c,t){ window.__dl.push({n:n,c:c,t:t}); };
    window.dlBlob = function(n,b){ window.__dlBlob.push({n:n,size:b.size,type:b.type}); };
    document.querySelector('#btn-copy').click();
    await new Promise(r=>setTimeout(r,120));
    out.modalOpen = document.querySelector('#modal').classList.contains('on');
    out.secs = document.querySelectorAll('.copy-sec').length;
    out.fileInput = !!document.querySelector('#out-filename');
    out.defName = (document.querySelector('#out-filename')||{}).value || '';
    out.btns = ['#out-md','#out-docx','#out-pdf','#copy-do'].every(function(s){ return !!document.querySelector(s); });
    out.tplFile = !!document.querySelector('#out-tpl-file');
    document.querySelector('#copy-core').click();
    document.querySelector('#out-filename').value = '我的校对稿';
    document.querySelector('#out-md').click();
    await new Promise(r=>setTimeout(r,120));
    out.md = window.__dl[0] || null;
    document.querySelector('#out-docx').click();
    for(let i=0;i<100 && !window.__dlBlob.length;i++) await new Promise(r=>setTimeout(r,100));
    out.word = window.__dlBlob[0] || null;
    document.querySelector('#out-pdf').click();
    for(let i=0;i<200 && window.__dlBlob.length<2;i++) await new Promise(r=>setTimeout(r,100));
    out.pdf = window.__dlBlob[1] || null;
    out.status = (document.querySelector('#fmt-status')||{}).textContent || '';
    closeModal();
    document.querySelector('#btn-docfmt').click();
    await new Promise(r=>setTimeout(r,100));
    out.toolOpen = document.querySelector('#modal').classList.contains('on') && !!document.querySelector('#out-filename');
    closeModal();
    document.querySelector('#btn-md').click();
    await new Promise(r=>setTimeout(r,100));
    out.mdOpen = document.querySelector('#modal').classList.contains('on') && !!document.querySelector('#out-docx');
    closeModal();
    TS_LAST_OUT = '# 译文' + NL + NL + '这是翻译正文。' + NL + NL + '## 译注建议' + NL + NL + '- foo → bar';
    document.querySelector('#ts-btn-docfmt').click();
    await new Promise(r=>setTimeout(r,100));
    out.transOpen = document.querySelector('#modal').classList.contains('on') && !!document.querySelector('#out-filename');
    out.transCoreLabel = (document.querySelector('#copy-core')||{}).textContent || '';
    out.transSecs = document.querySelectorAll('.copy-sec').length;
    out.transChecked = Array.from(document.querySelectorAll('.copy-sec')).filter(function(x){return x.checked;}).length;
    closeModal();
    out.badName = FMTExport.outName('work', '.docx', 'a/b:c?d');
    out.ver = APP_VERSION;
    return out;
  });

  T('复制结果打开统一输出弹窗', res.modalOpen && res.secs===2 && res.fileInput && res.btns && res.tplFile, JSON.stringify(res));
  T('默认文件名带校对稿前缀', String(res.defName).indexOf('校对稿_')===0, res.defName);
  T('仅修订后译文 + 自定义文件名导出 Markdown', !!(res.md && res.md.n==='我的校对稿.md' && res.md.c.indexOf('这里是校对后的正文')>=0 && res.md.c.indexOf('这条批注')<0), JSON.stringify(res.md));
  T('同一弹窗生成自定义文件名 Word', !!(res.word && res.word.n==='我的校对稿.docx' && res.word.size>0), JSON.stringify(res.word));
  T('同一弹窗生成自定义文件名 PDF', !!(res.pdf && res.pdf.n==='我的校对稿.pdf' && res.pdf.size>0), JSON.stringify(res.pdf));
  T('工具按钮共用同一弹窗', res.toolOpen);
  T('Markdown 按钮共用同一弹窗', res.mdOpen);
  T('翻译区套模板入口共用弹窗', res.transOpen && res.transSecs===2 && res.transChecked===1 && res.transCoreLabel.indexOf('仅译文正文')>=0, JSON.stringify({o:res.transOpen,s:res.transSecs,c:res.transChecked,l:res.transCoreLabel}));
  T('文件名非法字符清理', res.badName==='a_b_c_d.docx', res.badName);
  T('版本 4.68.0', res.ver==='4.68.0', res.ver);
  T('页面无 JS 报错', errs.length===0, errs.join(' | '));
  console.log('通过: '+pass+'  失败: '+fail);
  await browser.close();
  process.exit(fail?1:0);
})().catch(e=>{ console.error('FATAL:', e); process.exit(1); });
