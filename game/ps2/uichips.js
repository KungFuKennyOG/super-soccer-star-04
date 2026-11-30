// Small pictures for the '04 menus and HUD: a team's chip (flag or shield), a kit shirt, and the line icons
// that mark each mode. All drawn in code; no real crest, sponsor or maker's mark.
import { paintFlag, FLAGS } from './flags.js';
import { star } from './uikit.js';
import { paintCrest, hasCrest } from './crests.js';

// The invented shield outline (square top, pointed foot), as a path.
function shieldPath(ctx, x, y, w, h) {
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.5);
  ctx.quadraticCurveTo(x + w, y + h * 0.85, x + w / 2, y + h); ctx.quadraticCurveTo(x, y + h * 0.85, x, y + h * 0.5); ctx.closePath();
}
// A team chip h tall: a nation's flag (thin dark outline), a club's own badge (a plain shield in its kit colours
// with a star for a team without one). Returns its width.
export function teamChip(ctx, team, x, y, h) {
  const k = team.kit;
  if (FLAGS[team.id]) {
    const w = h * 1.5;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); paintFlag(ctx, team.id, x, y, w, h); ctx.restore();
    ctx.save(); ctx.lineWidth = Math.max(1.5, h * 0.05); ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeRect(x, y, w, h); ctx.restore();
    return w;
  }
  if (hasCrest(team.id)) return paintCrest(ctx, team.id, x, y, h);      // a club's own badge (crests.js)
  const w = h * 0.82;
  ctx.save();
  shieldPath(ctx, x, y, w, h); ctx.fillStyle = k.shirt; ctx.fill(); ctx.clip();
  ctx.fillStyle = k.alt;
  if (k.pattern === 'halves') ctx.fillRect(x + w / 2, y, w / 2, h);
  else if (k.pattern === 'stripes' || k.pattern === 'checks') for (let i = 1; i < 5; i += 2) ctx.fillRect(x + i * w / 5, y, w / 5, h);
  else if (k.pattern === 'hoops' || k.pattern === 'band') ctx.fillRect(x, y + h * 0.38, w, h * 0.2);
  ctx.restore();
  ctx.save(); shieldPath(ctx, x, y, w, h); ctx.lineWidth = Math.max(1.5, h * 0.07); ctx.strokeStyle = k.trim === k.shirt ? '#111' : k.trim; ctx.stroke(); ctx.restore();
  star(ctx, x + w / 2, y + h * 0.36, h * 0.36);
  return w;
}
export const chipW = (team, h) => h * (FLAGS[team.id] ? 1.5 : 0.82);

// A kit shirt icon in the team's colours (team select), s tall and about 1.24 s wide, its collar at y.
export function shirt(ctx, k, cx, y, s) {
  const pts = [[-0.22, 0], [-0.5, 0.12], [-0.62, 0.42], [-0.42, 0.5], [-0.36, 0.36], [-0.36, 1], [0.36, 1], [0.36, 0.36], [0.42, 0.5], [0.62, 0.42], [0.5, 0.12], [0.22, 0], [0, 0.1]];
  ctx.save();
  ctx.beginPath(); pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](cx + px * s, y + py * s)); ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = s * 0.06; ctx.shadowOffsetY = s * 0.03;
  ctx.fillStyle = k.shirt; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.save(); ctx.clip();
  ctx.fillStyle = k.alt || k.shirt;
  if (k.pattern === 'halves') ctx.fillRect(cx, y, s, s);
  else if (k.pattern === 'stripes' || k.pattern === 'checks') for (let i = -3; i <= 3; i += 2) ctx.fillRect(cx + i * s * 0.09 - s * 0.045, y, s * 0.09, s);
  else if (k.pattern === 'hoops') for (let i = 0; i < 5; i++) ctx.fillRect(cx - s, y + s * (0.18 + i * 0.18), 2 * s, s * 0.09);
  else if (k.pattern === 'band') ctx.fillRect(cx - s, y + s * 0.4, 2 * s, s * 0.16);
  else if (k.pattern === 'sleeves') { ctx.fillRect(cx - s, y, s * 0.64, s); ctx.fillRect(cx + s * 0.36, y, s, s); }
  // cloth: a little light from the top left, a fold of shade down the right
  const g = ctx.createLinearGradient(cx - s * 0.6, y, cx + s * 0.6, y + s);
  g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g; ctx.fillRect(cx - s, y, s * 2, s);
  ctx.restore();
  ctx.lineWidth = Math.max(2, s * 0.025); ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 0.22 * s, y); ctx.quadraticCurveTo(cx, y + 0.2 * s, cx + 0.22 * s, y);
  ctx.lineWidth = s * 0.05; ctx.strokeStyle = k.trim; ctx.stroke();
  ctx.restore();
}

