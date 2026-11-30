// 11 v 11 in VR: you are one man for the whole match (Kenny: "one fixed player", like FIFA's Be a Pro).
// The sim never switches you to whoever has the ball; your teammates play the rest. You call for it (a raised
// hand, or the pass button without the ball) and the man on it gives it to you if he can. Pure.
//   createBrawl({ n: 11, fixed: 9 })   you are home slot 9 for the whole match
import { isUp } from './hits.js';
import { passTo } from './kicks.js';
import { shapeSpot, dirOf } from './world.js';
import { offsideLine } from './offside.js';

export const FIXED = {
  callFor: 1.8,       // s a call stays live
  near: 5,            // m: closer than this he just plays on (you're right there)
  far: 50,            // m: further than this he can't reach you
  run: 6,             // m a forward's guide spot leads the shape when his side has the ball
};

// The positions you can pick, by slot in the 11 v 11 shape (rules/brawl/tuning.js SIZES[11]). Home faces -z,
// so a slot with x < 0 is on the left.
export const POSITIONS = [
  null,
  { slot: 1, code: 'LB', name: 'Left back' },
  { slot: 2, code: 'LCB', name: 'Centre back (left)' },
  { slot: 3, code: 'RCB', name: 'Centre back (right)' },
  { slot: 4, code: 'RB', name: 'Right back' },
  { slot: 5, code: 'LM', name: 'Left midfield' },
  { slot: 6, code: 'LCM', name: 'Centre mid (left)' },
  { slot: 7, code: 'RCM', name: 'Centre mid (right)' },
  { slot: 8, code: 'RM', name: 'Right midfield' },
  { slot: 9, code: 'LS', name: 'Striker (left)' },
  { slot: 10, code: 'RS', name: 'Striker (right)' },
];
export const positionOf = slot => POSITIONS[slot] || POSITIONS[9];

// Make home slot `slot` yours for the match. The keeper isn't yours to play (yet): it falls back to a striker.
export function fixPlayer(w, slot) {
  const s = slot >= 1 && slot <= w.players.filter(p => p.team === 'home').length - 1 ? slot : Math.min(9, w.n - 1);
  w.fixed = `h${s}`; w.ctrl = w.fixed; w.callT = 0;
  return w.byId[w.fixed];
}

// You've called for it.
export function callForBall(w, ev) {
  if (!w.fixed) return;
  w.callT = FIXED.callFor;
  ev.push({ type: 'call', id: w.fixed });
}

// The teammate on the ball answers your call if you're in reach and up: he passes to you (passTo lofts it
// over anyone in the lane). True if he did.
export function answerCall(w, p, ev) {
  if (!w.fixed || !(w.callT > 0) || p.team !== 'home' || p.id === w.fixed) return false;
  const you = w.byId[w.fixed];
  if (!you || !isUp(you)) return false;
  const d = Math.hypot(you.x - p.x, you.z - p.z);
  if (d < FIXED.near || d > FIXED.far) return false;
  passTo(w, p, you, ev);
  w.callT = 0;
  ev.push({ type: 'answered', id: p.id, to: you.id });
  return true;
}

// Where your position wants you right now, for the ring on the grass: your slot in the shape as it slides
// with the ball, a forward's run beyond it when your side has the ball, kept onside.
export function guideSpot(w) {
  const you = w.fixed && w.byId[w.fixed];
  if (!you) return null;
  let s = shapeSpot(w, you);
  const dir = dirOf(w, you.team), car = w.owner && w.byId[w.owner];
  if (car && car.team === you.team) {
    if (you.line === 'fwd') s = { x: s.x, z: s.z + dir * FIXED.run };
    const line = offsideLine(w, you.team) - 0.6;
    if (s.z * dir > line && s.z * dir > 0) s = { x: s.x, z: line * dir };
  }
  return s;
}
