"""Lädt Tageskurse und Kennzahlen von Yahoo Finance und schreibt kurse.json (Schlusskurse, Kennzahlen)
und ohlc.json (Eröffnung, Hoch, Tief, Volumen je Tag, gleiche Reihenfolge). Aktien und ETFs in Euro.

Aufruf im Ordner mit der bisherigen kurse.json:  python3 kurse_laden.py [marken.json]
marken.json: Liste von {"sym","above","below"}. Neu erreichte Marken werden ausgegeben.
Fällt ein Titel aus, bleibt sein alter Stand. Bei mehr als acht Ausfällen wird nichts geschrieben."""
import json, os, sys, time, bisect, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
# Yahoo-Kürzel | eigenes Kürzel | Name | Art | Branche | Einheit
L = '''EUNL.DE|EUNL|iShares Core MSCI World|ETFs|ETF|€
VUSA.DE|VUSA|Vanguard S&P 500|ETFs|ETF|€
EXS1.DE|EXS1|iShares Core DAX|ETFs|ETF|€
SAP.DE|SAP|SAP|Aktien|Technologie|€
SIE.DE|SIE|Siemens|Aktien|Industrie|€
ALV.DE|ALV|Allianz|Aktien|Finanzen|€
MUV2.DE|MUV2|Münchener Rück|Aktien|Finanzen|€
DTE.DE|DTE|Deutsche Telekom|Aktien|Kommunikation|€
AIR.DE|AIR|Airbus|Aktien|Industrie|€
RHM.DE|RHM|Rheinmetall|Aktien|Industrie|€
DHL.DE|DHL|DHL Group|Aktien|Industrie|€
BAS.DE|BAS|BASF|Aktien|Grundstoffe|€
BAYN.DE|BAYN|Bayer|Aktien|Gesundheit|€
MBG.DE|MBG|Mercedes-Benz|Aktien|Konsum|€
BMW.DE|BMW|BMW|Aktien|Konsum|€
VOW3.DE|VOW3|Volkswagen Vz.|Aktien|Konsum|€
ADS.DE|ADS|Adidas|Aktien|Konsum|€
IFX.DE|IFX|Infineon|Aktien|Technologie|€
DBK.DE|DBK|Deutsche Bank|Aktien|Finanzen|€
EOAN.DE|EOAN|E.ON|Aktien|Versorger|€
ASML.AS|ASML|ASML|Aktien|Technologie|€
MC.PA|MC|LVMH|Aktien|Konsum|€
AAPL|AAPL|Apple|Aktien|Technologie|€
MSFT|MSFT|Microsoft|Aktien|Technologie|€
NVDA|NVDA|Nvidia|Aktien|Technologie|€
AMZN|AMZN|Amazon|Aktien|Konsum|€
GOOGL|GOOGL|Alphabet A|Aktien|Kommunikation|€
META|META|Meta|Aktien|Kommunikation|€
TSLA|TSLA|Tesla|Aktien|Konsum|€
KO|KO|Coca-Cola|Aktien|Konsum|€
MRK.DE|MRK|Merck KGaA|Aktien|Gesundheit|€
HEN3.DE|HEN3|Henkel Vz.|Aktien|Konsum|€
BEI.DE|BEI|Beiersdorf|Aktien|Konsum|€
CBK.DE|CBK|Commerzbank|Aktien|Finanzen|€
HNR1.DE|HNR1|Hannover Rück|Aktien|Finanzen|€
MTX.DE|MTX|MTU Aero Engines|Aktien|Industrie|€
ENR.DE|ENR|Siemens Energy|Aktien|Industrie|€
RWE.DE|RWE|RWE|Aktien|Versorger|€
VNA.DE|VNA|Vonovia|Aktien|Immobilien|€
ZAL.DE|ZAL|Zalando|Aktien|Konsum|€
AMD|AMD|AMD|Aktien|Technologie|€
AVGO|AVGO|Broadcom|Aktien|Technologie|€
NFLX|NFLX|Netflix|Aktien|Kommunikation|€
JPM|JPM|JPMorgan Chase|Aktien|Finanzen|€
V|V|Visa|Aktien|Finanzen|€
LLY|LLY|Eli Lilly|Aktien|Gesundheit|€
PFE|PFE|Pfizer|Aktien|Gesundheit|€
JNJ|JNJ|Johnson & Johnson|Aktien|Gesundheit|€
DIS|DIS|Walt Disney|Aktien|Kommunikation|€
WMT|WMT|Walmart|Aktien|Konsum|€
XOM|XOM|ExxonMobil|Aktien|Energie|€
BRK-B|BRK-B|Berkshire Hathaway B|Aktien|Finanzen|€
UBER|UBER|Uber|Aktien|Industrie|€
PLTR|PLTR|Palantir|Aktien|Technologie|€
COIN|COIN|Coinbase|Aktien|Finanzen|€
BNR.DE|BNR|Brenntag|Aktien|Industrie|€
CON.DE|CON|Continental|Aktien|Konsum|€
DTG.DE|DTG|Daimler Truck|Aktien|Industrie|€
DB1.DE|DB1|Deutsche Börse|Aktien|Finanzen|€
FRE.DE|FRE|Fresenius|Aktien|Gesundheit|€
FME.DE|FME|Fresenius Medical Care|Aktien|Gesundheit|€
G1A.DE|G1A|GEA Group|Aktien|Industrie|€
HEI.DE|HEI|Heidelberg Materials|Aktien|Grundstoffe|€
PAH3.DE|PAH3|Porsche SE Vz.|Aktien|Konsum|€
P911.DE|P911|Porsche AG Vz.|Aktien|Konsum|€
QIA.DE|QIA|Qiagen|Aktien|Gesundheit|€
G24.DE|G24|Scout24|Aktien|Kommunikation|€
SHL.DE|SHL|Siemens Healthineers|Aktien|Gesundheit|€
SY1.DE|SY1|Symrise|Aktien|Grundstoffe|€
SRT3.DE|SRT3|Sartorius Vz.|Aktien|Gesundheit|€
LEG.DE|LEG|LEG Immobilien|Aktien|Immobilien|€
LHA.DE|LHA|Lufthansa|Aktien|Industrie|€
TKA.DE|TKA|Thyssenkrupp|Aktien|Grundstoffe|€
EVK.DE|EVK|Evonik|Aktien|Grundstoffe|€
HOT.DE|HOT|Hochtief|Aktien|Industrie|€
NEM.DE|NEM|Nemetschek|Aktien|Technologie|€
PUM.DE|PUM|Puma|Aktien|Konsum|€
KGX.DE|KGX|Kion Group|Aktien|Industrie|€
TUI1.DE|TUI1|TUI|Aktien|Konsum|€
EVT.DE|EVT|Evotec|Aktien|Gesundheit|€
DHER.DE|DHER|Delivery Hero|Aktien|Konsum|€
FRA.DE|FRA|Fraport|Aktien|Industrie|€
KBX.DE|KBX|Knorr-Bremse|Aktien|Industrie|€
TLX.DE|TLX|Talanx|Aktien|Finanzen|€
AIXA.DE|AIXA|Aixtron|Aktien|Technologie|€
SDF.DE|SDF|K+S|Aktien|Grundstoffe|€
NDX1.DE|NDX1|Nordex|Aktien|Industrie|€
BOSS.DE|BOSS|Hugo Boss|Aktien|Konsum|€
HAG.DE|HAG|Hensoldt|Aktien|Industrie|€
TTE.PA|TTE|TotalEnergies|Aktien|Energie|€
SAN.PA|SAN|Sanofi|Aktien|Gesundheit|€
OR.PA|OR|L'Oréal|Aktien|Konsum|€
CVX|CVX|Chevron|Aktien|Energie|€
COP|COP|ConocoPhillips|Aktien|Energie|€
MCD|MCD|McDonald's|Aktien|Konsum|€
PEP|PEP|PepsiCo|Aktien|Konsum|€
PG|PG|Procter & Gamble|Aktien|Konsum|€
NKE|NKE|Nike|Aktien|Konsum|€
COST|COST|Costco|Aktien|Konsum|€
HD|HD|Home Depot|Aktien|Konsum|€
MA|MA|Mastercard|Aktien|Finanzen|€
BAC|BAC|Bank of America|Aktien|Finanzen|€
GS|GS|Goldman Sachs|Aktien|Finanzen|€
UNH|UNH|UnitedHealth|Aktien|Gesundheit|€
ABBV|ABBV|AbbVie|Aktien|Gesundheit|€
T|T|AT&T|Aktien|Kommunikation|€
VZ|VZ|Verizon|Aktien|Kommunikation|€
CRM|CRM|Salesforce|Aktien|Technologie|€
ORCL|ORCL|Oracle|Aktien|Technologie|€
ADBE|ADBE|Adobe|Aktien|Technologie|€
INTC|INTC|Intel|Aktien|Technologie|€
QCOM|QCOM|Qualcomm|Aktien|Technologie|€
MU|MU|Micron|Aktien|Technologie|€
CAT|CAT|Caterpillar|Aktien|Industrie|€
BA|BA|Boeing|Aktien|Industrie|€
GE|GE|GE Aerospace|Aktien|Industrie|€
UPS|UPS|UPS|Aktien|Industrie|€
LYFT|LYFT|Lyft|Aktien|Industrie|€
EQQQ.DE|EQQQ|Invesco Nasdaq-100|ETFs|ETF|€
IS3N.DE|IS3N|iShares Core EM IMI|ETFs|ETF|€
VWCE.DE|VWCE|Vanguard FTSE All-World|ETFs|ETF|€
IS3R.DE|IS3R|iShares World Momentum|ETFs|ETF|€
IS3S.DE|IS3S|iShares World Value|ETFs|ETF|€
IS3Q.DE|IS3Q|iShares World Quality|ETFs|ETF|€
IQQ0.DE|IQQ0|iShares World Minimum Volatility|ETFs|ETF|€
IUSN.DE|IUSN|iShares World Small Cap|ETFs|ETF|€
VGWE.DE|VGWE|Vanguard High Dividend Yield|ETFs|ETF|€
VAGF.DE|VAGF|Vanguard Global Aggregate Bond|ETFs|ETF|€
4GLD.DE|4GLD|Xetra-Gold|ETFs|ETF|€
XEON.DE|XEON|Xtrackers Overnight, Geldmarkt|ETFs|ETF|€
EXS3.DE|EXS3|iShares MDAX|ETFs|ETF|€
IUSQ.DE|IUSQ|iShares MSCI ACWI|ETFs|ETF|€
EXSA.DE|EXSA|iShares Stoxx Europe 600|ETFs|ETF|€
EXW1.DE|EXW1|iShares Core Euro Stoxx 50|ETFs|ETF|€
XDWT.DE|XDWT|Xtrackers World Technologie|ETFs|ETF|€
^GDAXI|DAX|DAX 40|Indizes||Pkt.
^MDAXI|MDAX|MDAX|Indizes||Pkt.
^STOXX50E|SX5E|Euro Stoxx 50|Indizes||Pkt.
^GSPC|SPX|S&P 500|Indizes||Pkt.
^NDX|NDX|Nasdaq 100|Indizes||Pkt.
^DJI|DJI|Dow Jones|Indizes||Pkt.
^FTSE|FTSE|FTSE 100|Indizes||Pkt.
^N225|N225|Nikkei 225|Indizes||Pkt.
^VIX|VIX|Volatilitätsindex VIX|Indizes||Pkt.
GC=F|GOLD|Gold, Unze|Rohstoffe||$
SI=F|SILBER|Silber, Unze|Rohstoffe||$
BZ=F|BRENT|Rohöl Brent, Barrel|Rohstoffe||$
CL=F|WTI|Rohöl WTI, Barrel|Rohstoffe||$
NG=F|ERDGAS|Erdgas, MMBtu|Rohstoffe||$
HG=F|KUPFER|Kupfer, Pfund|Rohstoffe||$
EURUSD=X|EURUSD|Euro / US-Dollar|Devisen||$
EURGBP=X|EURGBP|Euro / Pfund|Devisen||£
EURCHF=X|EURCHF|Euro / Franken|Devisen||CHF
EURJPY=X|EURJPY|Euro / Yen|Devisen||¥
GBPUSD=X|GBPUSD|Pfund / US-Dollar|Devisen||$
USDJPY=X|USDJPY|US-Dollar / Yen|Devisen||¥
BTC-EUR|BTC|Bitcoin|Krypto||€
ETH-EUR|ETH|Ethereum|Krypto||€
SOL-EUR|SOL|Solana|Krypto||€
XRP-EUR|XRP|XRP|Krypto||€'''
BASE = 'https://query1.finance.yahoo.com/'
def load(path):
    for i in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(BASE + path, headers={'User-Agent': 'Mozilla/5.0'}), timeout=15))
        except Exception as e: err = e; time.sleep(2 * (i + 1))
    raise RuntimeError(err)
