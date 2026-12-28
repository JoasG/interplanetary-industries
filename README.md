# Interplanetary Industries v0.2

Singleplayer managementgame voor desktopbrowsers met WebGL 2. Beheer vroege Falcon 9-operaties in Gulf Range, een fictieve kustregio met drie industriële complexen.

## Starten

Installeer Node.js 24 LTS en pnpm 11.25.0. Voer vanuit de projectmap uit:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [127.0.0.1:5173](http://127.0.0.1:5173/). Voor codewijzigingen kopieert `pnpm build` de bijgewerkte bestanden naar `dist/`. Herlaad daarna de pagina. `pnpm preview` serveert een bestaande build.

## Spelen en testen

1. Kies bij **Operations** een contract en een beschikbaar voorbereidingsplan.
2. Bekijk bij normale snelheid de uitrol, het oprichten en het tanken. Gebruik **20×** om sneller naar de lanceergereedheid te gaan. De klok pauzeert automatisch.
3. Kies **Start countdown**. Draai of zoom rond de raket terwijl deze wordt gevolgd. Controleer de missie-uitkomst en de kasmutatie in **Activity log**.
4. Kies **Manufacture Falcon 9**, versnel de klok tot de productie klaar is en accepteer een volgend contract.
5. Gebruik **Saves** voor de handmatige checkpoint en JSON-export/import. v0.1-saves worden bij laden gemigreerd. Bij herladen staat de klok in pauze. Browseropslag hoort bij dezelfde browser en site; gebruik JSON om te verhuizen.

Sleep om te draaien, sleep met de rechtermuisknop om te verplaatsen en scroll om te zoomen. **Spatie** pauzeert of hervat wanneer de focus buiten de bediening staat. **Camera location** springt naar het regio-overzicht of een complex. **Facilities** zoomt in op een installatie. Met **C** verberg je de interface; herstel deze met **C** of **Escape**. Kies bij **Saves → Graphics** tussen Low, Medium en High.

```sh
pnpm test
pnpm build
```

De tests draaien zonder browser. Volg de stappen hierboven voor de 3D-weergave, de interface en de volledige spelcyclus.

## GitHub Pages

De workflow draait bij pushes naar `main` de tests en publiceert `dist/`. Stel eenmalig **Settings → Pages → Build and deployment → Source** in op **GitHub Actions**. Start de eerste publicatie via **Actions → Test and deploy to GitHub Pages → Run workflow**. De game verschijnt op [GitHub Pages](https://joasg.github.io/interplanetary-industries/). [GitHub-handleiding](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

Het ontwerp staat in [GAME_DESIGN.md](GAME_DESIGN.md), de technische opbouw in [ARCHITECTURE.md](ARCHITECTURE.md) en de ontwikkelstatus in [PROGRESS.md](PROGRESS.md). Het Falcon-model is een eigen interpretatie van de vroege Falcon 9. Spelcapaciteit en prijzen zijn voorlopige scenariowaarden. [NASA CRS-1 persdocument](https://www.nasa.gov/wp-content/uploads/2015/06/694074main_SpaceXCRS-1PressKit.pdf#page=24)
