# Übernimmt Oberfläche und Ladeskripte aus der App: python3 abgleich.py ../boersen-app
import re, shutil, sys
A = sys.argv[1]
def ersetze(s, *paare):
    for a, b in paare:
        assert s.count(a) == 1, (s.count(a), a[:80]); s = s.replace(a, b)
    return s
for f in 'lightweight-charts calc profil reaktion markt spiel termine tagebuch ki'.split(): shutil.copy(f'{A}/public/{f}.js', 'seite/')
for f in ('icon-192.png', 'icon-512.png'): shutil.copy(f'{A}/public/{f}', 'seite/')
for f in 'kurse_laden.py nachrichten_laden.py termine_laden.py reaktionen_laden.py bilanzen_laden.py termine_fest.py signale_abend.js isin.json'.split(): shutil.copy(f'{A}/laden/{f}', 'laden/')
shutil.copy(f'{A}/start/prognose.json', 'laden/')
TEXT = {'app': 'Ob eine Marke erreicht ist, siehst du hier beim Öffnen. Mitteilungen gibt es in dieser Fassung nicht.', 'signale': 'Neue Signale siehst du hier auf der Seite. Mitteilungen gibt es in dieser Fassung nicht.'}
for f, t in TEXT.items():
    s = open(f'{A}/public/{f}.js').read(); s, n = re.subn(r"window\.Live \? '[^']*' : '[^']*'", lambda m: repr(t), s); assert n == 1, (f, n); open(f'seite/{f}.js', 'w').write(s)
s = open(f'{A}/public/index.html').read()
CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'"
s = ersetze(s, ('<title>', f'<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="{CSP}"><title>'),
    ('href="/manifest.webmanifest"', 'href="manifest.webmanifest"'), ('rel="icon" href="/', 'rel="icon" href="'), ('rel="apple-touch-icon" href="/', 'rel="apple-touch-icon" href="'),
    ('</style></head>', '#schloss{position:fixed;inset:0;z-index:20;display:grid;place-items:center;background:var(--page);padding:20px}#schloss form{width:min(340px,100%);background:var(--bg);padding:28px;border-radius:10px}#schloss input,#schloss button{width:100%;min-height:46px;font:inherit;font-size:17px}#schloss input{margin:6px 0 14px}#schloss p{min-height:1.5em;margin:12px 0 0;color:var(--down)}</style></head>'),
    ('<script src="verbindung.js"></script><script src="live.js"></script>', '<script src="zugang.js"></script><script src="live.js"></script>'))
open('seite/index.html', 'w').write(s)
s = open(f'{A}/public/live.js').read()
a, b = s.index('  // ---------- Mitteilungen'), s.index('  function start(x)'); s = s[:a] + s[b:]
a, b = s.index('  async function sofort()'), s.index('  function neu(x)')
s = s[:a] + """  async function sofort() {
    const b = $('jetzt'); b.disabled = true; b.textContent = 'Wird geprüft …';
    try { will = Date.now(); const neuer = await App.pruefe(true); h.toast(neuer ? 'Neue Kurse sind da.' : `Neuester Stand von ${zeit(stand.t / 1000)} Uhr. Neue Daten kommen werktags etwa alle 10 Minuten.`); } catch { h.toast('Keine Verbindung. Ist das Internet an?'); } finally { b.disabled = false; b.textContent = 'Aktualisieren'; }
  }
""" + s[b:]
a, b = s.index('  function start(x)'), s.index('  App.hoeren(\'live\', neu);')
s = s[:a] + """  function start(x) {
    h = x; const k = (id, t, f) => { const b = document.createElement('button'); b.id = id; b.className = 't'; b.textContent = t; b.onclick = f; $('bar').firstElementChild.append(b); };
    k('jetzt', 'Aktualisieren', sofort); k('zu', 'Sperren', App.sperren);
    neu(stand); if (h.ui.view === 'markt') h.MK.refresh(); setInterval(fuss, 30000); addEventListener('verbindung', fuss);
  }
  App.hoeren('live', neu);
  return { of, start, day };
})();
"""
s = ersetze(s, ('// Live-Kurse, Tagesverlauf und Mitteilungen. Nur in der eigenständigen App.', '// Zwischenstände der Kurse und Tagesverlauf für die Fassung auf GitHub.'),
    ("Kurse werden laufend geholt, je nach Börse bis zu 15 Minuten verzögert.", "Kurse werden werktags etwa alle 10 Minuten geholt, am Wochenende stündlich. Außerhalb der Börsenzeiten ändern sie sich nicht."), (" && !meld?.open", ""), (", meld = null", ""),
    ("Neue Dateien auf dem Computer:", "Neue Dateien:"))
a, b = s.index("e.textContent = !App.verbunden()"), s.index(" }\n", s.index("e.textContent = !App.verbunden()"))
s = s[:a] + "const w = new Date(stand.t); e.textContent = !stand.t ? '' : ` Kurse zuletzt geholt ${w.toDateString() === new Date().toDateString() ? 'um' : 'am ' + w.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' um'} ${zeit(stand.t / 1000)} Uhr.${App.verbunden() ? '' : ' Gerade keine Verbindung.'}`;" + s[b:]
open('seite/live.js', 'w').write(s)
