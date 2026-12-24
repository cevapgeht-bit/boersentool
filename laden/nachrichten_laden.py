"""Lädt Überschriften je Titel von Yahoo Finance und schreibt nachrichten.json.

Aufruf im Ordner mit kurse_laden.py:  python3 nachrichten_laden.py
Jede Meldung steht genau einmal in der Datei und trägt die Kürzel aller Titel, um die es in ihr geht.
Zuordnung, Kategorie und "wichtig" folgen festen Wortregeln unten. Überschriften bleiben unverändert.
Ist die Datei jünger als 30 Minuten, wird nichts neu geladen (mit --neu erzwingen). Meldungen bleiben 21 Tage."""
import json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
src = open('kurse_laden.py').read()
rows = [l.split('|') for l in re.search(r"L = '''(.*?)'''", src, re.S)[1].splitlines()]
# Suchwort und zugeordnete Kürzel, wo Name oder Kürzel nicht reichen
Q = {'DAX': ('Dax', ''), 'MDAX': ('MDax', ''), 'SX5E': ('EuroStoxx 50', '^STOXX'), 'SPX': ('S&P 500', ''), 'NDX': ('Nasdaq', '^IXIC'), 'DJI': ('Dow Jones', ''), 'FTSE': ('FTSE 100', ''), 'N225': ('Nikkei', ''), 'VIX': ('VIX', ''),
     'GOLD': ('Goldpreis', 'GC=F'), 'SILBER': ('Silberpreis', 'SI=F'), 'BRENT': ('Ölpreise', 'CL=F'), 'WTI': ('Ölpreise', 'BZ=F'), 'ERDGAS': ('Erdgas', 'NG=F'), 'KUPFER': ('Kupfer', ''),
     'EURUSD': ('Eurokurs', 'EUR=X'), 'GBPUSD': ('GBP/USD', 'GBP=X'), 'USDJPY': ('USD/JPY', 'JPY=X'), 'EURJPY': ('EUR/JPY', ''), 'EURGBP': ('EUR/GBP', ''), 'EURCHF': ('EUR/CHF', ''),
     'BTC': ('Bitcoin', 'BTC-USD'), 'ETH': ('Ethereum', 'ETH-USD'), 'SOL': ('Solana', 'SOL-USD'), 'XRP': ('XRP', 'XRP-USD'),
     'MUV2': ('Munich Re', ''), 'DHL': ('DHL', ''), 'VOW3': ('Volkswagen', 'VOW.DE'), 'HEN3': ('Henkel', 'HEN.DE'), 'GOOGL': ('Alphabet', 'GOOG'), 'BRK-B': ('Berkshire Hathaway', 'BRK-A'), 'V': ('Visa', ''), 'SAP': ('SAP', 'SAP'), 'ASML': ('ASML', 'ASML'), 'DBK': ('Deutsche Bank', 'DB'), 'MC': ('LVMH', ''), 'META': ('Meta Platforms', ''), 'PAH3': ('Porsche SE', ''), 'P911': ('Porsche AG', ''), 'SRT3': ('Sartorius', ''), 'LHA': ('Lufthansa', ''), 'SAN': ('Sanofi', 'SNY'), 'TTE': ('TotalEnergies', 'TTE'), 'T': ('AT&T', ''), 'QIA': ('Qiagen', 'QGEN'), 'FME': ('Fresenius Medical Care', 'FMS')}
def search(q, **x):
    u = 'https://query1.finance.yahoo.com/v1/finance/search?' + urllib.parse.urlencode(dict(q=q, newsCount=20, quotesCount=0, **x))
    for i in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=15)).get('news', [])
        except Exception as e: err = e; time.sleep(2 * (i + 1))
    raise RuntimeError(err)

