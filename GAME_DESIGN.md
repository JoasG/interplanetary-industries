# Interplanetary Industries — Game Design Document

**Versie:** 0.3 · ontwerpbesluiten voor gameversie v0.2  
**Status:** concept / levend ontwerpdocument  
**Werktitel:** Interplanetary Industries (nog niet definitief)  
**Doelplatform:** desktopbrowser, Three.js, GitHub Pages

Dit document legt de huidige spelvisie vast. Het dient als centraal referentiepunt voor toekomstige ontwikkeling. Concrete spelwaarden, de uiteindelijke naam en nog niet besproken onderdelen zijn voorstellen, geen definitief vastgelegde eisen.

## 1. Spelvisie

De speler leidt een ruimtevaartbedrijf dat zich ontwikkelt van een kleine commerciële lanceerorganisatie tot een groot interplanetair industrieel bedrijf. De inspiratie is de echte ontwikkeling van SpaceX: raketten ontwikkelen, testen, produceren, hergebruiken en inzetten voor steeds ambitieuzere missies. Uiteindelijk gebruikt de speler die transportcapaciteit om industrie op Mars op te bouwen.

De speler is bedrijfsleider en programmamanager, niet de piloot of de ingenieur die elk onderdeel van een raket zelf ontwerpt. De belangrijkste beslissingen betreffen budgetten, technische ontwikkelingsprogramma's, productiecapaciteit, transport, logistiek en de inrichting van industrie.

**De centrale vraag:** hoe bouw je op een economisch en technisch geloofwaardige manier een zelfstandig industrieel imperium buiten de aarde?

### Ontwerppijlers

- **Realisme:** echte natuurkundige en industriële beperkingen; geen aliens, magische technologie of onverklaarbare inkomstenbronnen.
- **Herkenbare ruimtevaart:** oorspronkelijke 3D-modellen gebaseerd op herkenbare echte SpaceX-raketgeneraties en faciliteitstypen, met eigen game-interface. Geen hergebruik van assets uit andere games.
- **Management op aarde:** diepgaande beslissingen over ontwikkeling, productie, tests en capaciteit; het spel bepaalt zelf de exacte plaats en oriëntatie van gebouwen en infrastructuur.
- **Sandbox op Mars:** volledige, gridloze bouwvrijheid binnen realistische terrein-, grondstoffen- en ruimtebeperkingen.
- **Maan als tussenvorm:** meer ruimtelijke invloed dan op aarde, minder micromanagement dan op Mars.
- **Progressie:** herinvesteren van inkomsten, technologische ontwikkeling, lagere transportkosten en toenemende lokale productie.
- **Begrijpelijke diepgang:** de simulatie is complex genoeg voor strategie, maar de interface verklaart oorzaken en gevolgen.

### Wat het spel niet is

- Geen raketbouweditor zoals Kerbal Space Program, geen handmatige vluchtbesturing.
- Geen realtime multiplayer of gedeelde fysieke wereld.
- Geen verplicht militair systeem, gevechten of fantasie-elementen.
- Terraforming is geen vereiste voor de eerste versies.

## 2. Kernloop

1. Accepteer rendabele commerciële of publieke contracten, of investeer in eigen diensten.
2. Verdeel geld, personeel en faciliteitscapaciteit over productie, onderzoek en tests.
3. Plan lanceringen met beschikbare raketten, lanceerplaatsen en ladingen.
4. Verdien inkomsten en verbeter betrouwbaarheid, lanceerfrequentie en kosten per missie.
5. Ontwikkel zwaardere en herbruikbare transportsystemen.
6. Plan vracht naar de maan of Mars; weeg de massa, waarde en functie van elke lading af.
7. Bouw lokale productieketens en verminder de afhankelijkheid van aardse leveringen.
8. Herinvesteer inkomsten en besparingen in grotere industrie en transportcapaciteit.

De economie moet de speler laten kiezen tussen korte-termijninkomsten en lange-termijninvesteringen. Er is geen vaste verplichte ontwikkelroute, al hebben nieuwe technologieën logische voorwaarden.

## 3. Werelden

| Wereld | Hoofdrol | Spelerinteractie |
|---|---|---|
| Aarde | Hoofdkwartier, productie, onderzoek, lanceringen en satellietdiensten | Managementmenu's; spel plaatst alle faciliteiten automatisch; zichtbare groei in 3D |
| Baan om de aarde | Satellietnetwerk, transport, bijtanken | Missieplanning, vloot- en netwerkbeheer; optionele 3D-overzichtsweergave |
| Mars | Mijnbouw, energie, productie, logistiek en uitbreiding | Volledig vrije plaatsing zonder bouwgrid, onder natuurlijke beperkingen |
| Maan | Optionele industrie, grondstoffen en ruimtevaartlogistiek | Tussenvorm tussen automatisch bouwen op aarde en vrije bouw op Mars |

