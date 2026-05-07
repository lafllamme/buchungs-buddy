# BuchungsBuddy

BuchungsBuddy ist ein deterministischer TypeScript-Collector für Lastminute-Pauschalreisen (Flug + Hotel) mit strukturiertem JSON-Output.

## Schnellstart (Chrome MCP)

Der produktive Pfad ist: **Konfiguration in `.env`** → **Jobs/URLs erzeugen** → **Seiten per Chrome DevTools MCP (oder manuell) laden und JSON-Exports speichern** → **Scan aggregiert nach `output/offers.json`**.

```bash
npm install
cp .env.example .env   # anpassen
npm run jobs           # leert standardmäßig output/chrome-mcp/search/*.json, dann → search-job-urls.json
# … MCP: Exports unter output/chrome-mcp/search/*.json …
npm run scan           # oder: npm run scan:watch
```

Playwright ist **nicht** der Standard-Collector; `npm run scan` liest nur lokale MCP-Exporte. Details: [Runbook](./docs/runbook.md) und [Skill](./skills/travel-deal-collector/SKILL.md).

## Ergebnis
- `output/offers.json`

## Dokumentation
- [Docs Index](./docs/index.md)
- [Runbook (Chrome MCP)](./docs/runbook.md)
- [Skill (Operator-Checkliste)](./skills/travel-deal-collector/SKILL.md)
