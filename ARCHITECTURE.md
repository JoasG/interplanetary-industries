# Architectuur

| Module | Verantwoordelijkheid |
| --- | --- |
| `src/data/` | Scenario, tijdsbalans, raket-, contract- en faciliteitsdefinities en grafische presets. |
| `src/core/clock.js` | Spelminuten omzetten naar kalender en leesbare duur. |
| `src/systems/operations.js` | Kasboek, contractvereisten, productie, voorbereiding, countdown en missie-uitkomst. Draait ook in Node. |
| `src/worlds/` | Regionale topografie, wegen, faciliteitsposities en onbebouwde uitbreidingslocaties op meterschaal. |
| `src/rendering/` | Three.js-camera, lucht en water, industriële modellen, voertuigposes en lanceereffecten. |
| `src/ui/` | Managementdashboard, bediening, regionale navigatie en cinematic modus. |
| `src/saves/local.js` | Lokale autosave en checkpoint, JSON import/export, schemaversie 2 en migratie van v1. |
| `src/main.js` | Verbindt de simulatieklok met invoer, rendering en autosave. |
| `scripts/` | Statische build en lokale HTTP-server. Relatieve URL's ondersteunen GitHub Pages-projectpaden. |

De simulatie beheert stabiele voertuig-, contract- en missie-ID's. Bedragen zijn gehele USD, massa is kg en tijd is in spelminuten. Countdown en ascent bewaren hun eigen animatietijd. Uitrollen, oprichten en tanken volgen uit de geboekte voorbereidingstijd. De geserialiseerde seed bepaalt kansuitkomsten. De opslagadapter kan later worden vervangen zonder de simulatie aan te passen.

Aardse faciliteits-ID's verwijzen naar locaties per complex. Dezelfde werelddata bevatten gereserveerde onbebouwde terreinen voor latere automatische plaatsing. Wegstroken volgen de hoogte van de gerenderde terreindriehoeken. Het terrein gebruikt tegels voor frustum-culling en herhaalde, gelicentieerde albedokaarten voor oppervlaktevariatie. [Terreinbronnen](assets/terrain/SOURCES.md)

Begroeiing gebruikt instancing en afstandsdetails. Gebouwdetails worden per campus en materiaal gegroepeerd en op afstand verborgen. Low, Medium en High bepalen renderbuffer, schaduwen, kijkafstand, begroeiing, details en effecten. De renderer cachet lokale schaduwen en tekent bij pauze opnieuw als het beeld verandert. De lucht gebruikt kijkrichtingen en kan buiten het zichtbereik van de grond blijven.

Bij volgen worden het camerastandpunt en het orbitdraaipunt met dezelfde voertuigverplaatsing opgeschoven. Rotatie en zoom blijven onder controle van de speler. Latere werelden kunnen eigen plaatsings- en transportmodules gebruiken.
