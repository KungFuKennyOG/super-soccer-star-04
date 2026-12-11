// The 11 v 11's team play, on top of each man's spot in the shape (rules/brawl/shape.js). Pure.
//   planTeam   once a step: who presses (by the press tactic and where the ball is), who marks whom near
//              his own box (goal-side, sticky), and who covers your position when you've left it (VR game)
//   offBall    what a man without the ball does instead of holding his spot: a run you sent him on, the
//              second half of a one-two, marking, an overlap, covering for you; null = hold his spot
//   onBall     what the man on the ball does instead of dribbling on: a cross from wide, giving it back on a
//              one-two, finding a runner, a direct ball (tempo); null = the usual (rules/brawl/ai.js carry)
import { BRAIN, RUN } from './tuning.js';
import { dirOf, ownLine } from './world.js';
import { shapeSpot, roleOf, tactics, ballDepth, lineDepth } from './shape.js';
import { offsideLine } from './offside.js';
import { isUp } from './hits.js';
import { passTo, laneBlocked, crossTo } from './kicks.js';
import { watchBall, defend, coverSpot } from './press.js';
import { supportPlan, forwardRun } from './support.js';

export const TEAM = {
  press: { low: [1, 1, 2], normal: [1, 2, 2], high: [2, 2, 3] },    // pressers with the ball in their half / our half / our third
  markFrom: 32,         // m from our goal: attackers inside it get marked
  markGap: 1.6,         // m goal-side of him
  markKeep: 1.6,        // a marker keeps his man unless another defender is this much nearer (x)
  cover: 12,            // m: you this far off your spot with the other side on the ball, a teammate covers it
  overlap: { ahead: 24, side: 0.35 },   // the wide man on the ball within this many m ahead, on his side of the pitch (share of W)
  give: 2.6,            // s a one-two stays on
  cross: { wide: 0.4, from: 32, box: 18 },    // crossing: out wider than this share of W, within `from` m of their line, someone inside `box` m
  order: 4,             // s a run you send a man on lasts
  attack: 0.6,          // the ball this far up (share), the side fills the box
  holdLine: 32,         // m: the ball further than this from our goal, a marking defender holds the line
};

// Where each role goes when his side has the ball in the final third: [x (toward the ball's side +), m from
// their goal line]. Strikers to the posts, the far winger to the back post, the 10 to the spot, mids to the edge.
const BOX = { st: [[3.5, 7], [-4, 9]], w: [[-7, 9]], am: [[0, 13]], cm: [[7, 19], [-7, 19]], wm: [[-9, 11]] };

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const up = p => isUp(p) && p.line !== 'gk' && p.state !== 'off';
const human = (w, p) => !!w.fixed && p.id === w.fixed && !w.autoYou;

export function planTeam(w, dt) {
  const b = w.ball, car = w.owner ? w.byId[w.owner] : null, jobs = {}, marks = w.brain.marks || {};
  for (const id in w.orders) if ((w.orders[id].t -= dt) <= 0) delete w.orders[id];
  if (w.give && (w.give.t += dt) > TEAM.give) w.give = null;
  watchBall(w, dt);
  const cov = {};
  for (const team of ['home', 'away']) {
    const men = w.players.filter(p => p.team === team && up(p) && !human(w, p) && !w.orders[p.id]);
    const at = car ? car : { x: b.x + b.vx * 0.35, z: b.z + b.vz * 0.35 };
    men.sort((a, c) => dist(a, at) - dist(c, at));
    if (!car) {
      const to = w.pass && w.byId[w.pass.to];
      jobs[team] = to && to.team === team ? (human(w, to) ? [] : [to.id]) : men.slice(0, 1).map(p => p.id);
    } else if (car.team !== team) {
      // one presses, a second on a trigger, the next covers, the line steps (rules/brawl/press.js)
      const d = defend(w, team, car, men, dt);
      jobs[team] = w.brawl ? men.slice(0, Math.max(d.press.length, BRAIN.press)).map(p => p.id) : d.press;
      cov[team] = d.cover;
    } else jobs[team] = [];
    // marking: their men near our goal, picked up goal-side by our markers (not the pressers), sticky
    const keep = {};
    if (car && car.team !== team) {
      const gx = 0, gz = ownLine(w, team);
      const danger = w.players.filter(o => o.team !== team && up(o) && o !== car && Math.hypot(o.x - gx, o.z - gz) < TEAM.markFrom)
        .sort((a, c) => Math.hypot(a.x - gx, a.z - gz) - Math.hypot(c.x - gx, c.z - gz));
      const free = men.filter(p => roleOf(p).mark && !jobs[team].includes(p.id) && p.id !== cov[team]);
      for (const o of danger) {
        if (!free.length) break;
        const was = free.find(p => marks[p.id] === o.id);
        free.sort((a, c) => dist(a, o) - dist(c, o));
        const m = was && dist(was, o) < dist(free[0], o) * TEAM.markKeep + 2 ? was : free[0];
        keep[m.id] = o.id; free.splice(free.indexOf(m), 1);
      }
    }
    for (const id in marks) if (w.byId[id].team === team) delete marks[id];
    Object.assign(marks, keep);
  }
  w.brain.jobs = jobs; w.brain.marks = marks; w.brain.cov = cov;
  // the side on the ball: who supports the man on it (rules/brawl/support.js)
  w.brain.sup = w.brain.sup || {};
  if (car && car.line !== 'gk') {
    const busy = new Set([...Object.keys(w.orders), w.give ? w.give.from : null, w.fixed && !w.autoYou ? w.fixed : null].filter(Boolean));
    w.brain.supAt = supportPlan(w, car, busy, dt);
  } else w.brain.supAt = {};
  // your man (VR): a marking role with them on the ball near our goal gets the nearest dangerous one nobody
  // has picked up, for your ring on the grass
  w.brain.yours = null;
  const me = w.fixed && w.byId[w.fixed];
  if (me && up(me) && car && car.team !== me.team && roleOf(me).mark) {
    const taken = new Set(Object.values(marks)), gz = ownLine(w, me.team);
    const o = w.players.filter(q => q.team !== me.team && up(q) && q !== car && !taken.has(q.id) && Math.hypot(q.x, q.z - gz) < TEAM.markFrom && dist(q, me) < 20)
      .sort((a, c) => dist(a, me) - dist(c, me))[0];
    if (o) w.brain.yours = o.id;
  }
  // covering for you: you've gone walkabout with them on the ball; the nearest teammate whose own spot is near
  // yours fills in
  w.brain.cover = null;
  const you = w.fixed && w.byId[w.fixed];
  if (you && up(you) && car && car.team !== you.team) {
    const s = shapeSpot(w, you);
    if (dist(you, s) > TEAM.cover) {
      const busy = new Set([...(jobs[you.team] || []), ...Object.keys(marks)]);
      const c = w.players.filter(p => p.team === you.team && up(p) && p !== you && !busy.has(p.id) && dist(shapeSpot(w, p), s) < 24)
        .sort((a, c2) => dist(a, s) - dist(c2, s))[0];
      if (c) w.brain.cover = { id: c.id, x: s.x, z: s.z };
    }
  }
}

