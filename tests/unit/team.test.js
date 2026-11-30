// Formations, roles, tactics and team play in the 11 v 11 (rules/brawl/formations.js, shape.js, team.js):
// shapes are sane, tactics move the shape the way they say, the back line moves together, attackers near the
// box get marked goal-side, full backs overlap, the box fills, crosses go in, one-twos come back, a run you
// send a man on is made, and whole matches in every formation play out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, dirOf, ownLine } from '../../rules/brawl/world.js';
import { stepBrawl } from '../../rules/brawl/sim.js';
import { FORMATIONS, FORMATION_KEYS, ROLE, formationFor, tacticsFor, cleanTactics, slotLabel } from '../../rules/brawl/formations.js';
import { shapeSpot, lineDepth } from '../../rules/brawl/shape.js';
import { planTeam, offBall, onBall, sendRun, setTactic, TEAM } from '../../rules/brawl/team.js';
import { rng } from '../../rules/looks.js';

const toPlay = w => { let i = 0; while (w.phase !== 'play' && i++ < 600) stepBrawl(w, {}, 1 / 60); };
// their outfield men out of the way: wide, back on their own goal line (so nobody of ours is offside)
const clear = (w, team) => { for (const p of w.players) if (p.team === team && p.line !== 'gk') { p.x = 32; p.z = ownLine(w, team) + dirOf(w, team) * 1; } };
const give = (w, id) => { w.owner = id; w.lastTeam = w.byId[id].team; w.pass = null; };

test('every formation: 11 slots, one keeper, inside the pitch, roles known, a code each', () => {
  for (const key of FORMATION_KEYS) {
    const f = FORMATIONS[key];
    assert.equal(f.slots.length, 11, key); assert.equal(f.nums.length, 11, key);
    assert.equal(f.slots.filter(s => s[2] === 'gk').length, 1, key);
    assert.equal(new Set(f.nums).size, 11, `${key}: shirt numbers all different`);
    for (const [x, d, role] of f.slots) { assert.ok(ROLE[role], `${key} ${role}`); assert.ok(Math.abs(x) <= 0.85 && d > 0 && d < 0.5); }
    // left and right mirror each other
    const xs = f.slots.map(s => s[0]).sort((a, b) => a - b);
    assert.ok(Math.abs(xs.reduce((a, b) => a + b, 0)) < 1e-9, `${key} balanced`);
    for (let i = 0; i < 11; i++) assert.ok(slotLabel(key, i).code);
  }
  assert.equal(formationFor('BAR'), '4-3-3'); assert.equal(formationFor('XXX'), '4-4-2');
  assert.equal(tacticsFor('ITA').trap, true);
  assert.deepEqual(cleanTactics({ mentality: 5, width: '-1', trap: '1' }), { mentality: 1, line: 0, press: 0, width: -1, tempo: 0, trap: true });
});

test('each side plays its own formation', () => {
  const w = createBrawl({ n: 11, formations: { home: '3-5-2', away: '4-3-3' } });
  const roles = team => w.players.filter(p => p.team === team).map(p => p.pos);
  assert.equal(roles('home').filter(r => r === 'cb').length, 3);
  assert.equal(roles('away').filter(r => r === 'w').length, 2);
  assert.equal(w.formation.home, '3-5-2');
});

test('tactics move the shape: attacking pushes on, a high line holds higher, wide spreads with the ball', () => {
  const at = t => { const w = createBrawl({ n: 11, tactics: { home: t } }); toPlay(w); give(w, 'h6'); return w; };
  const depth = (w, id) => (w.byId[id] && shapeSpot(w, w.byId[id]).z - ownLine(w, 'home')) * dirOf(w, 'home');
  assert.ok(depth(at({ mentality: 1 }), 'h9') > depth(at({ mentality: -1 }), 'h9') + 3, 'attacking: the strikers further up');
  const hi = at({ line: 1 }), lo = at({ line: -1 });
  hi.owner = lo.owner = 'a6'; hi.lastTeam = lo.lastTeam = 'away';
  assert.ok(lineDepth(hi, 'home') > lineDepth(lo, 'home') + 0.05, 'high line holds higher');
  const wide = at({ width: 1 }), narrow = at({ width: -1 });
  assert.ok(Math.abs(shapeSpot(wide, wide.byId.h5).x) > Math.abs(shapeSpot(narrow, narrow.byId.h5).x) + 2, 'wide spreads');
});

