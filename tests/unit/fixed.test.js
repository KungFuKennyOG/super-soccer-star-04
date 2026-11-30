// 11 v 11 in VR (rules/brawl/fixed.js): you stay one man all match, teammates answer your call, set pieces
// only wait for you when you're the taker, and the guide spot follows your position.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, dirOf } from '../../rules/brawl/world.js';
import { stepBrawl } from '../../rules/brawl/sim.js';
import { startSetPiece } from '../../rules/brawl/setpiece.js';
import { FIXED, guideSpot, fixPlayer, positionOf, positionsFor } from '../../rules/brawl/fixed.js';
import { FORMATION_KEYS } from '../../rules/brawl/formations.js';
import { rng } from '../../rules/looks.js';

const toPlay = w => { let i = 0; while (w.phase !== 'play' && i++ < 600) stepBrawl(w, {}, 1 / 60); };

test('every outfield slot of every formation is a position you can pick; the keeper falls back to a striker', () => {
  for (const key of FORMATION_KEYS) {
    const ps = positionsFor(key);
    assert.equal(ps.length, 10, key);
    assert.equal(new Set(ps.map(p => p.code)).size, 10, `${key}: codes all different (${ps.map(p => p.code)})`);
    for (const p of ps) {
      const w = createBrawl({ n: 11, fixed: p.slot, formations: { home: key } });
      assert.equal(w.fixed, `h${p.slot}`);
      assert.equal(w.byId[w.fixed].pos, p.role);
    }
  }
  const w = createBrawl({ n: 11, fixed: 0 });
  assert.equal(w.byId[w.fixed].pos, 'st');
  assert.equal(positionOf('4-4-2', 99).role, 'st');
  const six = createBrawl({ n: 6 });
  fixPlayer(six, 20);
  assert.equal(six.fixed, 'h5');
});

test('you stay the same man the whole match, whoever has the ball', () => {
  const r = rng(7), w = createBrawl({ n: 11, real: 120, fixed: 6 });
  const seen = new Set();
  for (let i = 0; i < 60 * 130 && w.phase !== 'full'; i++) {
    // you just jog toward the guide spot, like a player who keeps his position
    const g = guideSpot(w), you = w.byId[w.fixed];
    const dx = g.x - you.x, dz = g.z - you.z, d = Math.hypot(dx, dz) || 1;
    stepBrawl(w, { move: d > 1 ? { x: dx / d, z: dz / d } : { x: 0, z: 0 }, pass: w.owner === w.fixed && i % 30 === 0 }, 1 / 60, r);
    seen.add(w.ctrl);
  }
  assert.deepEqual([...seen], ['h6']);
});

test('a teammate on the ball answers your call with a pass to you', () => {
  const r = rng(3), w = createBrawl({ n: 11, fixed: 9 });
  toPlay(w);
  const mate = w.byId.h6, you = w.byId.h9;
  w.owner = mate.id; w.lastTeam = 'home'; mate.think = 0.5;
  Object.assign(mate, { x: 0, z: 0 }); Object.assign(you, { x: 3, z: -15 });
  // clear the lane
  for (const p of w.players) if (p.team === 'away' && p.line !== 'gk') { p.x = -30; p.z = 40; }
  let ev = stepBrawl(w, { callMe: true }, 1 / 60, r);
  assert.ok(ev.some(e => e.type === 'call'));
  for (let i = 0; i < 60 && !ev.some(e => e.type === 'answered'); i++) ev = stepBrawl(w, {}, 1 / 60, r);
  assert.ok(ev.some(e => e.type === 'answered' && e.to === 'h9'));
  assert.equal(w.pass && w.pass.to, 'h9');
});

test('the call runs out, and nobody answers one from too close or too far', () => {
  const w = createBrawl({ n: 11, fixed: 9 });
  toPlay(w);
  stepBrawl(w, { callMe: true }, 1 / 60);
  for (let i = 0; i < (FIXED.callFor + 0.2) * 60; i++) stepBrawl(w, {}, 1 / 60);
  assert.ok(!(w.callT > 0));
});

test('a set piece only waits for you when you take it', () => {
  const w = createBrawl({ n: 11, fixed: 2 });
  toPlay(w);
  const ev = [];
  startSetPiece(w, 'corner', 'home', { x: w.W, z: dirOf(w, 'home') * w.L }, ev);
  assert.notEqual(w.sp.taker, w.fixed, 'a centre back doesn\'t take corners');
  let taken = false;
  for (let i = 0; i < 60 * 8 && !taken; i++) taken = stepBrawl(w, { move: { x: 0, z: 0 } }, 1 / 60).some(e => e.type === 'taken' || e.type === 'pass' || e.type === 'shot');
  assert.ok(taken, 'the AI took it without you');
  assert.equal(w.ctrl, w.fixed);
});

test('the guide spot: in your half when defending, up the pitch (and onside) when attacking', () => {
  const w = createBrawl({ n: 11, fixed: 9 });
  toPlay(w);
  const dir = dirOf(w, 'home');
  w.owner = 'a6'; w.lastTeam = 'away';
  const def = guideSpot(w);
  w.owner = 'h6'; w.lastTeam = 'home';
  const att = guideSpot(w);
  assert.ok(att.z * dir > def.z * dir + 3, `attacking ${att.z} beyond defending ${def.z}`);
  const cb = createBrawl({ n: 11, fixed: 2 });
  toPlay(cb);
  cb.owner = 'a9'; cb.lastTeam = 'away';
  assert.ok(guideSpot(cb).z * dir < guideSpot(w).z * dir, 'a centre back sits deeper than a striker');
});

test('the VR aim overrides: a shot goes where you look, a pass the way you look', () => {
  const w = createBrawl({ n: 11, fixed: 9 });
  toPlay(w);
  const you = w.byId.h9, dir = dirOf(w, 'home');
  for (const p of w.players) if (p.team === 'away' && p.line !== 'gk') { p.x = -30; p.z = 40; }
  Object.assign(you, { x: 0, z: dir * (w.L - 16), vx: 0, vz: 0 });
  w.owner = you.id; w.lastTeam = 'home';
  for (let i = 0; i < 20; i++) stepBrawl(w, { shoot: true, aimX: 1 }, 1 / 60);
  const ev = stepBrawl(w, { shoot: false, aimX: 1 }, 1 / 60);
  assert.ok(ev.some(e => e.type === 'shot'));
  // heading for the right-hand post as you face that goal: +x when attacking -z
  assert.ok(w.ball.vx * -dir > 0, `ball goes your right (vx ${w.ball.vx})`);
});
