"""Schreibt termine.json: Wirtschaftsdaten und Quartalszahlen von Yahoo, dazu die belegten Termine aus termine_fest.py.

Aufruf:  python3 termine_laden.py [erinnerungen.json]   (Liste [{id, at}] druckt Zeilen TERMIN: und VERSCHOBEN:)
Zeitpunkte stehen als UTC-Sekunden (t). Ist keine Uhrzeit belegt, gibt es nur ein Datum (d); Platzhalterzeiten von Yahoo werden nie als Uhrzeit ausgegeben."""
import datetime as D, html, json, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from zoneinfo import ZoneInfo
from termine_fest import F, BANK, BLS, STAND
B = 'https://query1.finance.yahoo.com/ws/screeners/v1/finance/calendar-events?countPerDay=100'
ZONE = dict(US='America/New_York', EU='Europe/Berlin', DE='Europe/Berlin', GB='Europe/London', JP='Asia/Tokyo', CN='Asia/Shanghai', CH='Europe/Zurich')
LAND = dict(US='USA', EU='Eurozone', DE='Deutschland', GB='Großbritannien', JP='Japan', CN='China', CH='Schweiz')
now = int(time.time()); t0 = now // 86400 * 86400
def get(u):
    for i in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(B + u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=20))['finance']['result']
        except Exception as e: err = e; time.sleep(1 + i)
    raise RuntimeError(err)
