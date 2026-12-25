// Kurs-Helfer: fragt das eigene kleine Programm bei Cloudflare jede Minute nach Kursen, solange die Seite offen ist.
window.Helfer = (() => {
  const MERK = 'boersentool-helfer', EINRICHTEN = 'https://deploy.workers.cloudflare.com/?url=https://github.com/cevapgeht-bit/boersentool/tree/main/helfer', TAKT = 60000;
  const lies = () => { try { return JSON.parse(localStorage.getItem(MERK)) || {}; } catch { return {}; } }, schreib = v => { try { v ? localStorage.setItem(MERK, JSON.stringify(v)) : localStorage.removeItem(MERK); return true; } catch { return false; } };
  let h = null, uhr = 0, lauf = null, zuletzt = 0, voll = 0, pech = 0, grund = '';
  const TEXT = { schluessel: 'Der Schlüssel im Helfer ist ein anderer. Bitte den Schlüssel von hier noch einmal bei Cloudflare eintragen.', 'kein-schluessel': 'Im Helfer fehlt der Schlüssel. Bitte bei Cloudflare unter „SCHLUESSEL“ eintragen.', quelle: 'Der Helfer läuft, aber Yahoo gibt ihm gerade keine Kurse.', netz: 'Unter dieser Adresse antwortet kein Helfer. Stimmt die Adresse? Nach dem Einrichten dauert es manchmal ein paar Minuten.' };
  async function frage({ u, k }, i) {
    const L = App.titel(); let r; try { r = await fetch(`${u}/?i=${i}&s=${L.map(x => encodeURIComponent(x[0])).join(',')}`, { headers: { Authorization: 'Bearer ' + k }, cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(25000) }); } catch { throw new Error('netz'); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(TEXT[j.fehler] ? j.fehler : 'netz'); }
    let R; try { R = Rechne.lies(await r.json()); } catch { throw new Error('netz'); } if (!Object.keys(R).length) throw new Error('quelle'); return R;
  }
  function hole() {
    const e = lies(); if (!e.u || document.hidden || !App.titel().length) return Promise.resolve(false); if (lauf) return lauf; clearTimeout(uhr); const ganz = Date.now() - voll > 600000;
    return lauf = frage(e, ganz ? '5m' : '1d').then(R => { zuletzt = Date.now(); if (ganz) voll = zuletzt; pech = 0; grund = ''; App.ergaenze(R, !ganz); return true; }, x => { grund = x.message; pech++; dispatchEvent(new Event('verbindung')); return false; })
      .finally(() => { lauf = null; clearTimeout(uhr); uhr = setTimeout(hole, Math.min(TAKT * 2 ** Math.max(0, pech - 1), 900000)); });
  }
  const text = () => !lies().u ? '' : grund ? ' Kurs-Helfer antwortet gerade nicht.' : zuletzt ? ' Kurs-Helfer aktiv.' : '';
  let dia = null;
  function dialog() {
    if (!dia) { dia = document.createElement('dialog'); dia.setAttribute('aria-labelledby', 'kht'); document.body.append(dia); }
    const e = lies(); if (!/^[0-9a-f]{48}$/.test(e.k || '')) { e.k = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join(''); schreib(e); }
    dia.innerHTML = `<h2 id="kht">Kurs-Helfer</h2><p>Ein kleines Programm bei Cloudflare, das nur für dich arbeitet. Es holt jede Minute neue Kurse, solange diese Seite offen ist. Manche Kurse sind an der Quelle selbst etwa 15 Minuten verzögert.</p>${e.u ? `<p>Eingerichtet: ${h.esc(new URL(e.u).host)}<br>${grund ? h.esc(TEXT[grund] || TEXT.netz) : zuletzt ? 'Zuletzt geholt um ' + new Date(zuletzt).toLocaleTimeString('de-DE') + ' Uhr.' : ''}</p><div class="row"><button class="go" id="kh-zu">Schließen</button><button id="kh-key">Schlüssel kopieren</button><button id="kh-weg">Entfernen</button></div>`
      : `<ol><li><p>Diesen Schlüssel kopieren und niemandem zeigen.</p><input id="kh-k" readonly aria-label="Schlüssel" value="${e.k}"><p><button type="button" id="kh-key">Schlüssel kopieren</button></p></li><li><p>Bei Cloudflare einrichten: kostenloses Konto anlegen, GitHub verbinden, den Schlüssel bei „SCHLUESSEL“ einfügen und unten bestätigen.</p><p><a href="${EINRICHTEN}" target="_blank" rel="noopener noreferrer">Cloudflare öffnen</a></p></li><li><p>Die Adresse deines Helfers hier einfügen. Sie endet auf „workers.dev“.</p></li></ol><form><label>Adresse<input id="kh-u" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="kurs-helfer.deinname.workers.dev" required></label><div class="row"><button class="go">Verbinden</button><button type="button" id="kh-zu">Schließen</button></div><p role="alert" class="err"></p></form>`}`;
    const $ = i => dia.querySelector(i); $('#kh-zu').onclick = () => dia.close();
    $('#kh-key').onclick = async () => { try { await navigator.clipboard.writeText(e.k); h.toast('Schlüssel kopiert.'); $('#kh-key').textContent = 'Kopiert'; } catch { $('#kh-k')?.select(); h.toast('Bitte den Schlüssel markieren und von Hand kopieren.'); } };
    if ($('#kh-weg')) $('#kh-weg').onclick = () => { schreib(null); clearTimeout(uhr); zuletzt = voll = pech = 0; grund = ''; dia.close(); dispatchEvent(new Event('verbindung')); h.toast('Kurs-Helfer entfernt. Bei Cloudflare kannst du ihn auch löschen.'); };
    const f = $('form'); if (f) f.onsubmit = async ev => {
      ev.preventDefault(); const b = f.querySelector('.go'), p = f.querySelector('.err'), m = /^(?:https?:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:\/.*)?$/i.exec($('#kh-u').value.trim()), host = m?.[1].toLowerCase(); p.textContent = '';
      if (!host?.endsWith('.workers.dev')) { p.textContent = 'Die Adresse muss auf „workers.dev“ enden.'; return; } b.disabled = true; b.textContent = 'Wird geprüft …';
      try { const n = { u: 'https://' + host, k: e.k }, R = await frage(n, '5m'); if (!schreib(n)) { p.textContent = 'Dieser Browser kann die Adresse nicht speichern.'; return; } zuletzt = voll = Date.now(); pech = 0; grund = ''; App.ergaenze(R, false); clearTimeout(uhr); uhr = setTimeout(hole, TAKT); dia.close(); h.toast('Der Kurs-Helfer läuft.'); }
      catch (x) { p.textContent = TEXT[x.message] || TEXT.netz; } finally { b.disabled = false; b.textContent = 'Verbinden'; }
    };
    if (!dia.open) dia.showModal();
  }
  function start(x) { h = x; hole(); document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(uhr); else if (Date.now() - zuletzt > 45000) { pech = 0; hole(); } else { clearTimeout(uhr); uhr = setTimeout(hole, TAKT); } }); addEventListener('online', () => { pech = 0; hole(); }); }
  return { start, dialog, text, hole };
})();
