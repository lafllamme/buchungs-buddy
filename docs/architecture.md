# Architektur

## Komponenten
- `src/config/search-profiles.ts`: Suchprofile und Meta-Grenzen
- `src/collectors/lastminute-url-builder.ts`: URL-Aufbau
- `src/collectors/lastminute-playwright-collector.ts`: Normalisierung gespeicherter Chrome-MCP-Search-Exports (Legacy-Dateiname)
- `src/normalizers/normalize-lastminute-offer.ts`: Parsing und Normalisierung
- `src/scoring/score-offer.ts`: Score-Berechnung
- `src/output/write-json.ts`: JSON-Persistenz
- `src/run-travel-scan.ts`: Orchestrierung

## Datenfluss
1. Profile laden
2. Search-URL bauen (`npm run jobs`)
3. Chrome DevTools MCP (oder manuell): Karten als JSON unter `output/chrome-mcp/search/` (optional Host-Helper **`npm run export:search-json`**)
4. `npm run scan`: Export-JSON einlesen
5. Felder parsen / normalisieren auf `TravelOffer`
6. Filter anwenden
7. Dedupe anwenden
8. Score berechnen
9. `output/offers.json` schreiben
