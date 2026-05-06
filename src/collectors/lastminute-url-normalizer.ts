const URL_PATTERN = /https:\/\/booking\.lastminute\.com\/s\/tsx\?\S+?(?=https:\/\/booking\.lastminute\.com\/s\/tsx\?|\s|$)/g

export function extractLastminuteUrls(raw: string): string[] {
  const matches = Array.from(raw.matchAll(URL_PATTERN), (m) => m[0])
  const unique = new Set<string>()

  for (const candidate of matches) {
    try {
      const parsed = new URL(candidate)
      if (parsed.hostname !== 'booking.lastminute.com') continue
      if (!parsed.pathname.startsWith('/s/tsx')) continue
      unique.add(parsed.toString())
    } catch {
      // ignore invalid segments
    }
  }

  return [...unique]
}
