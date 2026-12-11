// Hero mode for 11 v 11 in VR (rules/brawl/hero.js): teammates play through you, you're a bit better than
// everyone, and dead time runs faster; none of it without a fixed player or with Realistic picked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, dirOf } from '../../rules/brawl/world.js';
import { stepBrawl } from '../../rules/brawl/sim.js';
import { bestPass, shotTarget } from '../../rules/brawl/kicks.js';
import { judgeTackle } from '../../rules/brawl/fouls.js';
import { HERO, heroScale, lookForYou, isHero, wantsCut, cutSetPiece } from '../../rules/brawl/hero.js';
import { startSetPiece } from '../../rules/brawl/setpiece.js';
import { guideSpot } from '../../rules/brawl/fixed.js';
import { rng } from '../../rules/looks.js';

const toPlay = w => { let i = 0; while (w.phase !== 'play' && i++ < 600) stepBrawl(w, {}, 1 / 60); };
const clear = w => { for (const p of w.players) if (p.team === 'away' && p.line !== 'gk') { p.x = 32; p.z = -dirOf(w, 'away') * w.L + dirOf(w, 'away'); } };

test('only with a fixed player, and Realistic turns it off', () => {
  assert.equal(createBrawl({ n: 11, hero: true }).hero, undefined);
  assert.equal(createBrawl({ n: 11, fixed: 9, hero: false }).hero, false);
  const w = createBrawl({ n: 11, fixed: 9, hero: true });
  assert.ok(w.hero && isHero(w, w.byId.h9) && !isHero(w, w.byId.h6));
});

test('teammates look for you: you top their pass list, and an open man ahead of the ball gets it', () => {
  const mk = hero => { const w = createBrawl({ n: 11, fixed: 9, hero }); toPlay(w); clear(w); return w; };
  const pick = w => { const dir = dirOf(w, 'home'); Object.assign(w.byId.h6, { x: 0, z: 0 }); Object.assign(w.byId.h9, { x: -6, z: dir * 15 }); Object.assign(w.byId.h10, { x: 6, z: dir * 16 }); w.owner = 'h6'; return bestPass(w, w.byId.h6); };
  assert.equal(pick(mk(true)).id, 'h9');
  const w = mk(true), r = rng(1);
  pick(w);
  let yes = 0;
  for (let i = 0; i < 200; i++) if (lookForYou(w, w.byId.h6, r)) yes++;
  assert.ok(yes > 100, `${yes}/200`);
  const off = mk(false); pick(off);
  assert.equal(lookForYou(off, off.byId.h6, r), false);
});

test('never into offside: a man beyond the line isn\'t played in', () => {
  const w = createBrawl({ n: 11, fixed: 9, hero: true });
  toPlay(w);
  const dir = dirOf(w, 'home');
  for (const p of w.players) if (p.team === 'away' && p.line !== 'gk') { p.x = 30; p.z = 0; }        // their line at halfway
  Object.assign(w.byId.h6, { x: 0, z: -dir * 5 }); Object.assign(w.byId.h9, { x: 0, z: dir * 10 });
  w.owner = 'h6';
  let yes = 0; const r = rng(3);
  for (let i = 0; i < 100; i++) if (lookForYou(w, w.byId.h6, r)) yes++;
  assert.equal(yes, 0);
});

test('you\'re a bit better: harder shots, tackles that win more, and theirs on you less', () => {
  const w = createBrawl({ n: 11, fixed: 9, hero: true }), real = createBrawl({ n: 11, fixed: 9, hero: false });
  assert.ok(shotTarget(w, w.byId.h9, 0.8, 0).speed > shotTarget(real, real.byId.h9, 0.8, 0).speed * 1.1);
  const r = rng(5), a = { x: 0, z: 1, fx: 0, fz: -1 }, b = { x: 0, z: 0, fx: 0, fz: 1 };
  let plain = 0, edge = 0, worse = 0;
  for (let i = 0; i < 2000; i++) { if (judgeTackle(a, b, false, r) === 'clean') plain++; if (judgeTackle(a, b, false, r, HERO.tackleWin) === 'clean') edge++; if (judgeTackle(a, b, false, r, HERO.tackledWin) === 'clean') worse++; }
  assert.ok(edge > plain * 1.15 && worse < plain * 0.75, `${worse} < ${plain} < ${edge}`);
});

