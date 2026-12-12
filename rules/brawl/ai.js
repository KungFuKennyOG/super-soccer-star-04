// The brawl's AI: what every man on the pitch who isn't yours does. Pure.
// The side on the ball keeps its shape pushed up, the man on it dribbles at goal, passes when pressed and
// shoots when he sees it; the other side presses the ball with its nearest two, who go in hard, and
// everyone else slides across with the ball. A loose ball is chased by the nearest man of each side.
import { BRAIN, RUN, HIT, FOUL, CHAOS } from './tuning.js';
import { spendOnSuper } from './chaos.js';
import { inBox } from './fouls.js';
import { offsideLine } from './offside.js';
import { dirOf } from './world.js';
import { shapeSpot, roleOf, tactics } from './shape.js';
import { bestPass, passTo, shoot, shotChance } from './kicks.js';
import { startLunge, isUp } from './hits.js';
import { answerCall } from './fixed.js';
import { lookForYou, isHero, HERO } from './hero.js';
import { planTeam, offBall, onBall, runSpeed } from './team.js';
import { pressSpot, triggered } from './press.js';
import { decide } from './decide.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Who chases what this step, who marks whom, who covers for you: rules/brawl/team.js.
export const plan = (w, dt = 1 / 60) => planTeam(w, dt);

// What p wants to do this step: { x, z } a velocity (m/s), plus actions done straight on the world.
export function think(w, p, dt, ev, rnd = Math.random) {
  const b = w.ball, dir = dirOf(w, p.team), jobs = w.brain.jobs[p.team] || [];
  const car = w.owner ? w.byId[w.owner] : null;
  if (car === p) return carry(w, p, dt, ev, rnd);
  // chasing the ball or pressing the man on it
  if (jobs.includes(p.id)) {
    if (!car) {
      const lead = Math.min(0.6, dist(p, b) / 14), t = { x: b.x + b.vx * lead, z: b.z + b.vz * lead };
      return toward(p, t, RUN.sprint, true);
    }
    const d = dist(p, car);
    // in range: go in (a big one if he's in the mood), from goal-side if there's time
    // (in plain football a defender in his own box is careful: fewer tackles, almost no slides; a man
    // facing his own goal or taking his first touch is easier to go in on: rules/brawl/press.js)
    const care = (!w.brawl && inBox(w, p.team, car.x, car.z) ? FOUL.boxCare : 1) * (isHero(w, car) ? HERO.lungeOnYou : 1)
      * (w.brawl ? 1 : (triggered(w, car) ? BRAIN.onTrigger : 1) * (jobs[0] === p.id ? 1 : BRAIN.second));
    if (d < BRAIN.tackleAt && p.cool <= 0 && rnd() < dt * (w.brawl ? BRAIN.lungeRate : BRAIN.lungeCalm) * care) {
      const big = rnd() < (w.brawl ? BRAIN.aggro : 0.2 * care);        // (in plain football a big one is a slide)
      startLunge(p, { x: car.x + car.vx * 0.12 - p.x, z: car.z + car.vz * 0.12 - p.z }, big);
      return { x: p.vx, z: p.vz, sprint: big };
    }
    // plain football: the first man gets goal-side and shows him outside; a second comes at him from his side
    if (!w.brawl) {
      const t = jobs[0] === p.id ? pressSpot(w, p.team, car) : { x: car.x + car.vx * 0.3 + (p.x > car.x ? 1.2 : -1.2), z: car.z + car.vz * 0.3 };
      return toward(p, t, RUN.sprint, d > 3);
    }
    const t = { x: car.x + car.vx * 0.3, z: car.z + car.vz * 0.3 - dir * (d > 6 ? 1.5 : 0) };
    return toward(p, t, RUN.sprint, true);
  }
  // an off-the-ball hit now and then: a man of the other side right next to you is fair game
  if (w.brawl && p.cool <= 0 && rnd() < dt * 0.25 * w.chaos) {
    const v = w.players.find(o => o.team !== p.team && isUp(o) && o.line !== 'gk' && dist(o, p) < 1.8);
    if (v) { startLunge(p, { x: v.x - p.x, z: v.z - p.z }, rnd() < 0.3); ev.push({ type: 'cheap', id: p.id, on: v.id }); return { x: p.vx, z: p.vz }; }
  }
  // a run he's been sent on, a one-two, covering for you, marking, an overlap (rules/brawl/team.js)
  const ob = offBall(w, p);
  if (ob) {
    if (w.brawl || ob.sprint) return toward(p, ob, runSpeed(dist(p, ob), ob.sprint), ob.sprint);
    // (a forward keeping level with their line has to move when it does)
    const keep = ob.why === 'shoulder' || ob.why === 'check';
    return toward(p, ob, keep || dist(p, ob) > RUN.real.far / 2 ? RUN.real.run : RUN.real.jog, false, keep ? 1.5 : RUN.real.ease * 1.5);
  }
  // in shape (a forward on his side's ball runs in rules/brawl/support.js; in the brawl as before)
  let s = shapeSpot(w, p);
  if (w.brawl && car && car.team === p.team && roleOf(p).run) s = { x: s.x, z: s.z + dir * 6 };
  // stay onside: never further up than the second-last man of theirs (or the ball)
  if (car && car.team === p.team) { const line = offsideLine(w, p.team) - 0.6; if (s.z * dir > line && s.z * dir > 0) s = { x: s.x, z: line * dir }; }
  // (plain football: he walks or jogs back into shape, quicker the further off it he is)
  if (w.brawl) return toward(p, s, dist(p, s) > 8 ? RUN.run : RUN.jog, false);
  return toward(p, s, dist(p, s) > RUN.real.far ? RUN.real.run : RUN.real.jog, false, RUN.real.ease);
}

