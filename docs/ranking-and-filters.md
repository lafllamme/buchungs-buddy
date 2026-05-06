# Filter-, Dedupe- und Scoring-Regeln

## Harte Filter (Ausschluss)
- `offerUrl` fehlt
- `flightIncluded = false`
- `nights < 7`
- `priceTotal = null`
- `priceTotal > 1400`

## Dedupe
Stabiler Schlüssel:
`hotelName + destinationCode + dateFrom + dateTo + priceTotal`

## Scoring (additiv)
- `priceScore`
- `ratingScore`
- `starsScore`
- `boardScore`
- `dateFitScore`

## Ziel
- Nach Score sortierbare Liste
- Im MVP: alle gültigen Treffer aus den ersten 20 Rohkarten im JSON behalten
