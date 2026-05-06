# Architektur

## Komponenten
- `src/config/search-profiles.ts`: Suchprofile und Meta-Grenzen
- `src/collectors/lastminute-url-builder.ts`: URL-Aufbau
- `src/collectors/lastminute-playwright-collector.ts`: Browserlauf + Extraktion
- `src/normalizers/normalize-lastminute-offer.ts`: Parsing und Normalisierung
- `src/scoring/score-offer.ts`: Score-Berechnung
- `src/output/write-json.ts`: JSON-Persistenz
- `src/run-travel-scan.ts`: Orchestrierung

## Datenfluss
1. Profile laden
2. Search-URL bauen
3. Seite laden (Playwright)
4. Angebotskarten lesen
5. Felder parsen
6. Normalisieren auf `TravelOffer`
7. Filter anwenden
8. Dedupe anwenden
9. Score berechnen
10. `output/offers.json` schreiben
