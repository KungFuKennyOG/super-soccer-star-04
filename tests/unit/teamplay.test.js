// The 30 Nov 2026 team play in the 11 v 11 (rules/brawl/press.js, support.js, decide.js, reds.js): pressing
// on triggers, support round the man on the ball, forwards on the last man's shoulder, sides down to ten or
// nine men reorganising, and a keeper sent off replaced by an outfield man.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, dirOf, ownLine } from '../../rules/brawl/world.js';
import { stepBrawl } from '../../rules/brawl/sim.js';
import { sendOff } from '../../rules/brawl/fouls.js';
import { reorganise, redShape } from '../../rules/brawl/reds.js';
import { triggered } from '../../rules/brawl/press.js';
import { block, menDown, lineDepth } from '../../rules/brawl/shape.js';
import { keeperSpot } from '../../rules/brawl/keeper.js';
import { planTeam, offBall } from '../../rules/brawl/team.js';
import { offsideLine } from '../../rules/brawl/offside.js';
import { rng } from '../../rules/looks.js';

const toPlay = w => { let i = 0; while (w.phase !== 'play' && i++ < 600) stepBrawl(w, {}, 1 / 60); };
const give = (w, id) => { const p = w.byId[id]; w.owner = id; w.lastTeam = p.team; w.pass = null; w.ball.x = p.x; w.ball.z = p.z; };

test('press triggers: a man facing his own goal, a first touch, the touchline', () => {
  const w = createBrawl({ n: 11 }); toPlay(w);
  const car = w.byId.a6, d = dirOf(w, 'away');
  give(w, 'a6'); planTeam(w, 1 / 60);
  w.brain.recvT = 5; Object.assign(car, { x: 0, vx: 0, vz: d * 3 });
  assert.ok(!triggered(w, car), 'facing forward in the middle, settled: no trigger');
  car.vz = -d * 3; assert.ok(triggered(w, car), 'facing his own goal');
  car.vz = d * 3; w.brain.recvT = 0.1; assert.ok(triggered(w, car), 'first touch');
  w.brain.recvT = 5; car.x = w.W - 2; assert.ok(triggered(w, car), 'by the touchline');
});

test('the block: compact and narrow out of possession, longer and wider with it', () => {
  const w = createBrawl({ n: 11 }); toPlay(w);
  give(w, 'h6'); const has = block(w, 'home'), not = block(w, 'away');
  assert.ok(has.has && !not.has);
  assert.ok(not.len < has.len && not.wid < has.wid, `out ${not.len.toFixed(0)} x ${not.wid.toFixed(0)}, in ${has.len.toFixed(0)} x ${has.wid.toFixed(0)}`);
  assert.ok(not.len > 22 && not.len < 36 && not.wid > 34 && not.wid < 45);
});

test('a forward with his side on the ball waits near the last man (never miles behind)', () => {
  const w = createBrawl({ n: 11 }), r = rng(3); toPlay(w);
  let n = 0, near = 0;
  for (let i = 0; i < 60 * 150; i++) {
    stepBrawl(w, { auto: true }, 1 / 60, r);
    if (i % 15 || w.phase !== 'play' || !w.owner) continue;
    const car = w.byId[w.owner];
    for (const p of w.players) if (p.team === car.team && p.line === 'fwd' && p !== car) {
      const o = offBall(w, p);
      if (!o || o.why !== 'shoulder') continue;
      n++; if (Math.abs(p.z * dirOf(w, p.team) - offsideLine(w, p.team)) < 8) near++;
    }
  }
  // (40%: since 11 Dec players start and stop at a real rate, so a forward trails a line that drops quickly)
  assert.ok(n > 20 && near / n > 0.4, `${near} of ${n} within 8 m of the line`);
});

test('ten men: a man sent off, the side goes 4-4-1 (4-3-2 chasing, 5-3-1 holding a lead late), sits deeper', () => {
  const w = createBrawl({ n: 11, real: 240 }); toPlay(w); give(w, 'h6');
  const before = block(w, 'away').line;
  sendOff(w, w.byId.a2);
  const e = reorganise(w, 'away');
  assert.equal(e.type, 'reshape'); assert.equal(e.formation, '4-4-1'); assert.equal(e.men, 10);
  assert.equal(menDown(w, 'away'), 1); assert.equal(menDown(w, 'home'), -1);
  assert.ok(block(w, 'away').line < before, 'deeper');
  const live = w.players.filter(p => p.team === 'away' && p.state !== 'off');
  assert.equal(new Set(live.map(p => p.slot)).size, 10, 'one slot each');
  assert.equal(live.filter(p => p.line === 'def').length, 4, 'a back four still');
  assert.equal(w.shapes.away.length, 10);
  w.score.home = 1; assert.equal(redShape(w, 'away', 9), '4-3-2');
  w.score = { home: 0, away: 1 }; w.clock = 200; assert.equal(redShape(w, 'away', 9), '5-3-1');
  // a second one: nine men
  sendOff(w, w.byId.a9);
  assert.equal(reorganise(w, 'away').men, 9);
});

