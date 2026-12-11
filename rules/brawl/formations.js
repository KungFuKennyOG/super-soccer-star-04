// Formations, roles and team tactics for the 11 v 11 (flat and VR). Pure data and small helpers.
//
// A formation is 11 slots: [x as a share of the half-width (< 0 is the left as the side attacks), depth from
// its own goal line as a share of the pitch length (0 own line, 0.5 halfway), role]. Where a man goes during
// play is worked out from his slot, his role and his side's tactics in rules/brawl/shape.js.
//
// A role says what kind of player he is: which line he belongs to (the sim's 'gk' / 'def' / 'mid' / 'fwd'),
// how far he pushes on when his side has the ball (push, a share of the pitch), how wide he plays then (wide,
// x his slot's x), how far he drifts toward the ball's side (roam), and what he does: overlap (a full back or
// wing back running past the wide man on his side), screen (a holding mid sitting between the ball and his
// goal), run (a forward running beyond the last man), mark (picks up a runner near his box).
export const ROLE = {
  gk: { line: 'gk', name: 'Goalkeeper', push: 0, wide: 1, roam: 0 },
  cb: { line: 'def', name: 'Centre back', push: 0.1, wide: 1.05, roam: 0, mark: true },
  fb: { line: 'def', name: 'Full back', push: 0.16, wide: 1.15, roam: 0, overlap: true, mark: true },
  wb: { line: 'mid', name: 'Wing back', push: 0.22, wide: 1.18, roam: 0, overlap: true, mark: true },
  dm: { line: 'mid', name: 'Holding mid', push: 0.07, wide: 0.75, roam: 0.15, screen: true, mark: true },
  cm: { line: 'mid', name: 'Centre mid', push: 0.18, wide: 0.95, roam: 0.15 },
  am: { line: 'mid', name: 'Attacking mid', push: 0.2, wide: 0.7, roam: 0.45 },
  wm: { line: 'mid', name: 'Wide mid', push: 0.2, wide: 1.12, roam: 0 },
  w: { line: 'fwd', name: 'Winger', push: 0.14, wide: 1.15, roam: 0, run: true },
  st: { line: 'fwd', name: 'Striker', push: 0.12, wide: 0.9, roam: 0.1, run: true },
};

const BACK4 = [[0, 0.015, 'gk'], [-0.72, 0.17, 'fb'], [-0.26, 0.14, 'cb'], [0.26, 0.14, 'cb'], [0.72, 0.17, 'fb']];
export const FORMATIONS = {
  '4-4-2': {
    slots: [...BACK4, [-0.66, 0.32, 'wm'], [-0.22, 0.29, 'cm'], [0.22, 0.29, 'cm'], [0.66, 0.32, 'wm'], [-0.2, 0.45, 'st'], [0.2, 0.45, 'st']],
    nums: [1, 2, 5, 6, 3, 7, 4, 8, 11, 9, 10],
  },
  '4-3-3': {
    slots: [...BACK4, [-0.36, 0.3, 'cm'], [0, 0.25, 'dm'], [0.36, 0.3, 'cm'], [-0.7, 0.43, 'w'], [0, 0.46, 'st'], [0.7, 0.43, 'w']],
    nums: [1, 3, 5, 4, 2, 8, 6, 10, 11, 9, 7],
  },
  '4-2-3-1': {
    slots: [...BACK4, [-0.2, 0.25, 'dm'], [0.2, 0.25, 'dm'], [-0.66, 0.37, 'w'], [0, 0.37, 'am'], [0.66, 0.37, 'w'], [0, 0.46, 'st']],
    nums: [1, 3, 5, 4, 2, 6, 8, 11, 10, 7, 9],
  },
  '4-1-2-1-2': {
    slots: [...BACK4, [0, 0.24, 'dm'], [-0.34, 0.3, 'cm'], [0.34, 0.3, 'cm'], [0, 0.37, 'am'], [-0.18, 0.45, 'st'], [0.18, 0.45, 'st']],
    nums: [1, 3, 5, 4, 2, 6, 8, 7, 10, 11, 9],
  },
  '3-5-2': {
    slots: [[0, 0.015, 'gk'], [-0.4, 0.15, 'cb'], [0, 0.13, 'cb'], [0.4, 0.15, 'cb'], [-0.8, 0.27, 'wb'], [-0.26, 0.29, 'cm'], [0, 0.25, 'dm'], [0.26, 0.29, 'cm'], [0.8, 0.27, 'wb'], [-0.18, 0.45, 'st'], [0.18, 0.45, 'st']],
    nums: [1, 4, 5, 6, 3, 8, 7, 10, 2, 9, 11],
  },
  '5-3-2': {
    slots: [[0, 0.015, 'gk'], [-0.8, 0.19, 'wb'], [-0.38, 0.15, 'cb'], [0, 0.13, 'cb'], [0.38, 0.15, 'cb'], [0.8, 0.19, 'wb'], [-0.33, 0.3, 'cm'], [0, 0.27, 'dm'], [0.33, 0.3, 'cm'], [-0.18, 0.44, 'st'], [0.18, 0.44, 'st']],
    nums: [1, 3, 4, 5, 6, 2, 8, 7, 10, 9, 11],
  },
};
export const FORMATION_KEYS = Object.keys(FORMATIONS);

