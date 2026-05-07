# URL-Strategie

## Basis
`https://booking.lastminute.com/s/tsx`

## Pflichtparameter (MVP)
- `pageType=searchDestinations`
- `origin=CGN`
- `destination=GR`
- `dateFrom=2026-06-05`
- `dateTo=2026-06-15`
- `adults=2`
- `searchMode=DP`
- `sort=price_asc`
- `source=csw`
- `businessProfileId=HOLIDAYSBOOKINGDE`
- `bfSubSource=S07HPV10S07RR01`
- `seed=dd609e73`

## Referenz-URL (MVP)
`https://booking.lastminute.com/s/tsx?pageType=searchDestinations&origin=CGN&destination=GR&dateFrom=2026-06-05&dateTo=2026-06-15&adults=2&searchMode=DP&sort=price_asc&source=csw&businessProfileId=HOLIDAYSBOOKINGDE&bfSubSource=S07HPV10S07RR01&seed=dd609e73`

## Aktueller Operator-Flow (minimal)
Land-URL (`destination=GR`) führt oft zur **Ziel-Hub-Seite** (`searchDestinations`) mit Regionskarten — nicht direkt zur Hotel-Liste. Vorgehen: günstigste Region per MCP wählen, dann `pageType=search` und Karten exportieren. Details und Copy-Paste-Skript: [`skills/travel-deal-collector/SKILL.md`](../skills/travel-deal-collector/SKILL.md).
