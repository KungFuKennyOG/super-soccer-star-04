// The '04 menus and HUD: one shared style for every canvas the game shows on an in-world panel.
// The bones are Kenny's reference, a 2003-04 console football front end (taken as a style, never its content):
// letterbox bands top and bottom, the title heavy and upright in the top one, button hints in the bottom one, a
// stack of dark rows with the picked one in colour. The third pass (uikit.js has why) put life on those bones: the
// colour is your team's, the picked row stands proud of the stack and glides, rows arrive one after another, bars
// lean, a ticker runs along the foot, and in the game the bands come apart into panels round you in the stadium
// (game/menus.js) instead of a picture of one on a flat screen. Still flat fills: no gloss, no glow, no italics.
// Type is the system sans (Roboto on the Quest, Inter / Arial elsewhere).
import * as THREE from 'three';
import { YEAR, NAME } from './brand.js';
import { PAL, ACC, text, measure, rr, slant, vgrad, accentGrad, box, blade, glyph, glyphW, arrowUD, arrowLR, star, stars, ease } from './uikit.js';
import { teamChip, icon } from './uichips.js';
export * from './uikit.js';
export * from './uichips.js';
export { YEAR, NAME };

// The stack of rows: one bordered box, rows 2 px apart.
// rows: [{ label, value?, star?, dim?, chip? (a team), stars?, icon? (a mode's line icon), head? (a dim header row) }].
// sel: the picked row: your accent, standing `pop` px proud of the stack each side, a button glyph on it and
// arrows at its right (o.arrows 'ud' | 'lr' | null). o.selPos: where the pick is on its way between rows (a
// fraction); o.enter 0..1: the rows arriving one after another from the left; o.hits: an array to add each row's
// rectangle to, { x, y, w, h, i: hit0 + its index } (what you can look at to pick). Returns the box's bottom.
export function stack(ctx, x, y, w, rh, rows, sel, { arrows = 'ud', size = rh * 0.54, indent = rh * 1.0, glyphK = 'A', gap = 2, selPos = sel, enter = 1, pop = 10, hits = null, hit0 = 0 } = {}) {
  const n = rows.length, step = rh + gap, h = n * rh + (n - 1) * gap;
  if (hits) rows.forEach((r, i) => { if (!r.head) hits.push({ x: x - pop, y: y + i * step, w: w + pop * 2, h: step, i: hit0 + i }); });
  const inK = i => ease(enter * (1 + n * 0.16) - i * 0.16), dxOf = k => (1 - k) * -54;
  rows.forEach((r, i) => {
    const k = inK(i); if (k <= 0) return;
    const ry = y + i * step;
    ctx.save(); ctx.globalAlpha = k; ctx.translate(dxOf(k), 0);
    rr(ctx, x, ry, w, rh, i === 0 ? [6, 6, 0, 0] : i === n - 1 ? [0, 0, 6, 6] : 0); ctx.fillStyle = r.fill || (r.head ? 'rgba(0,0,0,0.86)' : PAL.row); ctx.fill();
    if (!r.head) { ctx.fillStyle = ACC.soft; ctx.fillRect(x, ry, 4, rh); }
    if (i > 0) { ctx.fillStyle = PAL.sep; ctx.fillRect(x, ry - gap, w, gap); }
    ctx.restore();
  });
  ctx.save(); ctx.globalAlpha = ease(enter * 2); box(ctx, x, y, w, h, { fill: null }); ctx.restore();
  if (sel >= 0 && inK(sel) > 0) {
    const k = inK(sel), py = y + selPos * step - 3, ph = rh + 6;
    ctx.save(); ctx.globalAlpha = k; ctx.translate(dxOf(k), 0);
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    rr(ctx, x - pop, py, w + pop * 2, ph, 5); ctx.fillStyle = accentGrad(ctx, py, ph); ctx.fill();
    ctx.shadowColor = 'transparent';
    rr(ctx, x - pop, py, w + pop * 2, ph, 5); ctx.clip();
    ctx.fillStyle = ACC.dark ? 'rgba(16,17,22,0.85)' : 'rgba(255,255,255,0.92)'; ctx.fillRect(x - pop, py, 5, ph);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x - pop, py, w + pop * 2, 2);
    ctx.restore();
  }
  rows.forEach((r, i) => {
    const k = inK(i); if (k <= 0) return;
    const ry = y + i * step, cy = ry + rh / 2, on = i === sel, lit = sel >= 0 && Math.abs(i - selPos) < 0.5;
    const ink = lit ? ACC.ink : r.dim || r.head ? PAL.muted : r.color || PAL.ink, mark = lit ? ACC.ink : PAL.gold;
    ctx.save(); ctx.globalAlpha = k; ctx.translate(dxOf(k), 0);
    let lx = x + indent;
    if (r.icon) icon(ctx, r.icon, x + rh * 0.56, cy, rh * 0.52, lit ? ACC.ink : PAL.muted);
    else if (on && glyphK) glyph(ctx, glyphK, x + rh * 0.2, cy, rh * 0.64);
    if (r.chip) lx += teamChip(ctx, r.chip, lx, cy - rh * 0.29, rh * 0.58) + rh * 0.25;
    let right = x + w - (on && arrows === 'ud' ? rh * 0.8 : rh * 0.35);
    if (on && arrows === 'ud') arrowUD(ctx, x + w - rh * 0.42, cy, rh * 0.42, mark);
    if (on && r.icon && glyphK) { right -= rh * 0.7; glyph(ctx, glyphK, right, cy, rh * 0.6); right -= rh * 0.2; }
    if (r.star) { star(ctx, right - rh * 0.3, cy, rh * 0.42); right -= rh * 0.7; }
    if (r.stars !== undefined) { stars(ctx, r.stars, right, cy, rh * 0.42, { align: 'right' }); right -= rh * 2.5; }
    let vw = 0;
    if (r.value !== undefined && r.value !== null && r.value !== '') {
      const lr = on && arrows === 'lr', vx = lr ? right - rh * 0.5 : right;
      vw = text(ctx, r.value, vx, cy, { size, align: 'right', color: lit ? ACC.ink : r.vcolor || PAL.soft, max: w * 0.45 });
      if (lr) { arrowLR(ctx, right - rh * 0.12, cy, 1, rh * 0.34, mark); arrowLR(ctx, vx - vw - rh * 0.38, cy, -1, rh * 0.34, mark); vw += rh * 1.0; }
      // where this option sits among its choices: a row of pips under the value
      if (r.of > 1) { const pw = 9, pg = 4, span = r.of * pw + (r.of - 1) * pg, px0 = vx - span; for (let j = 0; j < r.of; j++) { ctx.fillStyle = j === r.at ? (lit ? ACC.ink : PAL.gold) : lit ? 'rgba(128,128,128,0.55)' : 'rgba(255,255,255,0.22)'; ctx.fillRect(px0 + j * (pw + pg), ry + rh - 9, pw, 3); } }
    }
    text(ctx, r.label, lx, cy, { size, color: ink, max: Math.max(20, right - lx - vw - rh * 0.4) });
    ctx.restore();
  });
  return y + h;
}

