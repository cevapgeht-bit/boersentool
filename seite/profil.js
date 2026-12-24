// Firmenprofil: Jahreszahlen (Millionen in Berichtswährung) und Vergleich mit direkten Konkurrenten
const Profil = (() => {
  const G = [['Autobauer', 'MBG BMW VOW3 P911 TSLA'], ['Nutzfahrzeuge und Zulieferer', 'DTG CON KBX'], ['Große Technologiekonzerne', 'AAPL MSFT GOOGL AMZN META'], ['Software', 'SAP MSFT PLTR ORCL CRM ADBE NEM'], ['Halbleiter', 'NVDA AMD AVGO IFX ASML INTC QCOM MU AIXA'], ['Versicherer', 'ALV MUV2 HNR1 TLX BRK-B'], ['Banken', 'DBK CBK JPM BAC GS'], ['Bezahlen und Finanzplattformen', 'V MA COIN DB1'], ['Pharma', 'BAYN MRK LLY PFE JNJ SAN ABBV'], ['Medizintechnik und Labor', 'SHL FRE FME SRT3 QIA EVT'], ['Versorger', 'EOAN RWE'], ['Luftfahrt und Rüstung', 'AIR RHM MTX HAG BA GE'], ['Industrietechnik', 'SIE ENR G1A KGX CAT NDX1'], ['Medien und Unterhaltung', 'NFLX DIS'], ['Handel', 'AMZN WMT ZAL COST HD'], ['Mode und Sport', 'ADS PUM NKE BOSS MC'], ['Konsummarken', 'KO PEP PG HEN3 BEI OR'], ['Telekommunikation', 'DTE T VZ'], ['Paket und Logistik', 'DHL UPS'], ['Chemie', 'BAS EVK SY1 BNR SDF'], ['Wohnungskonzerne', 'VNA LEG'], ['Öl und Gas', 'XOM CVX COP TTE'], ['Fahrdienste und Lieferdienste', 'UBER LYFT DHER'], ['Luftverkehr und Reisen', 'LHA FRA TUI1'], ['Bau und Baustoffe', 'HOT HEI']].map(([n, s]) => ({ n, s: s.split(' ') }));
  const group = s => G.find(g => g.s.includes(s) && !(s === 'MSFT' && g.n === 'Software'));
  function years(x) {
    const Y = Object.entries(x.y).sort(([a], [b]) => a < b ? -1 : 1);
    return Y.map(([date, v], i) => { const p = Y[i - 1], near = p && Math.abs((Date.parse(date) - Date.parse(p[0])) / 864e5 - 365) < 20 ? p[1] : null;
      return { date, year: date.slice(0, 4), ...v, gr: near && near.r > 0 ? v.r / near.r - 1 : null, m: v.r > 0 ? v.n / v.r : null, q: v.e != null && v.a > 0 ? v.e / v.a : null, div: v.p == null ? null : Math.abs(v.p) }; });
  }
  // Banken und Versicherer weisen keinen Betriebsgewinn aus. Schulden gehören dort zum Geschäft.
  const fin = Y => Y.every(y => y.o == null);
  return { G, group, years, fin };
})();
if (typeof module !== 'undefined') module.exports = Profil;
