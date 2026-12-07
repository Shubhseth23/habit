import { renderModal, renderShell } from './components/views.js'
import { HABIT_ICONS } from './domain/catalog.js'
import { placeCampItem, pickUpCampItem } from './domain/camp.js'
import { accrueFarm, collectFarm, completeFocusSession, projectFarm, purchaseItem, toggleHabit } from './domain/economy.js'
import { toDateKey, parseDateKey } from './domain/date.js'
import { createId, currentSchedule, getCompletion, isHabitScheduledOn, levelForXP, localDateKey, profileTotals } from './domain/model.js'
import { getLoadWarning, getSaveWarning, loadState, parseBackup, saveState, downloadBackup } from './domain/storage.js'

const root = document.querySelector('#app')
let state = loadState()
let activePage = 'today'
let selectedDate = localDateKey()
let selectedCampItem = null
let modalOpen = false
let editingHabitId = null
let modalError = ''
let tableOpen = false
let listCollapsed = false
try { listCollapsed = localStorage.getItem('mosslight.habits-collapsed') === 'true' } catch { /* optional preference */ }
let deferredInstallPrompt = null
let toast = null
let toastTimeout = 0
let lastDayKey = localDateKey()

function displayState(now = new Date()) {
  const totals = profileTotals(state)
  const viewHabits = state.habits.map((habit) => {
    const schedule = currentSchedule(habit, selectedDate) ?? currentSchedule(habit, localDateKey()) ?? { mode: 'daily', weekdays: [] }
    return { ...habit, schedule: { type: schedule.mode, days: schedule.weekdays } }
  })
  const campItems = state.campItems.map((item) => ({ ...item, instanceId: item.id, cell: item.cellIndex }))
  const projectedGarden = projectFarm(state, now)
  return {
    ...state,
    profile: {
      ...state.profile,
      name: state.profile.displayName,
      coins: totals.coins,
      xp: totals.xp,
      companions: state.unlockedCompanions,
    },
    habits: viewHabits,
    campItems,
    placed: campItems.filter((item) => item.cellIndex !== null),
    inventory: campItems.filter((item) => item.cellIndex === null).map((item) => ({ instanceId: item.id, itemId: item.itemId })),
    passive: { bank: projectedGarden.bank },
    reminders: { enabled: state.preferences.reminderEnabled, time: state.preferences.reminderTime },
    canInstall: Boolean(deferredInstallPrompt),
  }
}

function setToast(message, options = {}) {
  toast = { message, companion: options.companion ?? null, levelledUp: Boolean(options.levelledUp), kind: options.kind ?? 'reward' }
  window.clearTimeout(toastTimeout)
  renderToast()
  toastTimeout = window.setTimeout(() => {
    toast = null
    renderToast()
  }, options.duration ?? 4800)
}

function renderToast() {
  const region = document.querySelector('#toastRegion')
  if (!region) return
  if (!toast) {
    region.innerHTML = ''
    return
  }
  const companionLine = toast.companion
    ? `<span class="toast-companion">${escapeHtml(toast.companion.emoji)} ${escapeHtml(toast.companion.name)} joined your camp · ${escapeHtml(toast.companion.title)}</span>`
    : ''
  const levelLine = toast.levelledUp ? '<span class="toast-level">New forest level! More land is waiting.</span>' : ''
  region.innerHTML = `<div class="reward-toast ${toast.kind === 'notice' ? 'is-notice' : ''}" role="status"><span class="toast-mark" aria-hidden="true">${toast.kind === 'notice' ? '☼' : '✦'}</span><div class="toast-copy"><strong>${escapeHtml(toast.message)}</strong>${companionLine}${levelLine}</div><span class="toast-confetti" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span></div>`
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}

