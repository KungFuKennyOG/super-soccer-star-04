// The match HUD painted in the '04 style (game/ps2/ui.js): the scoreboard bug, the stadium's big board,
// event banners, the pass target's tag, the commentary subtitle, the training card and the wrist radar.
// Flat like an early-2000s TV score bug, with the third pass's life (game/ps2/uikit.js): leaning bars, each team's
// name on its own shirt colour, your colour for the headline that's yours, gold for what you've scored. Pure painting onto 2D canvases; game/hud.js,
// commentary.js and training.js own the planes they sit on.
import { PAL, ACC, text, measure, wrap, box, maroon, rr, slant, blade, vgrad, card, star, teamChip, chipW, inkOn, glyph, sc, NAME } from './ui.js';

// The scoreboard bug: each side's name on a leaning block of its own shirt colour, the score between them on
// black with a gold foot, then the clock (a gold GOAL! when you score); in Score Attack (no opponent score) your
// goals. Points on a leaning tab under it. BW x BH, transparent round it.
export const BW = 640, BH = 128;
export function paintBug(ctx, { home, away, us, them, goals, points, clock, flash }) {
  ctx.clearRect(0, 0, BW, BH);
  const h = 66, y = 4, cup = us !== undefined, cw = 132, d = h * 0.3, DARK = 'rgba(8,9,12,0.9)';
  const side = (t, x, chipFirst, first) => {
    const col = t.kit.shirt, ink = inkOn(col), idw = measure(ctx, t.id, 35, { weight: 900 }), w = 16 + chipW(t, 30) + 10 + idw + 18;
    blade(ctx, x, y, w, h, { fill: col, l: !first });
    ctx.save(); slant(ctx, x, y, w, h, { l: !first }); ctx.clip();
    ctx.fillStyle = t.kit.trim && t.kit.trim !== col ? t.kit.trim : 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 10, y + h - 6, w + 40, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(x - 10, y + h * 0.5, w + 40, h * 0.5);
    ctx.restore();
    let tx = x + 16 + d * 0.5;
    if (chipFirst) { tx += teamChip(ctx, t, tx, y + 16, 30) + 10; text(ctx, t.id, tx, y + h / 2 - 2, { size: 35, weight: 900, color: ink }); }
    else { tx += text(ctx, t.id, tx, y + h / 2 - 2, { size: 35, weight: 900, color: ink }) + 10; teamChip(ctx, t, tx, y + 16, 30); }
    return w;
  };
  let x = 4;
  x += side(home, x, true, true);
  const scoreW = cup ? 112 : 168;
  blade(ctx, x, y, scoreW, h, { fill: DARK, foot: 5 });
  if (cup) text(ctx, `${us}-${them}`, x + scoreW / 2 + d * 0.5, y + h / 2 - 2, { size: 40, align: 'center', weight: 900 });
  else { const gw = text(ctx, `${goals}`, x + 22 + d * 0.5, y + h / 2 - 2, { size: 40, weight: 900, color: PAL.gold }); text(ctx, goals === 1 ? 'Goal' : 'Goals', x + 34 + d * 0.5 + gw, y + h / 2 - 2, { size: 27, color: PAL.soft }); }
  x += scoreW;
  if (cup) x += side(away, x, false, false);
  blade(ctx, x, y, cw, h, { fill: flash ? vgrad(ctx, y, y + h, [[0, PAL.gold], [1, PAL.goldLo]]) : 'rgba(22,24,30,0.9)' });
  text(ctx, flash ? 'GOAL!' : clock, x + cw / 2 + d * 0.5, y + h / 2 - 2, { size: flash ? 34 : 38, align: 'center', weight: 900, color: flash ? '#101116' : PAL.ink, max: cw - 20 });
  // points on a tab under it
  const pts = `${points} pts`, pw = measure(ctx, pts, 28, { weight: 900 }) + 62, py = y + h + 5, ph = 42;
  blade(ctx, 4, py, pw, ph, { fill: DARK, l: false });
  star(ctx, 26, py + ph / 2, 22);
  text(ctx, pts, 44, py + ph / 2, { size: 28, weight: 900, color: PAL.gold });
}

