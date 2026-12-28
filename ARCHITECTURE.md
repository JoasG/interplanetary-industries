# Architectuur

| Module | Verantwoordelijkheid |
| --- | --- |
| `src/data/scenario.js` | Scenario, tijdsbalans, raket-, contract- en faciliteitsdefinities. |
| `src/core/clock.js` | Spelminuten omzetten naar kalender en leesbare duur. |
| `src/systems/operations.js` | Simulatiestatus, kasboek, voertuig en contracttransities. Draait ook in Node. |
| `src/worlds/` | Aardse terreinfunctie en locaties in meters. Voorgedefinieerde vrije terreinen staan in `earthExpansionSites`. |
| `src/rendering/` | Three.js-camera, kust, faciliteiten, Falcon-model en lanceeranimatie. |
| `src/ui/` | HTML-dashboard, bediening, status en transacties. |
| `src/saves/local.js` | Asynchrone opslagadapter, twee lokale slots, versie 1-validatie en JSON import/export. |
| `src/main.js` | Verbindt de simulatieklok met invoer, rendering en autosave. |
| `scripts/` | Statische build en lokale HTTP-server. Relatieve URL's ondersteunen GitHub Pages-projectpaden. |

De simulatie beheert één object met stabiele voertuig-, contract- en missie-ID's. Spelbedragen zijn gehele USD, massa is kg en tijd is in spelminuten. De renderpositie van een actieve raket volgt uit de opgeslagen voortgang in animatieseconden. Voorbereiding, lancering, betaling en vervanging hebben expliciete transities. De opgeslagen seed bepaalt de kansuitkomst van latere vluchten.

Faciliteiten koppelen simulatie-ID's aan vaste posities. Toekomstige uitbreiding op aarde kan vrije locaties automatisch toewijzen. Andere werelden kunnen hun eigen plaatsingsregels en terreinsamplers gebruiken. Voertuig- en contract-ID's bieden aanknopingspunten voor nieuwe generaties en vrachtmissies.

De adaptergrens houdt accounts en cloudopslag buiten de simulatie. Een toekomstige cloudadapter kan dezelfde opgeslagen toestand laden en bewaren. Een aparte onlinedienst kan scores uit specifieke simulatieresultaten afleiden zodra scoreregels zijn ontworpen.

De modellen en texturen worden procedureel opgebouwd. Gebouwen worden gebundeld per materiaal, struiken gebruiken instancing en statische schaduwen worden gecachet. De lage stand beperkt pixelresolutie, begroeiing en rook en schakelt schaduwen uit.
