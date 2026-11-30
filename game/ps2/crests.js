// A badge for every club (Kenny, 30 Nov 2026: each club its own, in the spirit of real ones). These are original
// designs: a shape, a field in the club's colours and one plain emblem each (a sun, an anchor, a bridge...), chosen
// so that none of them is the real club's crest or a version of it. No letters, no real crest's own emblem.
// Painted in code for the menus (game/ps2/uichips.js) and the shirts and shorts (game/ps2/kit.js, a club kit's
// `crest` id). Nations wear their flag (flags.js) and have none here.
const GOLD = '#e8b530', INK = '#15161a', W = '#ffffff';

// shape: shield | arch | round | diamond | hex | pennant | banner.  field: solid | halves | diag | quarters | base |
// band | hoops | chevrons, in colours a (and b).  edge: the border.  emblem, in `ink`.  extra: the dressing round it
// at menu size (laurel | ribbon | rays); a shirt's small badge is the bare crest.
export const CRESTS = {
  MAD: { shape: 'diamond', field: 'solid', a: W, edge: '#2b2f6b', emblem: 'sun', ink: '#d9a92e', extra: 'laurel' },
  BAR: { shape: 'hex', field: 'diag', a: '#1d3f94', b: '#9a1c3c', edge: GOLD, emblem: 'compass', ink: GOLD, extra: 'rays' },
  MUN: { shape: 'pennant', field: 'base', a: '#d00027', b: '#162a6b', edge: W, emblem: 'peaks', ink: W, extra: 'ribbon' },
  MRB: { shape: 'banner', field: 'quarters', a: '#c4161c', b: INK, edge: W, emblem: 'cathedral', ink: W },
  MAN: { shape: 'round', field: 'solid', a: '#d0101e', edge: INK, emblem: 'gear', ink: W },
  LIV: { shape: 'arch', field: 'solid', a: '#c8102e', edge: W, emblem: 'anchor', ink: W, extra: 'rays' },
  LDR: { shape: 'round', field: 'base', a: '#db0007', b: W, edge: '#7c0004', emblem: 'bridge', ink: W },
  LDB: { shape: 'diamond', field: 'solid', a: '#034694', edge: W, emblem: 'waves', ink: W, extra: 'rays' },
  TUR: { shape: 'arch', field: 'base', a: INK, b: W, edge: GOLD, emblem: 'spire', ink: GOLD, extra: 'laurel' },
  MBB: { shape: 'pennant', field: 'halves', a: '#0a3ea0', b: INK, edge: GOLD, emblem: 'tower', ink: GOLD },
  DOR: { shape: 'hex', field: 'solid', a: '#fde100', edge: INK, emblem: 'tools', ink: INK, extra: 'ribbon' },
  PAR: { shape: 'shield', field: 'band', a: '#0b2a5b', b: '#d2122e', edge: W, emblem: 'gate', ink: W, extra: 'laurel' },
  AMS: { shape: 'diamond', field: 'band', a: W, b: '#d2122e', edge: '#d2122e', emblem: 'sails', ink: INK, extra: 'ribbon' },
  PRT: { shape: 'arch', field: 'halves', a: '#1f3e93', b: W, edge: GOLD, emblem: 'boat', ink: GOLD },
  LIS: { shape: 'hex', field: 'solid', a: '#c8102e', edge: W, emblem: 'sunrise', ink: W },
  GLA: { shape: 'round', field: 'hoops', a: '#0a7a3c', b: W, edge: '#0a7a3c', emblem: 'tree', ink: GOLD, extra: 'laurel' },
  IST: { shape: 'pennant', field: 'halves', a: '#f6b81a', b: '#b5121b', edge: '#7a0c12', emblem: 'dome', ink: W, extra: 'ribbon' },
};
export const hasCrest = id => !!CRESTS[id];
export const CREST_W = 0.82;                      // a crest's box is this wide for every unit of height