function render() {
  if (!root) return
  root.innerHTML = renderShell(activePage, displayState(), {
    selectedDate,
    collapsed: listCollapsed,
    selectedInstance: selectedCampItem,
    timer: {
      duration: Math.round(state.focusTimer.durationSeconds / 60),
      remaining: Math.max(0, state.focusTimer.remainingSeconds),
      running: state.focusTimer.status === 'running',
    },
    range: state.preferences.statsRange,
    tableOpen,
  })
  const warning = getLoadWarning() || getSaveWarning()
  if (warning) {
    const content = root.querySelector('.page-content')
    content?.insertAdjacentHTML('afterbegin', `<div class="storage-warning" role="status"><span aria-hidden="true">✦</span>${escapeHtml(warning)}</div>`)
  }
  if (modalOpen) {
    const modalHost = root.querySelector('#modalHost')
    const habit = editingHabitId ? displayState().habits.find((item) => item.id === editingHabitId) : null
    if (modalHost) modalHost.innerHTML = renderModal({ habit, error: modalError })
  }
  renderToast()
}

function commit(nextState, { rerender = true } = {}) {
  state = nextState
  saveState(state)
  if (rerender) render()
}

function openHabitModal(id = null) {
  editingHabitId = id
  modalError = ''
  modalOpen = true
  render()
  window.setTimeout(() => document.querySelector('#habitName')?.focus(), 0)
}

function closeHabitModal() {
  modalOpen = false
  editingHabitId = null
  modalError = ''
  render()
}

function getSelectedSchedule(formData) {
  const type = formData.get('scheduleType')
  if (type === 'daily') return { mode: 'daily', weekdays: [] }
  const weekdays = [...new Set(formData.getAll('days').map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))].sort((a, b) => a - b)
  return weekdays.length ? { mode: 'weekdays', weekdays } : null
}

function saveHabit(form) {
  const formData = new FormData(form)
  const name = String(formData.get('name') ?? '').trim()
  const icon = String(formData.get('icon') ?? 'sprout')
  const schedule = getSelectedSchedule(formData)
  if (!name || name.length > 60) {
    modalError = 'Give this habit a name between 1 and 60 characters.'
  } else if (!HABIT_ICONS.some((choice) => choice.id === icon)) {
    modalError = 'Choose one of the little icons.'
  } else if (!schedule) {
    modalError = 'Pick at least one day for this habit.'
  } else {
    const today = localDateKey()
    if (editingHabitId) {
      const previous = state.habits.find((habit) => habit.id === editingHabitId && !habit.archivedAt)
      if (!previous) {
        modalError = 'That habit is no longer active.'
      } else {
        const history = [...previous.scheduleHistory]
        const newest = history.at(-1)
        const changed = newest?.schedule.mode !== schedule.mode || newest?.schedule.weekdays.join(',') !== schedule.weekdays.join(',')
        if (changed) {
          const entry = { effectiveFrom: today, schedule }
          if (newest?.effectiveFrom === today) history[history.length - 1] = entry
          else history.push(entry)
        }
        const habits = state.habits.map((habit) => habit.id === editingHabitId ? { ...habit, name, icon, scheduleHistory: history } : habit)
        commit({ ...state, habits })
        closeHabitModal()
        setToast('A little habit has been tended. Change saved.')
        return
      }
    } else {
      const habit = {
        id: createId('habit'),
        name,
        icon,
        createdAt: today,
        archivedAt: null,
        scheduleHistory: [{ effectiveFrom: today, schedule }],
      }
      commit({ ...state, habits: [...state.habits, habit] })
      closeHabitModal()
      setToast('A new little habit is planted. Welcome!')
      return
    }
  }
  render()
  window.setTimeout(() => document.querySelector('#habitName')?.focus(), 0)
}

function archiveHabit(id) {
  const habit = state.habits.find((item) => item.id === id && !item.archivedAt)
  if (!habit) return
  if (!window.confirm(`Remove “${habit.name}” from your active habits? Its past history will stay in your garden.`)) return
  const today = localDateKey()
  commit({ ...state, habits: state.habits.map((item) => item.id === id ? { ...item, archivedAt: today } : item) })
  closeHabitModal()
  setToast('Habit tucked away. Its past days are still remembered.', { kind: 'notice' })
}

