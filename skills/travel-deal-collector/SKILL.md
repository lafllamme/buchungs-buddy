# Travel Deal Collector Skill (Chrome MCP)

## Ziel
Deterministischer Collector für Pauschalreisen (Hotel + Flug) von `booking.lastminute.com`. Der **produktive Datenpfad** ist: Chrome DevTools MCP (oder manuell) lädt Seiten, speichert strukturierte JSON-Exports; dieses Repo **aggregiert** daraus normalisiertes `output/offers.json` (Schema `OfferOutput` in `src/types/travel-offer.ts`) plus bei jedem Scan standardmäßig eine **versionierte Kopie** unter `output/history/offers-<Zeitstempel>.json` (siehe `LM_ARCHIVE_OFFERS_JSON`).

Der Skill ersetzt **keinen** Browser: Er beschreibt, wie Konfiguration, Job-URLs und Scan zusammenspielen.

## Operator-Checkliste (Agent / Mensch)
1. [`README.md`](../../README.md) und [`docs/runbook.md`](../../docs/runbook.md) lesen — dort auch **„Happy path (End-to-End)“** (Konfiguration → Jobs → MCP mit **`starsFromSun`** → Export → Scan → Notion).
2. `.env` aus `.env.example` ableiten und anpassen (siehe Parameter unten).
3. **`npm run jobs`** — schreibt `output/search-jobs.json` / `output/search-job-urls.json` und **löscht standardmäßig alle** `*.json` unter `<CHROME_MCP_EXPORT_DIR>/search/`, damit kein alter Export mitläuft. Überspringen: `LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1`.
4. URLs aus **`output/search-job-urls.json`** in MCP öffnen — bei **nur Land** (`GR`) oft **Hub** (`searchDestinations`), siehe Abschnitt unten: **günstigste Regionskarte** wählen, dann Hotel-Suche.
5. Pro Seite: **`evaluate_script`** im Tab (siehe Hotel-Karten-Snippet unten), damit jedes `cards[]`-Element **`text`**, **`offerUrl`** und idealerweise **`starsFromSun`** hat (DOM-Zähler für Sonnen-/Stern-Icons). **Nicht** nur `take_snapshot` + `mcp-snapshot-to-search-json` — dort bleibt `starsFromSun` leer. JSON nach **`output/chrome-mcp/search/*.json`** schreiben (`npm run export:search-json` / Base64-Pipeline); bei `price_asc` paginieren bis Ende oder Budget-Stop.
6. Optional: `npm run jobs:search-pages` / `npm run jobs:status` für fehlende Seiten.
7. `npm run scan` oder `npm run scan:watch` → `output/offers.json` prüfen; zusätzlich erwartet: **versionierter Snapshot** unter `output/history/` (abschaltbar: `LM_ARCHIVE_OFFERS_JSON=0`, z. B. bei langem `scan:watch`). Stub **`output/discovery.json`** weglassen: `LM_SKIP_DISCOVERY_JSON=1`.
8. Optional: `npm run optional:push:notion` (nicht Kernpipeline); optional Tabellen-Spalten: `npm run optional:notion:table-layout`.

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
- **`LM_ARCHIVE_OFFERS_JSON`** — `0` / `false` / `no` schaltet die versionierte `offers-*.json` unter `LM_ARCHIVE_OFFERS_DIR` ab; **unset** = an (Standard).
- **`LM_ARCHIVE_OFFERS_DIR`** — Verzeichnis für Snapshots (Standard: `output/history`)
- **`LM_ARCHIVE_OFFERS_PER_COUNTRY`** — `1` / `true` / `yes`: bei aktivem Archiv zusätzlich `offers-<CC>-<Zeitstempel>.json` pro `countryCode` (Teilmenge derselben aggregierten Offers, **nicht** eigenes Cap pro Land)
- **`LM_SKIP_DISCOVERY_JSON=1`** — `npm run scan` schreibt kein `output/discovery.json` (nur Stub ohne Discovery-Pipeline)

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

Stand Mitte‑2026: `[data-testid="details"]` sitzt oft **direkt auf dem Karten-`<a>`** (nicht mehr nur auf einem inneren Wrapper). `offerUrl` daher zuerst aus **`root.href`**, sonst verschachteltes `a`, sonst Fallback-Liste.

```javascript
() => {
  const roots = [...document.querySelectorAll('main [data-testid="details"]')]
  const linkNodes = [...document.querySelectorAll('main a[href*="hotelDetail"]')]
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
    if (root.tagName === 'A' && root.href && /hotelDetail/i.test(root.href)) {
      offerUrl = root.href
    } else {
      const inner = root.querySelector('a[href*="hotelDetail"]')
      if (inner && inner.href) offerUrl = inner.href
    }
    cards.push({ text, offerUrl, starsFromSun })
  }
  return cards
}
```
**Wichtig:** Dieses Snippet liefert absichtlich **nur** `cards` — kein vollständiges `ChromeMcpSearchExport`. Den `job` nicht im gleichen großen `evaluate_script`-Ergebnis mitschicken (Transkript-/Copy-Limits). Stattdessen siehe **„MCP → Festplatte“** unten.