// An off-the-ball move for p this step, or null. → { x, z, sprint, why }
export function offBall(w, p) {
  const dir = dirOf(w, p.team), car = w.owner ? w.byId[w.owner] : null, has = car && car.team === p.team;
  const onside = t => { if (!has) return t; const line = offsideLine(w, p.team) - 0.6; return t.z * dir > line && t.z * dir > 0 ? { x: t.x, z: line * dir } : t; };
  // a run you sent him on (VR: point and send)
  const o = w.orders[p.id];
  if (o) return { ...onside({ x: o.x, z: o.z }), sprint: dist(p, o) > 3, why: 'order' };
  // the one-two: he gave it and goes, into the space beyond the man who has it now
  if (w.give && w.give.from === p.id && has) {
    const to = w.byId[w.give.to];
    return { ...onside({ x: p.x + (to ? (to.x - p.x) * 0.3 : 0), z: p.z + dir * 10 }), sprint: true, why: 'give' };
  }
  // covering your spot
  if (w.brain.cover && w.brain.cover.id === p.id) return { x: w.brain.cover.x, z: w.brain.cover.z, sprint: dist(p, w.brain.cover) > 6, why: 'cover' };
  // covering behind the presser (rules/brawl/press.js)
  if (!has && car && w.brain.cov && w.brain.cov[p.team] === p.id) { const c = coverSpot(w, p.team, car); return { ...c, sprint: dist(p, c) > 6, why: 'cover2' }; }
  // marking: goal-side of his man
  const mid = (w.brain.marks && w.brain.marks[p.id]) || (p.id === w.fixed ? w.brain.yours : null), mk = mid && w.byId[mid];
  if (mk && !has) {
    const gz = ownLine(w, p.team), dx = 0 - mk.x, dz = gz - mk.z, l = Math.hypot(dx, dz) || 1;
    let z = mk.z + dz / l * 1.6;
    // a defender holds the line rather than follow his man past it, until the ball is near goal: that's
    // what leaves a forward who went too early offside (depths in m from his own goal)
    const D = lineDepth(w, p.team);
    if (p.line === 'def' && (w.ball.z - gz) * dir > TEAM.holdLine && (z - gz) * dir < D) z = gz + dir * D;
    return { x: mk.x + dx / l * 1.6, z, sprint: dist(p, mk) > 5, why: 'mark' };
  }
  const R = roleOf(p);
  // the overlap: a full back or wing back goes past the wide man on the ball on his side
  if (R.overlap && has && car !== p) {
    const sameSide = Math.sign(car.x || 1) === Math.sign(p.x || 1) && Math.abs(car.x) > w.W * TEAM.overlap.side;
    const ahead = (car.z - p.z) * dir;
    if (sameSide && ahead > 0 && ahead < TEAM.overlap.ahead) {
      return { ...onside({ x: Math.sign(car.x) * (w.W - 3), z: car.z + dir * 9 }), sprint: true, why: 'overlap' };
    }
  }
  // supporting the man on the ball: a short option beside, behind or ahead of him (rules/brawl/support.js)
  const sp = has && car !== p && w.brain.supAt && w.brain.supAt[p.id];
  if (sp) return { ...sp, sprint: dist(p, sp) > 7, why: 'support' };
  // filling the box: the ball high up the pitch with his side, the attackers get in (a wide man on the ball's
  // side stays out wide for the pass or the overlap)
  if (has && car !== p && ballDepth(w, p.team) > TEAM.attack && BOX[p.pos]) {
    const nearSide = Math.sign(p.x || 1) === Math.sign(w.ball.x || 1);
    if (!((p.pos === 'w' || p.pos === 'wm') && nearSide)) {
      const spots = BOX[p.pos], mates = w.players.filter(q => q.team === p.team && q.pos === p.pos && q.line !== 'gk');
      const [sx, d] = spots[Math.min(spots.length - 1, mates.indexOf(p))], side = Math.sign(w.ball.x || 1);
      return { ...onside({ x: sx * side, z: dir * (w.L - d) }), sprint: dist(p, { x: sx * side, z: dir * (w.L - d) }) > 8, why: 'box' };
    }
  }
  // a forward: check, wait on the shoulder, burst in behind (the burst can be offside: that's the point)
  if (R.run && has && car !== p && car.line !== 'gk') return forwardRun(w, p, car);
  return null;
}

