const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let pass = 0, fail = 0;
function T(name, ok){ if(ok){ pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name); } }
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html');
  await page.waitForTimeout(800);

  // 源码级断言：lastFull 声明必须在 try 块之外（否则 catch 暂停分支访问不到）
  const src = await page.evaluate(async () => {
    const r = await fetch('js/07-run-features.js');
    return await r.text();
  });
  T('lastFull 声明在 try 外', src.includes("let lastFull = '';\n  try{"));
  T('lastFull 不在 try 内声明', !src.includes("try{\n    let lastFull"));

  const api = await page.evaluate(() => ({
    appv: (typeof APP_VERSION !== 'undefined') ? APP_VERSION : null,
    hasRun: !!document.querySelector('#btn-run'),
    hasPause: !!document.querySelector('#btn-pause'),
    hasStop: !!document.querySelector('#btn-stop'),
    hasSrc: !!document.querySelector('#src'),
  }));
  T('APP_VERSION 三段式', typeof api.appv === 'string' && api.appv.split('.').length === 3);
  T('旧锚点 #btn-run 未动', api.hasRun);
  T('旧锚点 #btn-pause 未动', api.hasPause);
  T('旧锚点 #btn-stop 未动', api.hasStop);
  T('旧锚点 #src 未动', api.hasSrc);
  T('无页面错误', pageErrors.length === 0);

  await browser.close();
  console.log('\n  通过 ' + pass + ' / 失败 ' + fail);
  process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