// The three bands of a menu canvas: a dark band top and bottom, each edged in your colour, and the middle between.
// In the game (o.glass) the middle is left clear: the bands and the middle are shown as three separate panels round
// you in the stadium (game/menus.js), and what is behind the middle one is the ground itself. For the title page
// and the tools, `back` is a picture to put there (game/ps2/menuscene.js), shaded on the left where the rows go
// and washed with a leaning bar of your colour. Returns the bands.
export const BAND = { top: 0.16, bottom: 0.2 };
export function bands(ctx, W, H, back, { glass = false } = {}) {
  const t = Math.round(H * BAND.top), b = Math.round(H * BAND.bottom), mh = H - t - b;
  ctx.clearRect(0, 0, W, H);
  if (!glass) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, t, W, mh); ctx.clip();
    if (back) { const k = Math.max(W / back.width, mh / back.height), bw = back.width * k, bh = back.height * k; ctx.drawImage(back, (W - bw) / 2, t + (mh - bh) / 2, bw, bh); }
    else { ctx.fillStyle = vgrad(ctx, t, H - b, [[0, '#7f97b4'], [0.55, '#5f7388'], [0.6, '#3f7a34'], [1, '#2f6226']]); ctx.fillRect(0, t, W, mh); }
    const sh = ctx.createLinearGradient(0, 0, W, 0); sh.addColorStop(0, 'rgba(4,5,8,0.58)'); sh.addColorStop(0.6, 'rgba(4,5,8,0.2)'); sh.addColorStop(1, 'rgba(4,5,8,0.05)');
    ctx.fillStyle = sh; ctx.fillRect(0, t, W, mh);
    ctx.globalAlpha = 0.2; blade(ctx, -mh * 0.3, t, W * 0.3, mh, { l: false });
    ctx.globalAlpha = 0.12; blade(ctx, W * 0.3 + 14, t, 26, mh); blade(ctx, W * 0.3 + 58, t, 10, mh);
    ctx.restore();
  }
  for (const [y0, hh] of [[0, t], [H - b, b]]) { ctx.fillStyle = vgrad(ctx, y0, y0 + hh, [[0, PAL.band0], [1, PAL.band1]]); ctx.fillRect(0, y0, W, hh); }
  ctx.fillStyle = accentGrad(ctx, t - 5, 5); ctx.fillRect(0, t - 5, W, 5);
  ctx.fillStyle = accentGrad(ctx, H - b, 5); ctx.fillRect(0, H - b, W, 5);
  ctx.fillStyle = PAL.gold; ctx.fillRect(0, t - 6.5, W, 1.5); ctx.fillRect(0, H - b + 5, W, 1.5);
  return { top: t, bottom: H - b, mid: mh };
}

