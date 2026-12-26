const { chromium } = require('C:/Users/Andrew/.workbuddy/binaries/node/workspace/node_modules/playwright-core');

(async () => {
  const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrs = [], pageErrors = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrs.push(m.text()); });
  page.on('pageerror', e => pageErrors.push(e.message));

  let pass = 0, fail = 0;
  const T = async (name, fn) => {
    try { await fn(); pass++; console.log('  ✅ ' + name); }
    catch (e) { fail++; console.log('  ❌ ' + name + ' → ' + e.message); }
  };

  await page.goto('http://127.0.0.1:8123/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.TransProof && TransProof.version, null, { timeout: 20000 });
  await page.evaluate(() => window.TransProof.fill({ apiKey: 'sk-test', baseUrl: 'http://mock.local/v1' }));

  const runMock = async (chunks, gapMs, timeoutSec) => page.evaluate(async ({ chunks, gapMs, timeoutSec }) => {
    const origFetch = window.fetch;
    const oldTimeout = CFG.timeout;
    CFG.timeout = timeoutSec;
    window.fetch = (url, opts) => new Promise((resolve, reject) => {
      let ctrlRef = null;
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        start(c) {
          ctrlRef = c;
          let i = 0;
          const tick = () => {
            if (i >= chunks.length) {
              try { c.enqueue(enc.encode('data: [DONE]\n\n')); c.close(); } catch (_) {}
              return;
            }
            try { c.enqueue(enc.encode('data: ' + JSON.stringify({ choices: [{ delta: { content: chunks[i++] } }] }) + '\n\n')); } catch (_) {}
            setTimeout(tick, gapMs);
          };
          tick();
          if (opts && opts.signal) {
            const onAbort = () => { try { ctrlRef.error(new DOMException('Aborted', 'AbortError')); } catch (_) {} };
            if (opts.signal.aborted) onAbort();
            else opts.signal.addEventListener('abort', onAbort, { once: true });
          }
        }
      });
      resolve(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    });
    try {
      const r = await callModel('sys', 'user', () => {}, undefined, { baseUrl: 'http://mock.local/v1', model: 'm', apiKey: 'k' });
      return { ok: true, text: r.text };
    } catch (e) {
      return { ok: false, name: e.name, message: e.message };
    } finally {
      window.fetch = origFetch;
      CFG.timeout = oldTimeout;
    }
  }, { chunks, gapMs, timeoutSec });

  await T('持续返回内容超过总超时也不会被误杀（一校长回答）', async () => {
    const r = await runMock(['一', '校', '输', '出'], 400, 1);
    if (!r.ok) throw new Error('仍被超时切断: ' + r.message);
    if (r.text !== '一校输出') throw new Error('输出不完整: ' + r.text);
  });

  await T('连续无新内容超过设定秒数仍会超时（真卡住能退出）', async () => {
    // 只有开头一块数据，之后一直静默；应触发看门狗
    const r = await page.evaluate(async () => {
      const origFetch = window.fetch;
      const oldTimeout = CFG.timeout;
      CFG.timeout = 1;
      window.fetch = (url, opts) => new Promise(resolve => {
        const enc = new TextEncoder();
        const stream = new ReadableStream({
          start(c) {
            c.enqueue(enc.encode('data: ' + JSON.stringify({ choices: [{ delta: { content: '开头' } }] }) + '\n\n'));
            if (opts && opts.signal) opts.signal.addEventListener('abort', () => {
              try { c.error(new DOMException('Aborted', 'AbortError')); } catch (_) {}
            }, { once: true });
          }
        });
        resolve(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
      });
      try {
        await callModel('sys', 'user', () => {}, undefined, { baseUrl: 'http://mock.local/v1', model: 'm', apiKey: 'k' });
        return { ok: true };
      } catch (e) {
        return { ok: false, name: e.name, message: e.message };
      } finally {
        window.fetch = origFetch;
        CFG.timeout = oldTimeout;
      }
    });
    if (r.ok) throw new Error('挂死请求没有被超时终止');
    if (!/超时/.test(r.message)) throw new Error('超时提示不对: ' + r.name + ' / ' + r.message);
  });

  console.log('\n========== 汇总 ==========');
  console.log('通过: ' + pass + '  失败: ' + fail);
  console.log('console errors: ' + consoleErrs.length);
  consoleErrs.slice(0, 10).forEach(e => console.log('  [console]', e));
  console.log('page errors: ' + pageErrors.length);
  pageErrors.slice(0, 10).forEach(e => console.log('  [pageerror]', e));
  await browser.close();
  process.exit(fail || consoleErrs.length || pageErrors.length ? 1 : 0);
})().catch(e => { console.error('FATAL:', e); process.exit(1); });
