// The menu screens painted in the '04 style (game/ps2/ui.js): mode select, settings and locker, team select
// (clubs one at a time with a strip of shields, the world map for nations), the cup hub (game/ps2/menuhub.js) and
// message screens. Every screen is three bands: the title in the top one, rows and cards in the middle (clear
// behind them in the game, `glass`; over the picture `back` on the title page and in the tools), hints, a status
// line and the ticker in the bottom one. Each painter returns what you can look at to pick: [{ x, y, w, h, i }].
// Pure painting: game/menus.js owns the screens, the selection, the input and the tweens, and calls these with
// what to show. `a` is where the tweens are: { enter 0..1 since the screen opened, selPos: the pick on its way
// between rows, swap 0..1 since the pick last changed }; left out, everything is drawn settled.
import { PAL, ACC, setAccent, text, wrap, box, stack, bands, header, hints, card, stat, blade, star, stars, teamChip, chipW, shirt, icon, arrowLR, ease, tc, sc, NAME, YEAR } from './ui.js';
import { drawWorldMap } from '../worldmap.js';
import { ALL, awayFor } from '../../rules/teams.js';
export { paintHub } from './menuhub.js';

export const MW = 1024, MH = 768;              // menu canvas (the panel is 2.2 x 1.65 m)
export const WORD = ['', 'UNDERDOG', 'DECENT', 'SOLID', 'STRONG', 'GIANT'];
export const RH = 54, FS = 29;                  // row height and type size: bigger than the reference's for the headset
// (team ids stay upper case in result lines; CAN is an id there, not the word)
export const IDS = new Set(['VR', 'PTS', 'GK', 'PS1', 'USA', ...ALL.map(t => t.id)]);
const SET = { enter: 1, swap: 1 };
export const tw = (a, sel) => ({ ...SET, selPos: sel, ...(a || {}) });
// What the ticker says when it's painted still (tools, title page); in the game it scrolls (game/menus.js).
export const TICK_STILL = 'Raise a hand to call for the ball   ·   A quick tap chips the keeper   ·   Two skill moves, then score: Joga Bonita';

// The picked mode's card: what it is, in numbers. info: { best, clock, difficulty, length, weather, drills }.
const FACTS = {
  attack: i => [[i.best ? String(i.best) : '-', 'Best score'], [i.clock || '2:00', 'On the clock'], ['3 v 3', 'Plus keepers']],
  world: () => [['32', 'Nations'], ['8', 'Groups of four'], ['7', 'Games to win it']],
  club: () => [['16', 'Clubs'], ['4', 'Knockout rounds'], ['3', 'Continues']],
  training: i => [[String(i.drills || 19), 'Drills'], ['0:00', 'No clock'], ['X', 'Skips a drill']],
  settings: i => [[tc(i.difficulty || 'HARD'), 'Difficulty'], [tc(i.length || 'NORMAL'), 'Match length'], [tc(i.weather || 'RANDOM'), 'Weather']],
};
const BLURB = {
  attack: 'Two minutes, one goal to attack. Every finish scores points: volleys, chips and skill moves score more.',
  world: 'Pick a nation. Three group games, then knockouts all the way to the final. Every match starts with you behind.',
  club: 'Pick a city club and go straight into the knockouts, home and away, in every club\'s own ground.',
  training: 'Every move in the game, one drill at a time, from a first pass to a bicycle kick.',
  settings: 'Difficulty, match length, commentary, weather, and your locker: ball, boots and big heads.',
};

