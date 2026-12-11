// The man on the ball in plain football: pass, switch, carry (docs/notes-teamplay.md). Pure. Called by
// rules/brawl/ai.js carry on each decision, after shooting, the hero's pass to you and team.js onBall.
//   - Pressed (a man within 3.5 m in front of him): play it to the best open option, sideways and back
//     included, nearly always. Real teams turn it over when the carrier has nobody free beside him.
//   - The ball side crowded and a man wide on the far side free: switch it.
//   - Room ahead: carry it (returns false and he dribbles on).
//   - A man in front but not on him: pass forward to someone open, else keep it moving sideways or back
//     (more of that for a patient side or one with a man more), else carry.
//   - Passes misjudge offside: by `slack` m, and a through ball by anything up to `misread` m (a runner who
//     went too early is caught).
import { dirOf } from './world.js';
import { tactics, menDown } from './shape.js';
import { offsideLine } from './offside.js';
import { isUp } from './hits.js';
import { laneBlocked } from './kicks.js';

export const DECIDE = {
  pressed: 3.5, room: 9, cone: 0.5,
  passPressed: 0.88, passForward: 0.62, recycle: 0.35, switchP: 0.45, crowd: 3, crowdR: 15, farOpen: 7,
  minOpen: 3, slack: 2.2, misread: 2.4, final: 30, through: 0.3, space: 14, yard: 2,
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Each teammate as a pass: how open he is, how far, how far forward (+ toward their goal), lane, offside.
function options(w, p) {
  const dir = dirOf(w, p.team), line = offsideLine(w, p.team) + DECIDE.slack;
  const foes = w.players.filter(o => o.team !== p.team && isUp(o));
  return w.players.filter(q => q.team === p.team && q !== p && isUp(q) && q.state !== 'off').map(q => {
    const d = dist(p, q), open = Math.min(10, ...foes.map(o => Math.hypot(o.x - q.x, o.z - q.z)));
    return { q, d, open, fwd: (q.z - p.z) * dir, lane: laneBlocked(w, p, q), off: q.z * dir > line && q.z * dir > 0 };
  }).filter(o => o.d > 4 && o.d < 50 && !o.off && !(o.q.line === 'gk' && o.fwd > -5));
}

const pick = (opts, score) => opts.reduce((b, o) => { const s = score(o); return s > b.s ? { o, s } : b; }, { o: null, s: -1e9 }).o;

// Returns true if he played the ball.
export function decide(w, p, ev, rnd, give) {
  const dir = dirOf(w, p.team), T = tactics(w, p.team), more = Math.max(0, -menDown(w, p.team)), fewer = Math.max(0, menDown(w, p.team));
  const patient = Math.max(0, -T.tempo) + more, direct = Math.max(0, T.tempo) + fewer;
  const foes = w.players.filter(o => o.team !== p.team && isUp(o) && o.line !== 'gk');
  const s = Math.hypot(p.vx, p.vz), hx = s > 0.5 ? p.vx / s : 0, hz = s > 0.5 ? p.vz / s : dir;
  const ahead = foes.filter(o => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; return (dx * hx + dz * hz) / d > DECIDE.cone; });
  const near = Math.min(99, ...ahead.map(o => dist(o, p)));
  const opts = options(w, p), open = opts.filter(o => o.open > DECIDE.minOpen && !o.lane);
  const go = o => { give(w, p, o.q, ev, rnd); return true; };
  // pressed: get rid of it to the best free man, in any direction but well back
  if (near < DECIDE.pressed && rnd() < DECIDE.passPressed) {
    const o = pick(open.filter(x => x.fwd > -25), x => x.open * 0.6 + x.fwd * 0.08 - x.d * 0.04);
    if (o) return go(o);
  }
  // switch: crowded where the ball is, someone wide and free on the other side
  const crowd = foes.filter(o => dist(o, p) < DECIDE.crowdR).length;
  if (crowd >= DECIDE.crowd && rnd() < DECIDE.switchP * (1 + 0.5 * more)) {
    const o = pick(opts.filter(x => Math.sign(x.q.x) !== Math.sign(p.x || 1) && Math.abs(x.q.x) > w.W * 0.4 && x.open > DECIDE.farOpen), x => x.open + x.fwd * 0.05);
    if (o) return go(o);
  }
  // a forward bursting in behind (rules/brawl/support.js): the through ball, judged by eye (can be offside)
  if (near > 2 && rnd() < DECIDE.through + 0.15 * direct) {
    const line = offsideLine(w, p.team) + rnd() * DECIDE.misread;
    const r = w.players.filter(q => q.team === p.team && q !== p && isUp(q) && q.line === 'fwd' && q.vz * dir > 3 && q.z * dir <= line && (q.z - p.z) * dir > 6 && dist(p, q) < 42
        && (w.L - q.z * dir) > DECIDE.space && Math.min(...foes.map(o => dist(o, q))) > DECIDE.yard)
      .sort((a, b) => b.z * dir - a.z * dir)[0];
    if (r) { give(w, p, r, ev, rnd); ev.push({ type: 'through', id: p.id, to: r.id }); return true; }
  }
  // room ahead: carry it
  if (near > DECIDE.room) return false;
  // near their goal: no recycling back; into the box or go at him (and the shot is ai.js's)
  const toGoal = Math.hypot(p.x, dir * w.L - p.z);
  if (toGoal < DECIDE.final) {
    if (rnd() < 0.4) { const o = pick(open.filter(x => x.fwd > 0 || Math.hypot(x.q.x, dir * w.L - x.q.z) < toGoal - 3), x => x.open * 0.5 - Math.hypot(x.q.x, dir * w.L - x.q.z) * 0.15); if (o) return go(o); }
    return false;
  }
  // a man in front: forward to someone free, else keep it moving, else go at him
  if (rnd() < DECIDE.passForward + 0.15 * direct) {
    const o = pick(open.filter(x => x.fwd > 5), x => x.open * 0.5 + x.fwd * (0.06 + 0.04 * direct) - x.d * 0.02);
    if (o) return go(o);
  }
  if (rnd() < DECIDE.recycle + 0.2 * patient) {
    const o = pick(open.filter(x => x.fwd > -18 && x.d < 25), x => x.open * 0.7 - x.d * 0.05 + x.fwd * 0.03);
    if (o) return go(o);
  }
  return false;
}
