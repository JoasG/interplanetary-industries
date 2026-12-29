# Architectuur

| Module | Verantwoordelijkheid |
| --- | --- |
| `src/data/` | Spelwaarden, faciliteitscatalogus, capaciteitsdelta's en grafische presets. |
| `src/systems/operations.js` | Bestaande contract- en missielus, kasboek, tijd, fysieke uitbreidingen en voertuigstatus. |
| `src/worlds/earth-layout.js` | Maatvaste Gulf Range, vaste faciliteits-ID's en verbonden wegennet met benoemde bogen en expliciete knopen. |
| `src/worlds/expansion.js` | Deterministische plaatsing, terrein- en wegcontrole, toegangswegen en symbolische buffers rond teststanden. |
| `src/worlds/earth-terrain.js` | Kustgrens, terreinhoogtes, tegels en instanced vegetatie per preset. |
| `src/rendering/` | Three.js-omgeving, campusmodellen, rails, cameraframing, Falcon 9 en lanceerpresentatie. |
| `src/ui/` | Managementdashboard, uitbreidingsprijzen, zoomsnelkoppelingen en cinematic modus. |
| `src/saves/local.js` | Eén lokaal slot, JSON import/export, schemaversie 3 en migratie van v1 en v2. |
| `scripts/` | Statische build en lokale HTTP-server. Relatieve URL's ondersteunen GitHub Pages-projectpaden. |

De complexcentra en het regionale netwerk volgen de start-SVG in meters. De interne posities en rijroutes volgen de logistieke erven van v0.3a.1. Gebouwen, erven en railbed delen een plaatselijk geëgaliseerd terrein. Het speelbare cameragebied is circa 6 × 6 km. Grove achtergrondtegels laten de horizon doorlopen. Wegstroken volgen de gerenderde terreindriehoeken. Het netwerk is toegankelijk via `roadNetwork(expansions)`.

`industrial-buildings.js` bouwt gesloten dakprofielen, productiehallen, kantoren en functievleugels. `spaceport.js` bouwt de installatiegroepen, verharde erven en hun inrichting. De geometrie wordt per materiaal gebundeld. `coastal-foliage.js` genereert het gedeelde gebladerte voor vaste, gekruiste vlakken. Terreintegels mengen verschoven samples van de twee lokale CC0-texturen.

`expansion.js` koppelt de aankoopvolgorde per faciliteit aan relatieve bouwposities, afmetingen en bouwvormen. Een interne upgrade houdt zijn aankoop-ID en telt mee voor de capaciteit. Hij heeft geen eigen gebouw. Onbruikbare reserveringen bij productie- en ondersteunende gebouwen vallen terug op een interne ingreep. Een nieuwe teststand vereist een vrije standplaats én een aansluitbare weg. De save bewaart de faciliteits-ID's in aankoopvolgorde. Bij het laden van een v0.3a-save worden de gekochte capaciteiten opnieuw geplaatst volgens de nieuwe indeling. Kas en operatie volgen de bestaande save. Gebouwen met hetzelfde aankoop-ID maar een andere plaatsing worden bij import opnieuw opgebouwd.

De renderer groepeert geometrie per materiaal en gebruikt instancing en frustum-culling. Presets veranderen resolutie, begroeiingsdichtheid, schaduwen, zichtafstand en effecten. Water en lucht zijn statisch. De lucht wordt vanuit kijkrichtingen getekend en blijft zichtbaar als objecten door de clipgrens verdwijnen. De camera verplaatst het orbitdraaipunt en het camerastandpunt samen met het actieve voertuig. Na separatie verschuift het draaipunt naar de tweede trap.

De kalender loopt op 1× met 72 spelminuten per echte seconde. Uitrol, countdown en ascent gebruiken vaste visuele snelheden en respecteren pauze. Opslag en presets gebruiken aparte sleutels. De klok pauzeert als het tabblad verborgen wordt. De fase in de save bepaalt de positie van het voertuig bij hervatten.
