// Terminkalender: Zeitpunkte liegen als UTC vor und werden erst hier in die gewählte Zeitzone umgerechnet
const Termine = h => {
  const { $, C, ui, esc, day, model, docs, put, del, toast } = h, LS = 'boersentool-zeitzone';
  let data = null, info = null, far = 0;
  const st = ui.tk = { k: 'Alle', imp: 0, mine: 0, c: '', q: '', past: 0, n: 15, tz: 'Europe/Berlin', ...ui.tk };
  try { st.tz = localStorage.getItem(LS) || st.tz; new Intl.DateTimeFormat('de', { timeZone: st.tz }); } catch { st.tz = 'Europe/Berlin'; }
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const ZN = { 'Europe/Berlin': 'Deutschland', 'Europe/London': 'London', 'America/New_York': 'New York', 'Asia/Tokyo': 'Tokio', 'Asia/Shanghai': 'Peking', 'Europe/Zurich': 'Zürich', UTC: 'UTC' };
  const LAND = { US: 'USA', EU: 'Eurozone', DE: 'Deutschland', GB: 'Großbritannien', JP: 'Japan', CN: 'China', CH: 'Schweiz' };
  const zn = z => ZN[z] || z.split('/').pop().replace(/_/g, ' ');
  const fD = {}, fT = {};
  const dOf = (t, z) => (fD[z] ||= new Intl.DateTimeFormat('sv-SE', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' })).format(t * 1000);
  const tOf = (t, z) => (fT[z] ||= new Intl.DateTimeFormat('de-DE', { timeZone: z, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })).format(t * 1000);
  const abbr = z => new Intl.DateTimeFormat('de-DE', { timeZone: z, timeZoneName: 'short' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName').value;
  const date = (e, z = st.tz) => e.d || dOf(e.t, z), now = () => Date.now() / 1000;
  const past = e => e.t ? e.t < now() : e.d < dOf(now(), 'Europe/Berlin');
  const wd = d => new Date(d + 'T12:00Z').toLocaleDateString('de-DE', { weekday: 'long', timeZone: 'UTC' });
  const gap = d => Math.round((Date.parse(d) - Date.parse(dOf(now(), st.tz))) / 864e5);
  const rel = d => { const n = gap(d); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === -1 ? 'Gestern' : n > 1 ? `In ${n} Tagen` : `Vor ${-n} Tagen`; };
  const who = e => e.sym ? (model().T[e.sym]?.name || e.sym).split(',')[0] : LAND[e.c];
  const rid = e => 'r-' + e.id.replace(/\W/g, '_').slice(0, 58), rem = e => docs()[rid(e)], at = e => e.t || e.d;
  const link = (l, n) => /^https:\/\//.test(l) ? `<a href="${esc(l)}" target="_blank" rel="noopener">${esc(n)}</a>` : esc(n);
  const vals = e => [...(e.v || []).map(([l, a, p, u, f]) => `<span>${esc(l)} ${a != null ? `<b>${esc(a + u)}</b>` : ''}${f != null ? ` <span class="fc">Prognose ${esc(f + u)}</span>` : ''}${p != null ? ` <span class="dim">${a != null ? 'zuvor' : 'zuletzt'} ${esc(p + u)}</span>` : ''}</span>`), e.e && !e.v?.length ? `<span>Erwarteter Gewinn je Aktie ${esc(e.e)}</span>` : ''].filter(Boolean).join('');
  // Feste Textbausteine, keine KI: was der Wert bedeutet und wie er im Vergleich ausfiel
  const grp = e => e.id.split('-')[0].replace(/^(VPI|PPI|BIP|VERTR|MICH|IND|PMI)S$/, '$1');
  const WHY = { ZINS: 'Der Leitzins bestimmt mit, wie teuer Kredite sind und wie viel Zinsen Erspartes bringt.', VPI: 'Zeigt, wie stark die Preise im Alltag gestiegen sind. Hohe Werte sprechen eher für höhere Zinsen.', PCE: 'Das Preismaß, auf das die US-Notenbank besonders achtet.', PPI: 'Zeigt, wie sich Preise für Hersteller ändern. Oft kommt das später bei den Verbrauchern an.', BIP: 'Misst, wie stark die Wirtschaft gewachsen oder geschrumpft ist.', JOBS: 'Zeigt, wie viele Stellen in den USA dazugekommen oder weggefallen sind.', ALQ: 'Zeigt, welcher Anteil der Menschen Arbeit sucht, aber keine hat.', ISM: 'Umfrage bei Firmen. Über 50 heißt Wachstum, unter 50 Rückgang.', ZEW: 'Umfrage unter Finanzfachleuten zur Lage in den nächsten sechs Monaten.' };
  WHY.VPIV = WHY.VPIF = WHY.VPI; WHY.ISMD = WHY.PMI = WHY.ISM;
  const nu = x => x == null || x === '' ? null : +String(x).replace(/\.(?=\d{3})/g, '').replace(',', '.');
  function verdict(e) {
    const x = e.v?.find(y => y[1] != null && y[4] != null) || e.v?.[0]; if (!x || x[1] == null) return ''; const [l, A, P, u, F] = x, a = nu(A), p = nu(P), f = nu(F), g = grp(e), price = /^(VPI|PCE|PPI)/.test(g);
    if (g === 'ZINS' && p != null && f == null) return a > p ? `Der Leitzins wurde angehoben, von ${P + u} auf ${A + u}.` : a < p ? `Der Leitzins wurde gesenkt, von ${P + u} auf ${A + u}.` : `Der Leitzins blieb bei ${A + u}.`;
    if (f != null) return a === f ? `Keine Überraschung${x === e.v[0] ? '' : ' bei „' + l + '“'}: ${A + u}, genau wie erwartet.` : `Überraschung${x === e.v[0] ? '' : ' bei „' + l + '“'}: ${A + u} statt erwarteter ${F + u}.${price ? a > f ? ' Die Preise stiegen stärker als gedacht.' : ' Die Preise stiegen schwächer als gedacht.' : a > f ? ' Der Wert ist höher als gedacht.' : ' Der Wert ist niedriger als gedacht.'}`;
    return p == null ? '' : a === p ? `Unverändert bei ${A + u}.` : `${a > p ? 'Höher' : 'Niedriger'} als zuletzt: ${A + u} nach ${P + u}.`;
  }
  const left = t => { const s = Math.max(0, t - now()), d = Math.floor(s / 86400), h_ = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), n = (x, a, b) => `${x} ${x === 1 ? a : b}`; return s <= 0 ? 'Jetzt' : 'Noch ' + (d ? n(d, 'Tag', 'Tage') + ', ' + n(h_, 'Stunde', 'Stunden') : h_ ? n(h_, 'Stunde', 'Stunden') + ', ' + n(m, 'Minute', 'Minuten') : n(Math.max(1, m), 'Minute', 'Minuten')); };
  const cd = t => `<span data-cd="${t}">${left(t)}</span>`;
  setInterval(() => { for (const x of document.querySelectorAll('[data-cd]')) x.textContent = left(+x.dataset.cd); }, 15000);
  const time = e => e.t ? `<b>${tOf(e.t, st.tz)}</b>${tOf(e.t, e.z) !== tOf(e.t, st.tz) ? `<span class="dim">${tOf(e.t, e.z)} ${zn(e.z)}</span>` : ''}` : `<span class="dim">Uhrzeit offen</span>`;
  const row = (e, o = {}) => `<li class="ev${e.w ? ' imp1' : ''}"><div class="et">${o.date ? `<b>${day(date(e))}</b>` : ''}${o.date && !e.t ? '' : time(e)}</div><div class="eb"><div class="eh">${o.sym ? '' : e.sym ? `<button class="tag" data-a="open" data-v="${esc(e.sym)}">${esc(who(e))}</button> ` : `<span class="land">${esc(who(e))}</span> `}<span>${esc(e.h)}</span></div>${vals(e) ? `<div class="evv">${vals(e)}</div>` : ''}${verdict(e) ? `<div class="vd">${esc(verdict(e).replace(/\.\./g, '.'))}</div>` : ''}${WHY[grp(e)] ? `<div class="why">${WHY[grp(e)]}</div>` : ''}<div class="dim">${e.t && !past(e) && e.w && e.t < now() + 7 * 86400 ? cd(e.t) + '. ' : ''}${e.n ? esc(e.n) + '. ' : ''}${e.s === 'v' ? 'Vorläufig. ' : ''}Quelle: ${link(e.l, e.q)}${e.o ? `, Herausgeber: ${link(e.o[1], e.o[0])}` : ''}${e.pq ? `, Prognose: ${link(e.pq[1], e.pq[0])}` : ''}</div></div>${past(e) ? '' : `<div class="ea"><button class="t" data-a="evrem" data-v="${esc(e.id)}" aria-pressed="${!!rem(e)}">${rem(e) ? 'Erinnerung an' : 'Erinnern'}</button><button class="t" data-a="evics" data-v="${esc(e.id)}">In Kalender</button></div>`}</li>`;
  const KS = ['Alle', 'EZB und Fed', 'Erinnerungen', 'Notenbank', 'Inflation', 'Konjunktur', 'Arbeitsmarkt', 'Quartalszahlen', 'Hauptversammlung', 'Dividende'], KL = { Notenbank: 'Notenbanken', Hauptversammlung: 'Hauptversammlungen', Dividende: 'Dividenden' };
  const html = () => `<section><h2>Wirtschafts- und Terminkalender</h2><div class="row">${h.seg('evk', KS.map(k => [k, KL[k] || k]), st.k)}</div><div class="f"><label>Suchen<input id="t-q" type="search" value="${esc(st.q)}" placeholder="Titel, Kürzel oder Stichwort"></label><label>Land<select id="t-c"><option value="">Alle Länder</option>${Object.entries(LAND).map(([k, n]) => `<option value="${k}" ${k === st.c ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label>Zeitzone<select id="t-tz">${[...new Set(['Europe/Berlin', here, 'Europe/London', 'America/New_York', 'Asia/Tokyo', 'UTC', st.tz])].map(z => `<option value="${esc(z)}" ${z === st.tz ? 'selected' : ''}>${esc(zn(z))}${z === here && z !== 'Europe/Berlin' ? ' (dieses Gerät)' : ''}</option>`).join('')}</select></label></div><div class="ckr"><label class="ck"><input type="checkbox" id="t-imp" ${st.imp ? 'checked' : ''}>Nur hohe Bedeutung</label><label class="ck"><input type="checkbox" id="t-mine" ${st.mine ? 'checked' : ''}>Nur Depot und Favoriten</label><label class="ck"><input type="checkbox" id="t-past" ${st.past ? 'checked' : ''}>Letzte 7 Tage zeigen</label></div><div id="tl"></div></section>`;
  function refresh() {
    const el = $('tl'); if (!el) return; if (!data) { el.innerHTML = `<p>${far ? 'Die Termine konnten nicht geladen werden. Bitte die Seite neu öffnen.' : 'Termine werden geladen.'}</p>`; return; }
    const m = model(), mine = new Set([...m.hold.map(x => x.sym), ...m.wl.map(x => x.sym)]), q = st.q.trim().toLowerCase();
    const hit = e => (st.k === 'Alle' || (st.k === 'EZB und Fed' ? e.k === 'Notenbank' && (e.c === 'EU' || e.c === 'US') : st.k === 'Erinnerungen' ? rem(e) : e.k === st.k)) && (!st.imp || e.w) && (!st.mine || mine.has(e.sym)) && (!st.c || e.c === st.c) && (!q || [e.h, who(e), e.sym, e.k, e.q, m.T[e.sym]?.isin].join(' ').toLowerCase().includes(q));
    const sort = (a, b) => date(a) < date(b) ? -1 : date(a) > date(b) ? 1 : (a.t || 0) - (b.t || 0);
    const all = data.filter(hit).sort(sort), next = all.filter(e => !past(e)), list = st.past ? all : all.filter(e => date(e) >= dOf(now(), st.tz)), plain = st.k === 'Alle' && !q && !st.c && !st.mine;
    const top = plain ? [['ZINS', 'EU'], ['ZINS', 'US'], ['VPI', 'US'], ['JOBS', 'US']].map(([g, c]) => next.find(e => e.t && e.c === c && grp(e) === g)).filter(Boolean).sort(sort) : [], moved = data.filter(e => rem(e) && rem(e).at !== at(e)); let d0 = '';
    el.innerHTML = `<p class="dim">${next.length} kommende Termine. Zeiten für ${esc(zn(st.tz))} (${esc(abbr(st.tz))}), Sommerzeit wird je Datum berücksichtigt. Stand ${tOf(info.t, st.tz)} Uhr am ${day(dOf(info.t, st.tz))}.</p>`
      + moved.map(e => `<p class="warn">Termin verschoben: ${esc(who(e))}, ${esc(e.h)}. Neu: ${day(date(e))}${e.t ? ', ' + tOf(e.t, st.tz) + ' Uhr' : ''}. <button class="t" data-a="evok" data-v="${esc(e.id)}">Verstanden</button></p>`).join('')
      + (top.length ? `<div class="next">${top.map(e => `<div><span class="dim">${esc(who(e))}, ${esc(e.h)}</span><b>${cd(e.t)}</b><span class="dim">${day(date(e))}, ${tOf(e.t, st.tz)} Uhr</span></div>`).join('')}</div>` : '')
      + (list.length ? `<ul class="evs">${list.slice(0, st.n).map(e => { const d = date(e), hd = d !== d0; d0 = d; return (hd ? `<li class="dayh"><h3>${wd(d)}, ${day(d)} <span class="dim">${rel(d)}</span></h3></li>` : '') + row(e); }).join('')}</ul>${list.length > st.n ? '<button data-a="evmore">Mehr anzeigen</button>' : ''}` : `<p>${st.k === 'Erinnerungen' ? 'Noch keine Erinnerungen. Tippe bei einem Termin auf „Erinnern“.' : 'Keine passenden Termine.'}</p>`)
      + `<p class="dim" style="margin-top:14px">Zinsentscheide von EZB und Fed sowie US-Daten stehen fürs ganze Jahr, die übrigen Wirtschaftsdaten zurzeit bis ${day(info.bis)}. Spätere Termine kommen dazu, sobald sie feststehen. Hauptversammlungen und Dividenden stammen aus den Finanzkalendern der Unternehmen, geprüft am ${day(info.stand)}. Prognosen stehen nur dort, wo eine Quelle sie nennt. „Uhrzeit offen“ heißt: Die Quelle nennt keine belegte Uhrzeit.</p>`;
  }
  // Welche Länder bewegen Indizes, Währungen und Rohstoffe
  const REL = { DAX: 'DE,EU', MDAX: 'DE,EU', SX5E: 'EU,DE', SPX: 'US', NDX: 'US', DJI: 'US', VIX: 'US', FTSE: 'GB', N225: 'JP', GOLD: 'US', SILBER: 'US', BRENT: 'US', WTI: 'US', KUPFER: 'CN,US', EURUSD: 'EU,US', GBPUSD: 'GB,US', USDJPY: 'US,JP', EURJPY: 'EU,JP', EURGBP: 'EU,GB', EURCHF: 'EU,CH' };
  function forSym(s) {
    if (!data) return ''; const c = (REL[s] || '').split(','), a = data.filter(e => !past(e) && (e.sym === s || c.includes(e.c) && e.w)).sort((x, y) => date(x) < date(y) ? -1 : 1).slice(0, 4);
    return a.length ? `<h3>Nächste Termine</h3><ul class="evs">${a.map(e => row(e, { date: 1, sym: e.sym === s })).join('')}</ul>` : model().T[s]?.cat === 'Aktien' ? '<h3>Nächste Termine</h3><p class="dim">Noch kein Termin bekannt.</p>' : '';
  }
  const ics = e => {
    const x = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n'), z = t => new Date(t * 1000).toISOString().replace(/[-:]|\.\d+/g, ''), n = e.d && new Date(Date.parse(e.d) + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
    const fold = l => { const o = []; let c = '', b = 0; for (const ch of l) { const k = new TextEncoder().encode(ch).length; if (b + k > 73) { o.push(c); c = ' '; b = 1; } c += ch; b += k; } return [...o, c].join('\r\n'); };
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Boersentool//DE', 'BEGIN:VEVENT', 'UID:' + e.id + '@boersentool', 'DTSTAMP:' + z(now()), ...(e.t ? ['DTSTART:' + z(e.t), 'DTEND:' + z(e.t + 1800)] : ['DTSTART;VALUE=DATE:' + e.d.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + n]), 'SUMMARY:' + x(who(e) + ': ' + e.h), 'DESCRIPTION:' + x((e.s === 'v' ? 'Vorläufig. ' : '') + 'Quelle: ' + e.q + ' ' + e.l), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + x(e.h), 'TRIGGER:' + (e.t ? '-PT30M' : '-PT15H'), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
  };
  const by = id => data.find(e => e.id === id), doc = e => ({ k: 'r', id: e.id, h: (who(e) + ': ' + e.h).slice(0, 140), at: at(e) });
  const act = {
    evk: v => { st.k = v; st.n = 15; h.show(); }, evmore: () => { st.n += 30; refresh(); }, evok: v => put(rid(by(v)), doc(by(v))),
    evrem(v) { const e = by(v); if (ui.mode !== 'own') return toast('Erinnerungen gibt es nur im eigenen Depot. Oben auf „Eigenes Depot starten“ tippen.'); if (rem(e)) return del(rid(e), 'Erinnerung entfernt.'); put(rid(e), doc(e)); toast('Erinnerung gesetzt.'); },
    async evics(v) { const e = by(v), d = window.claude?.use && await claude.use('downloads'); if (!d) return toast('Der Export geht nur in der Claude-App oder auf claude.ai.'); try { await d.save({ filename: 'termin-' + date(e, 'Europe/Berlin') + '.ics', data: ics(e) }); } catch { toast('Der Termin wurde nicht gespeichert.'); } }
  };
  const input = e => { const id = e.target.id, k = { 't-q': 'q', 't-c': 'c', 't-tz': 'tz', 't-mine': 'mine', 't-imp': 'imp', 't-past': 'past' }[id]; if (!k) return; st[k] = e.target.type === 'checkbox' ? +e.target.checked : e.target.value; st.n = 15; if (k === 'tz') try { localStorage.setItem(LS, st.tz); } catch { } refresh(); };
  fetch('termine.json').then(r => r.json()).then(j => { data = j.items; info = j; }).catch(() => { far = 1; }).then(() => h.ready() && ['termine', 'markt'].includes(ui.view) && h.part());
  return { verdict, left, html, refresh, forSym, act, input, ics, by: id => by(id) };
};
