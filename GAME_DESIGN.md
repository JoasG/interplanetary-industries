# Spelontwerp en roadmap

## Vastgelegde richting

Interplanetary Industries volgt een ruimtevaartbedrijf van vroege commerciële Falcon 9-lanceringen tot interplanetaire industrie. De speler beslist over budget, programmadoelen, capaciteit, logistiek en investeringen. Voertuigen blijven herkenbaar als echte SpaceX-generaties. Het spel abstraheert technische uitwerking en vluchtbesturing tot managementbeslissingen.

- **Aarde.** Gulf Range blijft de kustlocatie voor Falcon 9. De speler kiest welke faciliteit groeit. Het spel plaatst uitbreiding en infrastructuur organisch, volgens terrein, bereikbaarheid en ruimtelijke buffers. Starbase komt later als aparte locatie voor Starship. [Gulf Range-ontwerpkit](design/v0.3/README.md)
- **Maan.** Optionele industrie en logistiek met meer ruimtelijke keuzes dan op aarde. De maan is geen verplichte tussenstap naar Mars.
- **Mars.** Vrije, gridloze plaatsing met positie en oriëntatie per gebouw. Terrein, grondstoffen, energie, onderhoud en infrastructuur sturen industriële groei. Lokale productie verdient zich mede terug door vermeden transport.
- **Bedrijf.** Gedeelde financiën en technologie verbinden locaties. Operaties lopen door wanneer de speler van locatie wisselt. De game blijft singleplayer met lokale opslag. Eventuele online diensten zijn een later besluit.
- **Vormgeving.** Een geloofwaardige industriële wereld met schaalvaste plattegronden en eigen modellen. Aardse bediening gebeurt via managementmenu's. Het landschap en de groei zijn in 3D zichtbaar.

## Roadmap

| Status | Mijlpaal | Richting |
| --- | --- | --- |
| Geïmplementeerd | v0.3a, v0.3b en v0.3.1a–c | Gulf Range, productie, operaties en stabilisatie. [Projectstatus](PROGRESS.md) |
| Geïmplementeerd | v0.4a · Research & Infrastructure | Onderzoeksafdelingen, technologiebomen, engineering, prototypeproductie en levering aan teststanden. |
| Geïmplementeerd | v0.4b · Testing & Reliability | Lokale voorbereiding, inspecties, tests, resultaten, storingen, analyse en kwalificatie. |
| Geïmplementeerd | v0.4c · Falcon 9 v1.1 & Advanced R&D | Voertuigintegratie, commerciële vrijgave en doorlopende technologieverbeteringen. |
| Geplande richting | Raketgeneraties | Vroege Falcon 9-opvolgers, Dragon, Falcon Heavy en later Starship. Recepten, infrastructuureisen, vluchtprofielen en betrouwbaarheid volgen per programma. |
| Geplande richting | Verdere uitbreiding | Hergebruik, een Starlink-achtig netwerk met vraag en vervanging, Starbase, orbitaal bijtanken, maan- en Marsindustrie. Interplanetaire vracht maakt massa, volume en bestemming tot economische keuzes. |

Versienummers en volgorde na v0.4 zijn indicatief. Bemanning, terraforming, concurrentiesimulatie en een leaderboard zijn voorlopige ideeën.

## Onderzoek, tests en kwalificatie

Falcon 9 v1.0 is operationeel bij spelstart. De speler kan meteen Merlin 1D en beide v1.1-structuurprojecten starten. Merlin 1D Vacuum kan beginnen zodra 40% van de Merlin 1D-engineering klaar is. Voertuigintegratie vereist kwalificatie van de twee motoren en de twee structuren. Voor de volledige keten geldt 12–18 spelmaanden als balansdoel. Prototypeproductie, testvoorbereiding, testcycli en analyse tellen daarin mee.

Engine Development en Structures Development beginnen elk met één eenheid onderzoekscapaciteit. Binnen de afdeling verdelen Low, Normal en High het werk in verhouding 1:2:4. Pauze geeft capaciteit vrij en bewaart de voortgang. Er is geen instaptarief. Vast personeel is opgenomen in de basisbegroting. Extra onderzoekskosten lopen op over de tijd dat een afdeling daadwerkelijk werkt.

Prototypeorders delen de bestaande fabrieken en opslagruimte met commerciële orders. De fabriek verstuurt ieder experimenteel exemplaar automatisch naar de passende stand. Onderzoek wacht daar op testvoorbereiding. Elke fysieke standpositie kan één test voorbereiden, uitvoeren of afhandelen. Een statische traptest reserveert passende motoren uit de onderdelenvoorraad. Testresultaten sturen automatische inspectie en analyse. Kwalificatie vereist succesvolle voorgeschreven tests, voldoende engineeringdata en gekwalificeerde afhankelijkheden. Bruikbare exemplaren behouden hun eigen revisie en eigenschappen. Defecte exemplaren houden hun ID en geven hun opslagruimte vrij.

## Managementinterface

Compacte menu’s behouden de smalle kolom. R&D opent breder en kan vanuit de kop worden verkleind. De overgang wijzigt de viewport. De wereldcamera behoudt zijn standpunt, kijkrichting, orbitdoel en zoom. Expliciete camera-acties sturen het standpunt. Stoppen met volgen herstelt het vorige standpunt. Onder de R&D-kop staan **Technology**, **Projects** en **Testing**. Technology heeft een generatiekeuze, gelijkvormige kaarten met herkenbare technische SVG’s, verbindingslijnen en een detailkaart voor vereisten en acties. Projects toont maandlasten, fase, voortgang, een prognose bij de huidige capaciteit en directe acties. Testing toont achtereenvolgens standbezetting, actieve tests en analyse, eerstvolgende tests met prijs en vereisten, en compacte resultaten. Primaire acties blijven zichtbaar. Tests, onderdelen en vluchten krijgen uitklapbare details.

Gebruik Engelse, consistente statussen en waar mogelijk dezelfde voortgangsbalken en actielinks als de andere menu’s. Werk tijdsafhankelijke labels bij zonder bediening opnieuw aan te maken terwijl een select actief is. Toon de vier verbeteringsrichtingen in de technologieboom. Toon kwalificatie als voortgang en missiekans als geschat bereik voor het gekozen voertuig. Plaats actieve contracten boven aanbiedingen en houd de gepagineerde resultaten in Missions. Gebruik afzonderlijke labels voor poging, vlucht en voertuigsnummer.

Lees de [historische ontwerpuitwerking](design/archive/GAME_DESIGN_pre_031c.md) voor het besluitregister, uitgewerkte voorbeelden en referenties.