// Everything below draws in a box 1 tall and 0.82 wide, x from -0.41 to 0.41, y from 0 (top) to 1.
const SHAPES = {
  shield: c => { c.moveTo(-0.41, 0); c.lineTo(0.41, 0); c.lineTo(0.41, 0.5); c.quadraticCurveTo(0.41, 0.85, 0, 1); c.quadraticCurveTo(-0.41, 0.85, -0.41, 0.5); },
  arch: c => { c.moveTo(-0.41, 0.24); c.quadraticCurveTo(-0.41, 0, 0, 0); c.quadraticCurveTo(0.41, 0, 0.41, 0.24); c.lineTo(0.41, 0.6); c.quadraticCurveTo(0.41, 0.9, 0, 1); c.quadraticCurveTo(-0.41, 0.9, -0.41, 0.6); },
  round: c => { c.arc(0, 0.5, 0.41, 0, Math.PI * 2); },
  diamond: c => { c.moveTo(0, 0); c.lineTo(0.41, 0.5); c.lineTo(0, 1); c.lineTo(-0.41, 0.5); },
  hex: c => { c.moveTo(0, 0); c.lineTo(0.41, 0.24); c.lineTo(0.41, 0.76); c.lineTo(0, 1); c.lineTo(-0.41, 0.76); c.lineTo(-0.41, 0.24); },
  pennant: c => { c.moveTo(-0.41, 0); c.lineTo(0.41, 0); c.lineTo(0.41, 0.38); c.lineTo(0, 1); c.lineTo(-0.41, 0.38); },
  banner: c => { c.moveTo(-0.41, 0); c.lineTo(0.41, 0); c.lineTo(0.41, 1); c.lineTo(0, 0.8); c.lineTo(-0.41, 1); },
};
const outline = (c, shape) => { c.beginPath(); SHAPES[shape](c); c.closePath(); };

function field(c, d) {
  c.fillStyle = d.a; c.fillRect(-0.5, 0, 1, 1);
  c.fillStyle = d.b || d.a;
  if (d.field === 'halves') c.fillRect(0, 0, 0.5, 1);
  else if (d.field === 'diag') { c.beginPath(); c.moveTo(0.5, 0); c.lineTo(0.5, 1); c.lineTo(-0.5, 1); c.closePath(); c.fill(); }
  else if (d.field === 'quarters') { c.fillRect(0, 0, 0.5, 0.5); c.fillRect(-0.5, 0.5, 0.5, 0.5); }
  else if (d.field === 'base') c.fillRect(-0.5, 0.68, 1, 0.4);
  else if (d.field === 'band') c.fillRect(-0.1, 0, 0.2, 1);
  else if (d.field === 'hoops') for (let i = 0; i < 4; i++) c.fillRect(-0.5, 0.125 + i * 0.25, 1, 0.125);
  else if (d.field === 'chevrons') for (let i = 0; i < 4; i++) { const y = 0.34 + i * 0.26; c.beginPath(); c.moveTo(-0.5, y + 0.3); c.lineTo(0, y); c.lineTo(0.5, y + 0.3); c.lineTo(0.5, y + 0.43); c.lineTo(0, y + 0.13); c.lineTo(-0.5, y + 0.43); c.closePath(); c.fill(); }
}