function toggleSelectedHabit(id) {
  const result = toggleHabit(state, id, selectedDate)
  if (result.error) {
    setToast(result.error, { kind: 'notice' })
    return
  }
  commit(result.state)
  if (!result.completed) return
  if (result.duplicate) {
    setToast('Checked! The reward for that habit and date was already collected.', { kind: 'notice' })
    return
  }
  const event = result.event
  setToast(`+${event.coins} dew-coins · +${event.xp} XP`, { companion: result.companion, levelledUp: result.levelledUp })
}

function setReminderEnabled(enabled) {
  if (!enabled) {
    commit({ ...state, preferences: { ...state.preferences, reminderEnabled: false } })
    setToast('Daily reminders are off. Enjoy the quiet.', { kind: 'notice' })
    return
  }
  if (!('Notification' in window)) {
    render()
    setToast('This browser does not support notifications. Your in-app habit list still works offline.', { kind: 'notice' })
    return
  }
  const finish = (permission) => {
    const allowed = permission === 'granted'
    commit({ ...state, preferences: { ...state.preferences, reminderEnabled: allowed } })
    setToast(allowed ? 'A gentle daily nudge is ready while Mosslight is open.' : 'Notifications were not enabled. You can still use Mosslight without them.', { kind: 'notice' })
  }
  if (Notification.permission === 'granted') finish('granted')
  else if (Notification.permission === 'denied') finish('denied')
  else Notification.requestPermission().then(finish).catch(() => finish('denied'))
}

function maybeSendReminder() {
  if (!state.preferences.reminderEnabled || !('Notification' in window) || Notification.permission !== 'granted') return
  const now = new Date()
  const today = localDateKey(now)
  if (state.preferences.lastReminderDate === today) return
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const [hour, minute] = state.preferences.reminderTime.split(':').map(Number)
  if (nowMinutes < hour * 60 + minute) return
  try {
    new Notification('A little nudge from Mosslight', { body: 'One kind thing for yourself is a lovely place to start. 🌱', icon: '/public/icon.svg', tag: `mosslight-${today}` })
    state = { ...state, preferences: { ...state.preferences, lastReminderDate: today } }
    saveState(state)
  } catch (error) {
    console.warn('Could not show the reminder notification.', error)
  }
}

function timerTick() {
  const today = localDateKey()
  if (today !== lastDayKey) {
    if (selectedDate === lastDayKey) selectedDate = today
    lastDayKey = today
    render()
  }
  maybeSendReminder()
  if (state.focusTimer.status !== 'running') {
    if (activePage === 'camp') render()
    return
  }
  const timer = state.focusTimer
  const remaining = Math.max(0, Math.ceil((Date.parse(timer.endsAt) - Date.now()) / 1000))
  if (remaining === 0) {
    const result = completeFocusSession(state, Math.max(1, Math.round(timer.durationSeconds / 60)), new Date(), Math.random, timer.sessionId)
    const completedState = {
      ...result.state,
      focusTimer: { ...timer, status: 'complete', remainingSeconds: 0, endsAt: null, sessionId: null },
    }
    commit(completedState, { rerender: false })
    render()
    setToast(`Focus finished · +${result.event?.coins ?? 0} dew-coins · +${result.event?.xp ?? 0} XP`, { companion: result.companion, levelledUp: result.levelledUp, duration: 6500 })
    return
  }
  if (remaining !== timer.remainingSeconds) {
    state = { ...state, focusTimer: { ...timer, remainingSeconds: remaining } }
    saveState(state)
    if (activePage === 'focus') render()
  } else if (activePage === 'camp') {
    render()
  }
}

function startTimer() {
  const timer = state.focusTimer
  const remaining = timer.status === 'paused' ? timer.remainingSeconds : timer.durationSeconds
  const sessionId = timer.status === 'paused' && timer.sessionId ? timer.sessionId : createId('focus')
  const endsAt = new Date(Date.now() + remaining * 1000).toISOString()
  commit({ ...state, focusTimer: { ...timer, status: 'running', remainingSeconds: remaining, endsAt, sessionId } })
}

function pauseTimer() {
  const timer = state.focusTimer
  if (timer.status !== 'running') return
  const remainingSeconds = Math.max(0, Math.ceil((Date.parse(timer.endsAt) - Date.now()) / 1000))
  commit({ ...state, focusTimer: { ...timer, status: 'paused', remainingSeconds, endsAt: null } })
}

