// Abendlauf: node signale_abend.js dokumente.json  (Liste der gespeicherten Dokumente). Meldet jedes Signal nur einmal.
const fs = require('fs'); global.Calc = require('./calc.js'); const S = require('./signale.js');
const raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), docs = Object.fromEntries(raw.map((o, i) => [i, o]));
const T = Object.fromEntries(JSON.parse(fs.readFileSync('kurse.json', 'utf8')).items.map(x => [x.sym, { ...x, ...Calc.unpack(x.s) }]));
const P = 'signale_stand.json', old = fs.existsSync(P) ? JSON.parse(fs.readFileSync(P, 'utf8')) : null, last = Object.values(T).map(t => t.d.at(-1)).sort().at(-1);
const own = [...S.mine(docs)].filter(s => T[s]), syms = own.length ? own : S.STD.filter(s => T[s] && T[s].cat !== 'Aktien'), pc = x => (x > 0 ? '+' : '') + (x * 100).toFixed(1).replace('.', ',') + ' %';
const L = S.list(T, syms, S.kinds(docs), '2000').filter(x => old?.[x.sym] ? x.d > old[x.sym] : x.d === last);
for (const x of L) console.log(`SIGNAL: ${x.name} ${x.txt} (${pc(x.r)} am ${x.d.split('-').reverse().join('.')}).` + (x.past.n < 4 ? '' : ` Früher ${x.past.n}-mal, einen Monat später ${x.past.up}-mal höher.`));
fs.writeFileSync(P, JSON.stringify(Object.fromEntries(Object.values(T).map(t => [t.sym, t.d.at(-1)]))));
// Kennzahlen je Monat festhalten: Strategien nach KGV, Dividende und Wachstum dürfen nur wissen, was damals bekannt war
const Q = 'kennzahlen_verlauf.json', V = fs.existsSync(Q) ? JSON.parse(fs.readFileSync(Q, 'utf8')) : {};
V[last.slice(0, 7)] = Object.fromEntries(Object.values(T).filter(t => t.cat === 'Aktien').map(t => [t.sym, [t.pe ?? null, t.dy ?? null, t.gr ?? null]]));
fs.writeFileSync(Q, JSON.stringify(V));
console.log(`OK: ${syms.length} Titel geprüft${own.length ? '' : ' (keine eigenen, deshalb die Standardauswahl)'}, ${L.length} neue Signale`);