const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };
const starAt = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
const stroke = (c, w, fn) => { c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); fn(); c.stroke(); };
// Each emblem is drawn about (0, 0.5), about 0.4 across, in the current fill and stroke colour.
const EMBLEMS = {
  star: c => starAt(c, 0, 0.2, 0.15),
  spire: c => { poly(c, [[-0.17, 0.66], [-0.17, 0.58], [-0.11, 0.58], [-0.09, 0.47], [-0.035, 0.4], [-0.02, 0.3], [0, 0.12], [0.02, 0.3], [0.035, 0.4], [0.09, 0.47], [0.11, 0.58], [0.17, 0.58], [0.17, 0.66]]); },
  gate: c => { c.fillRect(-0.2, 0.26, 0.4, 0.1); c.fillRect(-0.23, 0.36, 0.46, 0.035); c.fillRect(-0.19, 0.39, 0.1, 0.3); c.fillRect(0.09, 0.39, 0.1, 0.3); stroke(c, 0.04, () => c.arc(0, 0.52, 0.09, Math.PI, 0)); c.fillRect(-0.24, 0.69, 0.48, 0.035); },
  cathedral: c => { poly(c, [[-0.24, 0.7], [-0.24, 0.42], [-0.2, 0.3], [-0.16, 0.42], [-0.12, 0.38], [-0.08, 0.24], [-0.04, 0.34], [0, 0.14], [0.04, 0.34], [0.08, 0.24], [0.12, 0.38], [0.16, 0.42], [0.2, 0.3], [0.24, 0.42], [0.24, 0.7], [0.05, 0.7], [0.05, 0.58], [0, 0.5], [-0.05, 0.58], [-0.05, 0.7]]); },
  tools: c => { stroke(c, 0.05, () => { c.moveTo(-0.17, 0.7); c.lineTo(0.13, 0.32); c.moveTo(0.17, 0.7); c.lineTo(-0.13, 0.32); }); c.save(); c.translate(0.13, 0.32); c.rotate(0.9); c.fillRect(-0.11, -0.05, 0.22, 0.1); c.restore(); stroke(c, 0.055, () => { c.moveTo(-0.27, 0.36); c.quadraticCurveTo(-0.15, 0.2, 0.02, 0.24); }); },
  sun: c => { c.beginPath(); c.arc(0, 0.5, 0.1, 0, 7); c.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; stroke(c, 0.045, () => { c.moveTo(Math.cos(a) * 0.15, 0.5 + Math.sin(a) * 0.15); c.lineTo(Math.cos(a) * 0.24, 0.5 + Math.sin(a) * 0.24); }); } },
  compass: c => { poly(c, [[0, 0.2], [0.055, 0.445], [0.22, 0.5], [0.055, 0.555], [0, 0.8], [-0.055, 0.555], [-0.22, 0.5], [-0.055, 0.445]]); },
  peaks: c => { poly(c, [[-0.3, 0.66], [-0.1, 0.3], [0.02, 0.5], [0.12, 0.38], [0.3, 0.66]]); },
  flame: c => { c.beginPath(); c.moveTo(0, 0.24); c.bezierCurveTo(0.2, 0.44, 0.22, 0.62, 0, 0.72); c.bezierCurveTo(-0.22, 0.62, -0.1, 0.5, -0.1, 0.42); c.bezierCurveTo(-0.04, 0.46, 0.02, 0.4, 0, 0.24); c.closePath(); c.fill(); },
  gear: c => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; stroke(c, 0.075, () => { c.moveTo(Math.cos(a) * 0.15, 0.5 + Math.sin(a) * 0.15); c.lineTo(Math.cos(a) * 0.235, 0.5 + Math.sin(a) * 0.235); }); } stroke(c, 0.075, () => c.arc(0, 0.5, 0.13, 0, 7)); },
  anchor: c => { stroke(c, 0.05, () => c.arc(0, 0.3, 0.05, 0, 7)); stroke(c, 0.055, () => { c.moveTo(0, 0.35); c.lineTo(0, 0.72); c.moveTo(-0.11, 0.44); c.lineTo(0.11, 0.44); }); stroke(c, 0.055, () => c.arc(0, 0.52, 0.2, 0.12 * Math.PI, 0.88 * Math.PI)); },
  bridge: c => { c.fillRect(-0.2, 0.3, 0.07, 0.36); c.fillRect(0.13, 0.3, 0.07, 0.36); c.fillRect(-0.34, 0.52, 0.68, 0.05); stroke(c, 0.03, () => { c.moveTo(-0.165, 0.32); c.quadraticCurveTo(0, 0.52, 0.165, 0.32); }); },
  waves: c => { for (let i = 0; i < 3; i++) { const y = 0.4 + i * 0.1, w = 0.2 - Math.abs(i - 1) * 0.03; stroke(c, 0.045, () => { c.moveTo(-w, y); c.quadraticCurveTo(-w / 2, y - 0.07, 0, y); c.quadraticCurveTo(w / 2, y + 0.07, w, y); }); } },
  tower: c => { poly(c, [[-0.1, 0.62], [-0.1, 0.3], [-0.13, 0.3], [-0.13, 0.2], [-0.07, 0.2], [-0.07, 0.25], [-0.03, 0.25], [-0.03, 0.2], [0.03, 0.2], [0.03, 0.25], [0.07, 0.25], [0.07, 0.2], [0.13, 0.2], [0.13, 0.3], [0.1, 0.3], [0.1, 0.62]]); },
  bolt: c => { poly(c, [[0.08, 0.22], [-0.14, 0.54], [-0.01, 0.54], [-0.08, 0.8], [0.15, 0.45], [0.02, 0.45]]); },
  stars3: c => { starAt(c, -0.26, 0.4, 0.085); starAt(c, 0, 0.28, 0.1); starAt(c, 0.26, 0.4, 0.085); },
  sails: c => { for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; stroke(c, 0.04, () => { c.moveTo(0, 0.5); c.lineTo(Math.cos(a) * 0.17, 0.5 + Math.sin(a) * 0.17); }); } c.beginPath(); c.arc(0, 0.5, 0.045, 0, 7); c.fill(); },
  boat: c => { poly(c, [[-0.02, 0.26], [-0.02, 0.56], [-0.2, 0.56]]); poly(c, [[0.03, 0.34], [0.03, 0.56], [0.16, 0.56]]); poly(c, [[-0.24, 0.61], [0.24, 0.61], [0.16, 0.71], [-0.16, 0.71]]); },
  sunrise: c => { c.beginPath(); c.arc(0, 0.52, 0.15, Math.PI, 0); c.closePath(); c.fill(); for (let i = 1; i < 6; i++) { const a = Math.PI + i * Math.PI / 6; stroke(c, 0.035, () => { c.moveTo(Math.cos(a) * 0.19, 0.52 + Math.sin(a) * 0.19); c.lineTo(Math.cos(a) * 0.26, 0.52 + Math.sin(a) * 0.26); }); } for (let i = 0; i < 2; i++) { const y = 0.61 + i * 0.09; stroke(c, 0.04, () => { c.moveTo(-0.2, y); c.quadraticCurveTo(-0.1, y - 0.06, 0, y); c.quadraticCurveTo(0.1, y + 0.06, 0.2, y); }); } },
  tree: c => { c.fillRect(-0.03, 0.6, 0.06, 0.14); poly(c, [[0, 0.22], [0.12, 0.4], [-0.12, 0.4]]); poly(c, [[0, 0.32], [0.16, 0.52], [-0.16, 0.52]]); poly(c, [[0, 0.42], [0.2, 0.64], [-0.2, 0.64]]); },
  dome: c => { c.beginPath(); c.arc(0, 0.5, 0.16, Math.PI, 0); c.closePath(); c.fill(); c.fillRect(-0.02, 0.22, 0.04, 0.14); c.fillRect(-0.2, 0.5, 0.4, 0.05); c.fillRect(-0.3, 0.3, 0.05, 0.25); c.fillRect(0.25, 0.3, 0.05, 0.25); },
};

