// Attacking off the ball (docs/notes-teamplay.md). Pure. Called by rules/brawl/team.js.
//   - Support: the man on the ball should have 2 to 3 options with nobody of theirs within 2 m of them: one
//     either side of him 8 to 12 m off, one behind him, one ahead between the lines. Real passes are about half
//     short (8 m on average) and most of the rest 15 to 30 m. The three nearest free teammates take the best of
//     those spots (open, a clear lane, not far from where they are), re-chosen every 0.4 s, sticky.
//   - Rest defence: the two deepest outfielders don't come to support unless the ball is in his own third.
//   - Forwards: a striker comes short when the man on the ball is pressed, waits on the last man's shoulder,
//     and runs in behind when he has time to play it. The run in behind is where offsides come from.
import { dirOf } from './world.js';
import { ballDepth, roleOf } from './shape.js';
import { offsideLine } from './offside.js';
import { isUp } from './hits.js';
import { laneBlocked } from './kicks.js';

export const SUPPORT = {
  every: 0.4, men: 3, keep: 1.2,
  // spots around the man on the ball: [angle off his attack direction (rad), m]
  spots: [[1.45, 10], [-1.45, 10], [2.5, 11], [-2.5, 11], [Math.PI, 11], [0.55, 16], [-0.55, 16], [0, 18]],
  run: { period: 4, share: 0.55, pressed: 3, checkBy: 8, beyond: 4, drift: 0.6, stray: 2.2, lead: 0.5 },
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const up = p => isUp(p) && p.line !== 'gk' && p.state !== 'off';

const openAt = (w, team, s) => Math.min(8, ...w.players.filter(o => o.team !== team && isUp(o)).map(o => Math.hypot(o.x - s.x, o.z - s.z)));

// Chooses who supports the man on the ball and where. busy: ids already given something else to do.
export function supportPlan(w, car, busy, dt) {
  const B = w.brain, team = car.team, dir = dirOf(w, team);
  B.sup = B.sup || {};
  const plan = B.sup[team] || (B.sup[team] = { t: 0, of: null, at: {} });
  plan.t -= dt;
  if (plan.t > 0 && plan.of === car.id) return plan.at;
  plan.t = SUPPORT.every; plan.of = car.id;
  const mates = w.players.filter(p => p.team === team && up(p) && p !== car && !busy.has(p.id));
  // rest defence: the two deepest stay unless the ball is in his own third
  if (ballDepth(w, team) > 0.33) {
    const deep = [...mates].sort((a, c) => a.z * dir - c.z * dir).slice(0, 2);
    for (const p of deep) mates.splice(mates.indexOf(p), 1);
  }
  const pool = mates.filter(p => !roleOf(p).run || dist(p, car) < 14).sort((a, c) => dist(a, car) - dist(c, car)).slice(0, SUPPORT.men);
  const line = offsideLine(w, team) - 0.8, cand = [];
  for (const [a, r] of SUPPORT.spots) {
    const c = Math.cos(a), s = Math.sin(a);
    let x = car.x + s * r * -dir, z = car.z + c * r * dir;      // (attack direction is +dir in z)
    x = Math.max(-w.W + 2, Math.min(w.W - 2, x));
    if (z * dir > line && z * dir > 0) z = line * dir;
    if (Math.abs(z) > w.L - 2) continue;
    const spot = { x, z };
    cand.push({ spot, open: openAt(w, team, spot), lane: laneBlocked(w, car, spot) ? 1 : 0, fwd: c });
  }
  const at = {}, used = new Set();
  // the nearest first; each takes the best spot left (his old one if it's still about as good)
  for (const p of pool) {
    let best = null, bs = -1e9;
    cand.forEach((c, i) => {
      if (used.has(i)) return;
      let s = c.open * 0.9 - c.lane * 4 - dist(p, c.spot) * 0.18 + c.fwd * 0.6;
      const old = plan.at[p.id];
      if (old && Math.hypot(old.x - c.spot.x, old.z - c.spot.z) < 3) s += SUPPORT.keep;
      if (s > bs) { bs = s; best = i; }
    });
    if (best === null) break;
    used.add(best); at[p.id] = cand[best].spot;
  }
  plan.at = at;
  return at;
}

// A forward's movement with his side on the ball, read off the man on it: he's under pressure, come short and
// help; he has time and faces forward, go in behind (and if the ball doesn't come, sit on the edge of offside
// until it does or he drifts back); otherwise wait on the last man's shoulder. Each forward reads it his own
// way a little (seed), so two strikers don't run together. Returns a spot and whether to sprint.
export function forwardRun(w, p, car) {
  const R = SUPPORT.run, dir = dirOf(w, p.team), line = offsideLine(w, p.team);
  const foes = w.players.filter(o => o.team !== car.team && isUp(o));
  const pressed = foes.some(o => dist(o, car) < R.pressed);
  const s = Math.hypot(car.vx, car.vz), facing = (s > 0.5 ? car.vz / s : car.fz) * dir;
  const turn = ((p.num * 0.37 + w.t / R.period) % 1) < R.share;      // his moment to go (about half the time)
  // one forward comes short to help a pressed man (the one nearer him); the other stays high
  const fwds = w.players.filter(q => q.team === p.team && q.line === 'fwd' && q !== car && isUp(q));
  const nearest = fwds.reduce((b, q) => (!b || dist(q, car) < dist(b, car) ? q : b), null);
  if (pressed && (nearest === p || fwds.length < 2)) {
    const dx = car.x - p.x, dz = car.z - p.z, l = Math.hypot(dx, dz) || 1, k = Math.max(0, Math.min(R.checkBy, l - 7));
    return { x: p.x + dx / l * k, z: p.z + dz / l * k, sprint: false, why: 'check' };
  }
  if (facing > 0.3 && turn) return { x: p.x * 0.85, z: (line + R.beyond) * dir, sprint: true, why: 'burst' };
  // on the shoulder he drifts a metre or two either side of the line (strikers stray, the line steps up on
  // them): passes played to him then are where most offsides come from
  // (the line moves, so he aims a touch past it and trails it to about level)
  const at = line + R.lead + Math.sin(w.t * R.drift + p.num * 1.7) * R.stray;
  return { x: p.x, z: at * dir, sprint: Math.abs(p.z * dir - at) > 3, why: 'shoulder' };
}