# Woran man einen Titel in der Überschrift erkennt. Standard: der Name.
W = {'FRE': r'Fresenius(?! Medical)(?! ?SE & Co\. KGaA Medical)', 'FME': r'Fresenius Medical Care|\bFMC\b', 'PAH3': r'Porsche (SE|Holding|Automobil)', 'P911': r'Porsche(?! (SE|Holding|Automobil))', 'SRT3': r'Sartorius', 'LEG': r'LEG Immobilien|LEG-Aktie', 'TKA': r'[Tt]hyssen-?[Kk]rupp', 'EVK': r'Evonik', 'HOT': r'Hochtief|HOCHTIEF', 'NEM': r'Nemetschek', 'PUM': r'Puma\b|PUMA\b', 'KGX': r'Kion\b|KION\b', 'AIXA': r'Aixtron|AIXTRON', 'HAG': r'Hensoldt|HENSOLDT', 'BOSS': r'Hugo Boss|HUGO BOSS', 'G1A': r'\bGEA\b', 'HEI': r'Heidelberg Materials|HeidelbergCement', 'DTG': r'Daimler Truck', 'QIA': r'Qiagen|QIAGEN', 'OR': r"L[’'´]?Or[ée]al", 'MCD': r'McDonald', 'PG': r'Procter & Gamble|Procter|\bP&G\b', 'HD': r'Home Depot', 'QCOM': r'Qualcomm|QUALCOMM', 'GE': r'GE Aerospace', 'UPS': r'\bUPS\b|United Parcel', 'COP': r'ConocoPhillips|Conoco', 'SDF': r'K\+S\b', 'SIE': r'Siemens(?! ?(Energy|Healthineers|Gamesa))', 'MUV2': r'Münchener Rück|Munich Re|Münchner Rück', 'DTE': r'Deutsche Telekom|Telekom\b|T-Mobile', 'DHL': r'DHL|Deutsche Post', 'BAYN': r'Bayer\b', 'MBG': r'Mercedes', 'VOW3': r'Volkswagen|VW\b|Audi\b', 'BAS': r'BASF', 'EOAN': r'E\.?ON\b', 'GOOGL': r'Alphabet|Google', 'META': r'Meta\b|Facebook|Instagram|WhatsApp', 'KO': r'Coca-?Cola(?! (HBC|Europacific|Consolidated))', 'MRK': r'Merck KGaA|Merck\b', 'HEN3': r'Henkel', 'HNR1': r'Hannover Rück|Hannover Re\b', 'MTX': r'MTU\b', 'JPM': r'JPMorgan|JP Morgan', 'LLY': r'Eli Lilly|Lilly\b', 'JNJ': r'Johnson & Johnson|Johnson-&-Johnson|J&J', 'DIS': r'Disney', 'XOM': r'Exxon', 'BRK-B': r'Berkshire|Buffett', 'MC': r'LVMH', 'IFX': r'Infineon', 'ADS': r'Adidas', 'NVDA': r'Nvidia', 'DBK': r'Deutsche Bank',
     'DAX': r'(?<![A-Za-z])DAX\b', 'MDAX': r'MDAX', 'SX5E': r'Euro ?Stoxx|European (equities|stocks|shares)|Aktien Europa', 'SPX': r'S&P 500|Wall Street|Aktien New York', 'NDX': r'Nasdaq', 'DJI': r'\bDow\b', 'FTSE': r'FTSE 100', 'N225': r'Nikkei|Aktien Asien|Asian stock|Japan', 'VIX': r'\bVIX\b|Volatility Index',
     'GOLD': r'\bGold(preis)?\b', 'SILBER': r'\bSilver\b|\bSilber(preis)?\b', 'ALV': r'Allianz(?=[- ]?(Aktie|SE\b|Versich|Konzern|Chef|auf |AG\b))|(?<=für )Allianz\b', 'BRENT': r'Ölpreis|Brent|Oil prices?|Crude|\boil\b', 'WTI': r'Ölpreis|\bWTI\b|Oil prices?|Crude|\boil\b', 'ERDGAS': r'Erdgas|Gaspreis|Natural gas', 'KUPFER': r'Kupferpreis|\bCopper (price|futures|falls|rises|slips|gains)|Kupfer',
     'EURUSD': r'Eurokurs|EUR/USD|Euro (steigt|fällt|gibt)|EZB-Referenzkurs', 'GBPUSD': r'GBP/USD|Pfund|Sterling', 'USDJPY': r'USD/JPY|\bYen\b', 'EURJPY': r'EUR/JPY', 'EURGBP': r'EUR/GBP', 'EURCHF': r'EUR/CHF|Franken', 'BTC': r'Bitcoin|\bBTC\b', 'ETH': r'Ethereum|\bEther\b|\bETH\b', 'SOL': r'Solana', 'XRP': r'\bXRP\b|Ripple'}
