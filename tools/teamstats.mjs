// How the 11 v 11 AI plays, measured against real football (docs/notes-teamplay.md has the targets and where
// they come from). AI v AI matches by the book, in Node; prints per-match event counts and shape numbers.
//   node tools/teamstats.mjs [matches=4] [secs=240] [home=NED] [away=ENG]
//   RED=home|away@secs  sends a man off at that match time (to measure 10 v 11)
// Shape (outfield men only, settled play, both sides averaged):
//   len / wid  team length (deepest to highest outfielder) and width, in and out of possession (m)
//   dm gap     back line to midfield line, median z of each (m)
//   line       the back line's distance from its own goal, ball at halfway +-10 m, out of possession (m)
//   support    distance from the man on the ball to his nearest and second-nearest teammate (m)
//   open2      share of on-ball time with 2+ teammates within 15 m and no opponent within 2 m of them
import { createBrawl, dirOf, ownLine } from '../rules/brawl/world.js';
import { stepBrawl } from '../rules/brawl/sim.js';
import { formationFor, tacticsFor } from '../rules/brawl/formations.js';
import { sendOff } from '../rules/brawl/fouls.js';
import { reorganise } from '../rules/brawl/reds.js';
import { rng } from '../rules/looks.js';

const [N = 4, LEN = 240, HOME = 'NED', AWAY = 'ENG'] = process.argv.slice(2);
const red = process.env.RED ? { team: process.env.RED.split('@')[0], at: +process.env.RED.split('@')[1] } : null;
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const ev = {}, sh = { lenIn: [], lenOut: [], widIn: [], widOut: [], gap: [], line: [], s1: [], s2: [], open2: 0, onBall: 0 };
const lost = [0, 0, 0], poss = { n: 0, passes: 0, final: 0 }, perSide = { home: { goals: 0, shots: 0, poss: 0 }, away: { goals: 0, shots: 0, poss: 0 } };
for (let m = 0; m < +N; m++) {
  const r = rng(500 + m);
  const w = createBrawl({ n: 11, real: +LEN, formations: { home: formationFor(HOME), away: formationFor(AWAY) }, tactics: { home: tacticsFor(HOME), away: tacticsFor(AWAY) } });
  let reached = false, lastPass = null, i = 0, owner = null, team = null, passes = 0, tick = 0, sent = false;
  while (w.phase !== 'full' && i++ < 60 * (+LEN + 300)) {
    if (red && !sent && w.clock >= red.at && w.phase === 'play') {
      const p = w.players.find(q => q.team === red.team && q.pos === 'cb' && q.state === 'up');
      sendOff(w, p); if (!process.env.NOREORG) reorganise(w, red.team); if (process.env.NODOWN) w.sentOff = null; sent = true;
    }
    for (const e of stepBrawl(w, { auto: true }, 1 / 60, r)) {
      const k = e.type === 'shot' && e.header ? 'header' : e.type;
      ev[k] = (ev[k] || 0) + 1;
      if (e.type === 'card' && e.color === 'red') ev.red = (ev.red || 0) + 1;
      if (e.type === 'goal') perSide[e.team].goals++;
      if (e.type === 'pass' && !w.sp) lastPass = { from: w.byId[e.id], to: e.to && w.byId[e.to] };
      if (e.type === 'received' && lastPass) { const r = w.byId[e.id]; if (r.team === lastPass.from.team) ev.done = (ev.done || 0) + 1; else ev.cut = (ev.cut || 0) + 1; lastPass = null; }
      if (e.type === 'out' && lastPass) { ev.passOut = (ev.passOut || 0) + 1; lastPass = null; }
      if (e.type === 'setpiece') ev['sp_' + e.kind] = (ev['sp_' + e.kind] || 0) + 1;
      if (e.type === 'shot') perSide[w.byId[e.id].team].shots++;
    }
    // possessions: a side keeps it until the other side has it
    const o = w.owner && w.byId[w.owner];
    if (o && o.line !== 'gk' && o.team !== team) {
      if (team) { poss.n++; poss.passes += passes; const third = Math.min(2, Math.floor((w.ball.z - ownLine(w, team)) * dirOf(w, team) / (2 * w.L / 3))); lost[third]++; if (reached) poss.final++; }
      team = o.team; passes = 0; perSide[team].poss++; reached = false;
    }
    if (team && (w.ball.z - ownLine(w, team)) * dirOf(w, team) > 2 * w.L * 2 / 3) reached = true;
    if (o && o.id !== owner && o.team === team && owner && w.byId[owner].team === team) passes++;
    if (o) owner = o.id;
    if (w.phase !== 'play' || ++tick % 6) continue;
    for (const t of ['home', 'away']) {
      const men = w.players.filter(p => p.team === t && p.line !== 'gk' && p.state === 'up');
      if (men.length < 8) continue;
      const dir = dirOf(w, t), own = ownLine(w, t), dep = men.map(p => (p.z - own) * dir), xs = men.map(p => p.x);
      const len = Math.max(...dep) - Math.min(...dep), wid = Math.max(...xs) - Math.min(...xs), has = o && o.team === t;
      (has ? sh.lenIn : sh.lenOut).push(len); (has ? sh.widIn : sh.widOut).push(wid);
      const lineOf = l => med(men.filter(p => p.line === l).map(p => (p.z - own) * dir));
      const d = lineOf('def'), mi = lineOf('mid');
      if (!has && o) sh.gap.push(mi - d);
      const bd = (w.ball.z - own) * dir;
      if (!has && o && Math.abs(bd - w.L) < 10) sh.line.push(d);
    }
    if (o && o.line !== 'gk') {
      const mates = w.players.filter(p => p.team === o.team && p !== o && p.line !== 'gk' && p.state === 'up').map(p => ({ p, d: Math.hypot(p.x - o.x, p.z - o.z) })).sort((a, b) => a.d - b.d);
      sh.s1.push(mates[0].d); sh.s2.push(mates[1].d); sh.onBall++;
      const foes = w.players.filter(p => p.team !== o.team && p.state === 'up');
      const open = mates.filter(q => q.d < 15 && foes.every(f => Math.hypot(f.x - q.p.x, f.z - q.p.z) > 2)).length;
      if (open >= 2) sh.open2++;
    }
  }
}
const per = k => ((ev[k] || 0) / N).toFixed(1);
console.log(`${HOME} v ${AWAY}, ${N} x ${LEN}s${red ? `, red to ${red.team} at ${red.at}s` : ''}`);
console.log(`per match: goals ${per('goal')} through-balls ${per('through')} shots ${per('shot')} headers ${per('header')} saved ${per('saved')} passes ${per('pass')} crosses ${per('cross')} one-twos ${per('onetwo')} tackles ${per('tackled')} fouls ${per('whistle')} cards ${per('card')} reds ${per('red')} offsides ${per('offside')} corners ${per('sp_corner')} throws ${per('sp_throw')}`);
console.log(`passes completed ${per('done')} cut out ${per('cut')} out of play ${per('passOut')} (${(100 * (ev.done || 0) / Math.max(1, (ev.done || 0) + (ev.cut || 0) + (ev.passOut || 0))).toFixed(0)}% complete; real ~80-85%)`);
console.log(`possessions lost in own / middle / final third: ${lost.map(x => (x / N).toFixed(1)).join(' / ')}; reached the final third ${(100 * poss.final / Math.max(1, poss.n)).toFixed(0)}% of possessions`);
console.log(`possessions ${(poss.n / N).toFixed(1)} a match, passes per possession ${((ev.pass || 0) / Math.max(1, poss.n)).toFixed(1)}; home goals/shots/poss ${(perSide.home.goals / N).toFixed(1)}/${(perSide.home.shots / N).toFixed(1)}/${(perSide.home.poss / N).toFixed(0)}, away ${(perSide.away.goals / N).toFixed(1)}/${(perSide.away.shots / N).toFixed(1)}/${(perSide.away.poss / N).toFixed(0)}`);
console.log(`shape: length in ${mean(sh.lenIn).toFixed(1)} out ${mean(sh.lenOut).toFixed(1)} (real ~39 / 27-35); width in ${mean(sh.widIn).toFixed(1)} out ${mean(sh.widOut).toFixed(1)} (real ~52 / ~39); def-mid gap ${mean(sh.gap).toFixed(1)} (real ~10); back line at halfway ${mean(sh.line).toFixed(1)} m from goal (real ~30-35)`);
console.log(`support: nearest ${med(sh.s1).toFixed(1)} m, second ${med(sh.s2).toFixed(1)} m (median); 2+ open options within 15 m ${(100 * sh.open2 / Math.max(1, sh.onBall)).toFixed(0)}% of on-ball time`);