export function paintMode(ctx, { modes, sel, back, glass, info = {}, a }) {
  a = tw(a, sel);
  const b = bands(ctx, MW, MH, back, { glass }), m = modes[sel];
  header(ctx, MW, b.top, `${NAME} ${YEAR}`, null, a);
  const rh = 62, x = 54, w = 420, y = b.top + Math.round((b.mid - modes.length * (rh + 2)) / 2);
  const hits = [];
  stack(ctx, x, y, w, rh, modes.map(o => ({ label: tc(o.name), icon: o.id })), sel, { size: 30, indent: rh * 1.12, selPos: a.selPos, enter: a.enter, hits });
  // the picked mode's card, sliding in from the right each time the pick changes
  const k = ease(Math.min(a.swap, a.enter * 1.2)), cx = 528 + (1 - k) * 46, cy = b.top + 30, cw = 446, ch = b.mid - 60;
  ctx.save(); ctx.globalAlpha = k;
  const top = card(ctx, cx, cy, cw, ch, tc(m.name), { hh: 56, size: 30 });
  ctx.save(); ctx.beginPath(); ctx.rect(cx, top, cw, ch - (top - cy)); ctx.clip();
  icon(ctx, m.id, cx + cw - 96, cy + ch - 156, 250, 'rgba(255,255,255,0.07)');
  ctx.restore();
  wrap(ctx, BLURB[m.id] || sc(m.sub), cw - 48, 23, { weight: 500 }).slice(0, 5).forEach((l, i) => text(ctx, l, cx + 24, top + 34 + i * 31, { size: 23, weight: 500, color: PAL.soft }));
  const facts = (FACTS[m.id] || (() => []))(info), fy = cy + ch - 116, fw = (cw - 32) / Math.max(1, facts.length);
  ctx.fillStyle = PAL.sep; ctx.fillRect(cx + 16, fy - 16, cw - 32, 2);
  facts.forEach(([v, l], i) => {
    stat(ctx, cx + 16 + fw * (i + 0.5), fy, v, l, { size: 44, color: i === 0 ? PAL.gold : PAL.ink, max: fw - 14 });
    if (i) { ctx.fillStyle = PAL.sep; ctx.fillRect(cx + 16 + fw * i, fy + 4, 2, 76); }
  });
  ctx.restore();
  hints(ctx, MW, MH, [['A', 'Select'], ['STICK', 'Move']], sc(m.sub), { tick: glass ? null : TICK_STILL, enter: a.swap });
  return hits;
}

const SWATCH = { BLACK: '#18181c', WHITE: '#f1f1ee', RED: '#d3262b', GOLD: '#e9b838', CLASSIC: '#f4f4f0', STAR: '#f4f4f0', RETRO: '#b98852', ORANGE: '#f07a1c' };
export function paintSettings(ctx, { rows, settings, sel, back, glass, a }) {
  a = tw(a, sel);
  const b = bands(ctx, MW, MH, back, { glass });
  header(ctx, MW, b.top, 'SETTINGS', null, a);
  const lockAt = rows.findIndex(r => r.locker), at = r => Math.max(0, Math.min(r.opts.length - 1, settings[r.key] || 0));
  const row = r => ({ label: tc(r.name), value: tc(r.opts[at(r)]), of: r.opts.length, at: at(r) });
  const y = b.top + 28, rh = 52;
  const inGame = sel < lockAt, hits = [];
  stack(ctx, 48, y, 560, rh, rows.slice(0, lockAt).map(row), inGame ? sel : -1, { arrows: 'lr', size: 27, selPos: inGame ? Math.min(a.selPos, lockAt - 1) : -1, enter: a.enter, indent: 26, glyphK: null, hits });
  const lock = [{ label: 'Locker', head: true }, ...rows.slice(lockAt).map(row)];
  stack(ctx, 644, y, 336, rh, lock, inGame ? -1 : sel - lockAt + 1, { arrows: 'lr', size: 27, selPos: inGame ? -1 : Math.max(1, a.selPos - lockAt + 1), enter: a.enter * 0.8, indent: 26, glyphK: null, hits, hit0: lockAt - 1 });
  // what's in the locker, as you'd see it: the ball and your boots
  const ly = y + lock.length * (rh + 2) + 16, lh = b.bottom - 24 - ly, k = ease(a.enter * 1.3 - 0.3);
  if (lh > 90 && k > 0) {
    ctx.save(); ctx.globalAlpha = k;
    box(ctx, 644, ly, 336, lh, { tab: 4 });
    const by = rows.find(r => r.key === 'ball'), bt = rows.find(r => r.key === 'boots'), cy = ly + lh / 2 - 10;
    const ballCol = SWATCH[by ? by.opts[at(by)] : 'CLASSIC'] || '#f4f4f0', bootCol = SWATCH[bt ? bt.opts[at(bt)] : 'BLACK'] || '#18181c';
    ctx.beginPath(); ctx.arc(644 + 96, cy, 34, 0, Math.PI * 2); ctx.fillStyle = ballCol; ctx.fill();
    icon(ctx, 'ball', 644 + 96, cy, 68, 'rgba(16,17,22,0.9)');
    // a boot from the side: heel at the left, toe at the right, studs under it
    const bx = 644 + 196, bw = 96;
    ctx.beginPath(); ctx.moveTo(bx, cy - 26); ctx.lineTo(bx + bw * 0.3, cy - 26); ctx.quadraticCurveTo(bx + bw * 0.42, cy - 4, bx + bw * 0.8, cy + 2);
    ctx.quadraticCurveTo(bx + bw, cy + 6, bx + bw, cy + 20); ctx.lineTo(bx, cy + 20); ctx.closePath();
    ctx.fillStyle = bootCol; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 4; i++) ctx.fillRect(bx + 8 + i * 26, cy + 21, 8, 7);
    text(ctx, 'Ball', 644 + 96, ly + lh - 20, { size: 19, align: 'center', color: PAL.muted, weight: 500 });
    text(ctx, 'Boots', bx + bw / 2, ly + lh - 20, { size: 19, align: 'center', color: PAL.muted, weight: 500 });
    ctx.restore();
  }
  const r = rows[sel];
  hints(ctx, MW, MH, [['◀ ▶', 'Change'], ['STICK', 'Move'], ['B', 'Back']], `${tc(r.name)}: ${tc(r.opts[at(r)])}`, { tick: glass ? null : TICK_STILL });
  return hits;
}

