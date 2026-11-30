// Going in for the ball in the 11 v 11 (flat and VR): what a man's body does while the sim has him lunging
// (rules/brawl/hits.js p.lunge), laid over whatever pose he has. Call after animate().
//   standing (p.lunge.big false): the leg nearer the ball is sent to it, low, toes out; he sits into it, his
//     trunk over that leg, that side's arm out. As the 3 v 3's defenders do (game/beaten.js), driven here by
//     the lunge itself.
//   slide (big): down on the hip of his trailing leg, that leg folded under him, the leading leg out straight
//     along the grass at the ball, trunk back and propped on the trailing arm, then up again. Hand-built from
//     how a slide tackle is coached (go down on the side of the trailing leg, lead with the far foot, studs
//     down, knee a little bent, hand to the ground behind); nothing captured.
// The sim's lunge lasts HIT.t (0.34 s, less when it connects) and he is on his feet in the rules the moment
// it ends, so the pose holds a little past it (longer through a miss's stun) and eases back up as he goes.
import * as THREE from 'three';
import { ankleOf, footOf, reachLeg, aimFoot } from '../legik.js';

export const TACKLE = {
  stand: { rise: 0.09, fall: 0.24, drop: 0.16, reach: 0.62, lean: 0.34 },
  slide: { rise: 0.13, keep: 0.22, fall: 0.42, hipY: 0.27, pitch: 0.92, roll: 0.42, lead: 0.98, view: 0.95 },
};

const q = new THREE.Quaternion(), q0 = new THREE.Quaternion(), eul = new THREE.Euler(), v = new THREE.Vector3(), B = new THREE.Vector3();
const aL = new THREE.Vector3(), aR = new THREE.Vector3(), fL = new THREE.Quaternion(), fR = new THREE.Quaternion(), H = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const smooth = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const toModel = (m, o, out) => { const c = Math.cos(m.root.rotation.y), s = Math.sin(m.root.rotation.y), dx = o.x - m.root.position.x, dz = o.z - m.root.position.z; return out.set(dx * c - dz * s, o.y ?? 0.11, dx * s + dz * c); };
const arm = (bn, n, fwd, out, bend, w) => {
  const sd = n === 'L' ? 1 : -1;
  bn['upperArm' + n].quaternion.slerp(q.setFromEuler(eul.set(-fwd, -sd * 0.2, sd * out, 'XYZ')), w);
  bn['foreArm' + n].quaternion.slerp(q.setFromEuler(eul.set(-bend, 0, 0, 'XYZ')), w);
};

// How far into the tackle he is (0..1), kept on the model: m.tk = { big, leg, k, held, after }.
function track(m, p, dt, ball) {
  let s = m.tk;
  if (p.lunge && (!s || s.of !== p.lunge)) {
    // a new one: the leg on the ball's side leads (his right if it's dead ahead)
    let leg = 'R';
    if (ball) { toModel(m, ball, B); leg = B.x > 0.03 ? 'L' : 'R'; }
    s = m.tk = { of: p.lunge, big: !!p.lunge.big, leg, k: s ? s.k * 0.5 : 0, after: 0 };
  }
  if (!s) return null;
  const T = s.big ? TACKLE.slide : TACKLE.stand;
  // held while he lunges, and for a slide a little longer (through the stun of one that found nothing)
  const on = !!p.lunge || (s.big && (s.after < T.keep || (p.stun || 0) > 0.22));
  if (!p.lunge) s.after += dt;
  s.k = Math.max(0, Math.min(1, s.k + (on ? dt / T.rise : -dt / T.fall)));
  if (!on && s.k <= 0) { m.tk = null; return null; }
  return s;
}

// How far your eyes come down with him (m): the VR game lowers your view by this.
export const tackleDrop = m => (m.tk ? smooth(m.tk.k) * (m.tk.big ? TACKLE.slide.view : TACKLE.stand.drop) : 0);

