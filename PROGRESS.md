# Voortgang

## v0.3a.1 · Lokale beoordelingsversie

De vorige versie hergebruikte dezelfde hal voor alle productiefuncties en plaatste de volgende aanbouw tegen de laatst gekochte module. Losse terreinvlakjes en een plaatselijk begraven rail versterkten dat effect.

- De motorenfabriek heeft een hoge machinehal en een lagere installatiestrook. De constructiefabriek heeft drie zaagtandbeuken en opslagbokken. De assemblagehal heeft een groot kopportaal en een buitenkraan. Het magazijn heeft verhoogde docks en een luifel. Het kantoor heeft twee verdiepingen en een eigen parkeerhof. De laadhoven sluiten aan op de interne rijroutes.
- Het lanceercomplex heeft een doorlopend railbed, pompskids, een leidingbrug, tankgroepen, een waterreservoir en een controleblok. De teststand heeft werkbordessen, trappen, een deflector en lage bermen. De testopslag ligt verder van de stand. De spelbuffer geldt nu ook voor fysieke opslaguitbreidingen.
- Gebouwspecifieke bouwposities, interne capaciteitsstappen en aparte standplaatsen vervangen de ketens. De capaciteit en aanschafkosten volgen de bestaande spelregels. Een oude save krijgt de nieuwe gebouwen en plaatsing voor zijn betaalde uitbreiding.
- De regionale afstanden, kustlijn en Falcon 9 blijven de basis van de wereld. Afwijkingen van de start-SVG betreffen de interne centra, lokale routes, vorm van de waterplassen en de verplaatste testopslag. De mature-SVG is gebruikt als groeirichting.
- Alle nieuwe modellen, materialen en begroeiing zijn in het project gemaakt. De twee bestaande Poly Haven-texturen zijn CC0. De referentiebeelden worden uitsluitend als ontwerpbron gebruikt. [Assetverantwoording](assets/terrain/SOURCES.md) · [Architectonische referentie voor Hawthorne en SLC-40](https://www.nasa.gov/wp-content/uploads/2015/06/694074main_SpaceXCRS-1PressKit.pdf#page=22)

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
- De terreintexturen zijn de bestaande lokale CC0-assets en de conceptbeelden blijven ontwerpreferenties. [Terreinbronnen](assets/terrain/SOURCES.md)

## Volgende stap

Laat de designer v0.3a lokaal beoordelen. Publicatie en het begin van v0.3b wachten op die goedkeuring.