// The dressing round a crest at menu size, in gold: drawn in the same box, the crest itself a little smaller inside it.
const DRESS = {
  // a sunburst behind it
  rays: c => { c.fillStyle = GOLD; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, w = 0.075; poly(c, [[Math.cos(a - w) * 0.3, 0.5 + Math.sin(a - w) * 0.3], [Math.cos(a) * (i % 2 ? 0.5 : 0.56), 0.5 + Math.sin(a) * (i % 2 ? 0.5 : 0.56)], [Math.cos(a + w) * 0.3, 0.5 + Math.sin(a + w) * 0.3]]); } },
  // two sprigs up its sides from the foot
  laurel: c => { for (const sx of [-1, 1]) { c.save(); c.scale(sx, 1); c.strokeStyle = GOLD; stroke(c, 0.022, () => c.arc(0, 0.46, 0.5, 0.55 * Math.PI, 0.98 * Math.PI)); c.fillStyle = GOLD; for (let i = 0; i < 4; i++) { const a = (0.6 + i * 0.105) * Math.PI, x = Math.cos(a) * 0.5, y = 0.46 + Math.sin(a) * 0.5; for (const out of [1, -1]) { c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2 + out * 0.7); c.beginPath(); c.ellipse(0, -0.07, 0.032, 0.08, 0, 0, 7); c.fill(); c.restore(); } } c.restore(); } },
  // a blank scroll across its foot, with a star (drawn over the crest)
  ribbon: c => { c.fillStyle = '#9c7412'; poly(c, [[-0.41, 0.8], [-0.5, 0.78], [-0.46, 0.855], [-0.5, 0.93], [-0.36, 0.95]]); poly(c, [[0.41, 0.8], [0.5, 0.78], [0.46, 0.855], [0.5, 0.93], [0.36, 0.95]]);
    c.fillStyle = GOLD; c.beginPath(); c.moveTo(-0.42, 0.78); c.quadraticCurveTo(0, 0.86, 0.42, 0.78); c.lineTo(0.42, 0.92); c.quadraticCurveTo(0, 1, -0.42, 0.92); c.closePath(); c.fill(); c.lineWidth = 0.018; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.stroke();
    c.fillStyle = INK; starAt(c, 0, 0.895, 0.045); starAt(c, -0.2, 0.875, 0.028); starAt(c, 0.2, 0.875, 0.028); },
};

