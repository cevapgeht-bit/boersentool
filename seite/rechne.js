// Aus der Antwort von Yahoo werden Zwischenstände. Dieselbe Rechnung für den Lauf bei GitHub und für den Kurs-Helfer im Browser.
// L: [[Yahoo-Kürzel, Kürzel, Art]], R: {Yahoo-Kürzel: Antwort}, kurz: Antwort ohne Tagesverlauf
const Rechne = (() => {
  const runde = (x, n) => +x.toFixed(n);
  function stand(L, R, alt, kurz) {
    const eur = R['EURUSD=X']?.meta?.regularMarketPrice || alt?.eur, q = { ...alt?.q }, tag = { ...alt?.tag };
    for (const [y, sym, cat] of L) {
      const r = R[y], m = r?.meta; if (!(m?.regularMarketPrice > 0) || !m.regularMarketTime) continue;
      const euro = ['Aktien', 'ETFs'].includes(cat), usd = m.currency === 'USD' && euro; if (usd && !eur || euro && !['EUR', 'USD'].includes(m.currency)) continue;
      const f = usd ? eur : 1, n = m.regularMarketPrice / f < 10 ? 4 : 2, p = m.regularMarketPrice, t = m.regularMarketTime, d = new Date((t + (m.gmtoffset || 0)) * 1000).toISOString().slice(0, 10), a = q[sym]; if (kurz && a && a[2] >= t) continue;
      const c = r.indicators?.quote?.[0]?.close || [], z = kurz ? [] : (r.timestamp || []).map((t, i) => [t, c[i]]).filter(a => a[1] > 0), da = a?.[1] === d;
      const h = Math.max(p, m.regularMarketDayHigh || p), l = Math.min(p, m.regularMarketDayLow || p), o = kurz && da ? a[3] : runde(Math.min(h, Math.max(l, z[0]?.[1] || p)) / f, n);
      q[sym] = [runde(p / f, n), d, t, o, runde(h / f, n), runde(l / f, n)]; if (cat === 'Krypto' && m.chartPreviousClose > 0) q[sym].push(runde(m.chartPreviousClose, n)); // voriger Tag, auch am Wochenende
      tag[sym] = kurz ? [...(da && tag[sym] || []), [t, runde(p / f, n)]] : z.map(([t, v]) => [t, runde(v / f, n)]);
    }
    return { t: Date.now(), eur, q, tag };
  }
  // Je Titel gewinnt der neuere Kurs
  function misch(a, b) { if (!b) return a; const q = { ...a.q }, tag = { ...a.tag }; for (const s in b.q) if (!q[s] || b.q[s][2] >= q[s][2]) { q[s] = b.q[s]; tag[s] = b.tag[s]; } return { ...a, t: Math.max(a.t, b.t), eur: b.t > a.t && b.eur || a.eur, q, tag }; }
  const lies = j => Object.fromEntries(j.flatMap(x => x?.spark?.result || []).map(x => [x.symbol, x.response?.[0]]));
  return { stand, misch, lies };
})();
if (typeof module !== 'undefined') module.exports = Rechne;