// Each side's usual shape, picked loosely from how these sides set up around 2000-2006 (not researched
// match by match: a starting point, changeable in the menu). Everyone else plays 4-4-2.
const USUAL = {
  BRA: '3-5-2', GER: '3-5-2', ARG: '3-5-2', NED: '4-3-3', POR: '4-2-3-1', ESP: '4-2-3-1', FRA: '4-2-3-1',
  ITA: '4-1-2-1-2', CRO: '3-5-2', DEN: '4-3-3', NGA: '4-3-3', CMR: '4-3-3', KOR: '3-5-2', MEX: '5-3-2', URU: '4-4-2',
  MAD: '4-2-3-1', BAR: '4-3-3', MRB: '4-1-2-1-2', TUR: '4-4-2', MBB: '4-4-2', AMS: '4-3-3', PRT: '4-1-2-1-2',
  LDB: '4-3-3', LDR: '4-4-2', LIV: '4-4-2', MAN: '4-4-2', MUN: '4-4-2', DOR: '3-5-2', IST: '4-4-2',
};
export const formationFor = id => USUAL[id] || '4-4-2';

// Team tactics, each -1 / 0 / 1 (the FIFA 04 sliders, cut to three steps):
//   mentality  defensive / balanced / attacking: the whole shape sits deeper or pushes on
//   line       deep / normal / high: where the back four holds
//   press      low / normal / high: how many go for the ball and from where
//   width      narrow / normal / wide: how far apart they spread with the ball
//   tempo      patient / normal / direct: short and safe, or forward early and long
// trap: the back line steps up together as the ball goes back (to catch their men offside).
export const TACTICS = ['mentality', 'line', 'press', 'width', 'tempo'];
export const TACTIC_LABELS = {
  mentality: ['DEFENSIVE', 'BALANCED', 'ATTACKING'], line: ['DEEP', 'NORMAL', 'HIGH'], press: ['LOW', 'NORMAL', 'HIGH'],
  width: ['NARROW', 'NORMAL', 'WIDE'], tempo: ['PATIENT', 'NORMAL', 'DIRECT'],
};
export const DEFAULT_TACTICS = { mentality: 0, line: 0, press: 0, width: 0, tempo: 0, trap: false };
// The AI sides' own leanings (same loose basis as USUAL).
const LEAN = {
  ITA: { mentality: -1, trap: true }, GRE: { mentality: -1, line: -1 }, BRA: { mentality: 1, tempo: 1 }, NED: { width: 1, mentality: 1 },
  ARG: { press: 1 }, ENG: { tempo: 1 }, GER: { tempo: 1 }, ESP: { tempo: -1 }, POR: { width: 1 }, MEX: { mentality: -1 },
  BAR: { tempo: -1, width: 1, press: 1 }, MRB: { line: 1, trap: true }, TUR: { mentality: -1 }, MBB: { mentality: -1 },
  MAD: { mentality: 1 }, LIV: { press: 1, tempo: 1 }, DOR: { press: 1 }, AMS: { width: 1, line: 1 },
};
export const tacticsFor = id => ({ ...DEFAULT_TACTICS, ...(LEAN[id] || {}) });

// Clamp a tactics object to its steps.
export function cleanTactics(t = {}) {
  const out = { ...DEFAULT_TACTICS };
  for (const k of TACTICS) if (Number.isFinite(+t[k])) out[k] = Math.max(-1, Math.min(1, Math.round(+t[k])));
  out.trap = !!t.trap && t.trap !== '0' && t.trap !== 'false';
  return out;
}

// The short code and name for a slot, as the menu and the HUD show it: LB, LCB, CB, RCB, RB, LWB, CDM,
// LCM, CAM, LM, LW, LS, ST...
export function slotLabel(key, slot) {
  const f = FORMATIONS[key] || FORMATIONS['4-4-2'], [x, , role] = f.slots[slot];
  const same = f.slots.filter(s => s[2] === role), side = x < -0.1 ? 'L' : x > 0.1 ? 'R' : '';
  const CODE = { gk: 'GK', cb: 'CB', fb: 'B', wb: 'WB', dm: 'DM', cm: 'CM', am: 'AM', wm: 'M', w: 'W', st: 'S' };
  let code;
  if (role === 'gk') code = 'GK';
  else if (role === 'fb' || role === 'wb' || role === 'wm' || role === 'w') code = side + CODE[role];
  else if (role === 'st') code = same.length > 1 ? `${side}S` : 'ST';
  else if (role === 'dm' && same.length === 1) code = 'CDM';
  else if (role === 'am') code = 'CAM';
  else code = same.length > 1 && side ? side + CODE[role] : `C${CODE[role]}`.replace('CCB', 'CB');
  const where = { L: ' (left)', R: ' (right)', '': '' }[side];
  return { slot, code, role, name: ROLE[role].name + (same.length > 1 && role !== 'fb' && role !== 'wb' && role !== 'wm' && role !== 'w' ? where : '') };
}
export const positionsFor = key => (FORMATIONS[key] || FORMATIONS['4-4-2']).slots.map((s, i) => slotLabel(key, i)).filter(p => p.role !== 'gk');