test('you sent off: your side reshapes round the rest, and the match still plays out', () => {
  const w = createBrawl({ n: 11, real: 60, fixed: 9 }), r = rng(4); toPlay(w);
  const you = w.byId[w.fixed]; sendOff(w, you);
  assert.ok(reorganise(w, 'home'));
  let i = 0; while (w.phase !== 'full' && i++ < 60 * 200) stepBrawl(w, {}, 1 / 60, r);
  assert.equal(w.phase, 'full');
  assert.equal(you.state, 'off');
  assert.ok(Math.abs(you.x) > w.W, 'off the pitch');
});

test('keeper sent off: a centre back goes in goal, and the old keeper is nobody\'s keeper', () => {
  const w = createBrawl({ n: 11, real: 60 }), r = rng(5); toPlay(w);
  const gk = w.players.find(p => p.team === 'away' && p.line === 'gk');
  sendOff(w, gk);
  const e = reorganise(w, 'away');
  const keepers = w.players.filter(p => p.team === 'away' && p.line === 'gk');
  assert.equal(keepers.length, 1); assert.notEqual(keepers[0], gk); assert.equal(e.keeper, keepers[0].id);
  for (let i = 0; i < 60 * 20; i++) stepBrawl(w, { auto: true }, 1 / 60, r);
  const k = keepers[0], gz = ownLine(w, 'away');
  assert.ok(Math.abs(k.z - gz) < 30, 'he keeps goal (a sweeper goes up to 26 m off his line)');
});

test('the keeper: hands only in his box, and a back pass is played with his feet', () => {
  const setup = (depth, team) => {
    const w = createBrawl({ n: 11 }); toPlay(w);
    const gk = w.players.find(p => p.team === 'home' && p.line === 'gk'), gz = ownLine(w, 'home'), d = dirOf(w, 'home');
    for (const p of w.players) if (p !== gk) { p.x = 30; p.z = 0; }
    Object.assign(gk, { x: 0, z: gz + d * depth, vx: 0, vz: 0 });
    Object.assign(w.ball, { x: 0, y: 0.11, z: gz + d * (depth + 0.5), vx: 0, vy: 0, vz: 0 });
    w.owner = null; w.pass = null; w.lastTeam = team; w.lastKind = 'pass';
    for (let i = 0; i < 30 && w.owner !== gk.id; i++) stepBrawl(w, {}, 1 / 60);
    return { w, gk };
  };
  let { w, gk } = setup(6, 'away');
  assert.equal(w.owner, gk.id); assert.ok(gk.holding, 'theirs, in his box: in his hands');
  ({ w, gk } = setup(6, 'home'));
  assert.equal(w.owner, gk.id); assert.ok(!gk.holding, 'a back pass: at his feet');
  ({ w, gk } = setup(22, 'away'));
  assert.ok(!gk.holding, 'outside his box: never in his hands');
});

test('the keeper plays off his line behind his defence: near goal close, the ball far away 20 m+ out', () => {
  const w = createBrawl({ n: 11 }); toPlay(w);
  const gz = ownLine(w, 'home'), d = dirOf(w, 'home');
  const at = m => { Object.assign(w.ball, { x: 5, z: gz + d * m }); return keeperSpot(w, 'home'); };
  give(w, 'a9'); const near = at(15);
  w.owner = 'h9'; w.lastTeam = 'home'; const far = at(85), back = lineDepth(w, 'home'), mid = at(52);
  assert.ok(near.depth < 2, `ball 15 m out: ${near.depth.toFixed(1)} m off his line`);
  assert.ok(mid.depth > 8 && mid.depth < 20, `ball at halfway: ${mid.depth.toFixed(1)}`);
  assert.ok(far.depth > 20, `ball in their third: ${far.depth.toFixed(1)}`);
  assert.ok(far.depth < back - 8, `behind his back line (${far.depth.toFixed(1)} v ${back.toFixed(1)})`);
});