def last(d, k):  # letzter Wert am oder vor dem Tag k
    ks = sorted(d); i = bisect.bisect_right(ks, k) - 1
    return d[ks[i]] if i >= 0 else None
gap = lambda a, b: (date.fromisoformat(b) - date.fromisoformat(a)).days

def prices(sym):
    r = load(f'v8/finance/chart/{sym}?range=5y&interval=1d&events=div')['chart']['result'][0]
    m = r['meta']; end = m['currentTradingPeriod']['regular']['end']; now = time.time(); d = {}
    iso = lambda t: datetime.fromtimestamp(t + m['gmtoffset'], timezone.utc).date().isoformat()
    q = r['indicators']['quote'][0]; bars = {}
    for t, c, o, h, l, v in zip(r['timestamp'], *(q[k] for k in ('close', 'open', 'high', 'low', 'volume'))):
        if c and not (iso(t) == iso(now) and now < end):   # laufender Handelstag zählt noch nicht
            o = o or c; d[iso(t)] = c; bars[iso(t)] = (o, max(h or c, o, c), min(l or c, o, c), v or 0)
    div = {iso(x['date']): x['amount'] for x in (r.get('events') or {}).get('dividends', {}).values()}
    return m['currency'], d, div, bars

def ratios(sym, d, div, etf):
    """KGV: Quartalswert, mit dem Kurs seither fortgeschrieben. Wachstum: Umsatz je Aktie (Kurs/KUV) gegen Vorjahresquartal.
    Dividende: Ausschüttungen der letzten zwölf Monate ohne die doppelte Jahreszahlung."""
    end = max(d); o = dict(pe=None, dy=None, gr=None); paid = sorted(k for k in div if k <= end)
    recent = [k for k in paid if gap(k, paid[-1]) < 335] if paid and gap(paid[-1], end) <= 400 else []
    o['dy'] = round(100 * sum(div[k] for k in recent) / d[end], 2)
    if etf: return o
    r = load(f'ws/fundamentals-timeseries/v1/finance/timeseries/{sym}?symbol={sym}&type=quarterlyPeRatio,quarterlyPsRatio&period1=493590046&period2={int(time.time())}')
    q = {x['meta']['type'][0]: {v['asOfDate']: v['reportedValue']['raw'] for v in x.get(x['meta']['type'][0], []) if v} for x in r['timeseries']['result']}
    pe, ps = q.get('quarterlyPeRatio', {}), q.get('quarterlyPsRatio', {})
    if pe and gap(max(pe), end) < 200 and pe[max(pe)] > 0: o['pe'] = round(pe[max(pe)] * d[end] / last(d, max(pe)), 1); o['fa'] = max(pe)
    if ps and gap(max(ps), end) < 200:
        b = max(ps); a = [k for k in ps if 350 <= gap(k, b) <= 380]
        if a and last(d, a[0]): o['gr'] = round(100 * ((last(d, b) / ps[b]) / (last(d, a[0]) / ps[a[0]]) - 1), 1); o['fa'] = b
    return o

