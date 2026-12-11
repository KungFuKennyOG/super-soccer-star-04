// Hero mode for 11 v 11 in VR (Kenny: fun over realism; the default, "Realistic" in the setup turns it
// off). Measured with a scripted player keeping his position (a striker got about 3 touches and no shots in
// an 8-minute match, 2 to 4% of it on the ball), so hero mode does four things. Pure.
//   - Your teammates play through you: open and ahead of the ball, you're who they look for first; a call is
//     answered from further and more often; a pass meant for you is hard for them to cut out.
//   - You're a bit better than everyone else: quicker, harder shots, your tackles win more, theirs on you
//     less, and they go in on you less often.
//   - A set piece you're not taking is a cut, not a wait: the page fades out, everyone is put in place
//     (cutSetPiece), it fades back in. Nothing moves fast in front of you.
//   - Fast-forward of dead time (heroScale) is OFF unless w.ffwd (a setting): at 2x your own running speeds
//     up too, which in a headset is a sickness risk, and "dead" time is when you're holding your position.
// w.hero is set by createBrawl({ hero: true }) (only with a fixed player).
import { isUp } from './hits.js';
import { dirOf } from './world.js';
import { offsideLine } from './offside.js';
import { snapSetPiece } from './setpiece.js';

export const HERO = {
  passBias: 5,          // bestPass score for you
  look: 0.7,            // chance a teammate on the ball plays it to you on a decision, when you're open
  open: 3.5,            // m: nobody of theirs nearer you than this
  reach: 42,            // m: further than this, he doesn't look for you
  behind: 6,            // m: you can be this far behind him and still be the pass
  callFar: 60,          // m: calls answered from this far (realistic: rules/brawl/fixed.js FIXED.far)
  guard: 0.5,           // m: their men's reach for a pass meant for you (theirs is KICK.pickup otherwise)
  pace: 1.08, shot: 1.12,
  tackleWin: 1.3, tackledWin: 0.6, lungeOnYou: 0.55,
  fast: 2, slow: 1, far: 30,                   // dead time (only with w.ffwd): x2 with the ball over 30 m from you
};

export const isHero = (w, p) => !!w.hero && !!w.fixed && p && p.id === w.fixed;

// Should the teammate p, on the ball, give it to you now? (rules/brawl/ai.js carry calls it on a decision.)
export function lookForYou(w, p, rnd) {
  if (!w.hero || !w.fixed || p.team !== 'home' || p.id === w.fixed) return false;
  const you = w.byId[w.fixed];
  if (!you || !isUp(you)) return false;
  const dir = dirOf(w, 'home'), d = Math.hypot(you.x - p.x, you.z - p.z);
  if (d < 5 || d > HERO.reach || (you.z - p.z) * dir < -HERO.behind) return false;
  if (you.z * dir > offsideLine(w, 'home') + 0.05 && you.z * dir > 0) return false;      // never into offside
  // open where the pass would find him: at his feet, or for a runner going forward, in the space ahead
  // (rules/brawl/kicks.js passTo leads him by his pace): the through ball
  const ahead = (you.z - p.z) * dir, run = you.vz * dir;
  const lead = Math.min(1.2, Math.max(0.2, d / 16)), at = { x: you.x + you.vx * lead, z: you.z + you.vz * lead };
  const foes = w.players.filter(o => o.team !== 'home' && isUp(o) && o.line !== 'gk');
  const openAt = s => Math.min(...foes.map(o => Math.hypot(o.x - s.x, o.z - s.z)));
  if (ahead > 8 && run > 4 && d < HERO.reach + 10 && openAt(at) > 2.5) return rnd() < HERO.look;
  return openAt(you) > HERO.open && rnd() < HERO.look;
}

// The sim's time scale for dead time (the page eases toward it): 1 while you're in it.
export function heroScale(w) {
  if (!w.hero || !w.fixed || !w.ffwd) return 1;
  const you = w.byId[w.fixed];
  if (!you || w.phase !== 'play') return 1;
  if (w.owner === w.fixed || (w.pass && w.pass.to === w.fixed) || w.callT > 0) return 1;
  const b = w.ball, car = w.owner && w.byId[w.owner], at = car || b;
  const d = Math.hypot(at.x - you.x, at.z - you.z), coming = car ? Math.hypot(car.vx, car.vz) * 1.5 : Math.hypot(b.vx, b.vz) * 1.2;
  return d - coming > HERO.far ? HERO.fast : HERO.slow;
}

// Should the page cut past this set piece (a set piece someone else takes, everyone still walking to it)?
export const wantsCut = w => !!w.hero && !!w.fixed && w.phase === 'setpiece' && !!w.sp && !w.sp.so && w.sp.stage === 'walk' && w.sp.taker !== w.fixed;

// The cut itself, at the black: everyone in place.
export const cutSetPiece = w => wantsCut(w) && snapSetPiece(w);
