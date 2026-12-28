# Voortgang

## v0.2 · Gulf Range

- Eén kustregio met duinen, wetlands, hoofdweg en drie op kilometerschaal verbonden complexen. Elk complex heeft onbebouwde uitbreidingsruimte.
- Vroege Falcon 9 v1.0-infrastructuur, waaronder een lanceerplatform, horizontale integratiehangar, railtransporter, tankopslag, productiehallen en een afgelegen Merlin-teststand.
- Herbouwd Falcon-model, terreinmaterialen met CC0-texturen, lucht, water, lokale schaduwen en Low, Medium en High.
- Regionale en lokale camerastandpunten, zoom en orbit tijdens voertuigtracking en cinematic modus met C of Escape.
- Drie contracten met bedragen, ladingen en vereisten. Eigen productie, zichtbare uitrol, oprichten, tanken, countdown, lancering en betaling.
- Lokale v0.1-saves migreren naar versie 2 met behoud van kas, voertuig, missie en lopende tijd. De bestaande GitHub Actions-workflow publiceert updates vanaf `main`.

## Verificatie

- Zestien Node-tests en een geslaagde statische build.
- Geïsoleerde Chromium-test met WebGL 2 bij 1440 × 900 en 1200 × 760 op een Pages-achtig subpad. Gecontroleerd op de drie presets, regionale standpunten, cinematic modus, missiecyclus, orbit en zoom tijdens volgen, autosave tijdens opstijgen, productie, checkpoint, v2-export/import en v1-import.
- Screenshots van de regio, het lanceerplatform, Bayline Works, Palmetto Engine Range en de lancering staan lokaal in `.browser/`.
- In v0.1 reproduceerde een landinwaarts gericht camerastandpunt de zwarte vlek. Bij dezelfde pose verdwenen de zwarte bovenste samples toen alleen de far plane van 4.400 naar 9.000 meter werd verhoogd. De v0.2-lucht wordt vanuit kijkrichtingen geprojecteerd en is onafhankelijk van die clipgrens. Dezelfde pose met een far plane van 4.400 meter is in Chromium opnieuw gecontroleerd zonder zwarte samples.

## Grenzen van v0.2

- De productie telt één voertuig tegelijk. De Merlin-teststand en gereserveerde uitbreidingslocaties zijn onderdeel van de 3D-wereld. Beheer van testprogramma's en uitbreiding volgen in latere mijlpalen.
- De operatie en de beelden blijven vereenvoudigd. Lanceer- en testinstallaties zijn eigen modellen binnen een fictieve regio. De vroege Falcon 9-lanceringen dienen als basis voor het circa 47 meter hoge silhouet.
- Grafische prestaties op zwakkere hardware en compatibiliteit buiten het geteste systeem vragen nog een playtest.

## Eerstvolgende stap

De designer heeft v0.2 lokaal getest en voor publicatie goedgekeurd. Gebruik verdere feedback over landschap, close-ups, cameratracking en contracttempo voor de volgende ontwerpbeslissing.
