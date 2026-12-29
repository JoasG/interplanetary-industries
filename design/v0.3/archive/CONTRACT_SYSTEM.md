# Contracts
## REQUIRED
Exact 3 beschikbare aanbiedingen, automatisch nieuwe genereren/vervangen. Meerdere geaccepteerde contracten tegelijk. Fictieve missies met echte opdrachtgevers NASA, ESA, NOAA, JAXA, SES, Intelsat, Eutelsat, Iridium, US government, universities. Era-appropriate, één orbital destination in v0.3, payload mass affects compatibility; soms te zwaar (zichtbaar incompatibel), geen Crew Dragon in 2010. Zwaarder gemiddeld meer inkomsten. Meestal deadline 5–12 maanden. 20% betaling bij acceptatie, 80% bij succesvolle deployment. Geen reputatie per klant, geen reliability of mislukte missies in v0.3. 
## FLEXIBLE
Voorstel: LEO als enige bestemming, F9 v1.0 payloadlimiet voorlopig 10,450 kg (historische waarde nog verifiëren); configureer, niet hardcode. Contractwaarden circa $43–65M, prijsfunctie met mass + variatie; niet historisch. Seeded generator, unieke ID, client, mission type, mass, destination, offer expiry, launch deadline, status, assigned rocket. Incompatibel aanbod niet accepteren zolang geen passende raket. Vervang verlopen/geaccepteerde aanbiedingen, voorkom alle drie permanent onhaalbaar. Deadline overschrijding: voorstel contract annuleren en voorschot terugboeken zonder extra boete; nog niet expliciet goedgekeurd, configureer en documenteer. Geen harde tijdsdruk. Geen dubbel voorschot/eindbetaling. 
## DEFERRED
Meer bestemmingen, fairing volume, multi payload, reuse mass tradeoff, reliability requirements, Starlink/crew/Mars contracts.

## v0.3.1b

Contracten kunnen optioneel een passende productieorder of raket reserveren. Contracts en Missions gebruiken hetzelfde lanceercommando, dat de toewijzing, beschikbaarheid, deadline en $3,5M lanceerkosten controleert. Tijdens voorbereiding en vlucht is het contract toegewezen. Satellietvrijgave boekt het resterende bedrag één keer.
