# Runbook (Chrome MCP)

## Setup
```bash
npm install
```

## Happy path (End-to-End)

One linear chain from config to Notion:

1. **Configure** `.env` (`LM_*`, `CHROME_MCP_EXPORT_DIR` if needed) — see [Inputparameter setzen](#inputparameter-setzen).
2. **Generate search jobs:** `npm run jobs` → open URLs from `output/search-job-urls.json`.
3. **Collect in Chrome (MCP):** On each loaded `pageType=search` results page, run **`evaluate_script`** in the tab (not snapshot-only) so each card includes **`starsFromSun`** (DOM: count sun/star images per hotel card). Copy-paste pattern: [`skills/travel-deal-collector/SKILL.md`](../skills/travel-deal-collector/SKILL.md) (Hotel-Karten snippet).
4. **Write disk exports:** Pipe MCP JSON to `npm run export:search-json -- --out output/chrome-mcp/search/<name>.json` (or `npm run mcp:search-from-b64` for large Base64 payloads).
5. **Aggregate:** `npm run scan` → `output/offers.json` (+ `output/rejected-offers.json`; optional `output/discovery.json` stub unless `LM_SKIP_DISCOVERY_JSON=1`).
6. **Notion (optional):** `NOTION_TOKEN` + `NOTION_PLANNING_PARENT_PAGE_ID` → `npm run optional:push:notion`; optional column widths: `npm run optional:notion:table-layout`.

**Stars smoke test (ohne Live-Browser):** `mkdir -p /tmp/bb-stars/search && pnpm run export:search-json -- --input test/fixtures/chrome-mcp-partial-stars-sample.json --out /tmp/bb-stars/search/page.json && CHROME_MCP_EXPORT_DIR=/tmp/bb-stars pnpm run scan` — in `output/offers.json` sollten die importierten Zeilen **`stars`** gesetzt haben (Katalog-Skripte mit `starsFromSun`).

**Important:** `scripts/mcp-snapshot-to-search-json.mjs` builds cards from a **snapshot** only and sets **`starsFromSun: null`** — it does **not** replace step 3 for star category.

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
- `LM_SKIP_DISCOVERY_JSON=1` — kein Schreiben von `output/discovery.json` bei `npm run scan` (nur Stub ohne Discovery-Pipeline)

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
- `output/offers.json` — stabiler Pfad für Skripte / Notion-Default
- `output/history/offers-*.json` — optional versionierte Kopie pro Scan-Lauf (Standard: **an**; `LM_ARCHIVE_OFFERS_JSON=0` abschalten, z. B. bei `scan:watch`; Verzeichnis via `LM_ARCHIVE_OFFERS_DIR`)
- `output/history/offers-CC-*.json` — optional **pro ISO-Land** (`TravelOffer.countryCode`), nur wenn Archiv **an** und `LM_ARCHIVE_OFFERS_PER_COUNTRY=1`; Inhalt ist Teilmenge nach **globalem** `maxOffers`-Cap (kein eigenes Budget pro Land)
- `output/discovery.json` — optional (Stub: leere Discovery-Listen + generierte Search-Jobs); weglassen mit `LM_SKIP_DISCOVERY_JSON=1`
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
5. `output/offers.json` prüfen; bei aktivem Archiv zusätzlich den neuesten Eintrag unter `output/history/`

## Notion (optional Add-on, nicht Kernpipeline)

Voraussetzungen: In Notion eine **Integration** anlegen, den Secret als `NOTION_TOKEN` setzen, und die Integration auf die **Urlaubsplanung-Parent-Seite** einladen. Capabilities: Inhalte lesen/schreiben, Datenbanken erstellen.

In `.env` (siehe `.env.example`):

- `NOTION_TOKEN` — Integration Secret
- `NOTION_PLANNING_PARENT_PAGE_ID` — Parent-Seite `Urlaubsplanung` (bei dir: `359deadce2f3809686fcf404cf0637b2`)
- Optional `OFFERS_JSON_PATH` — Standard: `output/offers.json`

Ausführen:

```bash
npm run optional:push:notion
```

Ablauf:
- Das Skript stellt unter der Parent-Seite eine Seite `Urlaubsangebot` sicher.
- Darunter wird eine Datenbank `Buchungs Buddy` erstellt (oder wiederverwendet, falls sie bereits existiert).
- Import ist **insert-only** via `Buddy id`: existierende IDs werden übersprungen, nur fehlende Zeilen werden angelegt.
- Auf der Hub-Seite wird pro Lauf ein neuer Historienabschnitt angehängt (`last updated`, `last batch`, Run-Ergebnis, Suchparameter).
- Logs zeigen Batch-Fortschritt und Abschlussstatistik (`inserted`, `skipped_existing`, `failed`).
