// Zwischenstände der Kurse und Tagesverlauf für die Fassung auf GitHub.
window.Live = (() => {
  let h = null, stand = { t: 0, q: {} }, letzte = ''; const $ = i => document.getElementById(i), zeit = t => new Date(t * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  // Vergleich immer mit dem letzten Schlusskurs vor dem Handelstag. Älteres als der letzte Schlusskurs zählt nicht.
  function of(t) {
    const dq = Direkt.von(t.sym, stand), q = dq || stand.q[t.sym]; if (!q || t.own || !t.d.length) return null; const last = t.d.at(-1); if (q[1] < last) return null;
    const ref = q[1] > last ? q[6] || t.c.at(-1) : t.c.at(-2); // q[6]: Schluss des Vortags bei Krypto, die Kursreihe endet am Wochenende früher
    if (!(ref > 0)) return null;
    const alt = Date.now() / 1000 - q[2], heute = new Date().toDateString() === new Date(q[2] * 1000).toDateString();
    return { p: q[0], d: q[1], ref, o: q[3], h: q[4], l: q[5], when: (heute ? '' : new Date(q[2] * 1000).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ', ') + (dq && alt < 60 ? 'Live, ' + new Date(q[2] * 1000).toLocaleTimeString('de-DE') : zeit(q[2])) + ' Uhr' + (alt > 300 && alt < 1500 ? ', verzögert' : '') };
  }
  const tippt = () => { const a = document.activeElement; return $('dlg').open || a && $('main').contains(a) && a.matches('input,select,textarea'); };
  function fuss() { const f = document.querySelector('footer'); if (f && !f.dataset.live) { f.dataset.live = 1; f.firstChild.data = f.firstChild.data.replace('Tagesschlusskurse, keine Echtzeit.', 'Krypto kommt live. Die übrigen Kurse werden in Abständen geholt, die Uhrzeit steht oben. Außerhalb der Börsenzeiten ändern sie sich nicht. Strategien und Signale rechnen mit Schlusskursen.'); } let e = $('lvst'); if (!e) { e = document.createElement('span'); e.id = 'lvst'; $('bartext').after(e); } const w = new Date(stand.t); e.textContent = !stand.t ? '' : ` Kurse zuletzt geholt ${w.toDateString() === new Date().toDateString() ? 'um' : 'am ' + w.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' um'} ${zeit(stand.t / 1000)} Uhr.${App.verbunden() ? '' : ' Gerade keine Verbindung.'}` + Direkt.text() + Helfer.text(); }
  // Neue Dateien: von selbst laden, wenn dabei keine Eingabe verloren geht, sonst nachfragen
  let datei = '', gefragt = '', will = 0;
  const unberuehrt = () => !tippt() && ['markt', 'news', 'termine', 'signale'].includes(h.ui.view) && ![...$('main').querySelectorAll('input,textarea')].some(i => i.type !== 'checkbox' && i.type !== 'radio' && i.value !== i.defaultValue);
  function pruefen(d, was) { if (!d || !datei) { datei ||= d || ''; return; } if (d === datei || !h) return; if (unberuehrt() && (Date.now() - will < 3e5 || Date.now() - wach < 2e4)) return location.reload(); if (gefragt !== d) { gefragt = d; h.toast(was || 'Neue Daten sind da.', 'Neu laden', () => location.reload()); } }
  let wach = 0; document.addEventListener('visibilitychange', () => { if (!document.hidden) wach = Date.now(); });
  async function sofort() {
    const b = $('jetzt'); b.disabled = true; b.textContent = 'Wird geprüft …';
    try { will = Date.now(); const [neuer, da] = await Promise.all([App.pruefe(true), Helfer.hole()]); h.toast(da ? 'Die Kurse sind jetzt aktuell.' : neuer ? 'Neue Kurse sind da.' : `Neuester Stand von ${zeit(stand.t / 1000)} Uhr. Neuere gibt es gerade nicht.`); } catch { h.toast('Keine Verbindung. Ist das Internet an?'); } finally { b.disabled = false; b.textContent = 'Aktualisieren'; }
  }
  let gezeigt = 0;
  function neu(x) { stand = x; Direkt.setze(x); pruefen(x.d); zeige(); }
  // Direktkurse: Marktansicht sofort, Tabellen höchstens alle 15 Sekunden, damit beim Tippen und Lesen nichts springt
  function direkt(neue) { if (!h || document.hidden) return; const m = h.ui.view === 'markt' ? null : h.model(); if (!m) zeige(); else if (Date.now() - gezeigt > 15000 && (neue || []).some(s => m.hold.some(x => x.sym === s) || m.wl.some(x => x.sym === s))) zeige(); }
  function zeige() { if (!h) return; gezeigt = Date.now(); h.reset(); h.nav(); fuss(); if (h.ui.view === 'markt') { h.MK.tick(); day(); } else if (['depot', 'watchlist'].includes(h.ui.view) && !tippt()) { const y = scrollY; h.show(); fuss(); scrollTo(0, y); } }
  let lauf = 0;
  async function day() {
    if (!h) return; LiveChart.zeige(); const t = h.MK.cur(), vor = $('mev'); if (!t || !vor) return; let el = $('mtag'); if (!el) { el = document.createElement('section'); el.id = 'mtag'; vor.before(el); }
    const n = ++lauf, q = of(t); if (!q) { el.innerHTML = ''; return; }
    let a; try { a = await App.ruf('GET', '/api/tag/' + t.sym); } catch { return; } a = Direkt.verlauf(t.sym, a, stand); if (n !== lauf || !document.contains(el)) return; if (a.length < 3) { el.innerHTML = ''; return; }
    const W = Math.max(280, el.parentNode.clientWidth - 32), H = 130, R = 78, v = a.map(x => x[1]).concat(q.ref), lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1, t0 = a[0][0], t1 = a.at(-1)[0], X = s => (s - t0) / (t1 - t0 || 1) * (W - R), Y = p => 8 + (hi - p) / sp * (H - 34), nf = new Intl.NumberFormat('de-DE', { minimumFractionDigits: t.dec || 2, maximumFractionDigits: t.dec || 2 }), up = q.p >= q.ref;
    const marks = [0, .5, 1].map(f => a[Math.round((a.length - 1) * f)][0]);
    el.innerHTML = `<h3>Heutiger Handelstag</h3><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kursverlauf am letzten Handelstag, von ${nf.format(a[0][1])} auf ${nf.format(q.p)}"><line x1="0" x2="${W - R}" y1="${Y(q.ref)}" y2="${Y(q.ref)}" stroke="var(--dim)" stroke-dasharray="4 4"/><path d="M${a.map(x => X(x[0]).toFixed(1) + ' ' + Y(x[1]).toFixed(1)).join('L')}" fill="none" stroke="var(${up ? '--cu' : '--cd'})" stroke-width="2"/>${[hi, lo].map(p => `<text x="${W - R + 8}" y="${Y(p) + 4}">${nf.format(p)}</text>`).join('')}${marks.map((s, i) => `<text x="${X(s)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][i]}">${zeit(s)}</text>`).join('')}</svg><p class="dim">Gestrichelt: voriger Schlusskurs, ${nf.format(q.ref)}.</p>`;
    const kopf = el.querySelector('h3'); if (q.d !== h.today()) kopf.textContent = 'Handelstag ' + h.day(q.d);
  }
  function start(x) {
    h = x; const k = (id, t, f) => { const b = document.createElement('button'); b.id = id; b.className = 't'; b.textContent = t; b.onclick = f; $('bar').firstElementChild.append(b); };
    k('jetzt', 'Aktualisieren', sofort); k('dk', 'Live-Kurse', Direkt.dialog); k('kh', 'Kurs-Helfer', Helfer.dialog); k('zu', 'Sperren', App.sperren);
    zeige(); if (h.ui.view === 'markt') h.MK.refresh(); Direkt.start(h, direkt); Helfer.start(h); LiveChart.start(h); setInterval(fuss, 30000); addEventListener('verbindung', fuss);
  }
  App.hoeren('live', neu);
  return { of, start, day };
})();
