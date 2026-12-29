# Projectstatus · v0.3.1c

Lokale technische stabilisatieupdate van Interplanetary Industries. v0.3.1b kreeg 7,5/10 in de playtest. De volgende grote update is v0.4. De uitwerking daarvan volgt na feedback op deze update. [Spelontwerp en roadmap](GAME_DESIGN.md)

## Huidige game

- Gulf Range heeft drie complexen, dertien betaalde vaste faciliteiten, één transporter erector en organische uitbreidingen. De speler start in 2010 met $50M en één lanceerklare Falcon 9 v1.0.
- Commerciële contracten betalen 20% bij acceptatie en het restant bij satellietvrijgave. Drie reproduceerbare aanbiedingen gebruiken payload, deadlines en voertuiggeschiktheid. Bij een verlopen geaccepteerd contract wordt het voorschot teruggeboekt.
- Complete raketorders en losse onderdelen gebruiken dezelfde gewogen productiebays. Hoofdorders sturen capaciteit, voorraadreservering, zichtbaar transport en exclusieve assemblage. Interne upgrades verkorten cycli en fysieke uitbreidingen voegen capaciteit toe.
- Integratie, platform-turnaround en automatische brandstofaanvulling gebruiken speltijd. Met betaalde capaciteit kunnen meerdere missies tegelijk voorbereid of gevlogen worden. De visuele sequens van 60 seconden gaat van uitrol naar satellietvrijgave.
- Acht managementmenu's, directe actielinks, camera en tracking, High/Medium/Low en lanceeraudio blijven beschikbaar. Developer Mode heeft aparte saves, zeven scenario's en onafhankelijke overrides. Save v5 en de bestaande v1–v4-migraties blijven in gebruik. [Starten en bedienen](README.md)

## Technische wijzigingen

De bedrijfsklok, lanceeroperaties, faciliteitsbeheer, orders, voorraad en logistiek hebben nu eigen modulegrenzen. De UI gebruikt dezelfde offertes, bezetting en productiewaarden als de simulatie. Hoogteberekening wordt gedeeld door plaatsing en terreinweergave. Vluchtmodellen en effecten zijn gescheiden van de camera en de presentatie van Gulf Range. [Systeemkaart en tests](ARCHITECTURE.md)

## Bekende beperkingen en ontwerpafwijkingen

- De start-SVG is het maatvaste uitgangspunt voor Gulf Range. Interne gebouwcentra, lokale wegen, poelen en de positie van de testopslag wijken af sinds de goedgekeurde wereldrevisies. De game gebruikt de bestaande plaatsing en modellen.
- De deadlinebriefing voor v0.3 liet terugboeking van het voorschot open. De huidige game doet die terugboeking zonder extra boete. De commerciële lanceercyclus gebruikt vaste gescripte LEO-vluchten die bij voltooiing slagen.
- De Developer Mode-optie **Ignore launch cooldown** omzeilt de actieve pad- en brandstofwachttijden. Het oudere bijschrift noemt nog een toekomstige cooldown.
- De aanbiedingsgenerator, padweergave en opslagvalidatie gaan uit van de huidige voertuigfamilie, LEO en Gulf Range. Meerdere voertuigtypen op verschillende locaties vragen aanvullende koppeling bij de implementatie van die mijlpalen.

## Releasecontrole

- Voor en na de reorganisatie slagen de 38 Node-tests. De statische build slaagt.
- Een eenmalige vergelijking met v0.3.1b voor de zeven scenario's geeft 63 identieke save-snapshots inclusief decodeer/encodeerrondgang en 1.197 identieke managementpanelweergaven.
- Geïsoleerd Chromium op 1440 × 900 doorliep een Pages-projectpad met beide terreintexturen, acht menu's, directe links, offertes, prioriteit, presets, gebouwuitbreidingen en herladen tijdens productie, vracht en vlucht. Developer Mode, gescheiden save-slots, missiebetaling en cameraterugkeer met twee missies slagen zonder JavaScript- of WebGL-fouten. De screenshots van groei, kust en separatie zijn visueel gecontroleerd. De audiocontrole mat afteltonen en de inzet van motorgeluid.
- GitHub-publicatie, andere browsers en GPU's, langdurige prestatiemetingen en een luistertest vallen buiten deze releasecontrole.
- De lokale releasebuild staat op [poort 5187](http://127.0.0.1:5187/). Releasehistorie tot en met v0.3.1b staat in het [archief](design/archive/PROGRESS_through_031b.md).
