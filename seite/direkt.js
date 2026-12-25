// Direktkurse: Kryptowährungen in Euro von der Börse Kraken (ohne Schlüssel) und US-Aktien von Finnhub.
// Der Finnhub-Schlüssel bleibt auf diesem Gerät und geht nur an Finnhub.
window.Direkt = (() => {
  const MERK = 'boersentool-finnhub', lies = () => { try { return localStorage.getItem(MERK) || ''; } catch { return ''; } }, schreib = v => { try { v ? localStorage.setItem(MERK, v) : localStorage.removeItem(MERK); return true; } catch { return false; } };
  let h = null, neu = () => { }, datei = { q: {}, us: {} }, ws = null, warte = 5000, uhr = 0, verbunden = false, zuletzt = 0, an = {}, druck = 0; const Q = {}, korb = {};
  const KRYPTO = { 'BTC/EUR': 'BTC', 'ETH/EUR': 'ETH', 'SOL/EUR': 'SOL', 'XRP/EUR': 'XRP' }, istK = new Set(Object.values(KRYPTO)), utc = s => new Date(s * 1000).toISOString().slice(0, 10), tagVon = (sym, s) => istK.has(sym) ? utc(s) : ny(s * 1000).d;
  // Nur der reguläre US-Handel zählt, damit die Kurse zu den Schlusskursen passen
  const NY = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const ny = ms => { const p = Object.fromEntries(NY.formatToParts(ms).map(x => [x.type, x.value])); return { d: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute }; }, runde = x => +x.toFixed(x < 10 ? 4 : 2);
  const mitte = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  // Neuer als die Datei, aber nicht mehr, wenn die Datei schon 15 Minuten weiter ist (zum Beispiel nach Börsenschluss)
  const von = (sym, s) => { const q = Q[sym], f = s.q[sym]; return q && (!f || q[2] > f[2]) && s.t / 1000 - q[2] < 900 ? q : null; };
  function verlauf(sym, a, s) { const q = von(sym, s); if (!q) return a; const tag = a.length && tagVon(sym, a[0][0]) === q[1] ? a : []; const ab = tag.at(-1)?.[0] || 0; return [...tag, ...q[7].filter(x => x[0] > ab && x[0] < q[2]), [q[2], q[0]]]; }
  function takt() {
    if (Date.now() - druck < 700) return; const neue = []; // während eines Fingertipps nichts neu zeichnen, sonst geht er verloren
    for (const f in korb) {
      const k = Object.hasOwn(KRYPTO, f), sym = k ? KRYPTO[f] : an[f], { p, t } = korb[f], eur = k ? 1 : datei.eur; delete korb[f]; if (!sym || !(eur > 0)) continue; const s = Math.floor(t / 1000), d = tagVon(sym, s), v = runde(mitte(p) / eur), a = Q[sym], g = datei.q[sym], alt = a?.[1] === d ? a : g?.[1] === d ? g : null;
      const punkte = a?.[1] === d ? a[7] : []; if (!punkte.length || s - punkte.at(-1)[0] >= 60) punkte.push([s, v]);
      Q[sym] = [v, d, s, alt ? alt[3] : v, Math.max(v, alt?.[4] ?? v), Math.min(v, alt?.[5] ?? v), !k ? 0 : alt ? alt[6] : (a || g)?.[1] === utc(s - 86400) ? (a || g)[0] : 0, punkte]; neue.push(sym); if (!k) zuletzt = Date.now();
    }
    if (neue.length) neu(neue);
  }
  const merke = (f, p, t) => { const k = korb[f] ||= { p: [], t: 0 }; k.p.push(p); if (k.p.length > 200) k.p.shift(); k.t = Math.max(k.t, t); };
  function empfang(e) {
    let j; try { j = JSON.parse(e.data); } catch { return; } if (j.type !== 'trade' || !Array.isArray(j.data)) return;
    for (const x of j.data) { if (!(x.p > 0) || !(x.t > 0) || !Object.hasOwn(an, x.s)) continue; const { m } = ny(x.t); if (m < 570 || m >= 960) continue; merke(x.s, x.p, x.t); }
  }
  function trennen() { clearTimeout(uhr); uhr = 0; const w = ws; ws = null; verbunden = false; if (w) { w.onclose = w.onmessage = w.onopen = null; w.close(); } }
  function verbinden() {
    const key = lies(); if (ws || !key || document.hidden || !Object.keys(datei.us || {}).length) return; clearTimeout(uhr); uhr = 0;
    an = Object.fromEntries(Object.entries(datei.us).slice(0, 50).map(([sym, f]) => [f, sym])); const w = ws = new WebSocket('wss://ws.finnhub.io?token=' + encodeURIComponent(key));
    w.onopen = () => { verbunden = true; warte = 5000; for (const f in an) w.send(JSON.stringify({ type: 'subscribe', symbol: f })); dispatchEvent(new Event('verbindung')); };
    w.onmessage = empfang; w.onclose = () => { if (ws !== w) return; ws = null; verbunden = false; dispatchEvent(new Event('verbindung')); uhr = setTimeout(verbinden, warte); warte = Math.min(warte * 2, 300000); };
  }
  // Kraken: meldet sich jede Sekunde, auch ohne Handel. Bleibt das 20 Sekunden aus, ist die Verbindung tot
  let kw = null, kuhr = 0, kwarte = 5000, kzeit = 0, kan = false;
  function kEmpfang(e) { kzeit = Date.now(); let j; try { j = JSON.parse(e.data); } catch { return; } if (j.channel !== 'ticker' || !Array.isArray(j.data)) return; if (!kan) { kan = true; kwarte = 5000; dispatchEvent(new Event('verbindung')); } for (const x of j.data) { if (!(x?.last > 0) || !Object.hasOwn(KRYPTO, x.symbol)) continue; const t = Date.parse(x.timestamp); merke(x.symbol, x.last, t > 0 ? t : Date.now()); } }
  function kTrennen() { clearTimeout(kuhr); const w = kw; kw = null; kan = false; if (w) { w.onclose = w.onmessage = w.onopen = null; w.close(); } }
  function kNochmal() { kTrennen(); dispatchEvent(new Event('verbindung')); kuhr = setTimeout(kVerbinden, kwarte); kwarte = Math.min(kwarte * 2, 300000); }
  function kVerbinden() {
    if (kw || document.hidden) return; clearTimeout(kuhr); kzeit = Date.now(); const w = kw = new WebSocket('wss://ws.kraken.com/v2');
    w.onopen = () => { kzeit = Date.now(); w.send(JSON.stringify({ method: 'subscribe', params: { channel: 'ticker', symbol: Object.keys(KRYPTO) } })); }; w.onmessage = kEmpfang; w.onclose = () => { if (kw === w) kNochmal(); };
  }
  const text = () => (!navigator.onLine ? '' : kan ? ' Krypto live.' : ' Krypto: Verbindung wird aufgebaut.') + (!lies() ? '' : !verbunden ? ' US-Aktien: Live-Verbindung wird aufgebaut.' : Date.now() - zuletzt < 60000 ? ' US-Aktien live.' : ' US-Aktien: verbunden, gerade kein Handel.');
  async function pruefe(key) { const r = await fetch('https://finnhub.io/api/v1/quote?symbol=AAPL&token=' + encodeURIComponent(key), { cache: 'no-store', referrerPolicy: 'no-referrer' }); if (r.status === 401 || r.status === 403) return false; if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.json()).c > 0; }
  let dia = null;
  function dialog() {
    if (!dia) { dia = document.createElement('dialog'); dia.setAttribute('aria-labelledby', 'dkt'); document.body.append(dia); }
    const da = !!lies(), n = Object.keys(datei.us || {}).length;
    dia.innerHTML = `<h2 id="dkt">Live-Kurse</h2><p>Bitcoin, Ethereum, Solana und XRP kommen automatisch live von der Kryptobörse Kraken, rund um die Uhr.</p><p>Für US-Aktien brauchst du einen kostenlosen Schlüssel. Der Anbieter Finnhub schickt die Kurse direkt auf dieses Gerät, solange die Seite offen ist und die US-Börse handelt, meist von 15:30 bis 22:00 Uhr deutscher Zeit.</p>${da ? `<p>Ein Schlüssel ist gespeichert, ${n} Aktien sind dabei.</p><div class="row"><button class="go" id="dk-zu">Schließen</button><button id="dk-weg">Schlüssel löschen</button></div>` : `<ol><li>Bei <a href="https://finnhub.io/register" target="_blank" rel="noopener noreferrer">finnhub.io</a> kostenlos anmelden.</li><li>Auf der Übersichtsseite den „API Key“ kopieren.</li><li>Hier einfügen.</li></ol><form><label>API Key<input id="dk-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><div class="row"><button class="go">Verbinden</button><button type="button" id="dk-zu">Schließen</button></div><p role="alert" class="err"></p></form><p class="dim">Der Schlüssel wird nur auf diesem Gerät gespeichert. DAX, deutsche Aktien, Indizes und ETFs kommen weiter in Abständen.</p>`}`;
    dia.querySelector('#dk-zu').onclick = () => dia.close(); const w = dia.querySelector('#dk-weg'); if (w) w.onclick = () => { schreib(''); trennen(); for (const k in Q) if (!istK.has(k)) delete Q[k]; dia.close(); neu(); dispatchEvent(new Event('verbindung')); h.toast('Schlüssel gelöscht.'); };
    const f = dia.querySelector('form'); if (f) f.onsubmit = async e => {
      e.preventDefault(); const b = f.querySelector('.go'), p = f.querySelector('.err'), key = f.querySelector('input').value.trim(); b.disabled = true; p.textContent = '';
      try { if (!/^[\w-]{10,80}$/.test(key) || !await pruefe(key)) p.textContent = 'Finnhub nimmt den Schlüssel nicht an. Bitte noch einmal kopieren.'; else if (!schreib(key)) p.textContent = 'Dieser Browser kann den Schlüssel nicht speichern.'; else { trennen(); warte = 5000; verbinden(); dia.close(); h.toast('Live-Kurse sind eingerichtet.'); } }
      catch { p.textContent = 'Finnhub ist gerade nicht erreichbar. Bitte später noch einmal versuchen.'; } finally { b.disabled = false; }
    };
    if (!dia.open) dia.showModal();
  }
  function start(x, f) { h = x; neu = f; setInterval(() => { takt(); if (kw && Date.now() - kzeit > 20000) kNochmal(); }, 3000); const auf = () => { verbinden(); kVerbinden(); }; auf(); document.addEventListener('visibilitychange', () => { if (document.hidden) { trennen(); kTrennen(); } else auf(); }); addEventListener('online', () => { warte = kwarte = 5000; auf(); }); for (const [e, f] of [['pointerdown', () => Date.now() + 5000], ['pointerup', () => Date.now()], ['pointercancel', () => Date.now()]]) addEventListener(e, () => { druck = f(); }, true); }
  return { von, verlauf, text, dialog, start, setze: s => { datei = s; if (h) verbinden(); } };
})();
