# Parsing- und Normalisierungsregeln

## Primäre DOM-Quelle
- Angebotskarten über `data-testid="details"`
- Pro Karte werden gelesen:
  - `innerText`
  - `href`

## Zu extrahierende Felder
- `hotelName`
- `offerUrl`
- `priceTotal`
- `pricePerPerson`
- `ratingScore`
- `ratingText`
- `stars`
- `board`
- `location`
- `country`

## Normalisierung
- Zieltyp ist `TravelOffer`.
- `origin='CGN'`, `searchMode='DP'`, `adults=2`, `rooms=1` aus Profil.
- `nights = dateTo - dateFrom` in Tagen.
- `id` aus stabilem Hash über Kernfelder.
- `collectedAt` als ISO-Zeitstempel.

## Robustheitsregeln
- Nicht parsebare Felder werden `null`, nicht verworfen.
- Währungs-/Tausendertrennzeichen werden normalisiert.
- Detail-URL wird auf absolute URL aufgelöst.
