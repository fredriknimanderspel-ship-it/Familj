import { addDays, format, getDay, parseISO } from 'date-fns'

export interface Holiday {
  date: string // YYYY-MM-DD
  name: string
  redDay: boolean // röd dag
}

/** Easter Sunday for a year (Meeus/Jones/Butcher Gregorian algorithm). */
export function easterSunday(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31) // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

/** Nth weekday of a month, e.g. nthWeekday(2026, 5, 0, 2) = 2nd Sunday of May 2026. */
function nthWeekdayOfMonth(year: number, month0: number, weekday: number, n: number): Date {
  const first = new Date(year, month0, 1)
  const offset = (weekday - getDay(first) + 7) % 7
  return new Date(year, month0, 1 + offset + (n - 1) * 7)
}

/** Friday/Saturday in a date window: returns the first day matching weekday within [from, to]. */
function dayInWindow(year: number, month0: number, dayFrom: number, dayTo: number, weekday: number): Date {
  for (let d = dayFrom; d <= dayTo; d++) {
    const date = new Date(year, month0, d)
    if (getDay(date) === weekday) return date
  }
  throw new Error('no day in window')
}

const iso = (d: Date) => format(d, 'yyyy-MM-dd')

/** All Swedish national holidays + major celebration days for a year. */
export function swedishHolidays(year: number): Holiday[] {
  const easter = easterSunday(year)
  const list: Holiday[] = [
    { date: iso(new Date(year, 0, 1)), name: 'Nyårsdagen', redDay: true },
    { date: iso(new Date(year, 0, 6)), name: 'Trettondedag jul', redDay: true },
    { date: iso(addDays(easter, -47)), name: 'Fettisdagen (semla)', redDay: false },
    { date: iso(new Date(year, 1, 14)), name: 'Alla hjärtans dag', redDay: false },
    { date: iso(addDays(easter, -3)), name: 'Långfredagen', redDay: true },
    { date: iso(addDays(easter, -1)), name: 'Påskafton', redDay: false },
    { date: iso(easter), name: 'Påskdagen', redDay: true },
    { date: iso(addDays(easter, 1)), name: 'Annandag påsk', redDay: true },
    { date: iso(new Date(year, 2, 25)), name: 'Våffeldagen', redDay: false },
    { date: iso(new Date(year, 3, 30)), name: 'Valborgsmässoafton', redDay: false },
    { date: iso(new Date(year, 4, 1)), name: 'Första maj', redDay: true },
    { date: iso(addDays(easter, 39)), name: 'Kristi himmelsfärdsdag', redDay: true },
    { date: iso(addDays(easter, 49)), name: 'Pingstdagen', redDay: true },
    { date: iso(new Date(year, 5, 6)), name: 'Sveriges nationaldag', redDay: true },
    { date: iso(dayInWindow(year, 5, 19, 25, 5)), name: 'Midsommarafton', redDay: false },
    { date: iso(dayInWindow(year, 5, 20, 26, 6)), name: 'Midsommardagen', redDay: true },
    { date: iso(new Date(year, 9, 4)), name: 'Kanelbullens dag', redDay: false },
    { date: iso(dayInWindow(year, 9, 31, 31 + 6, 6)), name: 'Alla helgons dag', redDay: true },
    { date: iso(nthWeekdayOfMonth(year, 10, 0, 2)), name: 'Fars dag', redDay: false },
    { date: iso(new Date(year, 11, 13)), name: 'Luciadagen', redDay: false },
    { date: iso(new Date(year, 11, 24)), name: 'Julafton', redDay: false },
    { date: iso(new Date(year, 11, 25)), name: 'Juldagen', redDay: true },
    { date: iso(new Date(year, 11, 26)), name: 'Annandag jul', redDay: true },
    { date: iso(new Date(year, 11, 31)), name: 'Nyårsafton', redDay: false },
    { date: iso(nthWeekdayOfMonth(year, 4, 0, 2)), name: 'Mors dag', redDay: false },
  ]
  return list.sort((a, b) => (a.date < b.date ? -1 : 1))
}

/** Holidays for the next `years` years starting from the current year. */
export function upcomingHolidays(years = 3): Holiday[] {
  const y = new Date().getFullYear()
  const out: Holiday[] = []
  for (let i = 0; i < years; i++) out.push(...swedishHolidays(y + i))
  return out
}

export { parseISO }