// The big screen over the stand behind the goal: SW x SH.
export const SW = 512, SH = 192;
export function paintBoard(ctx, { goals, clock, points, flash, score }) {
  ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, SW, SH);
  maroon(ctx, 0, 0, SW, 40);
  text(ctx, NAME, SW / 2, 20, { size: 26, align: 'center', weight: 900, color: ACC.ink });
  ctx.fillStyle = PAL.gold; ctx.fillRect(0, 40, SW, 3);
  if (flash) {
    const on = Math.floor(performance.now() / 150) % 2;
    text(ctx, flash, SW / 2, 104, { size: 96, align: 'center', weight: 900, color: on ? PAL.gold : PAL.ink });
  } else if (score) {
    text(ctx, score, SW / 2, 76, { size: 46, align: 'center', weight: 900 });
    text(ctx, clock, SW / 2, 128, { size: 58, align: 'center', weight: 900, color: PAL.gold });
  } else {
    text(ctx, 'Goals', 24, 66, { size: 28, color: PAL.muted });
    text(ctx, String(goals).padStart(2, '0'), 24, 116, { size: 72, weight: 900 });
    text(ctx, 'Time', SW - 24, 66, { size: 28, color: PAL.muted, align: 'right' });
    text(ctx, clock, SW - 24, 116, { size: 72, weight: 900, align: 'right', color: PAL.gold });
  }
  text(ctx, `${points} pts`, SW / 2, 168, { size: 32, align: 'center', color: PAL.soft });
}

// An event banner: the headline on a leaning bar (your colour with a gold foot when it's good for you, near-black
// with a block of your colour otherwise, red when it's bad), up to three lines under it in a box. Kept compact: it
// shares the sky with the stadium board.
export const NW = 768, NH = 256;
export function paintBanner(ctx, b) {
  ctx.clearRect(0, 0, NW, NH);
  const size = b.text.length > 15 ? 44 : 56, bh = size * 1.46, d = bh * 0.3;
  const tw = Math.min(NW - 40 - d, measure(ctx, b.text, size, { weight: 900 }) + 110), x = (NW - tw - d) / 2, top = 6, good = b.tone === 'good', bad = b.tone === 'bad';
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  blade(ctx, x, top, tw, bh, { fill: good ? null : 'rgba(8,9,12,0.9)' });
  ctx.restore();
  ctx.save(); slant(ctx, x, top, tw, bh); ctx.clip();
  if (good) { ctx.fillStyle = PAL.gold; ctx.fillRect(x - 10, top + bh - 6, tw + 60, 6); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(x - 10, top, tw + 60, 3); }
  else { blade(ctx, x - 20, top, 44, bh, { fill: bad ? PAL.bad : null }); blade(ctx, x + 34, top, 8, bh, { fill: bad ? PAL.bad : PAL.gold }); }
  ctx.restore();
  text(ctx, b.text, NW / 2 + (good ? 0 : 14), top + bh / 2 - 2, { size, align: 'center', weight: 900, color: bad ? PAL.bad : good ? ACC.ink : PAL.ink, max: tw - 110 });
  const subs = (b.sub ? b.sub.split('\n') : []).slice(0, 3).map(l => sc(l));
  if (!subs.length) return;
  const ss = 30, lh = 40, sw = Math.min(NW - 40, Math.max(...subs.map(l => measure(ctx, l, ss))) + 70);
  box(ctx, (NW - sw) / 2, top + bh + 6, sw, subs.length * lh + 14, { r: 5, fill: 'rgba(8,9,12,0.8)', tab: 5 });
  subs.forEach((l, i) => text(ctx, l, NW / 2, top + bh + 13 + lh / 2 + i * lh, { size: ss, align: 'center', max: sw - 34, color: i === 0 ? PAL.ink : PAL.soft }));
}

// The tag over the teammate you'd pass to: his number, and "Lob" when the pass will go over the top.
export const TW = 256, TH = 96;
export function paintTag(ctx, { num, lob }) {
  ctx.clearRect(0, 0, TW, TH);
  const w = lob ? 196 : 92, h = 64, x = (TW - w - h * 0.3) / 2;
  blade(ctx, x, 16, w, h, { fill: 'rgba(8,9,12,0.88)', foot: 5 });
  if (lob) {
    blade(ctx, x, 16, 84, h);
    text(ctx, num ? String(num) : '', x + 52, 46, { size: 44, align: 'center', weight: 900, color: ACC.ink });
    text(ctx, 'Lob', x + 150, 46, { size: 40, align: 'center', color: '#9fd6ff', weight: 900 });
  } else text(ctx, num ? String(num) : '', x + w / 2 + 10, 46, { size: 46, align: 'center', weight: 900 });
}