# Gruppe: Kennung, Art, wichtig, Titel, Länder, [(Muster, Bezeichnung, Einheit)]. Herausgeber je Land dahinter.
P, J, V = ' %', 'zum Vorjahr', 'zum Vormonat'
G = [('ZINS', 'Notenbank', 1, 'Zinsentscheid', '', [(r'FOMC Decision|ECB Refinancing|BOE Bank Rate|SNB Policy|BOJ.*Rate', 'Leitzins', P)]),
     ('VPI', 'Inflation', 1, 'Verbraucherpreise', 'US,EU,GB,JP,CN,CH', [(r'^(CPI YY|HICP (Final|Flash) YY|CPI, Overall Nationwide)', J, P), (r'^(CPI MM|HICP Final MM)', V, P), (r'^(Core CPI YY|HICP-X F, ?E, ?A&T (Final|Flash) YY|CPI, Core Nationwide YY)', 'Kernrate ' + J, P), (r'^Core CPI MM', 'Kernrate ' + V, P)]),
     ('VPIV', 'Inflation', 1, 'Verbraucherpreise, vorläufig', 'DE', [(r'^CPI Prelim YY', J, P), (r'^CPI Prelim MM', V, P), (r'^HICP Prelim YY', 'EU-Maßstab ' + J, P)]),
     ('VPIF', 'Inflation', 0, 'Verbraucherpreise, endgültig', 'DE', [(r'^CPI Final YY', J, P), (r'^CPI Final MM', V, P)]),
     ('PCE', 'Inflation', 1, 'PCE-Preisindex', 'US', [(r'^PCE Price Index YY', J, P), (r'^PCE Price Index MM', V, P), (r'^Core PCE Price Index YY', 'Kernrate ' + J, P)]),
     ('PPI', 'Inflation', 0, 'Erzeugerpreise', '', [(r'^(PPI Final Demand YY|Producer Prices YY|PPI YY|PPI Output Prices YY|Producer/Import Price YY)', J, P), (r'^(PPI Final Demand MM|Producer Prices MM)', V, P)]),
     ('BIP', 'Konjunktur', 1, 'Bruttoinlandsprodukt', '', [(r'^GDP (Final|Prelim|Advance|2nd Estimate)$', 'annualisiert', P), (r'^GDP ?(Revised|Flash|Prelim|Final|Detailed)? ?(Prelim |Est )?QQ( SA)?$', 'zum Vorquartal', P), (r'^GDP ?(Revised|Flash|Prelim|Final|Detailed)? ?(Prelim |Est )?YY( NSA)?$', J, P)]),
     ('JOBS', 'Arbeitsmarkt', 1, 'Arbeitsmarktbericht', 'US', [(r'^Non-Farm Payrolls', 'neue Stellen', ' Tsd.'), (r'^Unemployment Rate', 'Arbeitslosenquote', P), (r'^Average Earnings MM', 'Stundenlöhne ' + V, P)]),
     ('ALQ', 'Arbeitsmarkt', 1, 'Arbeitsmarktdaten', 'DE,GB,EU,JP,CH', [(r'Unemployment Rate(?! Unadj)', 'Arbeitslosenquote', P), (r'^Unemployment Chg SA', 'Arbeitslose, Änderung', ' Tsd.')]),
     ('CLAIMS', 'Arbeitsmarkt', 0, 'Erstanträge auf Arbeitslosenhilfe', 'US', [(r'^Initial Jobless', 'Anträge', ' Tsd.')]),
     ('ADP', 'Arbeitsmarkt', 0, 'ADP-Arbeitsmarktbericht', 'US', [(r'^ADP National', 'neue Stellen', ' Tsd.')]),
     ('ISM', 'Konjunktur', 1, 'ISM-Index Industrie', 'US', [(r'^ISM Manufacturing PMI', 'Index', '')]), ('ISMD', 'Konjunktur', 1, 'ISM-Index Dienstleister', 'US', [(r'^ISM N-Mfg PMI', 'Index', '')]),
     ('PMI', 'Konjunktur', 0, 'Einkaufsmanagerindex', 'CN,DE,EU,GB,CH', [(r'^(NBS Manufacturing PMI|Manufacturing PMI|(S&P|HCOB).*(Manuf|Mfg).*PMI)', 'Industrie', ''), (r'^(NBS Non-Mfg PMI|(S&P|HCOB).*Serv.*PMI)', 'Dienstleister', '')]),
     ('ZEW', 'Konjunktur', 1, 'ZEW-Konjunkturerwartungen', 'DE', [(r'^ZEW Economic', 'Erwartungen', ''), (r'^ZEW Current', 'Lage', '')]), ('IFO', 'Konjunktur', 1, 'ifo-Geschäftsklima', 'DE', [(r'^Ifo Business Climate', 'Index', '')]), ('GFK', 'Konjunktur', 0, 'GfK-Konsumklima', 'DE', [(r'^GfK', 'Index', '')]),
     ('RETAIL', 'Konjunktur', 0, 'Einzelhandelsumsätze', '', [(r'^Retail Sales (Real )?MM', V, P), (r'^Retail Sales (Real )?YY', J, P)]),
     ('IND', 'Konjunktur', 0, 'Industrieproduktion', '', [(r'^(Industrial (Production|Output) MM|Industrial O/P Prelim MM)', V, P), (r'^Industrial (Production|Output) YY', J, P)]),
     ('VERTR', 'Konjunktur', 0, 'Verbrauchervertrauen', 'US,EU', [(r'^Consumer Confidence\*?$|^Consumer Confid. Flash', 'Index', '')]), ('MICH', 'Konjunktur', 0, 'Uni Michigan, Verbraucherstimmung', 'US', [(r'^U Mich Sentiment', 'Index', '')]),
     ('TANKAN', 'Konjunktur', 0, 'Tankan-Bericht der Notenbank', 'JP', [(r'^Tankan Big Mf Idx', 'Großindustrie', '')])]
G = [(a, k, w, h, c.split(',') if c else list(ZONE), [(re.compile(r), l, u) for r, l, u in m]) for a, k, w, h, c, m in G]
AMT = {('US', 'VPI'): ('US-Statistikamt BLS', 'https://www.bls.gov/schedule/news_release/cpi.htm'), ('US', 'PPI'): ('US-Statistikamt BLS', 'https://www.bls.gov/schedule/news_release/ppi.htm'), ('US', 'JOBS'): ('US-Statistikamt BLS', 'https://www.bls.gov/schedule/news_release/empsit.htm'),
       ('US', 'BIP'): ('US-Statistikamt BEA', 'https://www.bea.gov/news/schedule'), ('US', 'PCE'): ('US-Statistikamt BEA', 'https://www.bea.gov/news/schedule'), ('DE', 'VPIV'): ('Destatis', 'https://www.destatis.de/DE/Presse/Termine/_inhalt.html'), ('DE', 'VPIF'): ('Destatis', 'https://www.destatis.de/DE/Presse/Termine/_inhalt.html'), ('DE', 'BIP'): ('Destatis', 'https://www.destatis.de/DE/Presse/Termine/_inhalt.html')}