def rows_of(x): return [(p[:10], float(p[11:])) for p in x['s'].split(',')]
def item(row):
    y, sym, name, cat, sector, unit = row; note = ''
    try:
        cur, d, div, bars = prices(y)
        if len(d) < 1000 or cat in ('Aktien', 'ETFs') and cur not in ('EUR', 'USD'): raise RuntimeError(f'{cur}, {len(d)} Kurse')
        if cat == 'ETFs':   # einzelne kaputte Tage: Ausreißer über 9 %, der am nächsten Tag wieder verschwindet
            ks = sorted(d)
            for a, b, c in zip(ks, ks[1:], ks[2:]):
                if abs(d[b] / d[a] - 1) > .09 and abs(d[b] / d[c] - 1) > .09 and abs(d[c] / d[a] - 1) < .03: del d[b]; note += f' Ausreißer {b} entfernt'; break
        f = dict(pe=None, dy=None, gr=None)
        if cat in ('Aktien', 'ETFs'):
            try: f = ratios(y, d, div, cat == 'ETFs')
            except Exception as e: f = {k: old.get(sym, {}).get(k) for k in ('pe', 'dy', 'gr', 'fa')}; note = f'Kennzahlen alt ({e})'
        conv = cur == 'USD' and cat in ('Aktien', 'ETFs')
        n = 4 if cat not in ('Aktien', 'ETFs') and d[max(d)] < 10 else 2
        out = []
        for k in sorted(d):
            w = last(fx, k) if conv else 1
            if w: b = bars[k]; out.append((k, round(d[k] / w, n), ','.join(f'{round(v / w, n):g}' if v < 1e5 else str(round(v / w)) for v in b[:3]) + f',{round(b[3] / 1000)}'))
        # Yahoo lässt gelegentlich die jüngsten Tage weg: dann den schon bekannten Stand anhängen
        if sym in old:
            prev = rows_of(old[sym]); ref = dict(prev).get(out[-1][0]); more = [x for x in prev if x[0] > out[-1][0]]
            if more and ref and abs(ref / out[-1][1] - 1) < .02:
                ob = dict(zip((x[0] for x in prev), oldbars.get(sym, '').split(';'))); note += f' {len(more)} Tage aus altem Stand'
                out += [(k, c, ob.get(k) or f'{c},{c},{c},0') for k, c in more]
        return dict(sym=sym, isin=isin.get(sym, ''), name=name, cat=cat, sector=sector, unit=unit, dec=n, **f, s=','.join(f'{k}:{c}' for k, c, _ in out)), ';'.join(b for *_, b in out), note
    except Exception as e: return old.get(sym), oldbars.get(sym, ''), f'AUSFALL ({e})'

