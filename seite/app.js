{
const $ = i => document.getElementById(i), C = Calc;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = (n, x = {}) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n, ...x });
const F2 = nf(2), F1 = nf(1), F0 = nf(0), Q = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 4 });
const ok = x => x != null && Number.isFinite(+x);
const eur = x => ok(x) ? F2.format(x) + '\u00a0€' : '–', eur0 = x => ok(x) ? F0.format(x) + '\u00a0€' : '–';
const pct2 = x => ok(x) ? F2.format(x * 100) + '\u00a0%' : '–';
const pr = (t, x) => ok(x) ? nf(t?.dec || 2).format(x) + '\u00a0' + (t?.unit || '€') : '–'; // Kurs in der Einheit des Titels
const inEur = t => !t?.unit || t.unit === '€';
const pct = x => ok(x) ? F1.format(x * 100) + '\u00a0%' : '–';
const sg = (x, f) => !ok(x) ? '–' : `<span class="${x > 0 ? 'up' : x < 0 ? 'down' : ''}">${x > 0 ? '+' : ''}${f(x)}</span>`;
const day = s => s ? s.slice(8) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : '–';
const today = () => C.iso(new Date());
const key = s => s.replace(/[^A-Z0-9]/g, '_');

// ---------- Zustand
const VIEWS = { markt: 'Märkte', news: 'Nachrichten', termine: 'Termine', signale: 'Signale', depot: 'Depot', tagebuch: 'Tagebuch', screener: 'Screener', backtest: 'Backtest', spiel: 'Spielgeld', watchlist: 'Watchlist', risiko: 'Risiko', daten: 'Daten' };
// Fünf Bereiche oben, die Unterseiten stehen eine Zeile tiefer. Alte Adressen wie #watchlist gelten weiter
const GRUPPEN = [['Märkte', ['markt']], ['Nachrichten', ['news']], ['Termine', ['termine']], ['Depot', ['depot', 'watchlist', 'tagebuch', 'risiko', 'daten']], ['Strategien', ['signale', 'spiel', 'backtest', 'screener']]], gruppe = () => GRUPPEN.find(g => g[1].includes(ui.view));
const ui = { mode: null, view: 'markt', dr: 0, sym: 'DAX', m: { type: 'candle', iv: 'D', rg: 365, ind: { vol: 1, sma50: 1, sma200: 1 }, scale: 0, cat: 'Alle', q: '', cmp: '', draw: null }, f: { cat: 'Aktien' }, nw: { k: 'Alle', mine: 0, de: 0, q: '', n: 20 }, sort: ['y1', -1], bt: { strat: 'sma', fast: 20, slow: 100, low: 30, high: 70, n: 50, cap: 10000, fix: 1, pct: 0.1, sym: '' }, dlg: null };
const lib = {}; let libSrc = ''; // mitgelieferte Kurse aus kurse.json
try { ui.m = { ...ui.m, ...JSON.parse(localStorage.getItem('boersentool-ansicht')) }; } catch { }
let libState = 'load'; const demoDocs = {};
// Musterdepot: ausgedachte Käufe zu echten Schlusskursen
function fillDemo() {
  const px = (s, back) => { const t = parsed(lib[s]), d = new Date(t.d.at(-1) + 'T12:00'); d.setDate(d.getDate() - back); const i = Math.max(0, C.at(t.d, C.iso(d))); return [t.d[i], t.c[i]]; }; let n = 0;
  const tx = (s, back, type, qty, amt) => { if (!lib[s]) return; const [date, p] = px(s, back); demoDocs['t-muster' + String(++n).padStart(2, '0')] = { k: 't', date, sym: s, type, qty: type === 'div' ? 0 : qty, price: type === 'div' ? amt : p, fee: type === 'div' ? 0 : 1 }; };
  tx('EUNL', 1050, 'buy', 40); tx('SAP', 1000, 'buy', 10); tx('ALV', 900, 'buy', 6); tx('MSFT', 820, 'buy', 4); tx('EUNL', 600, 'buy', 20); tx('EOAN', 560, 'buy', 80); tx('ALV', 500, 'div', 0, 90); tx('NVDA', 430, 'buy', 12); tx('KO', 380, 'buy', 15); tx('SAP', 300, 'sell', 4); tx('EOAN', 200, 'div', 0, 44); tx('BTC', 150, 'buy', .02);
  const w = (s, a, b) => { if (!lib[s]) return; const p = px(s, 0)[1]; demoDocs['w-' + key(s)] = { k: 'w', sym: s, above: a ? +(p * a).toPrecision(4) : null, below: b ? +(p * b).toPrecision(4) : null }; };
  w('SAP', 1.06, .94); w('GOLD', 1.05); w('DAX'); w('BTC', 0, .9);
  // Ausgedachte Tagebucheinträge zu echten Kursen
  const j = (n, s, a, b, o) => { if (!lib[s]) return; const [date, ein] = px(s, a), t = parsed(lib[s]), i0 = t.d.indexOf(date), e = b ? t.d.indexOf(px(s, b)[0]) : -1, hit = b && o.stop ? t.c.findIndex((c, i) => i > i0 && i <= e && (c <= ein * o.stop || c >= ein * o.ziel)) : -1, i1 = hit > 0 ? hit : e, z = b ? [t.d[i1], t.c[i1]] : null; demoDocs['j-muster' + n] = Tagebuch.clean({ sym: s, date, ein, art: 'spiel', ...o, stop: o.stop ? +(ein * o.stop).toFixed(2) : null, ziel: o.ziel ? +(ein * o.ziel).toFixed(2) : null, ...(z ? { ende: z[0], aus: z[1] } : {}) }); };
  j(1, 'SAP', 300, 250, { why: 'Gute Zahlen gelesen und auf steigende Kurse gehofft.', gef: 'ruhig', stop: .92, ziel: 1.15, plan: 'ja', lern: 'Mit festem Plan musste ich nicht bei jeder Schwankung nachsehen.' });
  j(2, 'NVDA', 210, 196, { why: 'Alle haben darüber geredet und ich wollte dabei sein.', gef: 'angst', plan: 'nein', lern: 'Ich hatte keinen Ausstieg geplant und bin nervös geworden.' });
  j(3, 'EOAN', 160, 90, { why: 'Stabile Dividende und wenig Schwankung.', gef: 'ruhig', stop: .93, ziel: 1.1, plan: 'ja', lern: 'Ich habe mich an den Ausstieg gehalten, den ich vorher aufgeschrieben hatte.' });
  j(4, 'BTC', 70, 58, { why: 'Nach dem Verlust davor wollte ich schnell etwas gutmachen.', gef: 'frust', plan: 'nein', lern: 'Nach einem Verlust erst einmal einen Tag warten.' });
  j(5, 'ALV', 30, 0, { why: 'Günstiges KGV und steigender Gewinn.', gef: 'unsicher', stop: .94, ziel: 1.12 });
} let own = {}, ready = false, store = null, note = '', dead = false;
const docs = () => ui.mode === 'own' ? own : demoDocs;
const now = t => window.Live?.of(t)?.p ?? t.c.at(-1); // Live-Kurse gibt es nur in der eigenständigen App
let M = null; // abgeleitetes Modell, einmal je Datenstand
const cache = new WeakMap();
const parsed = o => { let t = cache.get(o); if (!t) cache.set(o, t = { ...o, ...C.unpack(o.s) }); return t; };
// Eigene Einträge ergänzen die mitgelieferte Reihe und gehen am selben Tag vor
const merged = new WeakMap();
const withLib = o => { const l = lib[o.sym]; if (!l) return parsed(o); let t = merged.get(o); if (!t) { const a = parsed(l), b = parsed(o), m = new Map(a.d.map((x, i) => [x, a.c[i]])); b.d.forEach((x, i) => m.set(x, b.c[i])); const e = [...m].sort((x, y) => x[0] < y[0] ? -1 : 1); merged.set(o, t = { ...o, pe: o.pe ?? l.pe, dy: o.dy ?? l.dy, gr: o.gr ?? l.gr, own: true, d: e.map(x => x[0]), c: e.map(x => x[1]) }); } return t; };
const base = sym => docs()['p-' + key(sym)] || { k: 'p', sym, name: lib[sym]?.name || sym, sector: lib[sym]?.sector || '', pe: null, dy: null, gr: null, s: '' };
function model() {
  if (M) return M;
  const T = {}, tx = [], watch = []; for (const s in lib) T[s] = parsed(lib[s]);
  for (const [id, o] of Object.entries(docs())) if (o.k === 'p') T[o.sym] = withLib(o); else if (o.k === 't') tx.push({ id, ...o }); else if (o.k === 'w') watch.push({ id, ...o });
  const { pos } = C.fifo(tx), syms = Object.keys(T).sort((a, b) => T[a].name.localeCompare(T[b].name, 'de'));
  const hold = Object.values(pos).filter(p => p.qty > 1e-9).map(p => { const t = T[p.sym], c = t?.c.length ? t.c : null, price = c ? now(t) : p.last; return { ...p, name: t?.name || tx.find(x => x.sym === p.sym && x.n)?.n || p.sym, sector: t?.sector || 'Ohne Branche', price, noPrice: !c, d1: c?.length > 1 ? MK.chg(t) : null, val: p.qty * price }; }).sort((a, b) => b.val - a.val);
  const val = hold.reduce((s, h) => s + h.val, 0), cost = hold.reduce((s, h) => s + h.cost, 0), P = Object.values(pos);
  const wl = watch.map(w => { const t = T[w.sym], p = t && now(t); return { ...w, name: t?.name || w.sym, t, p, hit: !p ? '' : w.above && p >= w.above ? 'above' : w.below && p <= w.below ? 'below' : '' }; }).sort((a, b) => !!b.hit - !!a.hit || a.name.localeCompare(b.name, 'de'));
  return M = { T, syms, tx, hold, val, cost, real: P.reduce((s, p) => s + p.real, 0), div: P.reduce((s, p) => s + p.div, 0), hist: C.history(tx, T), wl, alarms: wl.filter(w => w.hit).length };
}
const perf = (t, n) => n === 1 ? MK.chg(t) : MK.back(t, n);

