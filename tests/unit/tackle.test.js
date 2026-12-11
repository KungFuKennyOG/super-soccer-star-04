// The tackle poses (game/brawl/tackle.js) on a bare skeleton with the real sim's lunge: a standing tackle
// sends a boot out low ahead of him; a slide takes the pelvis to the grass with the leading leg out straight,
// holds through a miss, and he is back up afterwards; your own view comes down with a slide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildSkeleton } from '../../game/body.js';
import { animate, placeModel } from '../../game/actors.js';
import { ankleOf } from '../../game/legik.js';
import { poseTackle, tackleDrop, TACKLE } from '../../game/brawl/tackle.js';
import { createBrawl } from '../../rules/brawl/world.js';
import { stepBrawl } from '../../rules/brawl/sim.js';
import { startLunge } from '../../rules/brawl/hits.js';

const DT = 1 / 60, a = new THREE.Vector3(), b = new THREE.Vector3();
function model() { const sk = buildSkeleton(), root = new THREE.Group(); root.add(sk.bones[0]); return { root, bone: sk.by, shadow: new THREE.Object3D(), phase: 0, strike: null }; }
function run(big, first = false) {
  const w = createBrawl({ n: 11 });
  let i = 0; while (w.phase !== 'play' && i++ < 600) stepBrawl(w, { auto: true }, DT);
  const p = w.byId.h6, m = model(); if (first) m.firstPerson = true;
  for (const o of w.players) if (o !== p) { o.x = 30; o.z = 40; }
  Object.assign(p, { x: 0, z: 0, vx: 0, vz: -4, fx: 0, fz: -1, cool: 0 });
  w.owner = null; Object.assign(w.ball, { x: 0.3, y: 0.12, z: -30, vx: 0, vy: 0, vz: 0 });
  assert.ok(startLunge(p, { x: 0, z: -1 }, big));
  const out = { hipMin: 9, leadMax: 0, leadY: 9, dropMax: 0, kMax: 0, ok: true };
  for (let f = 0; f < 150; f++) {
    stepBrawl(w, { auto: true }, DT, () => 0.99);
    placeModel(m, p); animate(m, p, DT, f * DT, false, false, w.ball, false);
    m.root.rotation.y = Math.atan2(p.fx, p.fz);
    const k = (p.lunge || m.tk) ? poseTackle(m, p, DT, w.ball, first) : 0;
    ankleOf(m.bone, 'L', a); ankleOf(m.bone, 'R', b);
    const ahead = Math.max(a.z, b.z), lead = a.z > b.z ? a : b;
    out.ok = out.ok && [a, b, m.bone.hips.position].every(v => Number.isFinite(v.x + v.y + v.z)) && Math.min(a.y, b.y) > 0.05;
    if (k > 0.95) { out.hipMin = Math.min(out.hipMin, m.bone.hips.position.y); out.leadMax = Math.max(out.leadMax, ahead - m.bone.hips.position.z); out.leadY = Math.min(out.leadY, lead.y); }
    out.kMax = Math.max(out.kMax, k); out.dropMax = Math.max(out.dropMax, tackleDrop(m));
    out.end = { k, hip: m.bone.hips.position.y, tk: m.tk };
  }
  return out;
}

test('a standing tackle: a boot out low ahead of him, hips a little down, then back to his run', () => {
  const r = run(false);
  assert.ok(r.ok && r.kMax > 0.95);
  assert.ok(r.leadMax > 0.45, `boot ${r.leadMax.toFixed(2)} m ahead of his hips`);
  assert.ok(r.leadY < 0.25, `boot at ${r.leadY.toFixed(2)} m`);
  assert.equal(r.end.tk, null);
});

test('a slide: pelvis to the grass, the leading leg straight out along it, held, then up again', () => {
  const r = run(true);
  assert.ok(r.ok && r.kMax > 0.95);
  assert.ok(r.hipMin < TACKLE.slide.hipY + 0.03, `hips at ${r.hipMin.toFixed(2)} m`);
  assert.ok(r.leadMax > 0.75, `leading boot ${r.leadMax.toFixed(2)} m ahead`);
  assert.ok(r.leadY < 0.16);
  assert.equal(r.end.tk, null, 'over');
  assert.ok(r.end.hip > 0.8, 'on his feet');
});

test('in first person your view comes down with a slide and only a little for a standing tackle', () => {
  assert.ok(run(true, true).dropMax > 0.85);
  const s = run(false, true).dropMax;
  assert.ok(s > 0.05 && s < 0.2);
});