# Alltagswörter und Mehrdeutiges: zusätzlich muss Yahoo die Meldung dem Titel zuordnen
UNSURE = {'BAC', 'GS', 'CON', 'DB1', 'PUM', 'P911', 'V', 'META', 'MRK', 'GOLD', 'SILBER', 'N225', 'AMZN', 'BAYN'}
TOPIC = ['Aktien Frankfurt', 'Aktien New York', 'Aktien Europa', 'Aktien Asien', 'EZB', 'Fed Zinsen', 'Inflation', 'Konjunktur', 'Ifo', 'Arbeitsmarkt', 'Bundesbank', 'Zölle', 'Devisen', 'Ölpreise', 'Goldpreis', 'Bitcoin']
PROMO = re.compile(r'Patch My PC|Market (Size|Forecast|Report|Outlook)|Industry (Report|Analysis)|CFD|nimmt als Sponsor|class action|shareholder alert|investor alert|law firm|Rosen\b|deadline|Reports? 20\d\d|side-by-side', re.I)
KAT = [('Analysten', r'ANALYSE-FLASH|Kursziel|price target|upgrad|downgrad|(hebt|senkt) (Ziel|\w+ auf)|stuft|Overweight|Underweight|Buy Rating|Einstufung'),
       ('Devisen', r'Devisen|Eurokurs|EUR/USD|GBP/USD|USD/JPY|US Dollar (Price|Falls|Rises)|EZB-Referenzkurs'),
       ('Wirtschaft', r'\bEZB\b|\bFed\b|Federal Reserve|Zinsent|Leitzins|Zinsen|Inflation|Konjunktur|\bBIP\b|\bGDP\b|\bIfo\b|\bZEW\b|Arbeitsmarkt|Arbeitslos|Notenbank|\bECB\b|central bank|Verbraucherpreis|jobs report|payroll|\bCPI\b|Zölle|Zoll\b|tariff|Bundesbank|Rezession|recession|Bundeshaushalt|Einkaufsmanager|\bPMI\b'),
       ('Krypto', r'Bitcoin|Krypto|Crypto|Ethereum|\bXRP\b|Solana|Altcoin|Stablecoin'), ('Rohstoffe', r'Ölpreis|Goldpreis|Silberpreis|Erdgas|Gaspreis|Kupfer|oil prices?|crude|natural gas|\bOPEC'),
       ('Börse', r'Aktien (Frankfurt|New York|Europa|Asien|Wien|Schweiz)|\bM?DAX\b|Wall Street|Stock market today|equities|stocks? (rise|fall|slip|climb|gain|drop|rebound|pare)|FTSE 100|Nasdaq|S&P 500|Börse')]
WICHTIG = [('Gewinnwarnung', r'Gewinnwarnung|profit warning|(senkt|kappt|kassiert) (die )?(Jahres)?(Prognose|Ausblick)|cuts? (guidance|outlook|forecast)'), ('Prognose', r'(hebt|erhöht) (die )?(Jahres)?(Prognose|Ausblick)|raises? (guidance|outlook|forecast)'), ('Zahlen', r'Quartalszahlen|Quartalsgewinn|Quartalsergebnis|Jahreszahlen|(first|second|third|fourth)[- ]quarter (results|earnings|profit)|Q[1-4] (results|earnings)|(earnings|profit) (beat|miss)'),
           ('Übernahme', r'Übernahme|übernimmt|übernehmen|Fusion\b|to acquire|acquires|takeover|merger|Gegengebot'), ('Führung', r'neue[rn]? (Finanzchef|Vorstandschef|Konzernchef|CEO|Chef)|new (CEO|CFO)|(CEO|Vorstandschef|Konzernchef) (tritt|geht|verlässt)|CEO (steps down|resigns)'), ('Krise', r'Insolvenz|bankruptcy|Rückruf|recalls? |Razzia|Handelsstopp|Kurssturz'),
           ('Zinsen', r'Zinsentscheid|(EZB|Fed|ECB|Bank of England|BoJ|Notenbank)\b.{0,40}\b(hebt|senkt|erhöht|belässt|hikes?|cuts?|raises|holds)'), ('Konjunktur', r'Inflationsrate|Verbraucherpreise (steigen|fallen|legen)|Ifo-(Index|Geschäftsklima)|ZEW-(Index|Konjunktur)|jobs report|Rezession'), ('Eilmeldung', r'^(EILMELDUNG|EIL|BREAKING)\b')]
MEINUNG = re.compile(r'\?|Kreise:|Prediction|here.s (why|what)|Forecast:|Weekly Forecast|Stock (May|Price)|Uh-Oh|Warum ich|Stocks? to (Buy|Watch)|Zacks|could|könnte', re.I)
KAT, WICHTIG = ([(k, re.compile(r, re.I)) for k, r in x] for x in (KAT, WICHTIG))
titel = [(sym, cat, re.compile(W.get(sym) or r'\b' + re.escape(name) + r'\b', re.I if cat != 'Aktien' else 0), {y, Q.get(sym, ('', ''))[1]} - {''}) for y, sym, name, cat, *_ in rows if cat != 'ETFs']

