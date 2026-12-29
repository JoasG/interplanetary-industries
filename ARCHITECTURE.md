# Architectuur

## Systeemkaart

Paden in de kolom Broncode beginnen in src/. Kies per wijziging de kleinste relevante testset.

| Wijziging | Broncode | Test onder tests/ |
| --- | --- | --- |
| Kalender en state | core/game-state.js zet de begintoestand op. core/clock.js rekent UTC-datums om. core/simulation.js coördineert gebeurtenissen en pauze. | operations.test.js, saves.test.js |
| Prioriteiten en assemblage | systems/production.js verdeelt capaciteit per fabriek over hoofdorders en rondt fabricage en assemblage af. systems/orders.js beheert offertes, opdrachten, annulering, prioriteitswijziging en prognoses. | operations.test.js |
| Voorraad en vracht | systems/inventory.js bepaalt vrije, gereserveerde en geboekte opslag. systems/logistics.js reserveert voorraad, maakt transporten aan, levert af en bewaakt HIF- en vlootbezetting. rendering/cargo.js tekent de ritten. | operations.test.js, saves.test.js, world.test.js voor routes |
| Raket of onderdeel | data/vehicles.js bevat componenten, recept, fysieke maten, assemblage, technologie en payload. systems/contracts.js bepaalt beschikbaarheid en geschiktheid. rendering/falcon.js bouwt het Falcon-model. | operations.test.js, world.test.js voor 3D |
| Contracten en kas | systems/contracts.js genereert aanbiedingen en verwerkt acceptatie, deadlines en aflevering. systems/economy.js boekt kosten en rapporteert kasstromen. data/scenario.js bevat contract-, tijd- en economische waarden. | operations.test.js |
| Faciliteitsupgrade | data/facilities.js en data/upgrades.js bevatten capaciteit, prijzen, effecten en legacy-waarden. systems/facilities.js geeft offertes en boekt aankopen. worlds/expansion.js bepaalt de plaatsing. ui/facilities-panel.js toont de resultaten. | operations.test.js, world.test.js, saves.test.js |
| Missieregels | systems/missions.js beheert raketreserveringen, integratie, pad- en brandstofwachttijden en voltooiing. data/flight.js bevat de gedeelde vluchttijdlijn. | operations.test.js, developer.test.js, saves.test.js |
| Vlucht, camera en audio | rendering/launch-view.js zet missievoortgang om in modellen en effecten per pad. launch-motion.js bepaalt de baan en stand. earth-view.js beheert de camera, tracking en ruimteovergang. flight-audio.js leest de tijdlijn. | world.test.js en browsertest |
| Gulf Range en graphics | worlds/earth-layout.js bevat de plattegrond en infrastructuur. earth-surface.js levert hoogtes aan plaatsing en weergave. rendering/earth-terrain.js maakt terreinmeshes en begroeiing. spaceport.js en industrial-buildings.js bouwen de campus. data/graphics.js bevat de presets. | world.test.js en browsertest |
| UI en browser | main.js koppelt state, frame, opslag en acties. ui/dashboard.js regelt DOM, navigatie en live waarden. ui/panels.js bevat de overige panelen en telemetrie. ui/production-panel.js en ui/facilities-panel.js bevatten de twee grotere panelen. | Browsertest |
| Opslag | saves/local.js valideert v5 en beheert JSON en slots. saves/legacy.js zet de oudere prototypes om. worlds/expansion.js speelt bouwstappen terug. | saves.test.js en browsertest |
| Developer Mode | systems/developer-options.js bewaart overrides per state. developer-tools.js bevat scenario's en testacties. developer-production.js gebruikt dezelfde afhandeling voor versnelde productie en vracht. ui/developer-panel.js toont de bediening. | developer.test.js en browsertest |

## Samenwerking en eenheden

- State bevat bedrijfsfinanciën, contracten, technologie, faciliteiten, voorraad, orders, transporten, vloot en missies. UI-acties roepen systemen aan. main.js beheert de actieve state en de weergave leest daaruit. Simulatietests werken zonder DOM of WebGL. Plaatsing gebruikt Three.js-curves voor dezelfde wegvorm als de weergave.
- Tijd loopt op 1× met 72 spelminuten per echte seconde. Fabricage, assemblage, integratie, deadlines en maandlasten gebruiken speltijd. Vracht en de 15 + 45 seconden van uitrol tot satellietvrijgave gebruiken verstreken speeltijd zolang de klok loopt. advance verwerkt de vroegste grens, levert vracht af, voltooit missies en verwerkt daarna contracten en productiewerk. Bij laden en bij een verborgen tabblad pauzeert de game.
- De fabriek weegt elke uitvoerbare hoofdorder eenmaal per fabriek. Resterend werk staat in minuten voor één basisbay. Low, Normal en High wegen 1, 2 en 4. Vrijgekomen voorraad kan ongestart werk vervangen. Assemblage heeft alle onderdelen ter plekke, een vrije fysieke bay en een vlootpositie nodig. Bij start ligt de eindtijd vast. Vracht bepaalt wanneer onderdelen of raketten operationeel beschikbaar zijn.
- Launch boekt raket, HIF-voorbereiding, platform, automatische brandstofbeschikbaarheid en kosten. Per missie bewaart de simulator de voortgang. De camera kiest welke actieve missie wordt gevolgd, tijdelijk op 1×, en herstelt het vorige standpunt en tempo bij stoppen. Verborgen tabbladen behouden pauze na terugkeer uit tracking.

## Opslag en testen

- Normale en testwereld gebruiken lokale sleutels interplanetary-industries.save en interplanetary-industries.save.developer, elk met een eigen checkpoint-sleutel. Schemaversie 5 bewaart betaalde bouwstappen in aankoopvolgorde, resterend werk, vracht en operationele planningen. De decoder zet v1–v4 om, bouwt geometrie terug en valideert relaties. Grafische en audio-instellingen staan apart. Developer-overrides blijven per tabblad beschikbaar via sessionStorage en staan buiten de save.
- Gebruik createGame of createTestWorld(id), roep de normale actie aan en gebruik settle voor een directe toestandsupdate of advance(state, seconds) voor tijdsverloop. De [README](README.md) geeft start-, test- en browsercommando's.

## Uitbreiden

- **R&D.** Definieer experimentele componenten en orders met dezelfde werklijnen. Laat testprogramma's capaciteit, voorraad en aankomsten uit de bestaande systemen gebruiken. Koppel kwalificatie, verbruik en testuitkomsten aan de nieuwe programma's zodra hun spelregels vaststaan.
- **Raketgeneraties.** Breid de voertuigcatalogus en de toepassing van technische beschikbaarheid uit. Verbind een nieuw model en vluchtprofiel met de presentatie van het gekozen type. De huidige renderer en aanbiedingsgenerator zijn afgestemd op de bestaande Falcon en één LEO-markt. Test- en hergebruikvoorwaarden horen later bij het voertuig en de betrokken systemen.
- **Locaties.** Houd kalender, kas en technologie op bedrijfsniveau. Lokaliseer capaciteit, voorraad, vracht en plaatsing wanneer Starbase wordt toegevoegd. Gulf Range-plaatsing leeft in worlds/ en de weergave in rendering/. Een toekomstige Mars-wereld kan een eigen plaatsingsmodel en scène krijgen.
