# BuchungsBuddy

BuchungsBuddy ist ein deterministischer TypeScript-Collector für Lastminute-Pauschalreisen (Flug + Hotel) mit strukturiertem JSON-Output.

## Schnellstart (Chrome MCP)

Der produktive Pfad ist: **Konfiguration in `.env`** → **Jobs/URLs erzeugen** → **Seiten per Chrome DevTools MCP (oder manuell) laden und JSON-Exports speichern** → **Scan schreibt `output/offers.json`** und standardmäßig eine **versionierte Kopie** unter `output/history/offers-*.json` (abschaltbar: `LM_ARCHIVE_OFFERS_JSON=0`).

```bash
npm install
cp .env.example .env   # anpassen
npm run jobs           # leert standardmäßig output/chrome-mcp/search/*.json, dann → search-job-urls.json
# … MCP: Exports unter output/chrome-mcp/search/*.json …
npm run scan           # oder: npm run scan:watch
```

Playwright ist **nicht** der Standard-Collector; `npm run scan` liest nur lokale MCP-Exporte. Details: [Runbook](./docs/runbook.md) und [Skill](./skills/travel-deal-collector/SKILL.md).

## Ergebnis
- `output/offers.json` — stabiler Pfad
- `output/history/offers-*.json` — Snapshot pro Scan-Lauf (optional aus)

## Dokumentation
- [Docs Index](./docs/index.md)
- [Runbook (Chrome MCP)](./docs/runbook.md)
- [Skill (Operator-Checkliste)](./skills/travel-deal-collector/SKILL.md)
