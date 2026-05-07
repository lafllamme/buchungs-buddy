# Travel Deal Collector Skill (Chrome MCP)

## Ziel
Deterministischer Collector für Pauschalreisen (Hotel + Flug) von `booking.lastminute.com`. Der **produktive Datenpfad** ist: Chrome DevTools MCP (oder manuell) lädt Seiten, speichert strukturierte JSON-Exports; dieses Repo **aggregiert** daraus normalisiertes `output/offers.json` (Schema `OfferOutput` in `src/types/travel-offer.ts`).

Der Skill ersetzt **keinen** Browser: Er beschreibt, wie Konfiguration, Job-URLs und Scan zusammenspielen.

## Operator-Checkliste (Agent / Mensch)
1. [`README.md`](../../README.md) und [`docs/runbook.md`](../../docs/runbook.md) lesen.
2. `.env` aus `.env.example` ableiten und anpassen (siehe Parameter unten).
3. **`npm run jobs`** — schreibt `output/search-jobs.json` / `output/search-job-urls.json` und **löscht standardmäßig alle** `*.json` unter `<CHROME_MCP_EXPORT_DIR>/search/`, damit kein alter Export mitläuft. Überspringen: `LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1`.
4. URLs aus **`output/search-job-urls.json`** in MCP öffnen — bei **nur Land** (`GR`) oft **Hub** (`searchDestinations`), siehe Abschnitt unten: **günstigste Regionskarte** wählen, dann Hotel-Suche.
5. Pro Seite JSON unter **`output/chrome-mcp/search/*.json`** speichern (Form siehe unten); bei `price_asc` paginieren bis Ende oder Budget-Stop.
6. Optional: `npm run jobs:search-pages` / `npm run jobs:status` für fehlende Seiten.
7. `npm run scan` oder `npm run scan:watch` → `output/offers.json` prüfen.
8. Optional: `npm run optional:push:notion` (nicht Kernpipeline).

## Parameter (.env)
**Aktiv für Job-URLs (minimal / direct-tag):**
- `LM_ORIGIN`
- `LM_COUNTRY_CODES` — Meta + Fallback (z. B. Parser)
- **`LM_DESTINATION_TAGS`** — z. B. `GR` (nur Griechenland), `GR,ES`, oder explizit `GR:TAG_CRETA,GR:TAG_RODI`
- **`LM_PREFERRED_START`**, **`LM_PREFERRED_END`** — Reisedatum im Such-URL
- `LM_ADULTS`, `LM_ROOMS`
- `LM_MAX_PRICE_PER_PERSON`, `LM_SORT` (`price_asc` empfohlen für Budget-Stop beim Blättern)
- `LM_MAX_RAW_CARDS_PER_SEARCH`
- **`LM_MAX_OVERALL_OFFERS`** — finales Cap in `offers.json`
- **`LM_MAX_SEARCH_OFFERS`** — max. akzeptierte Offers **pro** Search-Export vor globalem Merge
- `LM_MAX_OFFERS` — nur **Legacy-Fallback**, wenn `LM_MAX_OVERALL_OFFERS` fehlt
- `LM_SEARCH_MODE=DP`, `LM_SOURCE=csw`, `LM_SEED`, `LM_BUSINESS_PROFILE_ID`, `LM_BF_SUB_SOURCE`

**Filter / Meta (weiterhin relevant für Normalisierung):**
- `LM_MIN_NIGHTS`, `LM_MAX_NIGHTS`

**Legacy / für Job-URLs nicht genutzt (können in `.env` bleiben):**
- `LM_VACATION_START`, `LM_VACATION_END` (Default auf Preferred, wenn leer)
- `LM_NIGHTS_CANDIDATES`

**Umgebungsvariablen für MCP / Scan:**
- `CHROME_MCP_EXPORT_DIR` — Root der Exporte (Standard: `output/chrome-mcp`); Search-Dateien liegen in `<root>/search/`
- **`LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1`** — bei `npm run jobs` / `npm run jobs:search` **keine** automatische Löschung alter `search/*.json`
- `CHROME_MCP_INCLUDE_STANDALONE=1` — optional: Legacy `chrome-mcp-export.json` zusätzlich einlesen

## Country-Hub (`searchDestinations`) und „günstigste Region“
Wenn du eine URL mit **Land** (`destination=GR`) und `pageType=search` öffnest, leitet lastminute oft auf **`pageType=searchDestinations`** um — Überschrift z. B. **„Personalisierbares Flug + Hotel Angebot für Griechenland“** mit **N Regionskarten** (Kreta, Rhodos, …), jeweils mit einem **Anzeige-Preis** (`… € p. P.` / Varianten mit schmalen Leerzeichen).

**Standard-Vorgehen (MCP):**
1. Auf dieser Hub-Seite **`evaluate_script`** ausführen, um alle Regions-Links mit erkennbarem Preis zu sammeln.
2. Eintrag mit **kleinstem** `pricePerPerson` wählen → **`navigate_page`** zu dessen `url` (führt zu `pageType=search` mit Hotel-Karten).
3. Dort wie gewohnt Karten scrapen (`[data-testid="details"]` + `hotelDetail`-URLs in Listenreihenfolge — siehe unten).

