// Auffälligkeiten in Tagesschlusskursen. Dieselbe Rechnung nutzt die Seite und der Abendlauf. Beschreibend, keine Empfehlung.
const Signale = (() => {
  const KIND = { ma: 'Trendwechsel (200-Tage-Schnitt)', hl: 'Neues Jahreshoch oder Jahrestief', tag: 'Ungewöhnlich großer Tagessprung', rsi: 'Stark gestiegen oder gefallen (RSI)' };
  const TEXT = {
    'ma+': ['steigt über den 200-Tage-Schnitt', 'Der Kurs liegt wieder über seinem Durchschnitt der letzten 200 Tage. Viele sehen das als Zeichen für einen Aufwärtstrend.'],
    'ma-': ['fällt unter den 200-Tage-Schnitt', 'Der Kurs liegt jetzt unter seinem Durchschnitt der letzten 200 Tage. Viele sehen das als Zeichen für einen Abwärtstrend.'],
    'hl+': ['auf dem höchsten Stand seit einem Jahr', 'So hoch hat der Kurs seit einem Jahr nicht geschlossen.'], 'hl-': ['auf dem tiefsten Stand seit einem Jahr', 'So tief hat der Kurs seit einem Jahr nicht geschlossen.'],
    'tag+': ['macht einen ungewöhnlich großen Sprung nach oben', 'Die Bewegung war viel größer als an normalen Tagen. Oft steckt eine Nachricht dahinter.'], 'tag-': ['fällt ungewöhnlich stark', 'Die Bewegung war viel größer als an normalen Tagen. Oft steckt eine Nachricht dahinter.'],
    'rsi+': ['ist zuletzt sehr schnell gestiegen', 'Der RSI liegt über 70. Das zeigt Tempo, sagt aber nicht, wann eine Pause kommt.'], 'rsi-': ['ist zuletzt sehr schnell gefallen', 'Der RSI liegt unter 30. Das zeigt Tempo, sagt aber nicht, wann es dreht.']
  };
  const YEAR = 250, QUIET = 20, AHEAD = 21;
  function scan(t) {
    const { d, c } = t, out = []; if (c.length < 210) return out;
    const m = Calc.sma(c, 200), r = Calc.rsi(c), hi = {}, lo = {}; let lh = -99, ll = -99;
    for (let i = 1; i < c.length; i++) {
      const add = k => out.push({ i, d: d[i], k, r: c[i] / c[i - 1] - 1 });
      if (m[i - 1] != null) { if (c[i] > m[i] && c[i - 1] <= m[i - 1]) add('ma+'); if (c[i] < m[i] && c[i - 1] >= m[i - 1]) add('ma-'); }
      if (i >= YEAR) { const w = c.slice(i - YEAR, i); if (c[i] > Math.max(...w)) { if (i - lh > QUIET) add('hl+'); lh = i; } if (c[i] < Math.min(...w)) { if (i - ll > QUIET) add('hl-'); ll = i; } }
      if (i > 60) { const s = Calc.sd(Calc.rets(c.slice(i - 61, i))), x = c[i] / c[i - 1] - 1; if (s > 0 && Math.abs(x) > 3 * s) add(x > 0 ? 'tag+' : 'tag-'); }
      if (r[i - 1] != null) { if (r[i] > 70 && r[i - 1] <= 70) add('rsi+'); if (r[i] < 30 && r[i - 1] >= 30) add('rsi-'); }
    }
    return out;
  }
  // Was geschah einen Monat nach früheren gleichen Signalen? Nur Fälle, die vor diesem Signal schon ganz vorbei waren.
  function after(t, all, s) { const p = all.filter(x => x.k === s.k && x.i + AHEAD <= s.i).map(x => t.c[x.i + AHEAD] / t.c[x.i] - 1); return { n: p.length, up: p.filter(x => x > 0).length, avg: p.length ? p.reduce((a, b) => a + b, 0) / p.length : null }; }
  const kinds = docs => { const a = Object.values(docs).find(o => o.k === 'a'); return a && Array.isArray(a.t) ? a.t.filter(k => KIND[k]) : ['ma', 'hl', 'tag']; };
  function mine(docs) { const q = {}, s = new Set(); for (const o of Object.values(docs)) { if (o.k === 'w') s.add(o.sym); if (o.k === 't' && o.type !== 'div') q[o.sym] = (q[o.sym] || 0) + (o.type === 'buy' ? o.qty : -o.qty); if (o.k === 'g') s.add('EUNL'); } for (const k in q) if (q[k] > 1e-9) s.add(k); return s; }
  const STD = ['DAX', 'SPX', 'EUNL'];
  function list(T, syms, ks, from) { const out = []; for (const s of syms) { const t = T[s]; if (!t) continue; const a = scan(t); for (const x of a) if (x.d >= from && ks.includes(x.k.slice(0, -1))) out.push({ sym: s, name: t.name.split(',')[0], ...x, txt: TEXT[x.k][0], why: TEXT[x.k][1], past: after(t, a, x) }); } return out.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : Math.abs(b.r) - Math.abs(a.r)); }
  function ui(h) {
    const { $, C, esc, day, sg, pct, docs, put, toast, model } = h, U = h.ui, st = U.sig ??= { mine: 0, days: 10, n: 15 };
    const html = () => { const ks = kinds(docs()); return `<section><h2>Signale</h2><p>Jeden Abend werden alle Kurse auf Auffälligkeiten geprüft. ${'Neue Signale siehst du hier auf der Seite. Mitteilungen gibt es in dieser Fassung nicht.'}</p><details class="gl"><summary>Auswahl ändern</summary><div class="ckr">${Object.entries(KIND).map(([k, l]) => `<label class="ck"><input type="checkbox" id="s-${k}" ${ks.includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</div></details><div class="ckr"><label class="ck"><input type="checkbox" id="s-mine" ${st.mine ? 'checked' : ''}>Nur Depot und Favoriten zeigen</label></div><div id="sigs"></div></section>`; };
    function part() {
      const el = $('sigs'); if (!el) return; const T = model().T, m = mine(docs()), all = Object.values(T).filter(t => t.c.length > 210), last = all.map(t => t.d.at(-1)).sort().at(-1); if (!last) { el.innerHTML = '<p>Gerade sind keine Kurse da.</p>'; return; }
      const L = list(T, all.map(t => t.sym).filter(s => !st.mine || m.has(s)), kinds(docs()), C.iso(new Date(Date.parse(last + 'T12:00') - st.days * 864e5))), G = {}; L.slice(0, st.n ||= 15).forEach(x => (G[x.d] ||= []).push(x));
      const past = p => p.n < 4 ? 'Früher gab es dieses Signal hier zu selten für einen Vergleich.' : `Früher ${p.n}-mal: Einen Monat später stand der Kurs ${p.up}-mal höher, im Schnitt ${sg(p.avg, pct)}.`;
      el.innerHTML = (L.length ? Object.entries(G).map(([d, a]) => `<h3>${day(d)}</h3>${a.map(x => `<details class="si"><summary>${esc(x.name)} <b>${x.txt}</b> (${sg(x.r, pct)} am Tag)${m.has(x.sym) ? ' <span class="hit">Dein Titel</span>' : ''}</summary><p>${x.why}</p><p class="dim">${past(x.past)}</p>${h.ki(x)}<p><button class="t" data-a="open" data-v="${esc(x.sym)}">Chart ansehen</button></p></details>`).join('')}`).join('') + (L.length > st.n ? `<p style="margin-top:14px"><button data-a="sigmehr">Mehr anzeigen (${L.length - st.n})</button></p>` : '') : `<p>In den letzten ${st.days} Tagen gab es dazu nichts Auffälliges.</p>`) + `<p class="dim">Geprüft mit Tagesschlusskursen der letzten ${st.days} Tage. Ein Signal ist keine Aufforderung zum Kaufen oder Verkaufen, und frühere Fälle sagen den nächsten nicht voraus.</p>`;
    }
    return { html, part, mehr() { st.n += 30; part(); }, input(e) { const k = e.target.id.slice(2), on = e.target.checked; if (k === 'mine') { st.mine = +on; return part(); } if (!KIND[k]) return; if (U.mode !== 'own') { e.target.checked = !on; return toast('Damit deine Auswahl gespeichert wird, brauchst du ein eigenes Depot.', 'Eigenes Depot starten', () => $('mode').click()); } const s = new Set(kinds(docs())); on ? s.add(k) : s.delete(k); put('a-signale', { k: 'a', t: Object.keys(KIND).filter(x => s.has(x)) }); part(); } };
  }
  const clean = o => Array.isArray(o.t) ? { k: 'a', t: Object.keys(KIND).filter(k => o.t.includes(k)) } : null;
  return { KIND, TEXT, scan, after, kinds, mine, list, ui, clean, STD };
})();
if (typeof module !== 'undefined') module.exports = Signale;