test('the back four hold one line, and the midfield stays close in front of it when defending', () => {
  const w = createBrawl({ n: 11 });
  toPlay(w); give(w, 'a9');
  const dir = dirOf(w, 'home'), dep = id => (shapeSpot(w, w.byId[id]).z - ownLine(w, 'home')) * dir;
  const back = ['h1', 'h2', 'h3', 'h4'].map(dep);
  assert.ok(Math.max(...back) - Math.min(...back) < 2.5, `flat line (${back.map(v => v.toFixed(1))})`);
  for (const id of ['h5', 'h6', 'h7', 'h8']) assert.ok(dep(id) - Math.max(...back) < 0.21 * 2 * w.L + 1, `${id} close to the line`);
});

test('the offside trap steps the line up as the ball goes back', () => {
  const w = createBrawl({ n: 11, tactics: { home: { trap: true } } });
  toPlay(w); give(w, 'a6');
  const still = lineDepth(w, 'home');
  // they play it back toward their own goal: the line steps up on the trigger (rules/brawl/press.js)
  w.brain.back = { team: 'away', t: 0 };
  for (let i = 0; i < 40; i++) { w.brain.back.t = 0; planTeam(w, 1 / 60); }
  assert.ok(lineDepth(w, 'home') > still + 3, `${still.toFixed(1)} → ${lineDepth(w, 'home').toFixed(1)}`);
});

test('an attacker near our box is marked goal-side', () => {
  const w = createBrawl({ n: 11 });
  toPlay(w);
  const gz = ownLine(w, 'home'), dir = dirOf(w, 'home'), att = w.byId.a9;
  Object.assign(att, { x: 4, z: gz + dir * 14 });
  Object.assign(w.byId.a6, { x: -10, z: gz + dir * 30 }); give(w, 'a6'); Object.assign(w.ball, { x: -10, z: gz + dir * 30 });
  planTeam(w, 1 / 60);
  const marker = Object.keys(w.brain.marks).find(id => w.brain.marks[id] === 'a9');
  assert.ok(marker, 'someone marks him');
  const o = offBall(w, w.byId[marker]);
  assert.equal(o.why, 'mark');
  assert.ok(Math.hypot(o.x - att.x, o.z - att.z) < 2 && (o.z - att.z) * dir < 0, 'between him and the goal');
});

test('a full back overlaps the wide man on the ball on his side', () => {
  const w = createBrawl({ n: 11 });
  toPlay(w);
  const dir = dirOf(w, 'home'), wm = w.byId.h5, fb = w.byId.h1;      // left mid and left back
  Object.assign(wm, { x: -22, z: dir * 5 }); Object.assign(fb, { x: -24, z: -dir * 8 });
  give(w, 'h5'); planTeam(w, 1 / 60);
  const o = offBall(w, fb);
  assert.equal(o && o.why, 'overlap');
  assert.ok((o.z - wm.z) * dir > 0, 'beyond him');
});

test('with the ball in the final third the box fills', () => {
  const w = createBrawl({ n: 11, formations: { home: '4-3-3' } });
  toPlay(w);
  const dir = dirOf(w, 'home'), gz = dir * w.L;
  Object.assign(w.byId.h5, { x: 20, z: gz - dir * 25 }); give(w, 'h5');
  w.ball.x = 20; w.ball.z = gz - dir * 25;
  planTeam(w, 1 / 60);
  const inBox = w.players.filter(p => p.team === 'home' && p.id !== 'h5').map(p => offBall(w, p)).filter(o => o && o.why === 'box' && Math.abs(o.x) < 12);
  assert.ok(inBox.length >= 2, `${inBox.length} going into the box`);
});

test('a wide man near their line crosses to a man in the box, who heads it at goal', () => {
  const r = rng(4), w = createBrawl({ n: 11 });
  toPlay(w);
  const dir = dirOf(w, 'home'), gz = dir * w.L, c = w.byId.h8, st = w.byId.h9;
  clear(w, 'away');
  Object.assign(c, { x: 26, z: gz - dir * 12, vx: 0, vz: 0 }); Object.assign(st, { x: 0, z: gz - dir * 8, vx: 0, vz: 0 });
  give(w, 'h8'); w.ball.x = c.x; w.ball.z = c.z;
  const ev = [];
  let crossed = false;
  for (let i = 0; i < 20 && !crossed; i++) crossed = onBall(w, c, ev, r, false);
  assert.ok(ev.some(e => e.type === 'cross'));
  let header = false;
  for (let i = 0; i < 180 && !header; i++) header = stepBrawl(w, {}, 1 / 60, r).some(e => e.type === 'shot' && e.header);
  assert.ok(header, 'headed at goal');
});

