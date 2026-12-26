const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://127.0.0.1:8123/index.html', { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(600);
  let pass = 0, fail = 0;
  const t = (name, cond) => { if(cond){ pass++; } else { fail++; console.log('FAIL ' + name); } };

  // 1. 函数存在
  t('buildSystem 是函数', await page.evaluate(() => typeof buildSystem === 'function'));
  t('buildTransSystem 是函数', await page.evaluate(() => typeof buildTransSystem === 'function'));

  // 2. 默认调性（专业可读）：校对提示词含简报段
  const sb = await page.evaluate(() => {
    const el = document.getElementById('tone');
    if(el) el.value = '专业可读';
    const s = buildSystem();
    return { has: s.indexOf('风格简报') >= 0, hasItem: s.indexOf('准确优先，其次顺畅') >= 0, hasTone: s.indexOf('体裁调性：专业可读') >= 0 };
  });
  t('buildSystem 含风格简报段', sb.has);
  t('buildSystem 含具体条目', sb.hasItem);
  t('buildSystem 含调性名', sb.hasTone);

  // 3. 翻译提示词含简报段
  const tb = await page.evaluate(() => {
    const s = buildTransSystem();
    return { has: s.indexOf('风格简报') >= 0, hasItem: s.indexOf('准确优先，其次顺畅') >= 0 };
  });
  t('buildTransSystem 含风格简报段', tb.has);
  t('buildTransSystem 含具体条目', tb.hasItem);

  // 4. 换调性（大众科普）后条目跟着变
  const kp = await page.evaluate(() => {
    const el = document.getElementById('tone');
    if(el) el.value = '大众科普';
    const s = buildSystem();
    return s.indexOf('术语第一次出现就用一句大白话解释') >= 0;
  });
  t('换调性后条目跟着变', kp);

  // 5. 旧锚点未动
  t('旧锚点 #btn-tone 未动', await page.evaluate(() => !!document.getElementById('btn-tone')));
  t('旧锚点 #ao-tone 未动', await page.evaluate(() => !!document.getElementById('ao-tone')));

  // 6. 无页面错误
  t('无页面错误', errors.length === 0);

  console.log('PASS=' + pass + ' FAIL=' + fail + ' TOTAL=' + (pass + fail));
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
