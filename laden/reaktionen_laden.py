"""Schreibt reaktionen.json: vergangene Zinsentscheide (EZB, Fed) und Quartalszahlen mit Ergebnis und Erwartung.

Aufruf: python3 reaktionen_laden.py [--alles]   Ohne --alles werden nur die letzten 40 Tage der Quartalszahlen nachgeladen.
Die Kursreaktion selbst rechnet die Seite aus den Schlusskursen."""
import datetime as D, json, os, re, sys, time
from concurrent.futures import ThreadPoolExecutor
from zoneinfo import ZoneInfo
from termine_laden import get, page, text, rows, t0
MO = {m: i for i, m in enumerate('January February March April May June July August September October November December'.split(), 1)}
START = '2021-12-22'
def dates(t): return [f'{y}-{MO[m]:02}-{int(d):02}' for d, m, y in re.findall(r'(\d\d?) (' + '|'.join(MO) + r') (20\d\d)', t)]

def ezb():
    out = set()
    for y in range(2021, D.date.today().year + 1):
        t = text(page(f'https://www.ecb.europa.eu/press/govcdec/mopo/{y}/html/index_include.en.html'))
        out |= {f'{a}-{MO[m]:02}-{int(d):02}' for d, m, a in re.findall(r'(\d\d?) (' + '|'.join(MO) + r') (20\d\d) Monetary policy decisions', t)}
    x = text(page('https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html')); i = x.find('with effect from'); rate = []; y = ''
    # Spalten: Datum, Einlagesatz, Hauptrefinanzierung ... Hier zählt der Einlagesatz
    for yy, d, m, dep in re.findall(r'(?:(20\d\d) )?(\d\d?) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (?:\d )?([-−]?\d+\.\d\d)', x[i:]):
        y = yy or y
        if y: rate.append((f"{y}-{[k[:3] for k in MO].index(m) + 1:02}-{int(d):02}", float(dep.replace('−', '-'))))
    return sorted(out), sorted(rate)
def fed():
    t, out = text(page('https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm')), []
    for y, part in re.findall(r'(20\d\d) FOMC Meetings (.*?)(?=20\d\d FOMC Meetings|Back to Top|$)', t):
        for m1, m2, d2 in re.findall(r'(' + '|'.join(MO) + r'|[A-Z][a-z]{2})(?:/([A-Z][a-z]+))? \d+-(\d+)\*? Statement', part):
            m = next(i for n, i in MO.items() if n.startswith((m2 or m1)[:3])); out.append(f'{y}-{m:02}-{int(d2):02}')
    x = text(page('https://www.federalreserve.gov/monetarypolicy/openmarket.htm')); rate = []
    for y, part in re.findall(r'\b(20\d\d) Date Increase Decrease Level \(%\)(.*?)(?=\b20\d\d Date Increase|$)', x):
        for m, d, up, dn, hi in re.findall(r'(' + '|'.join(MO) + r') (\d+) (\d+|\.\.\.) (\d+|\.\.\.) \d+(?:\.\d+)?-(\d+\.\d+)', part): rate.append((f'{y}-{MO[m]:02}-{int(d):02}', float(hi)))
    return sorted(set(out)), sorted(rate)
def join(days, rate, gap):
    out = []
    for d in days:
        if not START <= d <= str(D.date.today()): continue
        before = [r for x, r in rate if x <= d]; lim = str(D.date.fromisoformat(d) + D.timedelta(days=gap)); new = [r for x, r in rate if d < x <= lim]
        b = before[-1] if before else None; a = new[-1] if new else b; out.append([d, None if b is None else round(a - b, 2), a])
    return out
def quarter(y, k, n):
    r = get(f'&modules=earnings&tickersFilter={y}&startDate={(t0 - k * 86400) * 1000}&endDate={(t0 - (k - n) * 86400) * 1000}'); z = ZoneInfo('Europe/Berlin' if y[-3:] in ('.DE', '.PA', '.AS') else 'America/New_York'); eu = z.key == 'Europe/Berlin'; out = []
    for q in (q for d in r.get('earnings', []) for q in d['records'] if q['ticker'] == y and q.get('epsActual') is not None):
        s = q['startDateTime'] / 1000; l = D.datetime.fromtimestamp(s, z); hm = l.hour * 60 + l.minute
        ty = q['startDateTimeType']; w = {'BMO': 0, 'AMC': 1}.get(ty)
        if w is None: w = 2 if ty != 'TAS' or s % 86400 == 0 or hm == 0 else 0 if hm < (540 if eu else 570) else 1 if hm >= (1050 if eu else 960) else 0
        d = D.datetime.fromtimestamp(s, D.timezone.utc).date() if s % 86400 == 0 else l.date()
        out.append([str(d), w, round(q['epsActual'], 2), None if q.get('epsEstimate') is None else round(q['epsEstimate'], 2)])
    return out
if __name__ == '__main__':
    P = 'reaktionen.json'; old = json.load(open(P)) if os.path.exists(P) else {}; full = '--alles' in sys.argv or not old
    st = [(r[0], r[1]) for r in rows if r[3] == 'Aktien']; jobs = [(y, s, k, min(k, 350)) for y, s in st for k in ((1820, 1470, 1120, 770, 420, 70) if full else (40,))]
    def job(j):
        try: return j[1], quarter(j[0], j[2], j[3]), ''
        except Exception as e: return j[1], [], str(e)
    with ThreadPoolExecutor(4) as ex: res = list(ex.map(job, jobs))
    bad = [e for *_, e in res if e]
    if len(bad) > len(jobs) / 5: sys.exit(f'ABBRUCH: {len(bad)} Abfragen fehlgeschlagen, reaktionen.json bleibt unverändert. {bad[0]}')
    q = {s: {x[0]: x for x in v} for s, v in old.get('q', {}).items()}
    for s, a, _ in res:
        for x in a: q.setdefault(s, {})[x[0]] = x
    z = dict(old.get('z', {}))
    for c, f, g in (('EU', ezb, 9), ('US', fed, 2)):
        try:
            d, r = f(); j = join(d, r, g)
            if len(j) >= len(z.get(c, [])) and j: z[c] = j
            else: print('HINWEIS: Zinsentscheide unvollständig gelesen:', c, len(j))
        except Exception as e: print(f'HINWEIS: Zinsentscheide {c} nicht lesbar ({e})')
    json.dump(dict(t=int(time.time()), z=z, q={s: [v[d] for d in sorted(v)] for s, v in q.items() if v}), open(P, 'w'), separators=(',', ':'))
    print(f"OK: {sum(map(len, q.values()))} Quartalstermine zu {sum(1 for v in q.values() if v)} Aktien, {len(z.get('EU', []))} EZB- und {len(z.get('US', []))} Fed-Entscheide, {len(bad)} Abfragen fehlgeschlagen")
