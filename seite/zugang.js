// Zugang: Die Daten liegen verschlüsselt neben der Seite. Entschlüsselt wird nur hier im Browser, mit deinem Passwort.
{
  // Ältere iPads (vor iPadOS 17.5) kennen light-dark() nicht: dann feste Farben einsetzen
  if (!CSS.supports('color', 'light-dark(#fff,#000)')) { const n = matchMedia('(prefers-color-scheme: dark)').matches ? '$2' : '$1'; for (const s of document.querySelectorAll('style')) s.textContent = s.textContent.replace(/light-dark\((#\w+),(#\w+)\)/g, n); }
  const holeNetz = window.fetch.bind(window), MERK = 'boersentool-zugang', hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), unhex = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
  let stand = null, key = null, online = true, offen; const bereit = new Promise(r => { offen = r; }), ohren = [];
  const melde = (a, x) => ohren.forEach(([b, f]) => a === b && f(x));
  const holeStand = async () => { try { const r = await holeNetz('stand.json?' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); online = true; return j; } catch (e) { online = false; throw e; } finally { dispatchEvent(new Event('verbindung')); } };
  const klar = async (k, buf) => { const z = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, k, buf.slice(12)); return new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))); };
  const lies = async (name, k = key) => { const r = await holeNetz(`daten/${name}.bin?${stand.f[name] || ''}`); if (!r.ok) throw new Error('HTTP ' + r.status); return klar(k, await r.arrayBuffer()); };
  const importiere = roh => crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['decrypt']);
  async function ausPasswort(p) { const b = await crypto.subtle.importKey('raw', new TextEncoder().encode(p.normalize('NFC')), 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(stand.salz), iterations: stand.runden }, b, 256)); }
  const passt = async roh => { const k = await importiere(roh); try { return await (await lies('probe', k)).text() === 'ok' ? k : null; } catch (e) { if (e.name === 'OperationError') return null; throw e; } };
  const merk = v => { try { v ? localStorage.setItem(MERK, v) : localStorage.removeItem(MERK); } catch { } }, gemerkt = () => { try { return localStorage.getItem(MERK); } catch { return null; } };
  function frage() {
    return new Promise(ok => {
      const d = document.createElement('div'); d.id = 'schloss'; d.innerHTML = '<form><h2>Börsentool</h2><label>Passwort<input id="pw" type="password" autocomplete="current-password" required></label><button class="go">Öffnen</button><p role="alert"></p></form>'; document.body.append(d);
      const f = d.firstChild, i = d.querySelector('input'), b = d.querySelector('button'), p = d.querySelector('p'); i.focus();
      f.onsubmit = async e => { e.preventDefault(); b.disabled = true; p.textContent = ''; try { stand = await holeStand(); const roh = await ausPasswort(i.value), k = await passt(roh); if (!k) p.textContent = 'Das Passwort stimmt nicht.'; else { merk(hex(roh)); d.remove(); ok(k); } } catch { p.textContent = 'Keine Verbindung. Bitte noch einmal versuchen.'; } finally { b.disabled = false; } };
    });
  }
  // Die Oberfläche fragt wie gewohnt nach kurse.json und Co. und bekommt die entschlüsselte Fassung
  const DATEN = /^(kurse|ohlc|nachrichten|termine|reaktionen|bilanzen|kennzahlen_verlauf)\.json$/;
  window.fetch = async (u, o) => { const m = typeof u === 'string' && DATEN.exec(u); if (!m) return holeNetz(u, o); await bereit; return lies(m[1]); };
  // Neue Fassung der Seite: den Zwischenspeicher umgehen und einmal neu laden
  const FASSUNG = document.querySelector('meta[name=fassung]')?.content; async function frisch() { if (!FASSUNG || !stand.v || stand.v === FASSUNG) return false; try { if (sessionStorage.getItem('fassung') === stand.v) return false; await holeNetz('./', { cache: 'reload' }); sessionStorage.setItem('fassung', stand.v); } catch { return false; } location.reload(); return true; }
  let live = null; const kennung = () => (stand.v || '') + Object.entries(stand.f).filter(([n]) => n !== 'live' && n !== 'probe').map(x => x[1]).join('');
  const sag = () => melde('live', { t: live.t, q: live.q, eur: live.eur, us: live.us || {}, d: kennung() });
  async function sende() { live = Rechne.misch(await (await lies('live')).json(), live); sag(); } // Kurse vom Helfer können neuer sein als die Datei
  function ergaenze(R, kurz) { if (!live) return; live = Rechne.misch(live, Rechne.stand(live.titel || [], R, live, kurz)); sag(); }
  async function pruefe() { await bereit; const alt = stand.t, neu = await holeStand(); if (neu.salz !== stand.salz) { location.reload(); return true; } if (neu.t === alt) return false; stand = neu; await sende(); return true; }
  (async () => {
    for (; ;) { try { stand = await holeStand(); break; } catch { const b = document.getElementById('bartext'); if (b) b.textContent = 'Keine Verbindung. Die Seite versucht es gleich noch einmal.'; await new Promise(r => setTimeout(r, 5000)); } }
    if (await frisch()) return;
    let k = null; const g = gemerkt(); if (/^[0-9a-f]{64}$/.test(g || '')) { try { k = await passt(unhex(g)); if (!k) merk(null); } catch { } }
    key = k || await frage(); offen(); await sende().catch(() => { });
    setInterval(() => { if (!document.hidden) pruefe().catch(() => { }); }, 120000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pruefe().catch(() => { }); }); addEventListener('online', () => pruefe().catch(() => { }));
  })();
  const laden = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } };
  window.claude = { use: async n => n === 'downloads' ? laden : null }; // Einträge speichert die Oberfläche dann in diesem Browser
  window.App = { titel: () => live?.titel || [], ergaenze, hoeren: (a, f) => ohren.push([a, f]), verbunden: () => online, pruefe, sperren: () => { merk(null); location.reload(); }, ruf: async (m, p) => live?.tag[p.replace('/api/tag/', '')] || [] };
}
