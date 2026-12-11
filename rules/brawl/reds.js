// A side down to ten (or nine) men reorganises, as real sides do (docs/notes-teamplay.md): it gives up a
// forward first, keeps the back four and a bank of midfield, and sits deeper, shorter and narrower
// (rules/brawl/shape.js reads w.sentOff through menDown). Which shape depends on the score and the clock:
//   ten men:  4-4-1 by default, 5-3-1 holding a lead late on, 4-3-2 chasing the game
//   nine men: 4-4-0, or 4-3-1 chasing
//   fewer:    whatever is left, the back line first
// A keeper sent off: the deepest centre back (never you) goes in goal, and the side reshapes round the rest.
// The side with more men plays wider and more patiently (shape.js, decide.js). Pure.
import { ROLE } from './formations.js';

// outfield slots only, [x, depth, role] as in formations.js (the keeper's slot stays where it was)
const B4 = [[-0.72, 0.17, 'fb'], [-0.26, 0.14, 'cb'], [0.26, 0.14, 'cb'], [0.72, 0.17, 'fb']];
const B5 = [[-0.8, 0.19, 'wb'], [-0.38, 0.15, 'cb'], [0, 0.13, 'cb'], [0.38, 0.15, 'cb'], [0.8, 0.19, 'wb']];
export const RED_SHAPES = {
  // the wide men of a 4-4-1 defend in the bank of four and break as wingers (the side's outlet on the counter)
  '4-4-1': [...B4, [-0.66, 0.36, 'w'], [-0.2, 0.28, 'cm'], [0.2, 0.28, 'cm'], [0.66, 0.36, 'w'], [0, 0.44, 'st']],
  '5-3-1': [...B5, [-0.36, 0.29, 'cm'], [0, 0.26, 'dm'], [0.36, 0.29, 'cm'], [0, 0.42, 'st']],
  '4-3-2': [...B4, [-0.36, 0.29, 'cm'], [0, 0.26, 'dm'], [0.36, 0.29, 'cm'], [-0.18, 0.44, 'st'], [0.18, 0.44, 'st']],
  '4-4-0': [...B4, [-0.66, 0.3, 'wm'], [-0.2, 0.29, 'cm'], [0.2, 0.29, 'cm'], [0.66, 0.3, 'wm']],
  '4-3-1': [...B4, [-0.36, 0.29, 'cm'], [0, 0.26, 'dm'], [0.36, 0.29, 'cm'], [0, 0.42, 'st']],
  '4-3-0': [...B4, [-0.36, 0.29, 'cm'], [0, 0.26, 'dm'], [0.36, 0.29, 'cm']],
  '4-2-0': [...B4, [-0.25, 0.28, 'cm'], [0.25, 0.28, 'cm']],
  '3-2-0': [[-0.45, 0.15, 'cb'], [0, 0.14, 'cb'], [0.45, 0.15, 'cb'], [-0.25, 0.28, 'cm'], [0.25, 0.28, 'cm']],
};
const BY_MEN = { 9: ['4-4-1', '5-3-1', '4-3-2'], 8: ['4-4-0', '4-4-0', '4-3-1'], 7: ['4-3-0'], 6: ['4-2-0'], 5: ['3-2-0'] };
export const REDS = { late: 0.7 };      // share of the match gone after which a side holding a lead drops to five at the back

const other = t => (t === 'home' ? 'away' : 'home');
const live = (w, team) => w.players.filter(p => p.team === team && p.state !== 'off');
const LINE_RANK = { def: 0, mid: 1, fwd: 2 };

// Which shape a side with `men` outfielders picks: 0 default, 1 holding on, 2 chasing.
export function redShape(w, team, men) {
  const keys = BY_MEN[men];
  if (!keys) return null;
  const lead = w.score[team] - w.score[other(team)], late = w.real ? w.clock / w.real > REDS.late : false;
  const k = lead < 0 ? 2 : lead > 0 && late ? 1 : 0;
  return keys[Math.min(k, keys.length - 1)];
}

// Re-plan `team` after a sending-off (or a goal while short). Returns the reshape event, or null if nothing
// changed. Call after rules/brawl/fouls.js sendOff.
export function reorganise(w, team) {
  if (w.n !== 11) return null;
  w.sentOff = w.sentOff || { home: 0, away: 0 };
  w.sentOff[team] = w.players.filter(p => p.team === team && p.state === 'off').length;
  if (!w.sentOff[team]) return null;
  const men = live(w, team);
  // a keeper sent off is no longer anyone's keeper (lookups by line would still find him)
  for (const p of w.players) if (p.team === team && p.state === 'off' && p.line === 'gk') { p.line = 'def'; p.pos = 'cb'; p.role = 'mate'; }
  // no keeper left: the deepest centre back who isn't you goes in goal
  if (!men.some(p => p.line === 'gk')) {
    const sub = men.filter(p => p.id !== w.fixed && p.line !== 'gk').sort((a, b) => (a.pos === 'cb' ? 0 : 1) - (b.pos === 'cb' ? 0 : 1) || slotDepth(w, a) - slotDepth(w, b))[0];
    if (sub) { sub.line = 'gk'; sub.pos = 'gk'; sub.role = 'gk'; sub.keeperNow = true; }
  }
  const gk = men.find(p => p.line === 'gk'), out = men.filter(p => p !== gk);
  const key = redShape(w, team, out.length);
  if (!key || (w.formation[team] === key && !(gk && gk.keeperNow && !gk.slotted))) return null;
  const old = w.shapes[team], keeperSlot = old.find(s => s[2] === 'gk') || [0, 0.015, 'gk'];
  const slots = [keeperSlot, ...RED_SHAPES[key]];
  // fill the new slots: you first (the nearest slot of your kind), then by line and nearness to their old spot
  const wasAt = new Map(out.map(p => [p, old[p.slot] || [0, 0.3, p.pos]]));
  const free = slots.map((s, i) => i).slice(1), put = new Map();
  const cost = (p, i) => { const [x, d] = wasAt.get(p), s = slots[i]; return Math.abs(x - s[0]) + 3 * Math.abs(d - s[1]) + (ROLE[s[2]].line === p.line ? 0 : 0.8) + (s[2] === p.pos ? 0 : 0.2); };
  const order = [...out].sort((a, b) => (b.id === w.fixed) - (a.id === w.fixed) || LINE_RANK[a.line] - LINE_RANK[b.line]);
  for (const p of order) {
    const i = free.reduce((b, j) => (b < 0 || cost(p, j) < cost(p, b) ? j : b), -1);
    put.set(p, i); free.splice(free.indexOf(i), 1);
  }
  for (const [p, i] of put) { p.slot = i; p.pos = slots[i][2]; p.line = ROLE[p.pos].line; }
  if (gk) { gk.slot = 0; gk.slotted = true; }
  for (const p of w.players) if (p.team === team && p.state === 'off') p.slot = 0;
  w.shapes[team] = slots;
  if (team === 'home' && w.shape) w.shape = slots;
  w.formation[team] = key;
  if (w.brain) w.brain.sup = {};
  return { type: 'reshape', team, formation: key, men: out.length + 1, keeper: gk && gk.keeperNow ? gk.id : null };
}

const slotDepth = (w, p) => (w.shapes[p.team][p.slot] || [0, 0.5])[1];
