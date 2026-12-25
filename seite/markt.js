// Marktansicht: Titelliste, Kerzenchart, Kennzahlen. Der Chart nutzt TradingView Lightweight Charts (Apache 2.0).
const Markt = h => {
  const { $, C, esc, ui, pr, pct, sg, day, ok, F0, F1, F2, Q } = h, LC = window.LightweightCharts;
  const CATS = ['Alle', 'Favoriten', 'Aktien', 'ETFs', 'Indizes', 'Rohstoffe', 'Devisen', 'Krypto'];
  const TYPES = [['candle', 'Kerzen'], ['bar', 'Balken'], ['line', 'Linie'], ['area', 'Fläche']], IV = [['D', 'Tag'], ['W', 'Woche'], ['M', 'Monat']];
  const RG = [[31, '1M'], [92, '3M'], [183, '6M'], [365, '1J'], [1096, '3J'], [0, 'Alles']];
  const IND = { vol: 'Volumen', sma20: 'SMA 20', sma50: 'SMA 50', sma200: 'SMA 200', ema20: 'EMA 20', bb: 'Bollinger 20/2', rsi: 'RSI 14', macd: 'MACD 12/26/9' };
  const COL = { sma20: '--s4', sma50: '--s2', sma200: '--s1', ema20: '--s3' };
  let ch = null, main = null, bars = [], shown = '', ohlc = null, first = null, legendBase = [];
  const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
  const css = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
  const fade = (c, a) => c.replace(/^rgb\((.*)\)$/, `rgba($1, ${a})`);
  fetch('ohlc.json').then(r => r.json()).then(j => { ohlc = j; if (ui.view === 'markt') refresh(); }).catch(() => { ohlc = {}; if (ui.view === 'markt') refresh(); });

  const T = () => h.model().T, cur = () => T()[ui.sym];
  const live = t => window.Live?.of(t), chg = t => { const q = live(t); return q ? q.p / q.ref - 1 : t.c.length > 1 ? t.c.at(-1) / t.c.at(-2) - 1 : null; };
  const cache = new WeakMap();
  function daily(t) { // Schlusskurse mit Eröffnung, Hoch, Tief, Volumen verbinden
    if (cache.has(t)) return cache.get(t);
    const l = h.lib[t.sym], raw = ohlc?.[t.sym] && l ? ohlc[t.sym].split(';') : [], m = new Map(l && raw.length ? C.unpack(l.s).d.map((x, i) => [x, raw[i]]) : []);
    const out = t.d.map((time, i) => { const c = t.c[i], [o, hi, lo, v] = (m.get(time) || '').split(',').map(Number); return m.has(time) && o ? { time, open: o, high: Math.max(hi, o, c), low: Math.min(lo, o, c), close: c, vol: v * 1000 } : { time, open: c, high: c, low: c, close: c, vol: 0 }; });
    if (ohlc) cache.set(t, out); return out;
  }
  function group(a, iv) {
    if (iv === 'D') return a; const out = []; let k0 = '';
    for (const b of a) { let k = b.time.slice(0, 7); if (iv === 'W') { const d = new Date(b.time + 'T12:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); k = C.iso(d); }
      if (k !== k0) { out.push({ ...b }); k0 = k; } else { const x = out.at(-1); x.high = Math.max(x.high, b.high); x.low = Math.min(x.low, b.low); x.close = b.close; x.vol += b.vol; } }
    return out;
  }
  const seg = (a, opts, c, l) => `<div class="seg" role="group" aria-label="${l}">${opts.map(([v, n]) => `<button data-m="${a}" data-v="${v}" aria-pressed="${v == c}">${n}</button>`).join('')}</div>`;
  const fav = s => h.docs()['w-' + h.key(s)];

  const REITER = { kurs: 'Überblick', news: 'Nachrichten', termine: 'Termine', firma: 'Firma', markt: 'Gewinner und Verlierer' };
  const reiter = () => { const el = document.querySelector('.term'), a = Object.keys(REITER).filter(k => k !== 'firma' || cur()?.cat === 'Aktien'), r = a.includes(ui.m.r) ? ui.m.r : 'kurs'; el.dataset.r = r; el.classList.toggle('wz', !!ui.m.wz); $('mreiter').innerHTML = a.map(k => `<button data-m="r" data-v="${k}" aria-pressed="${k === r}">${REITER[k]}</button>`).join(''); };
  const html = () => `<div class="term" data-r="kurs"><aside class="list" id="mlist"><div class="find"><input id="mq" type="search" placeholder="Name, Kürzel oder ISIN" aria-label="Titel suchen" value="${esc(ui.m.q)}" autocomplete="off"></div><div class="cats">${CATS.map(c => `<button data-m="cat" data-v="${c}" aria-pressed="${c === ui.m.cat}">${c}</button>`).join('')}</div><div id="mrows"></div></aside>
    <div class="mid"><div id="mhead"></div><div class="tools" id="mtools"></div><div id="mleg" class="oleg"></div><div id="mchart"></div><div class="tools" id="mfoot"></div><div class="reiter" id="mreiter" role="group" aria-label="Mehr zu diesem Titel"></div><section id="mev"></section><section id="mfp"></section><section id="mre"></section><section id="mnews"></section><section id="mki"></section><div class="over" id="mover"></div></div><aside class="info" id="minfo"></aside></div>`;

  function list() {
    const m = T(), q = ui.m.q.trim().toLowerCase(), all = Object.values(m).filter(t => t.c.length > 1);
    const a = all.filter(t => q ? (t.name + ' ' + t.sym + ' ' + (t.isin || '')).toLowerCase().includes(q) : ui.m.cat === 'Alle' || (ui.m.cat === 'Favoriten' ? fav(t.sym) : (t.cat || 'Aktien') === ui.m.cat)); first = a[0]?.sym;
    const y = $('mrows').scrollTop;
    $('mrows').innerHTML = a.map(t => { const c = chg(t); return `<button class="it" data-m="sym" data-v="${esc(t.sym)}" ${t.sym === ui.sym ? 'aria-current="true"' : ''}><span><b>${esc(t.name)}</b><small>${esc(t.sym)}</small></span><span class="n">${pr(t, live(t)?.p ?? t.c.at(-1))}<small>${sg(c, h.pct2)}</small></span></button>`; }).join('') || `<p class="dim" style="padding:16px">${ui.m.cat === 'Favoriten' && !q ? 'Noch keine Favoriten. Tippe beim Titel auf den Stern.' : 'Kein Titel gefunden. Eigene Kursreihen importierst du unter „Daten“.'}</p>`;
    $('mrows').scrollTop = y;
    for (const b of document.querySelectorAll('.cats button')) b.setAttribute('aria-pressed', !q && b.dataset.v === ui.m.cat);
  }
  function head() {
    const t = cur(), q = live(t), c = chg(t), p = q?.p ?? t.c.at(-1), f = fav(t.sym);
    $('mhead').innerHTML = `<div class="mh"><div><h2>${esc(t.name)}</h2><span class="dim">${esc(t.sym)}, ${esc([t.cat, t.sector !== 'ETF' && t.sector].filter(Boolean).join(', '))}${h.lib[t.sym]?.isin ? '<br>ISIN ' + esc(h.lib[t.sym].isin) : ''}</span></div><div class="px"><span class="big">${pr(t, p)}</span><span>${sg(p - (q ? q.ref : t.c.at(-2)), x => pr(t, x))} (${sg(c, h.pct2)})${q ? `<small class="lv">${esc(q.when)}</small>` : ''}</span></div><div class="acts"><button class="only-s" data-m="list">Märkte</button><button data-m="fav" aria-pressed="${!!f}" aria-label="${f ? 'Aus Favoriten entfernen' : 'Zu Favoriten'}">${f ? '★' : '☆'}</button><button data-a="watch" data-v="${esc(t.sym)}">Kursmarke</button></div></div>`;
    $('mtools').innerHTML = seg('iv', IV, ui.m.iv, 'Kerzenlänge') + `<label class="sel"><span>Darstellung</span><select id="mtype">${TYPES.map(([v, l]) => `<option value="${v}" ${v === ui.m.type ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <details class="menu" id="mind"><summary>Indikatoren</summary><div>${ui.m.cmp || +ui.m.scale === 2 ? '<p class="dim" style="margin:6px 0">Durchschnitte und Bollinger pausieren in der Prozentansicht.</p>' : ''}${Object.entries(IND).map(([k, l]) => `<label class="ck"><input type="checkbox" id="mi-${k}" ${ui.m.ind[k] ? 'checked' : ''}>${l}</label>`).join('')}</div></details>
      <label class="sel"><span>Vergleich</span><select id="mcmp">${h.opts(ui.m.cmp, 'Vergleichen')}</select></label>
      <div class="seg" role="group" aria-label="Zeichnen"><button data-m="draw" data-v="h" aria-pressed="${ui.m.draw === 'h'}">Linie</button><button data-m="draw" data-v="t" aria-pressed="${ui.m.draw === 't'}">Trend</button><button data-m="undraw">Letzte löschen</button></div>`;
    $('mfoot').innerHTML = seg('rg', RG, ui.m.rg, 'Zeitraum') + (ui.m.wz ? seg('scale', [[0, 'Linear'], [1, 'Log'], [2, '%']], ui.m.cmp ? 2 : ui.m.scale, 'Skala') : '') + `<button data-m="wz" aria-pressed="${!!ui.m.wz}">Werkzeuge</button>`; reiter();
  }
  const back = (t, n) => { const e = new Date(t.d.at(-1) + 'T12:00'); e.setDate(e.getDate() - n); const i = C.at(t.d, C.iso(e)); return i < 0 ? null : t.c.at(-1) / t.c[i] - 1; };
  const ytd = t => { const i = C.at(t.d, t.d.at(-1).slice(0, 4) - 1 + '-12-31'); return i < 0 ? null : t.c.at(-1) / t.c[i] - 1; };
  function info() {
    const t = cur(), D = daily(t), b = D.at(-1), yr = D.slice(C.at(t.d, C.iso(new Date(new Date(b.time + 'T12:00') - 365 * 864e5))) + 1 || 0), lo = Math.min(...yr.map(x => x.low)), hi = Math.max(...yr.map(x => x.high)), c = t.c, last = c.at(-1);
    const s = n => C.sma(c, n).at(-1), M = C.macd(c), r = C.rsi(c).at(-1), stock = ['Aktien', 'ETFs'].includes(t.cat || 'Aktien'), P = h.model().hold.find(x => x.sym === t.sym), w = fav(t.sym);
    const sig = [['Über SMA 20', s(20), last > s(20)], ['Über SMA 50', s(50), last > s(50)], ['Über SMA 200', s(200), last > s(200)], ['SMA 50 über SMA 200', s(200), s(50) > s(200)], ['MACD über Signal', M.sig.at(-1), M.line.at(-1) > M.sig.at(-1)], ['RSI über 50', r, r > 50], ['Höher als vor 3 Monaten', back(t, 92), back(t, 92) > 0], ['Obere Hälfte der Jahresspanne', hi > lo ? 1 : null, last > (hi + lo) / 2]].filter(x => x[1] != null), up = sig.filter(x => x[2]).length;
    $('minfo').innerHTML = (P ? `<section><h3>${ui.mode === 'own' ? 'Deine Position' : 'Position im Musterdepot'}</h3>${h.dl([['Bestand', Q.format(P.qty) + ' Stück'], ['Einstand', pr(t, P.cost / P.qty)], ['Wert', h.eur(P.val)], ['Gewinn', sg(P.val - P.cost, h.eur) + ' (' + sg(P.val / P.cost - 1, pct) + ')']])}</section>` : '') + (w && (w.above || w.below) ? `<section><h3>Kursmarken</h3>${h.dl([w.above && ['Obere', pr(t, w.above)], w.below && ['Untere', pr(t, w.below)]].filter(Boolean))}</section>` : '') +
      `<section><h3>Handelstag ${day(b.time)}</h3>${h.dl([['Eröffnung', pr(t, b.open)], ['Hoch', pr(t, b.high)], ['Tief', pr(t, b.low)], ['Voriger Schluss', pr(t, c.at(-2))], b.vol && ['Volumen', new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 1 }).format(b.vol)]].filter(Boolean))}</section>
      <section><h3>52 Wochen</h3><div class="rng"><i style="left:${hi > lo ? Math.max(0, Math.min(100, (last - lo) / (hi - lo) * 100)) : 50}%"></i></div><div class="rl"><span>${pr(t, lo)}</span><span>${pr(t, hi)}</span></div></section>
      <section><h3>Entwicklung</h3><div class="pf">${[['1 Woche', back(t, 7)], ['1 Monat', back(t, 31)], ['3 Monate', back(t, 92)], ['Lfd. Jahr', ytd(t)], ['1 Jahr', back(t, 365)], ['3 Jahre', back(t, 1096)]].map(([l, v]) => `<div><small>${l}</small>${sg(v, pct)}</div>`).join('')}</div></section>
      <section><h3>Trendlage: ${up} von ${sig.length} Signalen positiv</h3><div class="gauge"><i style="width:${up / sig.length * 100}%"></i></div><ul class="sig">${sig.map(x => `<li><span class="${x[2] ? 'up' : 'down'}" aria-hidden="true">${x[2] ? '▲' : '▼'}</span> ${x[0]}<em>${x[2] ? 'ja' : 'nein'}</em></li>`).join('')}</ul><p class="dim">Beschreibt den bisherigen Verlauf, keine Prognose.</p></section>` +
      (stock ? `<section><h3>Kennzahlen</h3>${h.dl([['KGV', ok(t.pe) ? F1.format(t.pe) : '–'], ['Dividendenrendite', ok(t.dy) ? pct(t.dy / 100) : '–'], ['Umsatzwachstum, letzte 12 Monate', ok(t.gr) ? sg(t.gr / 100, pct) : '–'], ['Schwankung pro Jahr', pct(C.sd(C.rets(c.slice(-250))) * Math.sqrt(252))]])}</section>` : '');
  }
  function overview() {
    const a = Object.values(T()).filter(t => t.cat === 'Aktien' && t.c.length > 1).map(t => ({ t, c: chg(t) })).sort((x, y) => y.c - x.c); if (a.length < 6) { $('mover').innerHTML = ''; return; }
    const mx = Math.max(...a.map(x => Math.abs(x.c))), row = x => `<button class="mv" data-m="sym" data-v="${esc(x.t.sym)}"><span>${esc(x.t.name)}</span><i><u class="${x.c < 0 ? 'neg' : ''}" style="width:${Math.abs(x.c) / mx * 100}%"></u></i>${sg(x.c, h.pct2)}</button>`;
    const S = {}; a.forEach(x => (S[x.t.sector] ??= []).push(x.c)); const sec = Object.entries(S).map(([k, v]) => [k, C.mean(v), v.length]).sort((x, y) => y[1] - x[1]), ms = Math.max(...sec.map(x => Math.abs(x[1])));
    const up = a.filter(x => x.c > 0).length;
    $('mover').innerHTML = `<section><h3>Gewinner</h3>${a.slice(0, 6).map(row).join('')}</section><section><h3>Verlierer</h3>${a.slice(-6).reverse().map(row).join('')}</section><section><h3>Branchen im Schnitt</h3>${sec.map(([k, v]) => `<div class="mv"><span>${esc(k)}</span><i><u class="${v < 0 ? 'neg' : ''}" style="width:${Math.abs(v) / ms * 100}%"></u></i>${sg(v, h.pct2)}</div>`).join('')}<p class="dim" style="margin-top:8px">${up} von ${a.length} Aktien im Plus, jeweils zum vorigen Handelstag.</p></section>`;
  }

  let books = null;
  fetch('bilanzen.json').then(r => r.json()).then(j => { books = j.b; }).catch(() => { }).then(() => h.ready() && ui.view === 'markt' && $('mfp') && firm());
  function firm() {
    const el = $('mfp'), t = cur(); if (!el) return; el.innerHTML = ''; const b = t && books?.[t.sym]; if (!b) return;
    const Y = Profil.years(b).slice(-5), y = Y.at(-1), bank = Profil.fin(Y), cu = b.c === 'USD' ? '$' : '€', nm = esc(t.name.split(',')[0]);
    const mrd = x => ok(x) ? (Math.abs(x) < 9950 ? F2 : F1).format(x / 1000) : '–', p = x => ok(x) ? pct(x) : '–', end = new Date(y.date + 'T12:00').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    const bars = (l, k) => { const v = Y.map(x => x[k]), hi = Math.max(0, ...v), lo = Math.min(0, ...v), sp = hi - lo || 1; return `<figure><figcaption>${l} <span class="dim">in Mrd. ${cu}</span></figcaption><div class="fb">${Y.map(x => `<div><i><b class="${x[k] < 0 ? 'm' : ''}" style="bottom:${((Math.min(0, x[k]) - lo) / sp * 100).toFixed(1)}%;height:${(Math.abs(x[k]) / sp * 100).toFixed(1)}%"></b></i><span>${mrd(x[k])}</span><small>${x.year}</small></div>`).join('')}</div></figure>`; };
    const per = Math.abs(y.m) * 100, R = [['Umsatz', x => mrd(x.r)], ['Wachstum', x => ok(x.gr) ? sg(x.gr, pct) : '–'], !bank && ['Betriebsgewinn', x => mrd(x.o)], ['Gewinn', x => mrd(x.n)], ['Gewinnmarge', x => p(x.m)], !bank && ['Freier Cashflow', x => mrd(x.f)], !bank && ['Schulden', x => mrd(x.d)], !bank && ['Flüssige Mittel', x => mrd(x.k)], ['Eigenkapitalquote', x => p(x.q)], ['Gezahlte Dividenden', x => mrd(x.div)]].filter(Boolean);
    const g = Profil.group(t.sym), peers = g ? g.s.filter(s => books[s] && T()[s]) : [];
    el.innerHTML = `<h3>Firmenprofil</h3><p><b>${nm} hat zuletzt ${mrd(y.r)} Mrd. ${cu} im Jahr umgesetzt${ok(y.gr) ? `, ${pct(Math.abs(y.gr))} ${y.gr >= 0 ? 'mehr' : 'weniger'} als im Jahr davor` : ''}.</b> ${y.n >= 0 ? `Von 100 ${cu} Umsatz blieben ${per < 1 ? 'weniger als 1' : F0.format(per)} ${cu} Gewinn.` : `Unterm Strich stand ein Verlust von ${mrd(-y.n)} Mrd. ${cu}.`}</p>
      <div class="fg">${bars('Umsatz', 'r')}${bars('Gewinn', 'n')}</div>
      <div class="scroll"><table class="ft fy"><thead><tr><th>In Mrd. ${cu}${Y.map(x => `<th class="n">${x.year}`).join('')}</tr></thead><tbody>${R.map(([l, f]) => `<tr><td>${l}${Y.map(x => `<td class="n">${f(x)}`).join('')}</tr>`).join('')}</tbody></table></div>
      <details class="gl"><summary>Begriffe einfach erklärt</summary><dl><dt>Umsatz</dt><dd>Alles Geld, das die Firma mit Verkäufen einnimmt.</dd><dt>Gewinn</dt><dd>Was nach allen Kosten und Steuern übrig bleibt.</dd><dt>Gewinnmarge</dt><dd>Wie viel vom Umsatz als Gewinn bleibt.</dd>${bank ? '' : '<dt>Betriebsgewinn</dt><dd>Gewinn aus dem eigentlichen Geschäft, vor Zinsen und Steuern.</dd><dt>Freier Cashflow</dt><dd>Geld, das nach laufenden Ausgaben und Investitionen wirklich übrig ist.</dd>'}<dt>Eigenkapitalquote</dt><dd>Welcher Teil des Vermögens der Firma selbst gehört und nicht geliehen ist.</dd></dl></details>
      ${peers.length > 1 ? `<h3>Vergleich: ${g.n}</h3><div class="scroll"><table class="ft fc"><thead><tr><th>Titel<th class="n">Umsatz in Mrd.<th class="n">Wachs&shy;tum<th class="n">Marge<th class="n">Eigenkapital&shy;quote<th class="n">KGV</tr></thead><tbody>${peers.map(s => ({ s, c: books[s].c === 'USD' ? '$' : '€', o: T()[s], v: Profil.years(books[s]).at(-1) })).sort((a, b) => (b.v.m ?? -9) - (a.v.m ?? -9)).map(x => `<tr${x.s === t.sym ? ' class="me"' : ''}><td>${x.s === t.sym ? esc(x.o.name) : `<button class="t" data-m="sym" data-v="${esc(x.s)}">${esc(x.o.name)}</button>`}<td class="n">${mrd(x.v.r)} ${x.c}<td class="n">${ok(x.v.gr) ? sg(x.v.gr, pct) : '–'}<td class="n">${p(x.v.m)}<td class="n">${p(x.v.q)}<td class="n">${ok(x.o.pe) ? F1.format(x.o.pe) : '–'}</tr>`).join('')}</tbody></table></div>` : ''}
      <p class="dim">Letztes Geschäftsjahr bis ${end}${peers.length > 1 ? '. Im Vergleich zählt je Firma ihr letztes Geschäftsjahr, sortiert nach Gewinnmarge' : ''}.${bank ? ' Schulden fehlen hier, weil sie bei Banken und Versicherern zum Geschäft gehören.' : ''} Quelle: Yahoo Finance, Abweichungen zum Geschäftsbericht sind möglich.</p>`;
  }
  let past = null, rk = '', rall = 0;
  fetch('reaktionen.json').then(r => r.json()).then(j => { past = j; }).catch(() => { }).then(() => h.ready() && ui.view === 'markt' && $('mre') && react());
  function react() {
    const el = $('mre'), t = cur(); if (!el) return; el.innerHTML = ''; if (!past || !t?.c.length) return;
    const K = [['Q', 'Quartalszahlen'], ['EU', 'EZB-Entscheide'], ['US', 'Fed-Entscheide']], E = Object.fromEntries(K.map(([k]) => [k, Reaktion.events(past, t, k)])), av = K.filter(([k]) => E[k].length >= 4); if (!av.length) return;
    const k = av.some(x => x[0] === rk) ? rk : av[0][0], ev = E[k], s = Reaktion.stats(ev), nm = esc(t.name.split(',')[0]), show = ev.slice(rall ? -40 : -8).reverse(), max = Math.max(...show.map(e => Math.abs(e.r)));
    const word = k === 'Q' ? 'nach Quartalszahlen' : k === 'EU' ? 'nach EZB-Entscheiden' : 'nach Fed-Entscheiden', num = (x, u) => ok(x) ? F2.format(x) + u : '–';
    el.innerHTML = `<h3>Kursreaktionen auf frühere Termine</h3><div class="row">${av.map(([v, l]) => `<button data-m="rk" data-v="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
      <p><b>${nm} bewegte sich ${word} im Schnitt um ${pct(s.move)}.</b> Das ist ${s.x >= 1.15 ? `${F1.format(s.x)}-mal so viel wie üblich` : s.x <= .85 ? 'weniger als üblich' : 'etwa so viel wie üblich'}.</p>
      <ul class="rg">${s.groups.sort((a, b) => b.n - a.n).map(g => `<li><span>${g.g}</span><span>${g.n < 3 ? `${g.n === 1 ? 'Nur 1 Fall' : 'Nur 2 Fälle'}, zu wenig für einen Schnitt` : `Kurs stieg in ${g.up} von ${g.n} Fällen, im Schnitt ${sg(g.avg, pct)}`}</span></li>`).join('')}</ul>
      <div class="rt">${show.map(e => `<div><span>${day(e.d)}</span><span class="dim">${k === 'Q' ? `Gewinn je Aktie ${num(e.a, '')}, erwartet ${num(e.b, '')}` : ok(e.a) ? `${e.a ? sg(e.a, x => F2.format(x)) + ' Punkte' : 'Unverändert'}, Zins ${num(e.b, ' %')}` : ''}</span><i><b class="${e.r >= 0 ? 'p' : 'm'}" style="width:${(Math.abs(e.r) / max * 50).toFixed(1)}%"></b></i><span>${sg(e.r, pct)}${e.n > 1 ? '*' : ''}</span></div>`).join('')}</div>
      ${ev.length > 8 ? `<button class="t" data-m="rall">${rall ? 'Weniger anzeigen' : `Alle ${ev.length} anzeigen`}</button>` : ''}
      <p class="dim">${show.some(e => e.n > 1) ? '* Uhrzeit der Meldung unbekannt, deshalb über zwei Handelstage gerechnet. ' : ''}Vergleich der Schlusskurse vor und nach dem Termin. Andere Nachrichten am selben Tag wirken mit, und frühere Reaktionen sagen die nächste nicht voraus. Quelle: ${k === 'Q' ? 'Yahoo Finance' : k === 'EU' ? 'EZB, Einlagesatz' : 'Federal Reserve, obere Grenze der Spanne'}.</p>`;
  }
  let allNews = '';
  function stories() {
    const t = cur(), a = h.newsOf(t.sym), more = allNews === t.sym;
    $('mev').innerHTML = h.termine(t.sym); $('mki').innerHTML = h.ki(t); firm(); react(); $('mnews').innerHTML = `<h3>Nachrichten zu ${esc(t.name.split(',')[0])}</h3>` + (a.length ? `<ul class="news">${a.slice(0, more ? 30 : 5).map(n => h.story(n)).join('')}</ul>${a.length > 5 && !more ? `<button class="t" data-m="news">Alle ${Math.min(30, a.length)} anzeigen</button>` : ''}<p class="dim">${h.newsNote()}</p>` : `<p class="dim">${!h.newsReady() ? 'Nachrichten werden geladen.' : t.cat === 'ETFs' ? 'Zu ETFs gibt es keine eigenen Nachrichten.' : 'Zurzeit keine Meldungen.'}</p>`);
  }

  // ---------- Chart
  function legend(b, others) {
    const t = cur(), el = $('mleg'); if (!b || !el) return; const i = bars.indexOf(b), pv = bars[i - 1];
    el.innerHTML = `<span>${day(b.time)}</span><span>E <b>${pr(t, b.open)}</b></span><span>H <b>${pr(t, b.high)}</b></span><span>T <b>${pr(t, b.low)}</b></span><span>S <b>${pr(t, b.close)}</b></span>${pv ? sg(b.close / pv.close - 1, h.pct2) : ''}` + legendBase.map(l => `<span><i style="background:${l.color}"></i>${esc(l.name)}${ok(l.v[i]) ? ' <b>' + esc(l.f(l.v[i])) + '</b>' : ''}</span>`).join('');
  }
  function draw(keep) {
    const el = $('mchart'), t = cur(); if (!el || !LC) return;
    const range = keep && ch && shown === ui.sym + ui.m.iv ? ch.timeScale().getVisibleLogicalRange() : null; ch?.remove(); ch = null; el.textContent = '';
    bars = group(daily(t), ui.m.iv); const c = bars.map(b => b.close), I = ui.m.ind, up = css('--cu'), dn = css('--cd'), ink = css('--ink'), other = ui.m.cmp && ui.m.cmp !== ui.sym && T()[ui.m.cmp];
    const rel = !!other || +ui.m.scale === 2; const panes = !!I.rsi + !!I.macd; el.style.height = `calc(clamp(320px, 52vh, 560px) + ${panes * 120}px)`;
    const f = p => new Intl.NumberFormat('de-DE', { minimumFractionDigits: t.dec || 2, maximumFractionDigits: t.dec || 2 }).format(p);
    ch = LC.createChart(el, { autoSize: true, layout: { background: { color: css('--bg') }, textColor: css('--dim'), fontFamily: 'Inter, system-ui, sans-serif', fontSize: 12, panes: { separatorColor: css('--rule') } }, grid: { vertLines: { color: css('--grid') }, horzLines: { color: css('--grid') } }, crosshair: { mode: 0 }, rightPriceScale: { borderColor: css('--rule'), mode: other ? 2 : +ui.m.scale }, timeScale: { borderColor: css('--rule'), rightOffset: 4 }, localization: { locale: 'de-DE', dateFormat: 'dd.MM.yyyy' } });
    const pf = { type: 'custom', minMove: 1 / 10 ** (t.dec || 2), formatter: f }, flat = { priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
    const ty = !ohlc && ['candle', 'bar'].includes(ui.m.type) ? 'line' : ui.m.type, ac = css('--acc');
    main = ty === 'candle' ? ch.addSeries(LC.CandlestickSeries, { upColor: up, downColor: dn, borderVisible: false, wickUpColor: up, wickDownColor: dn, priceFormat: pf }) : ty === 'bar' ? ch.addSeries(LC.BarSeries, { upColor: up, downColor: dn, priceFormat: pf }) : ty === 'area' ? ch.addSeries(LC.AreaSeries, { lineColor: ac, topColor: fade(ac, .3), bottomColor: fade(ac, 0), lineWidth: 2, priceFormat: pf }) : ch.addSeries(LC.LineSeries, { color: ac, lineWidth: 2, priceFormat: pf });
    main.setData(['candle', 'bar'].includes(ty) ? bars.map(({ vol, ...b }) => b) : bars.map(b => ({ time: b.time, value: b.close })));
    legendBase = [];
    const line = (v, color, name, pane = 0, o = {}, lf = f) => { const s = ch.addSeries(LC.LineSeries, { color, lineWidth: 1.5, ...flat, priceFormat: pane ? { type: 'custom', minMove: .01, formatter: lf } : pf, ...o }, pane); s.setData(bars.map((b, i) => ok(v[i]) ? { time: b.time, value: v[i] } : { time: b.time })); if (name) legendBase.push({ name, color, v, f: lf }); return s; };
    if (I.vol && bars.some(b => b.vol)) { const s = ch.addSeries(LC.HistogramSeries, { ...flat, priceScaleId: 'vol', priceFormat: { type: 'volume' } }); s.priceScale().applyOptions({ scaleMargins: { top: .84, bottom: 0 } }); s.setData(bars.map(b => ({ time: b.time, value: b.vol, color: fade(b.close >= b.open ? up : dn, .35) }))); }
    for (const [k, n, fn] of [['sma20', 20, C.sma], ['sma50', 50, C.sma], ['sma200', 200, C.sma], ['ema20', 20, C.ema]]) if (I[k] && !rel) line(fn(c, n), css(COL[k]), IND[k]);
    // In Prozent hätte jede Linie ihre eigene Nulllinie, Durchschnitte wären dort irreführend
    if (I.bb && !rel) { const B = C.boll(c), g = css('--dim'); line(B.hi, g, 'Bollinger oben', 0, { lineStyle: 2, lineWidth: 1 }); line(B.lo, g, 'Bollinger unten', 0, { lineStyle: 2, lineWidth: 1 }); }
    if (other) { const m = new Map(group(daily(other), ui.m.iv).map(b => [b.time, b.close])), od = other.d, v = bars.map(b => m.get(b.time) ?? (C.at(od, b.time) >= 0 ? other.c[C.at(od, b.time)] : null)); line(v, css('--s2'), other.name, 0, { lineWidth: 2 }, x => pr(other, x)); }
    let p = 0; const n1 = x => F1.format(x);
    if (I.rsi) { p++; const s = line(C.rsi(c), css('--s1'), 'RSI', p, { autoscaleInfoProvider: () => ({ priceRange: { minValue: 10, maxValue: 90 } }) }, n1); for (const y of [30, 70]) s.createPriceLine({ price: y, color: css('--dim'), lineWidth: 1, lineStyle: 2, axisLabelVisible: false }); }
    if (I.macd) { p++; const M = C.macd(c), s = ch.addSeries(LC.HistogramSeries, { ...flat, priceFormat: { type: 'custom', minMove: .0001, formatter: x => F2.format(x) } }, p); s.setData(bars.map((b, i) => ok(M.hist[i]) ? { time: b.time, value: M.hist[i], color: fade(M.hist[i] >= 0 ? up : dn, .5) } : { time: b.time })); line(M.line, css('--s1'), 'MACD', p, {}, x => F2.format(x)); line(M.sig, css('--s2'), 'Signal', p, {}, x => F2.format(x)); }
    ch.panes().forEach((x, i) => { x.setStretchFactor(i ? 120 : 460); if (i) ch.priceScale('right', i).applyOptions({ mode: 0 }); });
    // Marken, Einstand, eigene Linien, eigene Buchungen
    const pl = (price, title, color, st = 2) => main.createPriceLine({ price, title, color, lineWidth: 1, lineStyle: st, axisLabelVisible: true });
    const w = fav(t.sym), P = h.model().hold.find(x => x.sym === t.sym), z = h.docs()['z-' + h.key(t.sym)];
    if (w?.above) pl(w.above, 'Obere Marke', css('--dim')); if (w?.below) pl(w.below, 'Untere Marke', css('--dim')); if (P) pl(P.cost / P.qty, 'Einstand', css('--acc'));
    const D = bars.map(b => b.time);
    for (const x of z?.v || []) if (x.length === 1) pl(x[0], '', css('--s2'), 0); else { const a = D[Math.max(0, C.at(D, x[0]))], b = D[Math.max(0, C.at(D, x[2]))]; if (a !== b && !rel) ch.addSeries(LC.LineSeries, { ...flat, color: css('--s2'), lineWidth: 2, priceFormat: pf, autoscaleInfoProvider: () => null }).setData([{ time: a, value: x[1] }, { time: b, value: x[3] }]); }
    const mk = C.sortTx(h.model().tx.filter(x => x.sym === t.sym && x.type !== 'div' && C.at(D, x.date) >= 0)).map(x => ({ time: D[C.at(D, x.date)], position: x.type === 'buy' ? 'belowBar' : 'aboveBar', shape: x.type === 'buy' ? 'arrowUp' : 'arrowDown', color: ink, text: (x.type === 'buy' ? 'Kauf ' : 'Verkauf ') + Q.format(x.qty) })); const nd = new Set(); for (const n of h.newsOf(t.sym)) { const i = n.w ? C.at(D, C.iso(new Date(n.t * 1000))) : -1; if (i >= 0 && !nd.has(D[i])) { nd.add(D[i]); mk.push({ time: D[i], position: 'aboveBar', shape: 'circle', color: css('--s4'), text: n.w }); } } mk.sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : 0); if (mk.length) LC.createSeriesMarkers(main, mk);
    shown = ui.sym + ui.m.iv; range ? ch.timeScale().setVisibleLogicalRange(range) : zoom();
    const at = new Map(bars.map(b => [b.time, b])); legend(bars.at(-1)); ch.subscribeCrosshairMove(e => legend(at.get(e.time) || bars.at(-1)));
    let p1 = null; ch.subscribeClick(e => {
      if (!ui.m.draw || !e.point || !e.time || e.paneIndex) return; const y = main.coordinateToPrice(e.point.y); if (!(y > 0)) return; const v = +y.toFixed(t.dec || 2);
      if (ui.m.draw === 't' && !p1) { p1 = [e.time, v]; return h.toast('Jetzt den zweiten Punkt anklicken.'); }
      const nw = ui.m.draw === 'h' ? [v] : p1[0] < e.time ? [...p1, e.time, v] : [e.time, v, ...p1]; if (ui.m.draw === 't' && nw[0] === nw[2]) return h.toast('Der zweite Punkt braucht einen anderen Tag.');
      ui.m.draw = null; store([...(z?.v || []), nw]);
    });
    el.style.cursor = ui.m.draw ? 'crosshair' : '';
  }
  const store = v => h.put('z-' + h.key(ui.sym), { k: 'z', sym: ui.sym, v });
  function zoom() { const t = bars.at(-1).time, d = new Date(t + 'T12:00'); d.setDate(d.getDate() - ui.m.rg); const i = ui.m.rg ? Math.max(0, C.at(bars.map(b => b.time), C.iso(d))) : 0; ch.timeScale().setVisibleLogicalRange({ from: i, to: bars.length + 3 }); }
  function liveBar() { // laufender Tag als letzte Kerze, zählt nicht für Durchschnitte und Signale
    const t = cur(), q = t && live(t); if (!main || !q || shown === '' || ui.m.iv !== 'D' || ui.m.cmp || +ui.m.scale === 2 || !bars.length || q.d <= bars.at(-1).time) return;
    try { main.update(['candle', 'bar'].includes(ui.m.type) ? { time: q.d, open: q.o, high: q.h, low: q.l, close: q.p } : { time: q.d, value: q.p }); } catch { }
  }
  function tick() { if (!$('mchart') || !cur()) return; list(); if (!$('mind')?.open && !$('mhead').contains(document.activeElement) && !$('mtools').contains(document.activeElement)) head(); overview(); liveBar(); }
  function refresh() { if (!$('mchart')) return; const s = T(); if (!s[ui.sym]?.c.length) ui.sym = s.DAX ? 'DAX' : Object.keys(s).find(x => s[x].c.length > 1); if (!ui.sym) return; list(); const o = $('mind')?.open; head(); if (o) $('mind').open = true; info(); stories(); overview(); draw(true); liveBar(); window.Live?.day(); }
  const save = () => { try { localStorage.setItem('boersentool-ansicht', JSON.stringify({ ...ui.m, draw: null, q: '' })); } catch { } };
  function click(b) {
    const v = b.dataset.v, m = ui.m;
    ({ sym() { ui.sym = v; m.draw = null; $('mlist').classList.remove('open'); refresh(); if (b.classList.contains('mv')) scrollTo(0, 0); }, cat() { m.cat = v; m.q = $('mq').value = ''; list(); }, list() { $('mlist').classList.toggle('open'); }, news() { allNews = ui.sym; stories(); }, rk() { rk = v; react(); }, rall() { rall = !rall; react(); }, iv() { m.iv = v; head(); draw(); }, rg() { m.rg = +v; head(); zoom(); }, r() { m.r = v; reiter(); window.Live?.day(); }, wz() { m.wz = +!m.wz; head(); }, scale() { m.scale = +v; if (+v !== 2) m.cmp = ''; head(); draw(true); },
      draw() { m.draw = m.draw === v ? null : v; head(); draw(true); if (m.draw) h.toast(v === 'h' ? 'Klick im Chart auf die gewünschte Höhe.' : 'Klick im Chart auf den ersten Punkt.'); }, undraw() { const z = h.docs()['z-' + h.key(ui.sym)]; if (!z?.v.length) return h.toast('Hier sind keine eigenen Linien.'); store(z.v.slice(0, -1)); },
      fav() { const id = 'w-' + h.key(ui.sym), w = h.docs()[id]; w ? h.del(id, w.above || w.below ? 'Favorit und Kursmarken entfernt.' : 'Aus Favoriten entfernt.') : h.put(id, { k: 'w', sym: ui.sym, above: null, below: null }); } })[b.dataset.m](); save();
  }
  function input(e) { const { id, value } = e.target; if (id === 'mq') { ui.m.q = value; list(); } else if (id === 'mtype') { ui.m.type = value; draw(true); } else if (id === 'mcmp') { ui.m.cmp = value; head(); draw(true); } else if (id.startsWith('mi-')) { ui.m.ind[id.slice(3)] = +e.target.checked; draw(true); } else return; save(); }
  addEventListener('keydown', e => { if (ui.view !== 'markt') return; if (e.key === '/' && !e.target.matches('input,textarea,select')) { e.preventDefault(); $('mlist').classList.add('open'); $('mq').focus(); } if (e.key === 'Enter' && e.target.id === 'mq' && first) { ui.sym = first; $('mlist').classList.remove('open'); refresh(); } });
  addEventListener('pointerdown', e => { const d = $('mind'); if (d?.open && !d.contains(e.target)) d.open = false; });
  const re = () => ui.view === 'markt' && $('mchart') && h.ready() && draw(true); new MutationObserver(re).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', re);
  return { html, refresh, tick, cur, click, input, chg, back, close() { ch?.remove(); ch = null; shown = ''; } };
};
