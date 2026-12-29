# Launch sequence
## REQUIRED
Scripted, no physical flight sim, standard prep no selectable checks. Total 60 real seconds: prep 15, flight 45. All succeed. Separate simple space scene with Earth curvature, gradual sky-to-space, scripted altitude/speed/mission clock, current/next phase timeline, sound effects (motor/countdown/launch), visible satellite deployment optional solar panels. No landing/reuse. Tracking orbit/zoom persists; leave/rejoin without stopping mission. Tracking launch automatically 1×, restore previous speed on exit. Pause when tab inactive. No failure animation or reliability.
| Phase | seconds |
|---|---:|
| Rollout | 5 |
| Erection | 4 |
| Fueling | 3 |
| Countdown | 3 |
| Liftoff | 5 |
| Ascent/pitch | 12 |
| MECO/separation | 4 |
| Second stage ignition | 3 |
| Fairing separation | 3 |
| Orbital flight | 10 |
| SECO | 2 |
| Payload deployment | 6 |
## FLEXIBLE
Phase split adjustable within 15/45 totals. Separate real visual time from accelerated business time; mission clock represents compressed flight, not actual elapsed seconds. Rocket assignment/launch costs once, payout once at deployment, pad release and fleet consumed once. Persist phase/time/mission IDs. Transport from assembly to HIF separate from 15s rollout. Sound volume/mute; licensed assets. No historical telemetry verified; approximate credible curves, no exact claims.

## Operationele planning in v0.3.1b

Een speler start via Contracts of Missions. Dezelfde handeling boekt een geschikte raket in de HIF, een pad, automatische brandstofbeschikbaarheid en beide lanceerkosten. De voorbereiding duurt 6 speldagen, of 4,5 met tooling. Daarop volgt de bestaande visuele 15/45-sequens. De HIF-plek komt vrij bij de start van uitrol. Gereserveerde platforms zijn bezet tot de missie is afgerond en gaan dan afzonderlijk in turnaround. De tankfarm vult per geboekte lancering parallel aan vanaf het einde van voorbereiding. De basisreserve ondersteunt één lancering, elk uitgebreid paar vaten voegt een extra reserve toe. De speler beheert geen zichtbare brandstofvoorraad. Developer Mode kan aanvul- en turnaroundwachttijden overslaan. Een bestelling of vlootreservering kan zolang de raket nog niet in missievoorbereiding is.

De eerste vijf seconden na liftoff hebben een verticale baan. Daarna bouwt de horizontale snelheid geleidelijk op. De raket en vlam volgen de baantangent. De interstage is hol rond de tweede-trapmotor. De tweede trap heeft een gesloten schot en een verzonken vacuümnozzle. De kaart en tracking tonen ieder een eigen rakettraject wanneer twee pads operationeel zijn. De aftelling gebruikt technische tonen en de motoren gebruiken originele Web Audio-ruiseffecten.