### Aarde

De speler begint met een vroege, expendable Falcon 9 v1.0, eigen productiecapaciteit, een lanceerplatform en startkapitaal. Alle startfaciliteiten passen bij dat tijdperk.

**Gulf Range** is één fictieve kustregio. Een doorgaande, gebogen hoofdweg en toegangswegen verbinden de complexen over enkele kilometers. Kustduinen, zand, gras, getijdengeulen en wetlands bepalen waar terreinen en routes liggen. De complexen hebben elk een eigen bouwrichting en onbebouwde uitbreidingsruimte.

| Complex | Startfunctie en inrichting | Inspiratie |
| --- | --- | --- |
| Coastal Launch Complex | Platform aan zee, brandstofopslag, horizontale integratiehangar, railtraject, transporter erector en ondersteunende infrastructuur | Vroeg SLC-40 en het landschap van Boca Chica |
| Bayline Works | Productie- en assemblagehallen, laadterrein, werkplaatsen en parkeren, verder landinwaarts | Hawthorne |
| Palmetto Engine Range | Afgelegen Merlin-teststand, werkplaats en bedieningsgebouw | McGregor |

Boca Chica en Massey's geven richting aan de latere groei. Cryogene en structurele testlocaties, Raptor-testbanken, Mega Bays en Starship-torens komen pas met toepasselijke technologie. De testlocatie is in v0.2 zichtbaar. Een afzonderlijke testmanagementlus volgt later.

