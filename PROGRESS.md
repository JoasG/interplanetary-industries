# Projectstatus · v0.4c

Falcon 9 v1.1 komt beschikbaar na de bestaande engineering, vier componentkwalificaties en voertuigintegratie. De vrijgave gebruikt de geslaagde statische tests van beide trappen. Beide generaties delen de bestaande fabrieken, assemblage, opslag, transport en lanceerinfrastructuur. De nieuwe raket is expendable en gebruikt negen Merlin 1D-motoren in een Octaweb. De modellering gebruikt 68,4 m hoogte, een trapnaad rond 45,25 m en een fairing van 5,2 m breed. [NASA-voertuigoverzicht](https://asd.gsfc.nasa.gov/archive/tess/launch.html) · [Milieubeoordeling uit 2013](https://netspublic.grc.nasa.gov/main/Final_Falcon_Launch_EA.pdf#page=22).

## Onderzoek en operaties

- Reliability, Manufacturing Efficiency en Performance delen de bestaande gewogen afdelingscapaciteit. Reliability en Performance vereisen één succesvolle fysieke validatie per cyclus. Analyse volgt automatisch. Bij een mislukking volgen inspectie en zo nodig reparatie of een betaalde vervanger. Manufacturing Efficiency gebruikt alleen engineering. Lopende projecten herhalen hun cyclus tot het budget of potentieel is uitgeput.
- Een projectbudget beperkt toekomstige uitgaven. Engineering gebruikt het toegewezen aandeel van de actieve afdelingstoeslag. Fabricage, validatie en service worden aan het project toegerekend. De maandfactuur boekt de afdelingstoeslag één keer. De vaste overhead bedraagt samen $175.000 per maand, opgenomen in $1,5M vaste bedrijfskosten.
- Nieuwe productie legt de geldende gekwalificeerde revisie en fabricagevoorwaarden vast. Assemblage kan eerder gebouwde, vrijgegeven testhardware gebruiken. Een retrofit behoudt onderdeel-ID, raketserienummer en historische fabricagekosten. Inventory en Fleet tonen de verwachte resultaten vóór bevestiging.
- Vluchtdata verbeteren alleen betrouwbaarheid van relevante componenten en integratiesystemen. De eerste succesvolle testvlucht per generatie gebruikt 45% relatieve faalkansreductie. Een eerdere mislukte testvlucht gebruikt 15%, latere testvluchten en commerciële vluchten 9%. Afgebroken lanceringen geven geen vluchtverbetering. Een speler kan na een waarschuwing commercieel vliegen voordat v1.1 een testvlucht heeft voltooid.
- Archiveren verbergt exclusieve nieuwe productie- en onderzoekskeuzes. Gedeelde technologie, lopend werk, hardware en contracten blijven toegankelijk. Reactiveren kan in R&D → Technology.

## Economie en betrouwbaarheid

Een volledig nieuw v1.1-voertuig kost $30M inclusief assemblage. Een lancering kost $3,5M. Basislaadvermogen is 10.450 kg voor v1.0 en 13.150 kg voor v1.1. De gewogen combinatie van geïnstalleerde revisies brengt v1.1 bij volledige optimalisatie op 14.465 kg.

Nieuwe contracten gebruiken vóór reputatie `$47M + $17M × (massa / 10.450 kg)^1,6 + variatie`. De variatie bedraagt $0–2,4M. De uitkomst wordt afgerond op $10.000 en begrensd op $80M. Voorheen gold `$43M + $1.850 × massa + variatie` met een bovengrens van $65M. Bij gemiddelde variatie levert een aanbod van 1.000 kg nu $48,6M op, 6.000 kg $55,2M, 13.150 kg $72,76M en 14.465 kg $76,8M. De markt blijft ook lichtere missies aanbieden. Geaccepteerde bedragen en voorschotten blijven bewaard.

| V1.1-configuratie met nieuwste revisies | Gesimuleerde missiekans |
| --- | ---: |
| Nieuw gekwalificeerd | 65,25% |
| 12 succesvolle commerciële vluchten, zonder testvlucht of R&D | 89,83% |
| Eerste succesvolle testvlucht | 81,71% |
| Testvlucht en 4 succesvolle componentcycli | 85,13% |
| Testvlucht, 12 commerciële vluchten en 12 componentcycli | 97,01% |
| Testvlucht, 15 commerciële vluchten en 56 componentcycli | 99,51% |

De simulatie gebruikt succesvolle vluchten en de gemiddelde onderzoekswinst. Een componentcyclus verbetert één doeltechnologie. Bestaande raketten houden hun werkelijk geïnstalleerde revisies. Bij vroegtijdig falen leveren alleen de bereikte vluchtfasen gegevens op.

## Opslag en controle

Schemaversie 10 migreert v1–v9. De normale en Developer Mode-saves blijven gescheiden. Het formaat bewaart componentrevisies, projecten en budgetten, tests, retrofits en verwerkt vluchtgebruik. De tests dekken ook een v9-migratie met een bestaande raket, voorraad en een geaccepteerd contract.

De 68 Node-tests en de statische productiebuild slagen. Geïsoleerd Chromium controleerde de Pages-route, de bestaande operaties en de v1.1-rollout, erectie, trapscheiding, cameraterugkeer en opslag. Een terreincontrole bemonstert de voertuigomtrek op beide lanceerroutes. De lokale campagne in [development.test.js](tests/development.test.js) doorloopt de 21 oorspronkelijke kwalificatietests met normale kansen, hergebruikt de vrijgegeven hardware en lanceert v1.1. Vervolgscenario’s oefenen budgetpauzes, gedeelde capaciteit, revisies, retrofits, vluchtdata en de zwaardere markt. De lokale start- en controlecommando’s staan in de [README](README.md).

Oudere projectstatus tot v0.3.1b staat in het [archief](design/archive/PROGRESS_through_031b.md).
