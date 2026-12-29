# Architectuur

| Module | Verantwoordelijkheid |
| --- | --- |
| `src/data/` | Spelwaarden, componenttypen, recepten, raketgeneraties, technologie, faciliteitscatalogus, vluchtfasen en grafische presets. |
| `src/systems/operations.js` | Hoofdklok, evenementgrenzen, faciliteitsaankopen, lanceeropdrachten en missieafwikkeling. |
| `src/systems/production.js` | Voorraadreserveringen, fabrieks- en assemblagewachtrijen, opslag, annuleringen en functionele transporten. |
| `src/systems/contracts.js` | Reproduceerbare aanbiedingen, beschikbaarheid per jaar en technologie, payloadcontrole, voorschotten en deadlines. |
| `src/systems/economy.js` | Kasboek, maandgrenzen, personeels- en onderhoudskosten en financiële waarschuwingen. |
| `src/worlds/` | Gulf Range op meterschaal, terrein, wegennet en deterministische organische uitbreidingsposities. |
| `src/rendering/` | Three.js-omgeving, campusmodellen, vrachtwagens, Falcon 9, vlucht, camera en Web Audio-effecten. |
| `src/ui/` | Acht managementpanelen, Settings, snelkoppelingen, tijdelijke notificaties en vluchttelemetrie. |
| `src/saves/` | Eén lokaal slot, JSON import/export, schemaversie 4 en omzetting van oudere saves. |
| `scripts/` | Statische build en lokale HTTP-server voor GitHub Pages-compatibele paden. |

## Simulatie

De zakelijk kalender verwerkt 72 spelminuten per echte seconde op 1×. Fabricage, assemblage, verlopen contracten en maandlasten gebruiken speltijd. Wegtransporten en de lanceersequentie krijgen echte speeltijd zolang de klok loopt. Bij hogere snelheden verwerkt de simulator de vroegste kalender- of animatiegebeurtenis binnen iedere frame en daarna de resterende tijd. Zo wordt vracht pas beschikbaar bij aankomst en wordt elke gepasseerde maandgrens één keer geboekt. Een verborgen tabblad zet de klok in pauze. Laden start ook in pauze.

Elke fabrieksbay maakt één onderdeel tegelijk. De motoren- en constructiefabriek hebben ieder twee startbays. Assemblage heeft één startbay. De gedeelde opslag start met 120 ruimte-eenheden, opgebouwd uit 60 per magazijnbay. Vrije voorraad bewaart een herkomst per onderdeeltype. Een raketorder claimt vrije onderdelen onmiddellijk en reserveert opslag voor het ontbrekende pakket voordat die onderdelen starten. Een eerder geplaatst werkitem krijgt voorrang zodra de vereiste opslag en capaciteit beschikbaar zijn. Al geboekte pakketten kunnen doorwerken wanneer een losse order op vrije opslag wacht. Bij annuleren worden ongestarte onderdelen en ongebruikte assemblage terugbetaald. Gestarte componenten komen bij voltooiing vrij, en componenten onderweg worden bij aankomst vrije voorraad.

Assemblage vereist ieder onderdeel uit het recept op de assemblagelocatie, een vrije bay en een beschikbare vlootpositie. De startcapaciteit is twee raketten inclusief assemblageboekingen en één afzonderlijke HIF-integratiepositie. Aankomst bij HIF maakt een voertuig lanceerklaar. HIF-uitbreidingen verhogen beide capaciteiten. De launch boekt kosten en wijst contract en raket in één actie toe. Na satellietvrijgave verwijdert de operatie de verbruikte raket uit de vloot en maakt ze het pad vrij. De contractstatus en missievoortgang worden samen met het kasboek bewaard.

## Wereld, vlucht en opslag

De regio- en campusindeling blijft gebaseerd op de start-SVG en v0.3a.1. Wegen volgen de gerenderde terreindriehoeken. Het netwerk is toegankelijk via `roadNetwork(expansions)`. De cargorenderer loopt de verbonden wegsegmenten tussen de bestaande laadhoven af. De gekochte faciliteits-ID's worden in aankoopvolgorde opgeslagen en brengen bij laden de fysieke aanbouwen, interne upgrades en afgescheiden teststanden terug.

De vlucht gebruikt een tijdlijn van 15 seconden voorbereiding en 45 seconden vlucht. De presentatielaag bepaalt baan, camera, telemetrie, motoreffecten, fairings en satelliet uit dezelfde voortgang. De atmosfeer loopt tijdens het volgen over in een procedurele ruimteachtergrond met aardkromming. Elke trackingsessie bewaart positie, kijkrichting, orbitdoel, zoom, standpunt en tijdsversnelling. Het einde van tracking herstelt de camera in één seconde. Een achtergrondmissie heeft geen invloed op de vrije camera.

De save bewaart kalender, kapitaal, kasboek, uitbreidingen, voorraden, orders, actieve vracht, vloot, contracten, generatorstatus en missies. Concurrerende bestemmingen en betaalmomenten worden vanuit deze state afgewikkeld. De migratie van eerdere saves behoudt bestaande kas, betaalde uitbreidingen en lopende operaties. Een reeds betaalde legacy-vlucht volgt de nieuwe tijdlijn en behoudt de oorspronkelijke contractwaarde. Grafische kwaliteit, geluid en trackingvoorkeuren staan in afzonderlijke browseropslag.