// Line icons, s across, centred on (cx, cy): attack (a stopwatch), world (a globe), club (a cup), training (a cone),
// settings (a gear), ball.
export function icon(ctx, id, cx, cy, s, col = '#fff') {
  const r = s / 2;
  ctx.save();
  ctx.translate(cx, cy); ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = Math.max(1.5, s * 0.085); ctx.lineCap = ctx.lineJoin = 'round';
  const line = (...p) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i] * r, p[i + 1] * r); ctx.stroke(); };
  const ring = (x, y, rad) => { ctx.beginPath(); ctx.arc(x * r, y * r, rad * r, 0, Math.PI * 2); ctx.stroke(); };
  if (id === 'attack') {
    ring(0, 0.12, 0.78); line(0, -0.66, 0, -0.95); line(-0.24, -0.97, 0.24, -0.97); line(0.62, -0.56, 0.78, -0.72); line(0, 0.12, 0.34, -0.3);
    ctx.beginPath(); ctx.arc(0, 0.12 * r, 0.1 * r, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'world') {
    ring(0, 0, 0.9); line(-0.9, 0, 0.9, 0);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.4 * r, 0.9 * r, 0, 0, Math.PI * 2); ctx.stroke();
    for (const y of [-0.48, 0.48]) { ctx.beginPath(); ctx.ellipse(0, y * r * 1.9, 0.86 * r, 0.52 * r, 0, y < 0 ? 0.36 : Math.PI + 0.36, y < 0 ? Math.PI - 0.36 : -0.36); ctx.stroke(); }
  } else if (id === 'club') {
    ctx.beginPath(); ctx.moveTo(-0.5 * r, -0.86 * r); ctx.lineTo(0.5 * r, -0.86 * r); ctx.quadraticCurveTo(0.5 * r, 0.16 * r, 0, 0.2 * r); ctx.quadraticCurveTo(-0.5 * r, 0.16 * r, -0.5 * r, -0.86 * r); ctx.closePath(); ctx.stroke();
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 0.5 * r, -0.66 * r); ctx.quadraticCurveTo(d * 0.98 * r, -0.62 * r, d * 0.4 * r, -0.08 * r); ctx.stroke(); }
    line(0, 0.2, 0, 0.6); line(-0.42, 0.9, -0.3, 0.6, 0.3, 0.6, 0.42, 0.9, -0.42, 0.9);
  } else if (id === 'training') {
    line(-0.2, -0.86, 0.2, -0.86, 0.62, 0.62, -0.62, 0.62, -0.2, -0.86); line(-0.36, -0.3, 0.36, -0.3); line(-0.5, 0.2, 0.5, 0.2); line(-0.9, 0.86, 0.9, 0.86);
  } else if (id === 'settings') {
    ring(0, 0, 0.26); ring(0, 0, 0.64);
    ctx.lineWidth *= 1.9; ctx.lineCap = 'butt';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(Math.cos(a) * 0.68, Math.sin(a) * 0.68, Math.cos(a) * 0.96, Math.sin(a) * 0.96); }
  } else {
    ring(0, 0, 0.9);
    ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.36 * r, Math.sin(a) * 0.36 * r); } ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; line(Math.cos(a) * 0.36, Math.sin(a) * 0.36, Math.cos(a) * 0.9, Math.sin(a) * 0.9); }
  }
  ctx.restore();
}