MON = dict(zip('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(), 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()))
rows = [l.split('|') for l in re.search(r"L = '''(.*?)'''", open('kurse_laden.py').read(), re.S)[1].splitlines()]
ydate = lambda s: D.datetime.fromtimestamp(s, D.timezone.utc).strftime('%Y-%m-%d')
num = lambda x: None if x in (None, '') else str(x).replace(',', '').replace('.', ',')

def economy(res):
    raw = {}
    for r in (r for x in res for d in x.get('economicEvents', []) for r in d['records']): raw[r['countryCode'], r['event'].strip(' *'), r['eventTime'] // 1000, r.get('period')] = r
    ev = {}
    for (c, name, t, per), r in raw.items():
        if c not in ZONE: continue
        for a, k, w, h, cs, ms in G:
            m = next(((i, l, u) for i, (rx, l, u) in enumerate(ms) if rx.search(name)), None)
            if c in cs and m: ev.setdefault((a + ('S' if re.search('Flash|Prelim|Advance', name) and a != 'VPIV' else ''), c, per), {}).setdefault(t, dict(k=k, w=w, h=h, v={}))['v'].setdefault(m[0], (m[1], num(r.get('actual')), num(r.get('prior')), m[2])); break
    out = []
    for a, c, per in [x for x in ev if x[0] == 'VPIF']:  # Yahoo führt den endgültigen Wert mitunter schon am Tag der Schätzung
        for t in set(ev['VPIF', c, per]) & set(ev.get(('VPIV', c, per), {})): del ev['VPIF', c, per][t]
    for (a, c, per), times in ev.items():
        open_ = [t for t in times if t % 86400 == 0]; fixed = [t for t in times if t % 86400]
        if len(open_) > 1 and not fixed: continue  # Yahoo wiederholt den Termin täglich: Datum steht noch nicht fest
        for t in fixed or open_:
            e = times[t]; id_ = f"{a}-{c}-{re.sub(r'[^A-Za-z0-9]', '', per or '')}" if a not in ('CLAIMS',) and per not in (None, 'N/A') else f'{a}-{c}-{ydate(t)}'
            fl = a.endswith('S') and a[:-1] in {g[0] for g in G}
            n = MON.get(per or '', (per or '').replace('Q', '').strip() + '. Quartal' if (per or '').startswith('Q') else '')
            o = dict(id=id_ + ('' if a in ('CLAIMS',) else '-' + ydate(t)[2:4]), k=e['k'], w=e['w'], c=c, h=e['h'] + (', vorläufig' if fl else '') + (f' ({n})' if n and a not in ('ZINS', 'CLAIMS') else ''), v=[e['v'][i] for i in sorted(e['v'])], s='b' if t % 86400 else 'v', q='Yahoo Finance', l='https://finance.yahoo.com/calendar/economic?day=' + ydate(t))
            if t % 86400: o.update(t=t, z=ZONE[c])
            else: o['d'] = ydate(t)
            am = AMT.get((c, a[:-1] if fl else a))
            if am: o['o'] = am
            out.append((a, o))
    return out

# ---------- Amtliche Kalender, bei jedem Lauf neu gelesen. Bei Ausfall gelten die zuletzt geprüften Tage aus termine_fest.py
def page(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=25).read().decode('utf8', 'replace')
text = lambda t: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<(script|style).*?</\1>|<[^>]+>', ' ', t, flags=re.S)))
def ezb(u):
    x = re.split(r'(?=\b\d\d/\d\d/20\d\d\b)', text(page(u)))
    return [f'{p[6:10]}-{p[3:5]}-{p[:2]}' for p in x if re.match(r'\d\d/\d\d/20', p) and ': monetary policy meeting' in p and 'followed by press' in p]
def fed(u):
    t, out = text(page(u)), []
    for y, part in re.findall(r'(20\d\d) FOMC Meetings (.*?)(?=20\d\d FOMC Meetings|Back to Top|$)', t):
        if int(y) < D.date.today().year: continue
        for m1, m2, d1, d2, rest in re.findall(r'(January|February|March|April|May|June|July|August|September|October|November|December)(?:/(\w+))? (\d+)-(\d+)\*?((?: Monetary Policy Strategy Meeting)?)', part.split('Note:')[0]):
            if not rest: out.append(D.datetime.strptime(f'{(m2 or m1)[:3]} {d2} {y}', '%b %d %Y').strftime('%Y-%m-%d'))
    return out
def bea(u):
    out = []
    for h, t in re.findall(r'SUMMARY:(.*?)\r?\nDTSTART[^:]*:(\d{8}T\d{6})Z', re.sub(r'\r?\n ', '', page(u))):
        h = h.replace('\\', ''); ts = int(D.datetime.strptime(t + '+0000', '%Y%m%dT%H%M%S%z').timestamp()); g = re.match(r'GDP \((\w+) Estimate\).*?(\d)\w\w Quarter (?:and Year )?(\d{4})', h); p = re.match(r'Personal Income and Outlays, (\w+) (\d{4})', h)
        if g: out.append(('BIP', f"Bruttoinlandsprodukt, {dict(Advance='erste', Second='zweite', Third='dritte')[g[1]]} Schätzung ({g[2]}. Quartal {g[3]})", ts, f'{g[3]}Q{g[2]}{g[1][0]}'))
        if p: out.append(('PCE', f'PCE-Preisindex ({MON[p[1][:3]]})', ts, p[2] + p[1][:3]))
    return out

def main():
    stocks = [(r[0], r[1]) for r in rows if r[3] == 'Aktien']
    fe = lambda k: get(f'&economicEventsHighImportanceOnly=false&economicEventsRegionFilter=&modules=economicEvents&startDate={(t0 + k * 86400) * 1000}&endDate={(t0 + (k + 7) * 86400) * 1000}')
    fq = lambda y: get(f'&modules=earnings&tickersFilter={y}&startDate={(t0 - 7 * 86400) * 1000}&endDate={(t0 + 200 * 86400) * 1000}')
    def safe(f, x):
        try: return x, f(x), ''
        except Exception as e: return x, {}, f'{x}: {e}'
    weeks = range(-42, 70, 7)  # sechs Wochen zurück, damit der letzte Wert bekannt ist
    with ThreadPoolExecutor(4) as ex: E = list(ex.map(lambda k: safe(fe, k), weeks)); Q = list(ex.map(lambda s: safe(fq, s[0]), stocks))
    bad = [b for *_, b in E + Q if b]
    if len(bad) > 6: sys.exit(f'ABBRUCH: {len(bad)} Abfragen fehlgeschlagen, termine.json bleibt unverändert. {bad[0]}')
    items = []; lo = ydate(t0 - 7 * 86400); live = {}
    for bank, c, z, hm, days, h, note, q, l in BANK:
        try: got = [d for d in dict(EZB=ezb, FED=fed)[bank](l) if d >= lo]
        except Exception as e: got = []; print(f'HINWEIS: {q} nicht lesbar ({e})')
        fut = [d for d in got if d >= ydate(now)]
        if len(fut) >= 3:
            if set(d for d in days if d >= ydate(now)) - set(fut): print(f'HINWEIS: {q} hat Termine geändert, es gilt die amtliche Seite')
            days = got
        elif got: print(f'HINWEIS: {q} nennt nur {len(fut)} Termine, es gilt die geprüfte Liste')
        for d in days: items.append(dict(id=f'ZINS-{c}-{d}', k='Notenbank', w=1, c=c, h=h, n=note, t=int(D.datetime.fromisoformat(f'{d}T{hm}').replace(tzinfo=ZoneInfo(z)).timestamp()), z=z, s='b' if bank == 'EZB' else 'v', q=q, l=l, v=[]))
    ny = ZoneInfo('America/New_York')
    try:
        BU = 'https://www.bea.gov/news/schedule/ics/online-calendar-subscription.ics'
        for a, h, t, i in bea(BU): items.append(dict(id=f'{a}-US-{i}', k={'BIP': 'Konjunktur', 'PCE': 'Inflation'}[a], w=1, c='US', h=h, t=t, z='America/New_York', s='b', q='US-Statistikamt BEA', l='https://www.bea.gov/news/schedule', v=[]))
    except Exception as e: print(f'HINWEIS: BEA nicht lesbar ({e})')
    for a, (l, days) in BLS.items():
        for m, d in (x.split() for x in days.split('|')): items.append(dict(id=f'{a}-US-{d[:7]}', k={'VPI': 'Inflation', 'JOBS': 'Arbeitsmarkt'}[a], w=1, c='US', h={'VPI': 'Verbraucherpreise', 'JOBS': 'Arbeitsmarktbericht'}[a] + f' ({MON[m]})', t=int(D.datetime.fromisoformat(d + 'T08:30').replace(tzinfo=ny).timestamp()), z='America/New_York', s='b', q='US-Statistikamt BLS', l=l, v=[]))
    own = {i['id']: i for i in items}; amt = {(i['id'].split('-')[0], i['t']): i for i in items if i['q'].startswith('US-Statistikamt')}
    for a, o in economy([r for _, r, _ in E]):
        if a == 'ZINS':
            o['v'] = [(dict(US='Leitzins, obere Grenze', EU='Hauptrefinanzierungssatz').get(o['c'], 'Leitzins'), *x[1:]) for x in o['v']]
            bank = dict(US='Fed', EU='EZB', GB='Bank of England', CH='SNB', JP='Bank of Japan')[o['c']]; d = ydate(o['t']) if 't' in o else o['d']; o['id'] = f"ZINS-{o['c']}-{d}"; o['h'] = f"{bank}-Zinsentscheid" if ' ' not in bank else f'Zinsentscheid der {bank}'
            if o['id'] in own: own[o['id']]['v'] = o['v']; continue
        if o['c'] == 'US' and a in ('VPI', 'JOBS', 'BIP', 'PCE'):
            m = amt.get((a, o.get('t')))
            if m: m['v'] = o['v']; continue
            if amt and (o.get('d') or ydate(o['t'])) >= '2027' and any(x[0] == a for x in amt): print('HINWEIS: Yahoo weicht vom Amt ab:', o['id'], o.get('d') or ydate(o['t'])); continue
        items.append(o)
    fest = [f.split('|') for f in F.splitlines()]; name = {r[1]: r[2] for r in rows}
    for s, k, d, h, st, q, l in fest: items.append(dict(id=f'{k}-{s}-{d}', k=dict(hv='Hauptversammlung', div='Dividende', zahlen='Quartalszahlen')[k], w=int(k == 'zahlen'), sym=s, h=h, d=d, s=st, q=q, l=l))
    taken = {}; [taken.setdefault(f[0], []).append(D.date.fromisoformat(f[2])) for f in fest if f[1] == 'zahlen']
    for (y, res, _), (_, s) in zip(Q, stocks):
        for r in {(r['startDateTime'], r.get('quarter'), r.get('fiscalYear'), r['startDateTimeType'], r.get('dateIsEstimate')): r for d in res.get('earnings', []) for r in d['records'] if r['ticker'] == y}.values():
            z = next((v for e, v in {'.DE': 'Europe/Berlin', '.PA': 'Europe/Paris', '.AS': 'Europe/Amsterdam'}.items() if y.endswith(e)), 'America/New_York'); ty = r['startDateTimeType']
            dt = D.datetime.fromtimestamp(r['startDateTime'] / 1000, ZoneInfo(z)).date()
            if any(abs((dt - x).days) < 35 for x in taken.get(s, [])): continue
            n = {'BMO': 'vor Börsenstart in New York', 'AMC': 'nach Börsenschluss in New York'}.get(ty, '') if z == 'America/New_York' else ''
            ps = r.get('epsEstimate'); cur = '$' if z == 'America/New_York' else '€'
            items.append(dict(id=f"q-{s}-{r.get('fiscalYear')}{r.get('quarter')}", k='Quartalszahlen', w=1, sym=s, h=f"Zahlen zum {str(r.get('quarter', '')).strip('Q')}. Geschäftsquartal {r.get('fiscalYear', '')}", n=n, d=str(dt), s='v', q='Yahoo Finance', l='https://finance.yahoo.com/calendar/earnings?symbol=' + y, v=[['Gewinn je Aktie', num(round(r['epsActual'], 2)) if r.get('epsActual') is not None else None, None, ' ' + cur]] if r.get('epsActual') is not None else [], e=(f"{num(round(ps, 2))} {cur}" if ps is not None else '')))
    # Letzter veröffentlichter Wert für den jeweils nächsten Termin, wenn Yahoo ihn dort noch nicht führt
    at = lambda i: i.get('t') or int(D.datetime.fromisoformat(i['d'] + 'T00:00+00:00').timestamp())
    for a in ('ZINS', 'VPI', 'JOBS', 'PCE'):
        for c in ZONE:
            g = sorted((i for i in items if i['id'].startswith(f'{a}-{c}-')), key=at); done = [i for i in g if at(i) <= now and i.get('v') and i['v'][0][1] is not None]; nxt = next((i for i in g if at(i) > now), None)
            if done and nxt and not nxt.get('v'): nxt['v'] = [(x[0], None, x[1], x[3]) for x in done[-1]['v'] if x[1] is not None]
    # Prognosen aus prognose.json: [{id, label, wert, q, l}], nur mit Quelle; Yahoo liefert keine
    by = {i['id']: i for i in items}
    for p in json.load(open('prognose.json')) if os.path.exists('prognose.json') else []:
        i = by.get(p['id'])
        if not i or not str(p.get('l', '')).startswith('https://'): continue
        i['v'] = [[*x[:4], p['wert']] if x[0] == p['label'] else x for x in i.get('v', [])]; i['pq'] = [p['q'], p['l']]
    items = [i for i in items if (i.get('d') or ydate(i['t'])) >= lo]
    ids = {}; [ids.setdefault(i['id'], i) for i in items]; items = sorted(ids.values(), key=lambda i: i.get('d') or D.datetime.fromtimestamp(i['t'], ZoneInfo('Europe/Berlin')).isoformat())
    eco = [i['t'] for i in items if i.get('t') and i['q'] == 'Yahoo Finance']
    json.dump(dict(t=now, stand=STAND, bis=ydate(max(eco)) if eco else '', items=items), open('termine.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'OK: {len(items)} Termine, {len(bad)} Abfragen fehlgeschlagen')
    if len(sys.argv) > 1 and os.path.exists(sys.argv[1]):
        be = ZoneInfo('Europe/Berlin'); n = D.datetime.now(be); end = n.date() + D.timedelta(days=3 if n.weekday() == 4 else 1); by = {i['id']: i for i in items}
        for r in json.load(open(sys.argv[1])):
            i = by.get(r['id'])
            if not i: continue
            at = i.get('t') or i['d']; dt = D.datetime.fromtimestamp(i['t'], be) if 't' in i else None; d = dt.date() if dt else D.date.fromisoformat(i['d'])
            txt = f"{(name[i['sym']] + ': ') if 'sym' in i else LAND[i['c']] + ': '}{i['h']}, {d:%d.%m.%Y}" + (f' um {dt:%H:%M} Uhr deutscher Zeit' if dt else ', Uhrzeit offen')
            if at != r.get('at'): print('VERSCHOBEN:', txt)
            if (dt and n < dt and d <= end) or (not dt and n.date() < d <= end): print('TERMIN:', txt)
if __name__ == '__main__': main()