// ---------- Speichern
const fail = e => toast(e?.code === 'quota_exceeded' ? 'Der Speicher ist voll. Die Änderung wurde nicht gespeichert.' : 'Speichern hat nicht geklappt. Bitte noch einmal versuchen.');
const changed = () => { M = null; paint(); };
const queue = {}, failed = new Set(); let open_ = 0, saved = '';
const state = () => failed.size ? `${failed.size} ${failed.size === 1 ? 'Änderung ist' : 'Änderungen sind'} noch nicht gespeichert.` : open_ ? 'Wird gespeichert …' : saved ? `Zuletzt gespeichert um ${saved} Uhr.` : '';
const stamp = () => { saved = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };
function persist(id) {
  if (ui.mode !== 'own') return;
  if (store === 'local') { try { localStorage.setItem('boersentool', JSON.stringify(own)); stamp(); } catch (e) { fail(e); } return bar(); }
  const val = own[id]; open_++; bar(); // je Dokument ein Schreibvorgang nach dem anderen
  queue[id] = (queue[id] || Promise.resolve()).then(() => val ? store.doc(id).set(val) : store.doc(id).delete()).then(() => { failed.delete(id); stamp(); }, e => { failed.add(id); fail(e); }).then(() => { open_--; bar(); });
}
// Viele Einträge auf einmal, null löscht. Passt es nicht in den Speicher, bleibt alles beim Alten
function viele(o) {
  const vor = own; own = { ...own }; for (const id in o) o[id] ? own[id] = o[id] : delete own[id];
  if (store === 'local') { try { localStorage.setItem('boersentool', JSON.stringify(own)); stamp(); } catch { own = vor; return false; } return true; }
  const m = ui.mode; ui.mode = 'own'; for (const id in o) persist(id); ui.mode = m; return true;
}
function put(id, o) { docs()[id] = o; persist(id); changed(); }
function del(id, msg) { const o = docs()[id], m = ui.mode; delete docs()[id]; persist(id); changed(); toast(msg, 'Rückgängig', () => { if (ui.mode === m) put(id, o); }); }
const newId = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

async function connect() {
  const local = () => { store = 'local'; try { own = JSON.parse(localStorage.getItem('boersentool')) || {}; } catch { own = {}; } note = 'Gespeichert wird nur in diesem Browser.'; loaded(); };
  if (!window.claude?.use) return local();
  const timer = setTimeout(() => { note = 'Dein gespeichertes Depot ist gerade nicht erreichbar.'; bar(); }, 10000);
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && await user?.id();
    if (!id) { clearTimeout(timer); return local(); }
    const col = db.collection('data/users/' + id);
    col.onSnapshot(s => {
      if (s.metadata.fromCache && !ready && s.empty) return;
      const mine = Object.fromEntries([...failed].map(id => [id, own[id]])); own = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); for (const id in mine) mine[id] ? own[id] = mine[id] : delete own[id];
      if (!s.metadata.fromCache) { clearTimeout(timer); note = ''; }
      store = col; ready ? (ui.mode === 'own' ? changed() : 0) : loaded();
    }, () => { clearTimeout(timer); dead = true; note = 'Die Verbindung zum Speicher ist weg. Bitte die Seite neu öffnen.'; bar(); });
  } catch { clearTimeout(timer); note = 'Dein gespeichertes Depot ist gerade nicht erreichbar.'; bar(); }
}
const mine = () => Object.values(own).some(o => o.k !== 'k'); // die abendliche KI-Zusammenfassung ist kein eigener Eintrag
function loaded() { ready = true; if (!ui.mode) ui.mode = mine() ? 'own' : 'demo'; M = null; show(); }
function bar() {
  const o = ui.mode === 'own', b = $('mode');
  const dep = gruppe()[0] === 'Depot'; $('bartext').textContent = (o ? '' : dep ? 'Musterdepot mit ausgedachten Käufen, wird nicht gespeichert.' : ui.view === 'markt' ? 'Mit Musterdepot.' : '') + (libSrc && (!window.Live || ui.view === 'daten') ? ' ' + libSrc : '') + (note && (o || store !== 'local') ? ' ' + note : '') + (o && state() ? ' ' + state() : ''); $('retry').hidden = !(o && failed.size && !open_);
  b.hidden = !ready || dead || !dep; b.textContent = o ? 'Musterdepot ansehen' : mine() ? 'Zu deinem Depot' : 'Eigenes Depot starten';
}
$('retry').onclick = () => [...failed].forEach(persist);
$('mode').onclick = () => { ui.mode = ui.mode === 'own' ? 'demo' : 'own'; M = null; show(); };

let tt; function toast(msg, label, fn) { const t = $('toast'); clearTimeout(tt); t.textContent = msg; if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); } t.hidden = false; tt = setTimeout(() => t.hidden = true, 7000); }

