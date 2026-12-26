# Übernimmt Oberfläche und Ladeskripte aus der App: python3 abgleich.py ../boersen-app
import re, shutil, sys
A = sys.argv[1]
def ersetze(s, *paare):
    for a, b in paare:
        assert s.count(a) == 1, (s.count(a), a[:80]); s = s.replace(a, b)
    return s
for f in 'lightweight-charts calc profil reaktion markt spiel termine tagebuch ki einlesen'.split(): shutil.copy(f'{A}/public/{f}.js', 'seite/')
for f in ('icon-192.png', 'icon-512.png'): shutil.copy(f'{A}/public/{f}', 'seite/')
for f in 'kurse_laden.py nachrichten_laden.py termine_laden.py reaktionen_laden.py bilanzen_laden.py termine_fest.py signale_abend.js isin.json'.split(): shutil.copy(f'{A}/laden/{f}', 'laden/')
shutil.copy(f'{A}/start/prognose.json', 'laden/')
TEXT = {'app': 'Ob eine Marke erreicht ist, siehst du hier beim Öffnen. Mitteilungen gibt es in dieser Fassung nicht.', 'signale': 'Neue Signale siehst du hier auf der Seite. Mitteilungen gibt es in dieser Fassung nicht.'}
for f, t in TEXT.items():
    s = open(f'{A}/public/{f}.js').read(); s, n = re.subn(r"window\.Live \? '[^']*' : '[^']*'", lambda m: repr(t), s); assert n == 1, (f, n); open(f'seite/{f}.js', 'w').write(s)
s = open(f'{A}/public/index.html').read()
CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://finnhub.io wss://ws.finnhub.io wss://ws.kraken.com https://*.workers.dev; frame-src https://www.tradingview-widget.com; object-src 'none'; base-uri 'none'; form-action 'none'"
s = ersetze(s, ('<title>', f'<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="{CSP}"><title>'),
    ('href="/manifest.webmanifest"', 'href="manifest.webmanifest"'), ('rel="icon" href="/', 'rel="icon" href="'), ('rel="apple-touch-icon" href="/', 'rel="apple-touch-icon" href="'),
    ('</style></head>', '#mtv{padding:8px 16px;border-top:1px solid var(--rule)}#mtv .seg{width:max-content}#mtv iframe{display:block;border:0;width:100%;height:min(560px,70vh);margin-top:8px}#mtv p{margin:6px 0 0}.term.tv :is(#mleg,#mchart,#mfoot,#mtools){display:none}.term.tv .px .big{font-size:18px}.term.tv .px::before{content:"Letzter Stand im Tool";font-size:13px;color:var(--dim);flex-basis:100%}.term.tv .px{flex-wrap:wrap}body:not([data-v=daten]) :is(#dk,#kh,#zu){display:none}#schloss{position:fixed;inset:0;z-index:20;display:grid;place-items:center;background:var(--page);padding:20px}#schloss form{width:min(340px,100%);background:var(--bg);padding:28px;border-radius:10px}#schloss input,#schloss button{width:100%;min-height:46px;font:inherit;font-size:17px}#schloss input{margin:6px 0 14px}#schloss p{min-height:1.5em;margin:12px 0 0;color:var(--down)}</style></head>'),
    ('<script src="verbindung.js"></script><script src="live.js"></script>', '<script src="rechne.js"></script><script src="zugang.js"></script><script src="direkt.js"></script><script src="helfer.js"></script><script src="livechart.js"></script><script src="live.js"></script>'))
open('seite/index.html', 'w').write(s)
# live.js, zugang.js, direkt.js, rechne.js, helfer.js und livechart.js gehören nur zu dieser Fassung und werden hier gepflegt
