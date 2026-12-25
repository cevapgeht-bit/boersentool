// Direktkurse für US-Aktien von Finnhub. Der Zugangsschlüssel bleibt auf diesem Gerät und geht nur an Finnhub.
window.Direkt = (() => {
  const MERK = 'boersentool-finnhub', lies = () => { try { return localStorage.getItem(MERK) || ''; } catch { return ''; } }, schreib = v => { try { v ? localStorage.setItem(MERK, v) : localStorage.removeItem(MERK); return true; } catch { return false; } };
  let h = null, neu = () => { }, datei = { q: {}, us: {} }, ws = null, warte = 5000, uhr = 0, verbunden = false, zuletzt = 0, an = {}; const Q = {}, korb = {};
  // Nur der reguläre US-Handel zählt, damit die Kurse zu den Schlusskursen passen
  const NY = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const ny = ms => { const p = Object.fromEntries(NY.formatToParts(ms).map(x => [x.type, x.value])); return { d: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute }; }, runde = x => +x.toFixed(x < 10 ? 4 : 2);
  const mitte = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  // Neuer als die Datei, aber nicht mehr, wenn die Datei schon 15 Minuten weiter ist (zum Beispiel nach Börsenschluss)
  const von = (sym, s) => { const q = Q[sym], f = s.q[sym]; return q && (!f || q[2] > f[2]) && s.t / 1000 - q[2] < 900 ? q : null; };
  function verlauf(sym, a, s) { const q = von(sym, s); if (!q) return a; const tag = a.length && ny(a[0][0] * 1000).d === q[1] ? a : []; const ab = tag.at(-1)?.[0] || 0; return [...tag, ...q[7].filter(x => x[0] > ab && x[0] < q[2]), [q[2], q[0]]]; }
  function takt() {
    let n = 0; const eur = datei.eur; if (!(eur > 0)) return;
    for (const f in korb) {
      const sym = an[f], { p, t } = korb[f]; delete korb[f]; if (!sym) continue; const { d } = ny(t), v = runde(mitte(p) / eur), a = Q[sym], g = datei.q[sym], alt = a?.[1] === d ? a : g?.[1] === d ? g : null, s = Math.floor(t / 1000);
      const punkte = a?.[1] === d ? a[7] : []; if (!punkte.length || s - punkte.at(-1)[0] >= 60) punkte.push([s, v]);
      Q[sym] = [v, d, s, alt ? alt[3] : v, Math.max(v, alt?.[4] ?? v), Math.min(v, alt?.[5] ?? v), 0, punkte]; n++;
    }
    if (n) { zuletzt = Date.now(); neu(); }
  }
  function empfang(e) {
    let j; try { j = JSON.parse(e.data); } catch { return; } if (j.type !== 'trade' || !Array.isArray(j.data)) return;
    for (const x of j.data) { if (!(x.p > 0) || !(x.t > 0) || !Object.hasOwn(an, x.s)) continue; const { m } = ny(x.t); if (m < 570 || m >= 960) continue; const k = korb[x.s] ||= { p: [], t: 0 }; k.p.push(x.p); if (k.p.length > 200) k.p.shift(); k.t = Math.max(k.t, x.t); }
  }
  function trennen() { clearTimeout(uhr); uhr = 0; const w = ws; ws = null; verbunden = false; if (w) { w.onclose = w.onmessage = w.onopen = null; w.close(); } }
  function verbinden() {
    const key = lies(); if (ws || !key || document.hidden || !Object.keys(datei.us || {}).length) return; clearTimeout(uhr); uhr = 0;
    an = Object.fromEntries(Object.entries(datei.us).slice(0, 50).map(([sym, f]) => [f, sym])); const w = ws = new WebSocket('wss://ws.finnhub.io?token=' + encodeURIComponent(key));
    w.onopen = () => { verbunden = true; warte = 5000; for (const f in an) w.send(JSON.stringify({ type: 'subscribe', symbol: f })); dispatchEvent(new Event('verbindung')); };
    w.onmessage = empfang; w.onclose = () => { if (ws !== w) return; ws = null; verbunden = false; dispatchEvent(new Event('verbindung')); uhr = setTimeout(verbinden, warte); warte = Math.min(warte * 2, 300000); };
  }
  const text = () => !lies() ? '' : !verbunden ? ' US-Aktien: Live-Verbindung wird aufgebaut.' : Date.now() - zuletzt < 60000 ? ' US-Aktien live.' : ' US-Aktien: verbunden, gerade kein Handel.';
  async function pruefe(key) { const r = await fetch('https://finnhub.io/api/v1/quote?symbol=AAPL&token=' + encodeURIComponent(key), { cache: 'no-store', referrerPolicy: 'no-referrer' }); if (r.status === 401 || r.status === 403) return false; if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.json()).c > 0; }
  let dia = null;
  function dialog() {
    if (!dia) { dia = document.createElement('dialog'); dia.setAttribute('aria-labelledby', 'dkt'); document.body.append(dia); }
    const da = !!lies(), n = Object.keys(datei.us || {}).length;
    dia.innerHTML = `<h2 id="dkt">Live-Kurse für US-Aktien</h2><p>Der Anbieter Finnhub schickt die Kurse direkt auf dieses Gerät, solange die Seite offen ist und die US-Börse handelt, meist von 15:30 bis 22:00 Uhr deutscher Zeit.</p>${da ? `<p>Ein Schlüssel ist gespeichert, ${n} Aktien sind dabei.</p><div class="row"><button class="go" id="dk-zu">Schließen</button><button id="dk-weg">Schlüssel löschen</button></div>` : `<ol><li>Bei <a href="https://finnhub.io/register" target="_blank" rel="noopener noreferrer">finnhub.io</a> kostenlos anmelden.</li><li>Auf der Übersichtsseite den „API Key“ kopieren.</li><li>Hier einfügen.</li></ol><form><label>API Key<input id="dk-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><div class="row"><button class="go">Verbinden</button><button type="button" id="dk-zu">Schließen</button></div><p role="alert" class="err"></p></form><p class="dim">Der Schlüssel wird nur auf diesem Gerät gespeichert. Alle anderen Kurse kommen weiter etwa alle 10 Minuten.</p>`}`;
    dia.querySelector('#dk-zu').onclick = () => dia.close(); const w = dia.querySelector('#dk-weg'); if (w) w.onclick = () => { schreib(''); trennen(); for (const k in Q) delete Q[k]; dia.close(); neu(); dispatchEvent(new Event('verbindung')); h.toast('Schlüssel gelöscht.'); };
    const f = dia.querySelector('form'); if (f) f.onsubmit = async e => {
      e.preventDefault(); const b = f.querySelector('.go'), p = f.querySelector('.err'), key = f.querySelector('input').value.trim(); b.disabled = true; p.textContent = '';
      try { if (!/^[\w-]{10,80}$/.test(key) || !await pruefe(key)) p.textContent = 'Finnhub nimmt den Schlüssel nicht an. Bitte noch einmal kopieren.'; else if (!schreib(key)) p.textContent = 'Dieser Browser kann den Schlüssel nicht speichern.'; else { trennen(); warte = 5000; verbinden(); dia.close(); h.toast('Live-Kurse sind eingerichtet.'); } }
      catch { p.textContent = 'Finnhub ist gerade nicht erreichbar. Bitte später noch einmal versuchen.'; } finally { b.disabled = false; }
    };
    if (!dia.open) dia.showModal();
  }
  function start(x, f) { h = x; neu = f; setInterval(takt, 3000); verbinden(); document.addEventListener('visibilitychange', () => document.hidden ? trennen() : verbinden()); addEventListener('online', () => { warte = 5000; verbinden(); }); }
  return { von, verlauf, text, dialog, start, setze: s => { datei = s; if (h) verbinden(); } };
})();