// ---------- Liniendiagramm mit Fadenkreuz
const charts = new Map(), ro = new ResizeObserver(es => es.forEach(e => { const c = charts.get(e.target); if (c && Math.abs(c.w - e.contentRect.width) > 1) drawChart(e.target); }));
function chart(id, o) { const el = $(id); if (!el) return; if (!charts.has(el)) ro.observe(el); charts.set(el, { ...o, w: 0 }); drawChart(el); }
function ticks(lo, hi, n) { const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(m => m * p >= raw) * p, a = []; for (let v = Math.ceil(lo / s) * s; v <= hi + s * 1e-6; v += s) a.push(Math.abs(v) < s * 1e-6 ? 0 : v); return a; }
function drawChart(el) {
  const o = charts.get(el), W = o.w = el.clientWidth; if (!W) return;
  const H = o.h, R = 62, B = 24, T = 10, n = o.d.length, fmt = o.fmt || (v => F2.format(v));
  let all = o.lines.flatMap(l => l.v).concat(o.bars || [], o.inc || []).filter(ok), lo = Math.min(...all), hi = Math.max(...all);
  if (o.range) [lo, hi] = o.range; else { const p = (hi - lo || Math.abs(hi) || 1) * .05; lo -= p; hi += p; }
  const X = i => n < 2 ? 0 : i / (n - 1) * (W - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const tk = o.ticks || ticks(lo, hi, H < 150 ? 2 : 5), tf = o.tfmt || (v => (Math.abs(hi - lo) < 10 ? F2 : F0).format(v));
  let s = tk.map(v => `<line x1="0" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/><text x="${W - R + 8}" y="${Y(v) + 4}">${esc(tf(v))}</text>`).join('');
  const k = Math.max(2, Math.min(6, Math.floor(W / 130)));
  for (let j = 0; j < k; j++) { const i = Math.round((n - 1) * (j + .5) / k), x = o.d[i]; s += `<text x="${X(i)}" y="${H - 5}" text-anchor="middle">${n > 200 ? x.slice(5, 7) + '/' + x.slice(0, 4) : x.slice(8) + '.' + x.slice(5, 7) + '.'}</text>`; }
  if (o.bars) { const w = Math.max(1, (W - R) / n - 1); s += o.bars.map((v, i) => ok(v) ? `<rect x="${X(i) - w / 2}" y="${Math.min(Y(0), Y(v))}" width="${w}" height="${Math.abs(Y(v) - Y(0))}" fill="var(--dim)" opacity=".45"/>` : '').join(''); }
  for (const l of o.lines) {
    let p = '', on = false; l.v.forEach((v, i) => { if (!ok(v)) { on = false; return; } p += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; });
    if (l.area) s += `<path d="${p}L${X(n - 1)} ${Y(Math.max(lo, Math.min(hi, 0)))}L0 ${Y(Math.max(lo, Math.min(hi, 0)))}Z" fill="${l.color}" opacity=".12"/>`;
    s += `<path d="${p}" fill="none" stroke="${l.color}" stroke-width="${l.w || 2}" stroke-linejoin="round" ${l.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
  }
  for (const m of o.marks || []) { const x = X(m.i), y = Y(m.v), u = m.buy ? 1 : -1; s += `<path d="M${x} ${y + 6 * u}l6 ${10 * u}h-12z" fill="var(--ink)" stroke="var(--bg)" stroke-width="2" paint-order="stroke"/>`; }
  el.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(o.label)}">${s}<line class="x" y1="${T}" y2="${H - B}" stroke="var(--ink)" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const svg = el.firstChild, line = svg.querySelector('.x'), tip = el.lastChild; let cur = n - 1;
  const hide = () => { tip.hidden = true; line.setAttribute('visibility', 'hidden'); };
  const at = i => { cur = i = Math.max(0, Math.min(n - 1, i)); line.setAttribute('x1', X(i)); line.setAttribute('x2', X(i)); line.setAttribute('visibility', 'visible'); tip.innerHTML = `${day(o.d[i])}` + o.lines.filter(l => ok(l.v[i])).map(l => `<br>${esc(l.name)}: <b>${esc(fmt(l.v[i]))}</b>`).join('') + (o.marks || []).filter(m => m.i === i).map(m => '<br>' + esc(m.t)).join(''); tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(0, X(i) + 12 + w > W ? X(i) - w - 12 : X(i) + 12) + 'px'; };
  svg.onpointermove = svg.onpointerdown = e => at(Math.round((e.clientX - svg.getBoundingClientRect().left) / (W - R) * (n - 1)));
  svg.onpointerleave = svg.onblur = hide;
  svg.onkeydown = e => { const m = { ArrowLeft: -1, ArrowRight: 1, PageUp: -20, PageDown: 20 }[e.key]; if (m) { e.preventDefault(); at(cur + m); } else if (e.key === 'Escape') hide(); };
}
const legend = a => `<div class="leg">${a.map(l => `<span><i style="background:${l.color}"></i>${esc(l.name)}</span>`).join('')}</div>`;
const seg = (id, opts, cur) => opts.map(([v, l]) => `<button data-a="${id}" data-v="${v}" aria-pressed="${v == cur}">${l}</button>`).join('');
const opts = (cur, none) => { const G = {}; model().syms.forEach(s => (G[model().T[s].cat || 'Eigene'] ??= []).push(s)); return (none ? `<option value="">${none}</option>` : '') + Object.entries(G).sort((a, b) => a[0].localeCompare(b[0])).map(([g, a]) => `<optgroup label="${esc(g)}">${a.map(s => `<option value="${esc(s)}" ${s === cur ? 'selected' : ''}>${esc(model().T[s].name)}</option>`).join('')}</optgroup>`).join(''); };
const dl = a => `<dl>${a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const RNG = [[21, '1 M'], [125, '6 M'], [250, '1 J'], [0, 'Alles']];
const cut = (a, n) => n ? a.slice(-n - 1) : a;
const NOPRICE = `<div class="empty"><h2>Noch keine Kurse</h2><p>Importiere zuerst eine Kursreihe als CSV. Danach funktionieren Chart, Screener, Backtest und Risiko.</p><button class="go" data-a="csv">Kurse importieren</button></div>`;
const usable = () => model().syms.filter(s => model().T[s].c.length > 1);
const pick = s => usable().includes(s) ? s : model().hold.find(h => usable().includes(h.sym))?.sym || usable()[0];
const link = (s, name) => model().T[s]?.c.length ? `<button class="t" data-a="open" data-v="${esc(s)}">${esc(name)}</button>` : esc(name);

// ---------- Nachrichten: Überschriften mit Link zur Quelle
let news = null, newsAt = 0;
const when = t => { const d = new Date(t * 1000), h = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), k = C.iso(d); return (k === today() ? 'Heute' : k === C.iso(new Date(Date.now() - 864e5)) ? 'Gestern' : day(k)) + ', ' + h; };
const safe = l => /^https:\/\/([a-z]+\.)?finance\.yahoo\.com\//.test(l);
const badge = n => n.w ? `<span class="imp">Wichtig: ${esc(n.w)}</span>` : '';
const story = (n, tags) => `<li class="${n.w ? 'hot' : ''}">${badge(n)}<a href="${esc(n.l)}" target="_blank" rel="noopener">${esc(n.h)}</a><div class="dim"><time datetime="${new Date(n.t * 1000).toISOString()}">${when(n.t)}</time>, ${esc(n.p)}${n.en ? ', Englisch' : ''}${tags ? ', ' + esc(n.k) + n.s.filter(s => model().T[s]).slice(0, 4).map(s => ` <button class="tag" data-a="open" data-v="${esc(s)}">${esc(model().T[s].name.split(',')[0])}</button>`).join('') : ''}</div></li>`;
const newsOf = s => (news || []).filter(n => n.s.includes(s));
const newsNote = () => newsAt ? `Stand ${when(newsAt)}, über Yahoo Finance.` : '';
fetch('nachrichten.json').then(r => r.json()).then(j => { news = j.items.filter(n => safe(n.l)); newsAt = j.t; }).catch(() => { news = []; }).then(() => { if (libState !== 'load' && ['news', 'markt'].includes(ui.view)) part(); });

// ---------- Bereiche
const V = {
  depot() {
    const m = model(), h = m.hist;
    if (!m.tx.length) return `<div class="empty"><h2>Dein Depot ist noch leer</h2><p>Trag deinen ersten Kauf ein. Danach siehst du Wertverlauf, Rendite und Risiko. Der Kurs zum Kaufdatum wird bei bekannten Titeln automatisch eingesetzt.</p><div class="row"><button class="go" data-a="tx">Kauf eintragen</button><button data-a="tr">Trade Republic einlesen</button><button data-a="csv">Kurse importieren</button><button data-a="restore">Sicherung einspielen</button></div></div>`;
    const sec = {}; m.hold.forEach(x => sec[x.sector] = (sec[x.sector] || 0) + x.val); const S = Object.entries(sec).sort((a, b) => b[1] - a[1]), mx = S[0]?.[1];
    const y = h ? C.at(h.d, (new Date().getFullYear() - 1) + '-12-31') : -1, d1 = m.hold.reduce((s, x) => s + (ok(x.d1) ? x.val - x.val / (1 + x.d1) : 0), 0);
    return `<section class="two"><div><p class="dim" style="margin:0">Depotwert</p><p class="big">${eur(m.val)}</p><p>${sg(d1, eur)} zum vorigen Kurs</p>
      ${h ? `<div class="row">${seg('dr', RNG, ui.dr)}</div>${legend([{ name: 'Depotwert', color: 'var(--s1)' }, { name: 'Netto investiert', color: 'var(--s2)' }])}<div class="ch" id="c1"></div>` : '<p class="dim">Der Verlauf erscheint, sobald Kurse für deine Titel importiert sind.</p>'}</div>
      <div>${dl([['Einstand mit Gebühren', eur(m.cost)], ['Buchgewinn', sg(m.val - m.cost, eur)], ['Realisiert (FIFO)', sg(m.real, eur)], ['Dividenden', sg(m.div, eur)], ['Gewinn insgesamt', sg(m.val - m.cost + m.real + m.div, eur)], ['Rendite seit Beginn', h ? sg(h.r.at(-1) - 1, pct) : '–'], ['Rendite dieses Jahr', h ? sg(h.r.at(-1) / (y >= 0 ? h.r[y] : 1) - 1, pct) : '–']])}<p class="dim" style="margin-top:10px">Rendite zeitgewichtet: Einzahlungen und Entnahmen verzerren sie nicht.</p></div></section>
      <section><div class="row sp"><h2 style="margin:0">Positionen</h2><div class="row" style="margin:0"><button data-a="tr">Trade Republic einlesen</button><button class="go" data-a="tx">Buchung eintragen</button></div></div>
      <div class="scroll"><table class="stack"><thead><tr><th>Titel<th class="n">Stück<th class="n">Einstand je Stück<th class="n">Kurs<th class="n">Wert<th class="n">Gewinn<th class="n">Anteil</tr></thead><tbody>${m.hold.map(p => `<tr><td>${link(p.sym, p.name)}<td class="n">${Q.format(p.qty)}<td class="n">${eur(p.cost / p.qty)}<td class="n">${eur(p.price)}${p.noPrice ? '<small>letzter Buchungskurs</small>' : ''}<td class="n">${eur(p.val)}<td class="n">${sg(p.val - p.cost, eur)}<small>${sg(p.val / p.cost - 1, pct)}</small><td class="n">${pct(p.val / m.val)}</tr>`).join('')}</tbody></table></div></section>
      <section class="two"><div><h2>Buchungen</h2><div class="scroll"><table class="stack"><thead><tr><th>Datum<th>Art<th>Titel<th class="n">Stück<th class="n">Kurs/Betrag<th></tr></thead><tbody>${C.sortTx(m.tx).reverse().map(t => `<tr><td>${day(t.date)}<td>${{ buy: 'Kauf', sell: 'Verkauf', div: 'Dividende' }[t.type]}<td>${esc(m.T[t.sym]?.name || t.n || t.sym)}<td class="n">${t.type === 'div' ? '' : Q.format(t.qty)}<td class="n">${eur(t.price)}<td class="n"><button class="t" data-a="tx" data-v="${esc(t.id)}">Ändern</button><button class="t" data-a="txdel" data-v="${esc(t.id)}">Löschen</button></tr>`).join('')}</tbody></table></div></div>
      <div><h2>Branchen</h2>${S.map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><i style="width:${v / mx * 100}%"></i><span class="n">${pct(v / m.val)}</span></div>`).join('') || '<p class="dim">Keine offenen Positionen.</p>'}</div></section>`;
  },
  news() {
    const w = ui.nw; return `<section><h2>Börsen- und Wirtschaftsnachrichten</h2><div class="row">${seg('nk', ['Alle', 'Wichtig', 'Börse', 'Wirtschaft', 'Unternehmen', 'Analysten', 'Rohstoffe', 'Devisen', 'Krypto'].map(x => [x, x]), w.k)}</div><div class="f"><label>Suchen<input id="n-q" type="search" value="${esc(w.q)}" placeholder="Stichwort, Kürzel oder ISIN"></label><div><label class="ck"><input type="checkbox" id="n-mine" ${w.mine ? 'checked' : ''}>Nur Depot und Favoriten</label><label class="ck"><input type="checkbox" id="n-de" ${w.de ? 'checked' : ''}>Nur auf Deutsch</label></div></div><div id="nl"></div></section>`;
  },
  termine: () => TK.html(),
  markt() { return usable().length ? MK.html() : NOPRICE; },
  screener() {
    if (!usable().length) return NOPRICE;
    const f = ui.f, sec = [...new Set(model().syms.map(s => model().T[s].sector).filter(Boolean))].sort();
    const i = (k, l) => `<label>${l}<input id="f-${k}" inputmode="decimal" value="${esc(f[k])}" placeholder="egal"></label>`;
    return `<section><h2>Screener</h2><div class="row">${[['cheap', 'Günstig bewertet'], ['div', 'Hohe Dividende'], ['grow', 'Wachstum'], ['low', 'Überverkauft'], ['trend', 'Aufwärtstrend'], ['', 'Zurücksetzen']].map(([v, l]) => `<button data-a="preset" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="f"><label>Art<select id="f-cat"><option value="">Alle</option>${['Aktien', 'ETFs', 'Indizes', 'Rohstoffe', 'Devisen', 'Krypto'].map(x => `<option ${x === f.cat ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>Branche<select id="f-sector"><option value="">Alle</option>${sec.map(x => `<option ${x === f.sector ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>${i('peMax', 'KGV höchstens')}${i('dyMin', 'Dividende mindestens %')}${i('grMin', 'Wachstum mindestens %')}${i('y1Min', '1 Jahr mindestens %')}${i('rsiMax', 'RSI höchstens')}</div>
      <label class="ck"><input type="checkbox" id="f-trend" ${f.trend ? 'checked' : ''}>Nur über dem 200-Tage-Schnitt</label><div id="scr"></div></section>`;
  },
  backtest() {
    if (!usable().length) return NOPRICE;
    const b = ui.bt; b.sym = pick(b.sym); const i = (k, l) => `<label>${l}<input id="b-${k}" inputmode="decimal" value="${esc(String(b[k]).replace('.', ','))}"></label>`;
    return `<section><h2>Backtest</h2><div class="f"><label>Titel<select id="b-sym">${opts(b.sym)}</select></label><label>Regel<select id="b-strat">${[['sma', 'Zwei Durchschnitte kreuzen'], ['rsi', 'RSI-Umkehr'], ['brk', 'Ausbruch auf neues Hoch']].map(([v, l]) => `<option value="${v}" ${v === b.strat ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${{ sma: i('fast', 'Kurzer Schnitt, Tage') + i('slow', 'Langer Schnitt, Tage'), rsi: i('low', 'Kaufen unter RSI') + i('high', 'Verkaufen über RSI'), brk: i('n', 'Hoch der letzten Tage') }[b.strat]}${i('cap', 'Startkapital €')}${i('fix', 'Gebühr je Auftrag €')}${i('pct', 'Gebühr %')}</div>
      <p class="dim">${{ sma: 'Investiert, solange der kurze Durchschnitt über dem langen liegt.', rsi: 'Kauft nach starkem Rückgang und verkauft nach starkem Anstieg.', brk: 'Kauft beim höchsten Kurs des Zeitraums und verkauft beim tiefsten Kurs des halben Zeitraums.' }[b.strat]}</p><div id="btr"></div></section>`;
  },
  spiel: () => SP.html(),
  tagebuch: () => TB.html(),
  signale: () => SI.html(),
  watchlist() {
    const m = model(); if (!usable().length) return NOPRICE;
    return `<section><div class="row sp"><h2 style="margin:0">Watchlist</h2><button class="go" data-a="watch">Titel beobachten</button></div>${m.wl.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Titel<th class="n">Kurs<th class="n">Letzte Änderung<th class="n">Untere Marke<th class="n">Obere Marke<th>Status<th></tr></thead><tbody>${m.wl.map(w => `<tr><td>${link(w.sym, w.name)}<td class="n">${pr(w.t, w.p)}<td class="n">${w.t ? sg(perf(w.t, 1), pct) : '–'}<td class="n">${pr(w.t, w.below)}<td class="n">${pr(w.t, w.above)}<td>${w.hit ? `<span class="hit">${w.hit === 'above' ? '▲ Obere' : '▼ Untere'} Marke erreicht</span>` : w.above || w.below ? 'Wartet' : 'Ohne Marke'}<td class="n"><button class="t" data-a="watch" data-v="${esc(w.sym)}">Ändern</button><button class="t" data-a="wdel" data-v="${esc(w.id)}">Löschen</button></tr>`).join('')}</tbody></table></div>` : '<p>Noch keine Titel auf der Liste.</p>'}<p class="dim" style="margin-top:14px">Geprüft wird mit dem zuletzt gespeicherten Kurs, wenn du die Seite öffnest oder einen Kurs einträgst. ${'Ob eine Marke erreicht ist, siehst du hier beim Öffnen. Mitteilungen gibt es in dieser Fassung nicht.'}</p></section>`;
  },
  risiko: () => usable().length ? rechner() + V.depotrisiko() : NOPRICE,
  depotrisiko() {
    const m = model(), r = m.hold.length && C.risk(m.hold, m.T);
    if (!r) return usable().length ? '<div class="empty"><h2>Noch nichts auszuwerten</h2><p>Dafür braucht es mindestens eine offene Position mit 30 gemeinsamen Handelstagen.</p></div>' : NOPRICE;
    const top = m.hold[0], nm = s => m.T[s].name;
    return `<section class="two"><div><h2>Dein Depot: Rückgang vom jeweiligen Höchststand</h2><div class="ch" id="c1"></div><p class="dim">Rückrechnung mit deinen heutigen Gewichten über ${r.days.length - 1} gemeinsame Handelstage.${r.missing.length ? ' Ohne ' + esc(r.missing.join(', ')) + ', weil Kurse fehlen.' : ''}</p></div>
      <div>${dl([['Größter Rückgang', sg(Math.min(...r.dd), pct)], ['Schwankung pro Jahr', pct(r.vol)], ['Rendite pro Jahr', sg(r.pa, pct)], ['Rendite je Risiko', F2.format(r.pa / r.vol)], ['Tagesverlust, 95 %', eur0(r.var95 * m.val)], ['Schnitt der schlechtesten 5 %', eur0(r.es95 * m.val)], ['Schlechtester Tag', sg(r.worst, pct)], ['Größte Position', esc(top.name) + ', ' + pct(top.val / m.val)]])}<p class="dim" style="margin-top:10px">Tagesverlust, 95 %: An 19 von 20 Tagen war der Verlust kleiner.</p></div></section>
      <section><h2>Wie stark laufen deine Titel gleich?</h2><p>1 heißt: Sie bewegen sich gleich. Nahe 0 heißt: Sie bewegen sich unabhängig und streuen dein Risiko besser.</p><div class="scroll"><table><thead><tr><th>Titel<th class="n">Schwankung${r.syms.map(s => `<th class="n">${esc(s)}`).join('')}</tr></thead><tbody>${r.syms.map((s, i) => `<tr><td>${esc(nm(s))} <span class="dim">${esc(s)}</span><td class="n">${pct(r.vols[i])}${r.corr[i].map((x, j) => `<td class="n" style="padding-inline:10px;${i === j ? 'color:var(--dim)' : `background:color-mix(in srgb,var(${x < 0 ? '--neg' : '--pos'}) ${Math.round(Math.abs(x) * 45)}%,var(--bg))`}">${F2.format(x)}`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
  },
  daten() {
    const m = model();
    return `<section><div class="row sp"><h2 style="margin:0">Kursdaten</h2><div class="row" style="margin:0"><button class="go" data-a="csv">CSV importieren</button><button data-a="backup">Sicherung speichern</button><button data-a="restore">Sicherung einspielen</button></div></div>
      ${m.syms.length ? `<details class="gl"><summary>Alle ${m.syms.length} Titel ansehen und bearbeiten</summary><div class="scroll"><table class="stack"><thead><tr><th>Titel<th>Branche<th class="n">Kurse<th>Von<th>Bis<th class="n">Letzter Kurs<th></tr></thead><tbody>${m.syms.map(s => { const t = m.T[s]; return `<tr><td>${link(s, t.name)}<small>${esc(s)}</small><td>${esc(t.sector || '–')}<td class="n">${F0.format(t.c.length)}<td>${day(t.d[0])}<td>${day(t.d.at(-1))}<td class="n">${pr(t, t.c.at(-1))}<td class="n"><button class="t" data-a="price" data-v="${esc(s)}">Kurs</button><button class="t" data-a="title" data-v="${esc(s)}">Kennzahlen</button>${docs()['p-' + key(s)] ? `<button class="t" data-a="tdel" data-v="${esc(s)}">${lib[s] ? 'Zurücksetzen' : 'Löschen'}</button>` : ''}</tr>`; }).join('')}</tbody></table></div></details>` : '<p>Noch keine Kursreihen.</p>'}
      </section><section><h2>So kommen Kurse hinein</h2><p>${libSrc ? esc(libSrc) + ' Sie werden werktags am späten Abend aktualisiert. ' : ''}Weitere Titel: Lade bei deiner Bank oder einem Kursportal die historischen Kurse als CSV herunter und importiere sie hier. Die Datei braucht ein Datum und einen Schlusskurs, deutsche und englische Schreibweise werden erkannt. Kurse in Dollar rechnest du vorher in Euro um.</p><p>Die mitgelieferten Kurse sind um Aktiensplits bereinigt. Bei einem Kauf vor einem Split trägst du deshalb die heutige Stückzahl und den umgerechneten Kaufkurs ein.</p><p>Ein neuer Import für denselben Titel ergänzt die Reihe und überschreibt gleiche Tage.</p></section>`;
  }
};

// ---------- Risikorechner
const RK = { cap: '1000', pct: '1', sym: 'SAP', ein: '', stop: '', ziel: '', fee: '1', ganz: 0 }; try { Object.assign(RK, JSON.parse(localStorage.getItem('boersentool-risiko'))); } catch { }
const rkT = () => { const T = model().T; if (!T[RK.sym]?.c.length || !inEur(T[RK.sym])) { RK.sym = usable().find(s => inEur(T[s])); RK.ein = ''; } return T[RK.sym]; };
const swing = t => C.sd(C.rets(t.c.slice(-61))); // normale Tagesschwankung der letzten 60 Handelstage
function rkFill() { const t = rkT(); if (RK.ein) return; const p = now(t); RK.ein = dec(+p.toPrecision(6)); RK.stop = dec(+(p * (1 - Math.min(.5, 3 * swing(t)))).toPrecision(4)); RK.ziel = dec(+(p * (1 + Math.min(1, 6 * swing(t)))).toPrecision(4)); }
function rechner() {
  rkFill(); const T = model().T, i = (k, l, x = '') => field('k-' + k, l, RK[k], 'inputmode="decimal" autocomplete="off" ' + x), G = usable().filter(s => inEur(T[s]) && T[s].cat !== 'Indizes');
  return `<section><h2>Risikorechner</h2><p>Wie viel darfst du kaufen, damit ein Fehler nicht wehtut? Du legst fest, wie viel du höchstens verlieren willst. Der Rechner sagt dir die passende Stückzahl.</p><div class="two"><div><div class="f">${i('cap', 'Dein Kapital €')}${i('pct', 'Höchstens verlieren %')}${i('fee', 'Gebühr je Auftrag €')}</div><div class="f"><label>Titel<select id="k-sym">${['Aktien', 'ETFs', 'Krypto', 'Eigene'].map(c => { const a = G.filter(s => (T[s].cat || 'Eigene') === c); return a.length ? `<optgroup label="${c}">${a.map(s => `<option value="${esc(s)}" ${s === RK.sym ? 'selected' : ''}>${esc(T[s].name)}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label></div><div class="f">${i('ein', 'Einstiegskurs €')}${i('stop', 'Ausstieg bei Verlust €')}${i('ziel', 'Kursziel €', 'placeholder="freiwillig"')}</div><label class="ck"><input type="checkbox" id="k-ganz" ${RK.ganz ? 'checked' : ''}>Nur ganze Stücke</label></div><div id="rk" aria-live="polite"></div></div></section>`;
}
const rkN = () => ({ cap: C.num(RK.cap), pct: C.num(RK.pct), ein: C.num(RK.ein), stop: C.num(RK.stop), ziel: RK.ziel.trim() ? C.num(RK.ziel) : null, fee: RK.fee.trim() ? C.num(RK.fee) : 0, ganz: RK.ganz });
function rechne() {
  const el = $('rk'); if (!el) return; const o = rkN(), t = rkT(), r = C.size(o), sd = swing(t);
  if (!r) { el.innerHTML = `<p class="err">${!(o.cap > 0) ? 'Bitte dein Kapital eingeben.' : !(o.pct > 0 && o.pct <= 100) ? 'Der höchste Verlust muss zwischen 0 und 100 % liegen.' : !(o.fee >= 0) ? 'Bitte die Gebühr prüfen.' : 'Der Ausstieg bei Verlust muss unter dem Einstiegskurs liegen.'}</p>`; return; }
  if (!r.qty) { el.innerHTML = `<p class="big">Lieber nicht</p><p>${r.why === 'fee' ? `Du willst höchstens ${eur(r.budget)} verlieren, aber Kauf und Verkauf kosten zusammen schon ${eur(2 * o.fee)}. Ein günstigerer Anbieter hilft hier mehr als ein höheres Risiko.` : `Schon ein Stück wäre mehr, als dein Verlust von höchstens ${eur(r.budget)} erlaubt.`}</p>`; return; }
  const n = (o.ein - o.stop) / o.ein / sd, W = [];
  if (n < 1.5) W.push(`${esc(t.name)} schwankt an einem normalen Tag um etwa ${pct(sd)}. Dein Ausstieg liegt so nah, dass ihn schon ein gewöhnlicher Tag auslösen kann.`);
  if (o.pct > 2) W.push(`${pct(o.pct / 100)} je Trade ist viel. Viele Lehrbücher nennen 1 bis 2 % als Obergrenze.`);
  if (2 * o.fee > .2 * r.budget) W.push(`Die Gebühren fressen ${pct(2 * o.fee / r.budget)} deines erlaubten Verlusts.`);
  if (r.share > .5) W.push(`${pct(r.share)} deines Kapitals stecken dann in einem einzigen Titel.`);
  if (o.ziel && o.ziel <= o.ein) W.push('Das Kursziel muss über dem Einstiegskurs liegen, sonst lässt sich keine Chance berechnen.');
  el.innerHTML = `<p class="dim" style="margin:0">Höchstens kaufen</p><p class="big">${Q.format(r.qty)} Stück für ${eur(r.sum)}</p>${dl([['Verlust, wenn dein Ausstieg greift', eur(r.loss) + ', ' + pct(r.loss / o.cap)], ['Anteil an deinem Kapital', pct(r.share)], ...(r.crv ? [['Gewinn am Kursziel', eur(r.gain)], ['Chance zu Risiko', F1.format(r.crv) + ' zu 1'], ['So oft musst du mindestens richtig liegen', pct(r.quote)]] : []), ['Kapital nach 5 Verlusten in Folge', eur(r.streak[0])], ['Kapital nach 10 Verlusten in Folge', eur(r.streak[1])]])}${r.why === 'cap' ? '<p>Mehr geht nicht, weil dein Kapital nicht reicht. Dein Risiko liegt deshalb unter der Grenze.</p>' : ''}${W.map(x => `<p class="warn">${x}</p>`).join('')}<div class="row"><button data-a="rkj">Ins Tagebuch übernehmen</button></div><p class="dim">Mit Gebühren für Kauf und Verkauf, ohne Steuern. Springt der Kurs über Nacht unter deinen Ausstieg, kann der Verlust größer sein.</p>`;
}

// ---------- KI-Texte: was sie zu lesen bekommen
const kiTitel = t => { const n = esc(t.name.split(',')[0]), a = newsOf(t.sym).length; const b = (t.cat || 'Aktien') !== 'ETFs' && a ? AI.box('news:' + t.sym, '', 'Nachrichten zusammenfassen', 'kinews', t.sym, `Fasst die ${Math.min(15, a)} neuesten Überschriften in zwei Sätzen zusammen.`) : '', c = AI.box('zahl:' + t.sym, '', 'Zahlen einfach erklären', 'kizahl', t.sym, 'Erklärt Kursverlauf, Signale und Kennzahlen in einfachen Worten.'); return b || c ? `<h3>KI-Hilfe zu ${n}</h3>${b}${c}` : ''; };
const kiSig = x => AI.box(`sig:${x.sym}:${x.d}:${x.k}`, '', 'Einfach erklären', 'kisig', `${x.sym}:${x.d}:${x.k}`, '');
const kiAbend = () => { const k = own['k-abend']; if (!k || !Array.isArray(k.items) || !(k.t > Date.now() / 1000 - 4 * 86400)) return ''; const T = model().T, L = k.items.filter(x => x && T[x.sym] && typeof x.text === 'string').slice(0, 10); return L.length ? `<details class="ki" ${ui.kio ? 'open' : ''} id="kia"><summary>KI-Zusammenfassung vom ${when(+k.t).replace('Heute', 'heutigen Tag').replace('Gestern', 'gestrigen Tag')} Uhr</summary>${L.map(x => `<p><button class="t" data-a="open" data-v="${esc(x.sym)}">${esc(T[x.sym].name)}</button><br>${esc(x.text.slice(0, 500))}</p>`).join('')}<p class="dim">Von einer KI nur aus den Überschriften geschrieben, sie kann sich irren. Die Originale stehen darüber und darunter.</p></details>` : ''; };
const pz = x => ok(x) ? +(x * 100).toFixed(1) : null;
function fakten(t) { const c = t.c, s = C.sma(c, 200).at(-1), a = Signale.scan(t).filter(x => x.d >= C.iso(new Date(Date.parse(t.d.at(-1) + 'T12:00') - 60 * 864e5))).map(x => ({ datum: x.d, signal: Signale.TEXT[x.k][0], tagesbewegungProzent: pz(x.r) })), y = c.slice(-250); return { titel: t.name, art: t.cat, branche: t.sector, stand: t.d.at(-1), kurs: c.at(-1), einheit: t.unit || '€', veraenderungProzent: { tag: pz(perf(t, 1)), monat: pz(perf(t, 30)), halbesJahr: pz(perf(t, 183)), jahr: pz(perf(t, 365)) }, ueber200TageSchnitt: s ? c.at(-1) > s : null, jahreshoch: Math.max(...y), jahrestief: Math.min(...y), rsi14: Math.round(C.rsi(c).at(-1)), normaleTagesschwankungProzent: pz(swing(t)), kgv: t.pe, dividendenrenditeProzent: t.dy, umsatzwachstumJeAktieProzent: t.gr, signaleLetzte60Tage: a }; }
const FRAGE = {
  news: s => `${AI.REGEL}\nAufgabe: Fasse die Überschriften zu ${model().T[s].name} in genau zwei Sätzen zusammen: worum ging es vor allem, und was davon ist am wichtigsten? Du kennst nur Überschriften, keine Artikel. Meinungen und Kursziele kennzeichnest du als solche. Widersprechen sich Überschriften, sag das.\nDATEN: ${JSON.stringify(newsOf(s).slice(0, 15).map(n => ({ zeit: new Date(n.t * 1000).toISOString().slice(0, 16), quelle: n.p, ueberschrift: n.h })))}`,
  zahl: s => `${AI.REGEL}\nAufgabe: Erkläre in höchstens 130 Wörtern, was diese Zahlen über ${model().T[s].name} zeigen. Beginne mit dem Kursverlauf, dann die Signale, dann die Kennzahlen. Erkläre jedes Fachwort beim ersten Mal in einem halben Satz. Fehlende Werte (null) lässt du weg. Schließe mit einem Satz dazu, was man aus diesen Zahlen nicht ablesen kann.\nDATEN: ${JSON.stringify(fakten(model().T[s]))}`,
  sig: v => { const [s, d, k] = v.split(':'), t = model().T[s], a = Signale.scan(t), x = a.find(q => q.d === d && q.k === k), p = Signale.after(t, a, x); return `${AI.REGEL}\nAufgabe: Erkläre in höchstens 80 Wörtern, was dieses Signal bedeutet, wie es entsteht und wie viel man darauf geben kann. Bei weniger als 10 früheren Fällen sagst du, dass das zu wenig für einen Schluss ist.\nDATEN: ${JSON.stringify({ signal: Signale.TEXT[k][0], datum: d, tagesbewegungProzent: pz(x.r), fruehereFaelle: p.n, einenMonatSpaeterHoeher: p.up, imSchnittProzent: pz(p.avg), titel: fakten(t) })}`; }
};
const zeichne = id => { const [k, s, d, x] = id.split(':'), t = model().T[s]; if (id === 'coach') return TB.coach(); if (k === 'sig') return kiSig({ sym: s, d, k: x }); if (!t) return ''; return k === 'news' ? AI.box(id, '', 'Nachrichten zusammenfassen', 'kinews', s) : AI.box(id, '', 'Zahlen einfach erklären', 'kizahl', s); };

// ---------- Teile, die sich beim Tippen ändern
const RAW = {
  depot() { const h = model().hist; if (!h) return; const n = ui.dr; chart('c1', { h: 330, d: cut(h.d, n), label: 'Depotwert und netto investierter Betrag', fmt: eur0, lines: [{ name: 'Depotwert', color: 'var(--s1)', v: cut(h.v, n) }, { name: 'Netto investiert', color: 'var(--s2)', v: cut(h.net, n) }] }); },
  markt() { MK.refresh(); },
  termine() { TK.refresh(); },
  news() {
    const el = $('nl'); if (!el) return; if (!news) { el.innerHTML = '<p>Nachrichten werden geladen.</p>'; return; }
    const m = model(), w = ui.nw, mine = new Set([...m.hold.map(h => h.sym), ...m.wl.map(x => x.sym)]), q = w.q.trim().toLowerCase();
    const a = news.filter(n => (w.k === 'Alle' || (w.k === 'Wichtig' ? n.w : n.k === w.k)) && (!w.mine || n.s.some(s => mine.has(s))) && (!w.de || !n.en) && (!q || (n.h + ' ' + n.p + ' ' + n.s.map(s => s + ' ' + (m.T[s]?.name || '') + ' ' + (m.T[s]?.isin || '')).join(' ')).toLowerCase().includes(q)));
    const top = w.k === 'Alle' && !q ? a.filter(n => n.w && n.t > newsAt - 3 * 86400).slice(0, 6) : [], rest = a.filter(n => !top.includes(n)); let d0 = '';
    el.innerHTML = a.length ? `<p class="dim">${a.length} Meldungen. ${newsNote()}</p>${top.length ? `<h3>Wichtig in den letzten drei Tagen</h3><ul class="news tops">${top.map(n => story(n, 1)).join('')}</ul>${kiAbend()}` : ''}<ul class="news">${rest.slice(0, w.n).map(n => { const d = C.iso(new Date(n.t * 1000)), hd = d !== d0; d0 = d; return (hd ? `<li class="dayh"><h3>${when(n.t).split(',')[0]}</h3></li>` : '') + story(n, 1); }).join('')}</ul>${rest.length > w.n ? '<button data-a="nmore">Mehr anzeigen</button>' : ''}<p class="dim" style="margin-top:14px">Originalüberschriften mit Link zur Quelle. „Wichtig“ entsteht nach festen Stichworten wie Übernahme, Gewinnwarnung oder Zinsentscheid und kann danebenliegen.</p>` : `<p>Keine passenden Meldungen.${w.mine ? ' Zu ETFs gibt es keine eigenen Nachrichten.' : ''}</p>`;
  },
  screener() {
    if (!$('scr')) return; const m = model(), f = ui.f, N = k => f[k] ? C.num(f[k]) : NaN, col = [['name', 'Titel'], ['price', 'Kurs'], ['pe', 'KGV'], ['dy', 'Dividende'], ['gr', 'Wachstum'], ['m6', '6 Monate'], ['y1', '1 Jahr'], ['rsi', 'RSI']];
    let rows = usable().map(s => { const t = m.T[s], a = C.sma(t.c, 200).at(-1); return { sym: s, name: t.name, sector: t.sector, price: t.c.at(-1), pe: t.pe, dy: t.dy, gr: t.gr, m6: perf(t, 183), y1: perf(t, 365), cat: t.cat || 'Aktien', rsi: C.rsi(t.c).at(-1), up: a && t.c.at(-1) > a }; });
    const all = rows.filter(r => !f.cat || r.cat === f.cat).length, mn = (v, k, u = 1) => isNaN(N(k)) || ok(v) && v * u >= N(k), mxx = (v, k) => isNaN(N(k)) || ok(v) && v <= N(k);
    rows = rows.filter(r => (!f.cat || r.cat === f.cat) && (!f.sector || r.sector === f.sector) && mxx(r.pe, 'peMax') && mn(r.dy, 'dyMin') && mn(r.gr, 'grMin') && mn(r.y1, 'y1Min', 100) && mxx(r.rsi, 'rsiMax') && (!f.trend || r.up));
    const [k, dir] = ui.sort; rows.sort((a, b) => k === 'name' ? dir * a.name.localeCompare(b.name, 'de') : !ok(a[k]) ? 1 : !ok(b[k]) ? -1 : dir * (a[k] - b[k]));
    $('scr').innerHTML = `<p><b>${rows.length} von ${all}</b> Titeln passen.</p>` + (rows.length ? `<label class="dim" style="max-width:260px;margin-bottom:12px">Sortieren nach<select id="sortby">${col.map(([c, l]) => `<option value="${c}" ${c === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><div class="scroll"><table class="stack"><thead><tr>${col.map(([c, l], i) => `<th class="${i ? 'n' : ''}" aria-sort="${c === k ? dir > 0 ? 'ascending' : 'descending' : 'none'}"><button class="t" data-a="sort" data-v="${c}">${l}${c === k ? dir > 0 ? ' ↑' : ' ↓' : ''}</button>`).join('')}<th></tr></thead><tbody>${rows.map(r => `<tr><td data-l="Titel">${link(r.sym, r.name)}<small>${esc(r.sector)}</small><td class="n">${pr(m.T[r.sym], r.price)}<td class="n">${ok(r.pe) ? F1.format(r.pe) : '–'}<td class="n">${ok(r.dy) ? pct(r.dy / 100) : '–'}<td class="n">${ok(r.gr) ? sg(r.gr / 100, pct) : '–'}<td class="n">${sg(r.m6, pct)}<td class="n">${sg(r.y1, pct)}<td class="n">${ok(r.rsi) ? F0.format(r.rsi) : '–'}<td class="n"><button class="t" data-a="watch" data-v="${esc(r.sym)}">Beobachten</button></tr>`).join('')}</tbody></table></div>` : '<p>Lockere einen Filter, um wieder Titel zu sehen.</p>') + '<p class="dim" style="margin-top:12px">KGV: Quartalswert, mit dem Kurs fortgeschrieben. Wachstum: Umsatz je Aktie zum Vorjahr. Dividende: letzte zwölf Monate. Ein Strich heißt, dass der Wert fehlt. Eigene Werte trägst du unter „Daten“ ein.</p>';
  },
  backtest() {
    const el = $('btr'); if (!el) return; const b = ui.bt, t = model().T[b.sym], int = x => Number.isInteger(x);
    const bad = !(b.cap > 0) || !(b.fix >= 0) || !(b.pct >= 0 && b.pct < 100) ? 'Bitte Startkapital und Gebühren prüfen.' : b.strat === 'sma' && !(int(b.fast) && int(b.slow) && b.fast > 0 && b.fast < b.slow) ? 'Der kurze Schnitt muss kleiner sein als der lange.' : b.strat === 'rsi' && !(b.low > 0 && b.low < b.high && b.high < 100) ? 'Die Kaufschwelle muss unter der Verkaufsschwelle liegen, beide zwischen 0 und 100.' : b.strat === 'brk' && !(int(b.n) && b.n > 3) ? 'Bitte mindestens 4 Tage wählen.' : '';
    const r = !bad && C.backtest(t, b); if (!r) { el.innerHTML = `<p class="err">${bad || 'Für diese Einstellung hat der Titel zu wenige Kurse.'}</p>`; return; }
    const { S, H } = r, df = S.tot - H.tot, closed = S.trades.filter(x => x.out), win = closed.filter(x => x.r > 0).length;
    el.innerHTML = `<div class="two"><div><h3 style="font-size:20px">${Math.abs(df) < .0005 ? 'Die Regel brachte genauso viel wie einfaches Halten' : `Die Regel lag ${F1.format(Math.abs(df) * 100)} Prozentpunkte ${df > 0 ? 'vor' : 'hinter'} einfachem Halten`}</h3>${legend([{ name: 'Regel', color: 'var(--s1)' }, { name: 'Kaufen und halten', color: 'var(--s2)' }])}<div class="ch" id="c1"></div></div>
      <div><table><thead><tr><th><th class="n">Regel<th class="n">Halten</tr></thead><tbody>${[['Endwert', eur0(S.end), eur0(H.end)], ['Gesamtrendite', sg(S.tot, pct), sg(H.tot, pct)], ['Rendite pro Jahr', sg(S.pa, pct), sg(H.pa, pct)], ['Größter Rückgang', sg(S.dd, pct), sg(H.dd, pct)], ['Schwankung', pct(S.vol), pct(H.vol)], ['Gebühren', eur(S.fees), eur(H.fees)], ['Erste Hälfte', ...S.halves[0].map(x => sg(x, pct))], ['Zweite Hälfte', ...S.halves[1].map(x => sg(x, pct))]].map(x => `<tr><td>${x[0]}<td class="n">${x[1]}<td class="n">${x[2]}</tr>`).join('')}</tbody></table><p class="dim" style="margin-top:10px">${S.trades.length} Käufe, ${closed.length ? `${win} von ${closed.length} abgeschlossenen mit Gewinn, ` : ''}${pct(S.inMarket)} der Tage investiert.</p></div></div>
      <p class="dim">Gekauft und verkauft wird erst zum Schlusskurs nach dem Signal. Dividenden und Steuern fehlen. Ein gutes Ergebnis in der Vergangenheit sagt wenig, wenn du lange an den Werten gedreht hast: Achte darauf, ob beide Hälften ähnlich ausfallen.</p>
      ${S.trades.length ? `<h3>Alle Käufe der Regel</h3><div class="scroll"><table class="stack"><thead><tr><th>Kauf<th class="n">Kaufkurs<th>Verkauf<th class="n">Verkaufskurs<th class="n">Ergebnis nach Gebühren</tr></thead><tbody>${[...S.trades].reverse().map(x => `<tr><td>${day(x.in)}<td class="n">${pr(t, x.pin)}<td>${x.out ? day(x.out) : 'noch offen'}<td class="n">${pr(t, x.pout)}<td class="n">${sg(x.r, pct)}</tr>`).join('')}</tbody></table></div>` : '<p>Die Regel hat in diesem Zeitraum nie gekauft.</p>'}`;
    chart('c1', { h: 320, d: r.d, fmt: eur0, lines: [{ name: 'Kaufen und halten', color: 'var(--s2)', v: H.eq }, { name: 'Regel', color: 'var(--s1)', v: S.eq }], label: 'Wert der Regel gegen Kaufen und Halten' });
  },
  spiel: () => SP.part(), tagebuch: () => { },
  signale: () => SI.part(),
  risiko() { rechne(); const m = model(), r = m.hold.length && C.risk(m.hold, m.T); if (r) chart('c1', { h: 300, d: r.days, fmt: pct, tfmt: pct, inc: [0], lines: [{ name: 'Rückgang', color: 'var(--s1)', area: 1, v: r.dd }], label: 'Rückgang vom Höchststand' }); }
};
const TICK = ['DAX', 'SPX', 'NDX', 'EURUSD', 'GOLD', 'BRENT', 'BTC'];
function nav() { $('tick').innerHTML = TICK.filter(s => model().T[s]).map(s => { const t = model().T[s]; return `<button data-tick="${s}"><span>${esc(t.name.split(/[,/]/)[0].trim() === 'Euro' ? 'EUR/USD' : t.name.split(',')[0])}</span> ${nf(t.dec || 2).format(now(t))} ${sg(MK.chg(t), pct2)}</button>`; }).join(''); const a = model().alarms; const g = gruppe(), marke = a ? `<b aria-label="${a} Marken erreicht">${a}</b>` : ''; $('nav').innerHTML = GRUPPEN.map(([l, k]) => `<a href="#${k[0]}" ${k === g[1] ? 'aria-current="page"' : ''}>${l}${l === 'Depot' ? marke : ''}</a>`).join(''); $('sub').innerHTML = g[1].length < 2 ? '' : g[1].map(k => `<a href="#${k}" ${k === ui.view ? 'aria-current="page"' : ''}>${k === 'depot' ? 'Übersicht' : VIEWS[k]}${k === 'watchlist' ? marke : ''}</a>`).join(''); const n = $('nav'), a1 = n.querySelector('[aria-current]'); if (a1) n.scrollLeft = a1.offsetLeft - n.offsetLeft - 60; }
function label() { for (const c of document.querySelectorAll('.stack td:not([data-l])')) c.dataset.l = c.closest('table').tHead.rows[0].cells[c.cellIndex]?.textContent.replace(/ [↑↓]$/, '') || ''; }
function part() { RAW[ui.view]?.(); label(); }
const LOAD = '<div class="empty" role="status"><h2>Kurse werden geladen</h2><p id="ld">Gleich geht es los.</p></div>';
function show() { MK.close(); document.body.dataset.v = ui.view; for (const el of charts.keys()) ro.unobserve(el); charts.clear(); nav(); bar(); if (libState === 'load') { $('main').innerHTML = LOAD; return; } $('main').innerHTML = V[ui.view](); part(); }
// Neue Daten: die Seite nur neu zeichnen, wenn gerade niemand in ein Feld tippt
function paint() { if (ui.view === 'markt' && $('mchart')) { nav(); bar(); return MK.refresh(); } const a = document.activeElement; if (a && $('main').contains(a) && a.matches('input')) { nav(); bar(); part(); } else show(); }
function route() { const h = location.hash.slice(1); ui.view = VIEWS[h] ? h : 'markt'; show(); }
addEventListener('hashchange', route);

// ---------- Dialoge
const field = (id, l, v = '', x = '') => `<label>${l}<input id="${id}" value="${esc(v)}" ${x}></label>`;
const dec = v => ok(v) ? String(v).replace('.', ',') : '';
const D = {
  tx(id) {
    const t = docs()[id], m = model();
    return [t ? 'Buchung ändern' : 'Buchung eintragen', `<div class="f"><label>Art<select id="d-type">${[['buy', 'Kauf'], ['sell', 'Verkauf'], ['div', 'Dividende']].map(([v, l]) => `<option value="${v}" ${t?.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${field('d-date', 'Datum', t?.date || today(), 'type="date"')}</div><div class="f">${field('d-sym', 'Kürzel, Name oder ISIN', t ? m.T[t.sym]?.name || t.sym : '', 'list="d-list" autocomplete="off"')}</div><datalist id="d-list">${m.syms.map(s => `<option value="${esc(m.T[s].name)}">`).join('')}</datalist><div class="f">${field('d-qty', 'Stück', t?.type === 'div' ? '' : dec(t?.qty), 'inputmode="decimal"')}${field('d-price', t?.type === 'div' ? 'Betrag insgesamt €' : 'Kurs je Stück €', dec(t?.price), 'inputmode="decimal"')}${field('d-fee', 'Gebühr €', dec(t?.fee ?? 0), 'inputmode="decimal"')}</div>`, () => {
      const type = $('d-type').value, date = $('d-date').value, raw = $('d-sym').value.trim(), qty = type === 'div' ? 0 : C.num($('d-qty').value), price = C.num($('d-price').value), fee = $('d-fee').value.trim() ? C.num($('d-fee').value) : 0;
      if (!date || date > today()) return 'Bitte ein Datum bis heute wählen.'; const sym = symOf(raw); if (!sym) return 'Bitte ein Kürzel oder einen Namen eingeben.';
      if (!inEur(m.T[sym])) return `${m.T[sym].name} lässt sich nicht als Position führen, weil der Kurs nicht in Euro ist. Nimm dafür einen ETF.`; if (type !== 'div' && !(qty > 0)) return 'Bitte eine Stückzahl über 0 eingeben.'; if (!(price > 0)) return 'Bitte einen Betrag über 0 eingeben.'; if (!(fee >= 0)) return 'Bitte die Gebühr prüfen.';
      const o = { k: 't', date, sym, type, qty, price, fee, ...(t?.n && t.sym === sym ? { n: t.n } : {}) }, e = C.fifo([...m.tx.filter(x => x.id !== id), o]).err; if (e) return `Am ${day(e.t.date)} würdest du mehr ${m.T[e.t.sym]?.name || e.t.sym} verkaufen, als du hast. Es fehlen ${Q.format(e.missing)} Stück.`;
      put(id || newId('t'), o); toast('Buchung eingetragen.');
    }];
  },
  csv(sym) {
    const t = sym && model().T[sym];
    return ['Kurse importieren', `<div class="f">${field('d-sym', 'Kürzel, z. B. SAP', t?.sym || '', 'autocomplete="off" maxlength="20"')}${field('d-name', 'Name', t?.name || '', 'maxlength="60"')}</div><div class="f">${field('d-sector', 'Branche', t?.sector || '', 'maxlength="40"')}</div><div class="f"><label>CSV-Datei<input type="file" id="d-file" accept=".csv,.txt,text/csv"></label></div><label>oder Inhalt einfügen<textarea id="d-csv" rows="5" placeholder="Datum;Schluss&#10;02.01.2026;101,50"></textarea></label>`, () => {
      const s = $('d-sym').value.trim().toUpperCase(); if (!s) return 'Bitte ein Kürzel eingeben.'; const { rows, bad } = C.parseCsv($('d-csv').value); if (rows.length < 1) return 'Keine Kurse gefunden. Die Datei braucht eine Spalte mit Datum und eine mit Schlusskurs.';
      const old = docs()['p-' + key(s)], map = new Map(old ? C.unpack(old.s).d.map((x, i) => [x, C.unpack(old.s).c[i]]) : []); rows.forEach(r => map.set(...r));
      if (old && old.sym !== s) return `Das Kürzel ist zu ähnlich zu ${old.sym}. Bitte ein anderes wählen.`;
      const o = { k: 'p', sym: s, name: $('d-name').value.trim() || old?.name || lib[s]?.name || s, sector: $('d-sector').value.trim() || old?.sector || lib[s]?.sector || '', pe: old?.pe ?? null, dy: old?.dy ?? null, gr: old?.gr ?? null, s: C.pack([...map].sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-5000)) };
      put('p-' + key(s), o); toast(`${rows.length} Kurse für ${o.name} importiert.${bad ? ` ${bad} Zeilen ohne gültigen Kurs übersprungen.` : ''}`);
    }];
  },
  price(sym) {
    const t = model().T[sym]; return ['Kurs eintragen: ' + t.name, `<div class="f">${field('d-date', 'Datum', today(), 'type="date"')}${field('d-price', 'Schlusskurs', '', 'inputmode="decimal"')}</div>`, () => {
      const d = $('d-date').value, p = C.num($('d-price').value); if (!d || d > today()) return 'Bitte ein Datum bis heute wählen.'; if (!(p > 0)) return 'Bitte einen Kurs über 0 eingeben.';
      const id = 'p-' + key(sym), o = base(sym), u = C.unpack(o.s), map = new Map(u.d.map((x, i) => [x, u.c[i]])); map.set(d, p); put(id, { ...o, s: C.pack([...map].sort((a, b) => a[0] < b[0] ? -1 : 1)) });
      const w = model().wl.find(x => x.sym === sym); toast(w?.hit ? `Kurs eingetragen. ${w.hit === 'above' ? 'Obere' : 'Untere'} Marke erreicht!` : 'Kurs eingetragen.');
    }];
  },
  title(sym) {
    const t = model().T[sym]; return ['Kennzahlen: ' + t.name, `<div class="f">${field('d-name', 'Name', t.name, 'maxlength="60"')}${field('d-sector', 'Branche', t.sector, 'maxlength="40"')}</div><div class="f">${field('d-pe', 'KGV', dec(t.pe), 'inputmode="decimal"')}${field('d-dy', 'Dividendenrendite %', dec(t.dy), 'inputmode="decimal"')}${field('d-gr', 'Umsatzwachstum %', dec(t.gr), 'inputmode="decimal"')}</div>${lib[sym] ? '<p class="dim">Diese Werte kommen automatisch. Ein eigener Wert geht vor, ein leeres Feld holt den automatischen zurück.</p>' : ''}`, () => {
      const v = {}; for (const k of ['pe', 'dy', 'gr']) { const s = $('d-' + k).value.trim(); v[k] = s ? C.num(s) : null; if (s && isNaN(v[k])) return 'Bitte nur Zahlen eingeben oder das Feld leer lassen.'; if (v[k] === lib[sym]?.[k]) v[k] = null; }
      const id = 'p-' + key(sym); put(id, { ...base(sym), name: $('d-name').value.trim() || sym, sector: $('d-sector').value.trim(), ...v }); toast('Kennzahlen übernommen.');
    }];
  },
  watch(sym) {
    const w = docs()['w-' + key(sym || '')]; return ['Titel beobachten', `<div class="f"><label>Titel<select id="d-sym">${opts(sym || ui.sym)}</select></label></div><div class="f">${field('d-below', 'Untere Marke', dec(w?.below), 'inputmode="decimal"')}${field('d-above', 'Obere Marke', dec(w?.above), 'inputmode="decimal"')}</div><p class="dim">Beide Marken sind freiwillig.</p>`, () => {
      const s = $('d-sym').value, g = i => $(i).value.trim() ? C.num($(i).value) : null, below = g('d-below'), above = g('d-above'); if (below !== null && !(below > 0) || above !== null && !(above > 0)) return 'Bitte Marken über 0 eingeben oder leer lassen.'; if (below && above && below >= above) return 'Die untere Marke muss unter der oberen liegen.';
      put('w-' + key(s), { k: 'w', sym: s, above, below }); toast('Watchlist geändert.');
    }];
  },
  tr() {
    let r = null; const lies = () => { const t = $('d-csv').value; r = t.trim() ? Einlesen.lies(t, { lib: Object.fromEntries(Object.keys(lib).map(s => [s, parsed(lib[s])])), alt: own, C, heute: today() }) : null; $('d-tr').innerHTML = r && !r.fehler ? Einlesen.bericht(r, { esc, day, eur, Q }) : ''; $('d-err').textContent = r?.fehler || ''; };
    return ['Trade Republic einlesen', `<p>So bekommst du die Datei: Öffne in der App von Trade Republic die Einstellungen, dann „Kontoauszüge“ und „Transaktionsexport“. Wähle den ganzen Zeitraum und sichere die CSV-Datei.</p><div class="f"><label>Datei auswählen<input type="file" id="d-file" accept=".csv,.txt,text/csv,text/plain,text/comma-separated-values"></label></div><textarea id="d-csv" hidden></textarea><div id="d-tr" aria-live="polite"></div><p class="dim">${store === 'local' ? 'Die Datei verlässt dein Gerät nicht. ' : ''}Übernommen werden nur Käufe, Verkäufe und Ausschüttungen, keine Namen oder Kontonummern.</p>`, () => {
      if (!ready || libState !== 'ok') return 'Die Kurse werden noch geladen. Bitte einen Moment warten.'; if (dead) return 'Der Speicher ist gerade nicht erreichbar. Bitte die Seite neu öffnen.'; if (!r) return 'Bitte zuerst die Datei auswählen.'; if (r.fehler) return r.fehler;
      const neu = Object.entries(r.neu), ids = [...neu.map(x => x[0]), ...r.weg]; if (!ids.length) return 'Es gibt nichts Neues zum Einlesen.'; const vor = Object.fromEntries(ids.map(id => [id, own[id]])), art = ui.mode;
      if (!viele(Object.fromEntries([...neu, ...r.weg.map(id => [id, null])]))) return 'Der Speicher ist voll. Es wurde nichts eingelesen.';
      ui.mode = 'own'; changed(); toast(`${neu.length === 1 ? '1 Buchung' : neu.length + ' Buchungen'} eingelesen.`, 'Rückgängig', () => { if (!viele(vor)) return; ui.mode = art; changed(); });
    }, 'Einlesen', () => { $('d-csv').addEventListener('input', lies); }];
  },
  backup() { return ['Sicherung kopieren', `<p>Kopiere den Text und bewahre ihn als Datei auf.</p><textarea id="d-out" rows="8" readonly>${esc(JSON.stringify(docs()))}</textarea>`, () => { navigator.clipboard.writeText($('d-out').value).then(() => toast('Sicherung kopiert.'), () => toast('Kopieren hat nicht geklappt. Bitte den Text selbst markieren.')); }, 'Kopieren']; },
  restore() { return ['Sicherung einspielen', `<p>Einträge aus der Sicherung kommen dazu. Gleiche Einträge werden ersetzt.</p><div class="f"><label>Datei<input type="file" id="d-file" accept=".json,application/json"></label></div><label>oder Inhalt einfügen<textarea id="d-csv" rows="5"></textarea></label>`, () => {
      let j; try { j = JSON.parse($('d-csv').value); } catch { return 'Das ist keine gültige Sicherung.'; }
      const good = Object.entries(j && typeof j === 'object' ? j : {}).map(([id, o]) => [id, clean(id, o)]).filter(x => x[1]); if (!good.length) return 'In der Datei sind keine Einträge für das Börsentool.';
      const next = { ...docs(), ...Object.fromEntries(good) }; if (C.fifo(Object.values(next).filter(o => o.k === 't')).err) return 'Zusammen mit deinen Buchungen würdest du mehr verkaufen, als du hast. Es wurde nichts eingespielt.';
      for (const [id, o] of good) { docs()[id] = o; persist(id); } changed(); toast(`${good.length} Einträge eingespielt.`);
    }, 'Einspielen']; }
};
const symOf = raw => { const T = model().T, l = raw.toLowerCase(), s = Object.keys(T).find(s => s.toLowerCase() === l || T[s].name.toLowerCase() === l || T[s].isin?.toLowerCase() === l); return s || raw.toUpperCase().slice(0, 40); };
function clean(id, o) {
  if (id === 'a-signale') return o?.k === 'a' ? Signale.clean(o) : null;
  if (id === 'g-test') return o?.k === 'g' ? Spiel.clean(o) : null;
  if (/^j-\w{1,60}$/.test(id) && o?.k === 'j') return Tagebuch.clean(o);
  if (/^r-\w{1,60}$/.test(id) && o?.k === 'r') return typeof o.id === 'string' && ['string', 'number'].includes(typeof o.at) ? { k: 'r', id: o.id.slice(0, 80), h: String(o.h || '').slice(0, 140), at: o.at } : null;
  if (!/^[ptwz]-[\w]{1,60}$/.test(id) || !o || typeof o.sym !== 'string' || !o.sym) return null; const n = x => ok(x) ? +x : null, sym = o.sym.toUpperCase().slice(0, 40), isD = x => /^\d{4}-\d\d-\d\d$/.test(x);
  if (o.k === 't') return isD(o.date) && ['buy', 'sell', 'div'].includes(o.type) && (+o.price > 0 || o.type === 'sell' && +o.price === 0) && (o.type === 'div' || +o.qty > 0) ? { k: 't', date: o.date, sym, type: o.type, qty: +o.qty || 0, price: +o.price, fee: Math.max(0, +o.fee || 0), ...(o.n ? { n: String(o.n).slice(0, 60) } : {}) } : null;
  if (o.k === 'z') return { k: 'z', sym, v: (Array.isArray(o.v) ? o.v : []).filter(x => Array.isArray(x) && (x.length === 1 && +x[0] > 0 || x.length === 4 && isD(x[0]) && isD(x[2]) && +x[1] > 0 && +x[3] > 0)).slice(0, 100) };
  if (o.k === 'w') return { k: 'w', sym, above: n(o.above), below: n(o.below) };
  if (o.k === 'p') { const u = C.unpack(String(o.s)), r = u.d.map((d, i) => [d, u.c[i]]).filter(x => isD(x[0])).sort((a, b) => a[0] < b[0] ? -1 : 1); return r.length || o.s === '' ? { k: 'p', sym, name: String(o.name || sym).slice(0, 60), sector: String(o.sector || '').slice(0, 40), pe: n(o.pe), dy: n(o.dy), gr: n(o.gr), s: C.pack(r.slice(-5000)) } : null; }
  return null;
}
const dlg = $('dlg');
function open(kind, arg, vals) {
  if (ui.mode === 'own' && dead) return toast('Die Verbindung zum Speicher ist weg. Bitte die Seite neu öffnen.');
  const [h, html, save, btn, init] = D[kind](arg); ui.dlg = { kind, arg };
  dlg.innerHTML = `<form><h2 id="dh">${esc(h)}</h2>${html}<p class="err" id="d-err" role="alert"></p><div class="row" style="margin:0"><button class="go">${btn || 'Speichern'}</button><button type="button" id="d-x">Abbrechen</button></div></form>`;
  for (const k in vals || {}) if ($(k)) $(k).value = vals[k];
  $('d-x').onclick = () => dlg.close(); dlg.firstChild.onsubmit = e => { e.preventDefault(); const er = save(); if (er) $('d-err').textContent = er; else dlg.close(); };
  init?.(); const ty = $('d-type'); if (ty) (ty.onchange = () => { const v = ty.value === 'div'; $('d-qty').parentNode.hidden = v; $('d-price').parentNode.firstChild.data = v ? 'Betrag insgesamt €' : 'Kurs je Stück €'; })();
  const sy = $('d-sym'), dt = $('d-date'); if (kind === 'tx' && !arg) sy.onchange = dt.onchange = () => { const t = model().T[symOf(sy.value.trim())], i = t && inEur(t) ? C.at(t.d, dt.value) : -1; if (i >= 0 && ty.value !== 'div' && (!$('d-price').value || $('d-price').dataset.auto)) { $('d-price').value = dec(t.c[i]); $('d-price').dataset.auto = 1; } };
  if (kind === 'tx') $('d-price').oninput = () => delete $('d-price').dataset.auto;
  const fi = $('d-file'); if (fi) fi.onchange = async () => { const f = fi.files[0]; if (!f) return; const b = await f.arrayBuffer(); let s = new TextDecoder().decode(b); if (s.includes('\ufffd')) s = new TextDecoder('windows-1252').decode(b); $('d-csv').value = s; $('d-err').textContent = ''; $('d-csv').dispatchEvent(new Event('input')); };
  dlg.showModal();
}
dlg.onclose = () => ui.dlg = null;

// ---------- Bedienung
const PRE = { cheap: { peMax: '15' }, div: { dyMin: '3' }, grow: { grMin: '10' }, low: { rsiMax: '35' }, trend: { trend: 1, y1Min: '0' }, '': {} };
const ACT = {
  nk: v => { ui.nw.k = v; ui.nw.n = 20; show(); }, nmore: () => { ui.nw.n += 40; part(); },
  dr: v => { ui.dr = +v; show(); }, open: v => { ui.sym = v; ui.view === 'markt' ? MK.refresh() : location.hash = 'markt'; scrollTo(0, 0); },
  sort: v => { ui.sort = [v, ui.sort[0] === v ? -ui.sort[1] : v === 'name' || v === 'pe' || v === 'rsi' ? 1 : -1]; part(); }, preset: v => { ui.f = { cat: 'Aktien', ...PRE[v] }; show(); },
  tx: v => open('tx', v), csv: v => open('csv', v), price: v => open('price', v), title: v => open('title', v), watch: v => open('watch', v), restore: () => open('restore'), tr: () => open('tr'),
  txdel: v => { if (C.fifo(model().tx.filter(t => t.id !== v)).err) return toast('Dieser Kauf wird für einen späteren Verkauf gebraucht. Lösche zuerst den Verkauf.'); del(v, 'Buchung gelöscht.'); },
  wdel: v => del(v, 'Von der Watchlist gelöscht.'), tdel: v => del('p-' + key(v), lib[v] ? 'Eigene Kurse und Kennzahlen entfernt.' : 'Kursreihe gelöscht.'),
  async backup() { const d = window.claude?.use && await claude.use('downloads'); if (!d) return open('backup'); try { await d.save({ filename: 'boersentool-' + today() + '.json', data: JSON.stringify(docs()) }); } catch { open('backup'); } }
};
$('main').onclick = e => { const b = e.target.closest('[data-a]'); if (b) return ACT[b.dataset.a](b.dataset.v || ''); const m = e.target.closest('[data-m]'); if (m) MK.click(m); };
$('tick').onclick = e => { const b = e.target.closest('[data-tick]'); if (b) ACT.open(b.dataset.tick); };
$('main').addEventListener('input', e => {
  const { id, type } = e.target, v = type === 'checkbox' ? +e.target.checked : e.target.value;
  if (ui.view === 'markt') MK.input(e);
  else if (ui.view === 'termine') TK.input(e);
  else if (ui.view === 'spiel') SP.input(e);
  else if (ui.view === 'signale') SI.input(e);
  else if (id.startsWith('k-')) { const k = id.slice(2); RK[k] = v; if (k === 'sym') RK.ein = ''; try { localStorage.setItem('boersentool-risiko', JSON.stringify(RK)); } catch { } if (k === 'sym') { rkFill(); for (const x of ['ein', 'stop', 'ziel']) $('k-' + x).value = RK[x]; } rechne(); }
  else if (id === 'n-q' || id === 'n-de' || id === 'n-mine') { ui.nw[id.slice(2)] = v; ui.nw.n = 20; part(); }
  else if (id === 'sortby') { ui.sort = [v, ['name', 'pe', 'rsi'].includes(v) ? 1 : -1]; part(); } else if (id.startsWith('f-')) { ui.f[id.slice(2)] = v; part(); }
  else if (id === 'b-sym' || id === 'b-strat') { ui.bt[id.slice(2)] = v; show(); } else if (id.startsWith('b-')) { ui.bt[id.slice(2)] = C.num(v); part(); }
});

// ---------- Start, auch nach einer neuen Version der Seite
const AI = KI({ esc, zeichne: id => zeichne(id), neu: () => { if (libState === 'load') return; if (ui.view === 'markt') { const t = MK.cur(); if ($('mki') && t) $('mki').innerHTML = kiTitel(t); } else if (ui.view === 'signale') SI.part(); else if (ui.view === 'tagebuch') { const e = $('coach'); if (e) e.innerHTML = TB.coach(); } } });
const TB = Tagebuch.ui({ $, C, ui, esc, day, sg, pct, pr, dec, field, model, docs, put, toast, symOf, newId, today, ki: AI });
D.jr = id => TB.dialog(id);
Object.assign(ACT, { sigmehr: () => SI.mehr(), jr: v => open('jr', v), jdel: v => del(v, 'Eintrag gelöscht.'), rkj: () => { const o = rkN(), r = C.size(o); if (!r) return; ui.jpre = { sym: RK.sym, ein: o.ein, stop: o.stop, ziel: o.ziel > o.ein ? o.ziel : null, qty: r.qty }; open('jr'); }, kicoach: () => AI.frag('coach', TB.frage()), kinews: s => AI.frag('news:' + s, FRAGE.news(s)), kizahl: s => AI.frag('zahl:' + s, FRAGE.zahl(s)), kisig: v => AI.frag('sig:' + v, FRAGE.sig(v)) });
const TK = Termine({ $, C, ui, esc, day, seg, model, docs, put, del, toast, show: () => show(), part: () => part(), ready: () => libState !== 'load' });
const SI = Signale.ui({ ki: x => kiSig(x), $, C, ui, esc, day, sg, pct, model, docs, put, toast });
const SP = Spiel.ui({ ready: () => libState !== 'load', $, C, ui, esc, day, sg, pct, F0, F2, chart, legend, model, docs, put, del, toast, today });
Object.assign(ACT, TK.act, SP.act);
const MK = Markt({ ki: t => kiTitel(t), termine: s => TK.forSym(s), $, C, esc, ui, pr, pct, pct2, sg, day, ok, F0, F1, F2, Q, eur, dl, opts, key, lib, model, docs, put, del, toast, story, newsOf, newsNote, newsReady: () => !!news, ready: () => libState !== 'load' });
function start(s) {
  if (s?.ui) Object.assign(ui, s.ui); const d = ui.dlg; ui.dlg = null; const h = location.hash.slice(1); ui.view = VIEWS[h] ? h : 'markt';
  const m = ui.mode; if (m === 'own') ui.mode = null; show(); if (m === 'own') ui.mode = 'own';
  if (d && m !== 'own') try { open(d.kind, d.arg, s.vals); } catch { }
  else if (d) { const iv = setInterval(() => { if (ready) { clearInterval(iv); try { open(d.kind, d.arg, s.vals); } catch { } } }, 200); }
  connect();
  loadLib().then(() => window.Live?.start({ ui, MK, nav, show, model, toast, esc, day, sg, pct2, chart, today, reset: () => { M = null; } }));
}
async function loadLib() {
  try {
    const r = await fetch('kurse.json'), rd = r.body.getReader(), parts = []; if (!r.ok) throw 0; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if ($('ld')) $('ld').textContent = F1.format(n / 1e6) + ' MB geladen.'; }
    const j = JSON.parse(await new Blob(parts).text()); let last = ''; for (const x of j.items) { lib[x.sym] = { k: 'p', pe: null, dy: null, gr: null, ...x }; const d = x.s.slice(x.s.lastIndexOf(',') + 1).slice(0, 10); if (d > last) last = d; } libSrc = `Schlusskurse vom ${day(last)}, Quelle ${j.source}.` + (Date.now() - new Date(last + 'T12:00') > 6 * 864e5 ? ' Die Aktualisierung ist überfällig.' : ''); fillDemo(); libState = 'ok';
  } catch { libState = 'fehlt'; libSrc = 'Die Kurse konnten nicht geladen werden. Bitte die Seite neu öffnen.'; }
  M = null; show();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ ui, vals: Object.fromEntries([...dlg.querySelectorAll('input:not([type=file]),select,textarea')].map(e => [e.id, e.value])) }));
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
