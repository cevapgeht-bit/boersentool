// Reine Rechenfunktionen, ohne DOM. Alle Kurse in Euro, Datum als "JJJJ-MM-TT".
const Calc = (() => {
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const sd = a => { if (a.length < 2) return NaN; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const rets = c => c.slice(1).map((x, i) => x / c[i] - 1);

  // --- Kursreihen: kompakt als "2024-01-02:12.34,..." gespeichert
  const pack = rows => rows.map(r => r[0] + ':' + r[1]).join(',');
  const unpack = s => { const d = [], c = []; for (const p of (s || '').split(',')) { const [a, b] = p.split(':'); if (a && +b > 0) { d.push(a); c.push(+b); } } return { d, c }; };
  // Index des letzten Kurses am oder vor dem Datum, sonst -1
  const at = (d, day) => { let lo = 0, hi = d.length; while (lo < hi) { const m = (lo + hi) >> 1; d[m] <= day ? lo = m + 1 : hi = m; } return lo - 1; };

  // --- Indikatoren (null, solange zu wenig Kurse da sind)
  const sma = (c, n) => { let s = 0; return c.map((x, i) => { s += x; if (i >= n) s -= c[i - n]; return i >= n - 1 ? s / n : null; }); };
  const ema = (c, n) => { const k = 2 / (n + 1); let e = null, s = 0, m = 0; return c.map(x => { if (x == null) return null; if (e == null) { s += x; if (++m < n) return null; return e = s / n; } return e += k * (x - e); }); };
  const rsi = (c, n = 14) => {
    let g = 0, l = 0;
    return c.map((x, i) => {
      if (!i) return null;
      const ch = x - c[i - 1], u = Math.max(ch, 0), v = Math.max(-ch, 0);
      if (i <= n) { g += u / n; l += v / n; if (i < n) return null; }
      else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + v) / n; }
      return g + l === 0 ? 50 : 100 * g / (g + l);
    });
  };
  const macd = c => { const a = ema(c, 12), b = ema(c, 26), line = c.map((_, i) => b[i] == null ? null : a[i] - b[i]), sig = ema(line, 9); return { line, sig, hist: line.map((x, i) => sig[i] == null ? null : x - sig[i]) }; };
  const boll = (c, n = 20, k = 2) => { const m = sma(c, n); const w = c.map((_, i) => { if (m[i] == null) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += (c[j] - m[i]) ** 2; return k * Math.sqrt(s / n); }); return { hi: m.map((x, i) => x == null ? null : x + w[i]), lo: m.map((x, i) => x == null ? null : x - w[i]) }; };

  const drawdown = v => { let p = -Infinity; return v.map(x => { p = Math.max(p, x); return x / p - 1; }); };

  // --- Buchungen: Verkäufe nach FIFO, Kaufgebühren gehören zum Einstand
  const order = { buy: 0, div: 1, sell: 2 };
  const sortTx = t => [...t].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : order[a.type] - order[b.type]);
  function fifo(txs) {
    const pos = {}; let err = null;
    for (const t of sortTx(txs)) {
      const p = pos[t.sym] ??= { sym: t.sym, lots: [], qty: 0, cost: 0, real: 0, div: 0, last: 0 };
      if (t.type === 'buy') { const c = t.qty * t.price + t.fee; p.lots.push({ q: t.qty, c: c / t.qty }); p.last = t.price; }
      else if (t.type === 'div') p.div += t.price - t.fee;
      else {
        let q = t.qty, c = 0;
        while (q > 1e-9 && p.lots.length) { const l = p.lots[0], n = Math.min(q, l.q); c += n * l.c; l.q -= n; q -= n; if (l.q < 1e-9) p.lots.shift(); }
        if (q > 1e-9) err ??= { t, missing: q };
        p.real += (t.qty - q) * t.price - t.fee - c; p.last = t.price;
      }
      p.qty = p.lots.reduce((s, l) => s + l.q, 0); p.cost = p.lots.reduce((s, l) => s + l.q * l.c, 0);
    }
    return { pos, err };
  }

  // Tageswerte des Depots. r = zeitgewichtete Rendite, unabhängig von Ein- und Auszahlungen.
  function history(txs, titles) {
    const tx = sortTx(txs); if (!tx.length) return null;
    const syms = [...new Set(tx.map(t => t.sym))], set = new Set();
    for (const s of syms) if (titles[s]) for (const x of titles[s].d) if (x >= tx[0].date) set.add(x);
    const d = [...set].sort(); if (d.length < 2) return null;
    const qty = {}, last = {}, V = [], net = [], idx = []; let k = 0, n = 0, g = 1, prev = 0;
    for (const day of d) {
      let inn = 0, out = 0; const bought = {};
      for (; k < tx.length && tx[k].date <= day; k++) {
        const t = tx[k];
        if (t.type === 'buy') { qty[t.sym] = (qty[t.sym] || 0) + t.qty; inn += t.qty * t.price + t.fee; bought[t.sym] = (bought[t.sym] || 0) + t.qty; last[t.sym] = t.price; }
        else if (t.type === 'sell') { qty[t.sym] = (qty[t.sym] || 0) - t.qty; out += t.qty * t.price - t.fee; last[t.sym] = t.price; }
        else out += t.price - t.fee;
      }
      let v = 0, neu = 0;
      const px = s => { const T = titles[s], i = T ? at(T.d, day) : -1; return i >= 0 ? T.c[i] : last[s]; };
      for (const s in qty) if (qty[s] > 1e-9) v += qty[s] * px(s);
      for (const s in bought) neu += bought[s] * px(s);
      // erst der alte Bestand auf seinen Vortageswert, dann der Zukauf auf seinen Kaufpreis
      const old = v - neu + out;
      if (prev > 0) g *= old / prev;
      if (inn > 0) g *= (old + neu) / (old + inn);
      n += inn - out; prev = v; V.push(v); net.push(n); idx.push(g);
    }
    return { d, v: V, net, r: idx };
  }

  // --- Backtest: Signal zum Schlusskurs, Ausführung erst zum nächsten Schlusskurs
  const strategies = {
    sma: { look: p => p.slow, sig: (c, p) => { const a = sma(c, p.fast), b = sma(c, p.slow); return c.map((_, i) => b[i] == null ? 0 : a[i] > b[i] ? 1 : 0); } },
    rsi: { look: () => 15, sig: (c, p) => { const r = rsi(c, 14); let s = 0; return r.map(x => x == null ? 0 : s = x < p.low ? 1 : x > p.high ? 0 : s); } },
    brk: { look: p => p.n + 1, sig: (c, p) => { let s = 0; const m = Math.max(2, Math.round(p.n / 2)); return c.map((x, i) => i < p.n ? 0 : s = x > Math.max(...c.slice(i - p.n, i)) ? 1 : x < Math.min(...c.slice(i - m, i)) ? 0 : s); } }
  };
  function backtest(T, o) {
    const { d, c } = T, st = strategies[o.strat], start = st.look(o);
    if (c.length < start + 30) return null;
    const sig = st.sig(c, o);
    const run = want => {
      let cash = o.cap, sh = 0, open = null, fees = 0; const eq = [], trades = [];
      for (let i = start; i < c.length; i++) {
        const w = want(i - 1), p = c[i];
        if (w && !sh) { const f = Math.min(cash, o.fix + cash * o.pct / 100); if (cash - f > 0) { sh = (cash - f) / p; open = { i, in: d[i], pin: p, v: cash }; fees += f; cash = 0; } }
        else if (!w && sh) { const g = sh * p, f = Math.min(g, o.fix + g * o.pct / 100); cash = g - f; fees += f; sh = 0; trades.push({ ...open, out: d[i], pout: p, r: cash / open.v - 1 }); open = null; }
        eq.push(cash + sh * p);
      }
      if (open) trades.push({ ...open, out: null, pout: c.at(-1), r: eq.at(-1) / open.v - 1 });
      const yrs = (new Date(d.at(-1)) - new Date(d[start])) / 31557600000;
      return { eq, trades, fees, end: eq.at(-1), tot: eq.at(-1) / o.cap - 1, pa: (eq.at(-1) / o.cap) ** (1 / yrs) - 1, dd: Math.min(...drawdown(eq)), vol: sd(rets(eq)) * Math.sqrt(252) };
    };
    const S = run(i => sig[i]), H = run(() => 1), m = eq => eq[eq.length >> 1];
    S.halves = [[m(S.eq) / o.cap - 1, m(H.eq) / o.cap - 1], [S.end / m(S.eq) - 1, H.end / m(H.eq) - 1]];
    S.inMarket = mean(c.slice(start).map((_, j) => sig[start + j - 1]));
    return { d: d.slice(start), S, H };
  }

  // --- Risiko: heutige Gewichte, gemeinsame Handelstage
  function risk(hold, titles, n = 250) {
    const syms = hold.filter(h => titles[h.sym]?.d.length > 30).map(h => h.sym); if (!syms.length) return null;
    let days = titles[syms[0]].d; for (const s of syms.slice(1)) { const S = new Set(titles[s].d); days = days.filter(x => S.has(x)); }
    days = days.slice(-n - 1); if (days.length < 30) return null;
    const total = hold.filter(h => syms.includes(h.sym)).reduce((s, h) => s + h.val, 0);
    const w = syms.map(s => hold.find(h => h.sym === s).val / total);
    const R = syms.map(s => { const T = titles[s], S = new Map(T.d.map((x, i) => [x, T.c[i]])); return rets(days.map(x => S.get(x))); });
    const port = R[0].map((_, i) => R.reduce((s, r, j) => s + r[i] * w[j], 0));
    const corr = R.map(a => R.map(b => { const ma = mean(a), mb = mean(b); let x = 0, y = 0, z = 0; a.forEach((v, i) => { x += (v - ma) * (b[i] - mb); y += (v - ma) ** 2; z += (b[i] - mb) ** 2; }); return y && z ? x / Math.sqrt(y * z) : 0; }));
    let g = 1; const idx = [1, ...port.map(r => g *= 1 + r)], q = [...port].sort((a, b) => a - b), cut = Math.max(1, Math.floor(port.length * .05));
    return { syms, w, corr, days, idx, dd: drawdown(idx), vol: sd(port) * Math.sqrt(252), pa: idx.at(-1) ** (252 / port.length) - 1, tot: idx.at(-1) - 1, var95: -q[cut - 1], es95: -mean(q.slice(0, cut)), worst: q[0], vols: R.map(r => sd(r) * Math.sqrt(252)), missing: hold.filter(h => !syms.includes(h.sym)).map(h => h.sym) };
  }

  // --- CSV
  const num = s => { s = String(s ?? '').replace(/[\s€$%'\u00a0]/g, ''); if (!s) return NaN; const c = s.lastIndexOf(','), p = s.lastIndexOf('.'); if (c > p) s = s.replace(/\./g, '').replace(',', '.'); else if (c >= 0) s = s.replace(/,/g, ''); return /^[+-]?\d*\.?\d+(e[+-]?\d+)?$|^[+-]?\d+\.$/i.test(s) ? +s : NaN; };
  const split = (l, sep) => { const o = []; let q = false, f = ''; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(f.trim()); f = ''; } else f += ch; } o.push(f.trim()); return o; };
  function parseCsv(text) {
    const lines = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim()); if (lines.length < 2) return { rows: [], bad: 0 };
    const sep = ['\t', ';', ','].find(s => lines[Math.min(1, lines.length - 1)].includes(s)) || ',';
    const all = lines.map(l => split(l, sep)), isDate = s => /^\d{4}-\d\d?-\d\d?|^\d\d?[./]\d\d?[./]\d{2,4}/.test(s || '');
    const hi = all.findIndex(r => r.some(isDate)); if (hi < 0) return { rows: [], bad: lines.length };
    const head = hi ? all[hi - 1].map(x => x.toLowerCase()) : [], find = re => head.findIndex(x => re.test(x));
    const dc = all[hi].findIndex(isDate); let pc = find(/^(close|schluss|schlusskurs|schlu(ss|ß).*)$/);
    if (pc < 0) pc = find(/close|schlu|zuletzt|last|kurs|price|preis/); if (pc < 0 || pc === dc) pc = all[hi].findIndex((x, i) => i !== dc && num(x) > 0);
    const body = all.slice(hi), dayFirst = body.some(r => { const m = /^(\d+)\//.exec(r[dc]); return m && +m[1] > 12; });
    const map = new Map(); let bad = 0;
    for (const r of body) {
      const s = r[dc] || ''; let m, y, mo, da;
      if (m = /^(\d{4})-(\d\d?)-(\d\d?)/.exec(s)) [, y, mo, da] = m;
      else if (m = /^(\d\d?)\.(\d\d?)\.(\d{2,4})/.exec(s)) [, da, mo, y] = m;
      else if (m = /^(\d\d?)\/(\d\d?)\/(\d{2,4})/.exec(s)) dayFirst ? [, da, mo, y] = m : [, mo, da, y] = m;
      const p = num(r[pc]);
      if (!m || !(p > 0) || +mo < 1 || +mo > 12 || +da < 1 || +da > 31) { bad++; continue; }
      if (y.length === 2) y = '20' + y;
      map.set(y + '-' + mo.padStart(2, '0') + '-' + da.padStart(2, '0'), +p.toFixed(4));
    }
    return { rows: [...map].sort((a, b) => a[0] < b[0] ? -1 : 1), bad };
  }

  // Positionsgröße: So viele Stücke, dass beim Ausstieg höchstens der erlaubte Betrag verloren geht. Gebühr je Auftrag, Kauf und Verkauf.
  function size({ cap, pct, ein, stop, ziel, fee = 0, ganz }) {
    if (!(cap > 0 && pct > 0 && pct <= 100 && ein > 0 && stop > 0 && stop < ein && fee >= 0)) return null; const budget = cap * pct / 100, risk = (budget - 2 * fee) / (ein - stop), max = (cap - fee) / ein, raw = Math.min(risk, max), f = ganz ? 1 : 1000, qty = Math.max(0, Math.floor(raw * f + 1e-7) / f);
    const loss = qty ? qty * (ein - stop) + 2 * fee : 0, gain = qty && ziel > ein ? qty * (ziel - ein) - 2 * fee : null;
    return { budget, qty, why: budget <= 2 * fee ? 'fee' : !qty ? 'klein' : max < risk ? 'cap' : 'risk', sum: qty * ein, loss, share: qty * ein / cap, gain, crv: gain > 0 ? gain / loss : null, quote: gain > 0 ? loss / (gain + loss) : null, streak: [5, 10].map(n => cap * (1 - loss / cap) ** n) };
  }
  return { size, iso, mean, sd, rets, pack, unpack, at, sma, ema, rsi, macd, boll, drawdown, sortTx, fifo, history, backtest, risk, num, parseCsv };
})();
if (typeof module !== 'undefined') module.exports = Calc;