function resetTimer() {
  const timer = state.focusTimer
  commit({ ...state, focusTimer: { ...timer, status: 'idle', remainingSeconds: timer.durationSeconds, endsAt: null, sessionId: null } })
}

function setFocusDuration(minutes) {
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 90 || state.focusTimer.status === 'running') return
  const durationSeconds = minutes * 60
  commit({ ...state, focusTimer: { status: 'idle', durationSeconds, remainingSeconds: durationSeconds, endsAt: null, sessionId: null } })
}

function handleCampCell(actionElement) {
  const cellIndex = Number(actionElement.dataset.cell)
  if (!Number.isInteger(cellIndex)) return
  if (selectedCampItem) {
    const occupied = state.campItems.find((item) => item.cellIndex === cellIndex)
    if (occupied && occupied.id !== selectedCampItem) {
      setToast('That little patch is already occupied. Try another tile.', { kind: 'notice' })
      return
    }
    const result = placeCampItem(state, selectedCampItem, cellIndex, levelForXP(profileTotals(state).xp))
    if (!result.ok) {
      const message = result.reason === 'locked-cell' ? 'That patch unlocks as Moss grows.' : 'Choose something from your backpack first.'
      setToast(message, { kind: 'notice' })
      return
    }
    commit(result.state)
    selectedCampItem = null
    render()
    setToast('Settled in. This spot looks lovely.')
    return
  }
  const placed = state.campItems.find((item) => item.cellIndex === cellIndex)
  if (placed) {
    const result = pickUpCampItem(state, placed.id)
    if (result.ok) {
      selectedCampItem = placed.id
      commit(result.state)
      render()
      setToast('Picked up. Tap an empty patch to move it.', { kind: 'notice' })
    }
  }
}

async function installApp() {
  if (!deferredInstallPrompt) {
    setToast('If your browser supports installs, use its menu to add Mosslight to your home screen.', { kind: 'notice' })
    return
  }
  deferredInstallPrompt.prompt()
  await deferredInstallPrompt.userChoice
  deferredInstallPrompt = null
  render()
}

async function handleAction(actionElement, clickEvent) {
  const action = actionElement.dataset.action
  const id = actionElement.dataset.id
  if (action === 'new-habit') openHabitModal()
  else if (action === 'edit-habit') openHabitModal(id)
  else if (action === 'close-modal') closeHabitModal()
  else if (action === 'close-modal-backdrop' && clickEvent.target === actionElement) closeHabitModal()
  else if (action === 'delete-habit') archiveHabit(id)
  else if (action === 'toggle-habit') toggleSelectedHabit(id)
  else if (action === 'toggle-habit-list') {
    listCollapsed = !listCollapsed
    try { localStorage.setItem('mosslight.habits-collapsed', String(listCollapsed)) } catch { /* optional preference */ }
    render()
  } else if (action === 'buy-item') {
    const result = purchaseItem(state, id)
    if (!result.ok) setToast(result.reason === 'not-enough-coins' ? 'A few more dew-coins first.' : 'That shop item is not available.', { kind: 'notice' })
    else {
      selectedCampItem = result.instance.id
      commit(result.state)
      setToast(`${result.item.name} is yours. Choose a patch to place it.`)
    }
  } else if (action === 'select-item') {
    selectedCampItem = actionElement.dataset.instance
    render()
  } else if (action === 'place-item' || action === 'pickup-item') {
    handleCampCell(actionElement)
  } else if (action === 'cancel-place') {
    selectedCampItem = null
    render()
  } else if (action === 'collect-garden') {
    const result = collectFarm(state)
    commit(result.state)
    setToast(result.coins ? `Collected ${result.coins} dew-coins from the garden.` : 'Your garden needs a little more time.', { kind: result.coins ? 'reward' : 'notice' })
  } else if (action === 'start-timer') startTimer()
  else if (action === 'pause-timer') pauseTimer()
  else if (action === 'reset-timer') resetTimer()
  else if (action === 'set-duration') setFocusDuration(Number(actionElement.dataset.minutes))
  else if (action === 'set-custom-duration') {
    const input = document.querySelector('[data-field="custom-focus-minutes"]')
    const value = Number(input?.value)
    if (!Number.isInteger(value) || value < 5 || value > 90) setToast('Choose a whole number from 5 to 90 minutes.', { kind: 'notice' })
    else setFocusDuration(value)
  } else if (action === 'set-range') {
    const value = Number(actionElement.dataset.days)
    if ([7, 30].includes(value)) commit({ ...state, preferences: { ...state.preferences, statsRange: value } })
  } else if (action === 'toggle-chart-table') {
    tableOpen = !tableOpen
    render()
  } else if (action === 'export-data') {
    downloadBackup(state)
    setToast('Backup downloaded. Keep it somewhere safe.', { kind: 'notice' })
  } else if (action === 'import-data') {
    document.querySelector('[data-field="backup-file"]')?.click()
  } else if (action === 'install-app') await installApp()
}

