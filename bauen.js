// Holt Daten, verschlüsselt sie und legt die fertige Seite in „fertig“ ab. Läuft bei GitHub, siehe .github/workflows/aktualisieren.yml
// Keine Orders, keine Verbindung zu Brokern.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), { spawn } = require('child_process');
const PW = (process.env.PASSWORT || '').trim().normalize('NFC'), ALT = (process.env.SEITE_URL || '').replace(/\/?$/, '/'), YAHOO = process.env.KURSQUELLE || 'https://query1.finance.yahoo.com', NUR = process.env.OHNE_LADEN === '1';
const ENDE = t => { console.error(t); process.exit(1); };
if (PW.length < 14) ENDE('Es fehlt noch das Passwort: Settings, dann „Secrets and variables“, „Actions“, „New repository secret“. Name PASSWORT, mindestens 14 Zeichen.');
const RUNDEN = 600000, W = path.join(__dirname, 'werk'), Z = path.join(__dirname, 'fertig'), DATEIEN = ['kurse', 'ohlc', 'nachrichten', 'termine', 'reaktionen', 'bilanzen', 'kennzahlen_verlauf', 'signale_stand'];
const w = f => path.join(W, f + '.json'), lies = f => { try { return JSON.parse(fs.readFileSync(w(f), 'utf8')); } catch { return null; } };
const berlin = (d = new Date()) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return { tag: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute, wt: !['Sat', 'Sun'].includes(p.weekday) }; };
const zu = (k, s) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), a = Buffer.concat([c.update(zlib.gzipSync(s, { level: 9 })), c.final()]); return Buffer.concat([iv, a, c.getAuthTag()]); };
const auf = (k, b) => { const d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(-16)); return zlib.gunzipSync(Buffer.concat([d.update(b.subarray(12, -16)), d.final()])); };
// Protokolle sind bei GitHub öffentlich: nur die OK-Zeile oder den Fehler zeigen
const lauf = (cmd, arg) => new Promise(ok => { const c = spawn(cmd, arg, { cwd: W, env: { ...process.env, PASSWORT: '', PYTHONUTF8: '1' } }); let s = '', e = ''; const t = setTimeout(() => c.kill('SIGKILL'), 3e5); c.stdout.on('data', x => s += x); c.stderr.on('data', x => e += x); c.on('error', x => { clearTimeout(t); console.log(arg[0], x.message); ok(false); }); c.on('close', k => { clearTimeout(t); const gut = k === 0 || /^OK/.test(e.trim()); console.log(arg[0] + ':', gut ? (s + e).split('\n').find(l => l.startsWith('OK')) || 'OK' : 'FEHLER ' + (e || s).trim().slice(-300)); ok(gut); }); });

// Vorherigen Stand von der eigenen Seite holen. 404 heißt: erster Start.
async function vorher() {
  if (ALT === '/') return null; const hol = async p => { for (let i = 0; ; i++) { try { const r = await fetch(ALT + p, { cache: 'no-store', signal: AbortSignal.timeout(60000) }); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i === 2) throw e; await new Promise(r => setTimeout(r, 3000)); } } };
  const roh = await hol('stand.json?' + Date.now()); if (!roh) return null; let j; try { j = JSON.parse(roh); } catch { return null; } if (!j.salz || !j.f) return null;
  if (!(j.runden >= RUNDEN)) return null; const k = crypto.pbkdf2Sync(PW, Buffer.from(j.salz, 'hex'), j.runden, 32, 'sha256'), bin = {};
  await Promise.all(Object.keys(j.f).map(async n => { if (/^[a-z_]+$/.test(n)) bin[n] = await hol(`daten/${n}.bin?${j.f[n]}`); }));
  try { if (auf(k, bin.probe).toString() !== 'ok') return null; } catch { console.log('Das Passwort ist neu, deshalb werden alle Daten neu geholt.'); return null; }
  const klar = {}; for (const n in bin) try { klar[n] = auf(k, bin[n]).toString(); } catch { console.log(n, 'war nicht lesbar und wird neu geholt.'); }
  return { salz: j.salz, runden: j.runden, k, f: j.f, bin, klar };
}