**Wichtig (Preis auf dem Hub vs. Hotel-Liste):** Der Preis auf der **Regionskarte** ist eine **Zusammenfassung** / Einstiegspreis. In der **Hotel-Suche** können einzelne Angebote **günstiger** sein als die Zahl auf der Hub-Karte — die Karte ist **kein** hartes Preis-Maximum.

### Copy-Paste: günstigste Region auf dem Hub (Chrome DevTools MCP `evaluate_script`)
```javascript
() => {
  const links = [...document.querySelectorAll('main a[href*="pageType=search"]')]
  const rows = []
  for (const a of links) {
    const url = a.href
    if (!url || !url.includes('destination=')) continue
    const t = (a.innerText || '').replace(/\s+/g, ' ').trim()
    const m = t.match(/(\d{1,4}(?:[.\s]\d{3})*(?:,\d+)?)\s*€\s*p\.?\s*P\.?/i)
    if (!m) continue
    const n = Number(m[1].replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(n)) continue
    const label = t.slice(0, 80)
    rows.push({ url, pricePerPerson: n, label })
  }
  if (rows.length === 0) return { error: 'no priced region links', rows }
  rows.sort((a, b) => a.pricePerPerson - b.pricePerPerson)
  return { cheapest: rows[0], all: rows }
}
```
Danach: `navigate_page` mit `cheapest.url`, warten, dann Hotel-Export.

### Copy-Paste: Hotel-Karten auf `pageType=search` (Rhodos o. ä.)
```javascript
() => {
  const roots = [...document.querySelectorAll('main [data-testid="details"]')]
  const linkNodes = [...document.querySelectorAll('main a[href*="pageType=hotelDetail"]')]
  const ordered = []
  const seen = new Set()
  for (const a of linkNodes) {
    const h = a.href
    if (h && !seen.has(h)) { seen.add(h); ordered.push(h) }
  }
  const cards = []
  for (let i = 0; i < roots.length; i++) {
    const root = roots[i]
    const text = (root.innerText || '').trim().replace(/[ \t]*\n[ \t]*/g, '\n')
    if (!text || text.length < 20) continue
    const sunImgs = root.querySelectorAll('img[src*="sun"], img[src*="star"]')
    const starsFromSun = sunImgs.length ? sunImgs.length : null
    let offerUrl = ordered[i] ?? null
    const inner = root.querySelector('a[href*="hotelDetail"]')
    if (inner && inner.href) offerUrl = inner.href
    cards.push({ text, offerUrl, starsFromSun })
  }
  return cards
}
```
Ergebnis als JSON mit `job` (vom aktuellen Tab / `search-jobs.json` übernehmen) unter `output/chrome-mcp/search/<name>.json` speichern.

## Run (npm)
| Schritt | Befehl | Artefakt |
|--------|--------|------------|
| Jobs (URLs) | `npm run jobs` | leert `…/search/*.json`, dann `output/search-jobs.json`, **`output/search-job-urls.json`** |
| Search-Jobs erneut aus .env | `npm run jobs:search` | wie oben (clean + `output/search-jobs.json`) |
| Erwartete Seiten + fehlende URLs | `npm run jobs:search-pages` | `output/search-page-jobs.json`, `output/search-page-jobs-missing.json` |
| Sammelstatus | `npm run jobs:status` | `output/collection-status.json` |
| Aggregation | `npm run scan` | `output/offers.json`, `output/rejected-offers.json`, `output/discovery.json` (Stub mit generierten Search-Jobs) |
| Live-Aggregation | `npm run scan:watch` | wie `scan`, bei Änderungen unter `…/search/` (debounced) |
| Optional Notion | `npm run optional:push:notion` | — |

## Daten holen (Chrome MCP)
1. Nach `npm run jobs` URLs aus **`output/search-job-urls.json`** öffnen (`url` je Eintrag).
2. Bei Hub: günstigste Region wählen (siehe oben), dann Hotel-Seite.
3. Pro Seite JSON unter **`output/chrome-mcp/search/*.json`** speichern mit mindestens:
   - `job` — `SearchJob` (inkl. `page`, `destination`, `dateFrom`/`dateTo`, …)
   - `cards[]` mit `text`, `offerUrl`, optional `starsFromSun`
   - optional `pagination` (`currentPage`, `totalPages`, `hasNextPage`)
   - optional `stopReason`: `budget-stop` | `no-next-page` (hilft bei Pagination-Erwartung)
4. Bei **`price_asc`**: weiterblättern, bis keine nächste Seite oder Budget-Stop (min. sichtbarer Seitenpreis > `LM_MAX_PRICE_PER_PERSON`).

## Parsing (Karten → `TravelOffer`)
Siehe `src/normalizers/normalize-lastminute-offer.ts` — grob:
- `ratingScore`, `ratingText`, `reviewCount` aus Kartentext
- `stars` aus `starsFromSun` (Sterne aus DOM/Snapshot)
- Preise aus Text (`€ p. P.`, Gesamtpreis)

## Output
- **Primär:** `output/offers.json` (`meta` + `offers` + optional `aggregation`)
- **Sekundär:** `output/rejected-offers.json`, `output/discovery.json` (ohne Discovery-Pipeline: leere Listen + generierte Search-Jobs zur Nachvollziehbarkeit)

## Hinweis Playwright
Playwright ist **nicht** der produktive Collector-Pfad für dieses Skill. `npm run scan` liest nur lokale JSON-Exports; Browserarbeit erfolgt über MCP/manuell.
