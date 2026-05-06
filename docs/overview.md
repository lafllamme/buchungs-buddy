# Projektüberblick

BuchungsBuddy sammelt deterministisch Lastminute-Pauschalreisen (Flug + Hotel) von `booking.lastminute.com` und schreibt strukturierte Ergebnisse nach `output/offers.json`.

## Warum deterministisch
- Reproduzierbare URL-Parameter statt zufälligem Klicken
- Klare Selektoren (`data-testid="details"`)
- Harte Regeln für Filterung und Ausschluss
- Nachvollziehbare Scoring-Formel

## MVP Scope
- Destination: `GR`
- Datum: `2026-06-05` bis `2026-06-15`
- Origin: `CGN`
- Search mode: `DP`
- Sortierung: `price_asc`
- Verarbeitung: erste 20 Angebotskarten
