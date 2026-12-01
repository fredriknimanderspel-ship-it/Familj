import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getDay,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'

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