// The man on the ball.
function carry(w, p, dt, ev, rnd) {
  const dir = dirOf(w, p.team), gz = dir * w.L;
  p.think -= dt;
  if (p.think <= 0.15 && answerCall(w, p, ev)) return { x: p.vx, z: p.vz };      // you called for it (rules/brawl/fixed.js)
  const foes = w.players.filter(o => o.team !== p.team && isUp(o));
  // the nearest man in front of him (one behind him isn't stopping him going forward)
  const near = foes.reduce((m, o) => ((o.z - p.z) * dir > -0.8 ? Math.min(m, dist(o, p)) : m), 99);
  if (p.think <= 0) {
    p.think = BRAIN.think * (0.7 + 0.6 * rnd());
    const ch = shotChance(w, p);
    if (ch > 0.42 || (ch > 0.2 && rnd() < 0.25) || (!w.brawl && ch > BRAIN.shootFar && rnd() < BRAIN.shootFarP)) {
      const gk = w.players.find(o => o.team !== p.team && o.line === 'gk');
      const aim = (gk && gk.x > 0 ? -1 : 1) * (rnd() * 1.2 - 0.25);      // mostly away from the keeper, now and then at him
      // with a favour in hand, sometimes it goes on a super shot
      const sup = w.brawl && rnd() < CHAOS.aiSuper && spendOnSuper(w, p.team);
      shoot(w, p, sup ? 1 : 0.45 + rnd() * 0.55, aim, ev, 0, undefined, sup);
      return { x: p.vx, z: p.vz };
    }
    // hero mode: open and ahead, you're who he looks for (rules/brawl/hero.js)
    if (lookForYou(w, p, rnd)) { give(w, p, w.byId[w.fixed], ev, rnd); return { x: p.vx, z: p.vz }; }
    // a cross, a one-two, a runner, a direct ball (rules/brawl/team.js)
    if (!w.brawl && onBall(w, p, ev, rnd, near < BRAIN.pressured)) return { x: p.vx, z: p.vz };
    // plain football: pass, switch or carry (rules/brawl/decide.js)
    if (!w.brawl) { if (decide(w, p, ev, rnd, give)) return { x: p.vx, z: p.vz }; }
    const T = tactics(w, p.team), patient = Math.max(0, -T.tempo);
    if (w.brawl && near < BRAIN.pressured) {
      const r = rnd();
      if (r < 0.55 + 0.2 * patient) { const q = bestPass(w, p); if (q && (q.z - p.z) * dir > -4 - 8 * patient) { give(w, p, q, ev, rnd); return { x: p.vx, z: p.vz }; } }
      if (r > 0.85) p.barge = true;              // straight through him
    } else if (w.brawl && rnd() < BRAIN.passLook * BRAIN.think * (1 + 0.5 * T.tempo)) {
      const q = bestPass(w, p);
      if (q && (q.z - p.z) * dir > 9 - 3 * T.tempo && (gz - q.z) * dir > 8) { give(w, p, q, ev, rnd); return { x: p.vx, z: p.vz }; }
    }
  }
  // dribble at goal, bending away from the nearest man in front; a wide man out wide goes down the line to
  // cross it (rules/brawl/team.js onBall)
  const wideMan = roleOf(p).wide > 1.1 && Math.abs(p.x) > w.W * 0.4 && (gz - p.z) * dir > 10;
  let tx = wideMan ? Math.sign(p.x) * (w.W - 4) - p.x : 0 - p.x * 0.3, tz = gz - p.z;
  const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
  for (const o of foes) {
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
    if (d > 7 || dx * tx + dz * tz < 0) continue;
    const k = (7 - d) / 7, sx = -tz, sz = tx, side = dx * sx + dz * sz > 0 ? -1 : 1;
    tx += sx * side * k * 1.2; tz += sz * side * k * 1.2;
  }
  const m = Math.hypot(tx, tz) || 1, sprint = near > 2.5;
  const sp = sprint ? RUN.dribbleSprint : RUN.dribble;
  return { x: tx / m * sp, z: tz / m * sp, sprint };
}

// A pass, and half the time he goes for the return (a one-two: rules/brawl/team.js).
function give(w, p, q, ev, rnd) {
  passTo(w, p, q, ev);
  if (!w.brawl && rnd() < 0.5) w.give = { from: p.id, to: q.id, t: 0 };
}

// A velocity toward t, easing in as he arrives.
export function toward(p, t, top, sprint, ease = 2.2) {
  const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
  if (d < 0.25) return { x: 0, z: 0 };
  const sp = Math.min(top, d * ease);
  return { x: dx / d * sp, z: dz / d * sp, sprint: sprint && sp > RUN.run * 0.9 };
}

export const LUNGE_RANGE = HIT.reach + HIT.lunge * HIT.t;
