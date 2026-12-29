# Interplanetary Industries v0.3b

Singleplayer managementgame voor desktopbrowsers met WebGL 2. Beheer vroege Falcon 9-operaties in Gulf Range, een fictieve kustregio met drie industriële complexen.

## Lokaal starten

Gebruik Node.js 24 LTS en pnpm 11.25.0. Voer dit uit vanuit de projectmap.

```sh
pnpm install --frozen-lockfile
PORT=5187 pnpm dev
```

Open [de lokale game](http://127.0.0.1:5187/). Na codewijzigingen werkt `pnpm build` de bestanden in `dist/` bij. Herlaad daarna de pagina. `pnpm preview` serveert een bestaande build.

## Spelen

1. Kies bij **Contracts** een passend contract. Je ontvangt 20% voorschot en ziet de uiterste lanceerdatum.
2. Bestel bij **Production** een complete Falcon 9 of losse onderdelen. Een raketorder gebruikt aanwezige voorraad en bestelt de ontbrekende onderdelen. **Inventory** toont opslagruimte en leveringen. Gebruik **20×** of **100×** om de productie te versnellen.
3. Bij een vrije integratiepositie haalt een transportwagen de geassembleerde raket op. Zodra de raket in **Fleet** als **Flight-ready** staat, kies je bij het geaccepteerde contract **Start launch**. Met twee gereedstaande raketten kun je kiezen welke vliegt.
4. Volg de missie in **Missions**. Je kunt tijdens het volgen vrij draaien en zoomen, stoppen en later weer aansluiten. Bij aflevering ontvang je het restant van de contractwaarde. **Finances** geeft de boekingen, komende vaste lasten en maandresultaten.
5. Breid onder **Facilities** een knelpunt uit. De kaart vermeldt de prijs en capaciteitswinst. Uitbreidingen gebruiken de bestaande organische bouwposities en interne herinrichting.

Je begint met $50M, de betaalde Gulf Range-faciliteiten en één lanceerklare raket. Voor een cyclus met nieuwbouw kun je eerst met die startraket vliegen en daarna een nieuwe raket voor een volgend contract bestellen. Lanceer vóór de contractdeadline. Als een ongebruikt contract verloopt, wordt het voorschot teruggeboekt.

## Bediening en opslag

Sleep om te draaien, sleep met de rechtermuisknop om te verplaatsen en scroll om te zoomen. **Home** toont de regio, **1–3** openen de complexen en **Camera location** biedt dezelfde standpunten. **Spatie** pauzeert of hervat buiten invoervelden en knoppen. De knop **Management panel** klapt het paneel in. **H** of **C** verbergt en herstelt de interface. **Escape** herstelt de interface of stopt het volgen van de missie.

Onder **Settings** staan Low, Medium en High, lanceervolume, dempen en automatisch volgen van nieuwe lanceringen. High is de standaard. **Save now** en autosave gebruiken hetzelfde lokale slot. Gebruik **Export JSON** en **Import JSON** om een opslag naar een andere browser of poort te verplaatsen. Bij laden en bij het verlaten van het tabblad pauzeert het spel. Oudere saves worden bij laden naar het huidige formaat omgezet.

## Tests en GitHub Pages

```sh
pnpm test
pnpm build
```

De tests draaien zonder browser. Volg de spelstappen hierboven voor de 3D-weergave en camerabediening. Zie [PROGRESS.md](PROGRESS.md) voor de uitgevoerde browsercontroles. De statische build gebruikt relatieve assetpaden en past op een GitHub Pages-projectpad. De bestaande workflow draait bij pushes naar `main` de tests en publiceert `dist/`. De lokale v0.3b wacht op beoordeling.

De [v0.3-ontwerpkit](design/v0.3/README.md) bevat de schaalvaste plattegronden en referenties. Zie ook [GAME_DESIGN.md](GAME_DESIGN.md) en [ARCHITECTURE.md](ARCHITECTURE.md).
