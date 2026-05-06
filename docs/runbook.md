# Runbook (Chrome MCP)

## Setup
```bash
npm install
```

## Inputparameter setzen
Zentrale Stellen:
- `.env`
- `.env.example`

Dort setzt du:
- `LM_COUNTRY_CODES` (`GR,IT,PT,ES`)
- `LM_VACATION_START`, `LM_VACATION_END`
- `LM_PREFERRED_START`, `LM_PREFERRED_END`
- `LM_MIN_NIGHTS`, `LM_MAX_NIGHTS`
- `LM_NIGHTS_CANDIDATES` (z. B. `7,10,12`)
- `LM_ADULTS`, `LM_ROOMS`
- `LM_MAX_PRICE_PER_PERSON`
- `LM_SEARCH_MODE=DP` für Hotel + Flug
- `LM_MAX_RAW_CARDS_PER_SEARCH`
- `LM_MAX_OFFERS`

## Discovery-Jobs erzeugen
```bash
npm run jobs
```

Ergebnis:
- `output/date-matrix.json`
- `output/discovery-jobs.json`

## Search-Jobs aus vorhandenen Discovery-Exports erzeugen
```bash
npm run jobs:search
```

Ergebnis:
- `output/search-jobs.json`

## Sammelstatus prüfen
```bash
npm run jobs:status
```

Ergebnis:
- `output/collection-status.json`
- zeigt fehlende `discovery`- und `search`-Exports für den Vollsammellauf

## Daten holen (Chrome MCP)
1. Öffne Discovery-URLs aus `output/discovery-jobs.json`.
2. Speichere Discovery-Exports unter `output/chrome-mcp/discovery/*.json` mit:
   - `job`
   - `discoveredDestinations`
3. Öffne daraus `pageType=search` URLs.
4. Speichere Search-Exports unter `output/chrome-mcp/search/*.json` mit:
   - `job`
   - `cards[].text`
   - `cards[].offerUrl`
   - `cards[].starsFromSun`
5. Nutze `npm run jobs:status`, um fehlende Dateien systematisch nachzuarbeiten.

## Scan ausführen
```bash
npm run scan
```

Optional:
```bash
CHROME_MCP_EXPORT_DIR=output/chrome-mcp npm run scan
```

## Ergebnis
- `output/offers.json`
- `output/discovery.json`
- `output/rejected-offers.json`
- Enthält u. a. `ratingScore`, `ratingText`, `reviewCount`, `stars`.
