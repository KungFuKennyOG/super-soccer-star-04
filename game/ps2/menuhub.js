// The cup hub painted in the '04 style: the group table with the next match on a card beside it, or the knockout
// bracket. (One of the menu screens: game/ps2/menudraw.js has the rest and what `a` is.)
import { PAL, ACC, text, box, maroon, stack, bands, header, hints, card, star, teamChip, chipW, icon, ease, tc } from './ui.js';
import { MW, MH, IDS, TICK_STILL, tw } from './menudraw.js';
import { byId } from '../../rules/teams.js';
import { table, userGroup, currentFixture, STAGE_NAMES, KO } from '../../rules/cup.js';

export function paintHub(ctx, { cup, cupName, back, glass, a }) {
  a = tw(a, 0);
  const b = bands(ctx, MW, MH, back, { glass });
  const me = byId(cup.user), fx = currentFixture(cup);
  const stage = cup.stage === 'group' ? `Group stage, game ${cup.matchday + 1} of 3` : tc(STAGE_NAMES[cup.stage] || '');
  header(ctx, MW, b.top, cupName.toUpperCase(), stage, a);
  if (cup.stage === 'group') paintGroup(ctx, cup, b, fx, a); else paintBracket(ctx, cup, b, a);
  const cont = `Continues ${cup.continues}`;
  const status = fx ? `Next: ${me.id} v ${fx.opp}, ${tc(byId(fx.opp).name)}   ·   ${cont}` : cont;
  hints(ctx, MW, MH, fx ? [['A', 'Play'], ['B', 'Quit to menu']] : [['B', 'Quit to menu']], status, { tick: glass ? null : TICK_STILL });
}

function paintGroup(ctx, cup, b, fx, a) {
  const g = userGroup(cup), rows = table(g), x = 44, w = 632, y = b.top + 24, rh = 54;
  const sel = rows.findIndex(r => r.id === cup.user) + 1;
  stack(ctx, x, y, w, rh, [{ label: `Group ${g.id}`, head: true },
    ...rows.map((r, i) => ({ chip: byId(r.id), label: `${i + 1}   ${tc(byId(r.id).name)}` }))], sel, { arrows: null, glyphK: null, size: 26, indent: 22, enter: a.enter, pop: 8 });
  const k = ease(a.enter * 1.5 - 0.3);
  ctx.save(); ctx.globalAlpha = k;
  const cols = [['P', 392], ['W', 440], ['D', 488], ['L', 536], ['GD', 592], ['Pts', 646]];
  for (const [h, cx] of cols) text(ctx, h, cx, y + rh / 2, { size: 22, align: 'center', color: PAL.muted });
  rows.forEach((r, i) => {
    const ry = y + (i + 1) * (rh + 2), cy = ry + rh / 2, mine = i + 1 === sel, ink = mine ? ACC.ink : PAL.ink;
    if (i < 2 && !mine) { ctx.fillStyle = PAL.gold; ctx.fillRect(x, ry, 4, rh); }     // the two that go through
    const vals = [r.p, r.w, r.d, r.l, (r.gf - r.ga > 0 ? '+' : '') + (r.gf - r.ga), r.pts];
    vals.forEach((v, j) => text(ctx, String(v), cols[j][1], cy, { size: j === 5 ? 29 : 26, align: 'center', weight: j === 5 ? 900 : 700, color: j === 5 && !mine ? PAL.gold : ink }));
  });
  // this matchday's other results in the group
  const done = g.fixtures.filter(f => f.ga !== null).slice(-4);
  const ry = y + 5 * (rh + 2) + 16, rbh = b.bottom - 22 - ry;
  if (done.length && rbh > 60) {
    box(ctx, x, ry, w, rbh, { tab: 4 });
    text(ctx, 'Results', x + 22, ry + 22, { size: 19, color: PAL.muted, weight: 500 });
    done.forEach((f, i) => {
      const cx = x + w * (0.27 + (i % 2) * 0.48), cy = ry + 54 + Math.floor(i / 2) * 38;
      text(ctx, f.a, cx - 50, cy, { size: 25, align: 'right', color: PAL.soft });
      text(ctx, `${f.ga} - ${f.gb}`, cx, cy, { size: 25, align: 'center', weight: 900 });
      text(ctx, f.b, cx + 50, cy, { size: 25, color: PAL.soft });
    });
  }
  ctx.restore();
  // the next match, on a card of its own
  const nx = 700, nw = 280, nh = b.bottom - 22 - y, nk = ease(a.enter * 1.4 - 0.2);
  ctx.save(); ctx.globalAlpha = nk; ctx.translate((1 - nk) * 44, 0);
  const top = card(ctx, nx, y, nw, nh, fx ? 'Next match' : 'Group done', { hh: 50, size: 25 });
  if (fx) {
    const me = byId(cup.user), opp = byId(fx.opp), mid = nx + nw / 2, ch = 62;
    [[me, top + 30], [opp, top + 30 + ch + 96]].forEach(([t, ty]) => {
      teamChip(ctx, t, mid - chipW(t, ch) / 2, ty, ch);
      text(ctx, tc(t.name), mid, ty + ch + 24, { size: 25, align: 'center', weight: 900, max: nw - 30 });
    });
    text(ctx, 'v', mid, top + 30 + ch + 64, { size: 26, align: 'center', color: PAL.gold, weight: 900 });
    for (let i = 0; i < 3; i++) star(ctx, mid - 34 + i * 34, y + nh - 46, 26, i < cup.continues);
    text(ctx, 'Continues', mid, y + nh - 18, { size: 18, align: 'center', color: PAL.muted, weight: 500 });
  } else icon(ctx, 'club', nx + nw / 2, top + (nh - 50) / 2, 120, PAL.gold);
  ctx.restore();
}

