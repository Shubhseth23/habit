import { addDays, toDateKey } from './date.js'
import { bestStreak, currentStreak, getCompletion, habitsForDate, localDateKey } from './model.js'

export function completionSeries(state, days, endDate = new Date()) {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 12)
    date.setDate(date.getDate() + index - (days - 1))
    const key = toDateKey(date)
    const dueHabits = habitsForDate(state, key)
    const completed = dueHabits.filter((habit) => getCompletion(state, habit.id, key)).length
    return {
      key,
      day: date.toLocaleDateString(undefined, days <= 7 ? { weekday: 'short' } : { day: 'numeric' }),
      completed,
      due: dueHabits.length,
      rate: dueHabits.length ? Math.round((completed / dueHabits.length) * 100) : 0,
    }
  })
}

export function monthlyWeeklySeries(state, today = new Date()) {
  const first = new Date(today.getFullYear(), today.getMonth(), 1, 12)
  const finalDay = new Date(today.getFullYear(), today.getMonth() + 1, 0, 12)
  const lastVisibleDay = Math.min(finalDay.getDate(), today.getDate())
  const weekCount = Math.ceil((first.getDay() + lastVisibleDay) / 7)
  return Array.from({ length: weekCount }, (_, weekIndex) => {
    let completed = 0
    let due = 0
    const firstIndex = Math.max(1, weekIndex * 7 - first.getDay() + 1)
    const lastIndex = Math.min(lastVisibleDay, (weekIndex + 1) * 7 - first.getDay())
    for (let dayOfMonth = firstIndex; dayOfMonth <= lastIndex; dayOfMonth += 1) {
      const date = new Date(today.getFullYear(), today.getMonth(), dayOfMonth, 12)
      const key = toDateKey(date)
      const scheduled = habitsForDate(state, key)
      due += scheduled.length
      completed += scheduled.filter((habit) => getCompletion(state, habit.id, key)).length
    }
    const date = new Date(today.getFullYear(), today.getMonth(), firstIndex, 12)
    return {
      key: toDateKey(date),
      day: `Week ${weekIndex + 1}`,
      completed,
      due,
      rate: due ? Math.round((completed / due) * 100) : 0,
    }
  })
}

export function streakHistory(state, days = 30, endDate = new Date()) {
  return completionSeries(state, days, endDate).map(({ key, completed, due, rate }) => ({ key, completed, due, rate }))
}

export function streakSummary(state, today = new Date()) {
  const week = completionSeries(state, 7, today)
  const weeklyCount = week.reduce((sum, day) => sum + day.completed, 0)
  const weeklyPossible = week.reduce((sum, day) => sum + day.due, 0)
  const completedDays = completionSeries(state, 365, today).filter((day) => day.completed > 0).map((day) => day.key)
  let longest = 0
  let run = 0
  let previous = null
  for (const key of completedDays) {
    if (previous && addDays(previous, 1) === key) run += 1
    else run = 1
    longest = Math.max(longest, run)
    previous = key
  }
  const activeHabits = state.habits.filter((habit) => !habit.archivedAt)
  const current = activeHabits.reduce((sum, habit) => sum + currentStreak(state, habit, localDateKey(today)), 0)
  const best = state.habits.reduce((sum, habit) => sum + bestStreak(state, habit, localDateKey(today)), 0)
  return {
    longest,
    current,
    best,
    weeklyCount,
    weeklyRate: weeklyPossible ? Math.round((weeklyCount / weeklyPossible) * 100) : 0,
  }
}

export function todayProgress(state, date = localDateKey()) {
  const due = habitsForDate(state, date)
  const complete = due.filter((habit) => getCompletion(state, habit.id, date))
  return { due: due.length, complete: complete.length, ratio: due.length ? complete.length / due.length : 0 }
}
