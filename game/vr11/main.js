// 11 v 11 in VR (vr11.html): you are one player for the whole match, in first person, on a whole pitch in the
// '04 look. The match is the flat-screen game's (rules/brawl/, played by the book: fouls, cards, offside, set
// pieces, halves), with you fixed to one position (rules/brawl/fixed.js). Your teammates play the rest.
//
// Quest:   left stick run (the way you look) · left grip or stick click sprint · right stick turn
//          right trigger: hold to power a shot, look where you want it, let go
//          left trigger: on the ball, pass to the man you're looking toward; off it, call for the ball
//          raise a hand above your head: call for the ball · A tackle (sprinting: a slide; on the ball: a
//          shoulder) · X shows or hides your position ring
// Browser: WASD run · mouse look · Shift sprint · hold click shoot · right click / E pass or call · Space tackle
//          · N position ring
// URL: ?home=ID&away=ID&pos=1..10&len=secs&wx=clear|rain|snow&play=1 (&scale=0.85 headset resolution)
import * as THREE from 'three';
import { setFullPitch } from '../ps2/arena.js';
import { SIZES, GOAL2 } from '../../rules/brawl/tuning.js';
import { createBrawl, clockText, dirOf } from '../../rules/brawl/world.js';
import { stepBrawl } from '../../rules/brawl/sim.js';
import { pickLine } from '../../rules/brawl/caster.js';
import { bestPass } from '../../rules/brawl/kicks.js';
import { guideSpot, positionOf } from '../../rules/brawl/fixed.js';
import { formationFor, tacticsFor, TACTIC_LABELS, ROLE } from '../../rules/brawl/formations.js';
import { sendRun, setTactic } from '../../rules/brawl/team.js';
import { heroScale, wantsCut, cutSetPiece } from '../../rules/brawl/hero.js';
import { byId, CLUBS, matchKit } from '../../rules/teams.js';
import { readSetup, showSetup } from './setup.js';
import { poseTackle, tackleDrop } from '../brawl/tackle.js';

const $ = id => document.getElementById(id);
const S = readSetup();
if (!S.play) showSetup(S);
else boot().catch(e => { console.error(e); $('load').textContent = `Couldn't start: ${e.message}`; });