// World Cup: the map. Club cups: one team at a time with < > to browse. The whole screen takes the colour of the
// team you're on.
export function paintTeam(ctx, { mode, teams, sel, blink, cupName, back, glass, a }) {
  a = tw(a, sel);
  const t = teams[sel];
  setAccent(t.kit);
  const b = bands(ctx, MW, MH, back, { glass });
  if (mode === 'world') {
    header(ctx, MW, b.top, 'PICK YOUR NATION', tc(cupName, IDS), a);
    const k = ease(a.enter * 1.3);
    ctx.save(); ctx.globalAlpha = k;
    drawWorldMap(ctx, 24, b.top + 14, MW - 48, b.mid - 28, t.id, blink);
    ctx.restore();
    stack(ctx, 50, b.bottom - 14 - 18 - RH, 580, RH, [{ chip: t, label: tc(t.name), stars: t.s }], 0, { arrows: null, size: FS, enter: a.enter, glyphK: null, indent: 24 });
    hints(ctx, MW, MH, [['STICK', 'Move'], ['A', 'Pick'], ['B', 'Back']], `${tc(t.name)}: ${tc(WORD[t.s])}`, { tick: glass ? null : TICK_STILL });
    return;
  }
  header(ctx, MW, b.top, 'PICK YOUR TEAM', tc(cupName, IDS), a);
  const k = ease(a.enter * 1.3), sw = ease(a.swap * 1.2), n = teams.length;
  // the club: its shield big, its name, how strong it is
  const cx = 48, cy = b.top + 26, cw = 590, ch = 286;
  ctx.save(); ctx.globalAlpha = k; ctx.translate((1 - k) * -40, 0);
  const top = card(ctx, cx, cy, cw, ch, tc(t.name), { hh: 60, size: 34, note: `${sel + 1} of ${n}` });
  ctx.save(); ctx.beginPath(); ctx.rect(cx, top, cw, ch - 60); ctx.clip();
  text(ctx, t.id, cx + cw - 20 + (1 - sw) * 60, top + 112, { size: 190, weight: 900, align: 'right', color: 'rgba(255,255,255,0.08)', shadow: false });
  ctx.restore();
  const sh = 150, sx = cx + 40 + (1 - sw) * -26;
  ctx.save(); ctx.globalAlpha = k * sw; teamChip(ctx, t, sx, top + 38, sh); ctx.restore();
  const ix = cx + 40 + chipW(t, sh) + 40;
  text(ctx, tc(WORD[t.s]), ix, top + 62, { size: 40, weight: 900 });
  stars(ctx, t.s, ix, top + 116, 38);
  text(ctx, 'Strength', ix, top + 162, { size: 21, color: PAL.muted, weight: 500 });
  ctx.restore();
  // its kits
  const kx = 662, kw = 314;
  ctx.save(); ctx.globalAlpha = k; ctx.translate((1 - k) * 40, 0);
  const ktop = card(ctx, kx, cy, kw, ch, 'Kits', { hh: 60, size: 28 });
  ctx.globalAlpha = k * sw;
  [[t.kit, 'Home'], [awayFor(t), 'Away']].forEach(([kit, name], i) => {
    const mx = kx + kw * (0.27 + i * 0.46);
    shirt(ctx, kit, mx, ktop + 32 + (1 - sw) * 14, 104);
    text(ctx, name, mx, ktop + 180, { size: 21, align: 'center', color: PAL.muted, weight: 500 });
  });
  ctx.restore();
  // every club along the foot, the one you're on in the middle and biggest
  const sy = cy + ch + 20, shh = b.bottom - 18 - sy, mid = MW / 2, gap = 104;
  ctx.save(); ctx.globalAlpha = k;
  box(ctx, 48, sy, MW - 96, shh, { fill: 'rgba(10,11,15,0.72)' });
  ctx.save(); ctx.beginPath(); ctx.rect(92, sy, MW - 184, shh); ctx.clip();
  for (let d = -5; d <= 5; d++) {
    const i = Math.round(a.selPos) + d, off = i - a.selPos, team = teams[((i % n) + n) % n], near = Math.max(0, 1 - Math.abs(off));
    const h = 44 + near * 30, w = chipW(team, h);
    ctx.globalAlpha = k * (0.42 + 0.58 * near);
    teamChip(ctx, team, mid + off * gap - w / 2, sy + shh / 2 - h / 2 - 8 * near, h);
    if (near > 0.5) text(ctx, team.id, mid + off * gap, sy + shh - 16, { size: 19, align: 'center', weight: 900, color: PAL.gold });
  }
  ctx.restore();
  ctx.globalAlpha = k;
  arrowLR(ctx, 70, sy + shh / 2, -1, 26); arrowLR(ctx, MW - 70, sy + shh / 2, 1, 26);
  ctx.restore();
  hints(ctx, MW, MH, [['◀ ▶', 'Browse'], ['A', 'Pick'], ['B', 'Back']], `${tc(t.name)}: ${tc(WORD[t.s])}`, { tick: glass ? null : TICK_STILL });
}

