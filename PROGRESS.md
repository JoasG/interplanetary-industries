# Voortgang

## v0.1 · Aards prototype

- Speelbare contractcyclus met voorbereiding, lanceervenster, 3D-lancering, uitbetaling, voertuigverlies en vervangingsorder.
- Aardse kustscène met Falcon 9 v1.0, lanceerplatform, assemblagehal, opslag en afgeleide infrastructuur. Vrije camera en lanceervolging.
- Bedrijfskapitaal, klok, vier tijdstanden, activiteitenlog, vloot, faciliteiten en grafische instellingen.
- Versiegebonden autosave, handmatige checkpoint, JSON-export/import en reset.
- Statische build en GitHub Pages-workflow. GitHub Pages gebruikt de eigen repository `JoasG/interplanetary-industries`.

## Verificatie

- Tien Node-tests voor de contractcyclus, kas, voorwaarden, tijd, missie-uitkomsten en opslag.
- Chromium met WebGL 2 op macOS getest op 1440 × 900 en 1200 × 760. Gecontroleerd op een Pages-achtig subpad met camera, lancering, hervatten vanuit autosave midden in de vlucht, uitbetaling, opvolgende order, checkpoint, JSON-import/export en reset.
- Statische build lokaal opgebouwd en geserveerd. De Pages-workflow bouwt en publiceert vanuit `main`.

## Beperkingen

- Eén herhaalbaar commercieel contract en tegelijk één voertuig, één assemblageorder of één missie. Geen doorlopende exploitatiekosten. Kapitaalgebrek kan na herhaalde mislukkingen een nieuwe order blokkeren.
- Ascent is visueel gesimuleerd, met een samengevatte missie-uitkomst. De kust en gebouwen zijn procedureel gemodelleerd op basis van de stijlreferentie.
- Prestatie en browsercompatibiliteit buiten het geteste systeem moeten nog worden gemeten.

## Eerstvolgende stap

Laat de designer enkele opeenvolgende lanceringen spelen en beoordeel de voorbereidingstijd, kasruimte, camerabeweging en leesbaarheid. Gebruik die feedback voor de eerste v0.2-ontwerpkeuzes.
