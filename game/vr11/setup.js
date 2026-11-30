// The 11 v 11 VR page's setup (a DOM panel in vr11.html, before the stadium is built): your team, the
// opponent, your formation and tactics, your position, match length and weather. Everything lives in the
// URL, because the stadium is built for one pitch and one ground per page load. The opponent plays its own
// usual formation and leanings (rules/brawl/formations.js formationFor, tacticsFor).
import { NATIONS, CLUBS, byId } from '../../rules/teams.js';
import { FORMATION_KEYS, TACTICS, TACTIC_LABELS, formationFor, tacticsFor, cleanTactics, positionsFor } from '../../rules/brawl/formations.js';

const $ = id => document.getElementById(id);
export const LENGTHS = [['Short (5 min)', 300], ['Normal (8 min)', 480], ['Long (12 min)', 720]];
const SHORT = { mentality: 'ment', line: 'line', press: 'press', width: 'width', tempo: 'tempo' };

export function readSetup() {
  const q = new URLSearchParams(location.search);
  const id = (k, d) => (byId(q.get(k) || '') ? q.get(k) : d);
  let home = id('home', 'BRA'), away = id('away', 'GER');
  if (away === home) away = home === 'GER' ? 'BRA' : 'GER';
  const form = FORMATION_KEYS.includes(q.get('form')) ? q.get('form') : formationFor(home);
  const ps = positionsFor(form), want = Math.round(+(q.get('pos') ?? -1));
  const pos = ps.some(p => p.slot === want) ? want : (ps.find(p => p.role === 'st') || ps[ps.length - 1]).slot;
  const t = { ...tacticsFor(home) };
  for (const k of TACTICS) if (q.has(SHORT[k])) t[k] = +q.get(SHORT[k]);
  if (q.has('trap')) t.trap = q.get('trap') === '1';
  return {
    home, away, form, pos, tactics: cleanTactics(t),
    len: Math.max(60, +(q.get('len') || 480)),
    wx: ['rain', 'snow'].includes(q.get('wx')) ? q.get('wx') : 'clear',
    scale: Math.max(0.5, Math.min(1, +(q.get('scale') || 1))),
    hero: q.get('hero') !== '0',
    ff: q.get('ff') === '1',
    play: q.has('play'),
  };
}

export function showSetup(s) {
  $('load').hidden = true; $('setup').hidden = false;
  const opt = (sel, value, text) => { const o = document.createElement('option'); o.value = value; o.textContent = text; sel.appendChild(o); };
  const fill = (sel, val) => {
    for (const [label, list] of [['Nations', NATIONS], ['Clubs', CLUBS]]) {
      const g = document.createElement('optgroup'); g.label = label;
      for (const t of list) opt(g, t.id, t.name || t.id);
      sel.appendChild(g);
    }
    sel.value = val;
  };
  fill($('sHome'), s.home); fill($('sAway'), s.away);
  for (const k of FORMATION_KEYS) opt($('sForm'), k, k);
  $('sForm').value = s.form;
  const positions = keep => {
    const sel = $('sPos'), was = keep ?? +sel.value; sel.innerHTML = '';
    const ps = positionsFor($('sForm').value);
    for (const p of ps) opt(sel, p.slot, `${p.code} · ${p.name}`);
    // keep the same kind of player if the new shape has one, else a striker
    const old = keep == null ? positionsFor(sel.dataset.form || $('sForm').value).find(p => p.slot === was) : null;
    const pick = (old && ps.find(p => p.role === old.role)) || ps.find(p => p.slot === was) || ps.find(p => p.role === 'st') || ps[0];
    sel.value = pick.slot; sel.dataset.form = $('sForm').value;
  };
  positions(s.pos);
  $('sForm').onchange = () => positions();
  // picking your team brings its usual shape and leanings
  $('sHome').onchange = () => { $('sForm').value = formationFor($('sHome').value); positions(); setTac(tacticsFor($('sHome').value)); };
  const tac = $('sTac');
  for (const k of TACTICS) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<label for="t_${k}">${k[0].toUpperCase() + k.slice(1)}</label><select id="t_${k}"></select>`;
    tac.appendChild(row);
    TACTIC_LABELS[k].forEach((l, i) => opt($(`t_${k}`), i - 1, l[0] + l.slice(1).toLowerCase()));
  }
  const trapRow = document.createElement('div'); trapRow.className = 'row';
  trapRow.innerHTML = '<label for="t_trap">Offside trap</label><select id="t_trap"><option value="0">Off</option><option value="1">On</option></select>';
  tac.appendChild(trapRow);
  const setTac = t => { for (const k of TACTICS) $(`t_${k}`).value = t[k]; $('t_trap').value = t.trap ? 1 : 0; };
  setTac(s.tactics);
  for (const [label, secs] of LENGTHS) opt($('sLen'), secs, label);
  $('sLen').value = LENGTHS.some(([, x]) => x === s.len) ? s.len : 480;
  $('sWx').value = s.wx;
  $('sStyle').value = s.hero ? '1' : '0';
  $('sFf').value = s.ff ? '1' : '0';
  $('sGo').onclick = () => {
    const q = new URLSearchParams({ home: $('sHome').value, away: $('sAway').value, form: $('sForm').value, pos: $('sPos').value, len: $('sLen').value, wx: $('sWx').value });
    for (const k of TACTICS) q.set(SHORT[k], $(`t_${k}`).value);
    q.set('trap', $('t_trap').value);
    q.set('hero', $('sStyle').value);
    q.set('ff', $('sFf').value);
    if (s.scale !== 1) q.set('scale', s.scale);
    q.set('play', 1);
    location.href = `${location.pathname}?${q}`;
  };
}
