// Prüft Folgeläufe, Ausfälle und die Verschlüsselung ohne Internet: node test/test.js (braucht einen fertigen Lauf in „fertig“ mit PASSWORT=mein-langes-passwort)
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), A = require('assert'), { spawn } = require('child_process');
const R = path.join(__dirname, '..'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'bw-')), ALT = path.join(T, 'alt'); fs.cpSync(path.join(R, 'fertig'), ALT, { recursive: true });
const los = (n, env) => new Promise(ok => { const d = path.join(T, n); fs.mkdirSync(d); for (const f of ['bauen.js', 'seite', 'laden']) fs.cpSync(path.join(R, f), path.join(d, f), { recursive: true }); const c = spawn(process.execPath, ['bauen.js'], { cwd: d, env: { ...process.env, NODE_USE_ENV_PROXY: '', PASSWORT: 'mein-langes-passwort', ...env } }); let s = ''; c.stdout.on('data', x => s += x); c.stderr.on('data', x => s += x); c.on('close', k => ok({ k, s, d, st: k ? null : JSON.parse(fs.readFileSync(path.join(d, 'fertig/stand.json'))) })); });
const srv = http.createServer((q, r) => { const p = path.join(ALT, q.url.replace(/\?.*/, '').replace(/^\/[^/]*\//, '')); if (q.url.startsWith('/kaputt/')) { r.writeHead(503); return r.end(); } if (q.url.startsWith('/leer/') || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.end(fs.readFileSync(p)); });
srv.listen(0, '127.0.0.1', async () => {
  const U = `http://127.0.0.1:${srv.address().port}/`, alt = JSON.parse(fs.readFileSync(path.join(ALT, 'stand.json')));
  const [a, b, c, d, e, f] = await Promise.all([
    los('gleich', { SEITE_URL: U + 'alt', OHNE_LADEN: '1' }),                                        // Folgelauf ohne Neues
    los('kurz', { SEITE_URL: U + 'alt/', PASSWORT: 'zu-kurz' }),                                       // Passwort zu kurz
    los('falsch', { SEITE_URL: U + 'alt/', PASSWORT: 'ein-anderes-passwort', OHNE_LADEN: '1' }),       // neues Passwort: alter Stand nicht lesbar
    los('weg', { SEITE_URL: U + 'kaputt/', OHNE_LADEN: '1' }),                                         // eigene Seite nicht erreichbar: nichts überschreiben
    los('ohnequelle', { SEITE_URL: U + 'alt/', KURSQUELLE: U + 'leer', HTTPS_PROXY: 'http://127.0.0.1:1', https_proxy: 'http://127.0.0.1:1' }), // Quellen fallen aus
    los('leer', { SEITE_URL: U + 'leer/', OHNE_LADEN: '1' })]);                                         // erster Start ohne Daten
  A.equal(a.k, 0, a.s); A.deepEqual(a.st.f, alt.f); A.equal(a.st.salz, alt.salz); for (const n in alt.f) A(fs.readFileSync(path.join(a.d, 'fertig/daten', n + '.bin')).equals(fs.readFileSync(path.join(ALT, 'daten', n + '.bin'))), n);
  A.equal(b.k, 1); A.match(b.s, /mindestens 14/); A.equal(c.k, 1); A.match(c.s, /Passwort ist neu/); A.equal(d.k, 1); A.match(d.s, /503/); A.equal(f.k, 1); A.match(f.s, /Ohne Kurse/);
  A.equal(e.k, 0, e.s); A(fs.existsSync(path.join(e.d, 'fehler.txt'))); for (const n of ['kurse', 'ohlc', 'live', 'termine']) A.equal(e.st.f[n], alt.f[n], n + ' bleibt');
  // Nichts Lesbares in den veröffentlichten Daten, Passwort nirgends
  for (const x of [a, e]) { A(!/mein-langes/.test(x.s)); for (const g of fs.readdirSync(path.join(x.d, 'fertig'), { recursive: true })) { const p = path.join(x.d, 'fertig', g); if (fs.statSync(p).isDirectory()) continue; const s = fs.readFileSync(p, 'latin1'); A(!s.includes('mein-langes'), g); if (g.endsWith('.bin')) A(!/2026-12|"items"|SAP/.test(s) || s.length > 2e5 && !/"items"/.test(s), g); } }
  srv.close(); fs.rmSync(T, { recursive: true }); console.log('Alle Prüfungen bestanden');
}).on('error', e => { throw e; }); process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