// Our mark (a star on the accent in a silver ring) and the title, heavy and upright with a faint silver gradient.
export function mark(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = vgrad(ctx, cy - r, cy + r, [[0, '#f4f4f4'], [0.5, '#bdbdbd'], [1, '#8a8a8a']]); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2); ctx.fillStyle = vgrad(ctx, cy - r, cy + r, [[0, '#23252d'], [1, '#0b0c10']]); ctx.fill();
  ctx.restore();
  star(ctx, cx, cy + r * 0.04, r * 1.15);
}
export function title(ctx, s, x, cy, size, max = Infinity) {
  ctx.save();
  ctx.font = `900 ${Math.round(size)}px Roboto, Inter, "Helvetica Neue", Arial, "Liberation Sans", sans-serif`; ctx.textBaseline = 'middle';
  const w = ctx.measureText(s).width, k = Math.min(1, max / w);
  ctx.translate(x, cy); ctx.scale(k, 1);
  ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowOffsetX = ctx.shadowOffsetY = 2;
  ctx.fillStyle = vgrad(ctx, -size * 0.45, size * 0.45, [[0, '#ffffff'], [0.48, '#f0f0f0'], [0.56, '#c9ccd0'], [1, '#ececec']]);
  ctx.fillText(s, 0, size * 0.04);
  ctx.restore();
  return w * k;
}
// The top band: our mark on a leaning bar of your colour, the title after it, a note on a leaning tab at the right.
// o.enter 0..1 slides the bar and title in.
export function header(ctx, W, top, s, right = null, { enter = 1 } = {}) {
  const k = ease(enter * 1.6), cy = (top - 5) * 0.54, r = top * 0.27, bw = W * 0.105;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, top - 5); ctx.clip();
  blade(ctx, -top * 0.4 - (1 - k) * bw * 1.4, 0, bw + top * 0.4, top - 5, { l: false });
  blade(ctx, bw + 10 - (1 - k) * bw * 2, 0, 12, top - 5, { fill: PAL.gold });
  ctx.restore();
  mark(ctx, bw * 0.5 - (1 - k) * bw, cy, r);
  const tx = bw + top * 0.46;
  ctx.save(); ctx.globalAlpha = k;
  title(ctx, s, tx + (1 - k) * 40, cy, top * 0.38, (right ? W * 0.64 : W * 0.9) - tx);
  if (right) {
    const size = top * 0.22, tw = Math.min(W * 0.28, measure(ctx, right, size)) + 40, bh = top * 0.4, bx = W - tw - W * 0.04;
    blade(ctx, bx, cy - bh / 2, tw, bh, { fill: 'rgba(255,255,255,0.1)' });
    ctx.save(); slant(ctx, bx, cy - bh / 2, tw, bh); ctx.clip(); ctx.fillStyle = accentGrad(ctx, cy - bh / 2, bh); ctx.fillRect(bx - 20, cy + bh / 2 - 3, tw + 60, 3); ctx.restore();
    text(ctx, right, bx + tw / 2 + bh * 0.15, cy, { size, align: 'center', color: PAL.soft, max: W * 0.28 });
  }
  ctx.restore();
}

