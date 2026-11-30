// The menus, built for the headset (Kenny, Nov 2026: VR is the main UI, so no flat TV screen hung in the air).
// One canvas is painted per screen (game/ps2/menudraw.js) and shown as three glass panels curved round you in the
// stadium: the title bar floating above and leaning in, the screen itself in front, and the hints and ticker on a
// console tipped up to you below. Nothing is behind the middle panel but the ground. Beside them stand things, not
// pictures: a life-size player in your kit on a turntable to your right, and the cup on its plinth to your left in
// the cup modes. Look at a row to put the pick on it (the game aims with your head everywhere else too); the stick
// or the arrow keys do the same; A / X / Enter picks, B / Esc goes back (never a trigger: a held one would fire a
// shot at kick-off). Panels drop and rise into place when a screen opens, rows arrive one after another, the pick
// glides. The browser gets the same layout.
import * as THREE from 'three';
import { buildPlinth } from './ps2/props.js';
import { buildTrophy2, buildPlinth2, REST_Y } from './ps2/trophies.js';
import { YEAR, uiTex, uiMat, setAccent, ACC, TICK, text, measure, PAL, ease } from './ps2/ui.js';
import { MW, MH, paintMode, paintSettings, paintTeam, paintHub, paintMessage } from './ps2/menudraw.js';
import { buildPlayer2 as buildPlayer } from './ps2/player.js';
import { pickSquad } from '../rules/looks.js';
import { nationToward, byId } from '../rules/teams.js';
import { currentFixture } from '../rules/cup.js';
import { WEATHER_SETTING } from '../rules/weather.js';
import { DIFFICULTY } from '../rules/tuning.js';
import { STEPS } from '../rules/tutorial.js';
import { LOCKER } from './display.js';
import { loadBest } from './results.js';
import { sfx } from './audio.js';

const CUP_NAMES = { world: `WORLD CUP ${YEAR}`, club: 'CHAMPIONS CUP', attack: 'SCORE ATTACK' };
export const MODES = [
  { id: 'attack', name: 'SCORE ATTACK', sub: 'BEAT YOUR HIGH SCORE' },
  { id: 'world', name: `WORLD CUP ${YEAR}`, sub: '32 NATIONS: GROUPS + KNOCKOUTS' },
  { id: 'club', name: 'CHAMPIONS CUP', sub: '16 CLUBS: STRAIGHT KNOCKOUTS' },
  { id: 'training', name: 'TRAINING', sub: 'LEARN AND TEST EVERY MOVE' },
  { id: 'settings', name: 'SETTINGS', sub: 'OPTIONS AND YOUR LOCKER' },
];

// Settings, changed with left/right. Locker rows only offer what you've unlocked.
export const LENGTHS = [{ name: 'SHORT', mul: 0.6 }, { name: 'NORMAL', mul: 1 }, { name: 'LONG', mul: 1.5 }, { name: 'EPIC', mul: 2.5 }];
export const COMMENTARY = ['OFF', 'TEXT', 'VOICE'];
export const REPLAYS = ['OFF', 'ON'];
export const JUICE = ['OFF', 'ON'];
export const SKILLS = ['OFF', 'GESTURE', 'GRIP + GESTURE'];
export const ROWS = [
  { key: 'difficulty', name: 'DIFFICULTY', opts: DIFFICULTY.map(d => d.name) },
  { key: 'length', name: 'MATCH LENGTH', opts: LENGTHS.map(l => l.name) },
  { key: 'commentary', name: 'COMMENTARY', opts: COMMENTARY }, { key: 'replays', name: 'GOAL REPLAYS', opts: REPLAYS },
  { key: 'juice', name: 'HIT EFFECTS', opts: JUICE }, { key: 'skills', name: 'SKILL MOVES', opts: SKILLS },
  { key: 'weather', name: 'WEATHER', opts: WEATHER_SETTING },
  ...Object.entries(LOCKER).map(([k, l]) => ({ key: k, name: l.name, opts: l.options, locker: true })),
];
/* ---------- the panels: pieces of a cylinder round you, each showing a rectangle of the one canvas ---------- */

