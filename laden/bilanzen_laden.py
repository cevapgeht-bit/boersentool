"""Schreibt bilanzen.json: Jahreszahlen je Aktie in Millionen der Berichtswährung. Ältere Jahre bleiben erhalten."""
import json, os, sys, time
import urllib.request as U
from concurrent.futures import ThreadPoolExecutor
from termine_laden import rows
F = dict(r='OperatingRevenue', o='OperatingIncome', n='NetIncomeCommonStockholders', f='FreeCashFlow', d='TotalDebt', k='CashAndCashEquivalents', e='StockholdersEquity', a='TotalAssets', p='CashDividendsPaid')
B = {'annual' + v: k for k, v in F.items()}
def load(j):
    y, s = j; u = f"https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/{y}?type={','.join(B)}&period1=1400000000&period2={int(time.time())}"
    for i in range(3):
        try:
            out, cur = {}, set()
            for x in json.load(U.urlopen(U.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=15))['timeseries']['result']:
                t = x['meta']['type'][0]
                for v in x.get(t, []):
                    if v and v.get('periodType') == '12M': out.setdefault(v['asOfDate'], {})[B[t]] = round(v['reportedValue']['raw'] / 1e6, 1); cur.add(v['currencyCode'])
            if len(cur) != 1: raise RuntimeError(f'Währung unklar: {cur}')
            return s, cur.pop(), out, ''
        except Exception as e: err = str(e); time.sleep(1 + i)
    return s, '', {}, err
P = 'bilanzen.json'; old = json.load(open(P))['b'] if os.path.exists(P) else {}
with ThreadPoolExecutor(4) as ex: res = list(ex.map(load, [(r[0], r[1]) for r in rows if r[3] == 'Aktien']))
bad = [f'{s}: {e}' for s, _, _, e in res if e]
if len(bad) > 8: sys.exit(f'ABBRUCH: {len(bad)} Ausfälle, bilanzen.json bleibt unverändert. {bad[0]}')
b = dict(old)
for s, c, y, e in res:
    if e: continue
    prev = old.get(s, {}); y = {**(prev.get('y', {}) if prev.get('c') == c else {}), **y}
    y = {k: v for k, v in y.items() if 'r' in v and 'n' in v}
    if y: b[s] = dict(c=c, y=dict(sorted(y.items())))
json.dump(dict(t=int(time.time()), b=b), open(P, 'w'), separators=(',', ':'))
if bad: print('HINWEIS: Jahreszahlen nicht aktualisiert:', '; '.join(bad))
print(f'OK: Jahreszahlen zu {len(b)} Aktien, {len(bad)} Ausfälle')
