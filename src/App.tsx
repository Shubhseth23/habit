import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ChangeEvent } from 'react'
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, Bell, BookOpen, CalendarDays, ChartColumnIncreasing,
  Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Coins, Download, Flame,
  Flower2, House, Leaf, ListTodo, LockKeyhole, Pause, Pencil, Play, Plus, RotateCcw,
  Settings, ShoppingBag, Sparkles, Sprout, Trees, Trophy, Upload, X,
} from 'lucide-react'
import Mascot from './components/Mascot'
import ChartCard from './components/ChartCard'
import { addDays, bestStreak, currentStreak, dateKey, formatShortDate, getCompletedHabitIds, isHabitDueOn, parseDateKey } from './domain/dates'
import { addFocusSession, buyItem, collectFarm, farmCoinsReady, toggleHabitCompletion, placeCampItem } from './domain/economy'
import { levelProgress, unlockedCampSize, farmCoinsPerHour } from './domain/progression'
import { dailyStats, monthlyWeeklyStats, streakHistory } from './domain/stats'
import { loadData, parseBackup, saveData } from './domain/storage'
import { COMPANIONS, makeId, SHOP, WEEKDAYS, type AppData, type Habit, type Weekday } from './domain/model'

const ICONS = ['🌿', '💧', '📖', '🧘', '🚶', '🥗', '✍️', '🫧', '💤', '🎨', '☀️', '🪴']
const DAY_MS = 24 * 60 * 60 * 1000

type Page = 'today' | 'camp' | 'stats' | 'settings'
type Toast = { title: string; detail?: string; kind?: 'success' | 'info' | 'error' }
type Group = { id: string; label: string; habits: Habit[] }

function groupId(habit: Habit) {
  const days = [...habit.schedule].sort((a, b) => a - b)
  if (days.length === 7) return 'everyday'
  if (days.length === 5 && days.join(',') === '1,2,3,4,5') return 'weekdays'
  return 'my-days'
}

function getGroups(habits: Habit[]): Group[] {
  const definitions = [
    { id: 'everyday', label: 'Every day' },
    { id: 'weekdays', label: 'Weekdays' },
    { id: 'my-days', label: 'My selected days' },
  ]
  return definitions.map((group) => ({ ...group, habits: habits.filter((habit) => groupId(habit) === group.id) })).filter((group) => group.habits.length)
}

function numberLabel(value: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value)
}

function dateHeading(key: string, todayKey: string) {
  if (key === todayKey) return 'Today'
  if (key === dateKey(addDays(parseDateKey(todayKey)!, -1))) return 'Yesterday'
  return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(parseDateKey(key)!)
}

function MascotLine({ level, onMore }: { level: ReturnType<typeof levelProgress>; onMore: () => void }) {
  return (
    <section className="hello-card">
      <div className="hello-copy">
        <span className="eyebrow"><Sparkles size={13} /> A tiny note from the woods</span>
        <h2>Little by little<br />is still lovely.</h2>
        <p>Sprig saved you a sunny patch. One small promise at a time.</p>
        <button className="text-link" type="button" onClick={onMore}>Ask Sprig for a thought <ArrowRight size={15} /></button>
      </div>
      <div className="hello-art" aria-label={`Sprig, your level ${level.level} forest spirit`}>
        <div className="sun-halo" />
        <Mascot evolution={level.evolution} size={150} />
        <span className="hello-spark hello-spark--one">✦</span><span className="hello-spark hello-spark--two">✳</span>
        <span className="hello-ground" />
      </div>
      <div className="hello-leaf hello-leaf--one" /><div className="hello-leaf hello-leaf--two" />
    </section>
  )
}

function HabitDialog({ habit, onClose, onSave }: { habit?: Habit; onClose: () => void; onSave: (name: string, icon: string, schedule: Weekday[]) => void }) {
  const [name, setName] = useState(habit?.name ?? '')
  const [icon, setIcon] = useState(habit?.icon ?? '🌿')
  const [schedule, setSchedule] = useState<Weekday[]>(habit?.schedule ?? [0, 1, 2, 3, 4, 5, 6])
  const [error, setError] = useState('')

  function toggleDay(day: Weekday) {
    setSchedule((current) => current.includes(day) ? current.filter((value) => value !== day) : [...current, day].sort((a, b) => a - b))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return setError('Give this little promise a name first.')
    if (schedule.length === 0) return setError('Choose at least one day so your habit knows when to visit.')
    onSave(name.trim(), icon, schedule)
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal habit-modal" role="dialog" aria-modal="true" aria-labelledby="habit-dialog-title">
        <div className="modal-heading"><div><span className="eyebrow">A promise to yourself</span><h2 id="habit-dialog-title">{habit ? 'Tend this habit' : 'Plant a new habit'}</h2></div><button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
        <form onSubmit={submit}>
          <label className="field-label" htmlFor="habit-name">Habit name</label>
          <input autoFocus id="habit-name" className="text-input" maxLength={60} placeholder="e.g. Read a few pages" value={name} onChange={(event) => { setName(event.target.value); setError('') }} />
          <div className="field-label icon-label">Pick a little picture</div>
          <div className="icon-picker" role="radiogroup" aria-label="Habit icon">
            {ICONS.map((candidate) => <button type="button" key={candidate} role="radio" aria-checked={candidate === icon} aria-label={`Use ${candidate}`} className={`icon-choice ${candidate === icon ? 'is-selected' : ''}`} onClick={() => setIcon(candidate)}>{candidate}</button>)}
          </div>
          <div className="field-label schedule-label">Which days?</div>
          <div className="weekday-picker" role="group" aria-label="Schedule weekdays">
            {WEEKDAYS.map((day) => <button className={`weekday-chip ${schedule.includes(day.value) ? 'is-selected' : ''}`} type="button" aria-pressed={schedule.includes(day.value)} key={day.value} onClick={() => toggleDay(day.value)}>{day.short}<span>{day.full.slice(0, 3)}</span></button>)}
          </div>
          <div className="schedule-shortcuts"><button type="button" onClick={() => setSchedule([0, 1, 2, 3, 4, 5, 6])}>Every day</button><button type="button" onClick={() => setSchedule([1, 2, 3, 4, 5])}>Weekdays</button><button type="button" onClick={() => setSchedule([0, 6])}>Weekends</button></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button className="button button--quiet" type="button" onClick={onClose}>Not now</button><button className="button button--primary" type="submit"><Check size={16} /> {habit ? 'Save changes' : 'Plant habit'}</button></div>
        </form>
      </section>
    </div>
  )
}

