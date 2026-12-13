import type { AppData } from './model.ts'
import { addDays, dateKey, isHabitDueOn, parseDateKey } from './dates.ts'

export interface DailyStat {
  key: string
  label: string
  completed: number
  due: number
  rate: number
}

export function completionCount(data: AppData, key: string): number {
  const completed = new Set(data.completions[key] ?? [])
  return data.habits.filter((habit) => !habit.archivedAt && completed.has(habit.id)).length
}

export function dailyStats(data: AppData, days: number, today = new Date()): DailyStat[] {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12)
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(end, index - days + 1)
    const key = dateKey(date)
    const dueHabits = data.habits.filter((habit) => isHabitDueOn(habit, date))
    const completeSet = new Set(data.completions[key] ?? [])
    const completed = dueHabits.filter((habit) => completeSet.has(habit.id)).length
    return {
      key,
      label: new Intl.DateTimeFormat(undefined, days <= 7 ? { weekday: 'short' } : { day: 'numeric' }).format(date),
      completed,
      due: dueHabits.length,
      rate: dueHabits.length ? Math.round((completed / dueHabits.length) * 100) : 0,
    }
  })
}

export function monthlyWeeklyStats(data: AppData, today = new Date()): DailyStat[] {
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1, 12)
  const endDay = new Date(today.getFullYear(), today.getMonth() + 1, 0, 12)
  const days = Array.from({ length: endDay.getDate() }, (_, index) => {
    const date = addDays(firstDay, index)
    const key = dateKey(date)
    const dueHabits = data.habits.filter((habit) => isHabitDueOn(habit, date))
    const completedIds = new Set(data.completions[key] ?? [])
    const completed = dueHabits.filter((habit) => completedIds.has(habit.id)).length
    return { key, completed, due: dueHabits.length, rate: dueHabits.length ? Math.round((completed / dueHabits.length) * 100) : 0 }
  })
  const weekCount = Math.ceil((firstDay.getDay() + endDay.getDate()) / 7)
  return Array.from({ length: weekCount }, (_, index) => {
    const block = days.filter((_, dayIndex) => Math.floor((firstDay.getDay() + dayIndex) / 7) === index)
    const completed = block.reduce((sum, day) => sum + day.completed, 0)
    const due = block.reduce((sum, day) => sum + day.due, 0)
    return { key: block[0]?.key ?? dateKey(today), label: `Week ${index + 1}`, completed, due, rate: due ? Math.round((completed / due) * 100) : 0 }
  })
}

export function streakHistory(data: AppData, days = 30, today = new Date()): { key: string; count: number; due: number; rate: number }[] {
  return dailyStats(data, days, today).map((day) => ({ key: day.key, count: day.completed, due: day.due, rate: day.rate }))
}

export function readablePeriod(key: string): string {
  const parsed = parseDateKey(key)
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parsed)
}