// A two-sided bracket: the left half of the draw runs in from the left edge, the right half from the
// right edge, and they meet in the final in the middle. Rounds arrive one after another, outside in.
function paintBracket(ctx, cup, b, a) {
  const top = b.top + 18, ROW = 56, BW = 112, BH = 42, L = [34, 166, 298, 446], R = [MW - 34 - BW, MW - 166 - BW, MW - 298 - BW, MW - 446 - BW];
  const rk = ri => ease(a.enter * 2.2 - ri * 0.35);
  ctx.save(); ctx.globalAlpha = ease(a.enter * 2); box(ctx, 18, top - 10, MW - 36, ROW * 8 + 8, { fill: 'rgba(6,7,10,0.6)' }); ctx.restore();
  const yOf = (ri, n, side) => Math.round((ri === 3 ? top + 3.5 * ROW + (side ? 30 : -30) - BH / 2 : top + (n * (1 << ri) + ((1 << ri) - 1) / 2) * ROW) + BH / 2);
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
  for (let ri = 0; ri < 3; ri++) for (const side of [0, 1]) for (let n = 0; n < (8 >> ri); n++) {
    const x0 = side ? R[ri] : L[ri] + BW, x1 = side ? R[ri + 1] + BW : L[ri + 1], xm = (x0 + x1) / 2;
    const y0 = yOf(ri, n, side), y1 = yOf(ri + 1, ri === 2 ? 0 : n >> 1, side);
    ctx.globalAlpha = rk(ri + 1);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xm, y0); ctx.lineTo(xm, y1); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.restore();
  const slot = (t, which, x, y) => {
    const id = t ? (which ? t.b : t.a) : null;
    if (!id) { box(ctx, x, y, BW, BH, { r: 4, lw: 1.5, line: 'rgba(255,255,255,0.25)', fill: 'rgba(12,13,17,0.5)' }); return; }
    const me = id === cup.user, won = t.winner === id, lost = t.winner && !won;
    if (me) { maroon(ctx, x - 3, y - 3, BW + 6, BH + 6, 5); box(ctx, x - 3, y - 3, BW + 6, BH + 6, { r: 5, lw: 2, fill: null, line: ACC.dark ? '#101116' : '#fff' }); } else box(ctx, x, y, BW, BH, { r: 4, lw: 1.5, line: won ? PAL.gold : PAL.line });
    const col = me ? ACC.ink : lost ? '#8f949c' : PAL.ink;
    text(ctx, id, x + 12, y + BH / 2, { size: 25, color: col });
    const gl = which ? t.gb : t.ga;
    if (gl !== null && gl !== undefined) text(ctx, String(gl) + (t.pens && won ? 'p' : ''), x + BW - 10, y + BH / 2, { size: 25, align: 'right', color: col, weight: 900 });
  };
  KO.forEach((r, ri) => {
    const ties = cup.rounds[r] || [], half = (8 >> ri) / 2, k = rk(ri);
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = k;
    for (let i = 0; i < Math.max(1, half) * 2; i++) {
      const side = ri === 3 ? i : i < half ? 0 : 1;
      const kk = ri === 3 ? 0 : i % half;
      const t = ties[ri === 3 ? 0 : side * half + kk];
      for (const which of [0, 1]) {
        if (ri === 3 && which !== i) continue;
        const n = ri === 3 ? 0 : kk * 2 + which;
        slot(t, which, (side ? R[ri] : L[ri]) + (1 - k) * (side ? 24 : -24), yOf(ri, n, ri === 3 ? which : side) - BH / 2);
      }
    }
    ctx.restore();
  });
  ctx.save(); ctx.globalAlpha = rk(3);
  icon(ctx, 'club', MW / 2, top + 3.5 * ROW - 118, 54, PAL.gold);
  text(ctx, 'Final', MW / 2, top + 3.5 * ROW - 70, { size: 25, align: 'center', color: PAL.gold, weight: 900 });
  if (cup.done && cup.champion) text(ctx, `Winner: ${tc(byId(cup.champion).name, IDS)}`, MW / 2, top + 3.5 * ROW + 96, { size: 27, align: 'center', color: PAL.gold });
  ctx.restore();
}