// Something better than dribbling on for the man on the ball, or null. Done straight on the world (a pass
// or a cross); returns true if it played the ball.
export function onBall(w, p, ev, rnd, pressured) {
  const dir = dirOf(w, p.team), gz = dir * w.L, T = tactics(w, p.team);
  const mates = w.players.filter(q => q.team === p.team && q !== p && up(q));
  const onsideNow = q => q.z * dir <= offsideLine(w, p.team) + 0.05 || q.z * dir <= 0;
  // a one-two: he was given it and the man who gave it has gone on: back to him (once he's level or beyond)
  if (w.give && w.give.to === p.id) {
    const g = w.byId[w.give.from];
    if (g && up(g) && (g.z - p.z) * dir > 2 && onsideNow(g) && !laneBlocked(w, p, g) && (pressured || rnd() < 0.6)) {
      w.give = null; passTo(w, p, g, ev); ev.push({ type: 'onetwo', id: p.id, to: g.id }); return true;
    }
  }
  // a cross from wide near their line, to a man in the box
  if (Math.abs(p.x) > w.W * TEAM.cross.wide && (gz - p.z) * dir < TEAM.cross.from) {
    const box = mates.filter(q => Math.abs(q.x) < 11 && (gz - q.z) * dir < TEAM.cross.box && (gz - q.z) * dir > 3 && onsideNow(q));
    if (box.length && rnd() < 0.9) {
      const q = box.sort((a, c) => Math.abs(a.x) - Math.abs(c.x))[0];
      crossTo(w, p, q, ev); return true;
    }
  }
  // a man sent on a run (VR): find him
  for (const id in w.orders) {
    const q = w.byId[id];
    if (q && q.team === p.team && q !== p && (q.z - p.z) * dir > 4 && onsideNow(q) && !laneBlocked(w, p, q) && rnd() < 0.5) {
      passTo(w, p, q, ev); return true;
    }
  }
  // direct: early balls to a forward running beyond; patient: (nothing here, the usual carry passes short)
  if (T.tempo > 0 && !pressured && rnd() < 0.25) {
    const q = mates.filter(m => m.line === 'fwd' && (m.z - p.z) * dir > 15 && onsideNow(m)).sort((a, c) => (c.z - a.z) * dir)[0];
    if (q) { passTo(w, p, q, ev); return true; }
  }
  return false;
}

// You (VR) send a teammate on a run to a spot; he goes for TEAM.order s and the man on the ball looks for him.
export function sendRun(w, id, spot, ev = []) {
  const q = w.byId[id];
  if (!q || q.team !== 'home' || q.line === 'gk' || q.id === w.fixed || !isUp(q)) return false;
  const x = Math.max(-w.W + 1, Math.min(w.W - 1, spot.x)), z = Math.max(-w.L + 1, Math.min(w.L - 1, spot.z));
  w.orders[id] = { x, z, t: TEAM.order };
  ev.push({ type: 'run', id, x, z });
  return true;
}

// Change one of a side's tactics mid-match (VR: Y cycles your mentality).
export function setTactic(w, team, key, value) {
  if (!w.tactics) return;
  w.tactics[team] = { ...w.tactics[team], [key]: key === 'trap' ? !!value : Math.max(-1, Math.min(1, Math.round(value))) };
}

export const runSpeed = (d, sprint) => (sprint ? RUN.sprint : d > 8 ? RUN.run : RUN.jog);
