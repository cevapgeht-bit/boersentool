// Liest den Transaktionsexport von Trade Republic (CSV). Reine Rechenfunktionen ohne Seite und ohne Netz.
// Aufbau der Datei abgeglichen mit den Beispieldateien von Portfolio Performance.
const Einlesen = (() => {
  // CSV mit Anführungszeichen, auch mit Umbrüchen und Trennzeichen im Feld
  function csv(text, sep) {
    const rows = []; let r = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') text[i + 1] === '"' ? (f += '"', i++) : q = false; else f += c; }
      else if (c === '"' && !f) q = true; else if (c === sep) { r.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; r.push(f); f = ''; if (r.some(x => x.trim())) rows.push(r); r = []; }
      else f += c;
    }
    r.push(f); if (r.some(x => x.trim())) rows.push(r); return rows;
  }
  const num = s => { s = String(s ?? '').trim(); return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? +s : NaN; };
  const null0 = s => String(s ?? '').trim() ? num(s) : 0, cent = x => Math.round(x * 100) / 100, stk = x => +x.toFixed(10);
  const KAUF = ['TRADING/BUY', 'CASH/PRIVATE_MARKET_BUY'], VERKAUF = ['TRADING/SELL', 'CASH/PRIVATE_MARKET_SELL', 'CASH/FINAL_MATURITY', 'CASH/TILG'], DIV = ['DIVIDEND', 'DISTRIBUTION', 'DIVIDEND_EQUIVALENT_PAYMENT'].map(x => 'CASH/' + x);
  const EGAL = ['REDEMPTION', 'FINAL_MATURITY', 'WARRANT_EXERCISE'].map(x => 'CORPORATE_ACTION/' + x); // das Geld dazu steht in einer eigenen Zeile
  const RUHIG = ['EARNINGS', 'PRE_DETERMINED_TAX_BASE', 'SEC_ACCOUNT', 'BOND_ACCRUED_INTEREST', 'INTEREST_PAYMENT', 'TAX_OPTIMIZATION', 'TAX', 'FEE', 'STOCKPERK', 'BONUS', 'GIFT', 'BENEFITS_SAVEBACK']; // Geldzeilen, die am Bestand nichts ändern
  const SPLITS = [1.5, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 50, 100].flatMap(x => [x, 1 / x]);
  const naechster = x => SPLITS.reduce((a, b) => Math.abs(Math.log(x / b)) < Math.abs(Math.log(x / a)) ? b : a);
  const art = { buy: 'Kauf', sell: 'Verkauf', div: 'Dividende' };

  // lib: Kursreihen des Tools nach Kürzel mit { isin, cat, unit, name, d, c }, alt: vorhandene Einträge, C: Rechenkern
  function lies(text, { lib, alt, C, heute }) {
    text = String(text).replace(/^\ufeff/, ''); let rows, h;
    for (const sep of [',', ';']) { rows = csv(text, sep); h = (rows[0] || []).map(x => x.trim().toLowerCase()); if (h.includes('category')) break; }
    if (['date', 'category', 'type', 'symbol', 'shares', 'amount'].some(x => !h.includes(x))) return { fehler: 'Das ist kein Transaktionsexport von Trade Republic. Nimm in der App die CSV-Datei, nicht das PDF.' };
    const z = rows.slice(1).map((r, i) => { const o = { i }; h.forEach((k, j) => o[k] = (r[j] ?? '').trim()); o.kt = o.category + '/' + o.type; return o; });
    if (!z.length) return { fehler: 'Die Datei ist leer. Wähle in der App einen längeren Zeitraum.' };
    const isin = {}; for (const s in lib) if (lib[s].isin) isin[lib[s].isin.toUpperCase()] = s;
    const aus = {}, raus = (g, o) => (aus[g] ??= []).push(o.name || o.symbol || o.type), name = {}; let konto = 0, steuer = 0, roh = [];
    const kuerzel = o => {
      const s = o.symbol.toUpperCase(), kr = /^XF000([A-Z0-9]+?)\d{4}$/.exec(s);
      if (o.asset_class === 'CRYPTO' || kr) { const k = kr ? kr[1] : s; return !lib[k] ? k : lib[k].cat === 'Krypto' ? k : 'KRYPTO-' + k; }
      return isin[s] || s;
    };
    const gemischt = new Set(z.map(o => o.account_type)).size > 1, namen = o => { const s = kuerzel(o); if (o.name) name[s] = o.name; return s; };
    for (const o of z) {
      const typ = KAUF.includes(o.kt) ? 'buy' : VERKAUF.includes(o.kt) ? 'sell' : DIV.includes(o.kt) ? 'div' : o.kt === 'CASH/INTEREST_PAYMENT' && o.symbol ? 'div' : o.kt === 'CASH/EARNINGS' && null0(o.amount) + null0(o.tax) > 0 ? 'div' : '';
      if (gemischt && o.account_type === 'JUNIOR') { raus('junior', o); continue; }
      if (!typ) { if (o.kt === 'CORPORATE_ACTION/SPLIT') raus('split', { ...o, name: namen(o) }); else if (EGAL.includes(o.kt)); else if (o.category === 'CASH' && !(o.symbol && null0(o.shares) && !RUHIG.includes(o.type))) { konto++; steuer -= null0(o.tax) || 0; } else raus('fremd', o); continue; }
      const amt = null0(o.amount), fee = null0(o.fee), tax = null0(o.tax), qty = Math.abs(null0(o.shares)), px = num(o.price);
      if (typ === 'buy' && null0(o.shares) < 0) { raus('fremd', o); continue; } if (o.currency && o.currency !== 'EUR') { raus('waehrung', o); continue; }
      if (!o.symbol || !/^\d{4}-\d\d-\d\d$/.test(o.date) || o.date > heute || [amt, fee, tax, qty].some(Number.isNaN) || typ !== 'div' && !(qty > 0)) { raus('kaputt', o); continue; }
      const sym = namen(o), summe = Math.abs(amt) || (px > 0 ? qty * px : 0);
      if (typ === 'buy' && !(summe > 0) || typ === 'div' && !amt) { raus(typ === 'buy' ? 'gratis' : 'kaputt', o); continue; }
      const id = 't-tr' + ((o.transaction_id || '').replace(/\W/g, '') || [o.date, typ, sym, qty, amt].join('_').replace(/\W/g, '_')).slice(0, 50);
      roh.push({ id, at: o.datetime || o.date, i: o.i, sym, amt, tax, t: { k: 't', date: o.date, sym, type: typ, qty: typ === 'div' ? 0 : qty, price: typ === 'div' ? amt : summe / qty, fee: Math.abs(fee), n: name[sym] || o.symbol } });
    }
    // Doppelte Zeilen und Stornos: Eine Korrektur hebt die letzte Ausschüttung über denselben Betrag auf
    roh = [...new Map(roh.map(x => [x.id, x])).values()].sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : a.i - b.i);
    const weg = []; let storno = 0;
    for (const x of roh.filter(x => x.t.type === 'div' && x.amt < 0)) {
      const p = roh.filter(y => !y.zu && y.t.type === 'div' && y.sym === x.sym && y.amt > 0 && cent(y.amt + x.amt) === 0).at(-1); x.zu = true; steuer -= x.tax;
      if (p) { p.zu = true; steuer -= p.tax; storno++; if (alt[p.id]) weg.push(p.id); } else raus('storno', { name: x.t.n });
    }
    roh = roh.filter(x => !x.zu); for (const x of roh) steuer -= x.tax;
    // Die Kurse im Tool sind um Aktiensplits bereinigt, die Datei nicht: am Kurs des Tages erkennen und umrechnen.
    // Früher eingelesene Buchungen zählen mit, auch wenn sie in dieser Datei fehlen
    const drin = new Set(roh.map(x => x.id)), split = [], ungeprueft = new Set(), neu = {}, gleich = []; let da = 0, geaendert = 0;
    const frueher = Object.keys(alt).filter(id => id.startsWith('t-tr') && alt[id].type !== 'div' && !drin.has(id) && !weg.includes(id)).map(id => ({ id, at: alt[id].date, i: 0, sym: alt[id].sym, alt: true, t: { ...alt[id] } }));
    for (const sym of new Set([...roh, ...frueher].map(x => x.sym))) {
      const L = lib[sym], T = [...roh, ...frueher].filter(x => x.sym === sym && x.t.type !== 'div').sort((a, b) => a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : 0); if (!L || L.cat === 'Krypto' || L.unit && L.unit !== '€') continue;
      const gesplittet = (aus.split || []).includes(sym), f = T.map(x => {
        const i = C.at(L.d, x.t.date), p = x.t.price; if (i < 0 && !gesplittet && p > L.c[0] * .4 && p < L.c[0] * 2.5) return 1;
        if (i < 0 || new Date(x.t.date) - new Date(L.d[i]) > 7 * 864e5 || !(p > 0)) return 0;
        const v = p / L.c[i], n = naechster(v); return v > .8 && v < 1.25 ? 1 : Math.abs(v / n - 1) < .06 ? n : -1;
      });
      // Ein Split betrifft immer nur die älteren Buchungen: Der Faktor nähert sich mit der Zeit der 1
      const klar = f.filter(x => x > 0), passt = klar.every(x => x >= 1) ? klar.every((x, i) => !i || x <= klar[i - 1]) : klar.every(x => x <= 1) && klar.every((x, i) => !i || x >= klar[i - 1]);
      if (f.includes(-1) || !passt) { ungeprueft.add(sym); continue; }
      T.forEach((x, i) => { const v = f[i]; if (!v) { if (x.t.price > 0) ungeprueft.add(sym); return; } if (v === 1) return; x.t.qty = stk(x.t.qty * v); x.t.price /= v; if (x.alt) { neu[x.id] = x.t; geaendert++; } });
      for (const v of new Set(klar)) if (v !== 1) split.push({ sym, name: L.name, v });
    }
    // Schon vorhandene Buchungen erkennen: gleiche Nummer oder gleicher Inhalt, jede vorhandene zählt nur einmal.
    // Von Hand steht oft der Schlusskurs oder die Dividende nach Steuern da, deshalb mit Spielraum
    const nah = (a, b, g) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * g), tage = (a, b) => Math.abs(new Date(a) - new Date(b)) / 864e5, frei = new Set(Object.keys(alt).filter(id => alt[id].k === 't' && !weg.includes(id) && !id.startsWith('t-tr')));
    for (const x of roh) if (alt[x.id]) {
      const a = alt[x.id]; x.da = true;
      if (x.t.type !== 'div' && a.type === x.t.type && a.date === x.t.date && Math.abs(Math.log(x.t.qty / a.qty)) > .3 && nah(a.qty * a.price, x.t.qty * x.t.price, .01)) { neu[x.id] = { ...x.t, fee: a.fee }; geaendert++; } else da++;
    }
    for (const x of roh) if (!x.da) {
      const pass = [...frei].filter(id => { const a = alt[id]; return a.type === x.t.type && a.sym === x.sym && (x.t.type === 'div' ? tage(a.date, x.t.date) <= 5 && a.price - a.fee >= x.t.price * .5 && a.price - a.fee <= x.t.price * 1.02 : tage(a.date, x.t.date) <= 3 && nah(a.qty, x.t.qty, .01) && nah(a.price, x.t.price, .08)); }).sort((a, b) => tage(alt[a].date, x.t.date) - tage(alt[b].date, x.t.date));
      if (pass[0]) { frei.delete(pass[0]); da++; gleich.push([x.sym, x.t.date]); } else neu[x.id] = x.t;
    }
    // Bleiben beim selben Titel eigene Einträge ohne Gegenstück, könnte etwas doppelt sein
    const frisch = () => Object.keys(neu).filter(id => !alt[id]), hand = () => [...new Set([...frei].map(id => alt[id].sym).filter(s => frisch().some(id => neu[id].sym === s)))];
    // Mehr verkauft als gekauft: Dann fehlt der Anfang. Diesen Titel lieber ganz weglassen als falsch rechnen
    const alle = () => { const o = { ...alt, ...neu }; for (const id of weg) delete o[id]; return Object.entries(o).filter(([, t]) => t.k === 't').map(([id, t]) => ({ id, ...t })); }, luecke = []; let e;
    while (e = C.fifo(alle()).err) {
      const n = neu[e.t.id]; if (e.missing < 1e-6 && n) { n.qty = stk(n.qty - e.missing * 1.01); continue; }
      const mit = frisch().filter(id => neu[id].sym === e.t.sym); if (!mit.length) return { fehler: 'Zusammen mit deinen bisherigen Buchungen würdest du mehr verkaufen, als du hast. Es wurde nichts eingelesen.' };
      luecke.push(name[e.t.sym] || e.t.sym); mit.forEach(id => delete neu[id]);
    }
    const N = frisch().map(id => neu[id]), zahl = t => N.filter(x => x.type === t).length, daten = N.map(x => x.date).sort(), uniq = a => [...new Set(a || [])], titel = s => lib[s]?.name || name[s] || s;
    return { neu, weg, da, geaendert, storno, konto, luecke, split: split.filter(s => Object.values(neu).some(x => x.sym === s.sym)), ungeprueft: [...ungeprueft].filter(s => N.some(x => x.sym === s)).map(titel), ohne: uniq(N.filter(x => !lib[x.sym]).map(x => x.sym)).map(titel), steuer: cent(steuer), kauf: zahl('buy'), verkauf: zahl('sell'), div: zahl('div'), von: daten[0], bis: daten.at(-1), hand: hand().map(titel), gleich: gleich.map(([s, t]) => [titel(s), t]), aus: Object.fromEntries(Object.entries(aus).map(([k, v]) => [k, uniq(v)])) };
  }
  // Vorschau als Text: erst was dazukommt, dann worauf man achten muss
  function bericht(r, { esc, day, eur, Q }) {
    const li = a => a.length > 6 ? a.slice(0, 6).map(esc).join(', ') + ` und ${a.length - 6} weitere` : a.map(esc).join(', '), n = (x, a, b) => `${x} ${x === 1 ? a : b}`, w = [], s = Object.keys(r.neu).length;
    const kopf = s || r.weg.length ? `<p><b>${[r.kauf && n(r.kauf, 'Kauf', 'Käufe'), r.verkauf && n(r.verkauf, 'Verkauf', 'Verkäufe'), r.div && n(r.div, 'Ausschüttung', 'Ausschüttungen')].filter(Boolean).join(', ') || 'Nur Korrekturen'}</b>${r.von ? ` vom ${day(r.von)} bis ${day(r.bis)}` : ''}${r.da ? `. ${n(r.da, 'Buchung ist', 'Buchungen sind')} schon da und ${r.da === 1 ? 'bleibt' : 'bleiben'}, wie ${r.da === 1 ? 'sie ist' : 'sie sind'}` : ''}.</p>` : `<p><b>Nichts Neues gefunden.</b>${r.da ? ` ${n(r.da, 'Buchung ist', 'Buchungen sind')} schon da.` : ''}</p>`;
    if (r.hand.length) w.push(`<b>Vielleicht doppelt: ${li(r.hand)}.</b> Dort hast du schon selbst etwas eingetragen, das ich in der Datei nicht wiederfinde. Vergleiche nach dem Einlesen die Buchungen.`);
    if (r.gleich.length) w.push(`Von dir schon eingetragen und deshalb nicht noch einmal übernommen: ${li(r.gleich.map(([a, t]) => a + ' vom ' + day(t)))}. War das ein anderer Kauf, trag ihn von Hand nach.`);
    if (r.geaendert) w.push(`${n(r.geaendert, 'frühere Buchung wird', 'frühere Buchungen werden')} wegen eines Aktiensplits umgerechnet.`);
    if (r.weg.length) w.push(`${n(r.weg.length, 'frühere Ausschüttung wird', 'frühere Ausschüttungen werden')} gelöscht, weil Trade Republic sie storniert hat.`);
    if (r.luecke.length) w.push(`<b>Nicht eingelesen: ${li(r.luecke)}.</b> In der Datei wird mehr verkauft als gekauft. Wahrscheinlich fehlt der Anfang. Exportiere den ganzen Zeitraum.`);
    if (r.aus.fremd) w.push(`<b>Nicht erkannt: ${li(r.aus.fremd)}.</b> Das kann zum Beispiel ein Depotübertrag oder eine Rückzahlung sein. Prüfe dort die Stückzahl.`);
    if (r.aus.gratis) w.push(`<b>Ohne Kaufpreis, nicht eingelesen: ${li(r.aus.gratis)}.</b> Trag die Stücke von Hand ein.`);
    if (r.aus.waehrung) w.push(`Nicht in Euro, nicht eingelesen: ${li(r.aus.waehrung)}.`);
    if (r.aus.kaputt) w.push(`Unvollständige Zeilen, nicht eingelesen: ${li(r.aus.kaputt)}.`);
    if (r.aus.storno) w.push(`Storno ohne passende Ausschüttung: ${li(r.aus.storno)}. Prüfe dort die Dividenden.`);
    if (r.aus.junior) w.push('Buchungen aus einem Kinderdepot bleiben draußen, damit sich nichts vermischt.');
    if (r.split.length) w.push(`Aktiensplit umgerechnet: ${r.split.map(x => `${esc(x.name)} (${x.v > .6 ? x.v === 1.5 ? 'aus 2 Stück wurden 3' : x.v > .6 && x.v < 1 ? 'aus 3 Stück wurden 2' : `aus 1 Stück wurden ${Q.format(x.v)}` : `aus ${Q.format(Math.round(1 / x.v))} Stück wurde 1`})`).join(', ')}. Der Wert bleibt gleich.`);
    const pr = [...new Set([...(r.aus.split || []).filter(x => !r.split.some(y => y.sym === x)), ...r.ungeprueft])]; if (pr.length) w.push(`<b>Bitte die Stückzahl prüfen: ${li(pr)}.</b> Hier konnte ich nicht sicher erkennen, ob es einen Aktiensplit gab.`);
    if (r.ohne.length) w.push(`Ohne aktuelle Kurse im Tool: ${li(r.ohne)}. Dort zählt der letzte Kauf- oder Verkaufskurs.`);
    if (r.storno) w.push(`${n(r.storno, 'Ausschüttung wurde', 'Ausschüttungen wurden')} von Trade Republic storniert und ${r.storno === 1 ? 'zählt' : 'zählen'} nicht mit.`);
    if (Math.abs(r.steuer) >= .01) w.push(r.steuer > 0 ? `In der ganzen Datei stehen ${eur(r.steuer)} Steuern. Das Depot rechnet vor Steuern.` : `In der ganzen Datei stehen ${eur(-r.steuer)} Steuererstattung. Das Depot rechnet vor Steuern.`);
    if (r.konto) w.push(`${n(r.konto, 'Kontozeile bleibt', 'Kontozeilen bleiben')} draußen, zum Beispiel Einzahlungen, Kartenzahlungen oder Zinsen.`);
    return kopf + (w.length ? `<ul class="hin">${w.map(x => `<li>${x}</li>`).join('')}</ul>` : '');
  }
  return { lies, bericht, csv, art };
})();
if (typeof module !== 'undefined') module.exports = Einlesen;