// Message screens (full time, results, training done). lines: [{ text, big?, color? }]; ok: what A does.
// The lines arrive one after another; a points line counts up.
export function paintMessage(ctx, { title, lines, ok, back, glass, a }) {
  a = tw(a, 0);
  const b = bands(ctx, MW, MH, back, { glass });
  header(ctx, MW, b.top, (title || '').toUpperCase(), null, a);
  const out = [];
  for (const l of lines) {
    const size = l.big ? 46 : 28, ws = wrap(ctx, sc(l.text, IDS), 640, size, { weight: l.big ? 900 : 700 });
    for (const s of ws) out.push({ ...l, text: s, size });
  }
  const pad = 30, total = out.reduce((s, l) => s + l.size * 1.5, 0), w = 740, x = (MW - w) / 2, y = b.top + Math.max(16, (b.mid - total - pad * 2) / 2);
  const k = ease(a.enter * 2);
  ctx.save(); ctx.globalAlpha = k;
  box(ctx, x, y, w, total + pad * 2, { tab: 8, fill: 'rgba(10,11,15,0.84)' });
  blade(ctx, x + w - 150, y, 70, 6, { fill: PAL.gold }); blade(ctx, x + w - 70, y, 40, 6);
  ctx.restore();
  let yy = y + pad;
  out.forEach((l, i) => {
    const lk = ease(a.enter * (1.6 + out.length * 0.3) - 0.5 - i * 0.3);
    let s = l.text;
    if (l.big && /^points \d+$/i.test(s)) s = s.replace(/\d+/, v => String(Math.round(+v * ease(a.enter * 1.25 - 0.2))));
    ctx.save(); ctx.globalAlpha = lk;
    text(ctx, s, MW / 2, yy + l.size * 0.75 + (1 - lk) * 16, { size: l.size, align: 'center', weight: l.big ? 900 : 700, color: l.color ? remap(l.color) : PAL.ink, max: w - 70 });
    ctx.restore();
    yy += l.size * 1.5;
  });
  if (a.enter >= 1) { star(ctx, x + 34, y + 30, 22); star(ctx, x + w - 26, y + total + pad * 2 - 26, 22, true, ACC.mid); }
  hints(ctx, MW, MH, [['A', okLabel(ok)]], null, { tick: glass ? null : TICK_STILL });
}
// "PRESS A TO TRY AGAIN" → "Try again"; "PRESS A FOR THE MENU" → "Menu"; "PRESS A" → "Continue".
export const okLabel = ok => {
  const s = String(ok || 'PRESS A').replace(/^PRESS A\s*/, '').replace(/^(TO|FOR THE)\s+/, '');
  return s ? sc(s) : 'Continue';
};
// The old screens' colours (results.js picks them) mapped onto the '04 palette.
const remap = c => ({ '#f2c21a': PAL.gold, '#ff4040': PAL.bad, '#40ff60': PAL.good, '#9aa8e0': PAL.muted }[c] || c);
