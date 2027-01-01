# Interplanetary Industries v0.4c

Singleplayer managementgame voor desktopbrowsers met WebGL 2. Beheer vroege Falcon 9-operaties in Gulf Range, een fictieve kustregio met drie industriële complexen.

## Lokaal starten

Gebruik Node.js 24 LTS en pnpm 11.25.0. Voer dit uit vanuit de projectmap.

```sh
pnpm install --frozen-lockfile
PORT=5187 pnpm dev
```

Als de bestaande afhankelijkheden al aanwezig zijn, kun je ook `node scripts/build.js` en `PORT=5187 node scripts/serve.js` gebruiken.

Open [de lokale game](http://127.0.0.1:5187/). Na codewijzigingen werkt `pnpm build` de bestanden in `dist/` bij. Herlaad daarna de pagina. `pnpm preview` serveert een bestaande build.

## Spelen

1. Kies bij **Contracts** een passend contract. Je ontvangt 20% voorschot en ziet de uiterste lanceerdatum.
2. Bestel bij **Production** een complete Falcon 9 of losse onderdelen. Een raketorder gebruikt aanwezige voorraad en bestelt de ontbrekende onderdelen. **Inventory** toont opslagruimte en leveringen. Gebruik **20×** of **100×** om de productie te versnellen.
3. Bij een vrije integratiepositie haalt een transportwagen de geassembleerde raket op. Zodra de raket in **Fleet** als beschikbaar bij integratie staat, kies je bij het geaccepteerde contract **Start launch**. Met twee gereedstaande raketten kun je kiezen welke vliegt.
4. Volg de missie in **Missions**. Je kunt tijdens het volgen vrij draaien en zoomen, stoppen en later weer aansluiten. Bij aflevering ontvang je het restant van de contractwaarde. **Finances** geeft de boekingen, komende vaste lasten en maandresultaten.
5. Kies in **R&D → Technology** de boom van Falcon 9 v1.1 en start een beschikbaar project. Gebruik **Projects** voor prioriteit, pauze en onderdeelorders. Na de eerste engineeringfase is het experimentele onderdeel ook bestelbaar via Production. Later volgen fysieke tests en kwalificatie. De fabrieken vervoeren voltooide prototypes automatisch naar Palmetto Range. **Testing** toont de vrije teststanden, vereisten, duur en prijs. Start de volgende test zodra het prototype beschikbaar is. **Watch test** volgt optioneel de uitvoering. Inspectie, kleine reparaties en analyse gaan automatisch. Bruikbare prototypes staan in **Inventory**.
6. Breid onder **Facilities** een knelpunt uit. Open het **Research & Development Center** voor de afzonderlijke capaciteits- en efficiency-upgrades van beide afdelingen.

Gebruik **Missions → Active & scheduling** voor een dedicated testvlucht. De testvlucht gebruikt een beschikbare raket en verbetert toekomstige betrouwbaarheidsrevisies. De eerste succesvolle testvlucht is optioneel vóór commerciële inzet. **Flight history** toont resultaten, pogingnummers en vluchtnummers. Een commerciële afbreking vraagt inspectie voordat dezelfde raket weer inzetbaar is. Reputatie staat in **Overview** en bepaalt de waarde van nieuw gegenereerde contracten.

Na kwalificatie kun je onder **R&D → Technology** een ontwikkelingsrichting en optioneel budget kiezen. **Projects** toont prioriteit, budget, voortgang en eventuele validatietest. Verhoog een budget met de snelknoppen of een bedrag in miljoenen en klik **Resume project**. Onder **Inventory** en **Fleet** geeft **Upgrade to latest revision** een offerte voor technisch geschikte hardware. Generaties kun je bewaren of terugzetten onder **R&D → Technology**.

Je begint met $50M, de betaalde Gulf Range-faciliteiten en één lanceerklare raket. Voor een cyclus met nieuwbouw kun je eerst met die startraket vliegen en daarna een nieuwe raket voor een volgend contract bestellen. Lanceer vóór de contractdeadline. Als een ongebruikt contract verloopt, wordt het voorschot teruggeboekt.

## Bediening en opslag

Sleep om te draaien, sleep met de rechtermuisknop om te verplaatsen en scroll om te zoomen. **Home** toont de regio, **1–3** openen de complexen en **Camera location** biedt dezelfde standpunten. **Spatie** pauzeert of hervat buiten invoervelden en knoppen. De knop **Management panel** klapt het paneel in. **H** of **C** verbergt en herstelt de interface. **Escape** herstelt de interface of stopt het volgen van de missie.

Onder **Settings** staan Low, Medium en High, lanceervolume, dempen en automatisch volgen van nieuwe lanceringen. High is de standaard. **Save now** en autosave gebruiken hetzelfde lokale slot. Gebruik **Export JSON** en **Import JSON** om een opslag naar een andere browser of poort te verplaatsen. Bij laden en bij het verlaten van het tabblad pauzeert het spel. Saves v1–v9 worden bij laden naar v10 omgezet. JSON-bestanden vanaf v6 vermelden of ze bij de normale game of Developer Mode horen.

## Developer Mode

Open [de testwereld](http://127.0.0.1:5187/?dev=1) of gebruik **Ctrl+Shift+D**. Als je browser die combinatie reserveert, gebruik dan **Ctrl+Alt+D** (op macOS **Control+Option+D**). Klik op **Developer Test World** om het paneel te openen. Gebruik dezelfde sneltoets of **Exit Developer Mode** om terug te gaan.

Kies een scenario en klik **Start fresh scenario** om het vanaf het begin te testen. Het spel start in pauze. Voor een herhaalbare lancering kies je **Launch Testing**, zet je de volgende poging op **Force success**, accepteer je een passend contract en klik je op **Start launch**. De vlucht duurt 60 seconden speeltijd. Na aflevering kun je meteen met de volgende beschikbare raket en een volgend contract testen. **Reset active mission** geeft het geaccepteerde contract en de ingezette raket terug en boekt de lanceerkosten terug, mits er een vlootpositie vrij is.

- **Normal Gameplay** en **Economy Testing** starten met de normale regels.
- **Production Testing** en **Facility Testing** heffen alleen de kasblokkades op. De kosten blijven zichtbaar in het kasboek.
- **Logistics Testing** begint met één complete set onderdelen bij de fabrieken. Bestel een raket om ze over de weg te laten leveren.
- **Stress Testing** begint met betaalde uitbreidingen en meerdere betaalde productieorders binnen de normale capaciteit.
- **Maximize facilities** doorloopt de ontworpen bouw- en upgrade­stappen via de normale aankoopregels. De beschikbare interne efficiency-upgrades hebben per faciliteit een vast eindniveau.

Onder **R&D** kun je engineering versnellen of direct afronden, prototypeorders direct voltooien en kwalificatie simuleren. **Instant research** en **Instant prototype production** gelden voor uitvoerbaar werk. **Instant transport** gebruikt dezelfde vrachtorders als normaal. **Open research upgrades** brengt je naar de afdelingen onder Facilities. Onder **Continuous development** kun je v1.1 vrijgeven voor tests, een onderzoeksfase afronden of een budget- of potentieellimiet simuleren. De groepen **Testing** en **Missions** laten je de uitkomst van één test of poging kiezen. **Economy** laat je reputatie instellen. Een uitkomstkeuze gaat op bij het starten van de test of poging.

Alle schakelaars zijn onafhankelijk. Automatische contractvernieuwing verlengt geaccepteerde contracten bij hun deadline zonder nieuw voorschot. **Ignore launch cooldown** slaat turnaround en automatische brandstofaanvulling over. De integratievoorbereiding loopt in speltijd door. **Reset test world** herstelt de startsituatie en schakelt de overrides uit. De testwereld gebruikt een eigen lokaal saveslot. Vaste schakelaars blijven in het huidige tabblad behouden bij herladen. Een nog ongebruikte uitkomstkeuze geldt voor de huidige testsessie.

## Tests en GitHub Pages

```sh
node --test tests/*.test.js
node scripts/build.js
```

Kies voor een gerichte controle bijvoorbeeld `node --test tests/operations.test.js`. De [systeemkaart](ARCHITECTURE.md) koppelt onderwerpen aan de relevante testbestanden. Zie [PROGRESS.md](PROGRESS.md) voor de uitgevoerde releasecontroles.

Start voor de UI- en 3D-controles de gebouwde game op poort 5187 en draai `pnpm test:browser`. De test gebruikt Playwright, Chromium en een tijdelijk profiel. Het Pages-projectpad wordt lokaal nagebootst. Gebruik bij een aanwezige externe Playwright-installatie `PLAYWRIGHT_MODULE` en zo nodig `CHROMIUM_EXECUTABLE` en `CHROMIUM_ANGLE`. Zet `PORT` voor een afwijkende serverpoort en `BROWSER_SCREENSHOT_PREFIX=.browser/controle` om schermafbeeldingen op te slaan. Met `BROWSER_V04C_ONLY=1` draai je alleen de v1.1- en doorlopende-R&D-controle.

De statische build kopieert de game, de gebruikte Three.js-modules en de terreinassets naar `dist/`. De GitHub-workflow voert tests en build uit. Een push naar `main` activeert de bestaande Pages-publicatie.

De [v0.3-ontwerpkit](design/v0.3/README.md) bevat de schaalvaste plattegronden en referenties. Zie ook [GAME_DESIGN.md](GAME_DESIGN.md) en [ARCHITECTURE.md](ARCHITECTURE.md).
