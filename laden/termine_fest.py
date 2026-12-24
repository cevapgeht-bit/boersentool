"""Von Hand belegte Termine: Kürzel|Art|Datum|Titel|Status|Quelle|Link. Status b = vom Unternehmen genannt, v = dort als vorläufig oder uneinheitlich bezeichnet.
Nur eintragen, was die Quelle nennt. Stand der Prüfung: 2026-12-22."""
STAND = '2026-12-22'
F = '''SAP|hv|2027-05-06|Hauptversammlung|v|SAP|https://www.sap.com/investors/de/financial-documents-and-events/events.html
SAP|zahlen|2027-07-21|Zahlen zum 2. Quartal 2027|b|SAP|https://www.sap.com/investors/de/financial-documents-and-events/events.html
SIE|hv|2027-02-11|Hauptversammlung|b|Siemens|https://press.siemens.com/global/en/pressrelease/siemens-issues-invitation-2027-annual-shareholders-meeting
SIE|zahlen|2027-02-11|Zahlen zum 1. Quartal 2026/27|b|Siemens|https://www.siemens.com/en-us/company/investor-relations/financial-calendar/
SIE|zahlen|2027-05-13|Zahlen zum 2. Quartal 2026/27|b|Siemens|https://www.siemens.com/en-us/company/investor-relations/financial-calendar/
SIE|zahlen|2027-08-05|Zahlen zum 3. Quartal 2026/27|b|Siemens|https://www.siemens.com/en-us/company/investor-relations/financial-calendar/
SIE|zahlen|2027-11-11|Zahlen zum 4. Quartal 2026/27|b|Siemens|https://www.siemens.com/en-us/company/investor-relations/financial-calendar/
ALV|hv|2027-05-05|Hauptversammlung (virtuell)|b|Allianz|https://www.allianz.com/de/investor_relations/konferenzen-praesentationen/finanzkalender.html
ALV|zahlen|2027-05-13|Zahlen zum 1. Quartal 2027|b|Allianz|https://www.allianz.com/de/investor_relations/konferenzen-praesentationen/finanzkalender.html
ALV|zahlen|2027-08-06|Halbjahresbericht 2027|b|Allianz|https://www.allianz.com/de/investor_relations/konferenzen-praesentationen/finanzkalender.html
ALV|zahlen|2027-11-11|Zahlen zum 3. Quartal 2027|b|Allianz|https://www.allianz.com/de/investor_relations/konferenzen-praesentationen/finanzkalender.html
HNR1|hv|2027-05-04|Hauptversammlung|b|Hannover Rück|https://www.hannover-re.com/de/investoren/hauptversammlung/
HNR1|zahlen|2027-05-11|Zahlen zum 1. Quartal 2027|b|Hannover Rück|https://www.hannover-re.com/de/investoren/events-und-praesentationen/
HNR1|zahlen|2027-08-11|Halbjahresbericht 2027|b|Hannover Rück|https://www.hannover-re.com/de/investoren/events-und-praesentationen/
MUV2|hv|2027-04-29|Hauptversammlung|b|Munich Re|https://www.munichre.com/de/unternehmen/investoren/terminkalender.hsb.html
MUV2|zahlen|2027-05-12|Zahlen zum 1. Quartal 2027|b|Munich Re|https://www.munichre.com/de/unternehmen/investoren/terminkalender.hsb.html
MUV2|zahlen|2027-08-10|Halbjahresbericht 2027|b|Munich Re|https://www.munichre.com/de/unternehmen/investoren/terminkalender.hsb.html
DTE|zahlen|2027-02-25|Geschäftsbericht 2026|v|Deutsche Telekom|https://www.telekom.com/en/investor-relations/financial-calendar
DTE|hv|2027-04-14|Hauptversammlung|v|Deutsche Telekom|https://www.telekom.com/en/investor-relations/financial-calendar
DTE|zahlen|2027-05-12|Zahlen zum 1. Quartal 2027|v|Deutsche Telekom|https://www.telekom.com/en/investor-relations/financial-calendar
DTE|zahlen|2027-08-05|Zahlen zum 2. Quartal 2027|v|Deutsche Telekom|https://www.telekom.com/en/investor-relations/financial-calendar
DTE|zahlen|2027-11-11|Zahlen zum 3. Quartal 2027|v|Deutsche Telekom|https://www.telekom.com/en/investor-relations/financial-calendar
DHL|hv|2027-05-12|Hauptversammlung|b|DHL Group|https://group.dhl.com/de/presse/veranstaltungen.html
BAS|zahlen|2027-02-26|BASF-Bericht 2026|b|BASF|https://report.basf.com/2025/en/overviews/financial-calendar.html
BAS|hv|2027-04-29|Hauptversammlung|b|BASF|https://report.basf.com/2025/en/overviews/financial-calendar.html
BAS|zahlen|2027-04-29|Zahlen zum 1. Quartal 2027|b|BASF|https://report.basf.com/2025/en/overviews/financial-calendar.html
BAS|zahlen|2027-07-30|Halbjahresbericht 2027|b|BASF|https://report.basf.com/2025/en/overviews/financial-calendar.html
BAYN|zahlen|2027-02-24|Geschäftsbericht 2026|b|Bayer|https://reports.bayer.com/half-year-financial-report-q2-2026/en/additional-information/financial-calendar.html
BAYN|hv|2027-04-30|Hauptversammlung|b|Bayer|https://reports.bayer.com/half-year-financial-report-q2-2026/en/additional-information/financial-calendar.html
BAYN|zahlen|2027-05-11|Zahlen zum 1. Quartal 2027|b|Bayer|https://reports.bayer.com/half-year-financial-report-q2-2026/en/additional-information/financial-calendar.html
MBG|hv|2027-04-15|Hauptversammlung (virtuell)|b|Mercedes-Benz|https://group.mercedes-benz.com/investors/events/
MBG|zahlen|2027-04-29|Zahlen zum 1. Quartal 2027|b|Mercedes-Benz|https://group.mercedes-benz.com/investors/events/
MBG|zahlen|2027-07-28|Zahlen zum 2. Quartal 2027|b|Mercedes-Benz|https://group.mercedes-benz.com/investors/events/
MBG|zahlen|2027-10-28|Zahlen zum 3. Quartal 2027|b|Mercedes-Benz|https://group.mercedes-benz.com/investors/events/
BMW|hv|2027-05-12|Hauptversammlung|v|BMW Group|https://www.bmwgroup.com/de/investor-relations/hauptversammlungen.html
BMW|div|2027-05-13|Ex-Dividende|v|BMW Group|https://www.bmwgroup.com/de/investor-relations/aktie.html
VOW3|zahlen|2027-03-09|Jahreszahlen 2026|b|Volkswagen|https://www.volkswagen-group.com/en/events
VOW3|zahlen|2027-04-29|Zahlen zum 1. Quartal 2027|b|Volkswagen|https://www.volkswagen-group.com/en/events
VOW3|hv|2027-06-11|Hauptversammlung|b|Volkswagen|https://www.volkswagen-group.com/en/events
VOW3|zahlen|2027-07-23|Halbjahresbericht 2027|b|Volkswagen|https://www.volkswagen-group.com/en/events
VOW3|zahlen|2027-10-28|Zahlen zum 3. Quartal 2027|b|Volkswagen|https://www.volkswagen-group.com/en/events
BEI|zahlen|2027-03-01|Jahreszahlen 2026|b|Beiersdorf|https://www.beiersdorf.de/investor-relations/finanzberichte/finanzkalender
BEI|zahlen|2027-04-19|Zahlen zum 1. Quartal 2027|b|Beiersdorf|https://www.beiersdorf.de/investor-relations/finanzberichte/finanzkalender
BEI|hv|2027-04-22|Hauptversammlung|b|Beiersdorf|https://www.beiersdorf.de/investor-relations/finanzberichte/finanzkalender
HEN3|hv|2027-04-14|Hauptversammlung|b|Henkel|https://www.henkel.com/investors-and-analysts/annual-general-meeting
HEN3|zahlen|2027-05-05|Zahlen zum 1. Quartal 2027|b|Henkel|https://www.henkel.com/investors-and-analysts/events
RHM|zahlen|2027-03-11|Geschäftsbericht 2026|b|Rheinmetall|https://www.rheinmetall.com/en/investor-relations/calendar-and-events/financial-calendar
RHM|hv|2027-05-11|Hauptversammlung (virtuell), 10:00 Uhr|b|Rheinmetall|https://www.rheinmetall.com/en/events/2027/ir/annual-general-meeting-of-rheinmetall-ag-2027
IFX|hv|2027-02-25|Hauptversammlung, vorgeschlagene Dividende 0,38 €|v|Infineon|https://www.infineon.com/about/investor
DBK|zahlen|2027-04-26|Zahlen zum 1. Quartal 2027|b|Deutsche Bank|https://investor-relations.db.com/reports-and-events/financial-calendar
DBK|hv|2027-05-20|Hauptversammlung|b|Deutsche Bank|https://investor-relations.db.com/reports-and-events/financial-calendar
DBK|zahlen|2027-07-26|Zahlen zum 2. Quartal 2027|b|Deutsche Bank|https://investor-relations.db.com/reports-and-events/financial-calendar
DBK|zahlen|2027-10-25|Zahlen zum 3. Quartal 2027|b|Deutsche Bank|https://investor-relations.db.com/reports-and-events/financial-calendar
CBK|hv|2027-02-04|Außerordentliche Hauptversammlung (virtuell)|b|Commerzbank|https://www.commerzbank.de/konzern/newsroom/pressemitteilungen/zulassung-ausserordentliche-hv.html
CBK|zahlen|2027-02-11|Jahreszahlen 2026|b|Commerzbank|https://investor-relations.commerzbank.com/de/financial-calendar
CBK|zahlen|2027-05-05|Zahlen zum 1. Quartal 2027|b|Commerzbank|https://investor-relations.commerzbank.com/de/financial-calendar
CBK|hv|2027-05-19|Hauptversammlung|b|Commerzbank|https://investor-relations.commerzbank.com/de/financial-calendar
CBK|zahlen|2027-08-04|Zahlen zum 2. Quartal 2027|b|Commerzbank|https://investor-relations.commerzbank.com/de/financial-calendar
CBK|zahlen|2027-11-04|Zahlen zum 3. Quartal 2027|b|Commerzbank|https://investor-relations.commerzbank.com/de/financial-calendar
RWE|hv|2027-04-29|Hauptversammlung|b|RWE|https://www.rwe.com/investor-relations/finanzkalender-und-veroeffentlichungen/
VNA|zahlen|2027-02-18|Vorläufige Jahreszahlen 2026|b|Vonovia|https://report.vonovia.com/2026/q3/en/financial-calendar-and-contact
VNA|zahlen|2027-04-30|Zahlen zum 1. Quartal 2027|b|Vonovia|https://report.vonovia.com/2026/q3/en/financial-calendar-and-contact
VNA|hv|2027-06-02|Hauptversammlung|b|Vonovia|https://report.vonovia.com/2026/q3/en/financial-calendar-and-contact
VNA|zahlen|2027-07-30|Halbjahresbericht 2027|b|Vonovia|https://report.vonovia.com/2026/q3/en/financial-calendar-and-contact
VNA|zahlen|2027-11-04|Zahlen zum 3. Quartal 2027|b|Vonovia|https://report.vonovia.com/2026/q3/en/financial-calendar-and-contact
AIR|zahlen|2027-02-18|Jahreszahlen 2026|b|Airbus|https://www.airbus.com/en/investors/upcoming-events-presentations
ASML|div|2027-02-08|Ex-Dividende (Zwischendividende)|v|ASML|https://investor.asml.com/investor-resources/capital-return-and-financing
ASML|hv|2027-04-29|Hauptversammlung|b|ASML|https://investor.asml.com/
ASML|div|2027-05-03|Ex-Dividende (Schlussdividende 2026)|v|ASML|https://investor.asml.com/investor-resources/capital-return-and-financing
ASML|div|2027-08-02|Ex-Dividende (Zwischendividende)|v|ASML|https://investor.asml.com/investor-resources/capital-return-and-financing
ASML|div|2027-11-02|Ex-Dividende (Zwischendividende)|v|ASML|https://investor.asml.com/investor-resources/capital-return-and-financing
MC|hv|2027-04-22|Hauptversammlung (LVMH nennt an anderer Stelle den 21.04.)|v|LVMH|https://www.lvmh.com/en/financial-calendar
MSFT|div|2027-02-18|Ex-Dividende, 0,98 $ je Aktie|b|Microsoft|https://news.microsoft.com/source/2026/12/02/microsoft-announces-quarterly-dividend-30/
JPM|div|2027-01-06|Dividendenstichtag, 1,65 $ je Aktie|b|JPMorgan Chase|https://www.jpmorganchase.com/ir/news/2026/jpmc-declares-common-stock-dividend-12-08
PFE|div|2027-01-22|Dividendenstichtag, 0,43 $ je Aktie|b|Pfizer|https://www.pfizer.com/news/press-release/press-release-detail/pfizer-declares-first-quarter-2027-dividend
DIS|div|2027-06-11|Dividendenstichtag, 1,00 $ je Aktie|b|Walt Disney|https://s206.q4cdn.com/979796730/files/doc_news/The-Walt-Disney-Company-Declares-Cash-Dividend-of-2-00-Per-Share-2026.pdf'''
# Zinsentscheide: Uhrzeit immer in der Ortszeit der Notenbank, die Umrechnung samt Sommerzeit macht das Skript
EZB = '2027-02-04 2027-03-18 2027-04-29 2027-06-10 2027-07-22 2027-09-09 2027-10-28 2027-12-16'.split()
FED = '2027-01-27 2027-03-17 2027-04-28 2027-06-09 2027-07-28 2027-09-15 2027-11-17'.split()
BANK = [('EZB', 'EU', 'Europe/Berlin', '14:15', EZB, 'EZB-Zinsentscheid', 'Pressekonferenz um 14:45 Uhr Frankfurter Zeit', 'EZB', 'https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html'),
        ('FED', 'US', 'America/New_York', '14:00', FED, 'Fed-Zinsentscheid', 'Pressekonferenz um 14:30 Uhr New Yorker Zeit', 'Federal Reserve', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm')]

# US-Statistikamt BLS, 8:30 Uhr New York: Monat der Daten|Tag. Die Seite lehnt automatische Abrufe ab, daher von Hand (Kalender vom 09.11.2026)
BLS = {'VPI': ('https://www.bls.gov/schedule/news_release/cpi.htm', 'Dec 2027-01-13|Jan 2027-02-11|Feb 2027-03-10|Mar 2027-04-13|Apr 2027-05-12|May 2027-06-10|Jun 2027-07-14|Jul 2027-08-11|Aug 2027-09-14|Sep 2027-10-14|Oct 2027-11-10|Nov 2027-12-10'),
       'JOBS': ('https://www.bls.gov/schedule/news_release/empsit.htm', 'Dec 2027-01-08|Jan 2027-02-05|Feb 2027-03-05|Mar 2027-04-02|Apr 2027-05-07|May 2027-06-04|Jun 2027-07-02|Jul 2027-08-06|Aug 2027-09-03|Sep 2027-10-08|Oct 2027-11-05|Nov 2027-12-03')}