root?.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null
  if (!target) return
  const pageButton = target.closest('[data-page]')
  if (pageButton) {
    event.preventDefault()
    activePage = pageButton.dataset.page || 'today'
    render()
    return
  }
  const actionElement = target.closest('[data-action]')
  if (!actionElement) return
  event.preventDefault()
  void handleAction(actionElement, event)
})

root?.addEventListener('submit', (event) => {
  const form = event.target
  if (!(form instanceof HTMLFormElement)) return
  if (form.dataset.form === 'habit') {
    event.preventDefault()
    saveHabit(form)
  } else if (form.dataset.form === 'profile') {
    event.preventDefault()
    const name = String(new FormData(form).get('name') ?? '').trim()
    if (!name || name.length > 24) {
      setToast('Pick a name between 1 and 24 characters.', { kind: 'notice' })
      return
    }
    commit({ ...state, profile: { ...state.profile, displayName: name } })
    setToast(`Moss will call you ${name}. Good choice.`)
  }
})

root?.addEventListener('change', (event) => {
  const target = event.target
  if (!(target instanceof HTMLInputElement)) return
  const field = target.dataset.field
  if (field === 'selected-date') {
    const parsed = parseDateKey(target.value)
    const next = parsed ? toDateKey(parsed) : localDateKey()
    selectedDate = next > localDateKey() ? localDateKey() : next
    render()
  } else if (field === 'reminder-enabled') {
    setReminderEnabled(target.checked)
  } else if (field === 'reminder-time') {
    const value = target.value
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      commit({ ...state, preferences: { ...state.preferences, reminderTime: value, lastReminderDate: null } })
      setToast(`Reminder time set to ${value}.`, { kind: 'notice' })
    }
  } else if (field === 'backup-file') {
    const file = target.files?.[0]
    if (!file) return
    if (file.size > 1_000_000) {
      setToast('Backups larger than 1 MB are not supported.', { kind: 'notice' })
      target.value = ''
      return
    }
    void file.text().then((text) => {
      const imported = parseBackup(text)
      if (!window.confirm('Replace the garden on this device with this backup? This cannot be undone.')) return
      state = imported
      selectedDate = localDateKey()
      selectedCampItem = null
      activePage = 'today'
      saveState(state)
      render()
      setToast('Garden restored from backup. Welcome back!')
    }).catch((error) => {
      setToast(error instanceof Error ? error.message : 'That backup could not be read.', { kind: 'notice', duration: 6500 })
    }).finally(() => { target.value = '' })
  }
})

root?.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && modalOpen) closeHabitModal()
})

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  deferredInstallPrompt = event
  if (activePage === 'settings') render()
})
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null
  setToast('Mosslight is tucked onto your home screen. 🌱', { kind: 'notice' })
})

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Offline cache is not available yet.', error))
  })
}

window.setInterval(timerTick, 1000)
render()

// Keep the stored garden aligned with the current farm clock without granting whole coins automatically.
if (state.campItems.some((item) => item.itemId === 'berry-garden' && item.cellIndex !== null)) {
  state = accrueFarm(state)
  saveState(state)
}
