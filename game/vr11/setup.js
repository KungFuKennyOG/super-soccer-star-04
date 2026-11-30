// The 11 v 11 VR page's setup (a DOM panel in vr11.html, before the stadium is built): your team, the
// opponent, your position, match length and weather. Everything lives in the URL, because the stadium is
// built for one pitch and one ground per page load.
import { NATIONS, CLUBS, byId } from '../../rules/teams.js';
import { POSITIONS } from '../../rules/brawl/fixed.js';

const $ = id => document.getElementById(id);
export const LENGTHS = [['Short (5 min)', 300], ['Normal (8 min)', 480], ['Long (12 min)', 720]];

export function readSetup() {
  const q = new URLSearchParams(location.search);
  const id = (k, d) => (byId(q.get(k) || '') ? q.get(k) : d);
  let home = id('home', 'BRA'), away = id('away', 'GER');
  if (away === home) away = home === 'GER' ? 'BRA' : 'GER';
  const pos = Math.round(+(q.get('pos') || 9));
  return {
    home, away, pos: pos >= 1 && pos <= 10 ? pos : 9,
    len: Math.max(60, +(q.get('len') || 480)),
    wx: ['rain', 'snow'].includes(q.get('wx')) ? q.get('wx') : 'clear',
    scale: Math.max(0.5, Math.min(1, +(q.get('scale') || 1))),
    play: q.has('play'),
  };
}

export function showSetup(s) {
  $('load').hidden = true; $('setup').hidden = false;
  const fill = (sel, val) => {
    for (const [label, list] of [['Nations', NATIONS], ['Clubs', CLUBS]]) {
      const g = document.createElement('optgroup'); g.label = label;
      for (const t of list) { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name || t.id; g.appendChild(o); }
      sel.appendChild(g);
    }
    sel.value = val;
  };
  fill($('sHome'), s.home); fill($('sAway'), s.away);
  for (const p of POSITIONS.filter(Boolean)) { const o = document.createElement('option'); o.value = p.slot; o.textContent = `${p.code} · ${p.name}`; $('sPos').appendChild(o); }
  $('sPos').value = s.pos;
  for (const [label, secs] of LENGTHS) { const o = document.createElement('option'); o.value = secs; o.textContent = label; $('sLen').appendChild(o); }
  $('sLen').value = LENGTHS.some(([, x]) => x === s.len) ? s.len : 480;
  $('sWx').value = s.wx;
  $('sGo').onclick = () => {
    const q = new URLSearchParams({ home: $('sHome').value, away: $('sAway').value, pos: $('sPos').value, len: $('sLen').value, wx: $('sWx').value, play: 1 });
    if (s.scale !== 1) q.set('scale', s.scale);
    location.href = `${location.pathname}?${q}`;
  };
}
