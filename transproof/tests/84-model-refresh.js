// v4.70：设置页模型列表刷新（多服务商适配、缓存、下拉、失败回退）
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
    out.ui = !!(document.querySelector('#btn-refresh-models') && document.querySelector('#model-pick') && document.querySelector('#modelMsg'));
    out.fns = ['fetchProviderModels','parseModelIds','filterChatModels','renderModelOptions','refreshModelListForSettings'].every(function(n){ return typeof window[n] === 'function'; });
    function fakeJson(obj, ok, status){
      return { ok: ok !== false, status: status || 200,
        json: async function(){ return obj; },
        text: async function(){ return JSON.stringify(obj); } };
    }
    const calls = [];
    const list = await fetchProviderModels('https://api.deepseek.com/', 'sk-test', async function(url, init){
      calls.push({ url: url, headers: (init && init.headers) || {} });
      return fakeJson({ data: [
        { id: 'deepseek-reasoner' }, { id: 'deepseek-chat' }, { id: 'text-embedding-3-small' }, { id: 'deepseek-chat' }
      ] });
    });
    out.standard = { list: list, url: calls[0].url, auth: calls[0].headers.Authorization };

    const ac = [];
    const al = await fetchProviderModels('https://api.anthropic.com/v1', 'sk-ant', async function(url, init){
      ac.push({ url: url, headers: init.headers });
      return fakeJson({ data: [{ id: 'claude-sonnet-4-5' }, { id: 'claude-haiku-4-5' }] });
    });
    out.anthropic = { list: al, url: ac[0].url, key: ac[0].headers['x-api-key'], ver: ac[0].headers['anthropic-version'] };

    const gc = [];
    const gl = await fetchProviderModels('https://generativelanguage.googleapis.com/v1beta/openai/', 'gemini-key', async function(url){
      gc.push(url);
      return fakeJson({ models: [
        { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-embedding-001', supportedGenerationMethods: ['embedContent'] }
      ] });
    });
    out.gemini = { list: gl, url: gc[0] };

    const oc = [];
    const ol = await fetchProviderModels('http://localhost:11434/v1', 'ollama', async function(url){
      oc.push(url);
      return fakeJson({ models: [{ name: 'qwen3:8b' }, { name: 'llama3.2:latest' }] });
    });
    out.ollama = { list: ol, url: oc[0] };

    out.filtered = filterChatModels(['text-embedding-3-small', 'tts-1', 'whisper-1', 'gpt-4o', 'dall-e-3', 'gpt-4.1']);
    out.badJson = false;
    try{ await fetchProviderModels('https://api.deepseek.com', 'sk-x', async function(){ return { ok: true, status: 200, json: async function(){ throw new Error('bad'); } }; }); }
    catch(e){ out.badJson = String(e.message).indexOf('JSON') >= 0; }

    // 真实按钮：通过 window.fetch 模拟服务商返回
    document.querySelector('#baseUrl').value = 'https://api.deepseek.com';
    document.querySelector('#apiKey').value = 'sk-ui';
    document.querySelector('#model').value = '';
    window.__uiCalls = [];
    window.fetch = async function(url){
      window.__uiCalls.push(url);
      return fakeJson({ data: [{ id: 'deepseek-reasoner' }, { id: 'deepseek-chat' }, { id: 'deepseek-chat-v4-preview' }, { id: 'text-embedding-3-small' }] });
    };
    document.querySelector('#btn-refresh-models').click();
    for(let i = 0; i < 60; i++){
      const raw = localStorage.getItem('tp.models');
      if(raw){ try{ if(JSON.parse(raw)['https://api.deepseek.com']) break; }catch(e){} }
      await new Promise(function(res){ setTimeout(res, 50); });
    }
    await new Promise(function(res){ setTimeout(res, 80); });
    const raw = localStorage.getItem('tp.models') || '{}';
    const cache = JSON.parse(raw);
    const rec = cache['https://api.deepseek.com'] || {};
    const optVals = Array.from(document.querySelectorAll('#model-pick option')).map(function(o){ return o.value; });
    out.uiResult = {
      url: window.__uiCalls[0] || '',
      cached: Array.isArray(rec.models) ? rec.models : [],
      hasTime: !!(rec.updatedAt && rec.updatedAt > 1000000000000),
      opts: optVals,
      model: document.querySelector('#model').value,
      msg: document.querySelector('#modelMsg').textContent,
      btnDisabled: document.querySelector('#btn-refresh-models').disabled,
      btnText: document.querySelector('#btn-refresh-models').textContent
    };
    document.querySelector('#model-pick').value = 'deepseek-reasoner';
    document.querySelector('#model-pick').dispatchEvent(new Event('change'));
    out.picked = document.querySelector('#model').value;

    // 失败：原有缓存/模型仍保留，并有明确提示
    window.fetch = async function(){ throw new Error('offline'); };
    document.querySelector('#model').value = 'deepseek-chat';
    let rejected = false;
    try{ await refreshModelListForSettings(); }catch(e){ rejected = true; }
    const optsAfter = Array.from(document.querySelectorAll('#model-pick option')).map(function(o){ return o.value; });
    out.fail = {
      rejected: rejected,
      msg: document.querySelector('#modelMsg').textContent,
      stillHas: optsAfter.indexOf('deepseek-chat') >= 0,
      model: document.querySelector('#model').value,
      btnDisabled: document.querySelector('#btn-refresh-models').disabled
    };

    // 手填模型：保存后回显仍保留，不被列表覆盖
    document.querySelector('#model').value = 'my-custom-model';
    CFG = { baseUrl: 'https://api.deepseek.com', model: 'my-custom-model', apiKey: 'sk-ui' };
    save(LS.cfg, CFG);
    fillCfg();
    const pickAfter = Array.from(document.querySelectorAll('#model-pick option')).map(function(o){ return o.value; });
    out.manual = { model: document.querySelector('#model').value, inPick: pickAfter.indexOf('my-custom-model') >= 0, selected: document.querySelector('#model-pick').value };
    return out;
  }).catch(e => ({ fatal: String(e && e.stack || e) }));

  T('版本 4.75.0', r.ver === '4.75.0', r.ver || JSON.stringify(r));
  T('设置页刷新按钮/列表/提示齐全', r.ui === true);
  T('模型刷新函数接口就绪', r.fns === true);
  T('OpenAI 兼容 /models 地址与鉴权正确', !!(r.standard && r.standard.url === 'https://api.deepseek.com/models' && r.standard.auth === 'Bearer sk-test'), JSON.stringify(r.standard));
  T('过滤非对话模型并去重，内置推荐排前', JSON.stringify(r.standard && r.standard.list) === JSON.stringify(['deepseek-chat','deepseek-reasoner']), JSON.stringify(r.standard && r.standard.list));
  T('Anthropic /v1/models 使用 x-api-key 与版本头', !!(r.anthropic && r.anthropic.url === 'https://api.anthropic.com/v1/models' && r.anthropic.key === 'sk-ant' && r.anthropic.ver === '2023-06-01'), JSON.stringify(r.anthropic));
  T('Gemini 适配原生 list 并去掉 models/ 前缀', !!(r.gemini && r.gemini.url.indexOf('/v1beta/models?key=gemini-key') >= 0 && r.gemini.list.length === 2 && r.gemini.list[0] === 'gemini-2.5-flash' && r.gemini.list[1] === 'gemini-2.5-pro'), JSON.stringify(r.gemini));
  T('Ollama 适配 /api/tags 与本地模型名', !!(r.ollama && r.ollama.url === 'http://localhost:11434/api/tags' && r.ollama.list.indexOf('qwen3:8b') >= 0 && r.ollama.list.indexOf('llama3.2:latest') >= 0), JSON.stringify(r.ollama));
  T('过滤 embedding/tts/whisper/dall-e 等', JSON.stringify(r.filtered) === JSON.stringify(['gpt-4o','gpt-4.1']), JSON.stringify(r.filtered));
  T('服务商返回非 JSON 时给出明确错误', r.badJson === true);
  T('点击刷新按钮请求服务商并缓存模型', !!(r.uiResult && r.uiResult.url === 'https://api.deepseek.com/models' && r.uiResult.hasTime && r.uiResult.cached.indexOf('deepseek-chat-v4-preview') >= 0), JSON.stringify(r.uiResult));
  T('刷新后下拉出现新模型并自动回填空模型名', !!(r.uiResult && r.uiResult.opts.indexOf('deepseek-chat-v4-preview') >= 0 && r.uiResult.opts.indexOf('deepseek-reasoner') >= 0 && r.uiResult.model === 'deepseek-chat'), JSON.stringify(r.uiResult));
  T('刷新成功提示与按钮复位正常', !!(r.uiResult && r.uiResult.msg.indexOf('已获取') >= 0 && r.uiResult.btnDisabled === false && r.uiResult.btnText.indexOf('刷新模型列表') >= 0), JSON.stringify(r.uiResult));
  T('从下拉选择模型会写入模型输入框', r.picked === 'deepseek-reasoner', r.picked);
  T('刷新失败保留已有列表和当前模型', !!(r.fail && r.fail.rejected && r.fail.msg.indexOf('获取失败') >= 0 && r.fail.stillHas && r.fail.model === 'deepseek-chat' && r.fail.btnDisabled === false), JSON.stringify(r.fail));
  T('手填自定义模型保存后仍保留且进入下拉', !!(r.manual && r.manual.model === 'my-custom-model' && r.manual.inPick && r.manual.selected === 'my-custom-model'), JSON.stringify(r.manual));
  T('页面无 JS 报错', errs.length === 0, errs.join(' | '));
  if(r.fatal) console.log('FATAL: ' + r.fatal);
  console.log('通过: ' + pass + '  失败: ' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL:', e); process.exit(1); });
