# Travel Deal Collector Skill (Chrome MCP)

## Ziel
Deterministischer Collector für Pauschalreisen (Hotel + Flug) von `booking.lastminute.com` mit JSON-Output in `output/offers.json`.

## Laufweg
Chrome MCP ist der einzige produktive Datenpfad.

## Parameter
Eingabe-Konstanten werden über `.env` gesetzt:
- `LM_COUNTRY_CODES`
- `LM_VACATION_START`, `LM_VACATION_END`
- `LM_PREFERRED_START`, `LM_PREFERRED_END`
- `LM_MIN_NIGHTS`, `LM_MAX_NIGHTS`
- `LM_NIGHTS_CANDIDATES`
- `LM_ADULTS`, `LM_ROOMS`
- `LM_MAX_PRICE_PER_PERSON`
- `LM_MAX_OFFERS`

## Run
1. Discovery-Jobs generieren:
```bash
npm run jobs
```
   Dabei entsteht auch `output/date-matrix.json`.
2. Nach vorhandenen Discovery-Exports die konkreten Search-Jobs erzeugen:
```bash
npm run jobs:search
```
3. Mit dem Statuslauf fehlende Exporte identifizieren:
```bash
npm run jobs:status
```
4. Discovery-/Search-Exports via Chrome MCP unter `output/chrome-mcp/` speichern.
5. Aggregierten Scan ausführen:
```bash
npm run scan
```

## Parsing
- `ratingScore`, `ratingText`, `reviewCount` aus Kartentext
- `stars` aus `img[src*="sun.svg"]` je Karte (`starsFromSun`)
- `pricePerPerson` aus `€ p. P.`, `priceTotal = pricePerPerson * 2`

## Output
- `output/offers.json`
- `output/discovery.json`
- `output/rejected-offers.json`
