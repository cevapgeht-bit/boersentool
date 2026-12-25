// Kurs-Helfer: holt Kurse von Yahoo Finance für die eigene Seite. Antwortet nur mit dem richtigen Schlüssel (SCHLUESSEL).
const QUELLEN = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'], GRUPPE = 20, HOECHSTENS = 240;
const hash = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(b => new Uint8Array(b));
async function gleich(a, b) { const [x, y] = await Promise.all([hash(a), hash(b)]); let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i]; return d === 0; }
async function gruppe(s, i) {
  let status = 0;
  for (const q of QUELLEN) {
    try { const r = await fetch(`${q}/v7/finance/spark?interval=${i}&range=1d&symbols=${encodeURIComponent(s.join(','))}`, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(8000), cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 20, '300-599': 0 } } }); status = r.status; if (r.ok) return { text: await r.text() }; await r.body?.cancel(); } catch { }
  }
  return { status };
}
export default {
  async fetch(req, env) {
    const kopf = { 'Access-Control-Allow-Origin': env.SEITE, Vary: 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }, sag = (status, x) => new Response(JSON.stringify(x), { status, headers: kopf });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...kopf, 'Access-Control-Allow-Headers': 'Authorization', 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
    if (req.method !== 'GET') return sag(405, { fehler: 'methode' });
    const soll = (env.SCHLUESSEL || '').trim(); if (soll.length < 32) return sag(503, { fehler: 'kein-schluessel' });
    if (!await gleich((req.headers.get('Authorization') || '').replace(/^Bearer /, ''), soll)) return sag(401, { fehler: 'schluessel' });
    const u = new URL(req.url).searchParams, i = u.get('i') === '5m' ? '5m' : '1d', s = (u.get('s') || '').split(',');
    if (s.length > HOECHSTENS || !s.every(x => /^[A-Z0-9^][A-Z0-9.=^-]{0,19}$/.test(x))) return sag(400, { fehler: 'titel' });
    const teile = []; for (let n = 0; n < s.length; n += GRUPPE) teile.push(gruppe(s.slice(n, n + GRUPPE), i));
    const a = await Promise.all(teile), gut = a.filter(x => x.text); if (!gut.length) return sag(502, { fehler: 'quelle', status: a[0].status });
    return new Response('[' + gut.map(x => x.text).join(',') + ']', { headers: kopf }); // unverändert weitergeben, das spart Rechenzeit
  }
};
