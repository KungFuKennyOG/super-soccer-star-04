// Where each man stands in open play. Pure. Rebuilt 30 Nov 2026 from real tracking data (docs/notes-teamplay.md):
// a side is a block tied to the ball, not eleven men on fixed spots.
//   - Out of possession the outfield block is about 27-34 m long and 39 m wide (World Cup 2022 mid-block
//     27 x 40; Bundesliga tracking 35 x 39), lines about 10 m apart. Its back line sits a set distance off the
//     ball, never higher than the line tactic allows and never deeper than the box edge until the ball is near
//     goal. It slides about two thirds of the ball's offset across, so the far side is left empty on purpose.
//   - In possession it is about 39 m long and 52 m wide: the back line follows the ball up, full backs push on,
//     wide men hold the touchlines (the far one is the switch).
//   - A formation slot gives each man his place inside that box: how far up it (the slot's depth among his
//     side's outfield slots) and how far across (its x among them). Roles add small offsets.
//   - Steps of the line up and back (pressing triggers, a man running at it) come from rules/brawl/team.js
//     (w.brain.step). A side with fewer men (rules/brawl/reds.js) sits deeper, shorter and narrower; the side
//     against it plays wider.
import { dirOf, ownLine } from './world.js';
import { ROLE, DEFAULT_TACTICS } from './formations.js';

// metres on a 105 x 68 pitch (6 a side scales them to its own)
export const SHAPE = {
  out: { len: [25, 29, 34], wid: 39, gapToBall: [27, 22, 16], maxLine: [30, 40, 48], ment: 4, shift: 0.65 },     // by press (len, gap to the ball) and line (maxLine) tactic -1 / 0 / 1
  has: { len: 39, wid: 52, behind: 24, maxLine: [40, 47, 54], ment: 4, widthStep: 5, shift: 0.3 },
  floor: 16.5,          // the back line's lowest, until the ball is within `near` of goal
  near: 30, inBox: 6,   // ... then it can drop to the ball - 14, not under inBox
  push: { fb: 9, wb: 6, dm: -2, am: 2 },      // in possession, m further up the box
  wingOut: 0.72,        // out of possession a winger drops this far down the box (a 4-3-3 defends 4-5-1)
  short: { line: -2.5, len: -2, wid: -1.5 },      // per man down (rules/brawl/reds.js)
  over: { wid: 4 },                           // per man up
};

export const tactics = (w, team) => (w.tactics && w.tactics[team]) || DEFAULT_TACTICS;
export const roleOf = p => ROLE[p.pos] || ROLE[p.line === 'def' ? 'cb' : p.line === 'fwd' ? 'st' : p.line === 'gk' ? 'gk' : 'cm'];
const slotsOf = (w, team) => (w.shapes ? w.shapes[team] : w.shape);
const slotOf = (w, p) => slotsOf(w, p.team)[p.slot];
const other = t => (t === 'home' ? 'away' : 'home');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// How far up the pitch the ball is for this side: 0 at its own goal line, 1 at theirs.
export const ballDepth = (w, team) => (w.ball.z - ownLine(w, team)) * dirOf(w, team) / (2 * w.L);
// Who has it: the man on it, or a pass on its way to a man, or whoever last played it.
export function hasBall(w, team) {
  if (w.owner) return w.byId[w.owner].team === team;
  if (w.pass && w.byId[w.pass.to]) return w.byId[w.pass.to].team === team;
  return w.lastTeam === team;
}
// Men down (positive) or up (negative) on the other side, from red cards.
export const menDown = (w, team) => (w.sentOff ? (w.sentOff[team] || 0) - (w.sentOff[other(team)] || 0) : 0);