test('fast-forward is off unless switched on; then dead time runs faster', () => {
  const w = createBrawl({ n: 11, fixed: 9, hero: true });
  toPlay(w);
  const dir = dirOf(w, 'home'), you = w.byId.h9;
  Object.assign(you, { x: 0, z: dir * 30 });
  Object.assign(w.byId.a6, { x: 0, z: -dir * 30, vx: 0, vz: 0 }); w.owner = 'a6';
  assert.equal(heroScale(w), 1, 'off by default');
  w.ffwd = true;
  assert.equal(heroScale(w), HERO.fast);
  Object.assign(w.byId.a6, { z: dir * 20 });
  assert.equal(heroScale(w), 1, 'near you: real time');
  w.callT = 1; Object.assign(w.byId.a6, { z: -dir * 30 });
  assert.equal(heroScale(w), 1, 'calling for it: real time');
  const real = createBrawl({ n: 11, fixed: 9, hero: false }); real.ffwd = true;
  assert.equal(heroScale(real), 1);
});

test('a set piece someone else takes is a cut: everyone straight to their places', () => {
  const w = createBrawl({ n: 11, fixed: 2, hero: true });
  toPlay(w);
  const ev = [], dir = dirOf(w, 'away');
  startSetPiece(w, 'corner', 'away', { x: w.W, z: dir * w.L }, ev);
  assert.ok(wantsCut(w));
  assert.ok(cutSetPiece(w));
  const taker = w.byId[w.sp.taker];
  assert.ok(Math.hypot(taker.x - w.sp.x, taker.z - w.sp.z) < 2.5, 'the taker at the ball');
  assert.ok(w.players.filter(p => p.line !== 'gk' && p.state === 'up').every(p => p.vx === 0 && p.vz === 0), 'outfield men standing');
  let taken = false;
  for (let i = 0; i < 60 * 4 && !taken; i++) taken = stepBrawl(w, {}, 1 / 60).some(e => e.type === 'pass' || e.type === 'shot');
  assert.ok(taken, 'taken within 4 s of the cut');
  // not yours to take, but yours: no cut
  const y = createBrawl({ n: 11, fixed: 9, hero: true });
  toPlay(y);
  startSetPiece(y, 'free', 'home', { x: 0, z: 0 }, [], { taker: 'h9' });
  assert.ok(!wantsCut(y));
  const r = createBrawl({ n: 11, fixed: 9, hero: false });
  toPlay(r);
  startSetPiece(r, 'throw', 'away', { x: r.W, z: 0 }, []);
  assert.ok(!wantsCut(r), 'realistic: no cut');
});

test('a forward waits on the last man\'s shoulder with his side on the ball, and stays up when they have it', () => {
  const w = createBrawl({ n: 11, fixed: 9, hero: true });
  toPlay(w);
  const dir = dirOf(w, 'home');
  w.owner = 'h3'; w.ball.z = -dir * 20;
  const g = guideSpot(w);
  const last = Math.max(...w.players.filter(p => p.team === 'away' && p.line !== 'gk').map(p => p.z * dir));
  assert.ok(g.z * dir > last - 3, `on the shoulder (${(g.z * dir).toFixed(1)} vs ${last.toFixed(1)})`);
  w.owner = 'a6'; w.ball.z = -dir * 40;
  assert.ok(guideSpot(w).z * dir > -w.L + 0.4 * 2 * w.L - 0.5, 'up for the ball out');
});

test('hero matches play out, and you get on the ball', () => {
  const r = rng(11), w = createBrawl({ n: 11, real: 240, fixed: 6, hero: true });
  let i = 0, touches = 0;
  while (w.phase !== 'full' && i++ < 60 * 500) {
    const you = w.byId[w.fixed], g = guideSpot(w), it = { move: { x: 0, z: 0 } };
    if (w.pass && w.pass.to === w.fixed) { const dx = w.ball.x - you.x, dz = w.ball.z - you.z, d = Math.hypot(dx, dz) || 1; it.move = { x: dx / d, z: dz / d }; }
    else if (g) { const dx = g.x - you.x, dz = g.z - you.z, d = Math.hypot(dx, dz); if (d > 1) it.move = { x: dx / d, z: dz / d }; }
    if (w.owner === w.fixed && i % 60 === 0) it.pass = true;
    for (const e of stepBrawl(w, it, heroScale(w) / 60, r)) if (e.type === 'received' && e.id === w.fixed) touches++;
  }
  assert.equal(w.phase, 'full');
  assert.ok(touches >= 3, `${touches} touches in a 4-minute match`);
});
