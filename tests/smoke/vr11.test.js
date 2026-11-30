// Smoke test for 11 v 11 in VR (vr11.html), played in the browser: the setup opens, the stadium and 22
// players build, a few seconds on the keyboard (run, sprint, call, pass, shoot, tackle) throw nothing, and
// you're the same man throughout. Screenshots of your first-person view go to tests/smoke/out/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { startServer } from '../../tools/serve.mjs';

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.module.js';
const LOCAL_THREE = new URL('../../node_modules/three/build/three.module.js', import.meta.url).pathname;
const OUT = new URL('./out/', import.meta.url);
let server, browser;

before(async () => {
  await mkdir(OUT, { recursive: true });
  server = await startServer(0);
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
});
after(async () => { await browser?.close(); await server?.close(); });

async function open(path) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(180000);
  await page.route(THREE_URL, r => r.fulfill({ path: LOCAL_THREE, contentType: 'text/javascript' }));
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => { if (/\.(m?js|html)$/.test(new URL(r.url()).pathname)) errors.push(`failed to load ${r.url()}`); });
  await page.goto(server.url + path, { waitUntil: 'load' });
  return { page, errors };
}

test('vr11: the setup opens with every position', async () => {
  const { page, errors } = await open('/vr11.html');
  await page.waitForSelector('#setup:not([hidden])');
  assert.equal(await page.$$eval('#sPos option', o => o.length), 10);
  assert.equal(await page.$$eval('#sForm option', o => o.length), 6);
  await page.selectOption('#sForm', '3-5-2');
  assert.ok((await page.$$eval('#sPos option', o => o.map(x => x.textContent))).some(t => t.startsWith('LWB')));
  assert.ok(await page.$$eval('#sHome option', o => o.length) > 40);
  assert.deepEqual(errors, []);
  await page.close();
});

test('vr11: a match builds and plays in the browser, and you stay yourself', async () => {
  const { page, errors } = await open('/vr11.html?play=1&film=1&pos=7&home=ITA&away=FRA&form=4-3-3&ment=1');
  await page.waitForSelector('#start:not([hidden])');
  await page.click('#goBrowser');
  const step = s => page.evaluate(n => { for (let i = 0; i < n; i++) window.vr11.step(1 / 30, false); window.vr11.step(1 / 30, true); }, Math.round(s * 30));
  await step(2.5);
  await page.screenshot({ path: new URL('vr11-kickoff.png', OUT).pathname });
  for (const [keys, s] of [[['KeyW'], 0.8], [['KeyW', 'ShiftLeft'], 0.8], [['KeyE'], 0.1], [['KeyD'], 0.5], [['Space'], 0.1], [['KeyF'], 0.5], [['KeyN'], 0.1], [['KeyT'], 0.1], [['KeyG'], 0.1], [['KeyG'], 0.1], [['KeyA'], 0.5]]) {
    for (const k of keys) await page.keyboard.down(k);
    await step(s);
    for (const k of keys) await page.keyboard.up(k);
    await step(0.2);
  }
  await step(3);
  await page.screenshot({ path: new URL('vr11-play.png', OUT).pathname });
  const st = await page.evaluate(() => { const w = window.vr11.w; return { form: w.formation.home, ment: w.tactics.home.mentality, clock: w.clock, ctrl: w.ctrl, fixed: w.fixed, ok: w.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.z)) }; });
  assert.ok(st.clock > 3, `clock ran (${st.clock})`);
  assert.equal(st.ctrl, 'h7'); assert.equal(st.fixed, 'h7');
  assert.ok(st.ok);
  assert.equal(st.form, '4-3-3');
  assert.equal(st.ment, -1, 'attacking, then T: round to defensive');
  assert.deepEqual(errors, []);
  await page.close();
});