// Paints club `id`'s crest h tall with its top left at (x, y). Returns its width (0 if the club has none).
// From 40 px up it is dressed (the club's `extra`); under that, as on a shirt, it is the bare crest.
export function paintCrest(ctx, id, x, y, h) {
  const d = CRESTS[id];
  if (!d) return 0;
  const dress = h >= 40 ? d.extra : null;
  ctx.save();
  ctx.translate(x + h * CREST_W / 2, y); ctx.scale(h, h);
  if (dress && dress !== 'ribbon') { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 0.02 * h; DRESS[dress](ctx); ctx.restore(); }
  ctx.save();
  if (dress) { const k = dress === 'ribbon' ? 0.86 : 0.8; ctx.translate(0, dress === 'ribbon' ? 0.02 : 0.5 * (1 - k)); ctx.scale(k, k); }
  ctx.save(); outline(ctx, d.shape); ctx.clip();
  field(ctx, d);
  // the emblem, with a thin dark edge so it reads on any field
  ctx.fillStyle = ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.save(); ctx.translate(0.012, 0.016); EMBLEMS[d.emblem](ctx); ctx.restore();
  ctx.fillStyle = ctx.strokeStyle = d.ink; EMBLEMS[d.emblem](ctx);
  // light from the top left, flat: a shade across the lower right
  const g = ctx.createLinearGradient(-0.41, 0, 0.41, 1); g.addColorStop(0, 'rgba(255,255,255,0.1)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = g; ctx.fillRect(-0.5, 0, 1, 1);
  ctx.restore();
  // the border: the edge colour with a pinstripe inside it, in a thin dark line
  ctx.lineJoin = 'round';
  ctx.save(); outline(ctx, d.shape); ctx.clip();
  outline(ctx, d.shape); ctx.lineWidth = 0.19; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
  outline(ctx, d.shape); ctx.lineWidth = 0.15; ctx.strokeStyle = d.edge; ctx.stroke();
  if (h >= 40) { outline(ctx, d.shape); ctx.lineWidth = 0.075; ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke(); outline(ctx, d.shape); ctx.lineWidth = 0.055; ctx.strokeStyle = d.edge; ctx.stroke(); }
  ctx.restore();
  outline(ctx, d.shape); ctx.lineWidth = 0.025; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.stroke();
  ctx.restore();
  if (dress === 'ribbon') DRESS.ribbon(ctx);
  ctx.restore();
  return h * CREST_W;
}