// Zwischenstände: gleiche Rechnung wie in der App
async function live(alt) {
  const L = /L = '''([\s\S]*?)'''/.exec(fs.readFileSync(path.join(W, 'kurse_laden.py'), 'utf8'))[1].split('\n').map(l => l.split('|')).map(([y, sym, , cat]) => ({ y, sym, cat })), R = {}, teile = [], runde = (x, n) => +x.toFixed(n); for (let i = 0; i < L.length; i += 20) teile.push(L.slice(i, i + 20));
  const res = await Promise.allSettled(teile.map(async p => { const u = `${YAHOO}/v7/finance/spark?interval=5m&range=1d&symbols=${encodeURIComponent(p.map(x => x.y).join(','))}`; for (let i = 0; ; i++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status); for (const x of (await r.json()).spark.result || []) R[x.symbol] = x.response?.[0]; return; } catch (e) { if (i === 2) throw e; await new Promise(r => setTimeout(r, 2000 * (i + 1))); } } }));
  const bad = res.filter(x => x.status === 'rejected'); if (bad.length === teile.length) throw bad[0].reason;
  const eur = R['EURUSD=X']?.meta.regularMarketPrice || alt?.eur, q = { ...alt?.q }, tag = { ...alt?.tag };
  for (const { y, sym, cat } of L) {
    const r = R[y], m = r?.meta; if (!(m?.regularMarketPrice > 0) || !m.regularMarketTime) continue;
    const euro = ['Aktien', 'ETFs'].includes(cat), usd = m.currency === 'USD' && euro; if (usd && !eur || euro && !['EUR', 'USD'].includes(m.currency)) continue;
    const f = usd ? eur : 1, n = m.regularMarketPrice / f < 10 ? 4 : 2, c = r.indicators?.quote?.[0]?.close || [], z = (r.timestamp || []).map((t, i) => [t, c[i]]).filter(a => a[1] > 0), p = m.regularMarketPrice, d = new Date((m.regularMarketTime + (m.gmtoffset || 0)) * 1000).toISOString().slice(0, 10);
    const h = Math.max(p, m.regularMarketDayHigh || p), l = Math.min(p, m.regularMarketDayLow || p), o = Math.min(h, Math.max(l, z[0]?.[1] || p));
    q[sym] = [runde(p / f, n), d, m.regularMarketTime, runde(o / f, n), runde(h / f, n), runde(l / f, n)]; if (cat === 'Krypto' && m.chartPreviousClose > 0) q[sym].push(runde(m.chartPreviousClose, n)); tag[sym] = z.map(([t, v]) => [t, runde(v / f, n)]);
  }
  return { t: Date.now(), eur, q, tag, us: Object.fromEntries(L.filter(x => x.cat === 'Aktien' && /^[A-Z-]+$/.test(x.y)).map(x => [x.sym, x.y.replace('-', '.')])) };
}