**Hinweis:** Manche Hotels zeigen **keine** Sonnen-/Stern-`img` im Card-DOM — dann bleibt `starsFromSun` **`null`**; der Host-Normalizer versucht optional Text-Patterns (`parseStars` in `src/normalizers/normalize-lastminute-offer.ts`).

## MCP → Festplatte (kleines Payload, kein Base64)

Chrome DevTools MCP schreibt `evaluate_script`-Ergebnisse nur in den **Chat**. Große JSON-Blöcke (voller Export inkl. `job` + alle `cards`) sind fehleranfällig zu kopieren. **Nicht empfohlen:** Base64 im Chat, Shell-Here-Docs mit Größenlimit oder riesige CLI-Argumente.

**Empfohlener Zwei-Schritt:**

1. **Im Browser (MCP):** `evaluate_script` gibt **nur** `cards` (und optional ein kleines `pagination` / `stopReason`) zurück — wie im Snippet oben, ggf. erweitert:
   ```javascript
   () => ({ cards: /* wie oben */, pagination: { currentPage: 1, hasNextPage: true }, stopReason: null })
   ```
2. **Auf dem Host:** JSON zusammenbauen und nach Disk schreiben:
   - **`job`** aus `output/search-jobs.json` zum passenden Tab kopieren, **oder** weglassen und stattdessen die **aktuelle Such-URL** (`searchUrl`) mitschicken — das Repo leitet den `job` mit `parseSearchJobFromLastminuteUrl` (siehe `src/collectors/lastminute-url-parser.ts`) + `.env`-Defaults ab.
   - Ausgabe: **`npm run export:search-json -- --out output/chrome-mcp/search/<name>.json`** mit JSON auf **stdin** oder `--input partial.json`.

Beispiel (stdin, ohne `job`, nur URL + Karten):

```bash
echo '{"searchUrl":"https://booking.lastminute.com/...","cards":[{"text":"Hotel\\n660 € p. P.","offerUrl":"https://..."}]}' \
  | npm run export:search-json -- --out output/chrome-mcp/search/page-1.json
```

Optional: `--search-url` überschreibt die URL aus der JSON-Datei.

### Copy-Paste: Zielform `ChromeMcpSearchExport`

```json
{
  "job": { "countryCode": "GR", "origin": "CGN", "destination": "TAG_RODI", "page": 1, "dateFrom": "2026-06-05", "dateTo": "2026-06-15", "adults": 2, "rooms": 1, "searchMode": "DP", "sort": "price_asc", "source": "csw", "businessProfileId": "…", "bfSubSource": "…", "seed": "…", "pageType": "search" },
  "cards": [ { "text": "…", "offerUrl": "https://…", "starsFromSun": 5 } ],
  "pagination": { "currentPage": 1, "totalPages": null, "hasNextPage": null },
  "stopReason": null
}
```

`pagination` / `stopReason` sind optional. Fehlt `pagination`, setzt der Host-CLI aus der URL nur `currentPage` (siehe `paginationProbeFromLastminuteSearchUrl` in `src/pagination/search-pagination.ts`); `hasNextPage` bleibt dann oft **unbekannt** (`null`) — das ist beabsichtigt.

**Sehr große `cards[]` (volle griechische Seite o. ä.):** Im MCP nur **eine Zeile Base64** zurückgeben, damit der Chat nicht reißt:

```javascript
() => {
  const roots = [...document.querySelectorAll('main [data-testid="details"]')]
  /* … wie Hotel-Snippet: cards bauen … */
  const cards = [] // …
  return btoa(unescape(encodeURIComponent(JSON.stringify({ searchUrl: location.href, cards }))))
}
```

Auf dem Host — **ein Befehl (empfohlen):** Base64 oder `{ "parts": [...] }`-Paste in Datei oder Clipboard → **`npm run mcp:search-from-b64 -- --out output/chrome-mcp/search/page-1.json`** (stdin / Datei als letztes Arg / **`--clipboard`**). Optional **`--scan`** (danach `npm run scan`), **`--keep-partial`** (decoded JSON als `*.partial.json` neben `--out`).

Zwei Schritte wie bisher: **`npm run mcp:decode-export -- b64.txt partial.json`** → **`npm run export:search-json -- --input partial.json --out …`** (Decoder versteht jetzt auch **chunked `parts[]`**).

## Pagination (lastminute, URL-basiert)

