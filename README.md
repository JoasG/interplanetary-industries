# Interplanetary Industries v0.1

Singleplayer managementgame voor desktopbrowsers met WebGL 2. Beheer een vroege Falcon 9-lanceerbasis aan de kust van Texas.

## Starten

Installeer Node.js 24 LTS en pnpm 11.25.0. Voer vanuit de projectmap uit:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [127.0.0.1:5173](http://127.0.0.1:5173/). Voor codewijzigingen kopieert `pnpm build` de bijgewerkte bestanden naar `dist/`. Herlaad daarna de pagina. `pnpm preview` serveert een bestaande build.

## Spelen en testen

1. Kies bij **Operations** een voorbereidingsplan en accepteer het contract.
2. Gebruik **20×** totdat de klok automatisch pauzeert. Kies **Launch Falcon 9**.
3. Volg de lancering en controleer de missie-uitkomst in **Operations** en de kasmutatie in **Activity log**.
4. Bestel een nieuwe raket, versnel de klok tot assemblage klaar is en accepteer een volgend contract.
5. Test bij **Saves** een handmatige checkpoint via **Save** en **Load** en een overdraagbare save via **Export JSON** en **Import JSON**. De browser opent aanwezige voortgang bij herladen in pauze. Autosaves en checkpoints horen bij dezelfde browser en site; gebruik JSON om te verhuizen.

Sleep om te draaien, sleep met de rechtermuisknop om te verplaatsen en scroll om te zoomen. **Spatie** pauzeert of hervat wanneer de focus buiten de bediening staat. **Facilities** zoomt in op de installatie. **Saves → Graphics → Low** verlaagt de grafische belasting.

```sh
pnpm test
pnpm build
```

De tests draaien zonder browser. Volg de stappen hierboven voor de 3D-weergave, de interface en de volledige spelcyclus.

## GitHub Pages

De workflow draait bij pushes naar `main` de tests en publiceert `dist/`. Stel eenmalig **Settings → Pages → Build and deployment → Source** in op **GitHub Actions**. Start de eerste publicatie via **Actions → Test and deploy to GitHub Pages → Run workflow**. De game verschijnt op [GitHub Pages](https://joasg.github.io/interplanetary-industries/). [GitHub-handleiding](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

Het ontwerp staat in [GAME_DESIGN.md](GAME_DESIGN.md), de technische opbouw in [ARCHITECTURE.md](ARCHITECTURE.md) en de ontwikkelstatus in [PROGRESS.md](PROGRESS.md). Het Falcon-model is een eigen interpretatie van de vroege Falcon 9. Spelcapaciteit en prijzen zijn voorlopige scenariowaarden. [NASA CRS-1 persdocument](https://www.nasa.gov/wp-content/uploads/2015/06/694074main_SpaceXCRS-1PressKit.pdf#page=24)
