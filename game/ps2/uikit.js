// The base of the '04 menus and HUD: palette, the team accent, type, and the small shapes everything is built from.
// (game/ps2/ui.js builds rows, bands and chips on these and re-exports them all: import from there.)
// Third pass, Nov 2026. Kenny on the second (black bands, dark rows, one maroon): right bones, but "boring": too
// static, too dark and flat, dull layout, no personality. Kept: the letterbox, the row stack, plain bold upright
// type, flat fills (no gloss, no glow: the first pass's glossy bars were "ugly as hell"). New: the accent is your
// team's colour instead of one fixed maroon, bars and tabs lean (`slant`), and everything is drawn so it can be
// caught mid-move (rows slide in, the pick glides: game/menus.js drives the tweens).
import { ALL } from '../../rules/teams.js';

export const PAL = {
  ink: '#ffffff', soft: '#dfe2e6', muted: '#a9aeb6', dim: '#6f747c', deep: '#000000',
  row: 'rgba(12,13,17,0.92)', rowHi: 'rgba(30,32,40,0.82)', line: 'rgba(255,255,255,0.55)', sep: 'rgba(255,255,255,0.16)',
  band0: '#1b1d24', band1: '#07080a',
  maroonHi: '#a8302a', maroonLo: '#6e1c19', gold: '#f0bd3c', goldLo: '#b98a1c', accent: '#f0bd3c', good: '#7fe08c', bad: '#ff6a5c', info: '#d6dde8',
};

/* ---------- the accent: your team's colour (the brand maroon until you've picked one) ---------- */

const hex = c => { const s = c.replace('#', ''), f = s.length === 3 ? s.replace(/./g, '$&$&') : s; return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16)); };
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const sat = ([r, g, b]) => { const mx = Math.max(r, g, b); return mx ? (mx - Math.min(r, g, b)) / mx : 0; };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const css = (a, al = 1) => (al === 1 ? `rgb(${a.join(',')})` : `rgba(${a.join(',')},${al})`);
// ink: what to write on the accent in (white, or near-black on a yellow or a sky blue); dark: true when it's near-black
export const ACC = { hi: '', mid: '', lo: '', ink: '', soft: '', dark: false, key: '' };
// The first of the kit's colours that is a colour (white and black kits fall through to their trim, then to maroon).
export function setAccent(kit = null) {
  let pick = null;
  if (kit) for (const c of [kit.shirt, kit.alt, kit.trim, kit.trim2, kit.shorts]) {
    if (!c || c[0] !== '#') continue;
    const v = hex(c);
    if (sat(v) > 0.32 && lum(v) > 0.015) { pick = lum(v) < 0.1 ? mix(v, [255, 255, 255], 0.22) : v; break; }
  }
  if (!pick) pick = hex(PAL.maroonHi);
  const dark = lum(pick) > 0.5;
  Object.assign(ACC, { hi: css(mix(pick, [255, 255, 255], 0.1)), mid: css(pick), lo: css(mix(pick, [0, 0, 0], 0.34)), soft: css(pick, 0.42), ink: dark ? '#101116' : '#ffffff', dark, key: pick.join() });
}
setAccent();
// White or near-black, whichever reads on this colour (a team's shirt colour behind its name).
export const inkOn = c => (c && c[0] === '#' && lum(hex(c)) > 0.5 ? '#101116' : '#ffffff');

export const clamp01 = v => Math.max(0, Math.min(1, v));
export const ease = t => 1 - (1 - clamp01(t)) ** 3;                         // out-cubic: quick away, soft landing
export const back = t => { const c = 1.7, u = clamp01(t) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };   // a small overshoot

/* ---------- type ---------- */

const STACK = 'Roboto, Inter, "Helvetica Neue", Arial, "Liberation Sans", sans-serif';
export const font = (px, weight = 700) => `${weight} ${Math.round(px)}px ${STACK}`;

// Width of `s` as text() would draw it.
export function measure(ctx, s, size, { weight = 700 } = {}) {
  ctx.font = font(size, weight);
  return ctx.measureText(String(s)).width;
}