Bronnen voor de historische en landschappelijke richting staan bij het vroege [SLC-40-project](https://www.spacex.com/launches/falcon9demo), de beschrijving van [horizontale integratie](https://www.nasa.gov/wp-content/uploads/2015/06/694074main_spacexcrs-1presskit.pdf#page=5) en de [kustlocatie en wetlands](https://www.faa.gov/space/stakeholder_engagement/spacex_starship/operations).

De aarde is nadrukkelijk geen citybuilder. De speler kiest **wat** wordt uitgebreid en wanneer (bijvoorbeeld een extra motortestfaciliteit, fabriek of lanceertoren), maar bepaalt niet de exacte bouwlocatie. Het spel selecteert automatisch een geschikte positie en oriëntatie, rekening houdend met bereikbaarheid, beschikbare ruimte, terrein en de operationele functie. Voor de eerste implementatie worden zorgvuldig ontworpen uitbreidingslocaties gebruikt; later kan een complex automatisch verder groeien. Bij voldoende voortgang kunnen gebouwen, wegen en bijbehorende infrastructuur organisch aan het terrein worden toegevoegd.

De aarde moet als een echte levende industriële locatie aanvoelen, niet als een verzameling losstaande modellen op een vlakke bouwplaat. De referentieafbeelding van de speler (zie §9) is richtinggevend voor het kustlandschap, de werkhallen, tank farms, wegen en de schaal van het complex. De aanwezige installaties volgen het technologische tijdperk.

### Mars

Mars begint met verkenning en een kleine onbemande industriële basis. De speler kiest welke uitrusting meegaat, waar die geplaatst wordt en hoe die wordt aangesloten. Later groeien individuele modules uit tot productielocaties, transportnetwerken, fabrieken en eventueel bemande industriële regio's.

De speler bepaalt zelf de exacte positie en draaihoek van gebouwen op het terrein, zonder raster of verplichte uitlijning. Natuurlijke hoogteverschillen, hellingen, bereikbaarheid en de ligging van grondstoffen bepalen welke plaatsen geschikt zijn. Zie §8 voor het plaatsingssysteem.

### Maan

Later kan een maanprogramma toegang geven tot waterijs, zuurstof, bouwmaterialen en mogelijk brandstof of onderdelen voor ruimte-infrastructuur. Een satellietenfabriek op de maan is een toekomstscenario, geen bewezen rendabel bedrijfsmodel. Daarom moet die eerst technologisch én economisch haalbaar worden gemaakt. Mogelijke productie op de maan is optioneel en mag geen verplichte stap naar Mars worden.

De speler heeft op de maan meer zeggenschap over de locatie dan op aarde, maar hoeft minder individuele bouwelementen te plaatsen dan op Mars. Een mogelijke uitwerking is het kiezen van een geschikte landings-/industriezone en het plaatsen van hoofdinstallaties; kleinere ondersteunende infrastructuur wordt vervolgens automatisch toegevoegd. De precieze verdeling tussen vrije en automatische plaatsing blijft open. Ook op de maan moet de basis organisch ogen, niet als een zichtbaar raster.

## 4. Bedrijfsmanagement en aardse faciliteiten

Elke faciliteit heeft een bouwtijd, investering, operationele kosten, capaciteit en eventueel onderhoudspersoneel. Waar zinvol toont de 3D-wereld productie, raketten in assemblage, tests, lanceringen en terugkeer.

| Faciliteit | Belangrijkste functie |
|---|---|
| Raket- en onderdelenfabriek | Productie van trappen, tanks en constructies |
| Motorenfabriek | Productie van motorfamilies |
| Engine test facility | Motortests, kwalificatie en parallelle testcapaciteit |
| High Bay / Mega Bay-achtige hal | Assemblage en integratie van grote voertuigen |
| Onderzoekscentrum | Geavanceerde ontwikkelingsprogramma's |
| Lanceerplatform / toren | Lanceringen en voorbereiding; compatibiliteit per rakettype |
| Tank farm | Grondopslag, toevoer en voorbereiding van stuwstoffen |
| Landingszone / droneship | Herwinning van geschikte boosters |
| Onderhouds- en refurbishal | Inspectie, reparatie en hergebruik |
| Satellietenfabriek | Productie van netwerk- en commerciële satellieten |
| Missiecontrole | Operationele capaciteit voor meerdere missies |

**Voorbeeld van een knelpunt:** extra Raptor-achtige testbanken verkorten de wachtrij van motorprogramma's, maar lossen een tekort aan assemblagecapaciteit of lanceerplatforms niet op. Productie, ontwikkeling en lanceringen moeten op elkaar afgestemd zijn.

Managementoverzichten tonen de huidige capaciteit, bezetting, wachtrijen, kosten en verwachte gevolgen van een uitbreiding. Routinetaken kunnen later geautomatiseerd worden.

## 5. Raketontwikkeling en vloot

### Raketfamilies

De speler ontwikkelt vooraf ontworpen, historisch herkenbare voertuigfamilies. De precieze modellen, specificaties, kosten en technologische vereisten worden per familie later met betrouwbare bronnen ingevuld. Het spel is een fictieve simulatie van een eigen onderneming, geen officiële SpaceX-game.

| Referentiegeneratie | Strategische betekenis |
|---|---|
| Falcon 9 v1.0 | Startniveau; volledig expendable, commerciële lanceermarkt |
| Falcon 9 v1.1 en verbeteringen | Meer capaciteit en modernisering; experimenten met herwinning |
| Falcon 9 Full Thrust / Block 5 | Bewezen herbruikbaarheid als langetermijndoel binnen het spel |
| Falcon Heavy | Zware missies en grotere payloads |
| Starship-prototypes | Nieuwe voertuigarchitectuur, methaanmotoren, tests en iteraties |
| Starship / Super Heavy-generaties | Zwaar transport, hergebruik, orbitale brandstofoverdracht en diepe ruimte |
| Latere varianten | Tanker-, vracht- en eventuele bemande varianten; realistische toekomstige verbeteringen |

Ontwikkelingsroutes hoeven niet exact SpaceX' historische kalender te volgen. Spelers mogen bijvoorbeeld een programma uitstellen of zich langer op Falcon-achtige raketten richten. Toekomstige voertuigprestaties blijven scenarioaannames; ze worden niet als gegarandeerde werkelijke prestaties gepresenteerd.

### Ontwikkelingsmechaniek

De speler selecteert een voertuigprogramma en verdeelt budget en beschikbare capaciteit. Ingenieurs voeren de technische uitwerking uit. De speler kiest bijvoorbeeld of hij prioriteit geeft aan betrouwbaarheid, productiekosten, lanceerfrequentie, herbruikbaarheid of laadvermogen, binnen haalbare programmadoelen.

Een programma bestaat uit mijlpalen:

1. Ontwikkeling en ontwerpkwalificatie.
2. Bouw van prototypes.
3. Grondtests van subsystemen en geïntegreerde voertuigen.
4. Testvluchten en analyse.
5. Verbeteringen en operationele kwalificatie.
6. Productieopschaling; bij hergebruik ook inspectie en onderhoud.

Motorfamilies (Merlin- en Raptor-generaties), hitteschilden, herwinning, orbitale brandstofoverdracht en grondinfrastructuur kunnen eigen ontwikkelingsprogramma's zijn. Testcapaciteit bepaalt hoeveel werk gelijktijdig gedaan kan worden; ervaren personeel en eerdere testresultaten beïnvloeden doorlooptijd en betrouwbaarheid.

Geen klikbare losse tank-/motorconstructie, geen volledig vrij onderdeelontwerp en geen handmatige pilootbesturing. Wel een 3D-overzicht van voertuigen, status, specificaties, missiegeschiedenis en verwachte prestaties.

### Missies en betrouwbaarheid

Een launch vereist een beschikbaar geschikt voertuig, beschikbare infrastructuur, een payload binnen de voertuig- en missiegrenzen, voldoende stuwstoffen en een geldig missieplan. Het systeem simuleert voorbereiding, uitvoering, uitkomst en eventuele herwinning. Een mislukking kan financiële en planningsgevolgen hebben, maar levert bij tests technische inzichten op.

In v0.2 kiest de speler uit minstens drie commerciële of publieke lanceringen met verschillende ladingmassa's, betalingen, deadlines en voorbereidingsvereisten. De speler produceert Falcon 9 zelf tegen configureerbare tijd en kosten. Per missie zijn uitrollen, oprichten, tanken, aftellen en opstijgen zichtbaar. De klok pauzeert wanneer het platform is vrijgegeven en draait op normale snelheid tijdens countdown en ascent.

Betrouwbaarheid is afhankelijk van de volwassenheid van technologie, tests, inspectie en onderhoud; geen willekeurige straf zonder verband met beslissingen. Na een vlucht komen herbruikbare voertuigen niet direct automatisch weer terug in de beschikbare vloot.

## 6. Economie en inkomsten

Een gedeelde kas omvat inkomsten, investeringen, lonen, productie, onderzoek, faciliteitskosten, transport en onderhoud. Een kasstroomoverzicht verklaart waar geld vandaan komt en waar het naartoe gaat. Financiële bedragen zijn fictieve spelbalanswaarden en worden later afgestemd.

### Vroege inkomsten

- Commerciële satellietlanceringen en andere echte typen lanceerdiensten.
- Contracten voor wetenschappelijke en publieke missies.
- Later contracten voor vracht- en eventueel bemande transportmissies wanneer daarvoor technologie bestaat.
- Betalingen bij realistische contractmijlpalen, niet automatisch zodra een missie is geselecteerd.

Contracten specificeren bestemming, massa, deadline, waarde, eventuele eisen en gevolgen van mislukking. Er wordt een vereenvoudigde markt met klantvraag gemodelleerd.

### Kosten

- Bouw en onderhoud van raketten en satellieten.
- R&D, prototypes, tests en mislukte ontwikkelingsstappen.
- Personeel en operationele faciliteiten.
- Brandstof, grondoperaties en uitrusting.
- Bouw, exploitatie, onderhoud en bevoorrading van buitenaardse industrie.

### Starlink-achtig satellietnetwerk

Een eigen breedbandnetwerk is een belangrijke potentiële bron van terugkerende inkomsten en een klant voor de eigen lanceercapaciteit. Het wordt een managementsysteem met:

- Satellietgeneraties, productiekosten en productiecapaciteit.
- Lanceringen en beschikbare orbitale capaciteit.
- Geografische dekking (vereenvoudigd), netwerkcapaciteit en abonnementen.
- Klantvraag, concurrentie, prijstelling en operationele kosten.
- Eindige satellietlevensduur en vervangingsmissies.

Abonnees en omzet mogen niet onbeperkt groeien alleen omdat meer satellieten worden toegevoegd. Dekking, capaciteit en de daadwerkelijke vraag begrenzen de groei. De interface toont omzet, kosten, winst, satellieten in bedrijf en verwachte vervangingsvraag.

### Inkomsten buiten aarde

Lokaal geproduceerde brandstof, bouwmaterialen en diensten kunnen transportkosten besparen of verkocht worden aan gesimuleerde externe klanten, mits er een geloofwaardige markt is. Wetenschappelijke monsters en specifieke hoogwaardige producten kunnen waarde hebben, maar export moet worden beoordeeld tegen totale transportkosten en marktvraag. Gewone ijzererts- of staalsexport naar aarde mag niet kunstmatig winstgevend worden gemaakt. Lokale besparingen zijn een centrale economische motivatie voor Marsindustrie.

## 7. Interplanetair transport en payload

Elke vrachtmissie heeft een massa- en volumebudget, voertuigconfiguratie, bestemming, voorbereidingstijd, reismogelijkheid en retour- of landingsplan. De speler beslist wat meegaat, bijvoorbeeld zonnepanelen, energieopslag, mijnmachines, chemische installaties, reserveonderdelen en bouwmateriaal.

De kern is een **afweging per kilogram**: meer productieapparatuur meenemen betekent mogelijk minder reserveonderdelen, energievoorziening of andere kritieke uitrusting. Een basis moet daadwerkelijk voldoende stroom, onderhoud en grondstoffen hebben om te functioneren.

Transportmogelijkheden worden gekoppeld aan lanceervensters, benodigde missie-energie, geschikte voertuigen, brandstof en relevante bestemmingstechnologie. Orbitale brandstofoverdracht vereist beschikbare tankermissies, opslag en voldoende overgedragen stuwstoffen; brandstof ontstaat niet uit het niets. Fysica wordt vereenvoudigd tot reproduceerbare prestatiemodellen, zonder een volledige orbitale vlucht- of stromingssimulator.

Missies zijn zichtbaar in een planningsoverzicht met status (gepland, in voorbereiding, onderweg, aangekomen, voltooid of mislukt). Reistijd en lanceringsvensters gebruiken één consistente spelkalender.

## 8. Mars: industriële sandbox

### Bouwsysteem

- Vrije plaatsing op continue wereldcoördinaten (geen zichtbare tegels, geen verplicht snap-to-grid), inclusief vrije rotatie. Optionele uitlijning aan gebouwen en wegen mag als hulpmiddel dienen, nooit als beperking.
- Een transparante bouwpreview toont de echte footprint en alleen indien nodig een plaatsingswaarschuwing. Geen permanent raster over het landschap.
- Valideer de footprint op botsingen, helling, ondergrond, hoogteverschil, toegangsruimte en eventuele operationele afstandseisen. Onbruikbare locaties worden geweigerd met een begrijpelijke reden.
- Grondstoffenvoorkomens hebben natuurlijke vormen en geologische verschillen; de speler plaatst bijvoorbeeld een extractor bij een geschikt voorkomen, niet op een abstracte resource-tegel.
- Wegen en leidingen volgen waar mogelijk vloeiende routes langs bestaande gebouwen en over geschikt terrein. De uiteindelijke basis moet als een geloofwaardige, organisch gegroeide industriële locatie ogen.
- Bouwkosten in massa, materialen, tijd en eventueel robot-/arbeidscapaciteit.
- Geologische verkenning en lokale verschillen in grondstofbeschikbaarheid.
- Gebouwen hebben input, output, capaciteit, stroomverbruik, voorraad, onderhoud en efficiëntie.
- Productie stopt of vertraagt bij ontbrekende inputs; geen grondstoffen uit het niets.
- Ruimte voor leidingen, energienetwerken en logistiek. Voor de eerste MVP kan het netwerk vereenvoudigd zijn; later worden fysieke verbindingen en transport belangrijker.

### Mogelijke productieketens

| Grondstof of input | Verwerking | Gebruik |
|---|---|---|
| Zonne-energie | Opwekking en opslag | Mijnbouw, robots en fabrieken |
| Waterijs | Winning, zuivering en opslag | Proceswater en brandstofchemie |
| Water | Elektrolyse | Waterstof en zuurstof |
| Atmosferisch CO₂ + waterstof | Methaanproductie, met zuivering en opslag | Methaan/zuurstof voor geschikte raketten |
| Geselecteerde ertsen | Verwerking, reductie en raffinage | Metalen en constructiematerialen |
| Lokale bouwmaterialen | Bewerking / fabricage | Uitbreiding van infrastructuur |
| Metaal en geïmporteerde componenten | Geavanceerde assemblage | Machines, onderdelen en later complexere voertuigen |

Bovenstaande ketens zijn ontwerpvoorbeelden; processen, rendementen, energiebehoeften en techniek worden later gevalideerd. Geavanceerde elektronica en precisiemachines vereisen meer dan alleen lokaal erts; import blijft aanvankelijk belangrijk.

### Omgevingsfactoren

Bij verdere ontwikkeling: dag/nachtcyclus, stof en verminderd zonlicht, temperatuur, slijtage, lokale grondstoffen en beperkte reparatiemogelijkheden. Deze factoren dienen economisch/operationeel betekenisvol te zijn, niet slechts decoratief.

Kolonisten, habitats en levensondersteuning zijn mogelijk latere gameplay. De kern blijft industriële groei; een bemande stad is geen vereiste voor de eerste speelbare versie.

## 9. Speltijd en interface

Voorstel: doorlopende gesimuleerde kalender, met pauze en meerdere tijdssnelheden. De speler kan lange projecten versnellen; bij belangrijke meldingen kan het spel pauzeren of vertragen. Exacte snelheden en de verhouding tussen echte speeltijd en simulatietijd worden getest.

De 3D-camera kan van regio-overzicht naar voertuig- en gebouwclose-up. Spelers springen tussen complexen en kunnen vrij draaien, zoomen en verplaatsen. Bij volgen blijft het voertuig het bewegende draaipunt, ook tijdens draaien en zoomen. Een bewuste ontkoppeling of keuze voor een ander cameradoel beëindigt volgen. In cinematic modus kan de speler de volledige interface verbergen en met C of Escape herstellen. Aarde toont vooral overzicht en status zonder plaatsingsgereedschap; Mars biedt vrije plaatsing en verbindingsgereedschap; de maan krijgt een tussenvorm. Een managementinterface geeft toegang tot:

- Bedrijfsdashboard (kas, kasstroom, opdrachten, meldingen, datum).
- Research en voertuigprogramma's (tests, mijlpalen, capaciteit).
- Productie en vloot (voertuigen, wachtrijen, onderhoud).
- Missieplanning en cargo manifest (massa, bestemming, voorwaarden).
- Satellietnetwerk (dekking, capaciteit, abonnementen, onderhoud).
- Marsbouw en resource-/energiebalans.

Visuele richting: realistische industriële sfeer, proportioneel geloofwaardige raketten en gebouwen, een duidelijke professionele interface en een schaalbare 3D-wereld. Geen exacte kopie van een bestaande game-interface. Low, Medium en High regelen resolutie, schaduwen, zichtafstand, begroeiing, effectdichtheid en afstandsdetails. High gebruikt supersampling. Een toekomstige Ultra-stand kan aansluiten op dezelfde presetstructuur.

### Visuele referentie — aarde

De lokale referentieafbeelding `STARBASE_REFERENCE.webp` is toegevoegd op 28 december 2026. De afbeelding is een stijl- en sfeerreferentie, geen exacte blauwdruk van Starbase of een verplichte kopie van de afgebeelde lay-out.

- Gedetailleerd, geloofwaardig kustlandschap met zee, zand, waterpartijen en natuurlijke begroeiing; niet een vlak, generiek grondvlak.
- Industriële metalen assemblagehallen, tank farms en tijdperkgebonden lanceerinfrastructuur met geloofwaardige schaalverhoudingen.
- Asfalt, beton, voertuigen, parkeerterreinen en getraceerde wegen als visuele tekenen van een actief bedrijf.
- Natuurlijke daglichtkleuren, geloofwaardige schaduwen, atmosferisch perspectief en het perspectief van een luchtfoto bij uitzoomen.
- De dynamische wereld toont uitbreiding, raketten en activiteiten op het terrein; hoge visuele kwaliteit nastreven zonder browserprestaties op te offeren. Details worden stapsgewijs toegevoegd.

Deze stijl is het artistieke doel, geen belofte van fotorealisme in het eerste prototype. Op Mars komt dezelfde realistische industriële beeldtaal terug in combinatie met een gridloos, hoogtegevoelig rood landschap; op de maan met een overeenkomstig natuurlijk maanlandschap.

## 10. Technische architectuur

### Platform en uitgangspunten

- Three.js voor de 3D-werelden en animaties; JavaScript voor het spel. Een buildstap is mogelijk als die later nodig blijkt; de keuze staat nog open.
- GitHub-repository voor versiebeheer en GitHub Pages voor de statische gamehosting. Geen server nodig voor de eerste singleplayer-versie.
- Doelgroep circa 10–20 spelers, ieder met een eigen onafhankelijke spelwereld.
- Scheid simulatie, weergave, UI, data en opslag vanaf de eerste versie.
- Beperk dure grafische details door instancing, scene-culling, passende detailniveaus en herbruikbare assets.

### Voorgestelde projectstructuur

```text
webbrowser game/
  GAME_DESIGN.md
  index.html
  src/
    core/           # simulatietijd, events, state, random seed
    systems/        # economie, research, productie, missies, resources
    worlds/         # aarde, baan om aarde, Mars, later maan
    rendering/      # Three.js camera, scenes, modellen en effecten
    ui/             # menu's, dashboards, bouwgereedschap
    data/           # voertuig-, gebouw-, contract- en receptdefinities
    saves/          # opslaginterface, saveversies, lokale adapter
  assets/           # eigen of correct gelicentieerde modellen/textures/audio
  tests/            # economische, opslag- en simulatieregels
```

De datastructuur is de bron van waarheid voor het spel. 3D-meshes zijn uitsluitend presentatie; ze bepalen niet zelfstandig de economie of voorraad. Objecten krijgen stabiele ID's. Bedragen, massa, tijd en energie gebruiken expliciete eenheden. Balansgegevens horen in afzonderlijke configuratiebestanden, niet verspreid over UI-code.

Gebouwen op Mars slaan hun precieze wereldpositie en rotatie op. Een interne ruimtelijke index voor snelle botsingscontrole of resource-sampling is toegestaan, zolang de speler niet aan een zichtbaar of onzichtbaar plaatsingsraster gebonden is. De aardse plaatsingslogica gebruikt aparte automatische uitbreidingslocaties. Terreinsampling en footprint-validatie zijn bij voorkeur losgekoppeld van de renderlogica.

### Opslaan en later online uitbreiden

Eerste versie: lokale saves in de browser, met versie-informatie, handmatige export/import en autosave. LocalStorage is geschikt voor kleine saves; bij grotere werelden kan IndexedDB gebruikt worden. De exacte opslagimplementatie volgt de gemeten savegrootte. Geen accounts in eerste versie.

Voorbeeld save-inhoud: schemaversie, tijd, bedrijfsfinanciën, onderzoek, vloot, actieve missies, satellieten, Marsgebouwen, voorraden, coördinaten en eventueel wereldseed. Geen 3D-assets in saves. Nieuwe versies kunnen oude saves migreren wanneer dat haalbaar is.

Een opslaginterface met asynchrone methoden (bijvoorbeeld `load`, `save`, `list`, `delete`, `export`) maakt een latere cloudadapter mogelijk. Supabase of een vergelijkbare backend kan dan accounts, online saves en een leaderboard bieden; offline gameplay blijft een onafhankelijk systeem. Geen private databasebeheersleutels in clientcode.

Leaderboards kunnen later bijvoorbeeld totaal geleverd tonnage, bedrijfseconomische prestaties of industriële capaciteit vergelijken. De definitieve scoreformule moet eerlijke speelstijlen belonen. Omdat een singleplayerclient gemanipuleerd kan worden, zijn lokale scores niet volledig betrouwbaar; eventuele online competitieve scorevalidatie vereist een aparte beveiligingsaanpak. Er wordt nu geen backend gebouwd. Gratis hosting is een kostenuitgangspunt, geen garantie over toekomstige abonnementsvoorwaarden.

## 11. Ontwikkelingsroadmap

Deze roadmap scheidt het speelbare fundament van optionele uitbreidingen. Elke mijlpaal moet zelfstandig getest kunnen worden; latere functies mogen het huidige fundament niet blokkeren.

| Mijlpaal | Inhoud | Klaar wanneer |
|---|---|---|
| 0.1 — Aards prototype | Three.js-scène, camera, tijd, kas, vroege raket, één faciliteit, één contract en lancering, lokale save | Een speler kan een contract kiezen, een raket voorbereiden/lanceren, geld ontvangen en de voortgang herladen |
| 0.2 — Regionale operatie | Samenhangende kustregio, herkenbare vroege Falcon-infrastructuur, eigen productie, drie contracten, zichtbare lanceervoorbereiding en verbeterde camera | De speler kan tussen complexen navigeren, een raket produceren, een contract kiezen en de missie volgen |
| 0.3 — Ontwikkeling | Testprogramma's, motorfamilies, prototypevluchten, betrouwbaarheid, hergebruik en nieuwe voertuigen | Speler doorloopt een ontwikkelingsprogramma en kiest welke faciliteiten eerst nodig zijn |
| 0.4 — Satellietnetwerk | Productie, lanceringen, dekking, omzet, kosten en vervanging | Een netwerk kan echte operationele kosten en terugkerende inkomsten genereren |
| 0.5 — Interplanetair transport | Starship-achtige voertuigen, cargo manifest, tankermissies en transportkalender | Een geschikte vrachtmissie kan volgens beperkingen worden gepland en geleverd |
| 0.6 — Eerste Marsbasis | Natuurlijk 3D-terrein, vrije gridloze bouwplaatsing, stroom, ijswinning, voorraden en transportleveringen | Een installatie kan vrij en geldig geplaatst worden en draait alleen met de benodigde inputs |
| 0.7 — Marsindustrie | Logistiek, meerdere productieketens, onderhoud, schaalvergroting en markt | Een speler kan verschillende fabrieksindelingen bouwen en efficiëntie en kosten vergelijken |
| 0.8 — Maanindustrie | Optioneel maanprogramma, grondstoffen en geavanceerde productie | Maantechnologie heeft een aantoonbare economische rol en is niet verplicht voor Mars |
| Later — online | Accounts, cloud saves en eventueel leaderboard | Optioneel, met lokale saves behouden en passende toegangsregels |
| Mogelijke toekomst | Terraforming, grotere industriële regio's, bemanning en geavanceerdere technologie | Alleen na een afzonderlijk haalbaarheidsontwerp |

## 12. Playtest v0.2

De playtest van v0.1 gaf de game 5/10. Schaal, FPS, laadtijd en stabiliteit waren de sterkste onderdelen. Landschap, zee, begroeiing, belichting en gebouwen kregen elk 1/5. De prioriteit voor v0.2 is daarom de wereld. De zijpanelen en de bestaande managementcyclus blijven het uitgangspunt.

Beoordeel in v0.2 de samenhang van de regio, historische uitstraling, leesbaarheid op de drie grafische standen en het cameragedrag tijdens een volledige missie. Vergelijk ook voorbereidingstijd, contractkeuze en productiekosten. Deze playtest gaat vooraf aan publicatie en een volgende mijlpaal.

## 13. Open ontwerpbeslissingen

| Onderwerp | Voorlopige richting / vraag |
|---|---|
| Definitieve titel | Interplanetary Industries is een werktitel |
| UI-taal | Nog te kiezen; Engels ligt voor de hand bij ruimtevaartterminologie |
| Beginjaar en kapitaal | Historisch vroege Falcon 9-generatie; exacte datum en bedragen open |
| Tijdschaal | Pauze en versnelling; exacte verhouding te balanceren |
| Contracten en markt | Hoeveel externe vraag en concurrentie worden gesimuleerd? |
| Aarde-indeling | Drie vaste startcomplexen in Gulf Range; automatische toewijzing van uitbreidingen volgt |
| Mars-terrein | Gridloze vrije bouw bevestigd; exacte schaal, verkenning, grondstofkaart en maximale hellingen nog te bepalen |
| Maanbouw | Tussenvorm bevestigd; verdeling tussen vrije hoofdplaatsing en automatische ondersteunende bouw nog te bepalen |
| Technologische voortgang | Exacte voertuigvarianten, voorwaarden en balans via onderzoek vastleggen |
| Economische moeilijkheid | Hoe streng zijn faalkosten, schaarste, exploitatie en eventueel faillissement? |
| Bemanning | Later mogelijk; eerste Marsindustrie robotisch als voorlopige richting |
| Doel en score | Open sandbox met optionele mijlpalen; leaderboardmaatstaven later bepalen |
| Maanproductie | Technische en economische haalbaarheid per proces onderzoeken |
| Browserdoelen | Desktop eerst; mobiele speelbaarheid en prestatiebudget nog te testen |

## 14. Besluitregister

**Door speler bevestigd:** hoge mate van realisme; beginnen bij een niet-herbruikbare Falcon 9-achtige generatie; herkenbare SpaceX-raketten ontwikkelen via management, niet handmatig ontwerpen; 3D-aarde met automatische plaatsing van alle gebouwen en veel faciliteits-/programmamanagement; aardegraphics geïnspireerd op de aangeleverde industriële kustcomplexafbeelding; vrije, gridloze bouw op Mars bepaald door terrein en grondstoffen; maan als tussenvorm; industriële focus; geen realtime multiplayer; later mogelijk leaderboard; eerst singleplayer met lokale opslag; Starlink-inkomsten en maanindustrie zijn gewenste uitbreidingsrichtingen; terraforming eventueel later.

**Bevestigd voor v0.2:** één natuurlijke kustregio met een hoofdweg en drie afzonderlijke complexen, tijdperkgebonden Falcon 9 v1.0-faciliteiten, onbebouwde groeiruimte, vrije voertuigtracking, cinematic modus, drie grafische presets, eigen productie, minimaal drie contracten en zichtbare lanceervoorbereiding. Publicatie volgt na beoordeling door de designer.

**Ontwerpvoorstellen in deze versie:** werktitel, precieze faciliteiten en ontwikkelingsmijlpalen, economische simulatie, voorbeeldketens, UI-structuur, modulaire projectstructuur en de volgorde van de roadmap. Deze zijn aanpasbaar na speltests en overleg. De prototypewaarden voor tijd, kosten, contracten en capaciteit blijven voorlopig.

Bij verandering van een centrale ontwerpkeuze deze sectie en de relevante hoofdstukken aanpassen, zodat document en implementatie consistent blijven.
