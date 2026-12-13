import type { AppData, Habit, Weekday } from './model.ts'

export const DAY_MS = 24 * 60 * 60 * 1000

/** Format a date in the user's local timezone; ISO slicing would shift dates near midnight. */
export function dateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

export function isHabitScheduled(habit: Habit, date: Date): boolean {
  return habit.schedule.includes(date.getDay() as Weekday)
}

export function isHabitDueOn(habit: Habit, date: Date): boolean {
  const key = dateKey(date)
  const createdKey = dateKey(new Date(habit.createdAt))
  const archivedKey = habit.archivedAt ? dateKey(new Date(habit.archivedAt)) : null
  return key >= createdKey && (!archivedKey || key < archivedKey) && isHabitScheduled(habit, date)
}

export function getCompletedHabitIds(data: AppData, key: string): Set<string> {
  return new Set(data.completions[key] ?? [])
}

export function currentStreak(data: AppData, habit: Habit, today = new Date()): number {
  if (habit.schedule.length === 0 || habit.archivedAt) return 0
  let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12)
  // A not-yet-completed habit today does not break the streak until the day is over.
  if (isHabitScheduled(habit, cursor) && !getCompletedHabitIds(data, dateKey(cursor)).has(habit.id)) {
    cursor = addDays(cursor, -1)
  }
  let streak = 0
  for (let checked = 0; checked < 370; checked += 1) {
    if (dateKey(cursor) < dateKey(new Date(habit.createdAt))) break
    if (isHabitScheduled(habit, cursor)) {
      if (!getCompletedHabitIds(data, dateKey(cursor)).has(habit.id)) break
      streak += 1
    }
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function bestStreak(data: AppData, habit: Habit, through = new Date()): number {
  let best = 0
  let run = 0
  const start = new Date(habit.createdAt)
  const end = new Date(through.getFullYear(), through.getMonth(), through.getDate(), 12)
  let cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12)
  for (let checked = 0; cursor <= end && checked < 3700; checked += 1) {
    if (isHabitScheduled(habit, cursor)) {
      if (getCompletedHabitIds(data, dateKey(cursor)).has(habit.id)) {
        run += 1
        best = Math.max(best, run)
      } else run = 0
    }
    cursor = addDays(cursor, 1)
  }
  return best
}

export function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(date)
}

export function formatMonthDay(key: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parseDateKey(key))
}
