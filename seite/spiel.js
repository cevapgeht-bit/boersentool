// Strategie-Test mit Spielgeld: feste Regeln, gleiche Einzahlungen, faire Kosten. Keine Orders.
const Spiel = (() => {
  const W = 'EUNL', LOOK = 260, TOP = 3, SLIP = .001;
  const GRP = { einfach: 'Einfach sparen', mix: 'Mischungen', faktor: 'Besondere Fonds', trend: 'Dem Trend folgen', gegen: 'Gegen den Trend kaufen', kal: 'Nach dem Kalender', aktien: 'Einzelne Aktien auswählen' };
  const memo = new WeakMap(), I = (t, k, f) => { let m = memo.get(t.c); if (!m) memo.set(t.c, m = {}); return m[k] ??= f(t.c); };
  const sma = (t, n, j) => I(t, 's' + n, c => Calc.sma(c, n))[j], mom = (t, n, j) => j >= n ? t.c[j] / t.c[j - n] - 1 : null;
  // Zustandsregeln: 1 = investiert, 0 = nicht. Je Tag nur aus Kursen bis zu diesem Tag.
  const state = (key, on, off, start = 0) => (t, j) => I(t, key, c => { const x = { c, sma: n => Calc.sma(c, n), rsi: Calc.rsi(c), boll: Calc.boll(c), macd: Calc.macd(c) }, a = on(x), b = off(x); let s = start; return c.map((_, i) => s = s ? (b(i) ? 0 : 1) : a(i) ? 1 : 0); })[j];
  const maxB = (c, i, n) => i < n ? Infinity : Math.max(...c.slice(i - n, i)), minB = (c, i, n) => i < n ? -Infinity : Math.min(...c.slice(i - n, i));
  const brk = state('brk', x => i => x.c[i] > maxB(x.c, i, 100), x => i => x.c[i] < minB(x.c, i, 50));
  const macd = state('macd', x => i => x.macd.sig[i] != null && x.macd.line[i] > x.macd.sig[i], x => i => x.macd.line[i] < x.macd.sig[i]);
  const rsi = state('rsi', x => i => x.rsi[i] != null && x.rsi[i] < 35, x => i => x.rsi[i] > 70);
  const boll = state('boll', x => i => x.boll.lo[i] != null && x.c[i] < x.boll.lo[i], x => i => x.c[i] > x.boll.hi[i]);
  const one = b => b ? { [W]: 1 } : {}, eq = a => Object.fromEntries(a.map(k => [k, 1 / a.length]));
  const rank = (x, f, n = TOP) => eq(x.u.map(k => { const v = f(k); return Number.isFinite(v) ? [k, v] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(a => a[0]));
  const px = f => x => rank(x, k => { const t = x.T[k], j = x.at(k); return t && j >= 126 ? f(t, j) : NaN; }), kz = f => x => { const q = x.kz(); return q ? rank(x, k => q[k] ? f(q[k]) : NaN) : null; };
  const dart = x => { const m = x.day.slice(0, 7); return rank(x, k => { let h = 2166136261; for (const z of m + k) h = Math.imul(h ^ z.charCodeAt(0), 16777619); return (h ^ h >>> 13) >>> 0; }); };
  // [Kennung, Gruppe, Name, Erklärung, Art, Zielaufteilung]. fix = feste Aufteilung, m = Prüfung am Monatsanfang, d = täglich
  const LIST = [
    ['plan', 'einfach', 'Welt-Fonds', 'Jeden Monat Anteile an rund 1.400 Firmen aus Industrieländern kaufen und liegen lassen.', 'fix', { EUNL: 1 }],
    ['allw', 'einfach', 'Welt mit Schwellenländern', 'Wie der Welt-Fonds, aber auch mit Ländern wie China, Indien und Brasilien.', 'fix', { VWCE: 1 }],
    ['w7030', 'einfach', '70 % Welt, 30 % Schwellenländer', 'Zwei Fonds mit fester Aufteilung.', 'fix', { EUNL: .7, IS3N: .3 }],
    ['sp500', 'einfach', 'S&P 500', 'Nur die 500 größten Firmen der USA.', 'fix', { VUSA: 1 }],
    ['ndx', 'einfach', 'Nasdaq-100', 'Nur 100 große, meist technische Firmen. Schwankt stark.', 'fix', { EQQQ: 1 }],
    ['dax', 'einfach', 'DAX', 'Nur die 40 größten deutschen Firmen.', 'fix', { EXS1: 1 }],
    ['cash', 'einfach', 'Geldmarkt', 'Fast ohne Schwankung, ähnlich wie Tagesgeld. Der Maßstab dafür, ob sich Risiko gelohnt hat.', 'fix', { XEON: 1 }],
    ['m6040', 'mix', '60/40', '60 % Aktien für den Ertrag, 40 % Anleihen für die Ruhe.', 'fix', { EUNL: .6, VAGF: .4 }],
    ['perm', 'mix', 'Permanent-Portfolio', 'Je ein Viertel Aktien, Anleihen, Gold und Geldmarkt.', 'fix', { EUNL: .25, VAGF: .25, '4GLD': .25, XEON: .25 }],
    ['gold', 'mix', '80 % Welt, 20 % Gold', 'Aktien mit etwas Gold als Gegengewicht.', 'fix', { EUNL: .8, '4GLD': .2 }],
    ['half', 'mix', 'Halb Aktien, halb Geldmarkt', 'Die Hälfte bleibt immer sicher geparkt.', 'fix', { EUNL: .5, XEON: .5 }],
    ['value', 'faktor', 'Günstig bewertete Firmen (Value)', 'Ein Fonds mit Firmen, die gemessen an Gewinn und Vermögen billig sind.', 'fix', { IS3S: 1 }],
    ['qual', 'faktor', 'Besonders solide Firmen (Quality)', 'Ein Fonds mit hohen Gewinnen und wenig Schulden.', 'fix', { IS3Q: 1 }],
    ['momf', 'faktor', 'Zuletzt starke Firmen (Momentum)', 'Ein Fonds mit Aktien, die zuletzt gut liefen.', 'fix', { IS3R: 1 }],
    ['minv', 'faktor', 'Schwankungsarme Firmen', 'Ein Fonds mit Aktien, die sich ruhiger bewegen.', 'fix', { IQQ0: 1 }],
    ['small', 'faktor', 'Kleine Firmen (Small Caps)', 'Ein Fonds mit vielen kleineren Firmen.', 'fix', { IUSN: 1 }],
    ['divi', 'faktor', 'Hohe Dividenden', 'Ein Fonds mit Firmen, die viel ausschütten. Ausschüttungen werden wieder angelegt.', 'fix', { VGWE: 1 }],
    ['trend', 'trend', '200-Tage-Regel', 'Welt-Fonds nur halten, solange er über dem Schnitt der letzten 200 Tage liegt. Geprüft einmal im Monat.', 'm', x => one(x.c() > x.sma(200))],
    ['cross', 'trend', 'Goldenes Kreuz', 'Investiert, solange der 50-Tage-Schnitt über dem 200-Tage-Schnitt liegt.', 'd', x => one(x.sma(50) > x.sma(200))],
    ['brk', 'trend', 'Ausbruch', 'Kaufen beim höchsten Stand seit 100 Tagen, verkaufen beim tiefsten seit 50 Tagen.', 'd', x => one(brk(x.t, x.j))],
    ['macd', 'trend', 'MACD', 'Ein beliebtes Signal für kurzfristigen Schwung. Handelt oft und zahlt deshalb viele Gebühren.', 'd', x => one(macd(x.t, x.j))],
    ['tsm', 'trend', 'Jahrestrend', 'Welt-Fonds nur halten, wenn er höher steht als vor einem Jahr.', 'm', x => one(mom(x.t, 252, x.j) > 0)],
    ['dual', 'trend', 'Dual Momentum', 'Immer der Stärkere aus Industrie- und Schwellenländern im letzten Jahr. Waren beide schwächer als der Geldmarkt, dann Anleihen.', 'm', x => { const a = x.mom('EUNL', 252), b = x.mom('IS3N', 252), c = x.mom('XEON', 252); return a == null || b == null || c == null ? null : Math.max(a, b) <= c ? { VAGF: 1 } : a >= b ? { EUNL: 1 } : { IS3N: 1 }; }],
    ['sect', 'trend', 'Stärkster Fonds', 'Jeden Monat in den Fonds wechseln, der im letzten halben Jahr am besten lief: Welt, USA, Technik, DAX, Schwellenländer oder Gold.', 'm', x => { const a = ['EUNL', 'VUSA', 'EQQQ', 'EXS1', 'IS3N', '4GLD'].map(k => [k, x.mom(k, 126)]).filter(k => k[1] != null).sort((p, q) => q[1] - p[1]); return a.length ? { [a[0][0]]: 1 } : null; }],
    ['dip', 'gegen', 'Rücksetzer kaufen', 'Geld sammeln und erst kaufen, wenn der Welt-Fonds 10 % unter seinem Jahreshoch liegt. Verkauft wird nie.', 'd', x => ({ keep: 1, go: x.c() < .9 * I(x.t, 'hi', c => c.map((_, i) => Math.max(...c.slice(Math.max(0, i - 249), i + 1))))[x.j], w: { [W]: 1 } })],
    ['rsi', 'gegen', 'RSI', 'Kaufen, wenn der Kurs sehr schnell gefallen ist, verkaufen, wenn er sehr schnell gestiegen ist.', 'd', x => one(rsi(x.t, x.j))],
    ['boll', 'gegen', 'Bollinger-Bänder', 'Kaufen, wenn der Kurs ungewöhnlich tief liegt, verkaufen, wenn er ungewöhnlich hoch liegt.', 'd', x => one(boll(x.t, x.j))],
    ['may', 'kal', 'Sell in May', 'Alte Börsenregel: von November bis April investiert, im Sommer nicht.', 'm', x => one([11, 12, 1, 2, 3, 4].includes(+x.day.slice(5, 7)))],
    ['mom3', 'aktien', 'Drei stärkste Aktien', 'Die größten Gewinner des letzten halben Jahres.', 'm', px((t, j) => mom(t, 126, j))],
    ['los3', 'aktien', 'Drei schwächste Aktien', 'Die größten Verlierer des letzten halben Jahres, in der Hoffnung auf Erholung.', 'm', px((t, j) => -mom(t, 126, j))],
    ['low3', 'aktien', 'Drei ruhigste Aktien', 'Aktien, die im letzten halben Jahr am wenigsten geschwankt haben.', 'm', px((t, j) => -Calc.sd(Calc.rets(t.c.slice(j - 125, j + 1))))],
    ['pe3', 'aktien', 'Drei günstigste nach KGV', 'Aktien mit dem niedrigsten Kurs im Verhältnis zum Gewinn.', 'm', kz(q => q[0] > 0 ? -q[0] : NaN)],
    ['dy3', 'aktien', 'Drei höchste Dividenden', 'Aktien mit der höchsten Ausschüttung gemessen am Kurs.', 'm', kz(q => q[1] ?? NaN)],
    ['gr3', 'aktien', 'Drei schnellste Wachser', 'Aktien mit dem größten Umsatzwachstum.', 'm', kz(q => q[2] ?? NaN)],
    ['dart', 'aktien', 'Dartpfeil (Zufall)', 'Jeden Monat drei zufällige Aktien. Eine Aktienregel sollte mindestens besser sein als das.', 'm', dart]
  ].map(([id, g, name, why, art, w]) => ({ id, g, name, why, art, w }));
  const universe = T => Object.values(T).filter(t => t.cat === 'Aktien' && t.c.length > LOOK).map(t => t.sym).sort();
  // Entschieden wird immer mit Kursen bis zum Vortag, gerechnet mit dem Schlusskurs des Tages.
  function run(T, s, o) {
    const E = T[W]; if (!E) return null; const D = E.d, a0 = D.findIndex(d => d >= o.from); if (a0 < LOOK) return null;
    if (s.art === 'fix' && Object.keys(s.w).some(k => !(T[k]?.d[0] <= D[a0]))) return null;
    const at = (k, d) => T[k] ? Calc.at(T[k].d, d) : -1, px = (k, d) => { const i = at(k, d); return i >= 0 ? T[k].c[i] : null; }, H = {}, val = [], net = [], idx = [], log = [];
    let cash = 0, paid = 0, fees = 0, n = 0, g = 1, prev = 0; const fee = s.art === 'fix' ? o.pf : o.fee, worth = d => cash + Object.keys(H).reduce((a, k) => a + H[k] * px(k, d), 0);
    const buy = (k, x, d) => { const p = px(k, d); x = Math.min(x, cash); if (!p || x < 1 || x <= fee * 2) return; H[k] = (H[k] || 0) + (x - fee) * (1 - SLIP) / p; cash -= x; fees += fee; n++; log.push({ d, k, buy: 1, x }); };
    const sell = (k, d, part = 1, f = fee) => { const x = H[k] * part * px(k, d) * (1 - SLIP); f = Math.min(f, x); cash += x - f; fees += f; n++; H[k] *= 1 - part; if (part === 1) delete H[k]; log.push({ d, k, buy: 0, x }); };
    for (let i = a0; i < D.length; i++) {
      const d = D[i], v0 = worth(d), first = i === a0, mon = !first && d.slice(0, 7) !== D[i - 1].slice(0, 7); if (prev > 0) g *= v0 / prev;
      if (first) { cash += o.once; paid += o.once; } else if (mon) { cash += o.monthly; paid += o.monthly; }
      let v = v0;
      if (first || mon || s.art === 'd') {
        const base = worth(d), y = D[i - 1], x = { T, u: (o.u || []), day: d, t: E, j: i - 1, c: () => E.c[i - 1], sma: q => sma(E, q, i - 1), at: k => at(k, y), mom: (k, q) => T[k] ? mom(T[k], q, at(k, y)) : null, kz: () => first && o.kz || o.hist?.[y.slice(0, 7)] || null };
        let w = s.art === 'fix' ? s.w : s.w(x), go = first || mon;
        if (w === null && mon && Object.keys(H).length) w = eq(Object.keys(H)); // Monat ohne Kennzahlen: Bestand behalten und weiter besparen
        if (w?.keep) { go = w.go; w = go ? w.w : null; }
        if (w) {
          const want = Object.keys(w); let change = false;
          for (const k of Object.keys(H)) if (!want.includes(k)) { sell(k, d); change = true; }
          if (s.art === 'fix' && mon && d.slice(5, 7) === '01' && want.length > 1) for (const k of want) { const x = H[k] ? H[k] * px(k, d) / base - w[k] : 0; if (x > .05) sell(k, d, x * base / (H[k] * px(k, d)), o.fee); }
          const miss = want.filter(k => !H[k]), tot = worth(d);
          if (miss.length && (go || change || s.art === 'd')) { const sum = miss.reduce((a, k) => a + w[k], 0), c = cash; miss.forEach(k => buy(k, c * w[k] / sum, d)); }
          else if (want.length && go) buy(want.sort((a, b) => H[a] * px(a, d) / tot - w[a] - (H[b] * px(b, d) / tot - w[b]))[0], cash, d);
        }
        v = worth(d); if (base > 0) g *= v / base;
      }
      prev = v; val.push(v); net.push(paid); idx.push(g);
    }
    const h = idx[idx.length >> 1];
    return { s, d: D.slice(a0), eq: val, net, idx, paid, fees, n, end: val.at(-1), gain: val.at(-1) - paid, dd: Math.min(...Calc.drawdown(idx)), halves: [h - 1, idx.at(-1) / h - 1], hold: H, cash, log };
  }
  const all = (T, o, live) => LIST.filter(s => live || s.g !== 'aktien').map(s => run(T, s, o)).filter(Boolean).sort((a, b) => b.end - a.end);
  const snap = T => Object.fromEntries(universe(T).map(k => [k, [T[k].pe ?? null, T[k].dy ?? null, T[k].gr ?? null]]));
  const grow = (once, m, y, r) => { const q = (1 + r) ** (1 / 12), n = y * 12; return once * q ** n + (r ? m * (q ** n - 1) / (q - 1) : m * n); };

  function ui(h) {
    const { $, C, esc, day, sg, pct, F0, F2, chart, legend, docs, put, del, toast } = h, U = h.ui, P = U.sp ??= { once: 100, monthly: 25, fee: 1, pf: 0 }; U.sv ??= ['trend', 'm6040', 'perm']; U.sf ??= '';
    const eur0 = x => F0.format(x) + ' €', eur = x => F2.format(x) + ' €', de = v => String(v).replace('.', ','), opened = new Set(); let hist = {}, cache = '', past = null;
    fetch('kennzahlen_verlauf.json').then(r => r.json()).then(j => { hist = j; if (h.ready() && U.view === 'spiel') part(); }).catch(() => { });
    const COL = ['var(--s1)', 'var(--s3)', 'var(--s4)'], picked = R => U.sv.map(id => R.find(r => r.s.id === id)).filter(Boolean).slice(-3);
    const lines = R => { const p = R.find(r => r.s.id === 'plan'); return [{ name: 'Eingezahlt', color: 'var(--dim)', dash: 1, v: p.net }, ...picked(R).map((r, i) => ({ name: r.s.name, color: COL[i], v: r.eq })), { name: 'Welt-Fonds', color: 'var(--s2)', v: p.eq }]; };
    const cur = () => Object.entries(docs()).find(([, o]) => o.k === 'g');
    const fresh = () => { const T = h.model().T; return { k: 'g', at: h.today(), once: P.once, monthly: P.monthly, fee: P.fee, pf: P.pf, u: universe(T), kz: snap(T) }; };
    const ok = () => ['once', 'monthly', 'fee', 'pf'].every(k => Number.isFinite(P[k]) && P[k] >= 0) && P.once + P.monthly > 0 && P.once <= 1e6 && P.monthly <= 1e5 && P.fee <= 100 && P.pf <= 100;
    function table(R, live, T) {
      const p = R.find(r => r.s.id === 'plan'), mx = Math.max(...R.map(r => Math.abs(r.gain)), .01), L = R.map((r, i) => ({ r, i: i + 1 })).filter(x => !U.sf || x.r.s.g === U.sf);
      return L.map(({ r, i }) => { const id = (live ? 'l-' : 'b-') + r.s.id, on = U.sv.includes(r.s.id), hold = Object.keys(r.hold).map(k => esc(T[k]?.name.split(',')[0] || k));
        return `<details class="st" data-id="${id}" ${opened.has(id) ? 'open' : ''}><summary><span class="no">${i}</span><span class="nm">${esc(r.s.name)}${r.s.id === 'plan' ? ' <small>Maßstab</small>' : ''}</span><i><u class="${r.gain < 0 ? 'neg' : ''}" style="width:${(Math.abs(r.gain) / mx * 100).toFixed(1)}%"></u></i><span class="v">${eur(r.end)}<small>${sg(r.gain, eur)}</small></span></summary>
          <div><p>${esc(r.s.why)}</p><dl class="sd"><div><dt>Größter Rückgang</dt><dd>${sg(r.dd, pct)}</dd></div><div><dt>Käufe und Verkäufe</dt><dd>${r.n}</dd></div><div><dt>Gebühren</dt><dd>${eur(r.fees)}</dd></div>${live ? '' : `<div><dt>Erste Hälfte</dt><dd>${sg(r.halves[0], pct)}</dd></div><div><dt>Zweite Hälfte</dt><dd>${sg(r.halves[1], pct)}</dd></div>`}<div><dt>Gegen den Welt-Fonds</dt><dd>${r === p ? '–' : sg(r.end - p.end, eur)}</dd></div></dl>
          <p class="dim">Gerade im Topf: ${hold.length ? hold.join(', ') : 'nur Spielgeld, nicht angelegt'}${r.cash > 1 && hold.length ? `, dazu ${eur(r.cash)} Spielgeld` : ''}.</p>${r.s.id === 'plan' ? '' : `<button class="t" data-a="gshow" data-v="${r.s.id}">${on ? 'Aus dem Chart nehmen' : 'Im Chart zeigen'}</button>`}</div></details>`; }).join('');
    }
    function html() {
      const i = (k, l) => `<label>${l}<input id="g-${k}" inputmode="decimal" value="${esc(de(P[k]))}"></label>`;
      return `<section><h2>Strategien testen mit Spielgeld</h2><p>${LIST.length} bekannte Strategien treten mit denselben Einzahlungen gegeneinander an. Es fließt kein echtes Geld, und hier wird nichts gekauft. Maßstab ist immer der einfache Sparplan auf einen Welt-Fonds.</p>
        <div class="f">${i('once', 'Startbetrag €')}${i('monthly', 'Jeden Monat €')}${i('fee', 'Gebühr je Kauf oder Verkauf €')}${i('pf', 'Gebühr je Sparrate €')}</div><label class="sel" style="max-width:320px"><span class="dim">Art der Strategie</span><select id="g-grp"><option value="">Alle Strategien</option>${Object.entries(GRP).map(([k, l]) => `<option value="${k}" ${k === U.sf ? 'selected' : ''}>${l}</option>`).join('')}</select></label></section><div id="spr"></div>`;
    }
    function part() {
      const el = $('spr'); if (!el) return; const T = h.model().T, E = T[W]; if (!E || E.c.length < LOOK + 60) { el.innerHTML = '<section><p>Für den Test fehlen gerade Kurse.</p></section>'; return; }
      const g = cur(), L = g && all(T, { ...g[1], from: g[1].at, hist }, 1), live = L?.length, bad = !ok(), key = JSON.stringify([P, E.d.at(-1), Object.keys(T).length]);
      if (!bad && key !== cache) { past = all(T, { ...P, from: E.d[LOOK] }); cache = key; }
      const R = !bad && past, days = g ? Math.max(0, Math.round((Date.parse(h.today()) - Date.parse(g[1].at)) / 864e5)) : 0;
      const p = R && R.find(r => r.s.id === 'plan'), pos = R && R.indexOf(p) + 1, act = R && R.filter(r => ['trend', 'gegen', 'kal'].includes(r.s.g)), beat = act && act.filter(r => r.end > p.end).length, note = U.sf === 'aktien' ? '<p>Aktien-Strategien gibt es nur im Test ab heute.</p>' : '';
      el.innerHTML = `<section><h2>Dein Test ab heute</h2>${!g ? `<p>Der ehrlichste Test beginnt jetzt: Niemand kennt die kommenden Kurse, also kann sich keine Strategie im Nachhinein schönrechnen. Alle ${LIST.length} laufen gleichzeitig, mit den Beträgen oben.</p><button class="go" data-a="gstart" ${bad ? 'disabled' : ''}>Test mit Spielgeld starten</button>`
        : `<p>Gestartet am ${day(g[1].at)} mit ${eur(g[1].once)}, dazu ${eur(g[1].monthly)} jeden Monat${live ? `. Eingezahlt sind bisher ${eur(L[0].paid)} je Strategie` : ''}. ${days < 365 ? `Tag ${days} von 365: Vorher sagt die Reihenfolge wenig, sie kann reiner Zufall sein.` : 'Ein Jahr ist geschafft. Auch das ist noch kurz, aber ein erster Anhaltspunkt.'}</p>${live ? `${L[0].d.length > 1 ? legend(lines(L)) + '<div class="ch" id="g1"></div>' : ''}${table(L, 1, T)}` : '<p>Gerechnet wird ab dem Schlusskurs des nächsten Handelstags. Danach siehst du hier jeden Abend den neuen Stand.</p>'}<p><button class="t" data-a="gend" data-v="${esc(g[0])}">Test beenden</button></p>`}</section>
        <section><h2>So wäre es bisher gelaufen</h2>${bad ? '<p class="err">Bitte die Beträge oben prüfen.</p>' : `<p><b>${beat ? `Nur ${beat} von ${act.length}` : `Keine von ${act.length}`} Strategien, die den richtigen Zeitpunkt suchen, ${beat === 1 || !beat ? 'schlug' : 'schlugen'} den einfachen Welt-Fonds.</b> Er liegt auf Platz ${pos} von ${R.length}. Eingezahlt wurden jeweils ${eur(p.paid)}, vom ${day(p.d[0])} bis ${day(p.d.at(-1))}.</p>${legend(lines(R))}<div class="ch" id="g2"></div>${note || table(R, 0, T)}
        <p class="warn"><b>Vorsicht vor dem ersten Platz.</b> Bei so vielen Strategien liegt immer eine zufällig vorn. Das waren außerdem überwiegend gute Börsenjahre. Achte darauf, ob beide Hälften gut waren und wie tief es zwischendurch ging. Strategien mit einzelnen Aktien fehlen hier, weil unsere Liste aus heutigen Gewinnern besteht: Der Rückblick sähe viel zu gut aus.</p>
        <p class="dim">Entschieden wird mit den Kursen vom Vortag, gerechnet mit dem Schlusskurs, abzüglich 0,1 % Kursabschlag. Feste Mischungen werden im Januar wieder ausgeglichen. Für nicht angelegtes Spielgeld gibt es keine Zinsen. Steuern fehlen, beim S&amp;P 500 und Nasdaq-100 auch die Ausschüttungen. Rückgang und Hälften zeigen die Entwicklung ohne deine Einzahlungen.</p>`}</section>
        <section><h2>Was hier bewusst fehlt</h2><ul class="sl"><li><b>Daytrading und Scalping:</b> braucht Kurse im Sekundentakt. Mit Tageskursen lässt sich das nicht ehrlich testen.</li><li><b>Hebel, CFDs, Optionen und Leerverkäufe:</b> Hier kann man alles oder sogar mehr verlieren. Die meisten Privatanleger verlieren damit Geld.</li><li><b>Verdoppeln nach Verlust (Martingale):</b> sieht lange gut aus und endet irgendwann mit dem Totalverlust.</li><li><b>KI-Bots und Copy-Trading:</b> Ihre Regeln sind geheim, also lässt sich nichts nachrechnen.</li></ul></section>
        ${bad ? '' : `<section><h2>Was aus kleinen Beträgen werden kann</h2><p>Reines Rechenbeispiel mit ${eur0(P.once)} am Anfang und ${eur0(P.monthly)} im Monat. Niemand kann dir eine Rendite versprechen, und zwischendurch kann es auch stark nach unten gehen.</p><div class="scroll"><table class="stack"><thead><tr><th>Nach<th class="n">Eingezahlt<th class="n">Bei 3 % im Jahr<th class="n">Bei 5 % im Jahr<th class="n">Bei 7 % im Jahr</tr></thead><tbody>${[5, 10, 20, 30].map(y => `<tr><td>${y} Jahren<td class="n">${eur0(grow(P.once, P.monthly, y, 0))}${[.03, .05, .07].map(r => `<td class="n">${eur0(grow(P.once, P.monthly, y, r))}`).join('')}</tr>`).join('')}</tbody></table></div>
        <h3 style="margin-top:22px">Bevor echtes Geld ins Spiel kommt</h3><ul class="sl"><li>Zuerst eine Reserve für zwei bis drei Monatsausgaben, die nicht angelegt wird.</li><li>Nur Geld anlegen, das du viele Jahre nicht brauchst. Niemals geliehenes Geld.</li><li>Gebühren vergleichen. Bei 25 € frisst 1 € Gebühr schon 4 % auf.</li></ul><p class="dim">Preissteigerung und Steuern sind nicht eingerechnet. Das ist Information, keine Anlageberatung.</p></section>`}`;
      el.querySelectorAll('.st').forEach(x => x.ontoggle = () => x.open ? opened.add(x.dataset.id) : opened.delete(x.dataset.id));
      const draw = (id, R, label) => chart(id, { h: 300, d: R[0].d, fmt: eur, lines: lines(R), label });
      if (live && L[0].d.length > 1) draw('g1', L, 'Spielgeld-Test seit dem Start'); if (R) draw('g2', R, 'Rückblick der gewählten Strategien');
    }
    const act = {
      gstart() { if (U.mode !== 'own') return toast('Damit dein Test gespeichert wird, brauchst du ein eigenes Depot.', 'Eigenes Depot starten', () => $('mode').click()); if (!cur() && ok()) { put('g-test', fresh()); toast('Dein Test läuft.'); } },
      gend(v) { del(v, 'Test beendet.'); }, gshow(v) { U.sv = U.sv.includes(v) ? U.sv.filter(x => x !== v) : [...U.sv, v].slice(-3); part(); toast(U.sv.includes(v) ? 'Im Chart zu sehen, höchstens drei auf einmal.' : 'Aus dem Chart genommen.'); }
    };
    return { html, part, act, input(e) { if (e.target.id === 'g-grp') { U.sf = e.target.value; return part(); } const k = e.target.id.slice(2); if (e.target.id.startsWith('g-') && k in P) { P[k] = C.num(e.target.value) ?? NaN; part(); } } };
  }
  const clean = o => o && /^\d{4}-\d\d-\d\d$/.test(o.at) && ['once', 'monthly', 'fee', 'pf'].every(k => typeof o[k] === 'number' && o[k] >= 0 && o[k] <= 1e6) && Array.isArray(o.u) ? { k: 'g', at: o.at, once: o.once, monthly: o.monthly, fee: o.fee, pf: o.pf, u: o.u.filter(x => typeof x === 'string').map(x => x.slice(0, 40)).slice(0, 500), kz: Object.fromEntries(Object.entries(o.kz && typeof o.kz === 'object' ? o.kz : {}).slice(0, 500).map(([k, v]) => [k.slice(0, 40), [0, 1, 2].map(i => typeof v?.[i] === 'number' ? v[i] : null)])) } : null;
  return { run, all, grow, universe, snap, ui, clean, LIST, GRP };
})();
if (typeof module !== 'undefined') module.exports = Spiel;