test('a one-two: the man given it plays it back to the one who went on', () => {
  const r = rng(2), w = createBrawl({ n: 11 });
  toPlay(w); clear(w, 'away');
  const dir = dirOf(w, 'home'), a = w.byId.h6, b = w.byId.h7;
  Object.assign(a, { x: 0, z: dir * 8 }); Object.assign(b, { x: 6, z: 0 });
  give(w, 'h7'); w.give = { from: 'h6', to: 'h7', t: 0 };
  const ev = [];
  assert.ok(onBall(w, b, ev, r, true));
  assert.ok(ev.some(e => e.type === 'onetwo' && e.to === 'h6'));
  assert.equal(w.pass.to, 'h6');
});

test('a run you send a man on: he goes, and the man on the ball finds him', () => {
  const r = rng(9), w = createBrawl({ n: 11, fixed: 9 });
  toPlay(w); clear(w, 'away');
  const dir = dirOf(w, 'home'), runner = w.byId.h10, spot = { x: 8, z: dir * 20 };
  assert.ok(!sendRun(w, 'h9', spot), 'not yourself');
  assert.ok(!sendRun(w, 'h0', spot), 'not the keeper');
  assert.ok(sendRun(w, 'h10', spot));
  Object.assign(runner, { x: 8, z: dir * 4 });
  planTeam(w, 1 / 60);
  assert.equal(offBall(w, runner).why, 'order');
  const mid = w.byId.h6; Object.assign(mid, { x: 0, z: 0 }); give(w, 'h6');
  Object.assign(runner, { x: 8, z: dir * 12 });
  const ev = [];
  let found = false;
  for (let i = 0; i < 20 && !found; i++) found = onBall(w, mid, ev, r, false);
  assert.equal(w.pass && w.pass.to, 'h10');
  // it runs out
  for (let i = 0; i < (TEAM.order + 0.5) * 60; i++) planTeam(w, 1 / 60);
  assert.ok(!w.orders.h10);
});

test('your position is covered when you leave it with them on the ball', () => {
  const w = createBrawl({ n: 11, fixed: 2 });      // a centre back
  toPlay(w); give(w, 'a6');
  const you = w.byId.h2; Object.assign(you, { x: 30, z: 0 });
  planTeam(w, 1 / 60);
  assert.ok(w.brain.cover, 'someone covers');
  assert.notEqual(w.brain.cover.id, 'h2');
  assert.equal(offBall(w, w.byId[w.brain.cover.id]).why, 'cover');
});

test('press: a high-pressing side sends more men at the ball in their own half', () => {
  const count = press => { const w = createBrawl({ n: 11, tactics: { away: { press } } }); toPlay(w); give(w, 'h6'); w.byId.h6.z = -dirOf(w, 'home') * 30; w.ball.z = w.byId.h6.z; w.ball.x = w.byId.h6.x; planTeam(w, 1 / 60); return w.brain.jobs.away.length; };
  assert.ok(count(1) > count(-1));
});

test('a mid-match tactic change (VR: Y) sticks', () => {
  const w = createBrawl({ n: 11 });
  setTactic(w, 'home', 'mentality', 1);
  assert.equal(w.tactics.home.mentality, 1);
  setTactic(w, 'home', 'mentality', 7);
  assert.equal(w.tactics.home.mentality, 1);
});

test('whole matches in every formation and tactic mix play out', () => {
  let allShots = 0;
  FORMATION_KEYS.forEach((home, i) => {
    const away = FORMATION_KEYS[(i + 2) % FORMATION_KEYS.length], r = rng(50 + i);
    const w = createBrawl({ n: 11, real: 90, formations: { home, away }, tactics: { home: { mentality: (i % 3) - 1, trap: i % 2 === 0 }, away: tacticsFor('BAR') } });
    let steps = 0, shots = 0, passes = 0;
    while (w.phase !== 'full' && steps++ < 60 * 200) for (const e of stepBrawl(w, { auto: true }, 1 / 60, r)) { if (e.type === 'shot') shots++; if (e.type === 'pass') passes++; }
    assert.equal(w.phase, 'full', `${home} v ${away}`);
    assert.ok(passes > 5, `${home} v ${away}: ${passes} passes`);
    allShots += shots;
    assert.ok(w.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.z)));
  });
  assert.ok(allShots >= 4, `${allShots} shots over six short matches`);
});