function App() {
  const [data, setData] = useState<AppData>(() => loadData())
  const [page, setPage] = useState<Page>('today')
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))
  const [habitDialog, setHabitDialog] = useState<Habit | 'new' | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const [saveOk, setSaveOk] = useState(true)
  const [duration, setDuration] = useState(25)
  const [secondsLeft, setSecondsLeft] = useState(25 * 60)
  const [timerEndsAt, setTimerEndsAt] = useState<number | null>(null)
  const completedTimer = useRef(false)
  const finishFocusRef = useRef<() => void>(() => undefined)
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [selectedCampItem, setSelectedCampItem] = useState<string | null>(null)
  const [shopFilter, setShopFilter] = useState<'all' | 'decor' | 'garden'>('all')
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [importInputKey, setImportInputKey] = useState(0)
  const [reminderInfo, setReminderInfo] = useState('')
  const reminderFired = useRef('')

  const todayKey = dateKey(new Date())
  const level = useMemo(() => levelProgress(data.profile.totalXp), [data.profile.totalXp])
  const campSize = unlockedCampSize(level.level)
  const farmReady = farmCoinsReady(data)
  const incomeRate = farmCoinsPerHour(data)
  const activeHabits = data.habits.filter((habit) => !habit.archivedAt)
  const dateObj = parseDateKey(selectedDate)!
  const selectedHabits = data.habits.filter((habit) => isHabitDueOn(habit, dateObj))
  const completedIds = getCompletedHabitIds(data, selectedDate)
  const finishedCount = selectedHabits.filter((habit) => completedIds.has(habit.id)).length
  const completionPercent = selectedHabits.length ? Math.round((finishedCount / selectedHabits.length) * 100) : 0
  const activeGroups = getGroups(selectedHabits)
  const statsWeek = dailyStats(data, 7)
  const statsMonth = monthlyWeeklyStats(data)
  const statsHistory = streakHistory(data, 30)
  const quotes = [
    'A tiny step still changes where the path goes.',
    'You are allowed to grow at your own pace. I checked with the moss.',
    'A rest is not a detour. The trees take naps too.',
    'I believe in you, and I have excellent taste in little leaves.',
  ]

  const notify = useCallback((message: Toast) => setToast(message), [])

  useEffect(() => {
    setSaveOk(saveData(data))
  }, [data])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const finishFocus = useCallback(() => {
    if (completedTimer.current) return
    completedTimer.current = true
    const minutes = duration
    setTimerEndsAt(null)
    setSecondsLeft(minutes * 60)
    setData((current) => {
      const result = addFocusSession(current, minutes)
      const companionText = result.result.companion ? ` A new friend joined: ${result.result.companion.name}!` : ''
      notify({ title: `Focus complete! +${result.result.coins} dew-coins`, detail: `+${result.result.xp} forest XP.${companionText}` })
      return result.data
    })
  }, [duration, notify])

  useEffect(() => { finishFocusRef.current = finishFocus }, [finishFocus])

  useEffect(() => {
    if (timerEndsAt === null) return
    const ticker = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining === 0) finishFocusRef.current()
    }, 250)
    return () => window.clearInterval(ticker)
  }, [timerEndsAt])

  useEffect(() => {
    if (!data.settings.reminderEnabled || !('Notification' in window)) return
    const checkReminder = () => {
      const now = new Date()
      const today = dateKey(now)
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      const marker = `${today}-${data.settings.reminderTime}`
      if (time !== data.settings.reminderTime || reminderFired.current === marker) return
      reminderFired.current = marker
      const due = data.habits.some((habit) => isHabitDueOn(habit, now) && !getCompletedHabitIds(data, today).has(habit.id))
      if (due && Notification.permission === 'granted') new Notification('A little check-in?', { body: 'Your forest friends saved you a quiet moment for today.', icon: '/icon.svg' })
    }
    checkReminder()
    const interval = window.setInterval(checkReminder, 30_000)
    return () => window.clearInterval(interval)
  }, [data.settings.reminderEnabled, data.settings.reminderTime, data.habits, data.completions])

  useEffect(() => {
    const captureInstall = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', captureInstall)
    return () => window.removeEventListener('beforeinstallprompt', captureInstall)
  }, [])

  function openNewHabit() { setHabitDialog('new') }

  function saveHabit(name: string, icon: string, schedule: Weekday[]) {
    if (habitDialog && habitDialog !== 'new') {
      const id = habitDialog.id
      setData((current) => ({ ...current, habits: current.habits.map((habit) => habit.id === id ? { ...habit, name, icon, schedule } : habit) }))
      notify({ title: 'Habit updated', detail: 'A fresh little plan, ready when you are.' })
    } else {
      const habit: Habit = { id: makeId('habit'), name, icon, schedule, createdAt: new Date().toISOString() }
      setData((current) => ({ ...current, habits: [...current.habits, habit] }))
      notify({ title: 'A new habit took root', detail: '+12 forest XP when you check it off.' })
    }
    setHabitDialog(null)
  }

  function archiveHabit(habit: Habit) {
    if (!window.confirm(`Tuck “${habit.name}” away? Its old check-ins will stay in your history.`)) return
    setData((current) => ({ ...current, habits: current.habits.map((item) => item.id === habit.id ? { ...item, archivedAt: new Date().toISOString() } : item) }))
    notify({ title: 'Habit tucked away', detail: 'Its past check-ins are still safe in your story.', kind: 'info' })
  }

  function toggleHabit(habit: Habit) {
    if (!isHabitDueOn(habit, dateObj)) return
    setData((current) => {
      const result = toggleHabitCompletion(current, habit.id, selectedDate)
      if (result.reward) {
        const found = result.reward.companion
        notify({ title: `Lovely work! +${result.reward.coins} dew-coins`, detail: `+${result.reward.xp} forest XP${found ? ` · A new friend joined: ${found.name}!` : ''}` })
      } else if (!result.completed) {
        notify({ title: 'Check-in changed', detail: 'Your earned coins stay yours. Past rewards are never taken back.', kind: 'info' })
      } else {
        notify({ title: 'That check-in was already celebrated', detail: 'Revisiting a day won’t earn the same reward twice.', kind: 'info' })
      }
      return result.data
    })
  }

  function changeDay(amount: number) {
    const next = addDays(dateObj, amount)
    if (next <= new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate(), 12)) setSelectedDate(dateKey(next))
  }

  function startTimer() {
    if (secondsLeft <= 0) setSecondsLeft(duration * 60)
    completedTimer.current = false
    setTimerEndsAt(Date.now() + Math.max(secondsLeft, 1) * 1000)
  }

  function pauseTimer() {
    if (timerEndsAt !== null) {
      const remaining = Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000))
      setSecondsLeft(remaining)
      setTimerEndsAt(null)
    }
  }

  function resetTimer() {
    setTimerEndsAt(null)
    setSecondsLeft(duration * 60)
    completedTimer.current = false
  }

  function updateDuration(value: number) {
    const next = Math.min(60, Math.max(15, value))
    setDuration(next)
    setSecondsLeft(next * 60)
    setTimerEndsAt(null)
    completedTimer.current = false
  }

  async function requestReminder() {
    if (!('Notification' in window)) {
      setReminderInfo('This browser cannot show notifications. Your habit list still works right here.')
      return
    }
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    if (permission === 'granted') {
      setData((current) => ({ ...current, settings: { ...current.settings, reminderEnabled: true } }))
      setReminderInfo('A gentle browser notification will appear at your chosen time while Mosslight is open.')
    } else {
      setData((current) => ({ ...current, settings: { ...current.settings, reminderEnabled: false } }))
      setReminderInfo('Notifications are blocked. You can enable them in your browser settings.')
    }
  }

  function setReminderTime(value: string) {
    setData((current) => ({ ...current, settings: { ...current.settings, reminderTime: value } }))
  }

  function collectDew() {
    setData((current) => {
      const result = collectFarm(current)
      if (result.coins) notify({ title: `Garden visit! +${result.coins} dew-coins`, detail: 'The berry patch has been quietly busy.' })
      else notify({ title: 'Not quite ripe yet', detail: 'Your garden needs a little more time. Try again in an hour.', kind: 'info' })
      return result.data
    })
  }

  function purchase(itemId: string) {
    const result = buyItem(data, itemId)
    if (result.error) return notify({ title: 'A few more dew-coins first', detail: `This little treasure costs ${SHOP.find((item) => item.id === itemId)?.cost ?? 0} coins.`, kind: 'info' })
    if (!result.instance) return
    setData(result.data)
    setSelectedCampItem(result.instance.instanceId)
    notify({ title: `${SHOP.find((item) => item.id === itemId)?.name ?? 'A new item'} is yours`, detail: 'Choose a free patch of land to place it.' })
  }

  function placeOnTile(col: number, row: number) {
    const itemHere = data.camp.items.find((item) => item.col === col && item.row === row)
    if (itemHere) {
      setSelectedCampItem(itemHere.instanceId)
      return
    }
    if (!selectedCampItem) return
    const result = placeCampItem(data, selectedCampItem, col, row)
    if (result.error) return notify({ title: 'That patch is already occupied', detail: result.error, kind: 'info' })
    setData(result.data)
    setSelectedCampItem(null)
    notify({ title: 'A cozy new corner', detail: 'Your camp looks a little more like you.' })
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `mosslight-backup-${todayKey}.json`
    link.click()
    URL.revokeObjectURL(url)
    notify({ title: 'A copy of your forest is on its way', detail: 'Keep the backup somewhere safe.' })
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      if (file.size > 5_000_000) throw new Error('That backup is quite large. Choose a file smaller than 5 MB.')
      const imported = parseBackup(await file.text())
      if (!window.confirm('Replace this forest with the backup? Your current progress will be replaced.')) return
      setData(imported)
      setSelectedDate(todayKey)
      setSelectedCampItem(null)
      notify({ title: 'Your forest is home again', detail: 'Habits, camp and check-ins have been restored.' })
    } catch (error) {
      notify({ title: 'Could not open that backup', detail: error instanceof Error ? error.message : 'Try a Mosslight backup file.', kind: 'error' })
    } finally {
      setImportInputKey((key) => key + 1)
    }
  }

  async function installApp() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  const navItems: { id: Page; label: string; icon: typeof House }[] = [
    { id: 'today', label: 'Today', icon: ListTodo },
    { id: 'camp', label: 'My camp', icon: Trees },
    { id: 'stats', label: 'My growth', icon: ChartColumnIncreasing },
    { id: 'settings', label: 'Settings', icon: Settings },
  ]
  const pageTitles: Record<Page, string> = { today: 'Today', camp: 'My little camp', stats: 'A gentle look back', settings: 'Make it yours' }
  const timerMinutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const timerSeconds = String(secondsLeft % 60).padStart(2, '0')
  const timerProgress = 1 - secondsLeft / (duration * 60)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#today" onClick={(event) => { event.preventDefault(); setPage('today') }} aria-label="Mosslight home">
          <span className="brand-mark"><Leaf size={21} strokeWidth={2.25} /></span>
          <span className="brand-name">mosslight<span>little habits, happy forest</span></span>
        </a>
        <div className="sidebar-label">YOUR CORNER OF THE WOODS</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon
            return <button className={`nav-link ${page === item.id ? 'is-active' : ''}`} type="button" key={item.id} onClick={() => setPage(item.id)} aria-current={page === item.id ? 'page' : undefined}><Icon size={18} /><span>{item.label}</span>{item.id === 'camp' && level.level < 3 && <span className="nav-pill">1</span>}</button>
          })}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-level-card">
          <div className="sidebar-level-top"><span className="level-avatar"><Mascot evolution={level.evolution} size={41} /></span><div><strong>Level {level.level}</strong><span>{level.evolution === 'elder' ? 'Old-growth spirit' : `${level.xpForNextLevel - level.xpIntoLevel} XP to grow`}</span></div></div>
          <div className="xp-track"><span style={{ width: `${level.progress}%` }} /></div>
          <div className="xp-label"><span>Forest XP</span><span>{level.xpIntoLevel} / {level.xpForNextLevel}</span></div>
        </div>
        <div className="sidebar-footer"><div className="offline-indicator"><span /> Grows right here, on your device</div><span className="version-label">A small, free forest · v1.0</span></div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark"><Leaf size={19} /></span><span>mosslight</span></div>
          <div className="breadcrumb"><span>Your forest</span><ChevronRight size={14} /><strong>{pageTitles[page]}</strong></div>
          <div className="topbar-actions">
            <button className="coin-pill" type="button" onClick={() => setPage('camp')} aria-label={`${data.profile.coins} dew-coins, visit camp shop`}><span className="coin-icon"><Coins size={15} /></span><strong>{numberLabel(data.profile.coins)}</strong><span>dew-coins</span></button>
            <button className="avatar-button" type="button" onClick={() => setPage('settings')} aria-label="Open settings"><Mascot evolution={level.evolution} size={39} /></button>
          </div>
        </header>

        <div className="page-content">
          {page === 'today' && <>
            <div className="page-title-row"><div><span className="eyebrow"><span className="eyebrow-dot" /> YOUR LITTLE FOREST</span><h1>Good things grow <span>here.</span></h1><p className="page-subtitle">A softer sort of to-do list, just for you.</p></div><button className="button button--primary add-habit-button" type="button" onClick={openNewHabit}><Plus size={16} /> Add a habit</button></div>
            <MascotLine level={level} onMore={() => { setQuoteIndex((value) => (value + 1) % quotes.length); notify({ title: 'Sprig says…', detail: quotes[(quoteIndex + 1) % quotes.length], kind: 'info' }) }} />
            <section className="today-layout" aria-label="Today's habits and focus timer">
              <div className="habit-panel panel">
                <div className="panel-heading habit-panel-heading">
                  <div className="section-icon section-icon--mint"><CalendarDays size={17} /></div>
                  <div className="heading-copy"><h2>Your daily tending</h2><p>{dateHeading(selectedDate, todayKey)}{selectedDate !== todayKey ? ' · you can still edit this day' : ' · tiny is terrific'}</p></div>
                  <div className="day-switcher"><button className="icon-button" type="button" aria-label="Show previous day" onClick={() => changeDay(-1)}><ChevronLeft size={17} /></button><button className="date-button" type="button" onClick={() => setSelectedDate(todayKey)} disabled={selectedDate === todayKey}>{selectedDate === todayKey ? 'Today' : 'Back to today'}</button><button className="icon-button" type="button" aria-label="Show next day" onClick={() => changeDay(1)} disabled={selectedDate === todayKey}><ChevronRight size={17} /></button></div>
                </div>
                <div className="day-progress"><div className="day-progress-track"><span style={{ width: `${completionPercent}%` }} /></div><div className="day-progress-caption"><span>{selectedHabits.length ? `${finishedCount} of ${selectedHabits.length} little promises kept` : 'No promises for this day'}</span><strong>{completionPercent}%</strong></div></div>
                {selectedHabits.length === 0 ? <div className="empty-habits"><span className="empty-sprout">🌱</span><h3>A lovely blank patch.</h3><p>{activeHabits.length ? 'None of your habits are scheduled for this day.' : 'Plant a small habit and we’ll help it grow.'}</p><button className="button button--soft" type="button" onClick={openNewHabit}><Plus size={15} /> Plant a habit</button></div> : <div className="habit-groups">
                  {activeGroups.map((group) => {
                    const collapsed = data.settings.collapsedHabitGroups.includes(group.id)
                    return <section className="habit-group" key={group.id}>
                      <button className="habit-group-toggle" type="button" aria-expanded={!collapsed} onClick={() => setData((current) => ({ ...current, settings: { ...current.settings, collapsedHabitGroups: collapsed ? current.settings.collapsedHabitGroups.filter((id) => id !== group.id) : [...current.settings.collapsedHabitGroups, group.id] } }))}>
                        <span>{group.label}<span className="group-count">{group.habits.length}</span></span><ChevronDown className={collapsed ? 'is-collapsed' : ''} size={16} />
                      </button>
                      {!collapsed && <div className="habit-list">{group.habits.map((habit) => {
                        const complete = completedIds.has(habit.id)
                        const streak = currentStreak(data, habit)
                        return <article className={`habit-row ${complete ? 'is-complete' : ''}`} key={habit.id}>
                          <button className={`habit-check ${complete ? 'is-checked' : ''}`} type="button" onClick={() => toggleHabit(habit)} aria-label={`${complete ? 'Uncheck' : 'Complete'} ${habit.name}`} aria-pressed={complete}>{complete && <Check size={16} strokeWidth={2.6} />}</button>
                          <span className="habit-icon" aria-hidden="true">{habit.icon}</span>
                          <div className="habit-row-copy"><strong>{habit.name}</strong><span>{streak > 0 ? <><Flame size={12} /> {streak} day{streak === 1 ? '' : 's'} growing</> : 'One small step is enough'}</span></div>
                          <div className="habit-row-actions"><button className="icon-button habit-action" type="button" aria-label={`Edit ${habit.name}`} onClick={() => setHabitDialog(habit)}><Pencil size={15} /></button><button className="icon-button habit-action" type="button" aria-label={`Delete ${habit.name}`} onClick={() => archiveHabit(habit)}><X size={16} /></button></div>
                          {complete && <span className="complete-stamp" aria-label="Completed"><Check size={13} /> done</span>}
                        </article>
                      })}</div>}
                    </section>
                  })}
                  <button className="add-another" type="button" onClick={openNewHabit}><span><Plus size={15} /></span> Add one more tiny promise</button>
                </div>}
                <div className="habit-panel-footer"><span><LockKeyhole size={13} /> Only you can see your little forest.</span><button type="button" className="text-link" onClick={() => setPage('stats')}>See your story <ArrowRight size={14} /></button></div>
              </div>

              <aside className="focus-column">
                <section className="focus-card panel">
                  <div className="focus-title-row"><div className="section-icon section-icon--peach"><Clock3 size={17} /></div><div className="heading-copy"><h2>Quiet focus</h2><p>A small pocket of now</p></div><span className="focus-leaf"><Leaf size={18} /></span></div>
                  <div className="timer-visual" style={{ '--timer-progress': `${timerProgress * 100}%` } as React.CSSProperties}>
                    <div className="timer-inner"><span className="timer-time">{timerMinutes}<span>:</span>{timerSeconds}</span><span className="timer-label">{timerEndsAt !== null ? 'you’ve got this' : secondsLeft < duration * 60 ? 'paused, gently' : 'minutes to yourself'}</span></div>
                  </div>
                  <div className="timer-duration"><label htmlFor="focus-duration">Session length</label><strong>{duration} min</strong><input id="focus-duration" type="range" min="15" max="60" step="5" value={duration} disabled={timerEndsAt !== null} onChange={(event) => updateDuration(Number(event.target.value))} aria-valuetext={`${duration} minutes`} /><div className="duration-ends"><span>15 min</span><span>60 min</span></div></div>
                  <div className="timer-actions">{timerEndsAt === null ? <button className="button button--primary focus-start" type="button" onClick={startTimer}><Play size={16} fill="currentColor" /> {secondsLeft < duration * 60 ? 'Continue focus' : 'Begin a session'}</button> : <button className="button button--primary focus-start" type="button" onClick={pauseTimer}><Pause size={16} fill="currentColor" /> Take a pause</button>}<button className="icon-button timer-reset" type="button" onClick={resetTimer} aria-label="Reset focus timer"><RotateCcw size={16} /></button></div>
                  <div className="focus-reward"><Sparkles size={14} /><span>Finish a session for <strong>+16 coins</strong> and <strong>+20 XP</strong></span></div>
                  <p className="focus-footnote">No rush. The clock is just here to hold your place.</p>
                </section>
                <section className="daily-widget panel">
                  <div className="widget-heading"><div><span className="eyebrow">A LITTLE CHECK-IN</span><h3>{dateHeading(todayKey, todayKey)} at a glance</h3></div><span className="widget-date">{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date())}</span></div>
                  <div className="widget-progress"><span style={{ width: `${data.habits.filter((habit) => isHabitDueOn(habit, new Date()) && getCompletedHabitIds(data, todayKey).has(habit.id)).length / Math.max(1, data.habits.filter((habit) => isHabitDueOn(habit, new Date())).length) * 100}%` }} /></div>
                  <div className="widget-checks">{data.habits.filter((habit) => isHabitDueOn(habit, new Date())).slice(0, 4).map((habit) => <span key={habit.id} className={getCompletedHabitIds(data, todayKey).has(habit.id) ? 'widget-done' : ''}><span>{getCompletedHabitIds(data, todayKey).has(habit.id) ? <Check size={11} /> : habit.icon}</span>{habit.name}</span>)}{activeHabits.length > 4 && <button type="button" onClick={() => setPage('today')}>+ {activeHabits.length - 4} more</button>}</div>
                  <button className="widget-link" type="button" onClick={() => setPage('settings')}>Keep this close <ArrowRight size={14} /></button>
                </section>
              </aside>
            </section>
            <section className="soft-nudge"><span className="nudge-icon"><Flower2 size={18} /></span><p><strong>There’s no behind here.</strong> Come back when you’re ready. Your forest will be right here.</p><button type="button" className="text-link" onClick={() => setPage('camp')}>See your camp <ArrowRight size={14} /></button></section>
          </>}

          {page === 'camp' && <>
            <div className="page-title-row"><div><span className="eyebrow"><span className="eyebrow-dot" /> YOUR PATCH OF THE WORLD</span><h1>A place to <span>grow.</span></h1><p className="page-subtitle">A tiny home for all your little wins.</p></div><div className="camp-level-chip"><span className="level-dot"><Sprout size={16} /></span><span>Level {level.level}<small>{campSize.columns} × {campSize.rows} land</small></span></div></div>
            <div className="camp-layout">
              <div className="camp-main-column">
                <section className="camp-scene panel">
                  <div className="camp-scene-header"><div><span className="eyebrow">THE MOSSY CLEARING</span><h2>Your camp, just as it is.</h2><p>{selectedCampItem ? 'Pick an empty tile to place your treasure.' : 'A little nest for all the things that help you grow.'}</p></div><span className="camp-level-tag">Level {level.level}</span></div>
                  <div className="camp-landscape">
                    <div className="landscape-sun" />
                    <div className="landscape-mist landscape-mist--one" /><div className="landscape-mist landscape-mist--two" />
                    <div className="camp-grid" style={{ '--camp-columns': campSize.columns, '--camp-rows': campSize.rows } as React.CSSProperties} aria-label={`Camp decoration grid, ${campSize.columns} columns by ${campSize.rows} rows`}>
                      {Array.from({ length: campSize.columns * campSize.rows }, (_, index) => {
                        const col = index % campSize.columns
                        const row = Math.floor(index / campSize.columns)
                        const item = data.camp.items.find((entry) => entry.col === col && entry.row === row)
                        const catalog = item ? SHOP.find((shopItem) => shopItem.id === item.itemId) : undefined
                        const isSelected = item?.instanceId === selectedCampItem
                        return <button key={`${col}-${row}`} type="button" className={`camp-tile ${item ? 'has-item' : ''} ${isSelected ? 'is-selected' : ''} ${selectedCampItem && !item ? 'can-place' : ''}`} onClick={() => placeOnTile(col, row)} aria-label={item ? `${catalog?.name ?? 'Camp item'} at row ${row + 1}, column ${col + 1}${isSelected ? ', selected to move' : ', select to move'}` : `${selectedCampItem ? 'Place selected item on' : 'Empty'} camp patch, row ${row + 1}, column ${col + 1}`}>
                          {item ? <><span className="tile-item">{catalog?.emoji ?? '🌱'}</span><span className="tile-item-name">{catalog?.name}</span></> : <span className="tile-dot">✦</span>}
                        </button>
                      })}
                    </div>
                    <div className="camp-mascot"><Mascot evolution={level.evolution} size={104} /></div>
                  </div>
                  <div className="camp-map-footer"><span><span className="tile-legend-dot" /> A quiet patch, ready to be yours</span><button className="text-link" type="button" onClick={() => setPage('stats')}>Grow for more land <ArrowRight size={14} /></button></div>
                </section>
                <section className="camp-collection panel"><div className="panel-heading"><div className="section-icon section-icon--mint"><ShoppingBag size={17} /></div><div className="heading-copy"><h2>Your little collection</h2><p>Tap a treasure, then pick an empty tile to move it.</p></div><span className="collection-count">{data.camp.items.length} items</span></div>
                  {data.camp.items.length ? <div className="collection-items">{data.camp.items.map((item) => { const catalog = SHOP.find((entry) => entry.id === item.itemId); return <button type="button" key={item.instanceId} className={`collection-item ${selectedCampItem === item.instanceId ? 'is-selected' : ''}`} onClick={() => setSelectedCampItem(selectedCampItem === item.instanceId ? null : item.instanceId)}><span className="collection-emoji">{catalog?.emoji ?? '🌱'}</span><span><strong>{catalog?.name ?? 'Camp item'}</strong><small>{item.col < 0 ? 'In your backpack' : `On the map · ${item.row + 1}, ${item.col + 1}`}</small></span>{selectedCampItem === item.instanceId && <span className="selected-indicator"><Check size={13} /></span>}</button> })}</div> : <div className="collection-empty"><Sprout size={18} /> Your first decoration is waiting in the shop.</div>}
                </section>
                <section className="companion-card panel"><div className="panel-heading"><div className="section-icon section-icon--lavender"><Sparkles size={17} /></div><div className="heading-copy"><h2>Forest friends</h2><p>They show up when you’re busy growing.</p></div><span className="collection-count">{data.profile.companions.length} found</span></div><div className="companion-list">{COMPANIONS.map((companion) => { const unlocked = data.profile.companions.includes(companion.id); return <div className={`companion-chip ${unlocked ? 'is-unlocked' : 'is-locked'}`} key={companion.id}><span className="companion-face">{unlocked ? companion.emoji : '· · ·'}</span><span><strong>{unlocked ? companion.name : 'A new friend'}</strong><small>{unlocked ? companion.description : 'A little surprise might find you.'}</small></span>{!unlocked && <LockKeyhole size={14} />}</div> })}</div></section>
              </div>
              <aside className="camp-shop-column">
                <section className="garden-card panel"><div className="garden-head"><span className="garden-icon"><Sprout size={20} /></span><span className="eyebrow">A LITTLE PATIENCE PAYS</span></div><h2>Your garden</h2><p>{incomeRate ? `Your patches make ${incomeRate} dew-coins each hour, even while you're away.` : 'Plant a berry patch to grow a few dew-coins while you rest.'}</p><div className="garden-earnings"><span><Coins size={17} /> Ready to gather</span><strong>+{farmReady}</strong></div><button className="button button--garden" type="button" onClick={collectDew} disabled={!incomeRate}><ArrowDownToLine size={15} /> Gather dew-coins</button><p className="garden-cap">Garden grows up to 24 hours between visits.</p></section>
                <section className="shop-card panel"><div className="shop-heading"><div><span className="eyebrow">A FEW TREASURES</span><h2>The little shop</h2></div><ShoppingBag size={18} /></div><div className="shop-filter" role="group" aria-label="Shop category">{(['all', 'decor', 'garden'] as const).map((filter) => <button key={filter} className={shopFilter === filter ? 'is-active' : ''} type="button" aria-pressed={shopFilter === filter} onClick={() => setShopFilter(filter)}>{filter === 'all' ? 'All' : filter === 'decor' ? 'Decor' : 'Garden'}</button>)}</div><div className="shop-list">{SHOP.filter((item) => shopFilter === 'all' || item.category === shopFilter).map((item) => <article className="shop-item" key={item.id}><span className="shop-emoji">{item.emoji}</span><div className="shop-item-copy"><strong>{item.name}</strong><span>{item.description}</span></div><button className="shop-buy" type="button" aria-label={`Buy ${item.name} for ${item.cost} coins`} onClick={() => purchase(item.id)} disabled={data.profile.coins < item.cost}><Coins size={12} /> {item.cost}</button></article>)}</div><div className="shop-fineprint"><Sparkles size={13} /> No ads, no paywalls, just little things.</div></section>
                <section className="land-lock-card"><span><Trees size={17} /></span><div><strong>A little more land, someday.</strong><p>{level.nextLandLevel ? `The forest opens up at level ${level.nextLandLevel}. Keep tending at your own pace.` : 'Your forest has all the room it could dream of.'}</p></div></section>
              </aside>
            </div>
          </>}

          {page === 'stats' && <>
            <div className="page-title-row stats-title-row"><div><span className="eyebrow"><span className="eyebrow-dot" /> NOTICING YOUR OWN GROWTH</span><h1>Look how far <span>you’ve come.</span></h1><p className="page-subtitle">No grades here. Just small things adding up.</p></div><div className="stats-level-pill"><span className="stats-trophy"><Trophy size={17} /></span><span>Level {level.level}<small>{numberLabel(data.profile.totalXp)} total XP</small></span></div></div>
            <div className="stats-summary-grid"><article className="stat-summary-card"><span className="stat-icon stat-icon--mint"><Check size={17} /></span><span className="stat-value">{statsWeek.reduce((sum, day) => sum + day.completed, 0)}</span><span className="stat-label">check-ins this week</span><span className="stat-note">Little and lovely.</span></article><article className="stat-summary-card"><span className="stat-icon stat-icon--peach"><Flame size={17} /></span><span className="stat-value">{Math.max(0, ...activeHabits.map((habit) => currentStreak(data, habit)))}</span><span className="stat-label">your longest current streak</span><span className="stat-note">One day at a time.</span></article><article className="stat-summary-card"><span className="stat-icon stat-icon--lavender"><Clock3 size={17} /></span><span className="stat-value">{data.focusSessions.reduce((sum, session) => sum + session.minutes, 0)}</span><span className="stat-label">minutes of quiet focus</span><span className="stat-note">Time you gave yourself.</span></article><article className="stat-summary-card"><span className="stat-icon stat-icon--butter"><Sprout size={17} /></span><span className="stat-value">{data.profile.companions.length}</span><span className="stat-label">forest friends found</span><span className="stat-note">You make good company.</span></article></div>
            <div className="stats-chart-grid"><ChartCard id="week-chart" title="This week, one day at a time" description="Your share of scheduled habits, each day." data={statsWeek} tone="blue" /><ChartCard id="month-chart" title="The last five weeks" description="A week is more than one good day." data={statsMonth} tone="amber" compact /></div>
            <section className="history-card panel"><div className="panel-heading"><div className="section-icon section-icon--mint"><CalendarDays size={17} /></div><div className="heading-copy"><h2>Your past month, at a glance</h2><p>A little check-in still counts as showing up.</p></div><div className="heat-legend"><span>Less</span><i className="heat-swatch heat-swatch--0" /><i className="heat-swatch heat-swatch--1" /><i className="heat-swatch heat-swatch--2" /><i className="heat-swatch heat-swatch--3" /><span>More</span></div></div><div className="history-grid" role="list" aria-label="Thirty-day habit completion history">{statsHistory.map((day) => { const date = parseDateKey(day.key)!; const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(date); const label = day.count ? `${day.count} completed, ${day.rate}% of scheduled habits` : 'No habits completed'; return <div className={`history-cell history-cell--${day.due ? Math.max(1, Math.ceil(day.rate / 25)) : 0}`} key={day.key} role="listitem" tabIndex={0} title={`${weekday}, ${formatShortDate(date)}: ${label}`} aria-label={`${weekday}, ${formatShortDate(date)}: ${label}`}><span>{date.getDate()}</span></div> })}</div><details className="history-details"><summary>Open daily check-in history</summary><div className="history-table-wrap"><table><thead><tr><th scope="col">Day</th><th scope="col">Habits completed</th><th scope="col">Completion</th></tr></thead><tbody>{statsHistory.map((day) => <tr key={day.key}><th scope="row">{formatShortDate(parseDateKey(day.key)!)}</th><td>{day.count}</td><td>{day.rate}%</td></tr>)}</tbody></table></div></details></section>
            <div className="stats-bottom-grid"><section className="streak-card panel"><div className="panel-heading"><div className="section-icon section-icon--peach"><Flame size={17} /></div><div className="heading-copy"><h2>Little streaks, no pressure</h2><p>Consistency can look a lot of ways.</p></div></div>{activeHabits.length ? <div className="streak-list">{activeHabits.map((habit) => <div className="streak-row" key={habit.id}><span className="streak-habit-icon">{habit.icon}</span><div><strong>{habit.name}</strong><small>Best: {bestStreak(data, habit)} days{currentStreak(data, habit) > 0 ? ` · now: ${currentStreak(data, habit)} days` : ''}</small></div><span className="streak-days"><Flame size={14} /> {currentStreak(data, habit)}</span></div>)}</div> : <div className="small-empty">Plant a habit to see your little streaks grow.</div>}</section><section className="focus-history-card panel"><div className="panel-heading"><div className="section-icon section-icon--lavender"><Clock3 size={17} /></div><div className="heading-copy"><h2>Quiet moments</h2><p>A bit of time, just for you.</p></div></div><div className="focus-history-number">{data.focusSessions.length}<span>finished session{data.focusSessions.length === 1 ? '' : 's'}</span></div><div className="focus-minutes-note"><Clock3 size={14} /> {data.focusSessions.reduce((sum, session) => sum + session.minutes, 0)} minutes of focus, gathered gently.</div></section></div>
          </>}

          {page === 'settings' && <>
            <div className="page-title-row"><div><span className="eyebrow"><span className="eyebrow-dot" /> YOUR LITTLE FOREST, YOUR WAY</span><h1>Make it <span>yours.</span></h1><p className="page-subtitle">A few quiet settings for your cozy corner.</p></div><div className="settings-mascot"><Mascot evolution={level.evolution} size={78} /></div></div>
            <div className="settings-layout">
              <section className="settings-card panel"><div className="settings-card-heading"><div className="section-icon section-icon--peach"><Bell size={17} /></div><div><h2>Gentle reminders</h2><p>A nudge from the woods, only if you’d like one.</p></div></div><div className="setting-row"><div><strong>A little check-in</strong><span>Show a browser notification at your chosen time.</span></div><button className={`toggle-switch ${data.settings.reminderEnabled ? 'is-on' : ''}`} type="button" role="switch" aria-checked={data.settings.reminderEnabled} aria-label="Enable gentle daily reminder" onClick={() => data.settings.reminderEnabled ? setData((current) => ({ ...current, settings: { ...current.settings, reminderEnabled: false } })) : void requestReminder()}><span /></button></div><div className={`reminder-time-row ${data.settings.reminderEnabled ? '' : 'is-disabled'}`}><label htmlFor="reminder-time">A soft hello at</label><input id="reminder-time" type="time" value={data.settings.reminderTime} disabled={!data.settings.reminderEnabled} onChange={(event) => setReminderTime(event.target.value)} /></div><p className="settings-note"><CircleHelp size={14} /> Browser reminders work while Mosslight is open. You can still pin Mosslight to your home screen for a quick habit-list check-in.</p>{reminderInfo && <p className="reminder-info" role="status">{reminderInfo}</p>}</section>
              <section className="settings-card panel"><div className="settings-card-heading"><div className="section-icon section-icon--mint"><Download size={17} /></div><div><h2>Your forest backup</h2><p>Keep a copy of your habits, camp and tiny wins.</p></div></div><div className="backup-actions"><button className="button button--soft" type="button" onClick={exportBackup}><Download size={16} /> Export a backup</button><label className="button button--outline file-button" htmlFor="import-backup"><Upload size={16} /> Bring a backup home</label><input key={importInputKey} id="import-backup" className="file-input-hidden" type="file" accept="application/json,.json" onChange={importBackup} /></div><div className="privacy-callout"><LockKeyhole size={16} /><p><strong>Your data stays with you.</strong> Mosslight saves on this device only. No account, tracking, ads, subscription or paywall.</p></div></section>
              <section className="settings-card panel install-settings"><div className="settings-card-heading"><div className="section-icon section-icon--lavender"><House size={17} /></div><div><h2>Keep Mosslight close</h2><p>Your little check-in can live right beside your other apps.</p></div></div><div className="install-row"><span className="install-app-icon"><Leaf size={21} /></span><span className="install-copy"><strong>Add Mosslight to your home screen</strong><small>Opens like an app and keeps your habits a tap away.</small></span>{installPrompt ? <button className="button button--primary" type="button" onClick={() => void installApp()}>Add app <ArrowRight size={15} /></button> : <span className="install-status"><Check size={14} /> Ready to pin from your browser menu</span>}</div></section>
              <section className="settings-card panel"><div className="settings-card-heading"><div className="section-icon section-icon--butter"><BookOpen size={17} /></div><div><h2>A gentle guide</h2><p>How this little forest works.</p></div></div><div className="guide-list"><div><span>01</span><p>Check in with a habit for <strong>8 dew-coins and 12 forest XP.</strong></p></div><div><span>02</span><p>Finish a focus session for <strong>16 dew-coins and 20 forest XP.</strong></p></div><div><span>03</span><p>Find a new forest friend with a <strong>small surprise chance</strong> when you earn a reward.</p></div><div><span>04</span><p>Your garden quietly grows coins while you’re away, for up to <strong>24 hours.</strong></p></div></div></section>
            </div>
          </>}

          {!saveOk && <div className="save-warning" role="status">Your browser couldn’t save this change. Check available device storage and export a backup.</div>}
          <footer className="page-footer"><span><Leaf size={14} /> Small steps count. So do you.</span><span>Made for slow mornings and real life.</span></footer>
        </div>
      </main>
      <nav className="mobile-nav" aria-label="Mobile navigation">{navItems.map((item) => { const Icon = item.icon; return <button type="button" key={item.id} aria-label={item.label} aria-current={page === item.id ? 'page' : undefined} className={page === item.id ? 'is-active' : ''} onClick={() => setPage(item.id)}><Icon size={20} /><span>{item.label}</span></button> })}</nav>
      {habitDialog && <HabitDialog habit={habitDialog === 'new' ? undefined : habitDialog} onClose={() => setHabitDialog(null)} onSave={saveHabit} />}
      {toast && <div className={`toast toast--${toast.kind ?? 'success'}`} role={toast.kind === 'error' ? 'alert' : 'status'}><span className="toast-icon">{toast.kind === 'error' ? <CircleHelp size={18} /> : toast.kind === 'info' ? <Leaf size={18} /> : <Sparkles size={18} />}</span><span><strong>{toast.title}</strong>{toast.detail && <small>{toast.detail}</small>}</span><button className="icon-button" type="button" aria-label="Dismiss message" onClick={() => setToast(null)}><X size={16} /></button></div>}
    </div>
  )
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export default App