async function boot() {
  // the stadium is built round the whole pitch: set it before any of the ground's modules load
  setFullPitch(SIZES[11].halfW, SIZES[11].halfL);
  const [{ createStage }, { vrSupported, enterVR }, { startLoop }, { buzz }, { buildStadium }, { venueFor }, { createWeather },
    { dressSides, dressRef, createView }, { startAudio, sfx, audioOut }, { createControls }, { createHands }, { buildFeet2 }, { controllers },
    { animate, placeModel }, { struck }, { createHud }, { groundTex }] = await Promise.all([
    import('../../engine/stage.js'), import('../../engine/xr.js'), import('../../engine/loop.js'), import('../../engine/input.js'),
    import('../ps2/stadium.js'), import('../grounds.js'), import('../ps2/weather.js'), import('../brawl/view.js'), import('../audio.js'),
    import('../controls.js'), import('../ps2/hands.js'), import('../ps2/player.js'), import('../../engine/input.js'), import('../actors.js'), import('../strike.js'),
    import('./hud.js'), import('../ps2/markers.js'),
  ]);
  const home = byId(S.home), away = byId(S.away), awayKit = matchKit(away, home);
  const canvas = $('c');
  const { renderer, scene, camera, rig } = createStage({ canvas, far: 460, antialias: true });
  renderer.xr.setFramebufferScaleFactor(S.scale);

  // the ground: the home side's (a club's own, a nation's national stadium)
  const stadium = buildStadium(scene);
  const v = venueFor(home, away, null, null, CLUBS.includes(home));
  const fans = kit => [kit.shirt, kit.alt, kit.shorts, kit.trim, '#f2f1ea'];
  stadium.setGround(v.recipe, fans(home.kit), fans(awayKit), v.share);
  stadium.setWeather(S.wx);
  const weather = createWeather(scene); weather.set(S.wx); weather.bright?.(stadium.weatherBright);

  // the match, with you fixed to your position
  const w = createBrawl({ n: 11, chaos: 0, real: S.len, fixed: S.pos, hero: S.hero, formations: { home: S.form, away: formationFor(S.away) }, tactics: { home: S.tactics, away: tacticsFor(S.away) } });
  const pos = positionOf(S.form, S.pos), youP = w.byId[w.fixed];
  const models = dressSides(scene, w, home, away);
  const refModel = dressRef(scene, [home.kit, awayKit]);
  const view = createView(scene, w, models, refModel, null);
  // you: only your boots and lower socks (the rest of your model is hidden), and your hands on the grips
  const you = models[w.fixed], feet = buildFeet2(home.kit, 0);
  scene.add(feet.root, feet.shadow);
  const controls = createControls({ renderer, rig, canvas, isPlaying: () => true, onUnlock: () => {} });
  const hands = createHands(renderer, rig); hands.setKit(home.kit);
  const hud = createHud(camera, home, away);
  const strip = () => `#${youP.num} ${youP.state === 'off' ? 'SENT OFF' : pos.code} · ${w.formation.home} · ${TACTIC_LABELS.mentality[w.tactics.home.mentality + 1]}${speed > 1.3 ? '  ▶▶' : ''}`;
  let speed = 1;       // hero mode with fast-forward on (a setting, off by default): dead time runs faster (rules/brawl/hero.js heroScale), eased
  w.ffwd = S.ff;
  // hero mode: a set piece you're not taking is a cut (fade out, everyone in place, fade in), not a wait
  const black = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  black.renderOrder = 2000; black.frustumCulled = false; black.visible = false; camera.add(black);
  let cut = null;
  const CUT = { out: 0.22, hold: 0.12, in: 0.28 };
  function cutting(dt) {
    if (!cut && wantsCut(w)) cut = { t: 0, snapped: false };
    if (!cut) return false;
    cut.t += dt;
    if (!cut.snapped && cut.t >= CUT.out) { cutSetPiece(w); cut.snapped = true; }
    const t = cut.t, o = t < CUT.out ? t / CUT.out : t < CUT.out + CUT.hold ? 1 : 1 - (t - CUT.out - CUT.hold) / CUT.in;
    black.material.opacity = Math.max(0, Math.min(1, o)); black.visible = o > 0;
    if (t >= CUT.out + CUT.hold + CUT.in) { cut = null; black.visible = false; }
    return !!cut && t < CUT.out + CUT.hold;      // the match waits while it's black
  }

  // the ring on the grass where your position wants you (X / N hides it), and the gold one under the man a
  // pass would go to
  const flat = (color, size, op) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: groundTex(), color, transparent: true, opacity: op, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 2; scene.add(m); return m;
  };
  const guide = flat('#ffffff', 2.6, 0.55), target = flat('#e2b23e', 1.8, 0.9), picked = flat('#6cc4f2', 2.0, 0.95), runTo = flat('#6cc4f2', 2.4, 0.7);
  picked.visible = runTo.visible = false;
  let showGuide = true;

  // ---- sound and the commentator ----
  let clip = null;
  function say(line) {
    if (!hud.say(line) || !audioOut()) return;
    if (clip) { clip.pause(); clip = null; }
    if (line.id) { clip = new window.Audio(`game/assets/voice/${line.id}.mp3`); clip.volume = 0.9; clip.play().catch(() => {}); }
  }
  const NAMES = { free: 'FREE KICK', corner: 'CORNER', throw: 'THROW-IN', goalkick: 'GOAL KICK', penalty: 'PENALTY!' };
  let done = false, doneT = 0;
  function onEvents(ev) {
    view.events(ev);
    for (const e of ev) {
      say(pickLine(e, w));
      const mine = e.id === w.fixed;
      switch (e.type) {
        case 'kickoff':
          sfx('whistle'); stadium.cheer(false);
          if (e.half === 2 && w.clock > 0) { hud.banner('SECOND HALF', 1.6); turnToAttack(); }
          break;
        case 'whistle': sfx('whistle'); hud.banner(e.kind === 'penalty' ? 'PENALTY!' : 'FOUL', 1.6, e.by === w.fixed ? 'bad' : 'good'); break;
        case 'card': hud.banner(e.color === 'red' ? (e.second ? 'SECOND YELLOW' : 'RED CARD') : 'YELLOW CARD', 2, e.id === w.fixed ? 'bad' : 'good', e.id === w.fixed ? 'That was you' : ''); if (e.color === 'red') stadium.ooh(); break;
        case 'reshape': {
          // a side down to ten (or nine) reorganises (rules/brawl/reds.js); if it's yours, your new job
          const ours = e.team === 'home', you2 = youP.state !== 'off' && ours ? `You: ${ROLE[youP.pos].name}` : '';
          const gk = e.keeper ? `#${w.byId[e.keeper].num} goes in goal  ` : '';
          setTimeout(() => !done && hud.banner(`${ours ? 'YOU' : 'THEY'}'RE DOWN TO ${e.men}`, 2.4, ours ? 'bad' : 'good', `${gk}${e.formation}${you2 ? `  ·  ${you2}` : ''}`), 2100);
          if (ours && youP.state === 'off') setTimeout(() => !done && hud.banner('SENT OFF', 9999, 'bad', 'You watch from the touchline\nA: skip to full time'), 4600);
          break;
        }
        case 'offside': sfx('whistle'); hud.banner('OFFSIDE', 1.6, e.id === w.fixed ? 'bad' : 'good'); break;
        case 'halftime': sfx('whistle'); setTimeout(() => sfx('whistle'), 350); hud.banner('HALF TIME', 2.8, 'good', `${home.id} ${w.score.home} - ${w.score.away} ${away.id}`); break;
        case 'setpiece': if (e.kind !== 'penalty' && !w.so) hud.banner(NAMES[e.kind], 1.2, 'good', e.taker === w.fixed ? 'Yours: pass or shoot to take it' : ''); break;
        case 'shootout': sfx('whistle'); hud.banner('PENALTIES', 2.4); break;
        case 'pen': if (e.scored) { sfx('net'); sfx('roar'); if (e.team === 'home') stadium.cheer(true); else stadium.theirs(); } else { sfx('post'); stadium.ooh(); } break;
        case 'throw': sfx('pass', 0.3); break;
        case 'pass': case 'clear':
          sfx('pass', e.power || 0.5);
          if (mine) { struck(feet, 'pass', ballDir(), e.power || 0.5); buzz('right', 0.4, 40); }
          break;
        case 'shot':
          sfx('kick', e.power || 0.7); if (e.speed > 24) sfx('rise');
          if (mine) { struck(feet, 'shot', ballDir(), e.power || 0.7); buzz('right', 0.5 + 0.5 * (e.power || 0.7), 70); }
          break;
        case 'received': if (mine) { sfx('touch'); buzz('both', 0.25, 30); } break;
        case 'call': sfx('whistle', 0.35); buzz('left', 0.3, 40); break;
        case 'answered': hud.banner('ON ITS WAY', 0.9, 'good'); break;
        case 'run': hud.banner(`#${w.byId[e.id].num}: GO!`, 0.9, 'good'); sfx('whistle', 0.25); break;
        case 'cross': sfx('pass', 0.8); break;
        case 'tackled': sfx('touch'); if (mine || e.by === w.fixed) buzz('both', 0.6, 60); if (e.by === w.fixed) hud.banner('WON IT', 0.9, 'good'); break;
        case 'saved': case 'post': sfx('post'); stadium.ooh(); break;
        case 'goal': {
          sfx('net'); sfx('roar');
          const b = w.ball; if (b.z < 0) stadium.netHit(b.x, b.y); else stadium.netHitFar(b.x, b.y);
          if (e.team === 'home') { stadium.cheer(true); buzz('both', 0.8, 220); } else stadium.theirs();
          const yours = e.by === w.fixed;
          hud.banner(e.own ? 'OWN GOAL!' : yours ? 'YOU SCORED!' : 'GOAL!', 2.6, e.team === 'home' ? 'good' : 'bad', `${home.id} ${w.score.home} - ${w.score.away} ${away.id}`);
          break;
        }
        case 'fulltime': {
          done = true; doneT = 0; sfx('whistle');
          const pens = e.pens ? `\n${e.pens.home} - ${e.pens.away} on penalties` : '';
          hud.banner('FULL TIME', 9999, 'good', `${home.id} ${w.score.home} - ${w.score.away} ${away.id}${pens}\nA: play again  ·  B: menu`);
          break;
        }
      }
    }
  }
  const ballDir = () => { const b = w.ball, h = Math.hypot(b.vx, b.vz) || 1; return { x: b.vx / h, z: b.vz / h }; };

  // ---- where you look ----
  const head = new THREE.Vector3(), look = new THREE.Vector3();
  function headPose() { camera.getWorldPosition(head); camera.getWorldDirection(look); }
  // face the way your side attacks (kick-off, second half): turn the rig so your head looks down the pitch
  function turnToAttack() {
    headPose();
    const want = dirOf(w, 'home') < 0 ? 0 : Math.PI;            // yaw 0 looks down -z
    const now = Math.atan2(-look.x, -look.z);
    rig.rotation.y += want - now;
  }
  // a shot goes where you look on their goal line; looking anywhere else, the middle
  function aimX() {
    const gz = dirOf(w, 'home') * w.L;
    if (Math.abs(look.z) < 0.15 || Math.sign(look.z) !== Math.sign(gz - head.z)) return 0;
    const t = (gz - head.z) / look.z, x = head.x + look.x * t;
    return Math.max(-1.1, Math.min(1.1, x / (GOAL2.halfW - 0.45)));
  }

  // ---- input → the sim's input for you ----
  let passWas = false, raisedWas = false;
  const ringKey = { was: false };
  function input(raw, dt) {
    headPose();
    // the stick runs the way you look (yaw only)
    const yaw = Math.atan2(-look.x, -look.z), fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const mv = { x: fx * raw.move.y + rx * raw.move.x, z: fz * raw.move.y + rz * raw.move.x };
    const onBall = w.owner === w.fixed;
    const passEdge = raw.pass && !passWas; passWas = raw.pass;
    // a raised fist 14 cm over your eyes calls for it (lower it to call again)
    let raised = false;
    if (raw.vr) { const hi = hands.highest(camera.position.y); raised = !!hi && hi.dy > 0.14; }
    const callEdge = raised && !raisedWas; raisedWas = raised;
    const lh = Math.hypot(look.x, look.z) || 1;
    return {
      move: mv, sprint: raw.sprint,
      shoot: raw.shoot, aimX: aimX(),
      pass: passEdge && onBall, passAim: { x: look.x / lh, z: look.z / lh },
      callMe: (passEdge && !onBall) || callEdge,
      tackle: raw.knock,
    };
  }

  // ---- sending a teammate on a run: point at him with the right grip squeezed (G in the browser), then at
  // the grass, and let go (G again) ----
  const ray = { o: new THREE.Vector3(), d: new THREE.Vector3() }, q4 = new THREE.Quaternion();
  let pick = null, gripWas = false, gWas = false;
  function aimRay(vr) {
    const c = vr && controllers.find(k => k.userData.hand === 'right' && k.userData.gamepad);
    if (c) { c.getWorldPosition(ray.o); c.getWorldQuaternion(q4); ray.d.set(0, 0, -1).applyQuaternion(q4); } else { ray.o.copy(head); ray.d.copy(look); }
  }
  const mateAt = () => {
    let best = null, ba = 0.14;          // ~8 degrees
    for (const p of w.players) {
      if (p.team !== 'home' || p.line === 'gk' || p.id === w.fixed || p.state === 'off') continue;
      const dx = p.x - ray.o.x, dy = 1.2 - ray.o.y, dz = p.z - ray.o.z, l = Math.hypot(dx, dy, dz);
      const a = Math.acos(Math.min(1, (dx * ray.d.x + dy * ray.d.y + dz * ray.d.z) / l));
      if (a < ba) { ba = a; best = p; }
    }
    return best;
  };
  const grass = () => (ray.d.y < -0.02 ? { x: ray.o.x - ray.d.x * ray.o.y / ray.d.y, z: ray.o.z - ray.d.z * ray.o.y / ray.d.y } : null);
  function pointAndSend(raw) {
    headPose(); aimRay(raw.vr);
    const R = raw.vr && controllers.find(k => k.userData.hand === 'right' && k.userData.gamepad);
    const grip = !!(R && R.userData.gamepad.buttons[1] && R.userData.gamepad.buttons[1].pressed), g = !!controls.desk.keys.KeyG;
    const ev = [];
    if (raw.vr) {
      if (grip && !gripWas) { pick = mateAt(); if (pick) buzz('right', 0.3, 30); }
      if (!grip && gripWas && pick) { const s = grass(); if (s && Math.hypot(s.x - pick.x, s.z - pick.z) > 3) sendRun(w, pick.id, s, ev); pick = null; }
      gripWas = grip;
    } else if (g && !gWas) {
      if (!pick) pick = mateAt();
      else { const s = grass(); if (s) sendRun(w, pick.id, s, ev); pick = null; }
    }
    gWas = g;
    onEvents(ev);
    picked.visible = !!pick; if (pick) picked.position.set(pick.x, 0.04, pick.z);
    const s = pick && grass();
    runTo.visible = !!s; if (s) runTo.position.set(s.x, 0.04, s.z);
  }
  // Y (left controller) / T: your side's mentality, defensive → balanced → attacking
  let tWas = false;
  function mentality(raw) {
    const t = !!controls.desk.keys.KeyT, hit = (raw.vr && raw.restart) || (t && !tWas); tWas = t;
    if (!hit) return;
    const m = w.tactics.home.mentality >= 1 ? -1 : w.tactics.home.mentality + 1;
    setTactic(w, 'home', 'mentality', m);
    hud.banner(TACTIC_LABELS.mentality[m + 1], 1.2, 'good', 'Mentality'); sfx('whistle', 0.3);
  }

  // ---- start: enter VR (a click), or play in the browser ----
  const vrOk = await vrSupported();
  $('load').hidden = true; $('start').hidden = false;
  $('goVR').disabled = !vrOk; if (!vrOk) $('goVR').textContent = 'VR not available here';
  let started = false;
  const begin = () => { started = true; $('start').hidden = true; startAudio(); turnToAttack(); };
  $('goVR').onclick = async () => { try { await enterVR(renderer); begin(); } catch (e) { $('vrnote').textContent = `The headset said no: ${e.message}`; } };
  $('goBrowser').onclick = () => { begin(); controls.desk.lock(); $('keys').hidden = false; };
  canvas.addEventListener('click', () => { if (started && !renderer.xr.isPresenting) controls.desk.lock(); });

  // ---- the frame ----
  let t = 0, draw = true, drop = 0, skipping = false;
  const loop = startLoop(renderer, (dt) => {
    t += dt;
    const raw = controls.read();
    if (raw.vr) rig.rotation.y -= raw.turn * 2.4 * dt;
    else { controls.desk.yaw -= raw.turn * 2.2 * dt; camera.position.set(0, 1.72 - drop, 0); camera.rotation.set(controls.desk.pitch, controls.desk.yaw, 0); }
    if (raw.skip || (!raw.vr && controls.desk.keys.KeyN && !ringKey.was)) showGuide = !showGuide;
    ringKey.was = !!controls.desk.keys.KeyN;

    if (started && !done) {
      pointAndSend(raw); mentality(raw);
      const held = cutting(dt);
      const it = input(raw, dt);
      speed += (heroScale(w) - speed) * Math.min(1, dt * 2.5);
      const sdt = held ? 0 : dt * speed, n = Math.max(1, Math.ceil(sdt / (1 / 60) - 1e-6)), h = sdt / n;
      // sent off: you watch from the touchline; A runs the rest of the match through, 10 s of it a frame
      if (youP.state === 'off' && (raw.knock || raw.nav.ok)) skipping = true;
      if (skipping) for (let i = 0; i < 600 && !done; i++) onEvents(stepBrawl(w, {}, 1 / 60).filter(e => e.type === 'fulltime'));
      else if (!held) for (let i = 0; i < n; i++) { onEvents(stepBrawl(w, it, h)); it.pass = false; it.callMe = false; it.tackle = false; }
    } else if (done) {
      doneT += dt;
      if (doneT > 1 && (raw.knock || raw.nav.ok)) location.reload();                   // A: again
      if (doneT > 1 && (raw.drag || raw.nav.back)) location.href = location.pathname + location.search.replace(/[?&]play=1/, '');   // B: menu
    }

    // the rig under your player's head (the headset's own offset in the room taken out)
    const c = Math.cos(rig.rotation.y), s = Math.sin(rig.rotation.y);
    const hx = raw.vr ? camera.position.x * c + camera.position.z * s : 0, hz = raw.vr ? -camera.position.x * s + camera.position.z * c : 0;
    rig.position.set(youP.x - hx, raw.vr ? -drop : 0, youP.z - hz);

    view.update(dt * speed, t);        // (animation at the sim's pace, fast-forward included)
    you.root.visible = you.shadow.visible = false;
    // your boots face where you run, else where you look
    placeModel(feet, youP);
    const sp = Math.hypot(youP.vx, youP.vz);
    feet.root.rotation.y = sp > 0.5 ? Math.atan2(youP.vx, youP.vz) : Math.atan2(look.x, look.z);
    feet.root.visible = feet.shadow.visible = youP.state === 'up' || youP.state === 'getup';
    animate(feet, youP, dt * speed, t, false, false, w.ball, w.owner === w.fixed && !youP.holding);
    // your tackle: your boot goes out to the ball; a slide takes you down to the grass and back (game/brawl/tackle.js)
    if (youP.lunge || feet.tk) { feet.root.rotation.y = Math.atan2(youP.fx, youP.fz); poseTackle(feet, youP, dt * speed, w.ball, true); }
    drop = tackleDrop(feet);

    const g = guideSpot(w);
    guide.visible = showGuide && !!g && w.phase === 'play' && Math.hypot(g.x - youP.x, g.z - youP.z) > 2.5;
    if (guide.visible) guide.position.set(g.x, 0.03, g.z);
    const q = w.owner === w.fixed && w.phase === 'play' ? bestPass(w, youP, { x: look.x, z: look.z }) : null;
    target.visible = !!q;
    if (q) target.position.set(q.x, 0.035, q.z);

    stadium.update(dt, t, w.ball);
    headPose(); weather.update(t, head);
    hud.update(dt, w, clockText(w), w.charge || 0, strip());
    if (raw.vr) hands.update();
    if (draw) renderer.render(scene, camera);
  });

  window.vr11 = { w, models, camera, rig, renderer, stadium, loop, hud, desk: controls.desk, step: (dt, d = true) => { draw = d; if (loop.step) loop.step(dt); draw = true; } };      // for tools and the console
}