isin = json.load(open('isin.json')) if os.path.exists('isin.json') else {}
old = {}
if os.path.exists('kurse.json'): old = {x['sym']: x for x in json.load(open('kurse.json'))['items']}
oldbars = json.load(open('ohlc.json')) if os.path.exists('ohlc.json') else {}
fx = prices('EURUSD=X')[1]
with ThreadPoolExecutor(4) as ex: res = list(ex.map(item, [l.split('|') for l in L.splitlines()]))
tail = lambda x: (x['s'].rsplit(',', 1)[-1][:10], float(x['s'].rsplit(':', 1)[-1]))
bad = [n for *_, n in res if n.startswith('AUSFALL')]
for x, _, n in res:
    if x: print(x['sym'], *tail(x), 'KGV', x.get('pe'), 'Div', x.get('dy'), 'Wachstum', x.get('gr'), x.get('fa', ''), n)
if len(bad) > 8: sys.exit(f'ABBRUCH: {len(bad)} Ausfälle, kurse.json bleibt unverändert. {bad[0]}')
items = [x for x, *_ in res if x]
json.dump(dict(source='Yahoo Finance', items=items), open('kurse.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({x['sym']: b for x, b, _ in res if x}, open('ohlc.json', 'w'), separators=(',', ':'))
print(f'OK: {len(items)} Titel, {len(bad)} Ausfälle, Stand {max(tail(x)[0] for x in items)}')
if len(sys.argv) > 1:
    new = {x['sym']: x for x in items}
    for w in json.load(open(sys.argv[1])):
        x = new.get(w['sym'])
        if not x or w['sym'] not in old: continue
        p0, p = tail(old[w['sym']])[1], tail(x)[1]
        if w.get('above') and p >= w['above'] > p0: print(f"MARKE: {x['name']} schließt bei {p} €, obere Marke {w['above']} € erreicht")
        if w.get('below') and p <= w['below'] < p0: print(f"MARKE: {x['name']} schließt bei {p} €, untere Marke {w['below']} € erreicht")