// Text centred vertically on y. o: { size, weight, color, align: left|center|right, max (width: narrowed a little,
// then shrunk to fit), shadow (a 1-2 px dark drop, on by default; off by itself under near-black ink) }.
// Returns the width drawn.
export function text(ctx, s, x, y, o = {}) {
  const str = String(s), weight = o.weight || 700;
  let size = o.size || 30, sq = 1;
  ctx.font = font(size, weight);
  let w = ctx.measureText(str).width;
  if (o.max && w > o.max) {
    sq = Math.max(0.88, o.max / w);
    if (w * sq > o.max) { size *= o.max / (w * sq); ctx.font = font(size, weight); w = ctx.measureText(str).width; }
  }
  const dw = w * sq, align = o.align || 'left', color = o.color || PAL.ink;
  const x0 = align === 'center' ? x - dw / 2 : align === 'right' ? x - dw : x;
  ctx.save();
  ctx.translate(x0, y); ctx.scale(sq, 1);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  if (o.shadow !== false && color !== '#101116') { ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 2; ctx.shadowOffsetX = ctx.shadowOffsetY = Math.max(1, size * 0.05); }
  ctx.fillStyle = color;
  ctx.fillText(str, 0, size * 0.04);
  ctx.restore();
  return dw;
}

// Splits `s` into lines that fit `max` at this size.
export function wrap(ctx, s, max, size, o = {}) {
  const out = [];
  for (const word of String(s).split(' ')) {
    const last = out[out.length - 1];
    if (last !== undefined && measure(ctx, `${last} ${word}`, size, o) <= max) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

// Mixed case for the game's upper-case strings: "SCORE ATTACK" → "Score Attack". Words with a digit, single
// letters (button names: A, B, X) and the words in `keep` (team ids, VR) stay as they are.
const KEEP = new Set(['VR', 'PTS', 'GK', 'PS1', 'USA']);
const kept = (w, keep) => /\d/.test(w) || w.replace(/[^A-Za-z]/g, '').length === 1 || keep.has(w.replace(/[^A-Z0-9]/g, ''));
export function tc(s, keep = KEEP) {
  return String(s).split(' ').map(w => (kept(w, keep) ? w : w.charAt(0) + w.slice(1).toLowerCase())).join(' ');
}
// Sentence case: "THE CROWD ARE ON THEIR FEET!" → "The crowd are on their feet!" (same exceptions as tc; the
// words of team names keep a capital: "V MUNICH" → "V Munich").
const PROPER = new Set(ALL.flatMap(t => t.name.split(' ')).filter(w => w.length > 2));
export function sc(s, keep = KEEP) {
  let first = true;
  return String(s).split(' ').map(w => {
    const bare = w.replace(/[^A-Z]/g, '');
    const out = kept(w, keep) ? w : first || PROPER.has(bare) ? w.charAt(0) + w.slice(1).toLowerCase() : w.toLowerCase();
    first = /[.!?]$/.test(w);
    return out;
  }).join(' ');
}

/* ---------- shapes ---------- */

// A rounded rectangle path; r may be a number or [tl, tr, br, bl].
export function rr(ctx, x, y, w, h, r) {
  const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r];
  ctx.beginPath();
  ctx.moveTo(x + a, y); ctx.lineTo(x + w - b, y); ctx.quadraticCurveTo(x + w, y, x + w, y + b);
  ctx.lineTo(x + w, y + h - c); ctx.quadraticCurveTo(x + w, y + h, x + w - c, y + h);
  ctx.lineTo(x + d, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - d);
  ctx.lineTo(x, y + a); ctx.quadraticCurveTo(x, y, x + a, y);
  ctx.closePath();
}
// The lean: a bar whose ends tip to the right by k of its height. l / r false keeps that end square.
export const LEAN = 0.3;
export function slant(ctx, x, y, w, h, { l = true, r = true, k = LEAN } = {}) {
  const d = h * k;
  ctx.beginPath();
  ctx.moveTo(x + (l ? d : 0), y); ctx.lineTo(x + w + (r ? d : 0), y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
}
export const vgrad = (ctx, y0, y1, stops) => { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach(([k, c]) => g.addColorStop(k, c)); return g; };
export const accentGrad = (ctx, y, h) => vgrad(ctx, y, y + h, [[0, ACC.hi], [1, ACC.lo]]);

// A near-black translucent box with a thin light outline (tables, messages, cards). fill null: outline only.
// tab: a strip of the accent down its left edge.
export function box(ctx, x, y, w, h, { r = 6, fill = PAL.row, line = PAL.line, lw = 1.5, tab = 0 } = {}) {
  if (fill) { rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); }
  if (tab) { ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip(); ctx.fillStyle = accentGrad(ctx, y, h); ctx.fillRect(x, y, tab, h); ctx.restore(); }
  if (line) { ctx.lineWidth = lw; ctx.strokeStyle = line; rr(ctx, x + lw / 2, y + lw / 2, w - lw, h - lw, r); ctx.stroke(); }
}
// The picked-row fill: the accent, flat, a slight darkening to the foot. (Named for the maroon it was.)
export function maroon(ctx, x, y, w, h, r = 0) {
  rr(ctx, x, y, w, h, r); ctx.fillStyle = accentGrad(ctx, y, h); ctx.fill();
}
// A leaning bar of the accent (or `fill`), with a thin gold foot when `foot`.
export function blade(ctx, x, y, w, h, { fill = null, foot = 0, l = true, r = true } = {}) {
  slant(ctx, x, y, w, h, { l, r }); ctx.fillStyle = fill || accentGrad(ctx, y, h); ctx.fill();
  if (foot) { ctx.save(); slant(ctx, x, y, w, h, { l, r }); ctx.clip(); ctx.fillStyle = PAL.gold; ctx.fillRect(x - h, y + h - foot, w + h * 2, foot); ctx.restore(); }
}

// A round outlined button glyph (A, B, X, Y), or a small outlined key cap for anything else. Returns its width.
export function glyph(ctx, k, x, cy, h) {
  ctx.save();
  ctx.lineWidth = Math.max(2, h * 0.08); ctx.strokeStyle = '#e8e8e8'; ctx.fillStyle = '#0c0c10';
  if (k.length === 1) {
    ctx.beginPath(); ctx.arc(x + h / 2, cy, h / 2 - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    text(ctx, k, x + h / 2, cy, { size: h * 0.56, align: 'center', shadow: false });
    return h;
  }
  const w = glyphW(ctx, k, h);
  rr(ctx, x, cy - h / 2 + 1, w, h - 2, h * 0.22); ctx.fill(); ctx.stroke(); ctx.restore();
  text(ctx, k, x + w / 2, cy, { size: h * 0.48, align: 'center', shadow: false });
  return w;
}
export const glyphW = (ctx, k, h) => (k.length === 1 ? h : measure(ctx, k, h * 0.48) + h * 0.6);

// Small arrows: up and down stacked, or one pointing left / right.
export function arrowUD(ctx, x, cy, s, col = PAL.gold) {
  ctx.save(); ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x - s * 0.42, cy - s * 0.12); ctx.lineTo(x + s * 0.42, cy - s * 0.12); ctx.lineTo(x, cy - s * 0.72); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - s * 0.42, cy + s * 0.12); ctx.lineTo(x + s * 0.42, cy + s * 0.12); ctx.lineTo(x, cy + s * 0.72); ctx.closePath(); ctx.fill();
  ctx.restore();
}
export function arrowLR(ctx, x, cy, dir, s, col = PAL.gold) {
  ctx.save(); ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x + dir * s * 0.4, cy); ctx.lineTo(x - dir * s * 0.4, cy - s * 0.5); ctx.lineTo(x - dir * s * 0.4, cy + s * 0.5); ctx.closePath(); ctx.fill(); ctx.restore();
}

// A small flat gold star (a marker), or a grey outline when off.
export function star(ctx, cx, cy, size, on = true, col = PAL.gold) {
  ctx.save(); ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? size * 0.21 : size * 0.5; ctx[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  ctx.closePath();
  if (on) { ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(40,28,4,0.8)'; ctx.stroke(); }
  else { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(200,200,200,0.5)'; ctx.stroke(); }
  ctx.restore();
}
export function stars(ctx, n, x, cy, size, { align = 'left', of = 5 } = {}) {
  const gap = size * 1.1, span = gap * of - (gap - size), x0 = align === 'center' ? x - span / 2 : align === 'right' ? x - span : x;
  for (let i = 0; i < of; i++) star(ctx, x0 + i * gap + size / 2, cy, size, i < n);
}