- **Weiterblättern:** bevorzugt **URL-Parameter `page=2`, `page=3`, …** mit derselben Suche (`searchId` / `vcSearchId` beibehalten, falls die URL sie enthält). Generische DOM-Heuristiken (`a[href*="page="]`) passen auf lastminute oft **nicht** (Buttons ohne Query-Strings, andere `aria-label`s) — `hasNextPage` aus dem DOM daher nur **best effort**.
- **Fallback:** eine Seite `page+1` laden; **leere `cards`** = Ende der Liste.
- **`generateSearchPageJobs`** (`src/pagination/search-pagination.ts`) nutzt `pagination` / `stopReason` vor allem für **Erwartungs-/Statuslisten** (fehlende Seiten), nicht als einzige Quelle für Scan-Korrektheit.

## Run (npm)
| Schritt | Befehl | Artefakt |
|--------|--------|------------|
| MCP-Partial → `search/*.json` | `npm run export:search-json -- --out …` (+ stdin oder `--input`) | eine Datei unter `output/chrome-mcp/search/` |
| Base64 / `parts[]` → fertiger Search-Export | `npm run mcp:search-from-b64 -- [--clipboard] <b64.txt> --out …/page-1.json` (+ optional `--scan`) | decode + `export:search-json` in einem Lauf |
| Nur decode → `partial.json` | `npm run mcp:decode-export -- <paste.txt> <partial.json>` | UTF-8 JSON (auch chunked `parts`) |
| Jobs (URLs) | `npm run jobs` | leert `…/search/*.json`, dann `output/search-jobs.json`, **`output/search-job-urls.json`** |
| Search-Jobs erneut aus .env | `npm run jobs:search` | wie oben (clean + `output/search-jobs.json`) |
| Erwartete Seiten + fehlende URLs | `npm run jobs:search-pages` | `output/search-page-jobs.json`, `output/search-page-jobs-missing.json` |
| Sammelstatus | `npm run jobs:status` | `output/collection-status.json` |
| Aggregation | `npm run scan` | `output/offers.json`, optional `output/history/…`, `output/rejected-offers.json`, optional `output/discovery.json` (Stub; weglassen mit `LM_SKIP_DISCOVERY_JSON=1`) |
| Live-Aggregation | `npm run scan:watch` | wie `scan`, bei Änderungen unter `…/search/` (debounced) |
| Optional Notion | `npm run optional:push:notion` | — |

## Daten holen (Chrome MCP)
1. Nach `npm run jobs` URLs aus **`output/search-job-urls.json`** öffnen (`url` je Eintrag).
2. Bei Hub: günstigste Region wählen (siehe oben), dann Hotel-Seite.
3. Pro Seite: im MCP **kleines JSON** (v. a. `cards`) erzeugen, auf dem Host mit **`npm run export:search-json`** in **`output/chrome-mcp/search/*.json`** schreiben — siehe Abschnitt **„MCP → Festplatte“**. Inhalt mindestens:
   - `job` **oder** `searchUrl` (für Parser + `.env`)
   - `cards[]` mit `text`, `offerUrl`, optional `starsFromSun`
   - optional `pagination` / `stopReason` (siehe **Pagination**)
4. Bei **`price_asc`**: weiterblättern (URL-`page` bevorzugt), bis keine nächste Seite oder Budget-Stop (min. sichtbarer Seitenpreis > `LM_MAX_PRICE_PER_PERSON`).

## Parsing (Karten → `TravelOffer`)
Siehe `src/normalizers/normalize-lastminute-offer.ts` — grob:
- `ratingScore`, `ratingText`, `reviewCount` aus Kartentext
- `stars` aus `starsFromSun` (Sterne aus DOM/Snapshot)
- Preise aus Text (`€ p. P.`, Gesamtpreis)

## Output
- **Primär:** `output/offers.json` (`meta` + `offers` + optional `aggregation`)
- **Versioniert (Standard):** `output/history/offers-<aggregation.aggregatedAt>.json` — gleicher Inhalt wie `offers.json` pro Scan-Lauf (`LM_ARCHIVE_OFFERS_JSON=0` zum Abschalten)
- **Optional pro Land:** `output/history/offers-<CC>-<…>.json` bei `LM_ARCHIVE_OFFERS_PER_COUNTRY=1` — gefiltert nach `countryCode`, weiterhin Ergebnis des **globalen** Caps / Rankings
- **Sekundär:** `output/rejected-offers.json`, optional `output/discovery.json` (Stub; `LM_SKIP_DISCOVERY_JSON=1` unterdrückt)

## Hinweis Playwright
Der Dateiname `lastminute-playwright-collector.ts` ist **Legacy** (nur Normalisierung gespeicherter JSON). **Primärer Weg:** **Google Chrome DevTools MCP** — URLs aus `output/search-job-urls.json`, Snippets unten, kleines JSON aus `evaluate_script`, auf dem Host **`npm run export:search-json`** (stdin/`--input` + `--out`), danach **`npm run scan`**. Kein CDP-Skript, kein Playwright-Bulk im Repo.