// The commentary subtitle: up to two lines, sentence case, in a dark box with a thin outline.
export const UW = 1024, UH = 128;
export function paintSubtitle(ctx, s) {
  ctx.clearRect(0, 0, UW, UH);
  const size = 38, lines = wrap(ctx, sc(s), UW - 80, size).slice(0, 2);
  const w = Math.min(UW - 8, Math.max(...lines.map(l => measure(ctx, l, size))) + 56), h = lines.length * 48 + 16;
  const x = (UW - w) / 2, y = (UH - h) / 2;
  box(ctx, x, y, w, h, { r: 5, fill: 'rgba(8,9,12,0.82)', tab: 6 });
  lines.forEach((l, i) => text(ctx, l, UW / 2, y + 8 + 24 + i * 48, { size, align: 'center', max: UW - 60 }));
}

// The training card: drill number and name on a maroon row, the instructions, a progress bar and the skip key.
export const CW = 896, CH = 208;
export function paintTraining(ctx, { i, total, title, lines, need, n, unit, done, finished, vr }) {
  ctx.clearRect(0, 0, CW, CH);
  card(ctx, 0, 0, CW, CH, `${i}/${total}   ${sc(title)}`, { hh: 56, size: 30, fill: 'rgba(8,9,12,0.9)' });
  const kx = CW - 150;
  glyph(ctx, vr ? 'X' : 'N', kx, 29, 40);
  text(ctx, 'Skip', kx + 52, 29, { size: 28 });
  if (done) {
    text(ctx, finished ? 'Training complete!' : 'Nice one!', CW / 2, 132, { size: 54, align: 'center', weight: 900, color: PAL.good });
    return;
  }
  // the drill's lines are cased as one text (a line that carries on a sentence stays lower case), kept as written
  const words = sc(lines.join(' ')).split(' ');
  let at = 0;
  lines.slice(0, 3).forEach((l, j) => { const n = l.split(' ').length; text(ctx, words.slice(at, at + n).join(' '), 26, 86 + j * 36, { size: 29, max: CW - 52 }); at += n; });
  const bx = 26, by = CH - 34, bw = CW - 230, f = Math.max(0, Math.min(1, n / need));
  rr(ctx, bx, by, bw, 18, 3); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fill();
  if (f > 0) { rr(ctx, bx, by, Math.max(6, bw * f), 18, 3); ctx.fillStyle = PAL.gold; ctx.fill(); }
  box(ctx, bx, by, bw, 18, { r: 3, fill: null, lw: 1.5 });
  text(ctx, `${Math.floor(n)} / ${need}${unit ? ' ' + unit.toLowerCase() : ''}`, CW - 26, by + 9, { size: 27, align: 'right', color: PAL.soft });
}

// The wrist radar: the half pitch with every player, and your goals and points under it. RW x RH.
export const RW = 128, RH = 120, RMAP = 92;
export function paintRadar(ctx, world, goals, points, px, pz, goalW) {
  ctx.clearRect(0, 0, RW, RH);
  box(ctx, 0, 0, RW, RH, { r: 5, fill: 'rgba(8,8,10,0.88)', lw: 1.5 });
  ctx.save(); ctx.beginPath(); ctx.rect(4, 4, RW - 8, RMAP - 4); ctx.clip();
  ctx.fillStyle = 'rgba(58,92,56,0.95)'; ctx.fillRect(4, 4, RW - 8, RMAP - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(px(-16), 4, px(16) - px(-16), pz(goalW.box) - 4);
  ctx.fillStyle = '#fff'; ctx.fillRect(px(-3.66), 3, px(3.66) - px(-3.66), 4);
  for (const p of world.players) {
    const col = p.role === 'you' ? PAL.gold : p.team === 'home' ? '#f2f1ea' : p.role === 'gk' ? '#29d06a' : '#e0453a';
    ctx.beginPath(); ctx.arc(px(p.x), pz(p.z), p.role === 'you' ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(px(world.ball.x), pz(world.ball.z), 2.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
  text(ctx, `G ${goals}`, 10, RMAP + 14, { size: 22, color: PAL.gold });
  text(ctx, String(points), RW - 10, RMAP + 14, { size: 22, align: 'right' });
}
