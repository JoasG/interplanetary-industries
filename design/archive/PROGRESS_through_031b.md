# Voortgang

> Historische momentopname van vóór v0.3.1c. Zie het [actuele ontwerp](../../GAME_DESIGN.md) en de [projectstatus](../../PROGRESS.md).

## v0.3.1b · Gameplay & Usability

- Complete raketorders en losse componentorders delen per fabriek alle uitvoerbare capaciteit. Low, Normal en High wegen 1, 2 en 4. De toewijzing kan tijdens productie veranderen. Voorraad krijgt voorrang op nog ongestart werk. Annulering behoudt gestart werk en vracht. Extra assemblagebays vergroten de gelijktijdigheid. Efficiency verlaagt de duur van volgende assemblages.
- Interne efficiency en fysieke uitbreiding zijn afzonderlijke aankopen. De bestaande aanbouwen, teststanden en plaatsingsregels blijven in gebruik. Het tweede platform hergebruikt het bestaande padmodel en de railgeometrie. De [faciliteitscatalogus](../v0.3/archive/FACILITY_PRICES_031b.md) vermeldt alle prijzen en effecten.
- Missies kunnen via Contracts of Missions starten. De simulator reserveert een raket, HIF-plek, pad en automatische brandstofbeschikbaarheid. Integratie duurt 6 speldagen, het pad heeft 12 dagen turnaround en de basisaanvulling duurt 16 dagen. Upgrades verkorten deze tijden en vergroten op onderdelen de gelijktijdigheid. De visuele sequens blijft 15 + 45 seconden. Developer Mode slaat turnaround en aanvulling over.
- Overview linkt naar acties. Contracts toont actieve contracten boven de aanbiedingen en ondersteunt optionele reservering bij het bestellen. Production toont hoofdorders, prioriteit, actuele blokkade en uitklapbare kitdetails. Facilities gebruikt Gulf Range → complex → faciliteit en toont capaciteit voor en na aankoop. Fleet beheert reserveringen. Missions toont planning, voorbereiding, tracking en geschiedenis.
- De eerste vijf vluchtseconden zijn verticaal. De volgende pitch-over volgt de baantangent. De ruimteovergang en clippingcorrecties blijven in gebruik. De tweede trap heeft een gesloten schot, een verzonken Merlin Vacuum-nozzle en een afzonderlijk ontstekingseffect. De countdown gebruikt drie technische audiotonen. De hoorbare motoreffecten lopen via Web Audio.
- Save v5 bewaart resterend productiewerk, hoofdorderprioriteit, raketreserveringen, exacte bouwstappen, efficiency, voorbereiding en cooldowns. Oudere saves behouden kas, aanleg en lopende operaties. Normale en Developer Mode-saves houden afzonderlijke sleutels.

### Controle

- `pnpm test` (38 tests) en `pnpm build` slagen. Daarbij zitten herverdeling, voorraad en annulering, twee gelijktijdige missies, investeringsprijzen en maandlasten, v4-migratie, hervatten tijdens productie, vracht en vlucht, de verticale start en het aansluiten van bouwuitbreidingen.
- De proef vanaf normaal startkapitaal met een geplande pijplijn op 100× kwam na drie lanceringen in het eerste jaar uit op $58,43M. Het kasminimum was $35,52M. De afzonderlijke capaciteitsproef op 20× haalde na aanloop zes lanceringen in jaar twee. De capaciteitsproef had ruim startkapitaal als fixture om de fysieke output te meten.
- Geïsoleerd Chromium op 1440 × 900 en een Pages-projectpad controleerde de acht menu's, directe links, prioriteit, uitklapdetails, upgradeoffertes, drie grafische presets, de twee save­werelden, herladen, de vlucht vanuit tracking, verticale start vanaf het platform, ruimteovergang, separatie, satellietvrijgave, cameraterugkeer, tijdsherstel, eenmalige betaling en wisselen tussen twee gelijktijdige missies. De audioprobe bevestigde drie afteltonen en de opbouw van motorgeluid rond liftoff. Chromium rapporteerde geen JavaScript- of WebGL-fouten. Zie de beelden in `.browser/v031b-*.png`.
- De test draaide op de lokale Chromium-configuratie. Langdurige prestatiebenchmarks, andere browsers en GPU's, en een luistertest voor de geluidsmix vallen buiten de controle.

