/** Fixed calendar colors for the responsible adults, sampled from the crest logo. */
const RESPONSIBLE_COLORS: Record<string, string> = {
  fredrik: '#b060c0', // lion violet from the logo
  cecilia: '#6fae2e', // leaf green from the logo
}

/** Deterministic color for a responsible person's name (calendar color-coding). */
export function colorForName(name: string | null | undefined): string | null {
  if (!name) return null
  const first = name.trim().toLowerCase().split(/\s+/)[0]
  if (RESPONSIBLE_COLORS[first]) return RESPONSIBLE_COLORS[first]
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return `hsl(${h % 360}, 65%, 55%)`
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('')
}
