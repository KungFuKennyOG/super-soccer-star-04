// 11 v 11 in VR: you are one man for the whole match (Kenny: "one fixed player", like FIFA's Be a Pro).
// The sim never switches you to whoever has the ball; your teammates play the rest. You call for it (a raised
// hand, or the pass button without the ball) and the man on it gives it to you if he can. Pure.
//   createBrawl({ n: 11, fixed: 9 })   you are home slot 9 for the whole match
import { isUp } from './hits.js';
import { passTo } from './kicks.js';
import { dirOf, ownLine } from './world.js';
import { shapeSpot, roleOf } from './shape.js';
import { offBall } from './team.js';
import { offsideLine } from './offside.js';
import { positionsFor } from './formations.js';
import { HERO } from './hero.js';

export const FIXED = {
  callFor: 1.8,       // s a call stays live
  near: 5,            // m: closer than this he just plays on (you're right there)
  far: 50,            // m: further than this he can't reach you
  run: 6,             // m a forward's guide spot leads the shape when his side has the ball
};

// The positions you can pick are your formation's outfield slots (rules/brawl/formations.js positionsFor).
export { positionsFor } from './formations.js';
export const positionOf = (key, slot) => { const ps = positionsFor(key); return ps.find(p => p.slot === slot) || ps.find(p => p.role === 'st') || ps[ps.length - 1]; };

// Make home slot `slot` yours for the match. The keeper isn't yours to play: that falls back to a striker.
export function fixPlayer(w, slot) {
  const home = w.players.filter(p => p.team === 'home');
  let p = home.find(q => q.slot === slot && q.line !== 'gk');
  if (!p) p = home.find(q => q.pos === 'st') || home.filter(q => q.line !== 'gk').pop();
  w.fixed = p.id; w.ctrl = w.fixed; w.callT = 0;
  return p;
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
  if (d < FIXED.near || d > (w.hero ? HERO.callFar : FIXED.far)) return false;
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
  // what a teammate in your role would do now (fill the box, overlap, mark), else your spot in the shape
  const ob = offBall(w, you);
  if (ob && ob.why !== 'give' && ob.why !== 'cover') return { x: ob.x, z: ob.z, why: ob.why };
  let s = shapeSpot(w, you);
  const dir = dirOf(w, you.team), car = w.owner && w.byId[w.owner];
  // hero mode: a forward stays up for the ball out when they have it (40% of the way up, not 30%)
  if (w.hero && roleOf(you).run && !(car && car.team === you.team)) { const d = (s.z - ownLine(w, you.team)) * dir; if (d < 0.4 * 2 * w.L) s = { x: s.x, z: ownLine(w, you.team) + dir * 0.4 * 2 * w.L }; }
  if (car && car.team === you.team) {
    if (roleOf(you).run) s = { x: s.x, z: s.z + dir * FIXED.run };
    // hero mode: a forward waits on the last man's shoulder, for the ball in behind (rules/brawl/hero.js)
    if (w.hero && roleOf(you).run) s = { x: s.x, z: dir * Math.max(offsideLine(w, you.team) - 1, s.z * dir) };
    const line = offsideLine(w, you.team) - 0.6;
    if (s.z * dir > line && s.z * dir > 0) s = { x: s.x, z: line * dir };
  }
  return s;
}
