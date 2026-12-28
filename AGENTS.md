# Ontwikkelregels

- Werk uitsluitend in Interplanetary-Industries. Gebruik voor deze game een eigen GitHub-repository zodra de designer om publicatie vraagt.
- De designer beslist over spelontwerp. Gebruik [GAME_DESIGN.md](GAME_DESIGN.md) en de lokale `STARBASE_REFERENCE.webp` indien aanwezig als bron voor eisen en grafische richting.
- Werk zelfstandig, sequentieel en zonder subagents. Lees per sessie alleen de relevante bestanden. Gebruik compacte updates.
- Houd simulatie, Three.js-weergave, UI en opslag gescheiden. Plaats voorlopige spelwaarden in `src/data/` en aardse locaties in `src/worlds/`.
- Houd de desktopgame statisch publiceerbaar, met eigen of correct gelicentieerde assets en zo weinig mogelijk afhankelijkheden.
- Test gewijzigde spelregels en hoofdflows. Houd [PROGRESS.md](PROGRESS.md) actueel. Raadpleeg [ARCHITECTURE.md](ARCHITECTURE.md) voor moduleverantwoordelijkheden en [README.md](README.md) voor start, tests en publicatie.
