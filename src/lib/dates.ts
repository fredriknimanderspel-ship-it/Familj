import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  differenceInCalendarYears,
  endOfMonth,
  format,
  getDay,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { sv } from 'date-fns/locale'

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** 6x7 grid of Date objects covering the month (week starts Monday). */
export function getMonthGrid(year: number, month: number): Date[][] {
  const first = startOfMonth(new Date(year, month, 1))
  const start = startOfWeek(first, { weekStartsOn: 1 })
  const weeks: Date[][] = []
  let cursor = start
  for (let w = 0; w < 6; w++) {
    const week: Date[] = []
    for (let d = 0; d < 7; d++) {
      week.push(cursor)
      cursor = addDays(cursor, 1)
    }
    weeks.push(week)
  }
  return weeks
}

export function isInMonth(d: Date, year: number, month: number) {
  return isSameMonth(d, new Date(year, month, 1))
}

export function isToday(d: Date) {
  return isSameDay(d, new Date())
}

/** Age someone turns on their birthday in `year`. */
export function ageOn(birthDate: string, year: number): number {
  const b = parseISO(birthDate)
  return year - b.getFullYear()
}

/** The next occurrence of an annual birthday (today counts as today). */
export function nextBirthday(birthDate: string, from: Date = new Date()): Date {
  const b = parseISO(birthDate)
  let next = new Date(from.getFullYear(), b.getMonth(), b.getDate())
  if (differenceInCalendarDays(next, from) < 0) {
    next = addMonths(next, 12)
  }
  return next
}

export function daysUntil(date: Date, from: Date = new Date()): number {
  return differenceInCalendarDays(date, from)
}

/** Days until next Christmas Eve (Dec 24). */
export function daysUntilChristmas(from: Date = new Date()): number {
  const year = from.getFullYear()
  let xmas = new Date(year, 11, 24)
  if (differenceInCalendarDays(xmas, from) < 0) xmas = new Date(year + 1, 11, 24)
  return differenceInCalendarDays(xmas, from)
}

export function christmasYear(from: Date = new Date()): number {
  // If we're past Dec 24, plan for next year's Christmas
  return from > new Date(from.getFullYear(), 11, 24)
    ? from.getFullYear() + 1
    : from.getFullYear()
}

export function fmtDay(d: Date) {
  return format(d, 'd')
}

export function fmtLong(d: Date) {
  return format(d, 'EEE d MMM yyyy')
}

export function fmtTime(iso: string) {
  return format(parseISO(iso), 'HH:mm')
}

export function toLocalInputValue(d: Date) {
  // yyyy-MM-ddTHH:mm for <input type="datetime-local">
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export { endOfMonth, getDay }

/** Current age in whole years. */
export function currentAge(birthDate: string, from: Date = new Date()): number {
  return differenceInCalendarYears(from, parseISO(birthDate))
}

const STARSIGNS: { name: string; emoji: string; from: [number, number]; to: [number, number] }[] = [
  { name: 'Capricorn', emoji: '♑', from: [12, 22], to: [12, 31] },
  { name: 'Capricorn', emoji: '♑', from: [1, 1], to: [1, 19] },
  { name: 'Aquarius', emoji: '♒', from: [1, 20], to: [1, 31] },
  { name: 'Aquarius', emoji: '♒', from: [2, 1], to: [2, 18] },
  { name: 'Pisces', emoji: '♓', from: [2, 19], to: [3, 20] },
  { name: 'Aries', emoji: '♈', from: [3, 21], to: [4, 19] },
  { name: 'Taurus', emoji: '♉', from: [4, 20], to: [5, 20] },
  { name: 'Gemini', emoji: '♊', from: [5, 21], to: [6, 20] },
  { name: 'Cancer', emoji: '♋', from: [6, 21], to: [7, 22] },
  { name: 'Leo', emoji: '♌', from: [7, 23], to: [8, 22] },
  { name: 'Virgo', emoji: '♍', from: [8, 23], to: [9, 22] },
  { name: 'Libra', emoji: '♎', from: [9, 23], to: [10, 22] },
  { name: 'Scorpio', emoji: '♏', from: [10, 23], to: [11, 21] },
  { name: 'Sagittarius', emoji: '♐', from: [11, 22], to: [12, 21] },
]

/** Western starsign from a YYYY-MM-DD birth date. */
export function starsign(birthDate: string): { name: string; emoji: string } {
  const d = parseISO(birthDate)
  const val = (d.getMonth() + 1) * 100 + d.getDate()
  const hit = STARSIGNS.find((s) => {
    const fromVal = s.from[0] * 100 + s.from[1]
    const toVal = s.to[0] * 100 + s.to[1]
    return val >= fromVal && val <= toVal
  })
  return hit ?? STARSIGNS[0]
}

const CHINESE_ANIMALS = [
  { name: 'Rat', emoji: '🐀' },
  { name: 'Ox', emoji: '🐂' },
  { name: 'Tiger', emoji: '🐅' },
  { name: 'Rabbit', emoji: '🐇' },
  { name: 'Dragon', emoji: '🐉' },
  { name: 'Snake', emoji: '🐍' },
  { name: 'Horse', emoji: '🐴' },
  { name: 'Goat', emoji: '🐐' },
  { name: 'Monkey', emoji: '🐒' },
  { name: 'Rooster', emoji: '🐓' },
  { name: 'Dog', emoji: '🐕' },
  { name: 'Pig', emoji: '🐖' },
]

/** Chinese zodiac animal by birth year (year-based approximation). */
export function chineseAnimal(birthDate: string): { name: string; emoji: string } {
  const year = parseISO(birthDate).getFullYear()
  return CHINESE_ANIMALS[(year - 4) % 12]
}

/** Split a full name into first name and surname for display. */
export function splitName(name: string): { first: string; sur: string } {
  const parts = name.trim().split(/\s+/)
  if (parts.length <= 1) return { first: name.trim(), sur: '' }
  return { first: parts[0], sur: parts.slice(1).join(' ') }
}

// ── Explicit DD/MM/YYYY date input ───────────────────────────────
// The native <input type="date"> renders in the browser/OS locale
// (MM/DD/YYYY vs DD/MM/YYYY), which silently swaps day and month.
// These helpers make the format explicit and unambiguous.

/** "1990-05-15" -> "15/05/1990" */
export function isoToDisplayDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return ''
  return `${m[3]}/${m[2]}/${m[1]}`
}

/** Mask free-typed digits into DD/MM/YYYY while typing. */
export function maskDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

/** Strictly parse "DD/MM/YYYY" -> "YYYY-MM-DD", or null if not a real date. */
export function parseDisplayDate(text: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim())
  if (!m) return null
  const d = Number(m[1])
  const mo = Number(m[2])
  const y = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null
  const dt = new Date(y, mo - 1, d)
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** Display a YYYY-MM-DD date in Swedish style, e.g. "15 maj 1990". */
export function fmtBirthDate(iso: string): string {
  return format(parseISO(iso), 'd MMM yyyy', { locale: sv })
}