Lokale beoordeling via [http://127.0.0.1:5187/](http://127.0.0.1:5187/). Er is geen publicatie uitgevoerd. v0.3.1c wacht op feedback.

## v0.3.1a · Developer Tools & Bugfixes

- Verborgen Developer Mode via `?dev=1`, **Ctrl+Shift+D** of **Ctrl+Alt+D**. Het testpaneel bevat zeven onafhankelijke overrides, zeven herhaalbare startscenario's en acties voor kapitaal, productie, transport, aanbiedingen, de actieve missie, faciliteiten en wereldreset. Zie [README.md](../../README.md) voor de bediening.
- Normale en testwerelden hebben gescheiden lokale saves en checkpoints. Opslagformaat v4 en bestaande migraties blijven bruikbaar. Testoverrides blijven per tabblad beschikbaar bij herladen en staan buiten de save. De cooldownoptie heeft een koppelpunt voor een latere operationele cooldown.
- De wegencontrole vond geen begraven asfalt in de bemonsterde startstroken of de zes mogelijke toegangswegen. De rechte strookeinden lieten bij aansluitingen met verschillende richtingen wiggen open. Aansluitvlakken vullen die openingen bij basis- en uitbreidingswegen. Wegen, markeringen, water en terrein gebruiken nu logaritmische diepte voor de kleine hoogteverschillen op grote kijkafstand.
- De verre clipgrens tijdens het volgen kwam van de grafische grondpreset. Bij een schuine volgcamera op circa 2.246 meter modelhoogte viel op Low meer dan de helft van de kustmonsters die binnen het beeldkader lagen achter de oude grens van 4.750 meter. De gevolgde vlucht gebruikt een ruimer dieptebereik. Een geleidelijke overgang vervangt het abrupt verbergen van de grondlaag aan het einde van de overgang naar de ruimte.
- Bij een verborgen tabblad wordt ook de bewaarde tijdsversnelling op pauze gezet. Stoppen met tracking hervat de klok daarna pas op aanwijzing van de speler.

### Controle

- `pnpm test` en `pnpm build`. De 31 Node-tests omvatten de volledige normale productie- en contractcyclus, opslag en reserveringen, uitbreidingen, save-migratie, alle testscenario's, drie voltooide testlanceringen met herladen, terugboeken van een geresette missie en de geometrie van de wegaansluitingen.
- Geïsoleerd Chromium op 1440 × 900 en een Pages-projectpad. Getest zijn de drie grafische presets, betaalde uitbreidingen, handmatig opslaan tijdens productie, autosave tijdens rijdende vracht, twee manieren om Developer Mode te openen, byte-identieke normale saves, scenario's, het handmatig afhandelen van vracht en productie, herladen tijdens vlucht, een volledige vlucht van 60 seconden, volgen van de tweede trap, cameraterugkeer, behoud van pauze na een gesimuleerde tabbladwissel tijdens tracking, één eindbetaling, een volgende lancering en de testwereldreset. Chromium rapporteerde geen JavaScript- of WebGL-fouten. De kustovergang en een uitgebouwd wegknooppunt zijn visueel gecontroleerd met de twee beelden in `.browser/v031a-*.png`.
- Audio is niet beluisterd. Andere browsers, andere GPU's en prestaties over langere sessies zijn niet getest. De lokale beoordeling gaat vooraf aan v0.3.1b.

## v0.3b · Lokale beoordelingsversie

- Complete Falcon 9- en losse componentorders gebruiken dezelfde fabrieksbays en opslag. Raketorders reserveren voorraad, bestellen tekorten en wachten op alle leveringen voordat assemblage begint. Annexen en interne upgrades tellen mee voor de capaciteit.
- Werkelijke vracht rijdt van de fabrieken naar assemblage en van assemblage naar HIF. De transporter erector verzorgt uitrol en oprichting. Rijtijd is vast per route en blijft gelijk op 100×.
- Drie procedurele aanbiedingen, meerdere actieve contracten, LEO-payloadcontrole, 20% bij acceptatie en het restant bij satellietvrijgave. Maandlasten, uitbreidingsprijzen, startkapitaal en kasboek zijn verbonden met de operationele spelstatus.
- De gescripte 60-secondenmissie loopt van uitrol tot satellietvrijgave, met hoogte, snelheid, missieklok en gesynthetiseerd lanceergeluid. Tracking volgt de tweede trap na separatie en herstelt de eerdere camera en tijdsversnelling bij stoppen of voltooien.
- Acht Engelstalige hoofdmenu's, Settings, inklapbaar managementpaneel, cinematografische weergave en tijdelijke meldingen. Save v4 bewaart de volledige operatie in één lokaal slot met migratie, JSON import/export en pauze bij laden en tabbladwissel.

### Spelwaarden

De ontwerpwaarden voor 120 opslagunits, twee raketposities en 10.450 kg LEO-payload gelden als spelwaarden. De startfabrieken hebben twee bays per productiefunctie en de assemblage duurt 60 speldagen per raket. Wegtransport duurt 4 seconden voor fabrieksvracht en 9 seconden voor een complete raket. Een verlopen geaccepteerd contract boekt het voorschot terug zonder extra boete. De bestaande uitbreidingsprijzen en organische plaatsingsregels uit v0.3a.1 gelden. De productieplanning boekt eerst ruimte voor de ontbrekende kit zodat meerdere halve kits de opslag en assemblage niet kunnen blokkeren. De ruimteomgeving zit in een aparte presentatielaag binnen dezelfde Three.js-scène, zodat de baan en het orbitdoel doorlopen tijdens de overgang.

### Controle

- `pnpm test` en `pnpm build`. De 24 Node-tests omvatten de contract-, productie-, transport- en betalingscyclus, parallelle FIFO-orders, bestaande voorraad, volle opslag, onvoldoende kapitaal, annulering, uitbreiding, contractvernieuwing, overgewicht, alle tijdsstanden, maandkosten, save-migratie en herstel tijdens productie, transport en vlucht.
- De kasstroomproef vanaf de echte startpositie kwam na drie lanceringen in het eerste jaar op $65,03M cash uit. Het minimum was $35,52M, met aan het einde nog een raket in assemblage en één onderweg naar HIF. De afzonderlijke capaciteitsproef leverde na aanloop zes lanceringen in het tweede jaar.

- In geïsoleerd Chromium op 1440 × 900 en een Pages-projectpad is een nieuwe raket via fabricage, wegtransport en assemblage gelanceerd. De volledige sequentie liep in echte speeltijd door tot satellietvrijgave en de tweede betaling. De test controleerde ook draaien en zoomen, het volgen van de tweede trap, een voortijdige terugkeer, opnieuw volgen vanaf een ander standpunt en terugkeer na voltooiing. Een tweede missie voltooide op de achtergrond zonder camerabeweging.
- De browsertest herlaadde tijdens fabricage, transport en een actieve missie. Ook de drie presets, de schermbediening, een organische aanbouw, een interne HIF-upgrade, een afgescheiden teststand, financiële blokkering na vroege uitbreidingen en de resetbevestiging zijn gecontroleerd. De verborgen-tabtest gebruikte een gecontroleerde browsergebeurtenis.
- Beide browserproeven eindigden zonder gerapporteerde JavaScript- of WebGL-fouten. Beelden staan lokaal in `.browser/v03b-*.png`. De geluidsinstellingen zijn getest zonder beluistering. Andere browsers, andere apparaten en een prestatiebenchmark zijn buiten deze controle gebleven.

## v0.3a.1 · Lokale beoordelingsversie

De vorige versie hergebruikte dezelfde hal voor alle productiefuncties en plaatste de volgende aanbouw tegen de laatst gekochte module. Losse terreinvlakjes en een plaatselijk begraven rail versterkten dat effect.

- De motorenfabriek heeft een hoge machinehal en een lagere installatiestrook. De constructiefabriek heeft drie zaagtandbeuken en opslagbokken. De assemblagehal heeft een groot kopportaal en een buitenkraan. Het magazijn heeft verhoogde docks en een luifel. Het kantoor heeft twee verdiepingen en een eigen parkeerhof. De laadhoven sluiten aan op de interne rijroutes.
- Het lanceercomplex heeft een doorlopend railbed, pompskids, een leidingbrug, tankgroepen, een waterreservoir en een controleblok. De teststand heeft werkbordessen, trappen, een deflector en lage bermen. De testopslag ligt verder van de stand. De spelbuffer geldt nu ook voor fysieke opslaguitbreidingen.
- Gebouwspecifieke bouwposities, interne capaciteitsstappen en aparte standplaatsen vervangen de ketens. De capaciteit en aanschafkosten volgen de bestaande spelregels. Een oude save krijgt de nieuwe gebouwen en plaatsing voor zijn betaalde uitbreiding.
- De regionale afstanden, kustlijn en Falcon 9 blijven de basis van de wereld. Afwijkingen van de start-SVG betreffen de interne centra, lokale routes, vorm van de waterplassen en de verplaatste testopslag. De mature-SVG is gebruikt als groeirichting.
- Alle nieuwe modellen, materialen en begroeiing zijn in het project gemaakt. De twee bestaande Poly Haven-texturen zijn CC0. De referentiebeelden worden uitsluitend als ontwerpbron gebruikt. [Assetverantwoording](../../assets/terrain/SOURCES.md) · [Architectonische referentie voor Hawthorne en SLC-40](https://www.nasa.gov/wp-content/uploads/2015/06/694074main_SpaceXCRS-1PressKit.pdf#page=22)

### Controle en grenzen

De statische build en 21 Node-tests slagen. Daarbij zitten herhaald kopen, terugladen, footprintcontrole, wegverbindingen, testbuffers en de contractlus. De geïsoleerde Chromium-test op een Pages-achtig subpad doorliep de drie presets, camerabediening, twee betaalde uitbreidingen, save-import/export, laden tijdens vlucht, separatie, uitbetaling en nieuwe productie.

De beelden in `.browser/031-*.jpg` tonen het regio-overzicht, speelperspectief, een close-up, een verticaal productieplan en de drie gegroeide campussen. Voor de groeicontrole kreeg een aparte testsituatie extra kasgeld. De begroeiing gebruikt gedeelde vlakken, de bodem hergebruikt twee brontexturen en op afstand blijven kleine geveldetails beperkt leesbaar. Er is geen prestatietest op andere apparaten uitgevoerd.

Open de draaiende [lokale build](http://127.0.0.1:5187/). Na stoppen start `PORT=5187 pnpm dev` vanuit deze projectmap de game opnieuw. Browseropslag is poortgebonden. Een save van poort 5183 kan via **Saves → Import JSON** worden overgezet. De volgende mijlpaal wacht op beoordeling.

## Historie

## v0.3a · Wereld en infrastructuur

- Het ontwerppakket staat compleet onder `design/v0.3/`. De 26 bestanden zijn na uitpakken tegen de ZIP gecontroleerd.
- Gulf Range gebruikt de start-SVG op meterschaal. Productie ligt noordwest, launch noordoost bij de kust en de testlocatie zuidwest. Eén hoofdweg met aftakkingen verbindt de dertien vaste faciliteiten. De transporter erector rijdt over de integratierail tussen HIF en platform.
- Fysieke uitbreiding vanuit Facilities met directe prijs en capaciteit, muuraansluitende aanbouwen of een afgescheiden teststand met automatisch aangesloten toegangsweg.
- High als standaard. Statisch kustwater en daglicht, vegetatieclusters en afzonderlijke materialen voor industrie, wegen en terrein. Regio-overzicht, facility close-ups, cinematic modus, camera tot nabij grondniveau en volgen van de tweede trap na separatie.
- Nieuwe start met $50M en één betaalde Falcon 9. De bestaande contractlus blijft beschikbaar. Tijdige lanceringen slagen. Oudere saves behouden kas en operatie bij migratie naar versie 3.

## Verificatie

- `pnpm test` (20 tests) en `pnpm build` slagen. De tests omvatten het schaalplan, wegverbindingen, voetafdrukken, groei, symbolische testbuffers, missievoortgang en legacy saves.
- In geïsoleerd Chromium op een Pages-achtig subpad zijn alle presets, camerastandpunten, pan, cinematic modus, het zwartvlakscenario, betaalde uitbreidingen, opslag, de volledige missiecyclus en het volgen na separatie gecontroleerd. De browser rapporteerde geen fouten. Getest op 1440 × 900 en op een kleinere desktopweergave van 1200 × 760.
- Korte panoramabeweging in het regio-overzicht op High bij 1440 × 900. De meting gaf circa 60 fps op Apple M2 via ANGLE Metal. Dezelfde korte controle met SwiftShader-softwareweergave gaf circa 2 fps op High en 3 fps op Low. Langere sessies en andere GPU's zijn niet gebenchmarkt.
- Schermafbeeldingen van het regio-overzicht, productiecomplex, lanceercomplex, testcomplex, een aanbouw en de tweede trap staan lokaal in `.browser/`.

## Grenzen

- Uitbreidingen voegen zichtbare fysieke capaciteit toe. De productielus en de inert getoonde teststand gebruiken die capaciteit pas in een volgende mijlpaal. De buffers zijn fictieve spelafstanden.
- De historische vorm, diameter en negen Merlin 1C-motoren volgen de eerste vlucht. De lanceringssequentie en trapbewegingen zijn gecomprimeerd voor de presentatie. [SpaceX-perskit voor testvlucht 1](https://nbbd.com/events/spacex/100604-Falcon9PressKit.pdf#page=6)
- De terreintexturen zijn de bestaande lokale CC0-assets en de conceptbeelden blijven ontwerpreferenties. [Terreinbronnen](../../assets/terrain/SOURCES.md)

## Volgende stap

Laat de designer v0.3a lokaal beoordelen. Publicatie en het begin van v0.3b wachten op die goedkeuring.
