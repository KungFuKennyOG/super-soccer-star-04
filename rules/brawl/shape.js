// Where each man stands in open play: his slot in his side's formation, moved by his role and his side's
// tactics (rules/brawl/formations.js). Pure.
//   - The back line holds one depth (it moves together), set by the ball, the line tactic and mentality, and
//     with the offside trap it steps up as the ball goes back.
//   - Defending, the midfield and the forwards stay within reach of the line (compact); attacking, each role
//     pushes on by its own amount and spreads by its own width (and the width tactic).
//   - A role that roams drifts toward the ball's side.
import { dirOf, ownLine } from './world.js';
import { ROLE, DEFAULT_TACTICS } from './formations.js';

export const SHAPE = {
  slide: 0.55,          // how much of the ball's travel up or down the pitch the shape follows
  ballX: 0.3,           // ... and across it
  back: -0.08,          // defending, everyone a little deeper than his slot
  line: 0.14,           // the back line's own depth (share of the pitch) when the ball is at halfway
  lineStep: 0.045,      // per step of the line tactic
  ment: 0.045,          // per step of mentality (the whole shape)
  width: 0.12,          // per step of the width tactic (x multiplier with the ball)
  narrow: 0.75,         // defending, x of the slot
  gap: { mid: 0.2, fwd: 0.3 },     // defending: how far ahead of the line (share) each line may be
  trap: 0.035,          // the trap: the line steps up this much as the ball goes back
  floor: { def: 0.04, mid: 0.14, fwd: 0.3 },     // nobody deeper than this (share): the midfield at the edge of the box, forwards out for the counter
  floorHas: { def: 0.13, mid: 0.22, fwd: 0.38 }, // ... and with the ball (building from the back: full backs up and wide)
};

export const tactics = (w, team) => (w.tactics && w.tactics[team]) || DEFAULT_TACTICS;
export const roleOf = p => ROLE[p.pos] || ROLE[p.line === 'def' ? 'cb' : p.line === 'fwd' ? 'st' : p.line === 'gk' ? 'gk' : 'cm'];
const slotOf = (w, p) => (w.shapes ? w.shapes[p.team] : w.shape)[p.slot];

// How far up the pitch the ball is for this side: 0 at its own goal line, 1 at theirs.
export const ballDepth = (w, team) => (w.ball.z - ownLine(w, team)) * dirOf(w, team) / (2 * w.L);
const ours = (w, team) => !!w.owner && w.byId[w.owner].team === team;

// The depth (share of the pitch from its own goal line) of a side's back line right now.
export function lineDepth(w, team) {
  const T = tactics(w, team), has = ours(w, team);
  let d = SHAPE.line + T.line * SHAPE.lineStep + T.mentality * SHAPE.ment * 0.6 + (ballDepth(w, team) - 0.5) * SHAPE.slide + (has ? 0.1 : -0.06);
  // the trap: the other side on the ball going backward (or passing it back), the line steps up together
  if (T.trap && !has) {
    const b = w.ball, back = (b.vz * dirOf(w, team)) > 1.5;
    if (back) d += SHAPE.trap;
  }
  return Math.max(0.05, Math.min(0.5, d));
}

// A slot's spot when nobody is moving: x across, z from the side's own goal line.
export function restSpot(w, p) {
  const [sx, d] = slotOf(w, p), dir = dirOf(w, p.team);
  return { x: sx * w.W * -dir, z: ownLine(w, p.team) + dir * d * 2 * w.L };
}

export function shapeSpot(w, p) {
  const s = restSpot(w, p);
  if (p.line === 'gk') return s;
  const T = tactics(w, p.team), R = roleOf(p), has = ours(w, p.team), b = w.ball;
  const slot = slotOf(w, p), line = lineDepth(w, p.team), dir = dirOf(w, p.team);
  let d;
  if (R.line === 'def') d = line + (slot[1] - 0.14) * 0.3 + (has ? R.push * 0.5 : 0);
  else {
    d = slot[1] + (ballDepth(w, p.team) - 0.5) * SHAPE.slide + (has ? R.push : SHAPE.back) + T.mentality * SHAPE.ment;
    if (!has) d = Math.min(d, line + (SHAPE.gap[R.line] ?? 0.25) + (R.line === 'fwd' ? T.mentality * 0.04 : 0));      // compact
    if (R.screen && !has) d = Math.min(d, line + 0.09);             // the holding man sits just in front of the line
  }
  d = Math.max((has ? SHAPE.floorHas : SHAPE.floor)[R.line] ?? 0.05, Math.min(0.9, d));
  let x = s.x * (has ? R.wide * (1 + T.width * SHAPE.width) : SHAPE.narrow) + b.x * SHAPE.ballX;
  if (R.roam) x += (b.x - x) * R.roam;
  return { x: Math.max(-w.W + 1.5, Math.min(w.W - 1.5, x)), z: ownLine(w, p.team) + dir * d * 2 * w.L };
}
