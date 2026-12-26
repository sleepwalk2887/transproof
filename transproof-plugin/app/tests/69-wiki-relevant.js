// T-031 修复：维基查证「词不对题」→ 中文维基用中文译名搜 + 结果相关性校验
const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const BASE = 'http://127.0.0.1:8123/index.html';
let pass = 0, fail = 0;
function ok(name, cond){ if(cond){ pass++; console.log('  PASS ' + name); } else { fail++; console.log('  FAIL ' + name); } }
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto(BASE, { waitUntil: 'networkidle' });

  const r = await page.evaluate(() => {
    const out = {};
    out.hasWikiRelevant = (typeof window.wikiRelevant === 'function');
    out.hasWikiCleanTitle = (typeof window.wikiCleanTitle === 'function');
    out.hasGvWikiLookup = (typeof window.gvWikiLookup === 'function');
    out.appv = (typeof APP_VERSION === 'string') ? APP_VERSION : '';
    out.btnPnoun = !!document.getElementById('btn-pnoun');
    out.aoPnoun = !!document.getElementById('ao-pnoun');
    out.btnFb = !!document.getElementById('btn-fb');
    const W = window.wikiRelevant;
    out.relevant_zh = W('认识论（哲学）', '认识论');       // 标题含查询词 → true
    out.irrelevant_nintendo = W('任天堂', '认识论');        // 完全不相关 → false
    out.empty_title = W('', 'x');                          // 空标题 → false
    out.empty_q = W('x', '');                              // 空查询 → false
    out.prefix = W('任天堂Switch', '任天堂');              // 查询词是标题前缀 → true
    out.short_q = W('a', 'ab');                            // 查询词 < 2 字符跳过校验 → true
    out.case_insensitive = W('Epistemology', 'epistemology'); // 大小写不敏感 → true
    return out;
  });

  ok('window.wikiRelevant 导出', r.hasWikiRelevant);
  ok('window.wikiCleanTitle 导出', r.hasWikiCleanTitle);
  ok('window.gvWikiLookup 导出', r.hasGvWikiLookup);
  ok('APP_VERSION 三段式', r.appv.split('.').length === 3);
  ok('旧锚点 #btn-pnoun 未动', r.btnPnoun);
  ok('旧锚点 #ao-pnoun 未动', r.aoPnoun);
  ok('旧锚点 #btn-fb 未动', r.btnFb);
  ok('相关：标题含查询词 → true', r.relevant_zh === true);
  ok('不相关：任天堂 vs 认识论 → false（挡词不对题）', r.irrelevant_nintendo === false);
  ok('空标题 → false', r.empty_title === false);
  ok('空查询 → false', r.empty_q === false);
  ok('查询词是标题前缀 → true', r.prefix === true);
  ok('查询词 < 2 字符跳过校验 → true', r.short_q === true);
  ok('大小写不敏感 → true', r.case_insensitive === true);
  ok('无页面错误', errs.length === 0);

  await browser.close();
  console.log('PASS=' + pass + ' FAIL=' + fail);
  process.exit(fail ? 1 : 0);
})();
