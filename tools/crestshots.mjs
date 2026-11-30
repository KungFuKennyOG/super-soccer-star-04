// Draws every club's badge (game/ps2/crests.js) on one sheet, big and at shirt size, with its name.
//   CHROME=/usr/bin/google-chrome node tools/crestshots.mjs out/crests.png
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';

const out = process.argv[2] || 'out/crests.png';
const server = await startServer(+(process.env.PORT || 8126));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1260, height: 900 } });
  page.on('pageerror', e => console.log('[page error]', e.message));
  await page.goto(`${server.url}/tools/lab.html`, { waitUntil: 'domcontentloaded' });
  await page.setContent('<body style="margin:0;background:#20242c"><canvas id="c" width="1260" height="900"></canvas></body>');
  await page.evaluate(async base => {
    const { paintCrest, CRESTS, CREST_W } = await import(`${base}/game/ps2/crests.js`), { CLUBS } = await import(`${base}/rules/teams.js`);
    const ctx = document.getElementById('c').getContext('2d');
    ctx.font = '700 17px Roboto, Arial, sans-serif'; ctx.textAlign = 'center';
    CLUBS.forEach((t, i) => {
      const cx = 105 + (i % 6) * 210, y = 34 + Math.floor(i / 6) * 290, h = 170;
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(cx - 95, y - 18, 190, 268);
      paintCrest(ctx, t.id, cx - h * CREST_W / 2, y, h);
      ctx.fillStyle = t.kit.shirt; ctx.fillRect(cx + 44, y + 150, 44, 44);          // at shirt size, on the shirt's colour
      paintCrest(ctx, t.id, cx + 66 - 27 * CREST_W / 2, y + 158, 27);
      ctx.fillStyle = '#fff'; ctx.fillText(`${t.name.replace(/\b(\w)(\w*)/g, (m, a, b) => a + b.toLowerCase())} · ${CRESTS[t.id].emblem}`, cx, y + 228);
    });
  }, server.url);
  await page.screenshot({ path: out });
  console.log(out);
} finally { await browser.close(); await server.close(); }