// The outfield slots' spread, cached per shape: depth min/max and the widest x.
const SPREAD = new WeakMap();
function spread(slots) {
  let s = SPREAD.get(slots);
  if (s) return s;
  const out = slots.filter(q => q[2] !== 'gk');
  s = { d0: Math.min(...out.map(q => q[1])), d1: Math.max(...out.map(q => q[1])), x: Math.max(...out.map(q => Math.abs(q[0]))) || 1 };
  SPREAD.set(slots, s);
  return s;
}

// The block this side keeps right now: { line (m from its own goal), len, wid, cx (x of its middle), has }.
export function block(w, team) {
  const T = tactics(w, team), has = hasBall(w, team), kL = w.L / 52.5, kW = w.W / 34;
  const bd = ballDepth(w, team) * 2 * w.L, down = Math.max(0, menDown(w, team)), up = Math.max(0, -menDown(w, team));
  const step = (w.brain && w.brain.step && w.brain.step[team]) || 0;
  const i = k => clamp(Math.round(T[k]) + 1, 0, 2);
  let line, len, wid, shift;
  if (has) {
    const H = SHAPE.has;
    len = H.len * kL + T.mentality * 3 * kL; wid = (H.wid + T.width * H.widthStep) * kW; shift = H.shift;
    line = clamp(bd - H.behind * kL, 12 * kL, (H.maxLine[i('line')] + T.mentality * H.ment) * kL);
  } else {
    const O = SHAPE.out;
    len = O.len[i('press')] * kL + T.mentality * 1.5 * kL; wid = O.wid * kW; shift = O.shift;
    const floor = bd < SHAPE.near * kL ? clamp(bd - 14 * kL, SHAPE.inBox * kL, SHAPE.floor * kL) : SHAPE.floor * kL;
    line = clamp(Math.min((O.maxLine[i('line')] + T.mentality * O.ment) * kL, bd - O.gapToBall[i('press')] * kL) + step, floor, 60 * kL);
  }
  line += down * SHAPE.short.line * kL; len += down * SHAPE.short.len * kL; wid += (down * SHAPE.short.wid + up * SHAPE.over.wid) * kW;
  line = Math.max(line, 4 * kL);
  const cx = clamp(w.ball.x * shift, -(w.W - wid / 2 - 1), w.W - wid / 2 - 1);
  return { line, len, wid, cx, has };
}

// The back line's distance from its own goal (m).
export const lineDepth = (w, team) => block(w, team).line;

// A slot's spot when nobody is moving (kick-offs): x across, z from the side's own goal line.
export function restSpot(w, p) {
  const [sx, d] = slotOf(w, p), dir = dirOf(w, p.team);
  return { x: sx * w.W * -dir, z: ownLine(w, p.team) + dir * d * 2 * w.L };
}

export function shapeSpot(w, p) {
  if (p.line === 'gk') return restSpot(w, p);
  const slots = slotsOf(w, p.team), [sx, sd, role] = slotOf(w, p), S = spread(slots), B = block(w, p.team), R = roleOf(p);
  const dir = dirOf(w, p.team), kL = w.L / 52.5;
  let f = S.d1 > S.d0 ? (sd - S.d0) / (S.d1 - S.d0) : 0.5;
  if (!B.has && role === 'w') f *= SHAPE.wingOut;
  if (!B.has && R.line === 'def') f = 0;           // defending, the back line is one flat line
  const depth = clamp(B.line + f * B.len + (B.has ? (SHAPE.push[role] || 0) * kL : 0), 3, 2 * w.L - 3);
  // across: his slot's x in the block (as restSpot: home's slot x is mirrored by the way it attacks)
  let nx = sx / S.x;
  if (B.has && (role === 'w' || role === 'wb' || (role === 'wm' && Math.abs(nx) > 0.6))) nx = Math.sign(nx || 1);      // the wide men hold the touchlines
  let x = B.cx + nx * -dir * B.wid / 2;
  if (R.roam) x += (w.ball.x - x) * R.roam;
  return { x: clamp(x, -w.W + 1.5, w.W - 1.5), z: ownLine(w, p.team) + dir * depth };
}
