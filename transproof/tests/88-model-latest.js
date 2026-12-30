// v4.74：模型刷新以服务商名单为准，不再把内置 gpt-4o 顶在最新模型前面；刷新后自动切到最新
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
    try{ localStorage.removeItem('tp.models'); localStorage.removeItem('tp.cfg'); }catch(e){}
    CFG = load(LS.cfg, DEF_CFG);
    out.ver = APP_VERSION;
    function fakeJson(obj){ return { ok: true, status: 200, json: async function(){ return obj; }, text: async function(){ return JSON.stringify(obj); } }; }
    const openaiModels = [{ id: 'gpt-4o' }, { id: 'gpt-4.1' }, { id: 'gpt-5.2' }, { id: 'gpt-6' }, { id: 'o3-mini' }, { id: 'text-embedding-3-large' }];
    const uiModels = [{ id: 'gpt-4o' }, { id: 'gpt-5.2' }, { id: 'gpt-6' }, { id: 'o3-mini' }, { id: 'text-embedding-3-large' }];
    const fetched = await fetchProviderModels('https://api.openai.com/v1', 'sk-openai', async function(){ return fakeJson({ data: openaiModels }); });
    out.fetched = fetched;

    // 缓存了服务商名单后，不再拼进静态推荐（gpt-4.1 不应凭空出现），且最新版排第一
    const cache = {}; cache['https://api.openai.com/v1'] = { models: ['gpt-4o', 'gpt-6'], updatedAt: Date.now(), baseUrl: 'https://api.openai.com/v1' };
    save(LS_MODELS, cache);
    out.authoritative = availableModelsFor('https://api.openai.com/v1');
    out.pickStable = pickNewestStableModel(['deepseek-chat-v4-preview', 'deepseek-chat']);
    localStorage.removeItem('tp.models');

    // 页面按钮：当前是内置预设 gpt-4o，刷新后自动切到服务商返回的 gpt-6
    document.querySelector('#baseUrl').value = 'https://api.openai.com/v1';
    document.querySelector('#apiKey').value = 'sk-ui';
    document.querySelector('#model').value = 'gpt-4o';
    const psel = document.querySelector('#provider');
    psel.value = 'https://api.openai.com/v1|gpt-4o|OpenAI · gpt-4o';
    window.fetch = async function(){ return fakeJson({ data: uiModels }); };
    document.querySelector('#btn-refresh-models').click();
    for(let i = 0; i < 60; i++){
      try{ if(JSON.parse(localStorage.getItem('tp.models') || '{}')['https://api.openai.com/v1']) break; }catch(e){}
      await new Promise(function(res){ setTimeout(res, 50); });
    }
    await new Promise(function(res){ setTimeout(res, 100); });
    out.ui = {
      model: document.querySelector('#model').value,
      opts: Array.from(document.querySelectorAll('#model-pick option')).map(function(o){ return o.value; }).filter(Boolean),
      msg: document.querySelector('#modelMsg').textContent,
      providerLabel: psel.options[psel.selectedIndex] ? psel.options[psel.selectedIndex].textContent : ''
    };

    // 手填自定义模型：刷新只更新列表，不强行覆盖
    document.querySelector('#model').value = 'my-private-gpt';
    document.querySelector('#btn-refresh-models').click();
    await new Promise(function(res){ setTimeout(res, 300); });
    out.manual = { model: document.querySelector('#model').value, opts: Array.from(document.querySelectorAll('#model-pick option')).map(function(o){ return o.value; }) };

    return out;
  }).catch(e => ({ fatal: String(e && e.stack || e) }));

  T('版本 4.75.0', r.ver === '4.75.0', r.ver || JSON.stringify(r));
  T('服务商返回的新模型排最前（gpt-6 > gpt-5.2 > 4.1 > 4o）', Array.isArray(r.fetched) && r.fetched[0] === 'gpt-6' && r.fetched.indexOf('gpt-5.2') < r.fetched.indexOf('gpt-4o') && r.fetched.indexOf('text-embedding-3-large') < 0, JSON.stringify(r.fetched));
  T('有服务商名单时不再混入旧的内置推荐模型', JSON.stringify(r.authoritative) === JSON.stringify(['gpt-6', 'gpt-4o']), JSON.stringify(r.authoritative));
  T('自动选模型优先稳定版，不选 preview', r.pickStable === 'deepseek-chat', r.pickStable);
  T('刷新后模型框自动切到 gpt-6', r.ui && r.ui.model === 'gpt-6', JSON.stringify(r.ui));
  T('刷新后下拉第一项是 gpt-6 且无静态 gpt-4.1', !!(r.ui && r.ui.opts[0] === 'gpt-6' && r.ui.opts.indexOf('gpt-4.1') < 0), JSON.stringify(r.ui && r.ui.opts));
  T('刷新后服务商标签同步显示 gpt-6', !!(r.ui && r.ui.providerLabel.indexOf('gpt-6') >= 0), JSON.stringify(r.ui && r.ui.providerLabel));
  T('刷新成功提示说明已更新为最新', !!(r.ui && r.ui.msg.indexOf('已更新为最新：gpt-6') >= 0), JSON.stringify(r.ui && r.ui.msg));
  T('手填自定义模型刷新后保持不变且仍在下拉中', !!(r.manual && r.manual.model === 'my-private-gpt' && r.manual.opts.indexOf('my-private-gpt') >= 0), JSON.stringify(r.manual));
  T('页面无 JS 报错', errs.length === 0, errs.join(' | '));
  if(r.fatal) console.log('FATAL: ' + r.fatal);
  console.log('通过: ' + pass + '  失败: ' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL:', e); process.exit(1); });
