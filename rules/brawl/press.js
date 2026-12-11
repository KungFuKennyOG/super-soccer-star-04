// Defending as a unit (docs/notes-teamplay.md). Pure. Called by rules/brawl/team.js planTeam once a step.
//   - One first defender presses the man on the ball, from goal-side, showing him outside. A second joins on
//     a pressing trigger (he's facing his own goal, it's just come back to him, he's taking his first touch,
//     he's on the touchline) or when a high-pressing side has him deep in his own half.
//   - The next man covers: 6 m behind the presser, between the ball and goal.
//   - The back line steps up as a unit on a trigger or a back pass (further with the offside trap), and drops
//     off when the man on the ball has time, faces forward and is running at it (w.brain.step, read by
//     rules/brawl/shape.js). That is what catches forwards offside.
//   - Losing the ball: the 1 to 3 nearest go straight back at it for up to 5 s (counter-press; it works about
//     a third of the time in the Bundesliga), everyone else drops into the block.
//   - A side down to 10 presses with one man and counter-presses with one; it is in rules/brawl/shape.js
//     deeper and narrower.
import { dirOf, ownLine } from './world.js';
import { tactics, ballDepth, menDown } from './shape.js';
import { isUp } from './hits.js';

export const PRESS = {
  trigger: { back: 1.2, touch: 0.4, facing: -0.3, line: 6 },    // s after a back pass / a first touch; facing: dot with his attack; m from the touchline
  cover: 6,                     // m behind the presser
  step: { up: 6, trap: 9, drop: -5, rate: 7, free: 5 },          // m; m/s it moves; "free": nobody of ours within this of the carrier
  cp: { t: 5, r: 20, n: [1, 2, 3] },                             // counter-press: s, m from the loss, men by press tactic
  deep: 0.3,                    // a high press adds a man when the ball is this deep in their half (share from their goal)
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const up = p => isUp(p) && p.line !== 'gk' && p.state !== 'off';
const other = t => (t === 'home' ? 'away' : 'home');

// Keeps track of who had it, when it changed hands, back passes and first touches. Call first, once a step.
export function watchBall(w, dt) {
  const B = w.brain, car = w.owner && w.byId[w.owner];
  if (!B.cp) B.cp = null;
  if (B.cp && ((B.cp.t += dt) > PRESS.cp.t || (car && car.team === B.cp.team))) B.cp = null;
  if (B.back && (B.back.t += dt) > PRESS.trigger.back) B.back = null;
  B.recvT = (B.recvT || 0) + dt;
  if (car && car.id !== B.lastOwner) {
    const prev = B.lastOwner && w.byId[B.lastOwner];
    if (prev && prev.team !== car.team && car.line !== 'gk' && w.phase === 'play') B.cp = { team: prev.team, t: 0, x: car.x, z: car.z };
    B.lastOwner = car.id; B.recvT = 0;
  }
  // a pass played back toward the passer's own goal
  if (w.pass && w.pass !== B.passSeen) {
    B.passSeen = w.pass;
    const f = w.byId[w.pass.from], t = w.byId[w.pass.to];
    if (f && t && (t.z - f.z) * dirOf(w, f.team) < -3) B.back = { team: f.team, t: 0 };
  }
}

// Is the man on the ball one to go after?
export function triggered(w, car) {
  const B = w.brain, T = PRESS.trigger, d = dirOf(w, car.team);
  const s = Math.hypot(car.vx, car.vz), fz = s > 0.5 ? car.vz / s : car.fz;
  return (fz * d < T.facing) || (B.back && B.back.team === car.team) || B.recvT < T.touch || Math.abs(car.x) > w.W - T.line;
}

// Who presses, who covers, where the line goes. men: this side's men who can be given jobs, sorted nearest
// the ball first. Returns { press: [ids], cover: id | null }.
export function defend(w, team, car, men, dt) {
  const B = w.brain, T = tactics(w, team), down = menDown(w, team) > 0;
  B.step = B.step || { home: 0, away: 0 };
  const trig = triggered(w, car);
  let n = 1 + (trig ? 1 : 0);
  if (T.press > 0 && ballDepth(w, car.team) < PRESS.deep) n++;
  if (T.press < 0 && !trig) n = 1;
  // counter-press: just lost it, close to where it went
  const cp = B.cp && B.cp.team === team && Math.hypot(car.x - B.cp.x, car.z - B.cp.z) < PRESS.cp.r;
  if (cp) n = Math.max(n, PRESS.cp.n[Math.round(T.press) + 1]);
  if (down) n = Math.min(n, 2);
  n = Math.min(n, 3, men.length);
  const press = men.slice(0, n).map(p => p.id);
  // cover: the next man who isn't a forward, put between the ball and goal behind the presser
  const cov = men.slice(n).find(p => p.line !== 'fwd');
  // the line
  const near = w.players.some(o => o.team === team && up(o) && dist(o, car) < PRESS.step.free);
  const d = dirOf(w, car.team), s = Math.hypot(car.vx, car.vz), fz = s > 0.5 ? car.vz / s : car.fz;
  let want = 0;
  if (trig || (B.back && B.back.team === car.team)) want = T.trap && B.back && B.back.team === car.team ? PRESS.step.trap : PRESS.step.up;
  else if (!near && fz * d > 0.5 && s > 2) want = PRESS.step.drop;
  if (down) want = Math.min(want, 0);
  const st = B.step[team], k = PRESS.step.rate * dt;
  B.step[team] = st + Math.max(-k, Math.min(k, want - st));
  return { press, cover: cov ? cov.id : null };
}

// Where the cover man stands: between the ball and his goal, PRESS.cover behind it.
export function coverSpot(w, team, car) {
  const gz = ownLine(w, team), dx = 0 - car.x, dz = gz - car.z, l = Math.hypot(dx, dz) || 1;
  return { x: car.x + dx / l * PRESS.cover, z: car.z + dz / l * PRESS.cover };
}

// The first defender's spot: goal-side of the man on the ball, a little inside him so he's shown outside.
export function pressSpot(w, team, car, gap = 1.6) {
  const gz = ownLine(w, team), tx = car.x * 0.6, dx = tx - car.x, dz = gz - car.z, l = Math.hypot(dx, dz) || 1;
  return { x: car.x + car.vx * 0.25 + dx / l * gap, z: car.z + car.vz * 0.25 + dz / l * gap };
}

export const resetStep = w => { if (w.brain && w.brain.step) w.brain.step = { home: 0, away: 0 }; };
export { other };