(async () => {
  for (const d of [W, Z]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d); }
  for (const f of fs.readdirSync(path.join(__dirname, 'laden'))) fs.copyFileSync(path.join(__dirname, 'laden', f), path.join(W, f)); for (const f of ['calc.js', 'signale.js']) fs.copyFileSync(path.join(__dirname, 'seite', f), path.join(W, f));
  const v = await vorher(), merker = v?.klar.merker ? JSON.parse(v.klar.merker) : {}, fehler = []; for (const f of DATEIEN) if (v?.klar[f]) fs.writeFileSync(w(f), v.klar[f]);
  const b = berlin(), g = berlin(new Date(Date.now() - 864e5)), soll = b.wt && b.min >= 1361 ? b.tag : g.wt && b.min < 1361 ? g.tag : null, neu = DATEIEN.some(f => !fs.existsSync(w(f))), voll = neu || soll && (merker.abend || '') < soll;
  let L = v?.klar.live ? JSON.parse(v.klar.live) : null;
  if (!NUR) {
    fs.writeFileSync(w('dokumente'), '[]'); fs.writeFileSync(w('erinnerungen'), '[]');
    try { L = await live(L); console.log(`Zwischenstände: OK, ${Object.keys(L.q).length} Titel`); } catch (e) { fehler.push('Zwischenstände: ' + e.message); }
    const py = async (...a) => { const ziel = { 'kurse_laden.py': ['kurse', 'ohlc'], 'signale_abend.js': ['kennzahlen_verlauf', 'signale_stand'] }[a[0]] || [a[0].replace('_laden.py', '')], vor = ziel.map(f => fs.existsSync(w(f)) ? fs.readFileSync(w(f)) : null), gut = await lauf(a[0].endsWith('.js') ? process.execPath : 'python3', a) && ziel.every(f => lies(f)); if (!gut) { fehler.push(a[0]); ziel.forEach((f, i) => vor[i] ? fs.writeFileSync(w(f), vor[i]) : fs.rmSync(w(f), { force: true })); } return gut; };
    if (voll) {
      const [k] = await Promise.all([py('kurse_laden.py'), py('nachrichten_laden.py'), py('termine_laden.py', 'erinnerungen.json')]);
      await Promise.all([py('reaktionen_laden.py'), py('bilanzen_laden.py'), k && py('signale_abend.js', 'dokumente.json')]); if (k) merker.abend = soll || g.tag;
    } else if (b.min >= 420 && b.min <= 1350) await py('nachrichten_laden.py');
  }
  if (!fs.existsSync(w('kurse')) || !fs.existsSync(w('ohlc')) || !L) ENDE('Ohne Kurse gibt es nichts zu zeigen. ' + fehler.join(', '));

  const salz = v?.salz || crypto.randomBytes(16).toString('hex'), k = v?.k || crypto.pbkdf2Sync(PW, Buffer.from(salz, 'hex'), RUNDEN, 32, 'sha256'), f = {};
  fs.cpSync(path.join(__dirname, 'seite'), Z, { recursive: true }); fs.mkdirSync(path.join(Z, 'daten'));
  // Fassung der Seite: steht in index.html und stand.json, damit ein Browser mit alten Dateien das merkt
  const sum = crypto.createHash('sha256'); for (const n of fs.readdirSync(path.join(__dirname, 'seite')).sort()) sum.update(n).update(fs.readFileSync(path.join(__dirname, 'seite', n))); const fassung = sum.digest('hex').slice(0, 10), start = path.join(Z, 'index.html');
  fs.writeFileSync(start, fs.readFileSync(start, 'utf8').replace(/<script src="([\w-]+\.js)">/g, `<script src="$1?${fassung}">`).replace('<meta name="robots"', `<meta name="fassung" content="${fassung}"><meta name="robots"`));
  const alles = { probe: 'ok', live: JSON.stringify(L), merker: JSON.stringify(merker), ...Object.fromEntries(DATEIEN.filter(n => fs.existsSync(w(n))).map(n => [n, fs.readFileSync(w(n), 'utf8')])) };
  for (const [n, s] of Object.entries(alles)) { const gleich = v?.klar[n] === s; f[n] = gleich ? v.f[n] : crypto.randomBytes(6).toString('hex'); fs.writeFileSync(path.join(Z, 'daten', n + '.bin'), gleich ? v.bin[n] : zu(k, s)); }
  fs.writeFileSync(path.join(Z, 'stand.json'), JSON.stringify({ t: Date.now(), v: fassung, runden: v?.runden || RUNDEN, salz, f })); fs.writeFileSync(path.join(Z, '.nojekyll'), '');
  if (fehler.length) fs.writeFileSync(path.join(__dirname, 'fehler.txt'), 'Nicht geladen, der alte Stand bleibt: ' + fehler.join(', ') + '\n'); console.log('Fertig.', voll ? 'Kompletter Lauf.' : 'Kurzer Lauf.', fehler.length ? 'Fehler: ' + fehler.join(', ') : '');
})().catch(e => ENDE('Abgebrochen: ' + e.message));