// first: your own boots (the legs only).
export function poseTackle(m, p, dt, ball, first = false) {
  const s = track(m, p, dt, ball);
  if (!s) return 0;
  const bn = m.bone, h = bn.hips, k = smooth(s.k), sd = s.leg === 'L' ? 1 : -1, o = s.leg === 'L' ? 'R' : 'L';
  ankleOf(bn, 'L', aL); ankleOf(bn, 'R', aR); footOf(bn, 'L', fL); footOf(bn, 'R', fR);
  const lead = s.leg === 'L' ? aL : aR, trail = s.leg === 'L' ? aR : aL, leadF = s.leg === 'L' ? fL : fR, trailF = s.leg === 'L' ? fR : fL;
  if (ball) toModel(m, ball, B); else B.set(sd * 0.1, 0.11, 0.9);
  if (s.big) {
    const T = TACKLE.slide;
    // down onto the trailing hip: the pelvis low, tipped back and rolled onto that side, a little behind his feet
    h.position.y += (T.hipY - h.position.y) * k; h.position.z -= 0.12 * k; h.position.x -= sd * 0.05 * k;
    q.setFromAxisAngle(X, -T.pitch * k); q0.setFromAxisAngle(Z, sd * T.roll * k);
    h.quaternion.premultiply(q).premultiply(q0);
    // the leading leg along the grass at the ball (no further across him than a boot's width), studs down, toes up
    const bx = Math.max(-0.22, Math.min(0.22, B.x));
    v.set(bx * 0.7 + sd * 0.07, 0.1, h.position.z + T.lead);
    lead.lerp(v, k); leadF.slerp(q.setFromEuler(eul.set(-0.5, sd * 0.25, 0, 'YXZ')), k);
    // the trailing leg folded: its boot beside the other thigh, lying on its outside
    v.set(-sd * 0.2, 0.1, h.position.z + 0.36);
    trail.lerp(v, k); trailF.slerp(q.setFromEuler(eul.set(-0.2, -sd * 1.2, -sd * 0.9, 'YXZ')), k);
  } else {
    const T = TACKLE.stand;
    h.position.y -= T.drop * k; h.position.z += 0.06 * k;
    H.set(sd * 0.09, 0, 0).applyQuaternion(h.quaternion).add(h.position);
    let ox = B.x - sd * 0.04 - H.x, oz = B.z - 0.13 - H.z;
    const d = Math.hypot(ox, oz) || 1, far = Math.min(d, T.reach);
    ox *= far / d; oz = Math.max(0.2, oz * far / d);
    v.set(H.x + ox, 0.14, H.z + oz);
    lead.lerp(v, k * 0.92); leadF.slerp(q.setFromEuler(eul.set(-0.25, sd * 0.7 + Math.atan2(ox, oz), 0, 'YXZ')), k * 0.92);
  }
  aL.y = Math.max(aL.y, 0.085); aR.y = Math.max(aR.y, 0.085);
  reachLeg(bn, 'L', aL); aimFoot(bn, 'L', fL); reachLeg(bn, 'R', aR); aimFoot(bn, 'R', fR);
  if (first) return k;
  if (s.big) {
    // sitting up out of it (the pelvis is tipped right back), turned a little to the ball, propped on the
    // trailing arm with the other out for balance, eyes on the ball
    bn.spine.quaternion.premultiply(q.setFromAxisAngle(X, 0.3 * k)); bn.chest.quaternion.premultiply(q.setFromAxisAngle(X, 0.22 * k));
    arm(bn, o, -0.5, 0.7, 0.3, 0.9 * k); arm(bn, s.leg, 0.3, 0.85, 0.7, 0.85 * k);      // (the propping arm no further back than the sleeve can follow: at -1.0 the shoulder came out of the shirt)
    bn.head.quaternion.premultiply(q.setFromAxisAngle(X, 0.35 * k));
  } else {
    const T = TACKLE.stand;
    bn.spine.quaternion.premultiply(q.setFromAxisAngle(X, T.lean * 0.55 * k)); bn.chest.quaternion.premultiply(q.setFromAxisAngle(X, T.lean * 0.45 * k));
    arm(bn, s.leg, 0.2, 0.75, 0.5, 0.7 * k); arm(bn, o, -0.5, 0.35, 0.9, 0.7 * k);
  }
  return k;
}