def judge(n):
    h, rel = n['h'], set(n.pop('rel'))
    n['s'] = [s for s, cat, rx, own in titel if (rx.search(h) and (s not in UNSURE or own & rel)) or (cat == 'Aktien' and rel and rel <= own)]
    n['k'] = next((k for k, r in KAT if r.search(h)), next((ART[s] for s in n['s'] if s in ART), 'Börse'))
    n['w'] = '' if n['k'] == 'Analysten' or MEINUNG.search(h) else next((k for k, r in WICHTIG if r.search(h)), '')
    return n
ART = {r[1]: {'Aktien': 'Unternehmen', 'Indizes': 'Börse'}.get(r[3], r[3]) for r in rows}

PATH = 'nachrichten.json'; old = json.load(open(PATH)) if os.path.exists(PATH) else dict(t=0, items=[])
if time.time() - old['t'] < 1800 and '--neu' not in sys.argv: sys.exit(f"OK: Datei ist erst {int((time.time() - old['t']) / 60)} Minuten alt, nichts geladen")
de = dict(lang='de-DE', region='DE'); jobs = {(q, 0) for q in TOPIC}
for y, sym, name, cat, *_ in rows:
    if cat == 'ETFs': continue
    q, extra = Q.get(sym, (name, '')); jobs |= {(q, 0), (extra or y, 1), (q, 1)}
def job(j):
    try: return j, search(j[0], **({} if j[1] else de)), ''
    except Exception as e: return j, [], f'{j[0]}: {e}'
with ThreadPoolExecutor(4) as ex: res = list(ex.map(job, sorted(jobs)))
bad = [e for *_, e in res if e]
if len(bad) > len(jobs) / 3: sys.exit(f'ABBRUCH: {len(bad)} von {len(jobs)} Abfragen fehlgeschlagen, Datei bleibt unverändert. {bad[0]}')
known = {n['l']: n for n in old['items']}; raw = 0; fresh = {}
for (q, en), news, _ in res:
    for n in news:
        raw += 1; l = n.get('link', '')
        if l in known or l in fresh or not re.match(r'https://([a-z]+\.)?finance\.yahoo\.com/', l) or PROMO.search(n['title']): continue
        fresh[l] = judge(dict(t=n['providerPublishTime'], p=n['publisher'], h=n['title'], l=l, en=int('//de.' not in l), rel=n.get('relatedTickers') or []))
# Alte Meldungen nach den heutigen Regeln neu einordnen geht nicht ohne Yahoos Zuordnung, sie bleiben, wie sie sind
themen = re.compile('|'.join(r.pattern for k, r in KAT if k != 'Analysten'), re.I)
new = [n for n in fresh.values() if n['s'] or themen.search(n['h'])]
seen, out, cut = set(), [], time.time() - 21 * 86400
for n in sorted(list(known.values()) + new, key=lambda n: -n['t']):
    k = re.sub(r'^(WDH|KORREKTUR)[/: ]+|^ROUNDUP( \d)?: |\W+', ' ', n['h']).lower().strip()
    if n['t'] > cut and k not in seen: seen.add(k); out.append(n)
out = out[:1600]
json.dump(dict(t=int(time.time()), items=out), open(PATH, 'w'), ensure_ascii=False, separators=(',', ':'))
print(f'OK: {raw} geladen, {len(new)} neu, {len(out)} gespeichert, {sum(1 for n in out if n["w"])} wichtig, {len(bad)} Abfragen fehlgeschlagen')
if '-v' in sys.argv:
    from collections import Counter
    print(Counter(n['k'] for n in out), Counter(n['en'] for n in out))
    print('ohne Meldung:', [t[0] for t in titel if not any(t[0] in n['s'] for n in out)])
    for s in ('AAPL', 'ALV', 'GOLD', 'BRK-B'): print(s, *[n['h'][:95] for n in out if s in n['s']][:6], sep='\n   ')
    print('WICHTIG', *[(n['w'], n['h'][:95], n['s']) for n in out if n['w']][:40], sep='\n   ')
    print('WIRTSCHAFT', *[n['h'][:95] for n in out if n['k'] == 'Wirtschaft'][:12], sep='\n   ')