// The ticker along the foot of the bottom band: a gold tab with our star, then the line. In the game the line
// scrolls on its own little plane (game/menus.js), so this paints the strip and the tab and leaves the line out
// (s null); tools and the title page pass a line to paint it still.
export const TICK = { h: 34, tab: 132 };
export function ticker(ctx, W, H, s = null) {
  const y = H - TICK.h;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, y, W, TICK.h);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(0, y, W, 1);
  if (s) { ctx.save(); ctx.beginPath(); ctx.rect(TICK.tab, y, W - TICK.tab, TICK.h); ctx.clip(); text(ctx, s, TICK.tab + 26, y + TICK.h / 2, { size: 20, color: PAL.soft, weight: 500 }); ctx.restore(); }
  blade(ctx, -20, y, TICK.tab + 8, TICK.h, { fill: vgrad(ctx, y, H, [[0, PAL.gold], [1, PAL.goldLo]]), l: false });
  star(ctx, 22, y + TICK.h / 2, 20, true, '#101116');
  text(ctx, 'TIPS', 40, y + TICK.h / 2, { size: 19, weight: 900, color: '#101116' });
}
// The bottom band: button hints in a row (glyph + plain label), a status line under them, the ticker at the foot.
// items: [['A', 'Select'], ['B', 'Back'], ['star', 'New']]. o.tick: the ticker's line (null: left for the plane).
export function hints(ctx, W, H, items, status = null, { tick = null, enter = 1 } = {}) {
  const bottomY = H - Math.round(H * BAND.bottom), band = H - bottomY - TICK.h, gh = band * 0.3, size = band * 0.24, y = bottomY + 5 + band * 0.3;
  const parts = items.map(([k, s]) => ({ k, s, w: (k === 'star' ? gh : k ? glyphW(ctx, k, gh) : 0) + gh * 0.4 + measure(ctx, s, size) }));
  const gap = W * 0.07, total = parts.reduce((a, p) => a + p.w, 0) + gap * (parts.length - 1);
  let x = (W - total) / 2;
  for (const p of parts) {
    if (p.k === 'star') { star(ctx, x + gh / 2, y, gh * 0.8); x += gh; } else if (p.k) x += glyph(ctx, p.k, x, y, gh);
    x += gh * 0.4;
    x += text(ctx, p.s, x, y, { size }) + gap;
  }
  if (status) {
    const sy = bottomY + 5 + band * 0.74, gx = W * 0.05, k = ease(enter * 1.4);
    ctx.save(); ctx.globalAlpha = k;
    star(ctx, gx, sy, gh * 0.72);
    text(ctx, status, gx + gh * 0.7, sy, { size: size * 0.92, color: PAL.soft, max: W * 0.88 });
    ctx.restore();
  }
  ticker(ctx, W, H, tick);
}

// A card: a dark box with a leaning header bar of your colour. Returns the y under the header.
export function card(ctx, x, y, w, h, head, { hh = 46, size = 25, note = null, fill = 'rgba(10,11,15,0.9)' } = {}) {
  box(ctx, x, y, w, h, { fill });
  ctx.save(); rr(ctx, x, y, w, h, 6); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, hh);
  const hw = Math.min(w - 30, measure(ctx, head, size, { weight: 900 }) + 54);
  blade(ctx, x - hh, y, hw + hh, hh, { foot: 3, l: false });
  ctx.restore();
  text(ctx, head, x + 20, y + hh / 2, { size, weight: 900, color: ACC.ink, max: hw - 30 });
  if (note) text(ctx, note, x + w - 16, y + hh / 2, { size: size * 0.82, align: 'right', color: PAL.muted, max: w - hw - 40 });
  return y + hh;
}
// A number with its name under it (the stat tiles on cards). Returns nothing.
export function stat(ctx, cx, y, value, label, { size = 40, color = PAL.ink, max = 200 } = {}) {
  text(ctx, value, cx, y + size * 0.5, { size, weight: 900, align: 'center', color, max });
  text(ctx, label, cx, y + size * 1.28, { size: size * 0.42, align: 'center', color: PAL.muted, weight: 500, max });
}

/* ---------- three.js side: a canvas on a plane ---------- */

// A texture for a UI canvas: smooth filtering (the PS1 game drew these with hard pixels), mipmaps when it
// doesn't change every frame.
export function uiTex(canvas, { mips = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mips; t.anisotropy = 4;
  return t;
}
// Unlit, transparent, no fog, no tone mapping: what the canvas says is what you see.
export function uiMat(map, o = {}) {
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false, ...o });
}
// { c, ctx, t, m }: a canvas w x h px shown on a plane mw x mh metres.
export function uiPlane(w, h, mw, mh, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'), t = uiTex(c, o);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), uiMat(t, o.mat || {}));
  return { c, ctx, t, m };
}
