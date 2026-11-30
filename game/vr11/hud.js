// The 11 v 11 VR HUD: the '04 scoreboard bug (game/ps2/hudpaint.js) high in your view with your position under
// it, an event banner, the commentary subtitle and the shot power bar, all on planes that ride with your head
// (in the browser the same planes sit in front of the camera). Repainted only when what they say changes.
import * as THREE from 'three';
import { paintBug, BW, BH, paintBanner, NW, NH, paintSubtitle, UW, UH } from '../ps2/hudpaint.js';
import { text, box, PAL } from '../ps2/ui.js';

function plane(w, h, cw, ch, x, y, z) {
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  m.position.set(x, y, z); m.renderOrder = 1000; m.frustumCulled = false;
  return { m, ctx: c.getContext('2d'), tex, key: '' };
}

export function createHud(camera, home, away) {
  const g = new THREE.Group(); camera.add(g);
  const D = -1.5;
  const bug = plane(0.56, 0.56 * BH / BW, BW, BH, -0.36, 0.34, D);
  const ban = plane(0.7, 0.7 * NH / NW, NW, NH, 0, 0.17, D);
  const sub = plane(0.86, 0.86 * UH / UW, UW, UH, 0, -0.36, D);
  const pow = plane(0.3, 0.3 * 32 / 256, 256, 32, 0, -0.2, D);
  for (const p of [bug, ban, sub, pow]) g.add(p.m);
  let banT = 0, subT = 0, subPri = 0;
  const redraw = (p, key, fn) => { if (p.key === key) return; p.key = key; fn(p.ctx); p.tex.needsUpdate = true; };
  return {
    group: g,
    banner(textS, secs = 2, tone = 'good', subS = '') { redraw(ban, `${textS}|${subS}|${tone}`, c => paintBanner(c, { text: textS, sub: subS, tone })); ban.m.visible = true; banT = secs; },
    say(line) {
      if (!line || (subT > 0 && line.pri < subPri)) return false;
      subT = 3.2; subPri = line.pri;
      redraw(sub, line.text, c => paintSubtitle(c, line.text)); sub.m.visible = true;
      return true;
    },
    update(dt, w, clock, charge, posLabel = '') {
      redraw(bug, `${w.score.home}-${w.score.away}|${clock}|${posLabel}`, c => {
        paintBug(c, { home, away, us: w.score.home, them: w.score.away, clock, goals: 0, points: 0 });
        // the strip under it: your position, not points
        c.clearRect(0, 72, BW, BH - 72);
        box(c, 2, 74, 440, 44, { r: 4, fill: 'rgba(8,8,10,0.82)' });
        text(c, posLabel, 222, 96, { size: 26, align: 'center', color: PAL.gold, max: 426 });
      });
      if (banT > 0 && (banT -= dt) <= 0) ban.m.visible = false;
      if (subT > 0 && (subT -= dt) <= 0) { sub.m.visible = false; subPri = 0; }
      pow.m.visible = charge > 0;
      if (charge > 0) {
        const k = Math.round(Math.min(1.4, charge / 0.9) * 50) / 50;
        redraw(pow, String(k), c => {
          c.clearRect(0, 0, 256, 32);
          box(c, 2, 4, 252, 24, { r: 6, fill: 'rgba(8,8,10,0.8)' });
          c.fillStyle = k > 1.39 ? PAL.bad : k >= 1 ? '#f08a2e' : PAL.gold;
          c.fillRect(6, 8, 244 * Math.min(1, k), 16);
        });
      }
    },
  };
}
