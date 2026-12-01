import { addDays, addMonths, addWeeks, addYears, format, parseISO, startOfDay } from 'date-fns'

export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface RecurrenceRule {
  freq: RecurrenceFreq
  interval: number // every N units
  byweekday?: number[] // 0=Sun..6=Sat, weekly only
  ends: 'never' | 'count' | 'until'
  count?: number
  until?: string // YYYY-MM-DD
}

export function parseRecurrence(raw: string | null | undefined): RecurrenceRule | null {
  if (!raw) return null
  try {
    const r = JSON.parse(raw) as RecurrenceRule
    if (!r.freq || !r.interval) return null
    return { ...r, interval: Math.max(1, r.interval | 0) }
  } catch {
    return null
  }
}

export function serializeRecurrence(r: RecurrenceRule): string {
  return JSON.stringify(r)
}

export interface Occurrence {
  date: string // YYYY-MM-DD
  start: string // ISO timestamp
  end: string | null
}

/**
 * Generate occurrences of a recurring event within [from, to] (inclusive),
 * starting from the event's own start date. `overriddenDates` (YYYY-MM-DD)
 * are skipped (they have a single-occurrence override row).
 */
export function generateOccurrences(
  startIso: string,
  endIso: string | null,
  allDay: boolean,
  rule: RecurrenceRule,
  from: Date,
  to: Date,
  overriddenDates: string[] = [],
  max = 1000,
): Occurrence[] {
  const start = parseISO(startIso)
  const durMs = endIso ? parseISO(endIso).getTime() - start.getTime() : 0
  const out: Occurrence[] = []
  const fromDay = startOfDay(from)
  const toDay = startOfDay(to)

  let cursor = start
  let n = 0
  // safety: don't iterate more than max occurrences
  while (out.length < max) {
    const d = startOfDay(cursor)
    if (d > toDay) break
    if (d >= fromDay) {
      const key = format(d, 'yyyy-MM-dd')
      if (!overriddenDates.includes(key)) {
        const s = allDay ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0) : new Date(cursor.getTime())
        out.push({
          date: key,
          start: s.toISOString(),
          end: durMs ? new Date(s.getTime() + durMs).toISOString() : null,
        })
      }
    }
    n++
    if (rule.ends === 'count' && n >= (rule.count ?? 1)) break
    if (rule.ends === 'until' && rule.until && d > parseISO(rule.until + 'T23:59:59')) break

    // advance cursor
    switch (rule.freq) {
      case 'daily':
        cursor = addDays(cursor, rule.interval)
        break
      case 'weekly': {
        const days = rule.byweekday?.length ? [...rule.byweekday].sort((a, b) => a - b) : [cursor.getDay()]
        // advance to next matching weekday
        let next: Date | null = null
        for (let add = 1; add <= 7 * rule.interval + 7; add++) {
          const cand = addDays(cursor, add)
          if (days.includes(cand.getDay()) && Math.floor(add / 7) < rule.interval + 1) {
            // ensure cand is in a week that is a multiple of interval from start week
            const weeksBetween = Math.floor((startOfDay(cand).getTime() - startOfDay(start).getTime()) / (7 * 86400000))
            if (weeksBetween % rule.interval === 0) {
              next = cand
              break
            }
          }
        }
        cursor = next ?? addWeeks(cursor, rule.interval)
        break
      }
      case 'monthly':
        cursor = addMonths(cursor, rule.interval)
        break
      case 'yearly':
        cursor = addYears(cursor, rule.interval)
        break
    }
    if (cursor.getTime() === start.getTime()) break // safety
    // hard stop: don't scan more than ~5 years ahead of `to`
    if (startOfDay(cursor) > addYears(toDay, 1)) break
  }
  return out
}
