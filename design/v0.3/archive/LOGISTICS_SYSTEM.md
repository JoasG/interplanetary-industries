# Logistics
## REQUIRED
Functionele transporten onderdeel productie: engine/structures → assembly, complete rocket → HIF → pad. Meerdere motoren per truck. Standaard truck voor kleine delen, speciaaltransport voor grote stages, transporter erector voor rollout/erection. Vaste routes langs wegennet, voertuigen verschijnen/verdwijnen bij gebouwen, geen laadanimatie. Geen decoratief bewegend verkeer, geparkeerde auto's toegestaan. Geen truck aankoop/beheer, geen traffic physics, geen tracking trucks. Animaties altijd normale visuele snelheid, niet overslaan of versnellen bij 100×. 
## FLEXIBLE
Voorgesteld: levering pas bij aankomst beschikbaar; persist cargo, route, progress, destination reservation; pause/resume/save correct. Parallel transport toegestaan, batching motoren, geen onbedoelde bottleneck bij 100×. Test throughput; gebruik korte maar geloofwaardige vaste visuele reistijden, geen exacte werkelijke snelheid verplicht. Simulatieklok en visuele transportklok scheiden. Geen teleport van actieve cargo. Geen R&D transport in v0.3, maar routegraph uitbreidbaar.

## v0.3.1b

Assemblageplaatsen verwerken één raket tegelijk. De HIF heeft aparte integratieplaatsen die tijdens transport naar de HIF, verblijf en operationele voorbereiding bezet zijn. Een prioriteitswijziging verandert de fabrieksverdeling en de keuze voor de volgende geschikte assemblageplaats. Rijdende vracht en gestarte assemblage maken de lopende stap af.
