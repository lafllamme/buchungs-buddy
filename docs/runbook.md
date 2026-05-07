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
- `LM_COUNTRY_CODES` (`GR,IT,PT,ES`) für Meta + Fallback
- `LM_DESTINATION_TAGS` (minimal mode), z. B.:
  - `GR,ES` (country-wide/all)
  - oder explizit `GR:TAG_CRETA,GR:TAG_RODI,ES:TAG_MALLORCA`
- `LM_PREFERRED_START`, `LM_PREFERRED_END`
- `LM_MIN_NIGHTS`, `LM_MAX_NIGHTS` (Filter auf normalisierte Offers)
- `LM_ADULTS`, `LM_ROOMS`
- `LM_MAX_PRICE_PER_PERSON`
- `LM_SEARCH_MODE=DP` für Hotel + Flug
- `LM_MAX_RAW_CARDS_PER_SEARCH`
- `LM_MAX_OVERALL_OFFERS` (finales `offers.json` Cap)
- `LM_MAX_SEARCH_OFFERS` (Cap pro Search-Export vor globaler Merge/Dedupe)

Legacy/no-op in minimal mode:
- `LM_VACATION_START`, `LM_VACATION_END`
- `LM_NIGHTS_CANDIDATES`
- `LM_MAX_OFFERS` (nur Fallback, wenn `LM_MAX_OVERALL_OFFERS` fehlt)

MCP / Exporte:
- `CHROME_MCP_EXPORT_DIR` — Root (Standard `output/chrome-mcp`); Search-JSON liegt in `…/search/`
- `LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1` — kein Löschen alter `search/*.json` bei `npm run jobs` / `jobs:search`

## Search-Jobs erzeugen (direkt, ohne Discovery)
```bash
npm run jobs
```

Vor dem Schreiben der Job-Dateien werden **alle** bisherigen MCP-Search-Exports unter `<CHROME_MCP_EXPORT_DIR>/search/*.json` gelöscht (frischer Lauf). Logs zeigen die Anzahl. Überspringen: `LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1` in `.env`.

Ergebnis:
- `output/search-jobs.json`
- `output/search-job-urls.json`

## Sammelstatus prüfen
```bash
npm run jobs:status
```

Ergebnis:
- `output/collection-status.json`
- zeigt fehlende `search`-Seiten für den Vollsammellauf

## Daten holen (Chrome MCP)
1. Öffne Search-URLs aus `output/search-job-urls.json`.
2. Speichere Search-Exports unter `output/chrome-mcp/search/*.json` mit:
   - `job`
   - `cards[].text`
   - `cards[].offerUrl`
   - `cards[].starsFromSun`
3. Nutze `npm run jobs:search-pages`, um erwartete Folgeseiten zu berechnen.
4. Navigiere `price_asc` seitenweise weiter, bis:
   - kein Next-Page mehr vorhanden ist, oder
   - `budget-stop` greift (min. Seitenpreis > `LM_MAX_PRICE_PER_PERSON`).
5. Nutze `npm run jobs:status`, um fehlende Seiten systematisch nachzuarbeiten.

## Scan ausführen
```bash
npm run scan
```

Während du per MCP neue oder geänderte Dateien unter `output/chrome-mcp/search/` speicherst, kannst du die Aggregation **debounced** automatisch neu laufen lassen (öffnet keinen Browser):

```bash
npm run scan:watch
```

`Ctrl+C` beendet den Watcher.

Optional (anderes Export-Verzeichnis):
```bash
CHROME_MCP_EXPORT_DIR=output/chrome-mcp npm run scan
```

Legacy-only compatibility (optional):
```bash
CHROME_MCP_INCLUDE_STANDALONE=1 npm run scan
```

## Ergebnis
- `output/offers.json`
- `output/discovery.json`
- `output/rejected-offers.json`
- Enthält u. a. `ratingScore`, `ratingText`, `reviewCount`, `stars`.

## Minimal Quickstart (dein Use-Case)
1. `.env`:
   - `LM_ORIGIN=CGN`
   - `LM_DESTINATION_TAGS=GR,ES`
   - `LM_PREFERRED_START=2026-06-05`
   - `LM_PREFERRED_END=2026-06-15`
   - `LM_MAX_PRICE_PER_PERSON=700`
   - `LM_MAX_OVERALL_OFFERS=800`
   - `LM_MAX_SEARCH_OFFERS=200`
2. `npm run jobs`
3. Search-Exports per MCP sammeln + Pagination
4. `npm run scan` oder während des Sammelns `npm run scan:watch`
5. `output/offers.json` prüfen

## Notion (optional Add-on, nicht Kernpipeline)

Voraussetzungen: In Notion eine **Integration** anlegen, den Secret als `NOTION_TOKEN` setzen, und die Integration auf die **Zielseite** (und bei Bedarf auf die spätere Angebotsdatenbank) einladen. Capabilities: Inhalte lesen/schreiben, Datenbanken erstellen.

In `.env` (siehe `.env.example`):

- `NOTION_TOKEN` — Integration Secret
- `NOTION_PLANNING_PARENT_PAGE_ID` — Seite, unter der pro Lauf eine neue **Planungs-Hub-Seite** erzeugt wird
- Optional `NOTION_OFFERS_DATABASE_ID` — **Empfohlen:** eine dauerhafte Angebotsdatenbank; fehlt die Variable, legt das Skript unter jeder Hub-Seite eine **eigene** Datenbank an. Die Spalten müssen exakt zu den Namen in `src/notion/schema.ts` passen (`NOTION_PROP`).
- Optional `OFFERS_JSON_PATH` — Standard: `output/offers.json`

Ausführen:

```bash
npm run optional:push:notion
```

Ablauf: Es wird eine Hub-Seite mit Markdown-Zusammenfassung erzeugt, Angebote als Datenbankzeilen importiert (Import-Batch = `aggregation.aggregatedAt` aus der JSON oder aktueller Zeitstempel), und eine **gefilterte Tabellenansicht** nur für diesen Batch angelegt (verknüpfte Ansicht bei bestehender DB, zusätzlicher View-Tab bei neu angelegter DB).
