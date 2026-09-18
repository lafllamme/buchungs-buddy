# BuchungsBuddy

BuchungsBuddy is a deterministic TypeScript collector for last-minute package holidays (flight plus hotel). It turns search configuration into reproducible jobs, normalises the collected offers, and writes a structured JSON result.

> Work in progress. The collector covers the MVP scope; ranking rules and sources are still being extended.

## What it does

- Generates search jobs and URLs from a single `.env` configuration.
- Collects offers from local Chrome DevTools MCP exports rather than a live scraper.
- Normalises, deduplicates, filters, and scores the results deterministically.
- Writes a stable `output/offers.json` plus a versioned snapshot per run.
- Optionally pushes the collected offers into Notion.

## Tech stack

- TypeScript running through tsx
- Node.js
- Vitest for unit tests
- Consola and Chalk for CLI output
- Notion SDK for the optional export
- Chrome DevTools MCP as the page-loading path

## Getting started

### Requirements

- Node.js
- npm
- Chrome DevTools MCP for the collection step

### Installation

```bash
npm install
cp .env.example .env
```

### Configuration

All search behaviour lives in `.env`. The most relevant keys:

| Variable | Purpose |
| --- | --- |
| `LM_ORIGIN` | Departure airport code |
| `LM_COUNTRY_CODES` | Target countries; comma order defines job order |
| `LM_VACATION_START` / `LM_VACATION_END` | Outer travel window |
| `LM_MIN_NIGHTS` / `LM_MAX_NIGHTS` | Accepted stay length |
| `LM_ADULTS` / `LM_ROOMS` | Party size |
| `LM_MAX_PRICE_PER_PERSON` | Price ceiling per person |
| `CHROME_MCP_EXPORT_DIR` | Root for the Chrome MCP JSON exports |
| `NOTION_TOKEN` | Only needed for the optional Notion push |

See [`.env.example`](.env.example) for the complete list.

## How it works

The productive path is: configure `.env` → generate jobs and URLs → load the pages through Chrome DevTools MCP and save the JSON exports → run the scan.

```bash
npm run jobs    # Clears output/chrome-mcp/search/*.json, then writes search-job-urls.json
                # … load the pages via MCP, exports land in output/chrome-mcp/search/ …
npm run scan    # Or: npm run scan:watch
```

Playwright is **not** the default collector. `npm run scan` only reads local MCP exports.

### Result

- `output/offers.json` — stable path, overwritten each run
- `output/history/offers-*.json` — snapshot per scan run, disable with `LM_ARCHIVE_OFFERS_JSON=0`

## Useful commands

```bash
npm run jobs                  # Generate collection jobs
npm run jobs:search           # Generate search jobs only
npm run jobs:status           # Report collection status
npm run scan                  # Run the travel scan
npm run scan:watch            # Watch mode
npm run scan:sample           # Scan against sample data
npm run data:aggregate        # Scan and report status in one step
npm run test                  # Run the Vitest suite
npm run build                 # Type-check and compile
npm run lint                  # Run ESLint
npm run optional:push:notion  # Push the collected offers to Notion
```

## Project structure

```text
src/
├── cli/          # Command entry points
├── collectors/   # Source-specific collection logic
├── config/       # Environment and job configuration
├── normalizers/  # Offer normalisation
├── pagination/   # Result paging
├── scoring/      # Ranking and filter rules
├── output/       # Writers for offers and history
├── notion/       # Optional Notion integration
└── types/        # Shared type definitions

docs/             # Concept, architecture, and operator documentation
skills/           # Operator checklist for the collector
test/             # Vitest suites
```

## Documentation

The documentation is split into small, agent-friendly parts and is written in German.

- [Docs index](docs/index.md)
- [Project overview](docs/overview.md)
- [Architecture](docs/architecture.md)
- [URL strategy](docs/url-strategy.md)
- [Parsing and normalisation rules](docs/parsing-rules.md)
- [Filter, dedupe, and scoring rules](docs/ranking-and-filters.md)
- [Output schema](docs/output-schema.md)
- [Runbook](docs/runbook.md)
- [Operator checklist](skills/travel-deal-collector/SKILL.md)

## Status

The MVP collector works end to end. Source coverage, ranking rules, and the post-MVP roadmap in [`docs/roadmap.md`](docs/roadmap.md) are still open.

## License

No open-source license has been declared yet. Until a license is added, reuse and redistribution are not granted by default.

Made with love by [Laflamme](https://github.com/lafllamme).
