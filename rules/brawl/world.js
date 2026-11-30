// The brawl's world: two sides of 6 or 11, a ball, the score and the clock; where everyone stands at a
// kick-off; where each man's slot in the shape is as the ball moves. Pure.
import { SIZES, CLOCK } from './tuning.js';
import { newBall } from './ball.js';
import { fixPlayer } from './fixed.js';
import { FORMATIONS, ROLE, cleanTactics } from './formations.js';

// Which way a side attacks in z (home toward -z), and where its own goal line is.
// Which way a side attacks in z: home toward -z in the first half, the other way after half time.
export const dirOf = (w, team) => (team === 'home' ? -1 : 1) * (w.half === 2 ? -1 : 1);
export const ownLine = (w, team) => -dirOf(w, team) * w.L;
export const other = team => (team === 'home' ? 'away' : 'home');

// n: 6 or 11. chaos: 0 is plain football (a tackle wins the ball, nobody leaves the ground); above 0 the
// brawl, where hits send men flying, this much further (1 robust). real: how long the match lasts (s).
// formations: { home, away } keys of rules/brawl/formations.js FORMATIONS (11 a side; default 4-4-2).
// tactics: { home, away } (formations.js TACTICS; default all normal). fixed: your slot for the VR game.
export function createBrawl({ n = 11, chaos = 0, real = CLOCK.real, knockout = false, fixed = null, formations = {}, tactics = {}, hero = false } = {}) {
  const S = SIZES[n] || SIZES[11];
  const shapeFor = team => {
    if (n === 11) { const f = FORMATIONS[formations[team]] || FORMATIONS['4-4-2']; return { slots: f.slots, nums: f.nums, key: FORMATIONS[formations[team]] ? formations[team] : '4-4-2' }; }
    // 6 a side: its own small shape, each line given a role
    return { slots: S.shape.map(([x, d, line]) => [x, d, line === 'gk' ? 'gk' : line === 'def' ? 'cb' : line === 'fwd' ? 'st' : Math.abs(x) > 0.4 ? 'wm' : 'cm']), nums: S.nums, key: null };
  };
  const sh = { home: shapeFor('home'), away: shapeFor('away') };
  const w = {
    n, W: S.halfW, L: S.halfL, shape: sh.home.slots, shapes: { home: sh.home.slots, away: sh.away.slots }, formation: { home: sh.home.key, away: sh.away.key },
    tactics: { home: cleanTactics(tactics.home), away: cleanTactics(tactics.away) }, orders: {}, chaos: chaos || 1, brawl: chaos > 0, real, knockout, half: 1, firstKick: 'home',
    fouls: { home: 0, away: 0 }, sp: null, so: null, offside: null, restart: null,
    players: [], byId: {}, ball: newBall(), owner: null, lastTeam: null, lastKick: null, noTouch: { team: null, t: 0 },
    score: { home: 0, away: 0 }, t: 0, clock: 0, phase: 'kickoff', phaseT: CLOCK.kickoff, kickoffTeam: 'home',
    ctrl: null, brain: { t: 0 }, seq: 0, stats: { hits: 0, flown: 0, longest: 0 },
  };
  for (const team of ['home', 'away']) sh[team].slots.forEach(([, , pos], i) => {
    const line = ROLE[pos].line;
    const p = {
      id: team[0] + i, team, slot: i, line, pos, num: sh[team].nums[i], role: line === 'gk' ? 'gk' : 'mate',
      x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: dirOf(w, team), stride: Math.random() * 6,
      state: 'up', air: null, downT: 0, getT: 0, lunge: null, cool: 0, noBall: 0, stun: 0, think: Math.random() * 0.2,
      holding: false, throwing: false, save: null, dive: 0, sprint: false, aim: null, kicked: 0, yellow: 0,
    };
    w.players.push(p); w.byId[p.id] = p;
  });
  kickoff(w, 'home');
  if (fixed != null) { fixPlayer(w, fixed); w.hero = !!hero; }        // hero: rules/brawl/hero.js
  return w;
}

export const side = (w, team) => w.players.filter(p => p.team === team);

// A slot's spot when nobody is moving: x across, z from the side's own goal line.
export function homeSpot(w, p) {
  const [sx, d] = (w.shapes ? w.shapes[p.team] : w.shape)[p.slot], dir = dirOf(w, p.team);
  return { x: sx * w.W * -dir, z: ownLine(w, p.team) + dir * d * 2 * w.L };
}

// Everyone back in their own half, the ball on the spot, `team` to kick off: its two most forward men stand
// over the ball.
export function kickoff(w, team) {
  w.kickoffTeam = team; w.owner = null; w.lastTeam = null; w.phase = 'kickoff'; w.phaseT = CLOCK.kickoff;
  Object.assign(w.ball, newBall());
  w.sp = null; w.offside = null;
  for (const p of w.players) {
    if (p.state === 'off') continue;
    const s = homeSpot(w, p), dir = dirOf(w, p.team);
    // pulled back a little, and never over halfway
    let z = s.z - dir * 2;
    if (dir * z > -1) z = -dir * 1;
    Object.assign(p, { x: s.x * 0.9, z, vx: 0, vz: 0, fx: 0, fz: dir, state: 'up', air: null, lunge: null, cool: 0, stun: 0, holding: false, save: null, dive: 0, noBall: 0 });
  }
  const fwd = side(w, team).filter(p => p.line !== 'gk' && p.state !== 'off').sort((a, b) => dirOf(w, team) * (b.z - a.z))[0];
  if (fwd) { fwd.x = 0; fwd.z = -dirOf(w, team) * 0.6; }
  w.taker = fwd ? fwd.id : null;
}

// Where a man should be in open play: rules/brawl/shape.js.
export { shapeSpot } from './shape.js';

// The clock as the scoreboard shows it, 0:00 to 90:00.
export function clockText(w) {
  if (w.phase === 'half') return 'HT';
  if (w.phase === 'shootout') return 'PENS';
  if (w.phase === 'full') return 'FT';
  const m = Math.min(90, (w.clock / w.real) * 90), mm = Math.floor(m), ss = Math.floor((m - mm) * 60);
  return `${mm}:${String(ss).padStart(2, '0')}`;
}
