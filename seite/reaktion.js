// Kursreaktionen: wie stark sich ein Titel an vergangenen Terminen bewegt hat, gerechnet aus Schlusskursen
const Reaktion = (() => {
  const abs = a => a.reduce((s, x) => s + Math.abs(x), 0) / a.length, avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  // w 0: vor oder während des Handels, 1: nach Börsenschluss, 2: Uhrzeit unbekannt, dann zählen zwei Handelstage
  function move(t, date, w) {
    const i = Calc.at(t.d, date), on = i >= 0 && t.d[i] === date, a = w === 2 ? (on ? i - 1 : i) : w === 1 ? i : on ? i - 1 : i, b = w === 2 ? i + 1 : a + 1;
    if (a < 0 || b >= t.c.length || b <= a || Date.parse(t.d[b]) - Date.parse(t.d[a]) > 7 * 864e5) return null;
    return { r: t.c[b] / t.c[a] - 1, n: b - a, day: t.d[b] };
  }
  const normal = (t, n) => { const x = []; for (let i = n; i < t.c.length; i++) x.push(t.c[i] / t.c[i - n] - 1); return abs(x); };
  const US = ['SPX', 'NDX', 'DJI', 'VIX'];
  // Fed 20 Uhr deutscher Zeit: Europa und Tokio reagieren am nächsten Tag. EZB 14:15 Uhr: nur Tokio hat schon zu.
  const lag = (t, k) => k === 'EU' ? +(t.sym === 'N225') : +!(US.includes(t.sym) || String(t.isin).startsWith('US') || ['Rohstoffe', 'Devisen', 'Krypto'].includes(t.cat));
  function events(D, t, k) {
    const src = k === 'Q' ? D.q[t.sym] || [] : (D.z[k] || []).map(([d, ch, r]) => [d, lag(t, k), ch, r]), no = {};
    return src.map(([d, w, a, b]) => { const m = move(t, d, w); if (!m) return null; no[m.n] ??= normal(t, m.n);
      const g = k === 'Q' ? a == null || b == null ? '' : a > b ? 'Besser als erwartet' : a < b ? 'Schlechter als erwartet' : 'Wie erwartet' : a == null ? '' : a > 0 ? 'Zins angehoben' : a < 0 ? 'Zins gesenkt' : 'Zins unverändert';
      return { d, w, a, b, g, ...m, x: Math.abs(m.r) / no[m.n] }; }).filter(Boolean);
  }
  function stats(ev) {
    const G = {}; for (const e of ev) if (e.g) (G[e.g] ||= []).push(e.r);
    return { n: ev.length, move: abs(ev.map(e => e.r)), x: avg(ev.map(e => e.x)), groups: Object.entries(G).map(([g, r]) => ({ g, n: r.length, up: r.filter(x => x > 0).length, avg: avg(r) })) };
  }
  return { move, normal, lag, events, stats };
})();
if (typeof module !== 'undefined') module.exports = Reaktion;