const R = 2.5, ARC = 2.3, M = ARC / MW;        // metres from you, metres of arc across the canvas, metres per canvas px
const TOP = Math.round(MH * 0.16), BOT = MH - Math.round(MH * 0.2);
// The canvas rows y0..y1 (or, with o.own, a texture of its own) on a strip bent round the viewer at the origin,
// centred at height 0. tilt leans its top edge toward you (+) or away (-). x0..x1: the canvas columns it spans.
function arcGeo(y0, y1, { tilt = 0, x0 = 0, x1 = MW, own = false, lift = 0, segs = 28 } = {}) {
  const pos = [], uv = [], idx = [], H = (y1 - y0) * M;
  for (let i = 0; i <= segs; i++) for (let j = 0; j <= 1; j++) {
    const fx = (x0 + (x1 - x0) * i / segs) / MW, th = (0.5 - fx) * ARC / R, s = (0.5 - j) * H, rad = R - lift - s * Math.sin(tilt);
    pos.push(Math.sin(th) * rad, s * Math.cos(tilt), Math.cos(th) * rad);
    uv.push(own ? i / segs : fx, own ? 1 - j : 1 - (y0 + (y1 - y0) * j) / MH);
  }
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const TILT = { top: 0.22, foot: -0.5 };
// where each panel's middle is, up from the middle panel's
const AT = { top: ((BOT - TOP) / 2 + TOP / 2) * M + 0.07, foot: -((BOT - TOP) / 2 + (MH - BOT) / 2) * M - 0.09 };

const TIPS = ['Raise a hand to call for the ball', 'A quick tap of the trigger chips the keeper', 'Two skill moves, then score: Joga Bonita, +300 each', 'Look up and pull the trigger under a dropping ball for a bicycle kick',
  'Headers aim themselves inside 22 metres', 'Let go of the pass when the ring meets the circle', 'Mix your skill moves: a defender reads the same one twice', 'Stars matter: a five-star keeper holds more'];

export function createMenus(scene, camera, renderer = null) {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH;
  const ctx = c.getContext('2d'), tex = uiTex(c);
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const piece = (y0, y1, tilt) => { const m = new THREE.Mesh(arcGeo(y0, y1, { tilt }), uiMat(tex, { side: THREE.DoubleSide })); m.renderOrder = 12; root.add(m); return m; };
  const top = piece(0, TOP, TILT.top), mid = piece(TOP, BOT, 0), foot = piece(BOT, MH, TILT.foot);

  // the ticker's line: a texture of its own that runs along the foot of the console
  const tk = document.createElement('canvas'), tkx = tk.getContext('2d');
  const tkTex = uiTex(tk, { mips: false }); tkTex.wrapS = THREE.RepeatWrapping;
  const tkY0 = MH - TICK.h, tkX0 = TICK.tab + 16, tkS = (MH - BOT) / 2 - TICK.h / 2;           // (how far down the console it sits, px from its middle)
  const tick = new THREE.Mesh(arcGeo(tkY0, MH, { tilt: TILT.foot, x0: tkX0, own: true, lift: 0.004 }), uiMat(tkTex, { side: THREE.DoubleSide }));
  tick.renderOrder = 13; foot.add(tick);
  // (it lies on the console's surface: the same strip, shifted down and out along the tilt)
  tick.position.set(0, -tkS * M * Math.cos(TILT.foot), 0); tick.scale.setScalar(1 + tkS * M * Math.sin(TILT.foot) / R); tick.scale.y = 1;
  function tickerLine() {
    const best = loadBest(), line = [...(best ? [`Score Attack best: ${best}`] : []), ...TIPS].join('     ·     ') + '     ·     ';
    const w = Math.min(4096, Math.ceil(measure(tkx, line, 20, { weight: 500 })));
    tk.width = w; tk.height = TICK.h;
    text(tkx, line, 0, TICK.h / 2, { size: 20, weight: 500, color: PAL.soft });
    tkTex.repeat.x = (MW - tkX0) / w; tkTex.needsUpdate = true;
  }

  // where you're looking on the middle panel: a small gold ring
  const dotC = document.createElement('canvas'); dotC.width = dotC.height = 64;
  { const d = dotC.getContext('2d'); d.lineWidth = 7; d.strokeStyle = 'rgba(0,0,0,0.6)'; d.beginPath(); d.arc(32, 32, 21, 0, 7); d.stroke(); d.lineWidth = 4; d.strokeStyle = PAL.gold; d.stroke(); }
  const dot = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), uiMat(uiTex(dotC), { depthTest: false })); dot.renderOrder = 14; dot.visible = false; root.add(dot);

  // the turntable to your right: a plinth and whoever's kit you're looking at; the cup to your left
  const table3d = new THREE.Group(); root.add(table3d);
  table3d.add(buildPlinth().group);                    // game/ps2/props.js: top at 0.18 m
  const cupStand = new THREE.Group(); cupStand.visible = false; root.add(cupStand);
  const cups = {};
  let model = null, modelFor = null, cupKind = null, team = null;

  const head = new THREE.Vector3(), dir = new THREE.Vector3(), inv = new THREE.Matrix4();
  let screen = null, sel = 0, data = {}, blink = 0, midY = 1.5;
  let enterT = 9, swapT = 9, selPos = 0, hits = [], gazeI = -1, frame = 0;
  const ENTER = 0.55, SWAP = 0.3, PROP = 38 * Math.PI / 180;

  function place() {
    camera.getWorldPosition(head); camera.getWorldDirection(dir);
    root.position.set(head.x, 0, head.z); root.rotation.y = Math.atan2(dir.x, dir.z);
    midY = head.y - 0.05;
    table3d.position.set(-Math.sin(PROP) * 2.3, 0, Math.cos(PROP) * 2.3);
    cupStand.position.set(Math.sin(PROP) * 2.3, 0, Math.cos(PROP) * 2.3);
  }

  function showModel(t) {
    if (modelFor === t.id) return;
    if (model) table3d.remove(model.root);
    model = buildPlayer(t.kit, 10, 3 + t.id.charCodeAt(0), { ap: pickSquad(t.id, [10], 0)[10] });   // one of that team's looks (rules/looks.js)
    model.root.position.y = 0.18;
    table3d.add(model.root);
    modelFor = t.id;
  }
  // the cup that goes with what's on screen (a cup run's own, or the cup mode the pick is on), or none
  function showCup(kind) {
    if (kind === cupKind) return;
    cupKind = kind; cupStand.visible = !!kind;
    if (!kind) return;
    if (!cupStand.children.length) cupStand.add(buildPlinth2());
    for (const [k, t] of Object.entries(cups)) t.visible = k === kind;
    if (!cups[kind]) { try { const t = buildTrophy2(kind); t.position.y = REST_Y; cupStand.add(t); cups[kind] = t; } catch (e) { console.warn('menu cup', e); cupStand.visible = false; } }
  }
  const cupFor = () => (screen === 'hub' ? data.cup.kind : screen === 'team' ? (data.mode === 'attack' ? null : data.mode) : screen === 'mode' && ['world', 'club'].includes(MODES[sel].id) ? MODES[sel].id : null);

  /* ---------- drawing (game/ps2/menudraw.js paints; only when something changed or is on the move) ---------- */

  const clockOf = st => { const s = Math.round(120 * (LENGTHS[st.length] || LENGTHS[1]).mul); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const info = () => { const st = data.settings || {}; return { best: loadBest(), clock: clockOf(st), difficulty: (DIFFICULTY[st.difficulty] || DIFFICULTY[1]).name, length: (LENGTHS[st.length] || LENGTHS[1]).name, weather: WEATHER_SETTING[st.weather || 0], drills: STEPS.length }; };
  let shown = '';
  function draw() {
    const moving = enterT < ENTER || swapT < SWAP || Math.abs(selPos - sel) > 0.004;
    const cupName = CUP_NAMES[screen === 'hub' ? data.cup.kind : data.mode];
    const blinkKey = screen === 'team' && data.mode === 'world' ? Math.floor(blink * 4) : 0;   // the map's pulse
    // on the move: every other frame; settled: once
    const key = moving ? `m${frame >> 1}` : `${screen}|${sel}|${blinkKey}|${ACC.key}|${screen === 'settings' ? JSON.stringify(data.settings) : ''}`;
    if (key === shown) return;
    shown = key;
    if (screen !== 'team') setAccent(team ? team.kit : null);
    const a = moving ? { enter: Math.min(1, enterT / ENTER), swap: Math.min(1, swapT / SWAP), selPos } : null, o = { glass: true, a };
    let h = null;
    if (screen === 'mode') h = paintMode(ctx, { modes: MODES, sel, info: info(), ...o });
    else if (screen === 'settings') h = paintSettings(ctx, { rows: ROWS, settings: data.settings, sel, ...o });
    else if (screen === 'team') { paintTeam(ctx, { mode: data.mode, teams: data.teams, sel, blink, cupName, ...o }); showModel(data.teams[sel]); }
    else if (screen === 'hub') paintHub(ctx, { cup: data.cup, blink, cupName, ...o });
    else paintMessage(ctx, { ...data, blink, ...o });
    hits = h || [];
    tex.needsUpdate = true;
  }

  // Which row you're looking at on the middle panel (headset only), and the ring that shows where.
  function gaze() {
    dot.visible = false;
    if (!renderer || !renderer.xr.isPresenting || !hits.length) { gazeI = -1; return -1; }
    root.updateMatrixWorld(); inv.copy(root.matrixWorld).invert();
    camera.getWorldPosition(head).applyMatrix4(inv); camera.getWorldDirection(dir).transformDirection(inv);
    const qa = dir.x * dir.x + dir.z * dir.z, qb = 2 * (head.x * dir.x + head.z * dir.z), qc = head.x * head.x + head.z * head.z - R * R, disc = qb * qb - 4 * qa * qc;
    if (qa < 1e-6 || disc < 0) { gazeI = -1; return -1; }
    const t = (-qb + Math.sqrt(disc)) / (2 * qa), hx = head.x + dir.x * t, hy = head.y + dir.y * t, hz = head.z + dir.z * t;
    const px = (0.5 - Math.atan2(hx, hz) / (ARC / R)) * MW, py = TOP + (0.5 - (hy - midY) / ((BOT - TOP) * M)) * (BOT - TOP);
    if (px < 0 || px > MW || py < TOP || py > BOT) { gazeI = -1; return -1; }
    dot.visible = true; dot.position.set(hx * 0.992, hy, hz * 0.992); dot.lookAt(root.localToWorld(head.set(0, hy, 0)));
    const hit = hits.find(r => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    const was = gazeI; gazeI = hit ? hit.i : -1;
    return gazeI !== was ? gazeI : -1;                   // only as your look arrives on a row: the stick can still move off it
  }

  return {
    get screen() { return screen; },
    get sel() { return sel; },
    get hits() { return hits; },
    // whose colour the menus wear and whose player stands beside them (null: nobody picked yet)
    team(t) { if ((t && t.id) !== (team && team.id)) { team = t; shown = ''; } },
    backdrop(t) { this.team(t); },
    // screen: 'mode' | 'settings' | 'team' | 'hub' | 'message'. data depends on the screen:
    // mode {}, settings { settings }, team { mode, teams, start? },
    // hub { cup }, message { title, lines: [{ text, big?, color? }], ok? }
    open(s, d = {}, at = 0) {
      screen = s; data = d; sel = at; shown = ''; gazeI = -1;
      if (s === 'team' && d.start) sel = Math.max(0, d.teams.findIndex(t => t.id === d.start));
      if (s === 'hub') team = byId(d.cup.user);          // a cup run is in its team's colour whatever came before
      selPos = sel; enterT = 0; swapT = 0;
      root.visible = true;
      if (s !== 'team') { try { showModel(team || byId('MUN')); } catch (e) { console.warn('menu player', e); } }
      showCup(cupFor());
      tickerLine();
      place(); draw();
    },
    close() { screen = null; root.visible = false; },
    // nav: { up, down, left, right, ok, back } edges. Returns an action or null:
    // { mode } | { team } | { play: true } | { quit: true } | { ok: true } | { back: true }
    update(dt, nav) {
      if (!screen) return null;
      blink += dt; frame++; enterT += dt; swapT += dt;
      if (model) model.root.rotation.y += dt * 0.9;
      if (cupStand.visible) for (const t of Object.values(cups)) t.rotation.y -= dt * 0.5;
      tkTex.offset.x = (tkTex.offset.x + dt * 46 / tk.width) % 1;
      // the panels arriving: the title drops in, the console rises, the screen comes forward
      const k = ease(enterT / 0.4);
      top.position.y = midY + AT.top + (1 - k) * 0.22; foot.position.y = midY + AT.foot - (1 - k) * 0.22; mid.position.y = midY;
      mid.scale.set(0.96 + 0.04 * k, 0.96 + 0.04 * k, 0.96 + 0.04 * k);
      top.material.opacity = foot.material.opacity = mid.material.opacity = tick.material.opacity = k;
      table3d.scale.setScalar(0.6 + 0.4 * k); cupStand.scale.setScalar(0.6 + 0.4 * k);
      const before = sel;
      let act = null;
      if (screen === 'mode') {
        const n = MODES.length, g = gaze();
        if (g >= 0) sel = g;
        if (nav.up) sel = (sel + n - 1) % n;
        if (nav.down) sel = (sel + 1) % n;
        if (nav.ok) act = { mode: MODES[sel].id };
      } else if (screen === 'settings') {
        const n = ROWS.length, st = data.settings, g = gaze();
        if (g >= 0) sel = g;
        if (nav.up) sel = (sel + n - 1) % n;
        if (nav.down) sel = (sel + 1) % n;
        const r = ROWS[sel], d = nav.right ? 1 : nav.left ? -1 : 0;
        if (d) {
          const opts = r.opts.map((_, i) => i), at = Math.max(0, opts.indexOf(st[r.key] || 0));
          const to = opts[Math.max(0, Math.min(opts.length - 1, at + d))];
          if (to !== st[r.key]) { st[r.key] = to; act = { settings: st }; sfx('uimove'); }
        }
        if (nav.back) act = { back: true };
      } else if (screen === 'team' && data.mode === 'world') {
        for (const d of ['left', 'right', 'up', 'down']) {
          if (!nav[d]) continue;
          const to = nationToward(data.teams[sel].id, d);
          if (to) sel = data.teams.findIndex(t => t.id === to);
        }
        if (nav.ok) act = { team: data.teams[sel] };
        if (nav.back) act = { back: true };
      } else if (screen === 'team') {
        const n = data.teams.length;
        if (nav.left || nav.up) sel = (sel + n - 1) % n;
        if (nav.right || nav.down) sel = (sel + 1) % n;
        if (nav.ok) act = { team: data.teams[sel] };
        if (nav.back) act = { back: true };
      } else if (screen === 'hub') {
        if (nav.ok && currentFixture(data.cup)) act = { play: true };
        if (nav.back) act = { quit: true };
      } else if (nav.ok) act = { ok: true };
      if (sel !== before) { swapT = 0; sfx('uimove'); showCup(cupFor()); }
      if (act && !act.settings) sfx(act.back || act.quit ? 'uiback' : 'uiok');
      // the pick glides to its row (round the end of the clubs' strip the short way)
      let d = sel - selPos;
      if (screen === 'team' && data.mode !== 'world') { const n = data.teams.length; d = ((d + n / 2) % n + n) % n - n / 2; }
      selPos = Math.abs(d) < 0.004 ? sel : selPos + d * Math.min(1, dt * 16);
      draw();
      return act;
    },
  };
}
