import { COMPANIONS, SHOP, type AppData, type CampItem, type Habit, type Weekday, createInitialData } from './model.ts'

const STORAGE_KEY = 'mosslight.data.v1'
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function finiteNumber(value: unknown, min = 0): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min
}

/** Validate and copy data from imports/storage instead of trusting arbitrary JSON shapes. */
export function validateAndNormalize(raw: unknown): AppData {
  if (!isRecord(raw) || raw.schemaVersion !== 1) throw new Error('This backup version is not supported.')
  if (!isRecord(raw.profile) || !finiteNumber(raw.profile.coins) || !finiteNumber(raw.profile.totalXp)) throw new Error('The backup is missing valid progress data.')
  if (!Array.isArray(raw.profile.companions) || !raw.profile.companions.every((id) => typeof id === 'string' && COMPANIONS.some((companion) => companion.id === id))) throw new Error('The backup has an unknown companion.')
  if (!Array.isArray(raw.habits) || raw.habits.length > 200) throw new Error('The backup contains an invalid habit list.')

  const habits: Habit[] = raw.habits.map((value): Habit => {
    if (!isRecord(value) || typeof value.id !== 'string' || !value.id || typeof value.name !== 'string' || !value.name.trim() || value.name.length > 80 || typeof value.icon !== 'string' || !value.icon || value.icon.length > 12 || !Array.isArray(value.schedule) || value.schedule.length > 7 || !value.schedule.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) || typeof value.createdAt !== 'string' || !Number.isFinite(Date.parse(value.createdAt))) throw new Error('The backup contains an invalid habit.')
    if (value.archivedAt !== undefined && (typeof value.archivedAt !== 'string' || !Number.isFinite(Date.parse(value.archivedAt)))) throw new Error('The backup contains an invalid archived habit.')
    return { id: value.id, name: value.name.trim(), icon: value.icon, schedule: [...new Set(value.schedule)] as Weekday[], createdAt: value.createdAt, ...(value.archivedAt ? { archivedAt: value.archivedAt } : {}) }
  })
  if (new Set(habits.map((habit) => habit.id)).size !== habits.length) throw new Error('The backup contains duplicate habit IDs.')
  const habitIds = new Set(habits.map((habit) => habit.id))

  if (!isRecord(raw.completions)) throw new Error('The backup has invalid completion history.')
  const completions: AppData['completions'] = {}
  for (const [key, value] of Object.entries(raw.completions)) {
    if (!DATE_KEY.test(key) || !Array.isArray(value) || !value.every((id) => typeof id === 'string' && habitIds.has(id))) throw new Error('The backup has invalid completion history.')
    completions[key] = [...new Set(value as string[])]
  }

  if (!isRecord(raw.rewardClaims)) throw new Error('The backup has invalid reward history.')
  const rewardClaims: AppData['rewardClaims'] = {}
  for (const [id, value] of Object.entries(raw.rewardClaims)) {
    if (!isRecord(value) || value.id !== id || !['habit', 'focus'].includes(String(value.kind)) || typeof value.sourceId !== 'string' || typeof value.date !== 'string' || !DATE_KEY.test(value.date) || !finiteNumber(value.coins) || !finiteNumber(value.xp) || (value.companionId !== undefined && !COMPANIONS.some((c) => c.id === value.companionId))) throw new Error('The backup has invalid reward history.')
    rewardClaims[id] = { id, kind: value.kind as 'habit' | 'focus', sourceId: value.sourceId, date: value.date, coins: value.coins, xp: value.xp, ...(typeof value.companionId === 'string' ? { companionId: value.companionId } : {}) }
  }

  if (!Array.isArray(raw.focusSessions) || !raw.focusSessions.every((session) => isRecord(session) && typeof session.id === 'string' && typeof session.date === 'string' && DATE_KEY.test(session.date) && finiteNumber(session.minutes, 1) && typeof session.completedAt === 'string' && Number.isFinite(Date.parse(session.completedAt)) && typeof session.rewardClaimId === 'string' && Boolean(rewardClaims[session.rewardClaimId]))) throw new Error('The backup has invalid focus history.')
  if (!isRecord(raw.camp) || !Array.isArray(raw.camp.items) || !raw.camp.items.every((item) => isRecord(item) && typeof item.instanceId === 'string' && typeof item.itemId === 'string' && SHOP.some((shopItem) => shopItem.id === item.itemId) && Number.isInteger(item.col) && Number.isInteger(item.row) && (item.col as number) >= -1 && (item.row as number) >= -1) || typeof raw.camp.lastFarmClaimAt !== 'string' || !Number.isFinite(Date.parse(raw.camp.lastFarmClaimAt))) throw new Error('The backup has invalid camp data.')
  const campItems = raw.camp.items as unknown as CampItem[]
  if (new Set(campItems.map((item) => item.instanceId)).size !== campItems.length) throw new Error('The backup contains duplicate camp items.')
  const placed = campItems.filter((item) => item.col >= 0 && item.row >= 0)
  if (new Set(placed.map((item) => `${item.col},${item.row}`)).size !== placed.length) throw new Error('The backup places multiple items on the same camp tile.')

  if (!isRecord(raw.settings) || typeof raw.settings.reminderEnabled !== 'boolean' || typeof raw.settings.reminderTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.settings.reminderTime) || !Array.isArray(raw.settings.collapsedHabitGroups) || !raw.settings.collapsedHabitGroups.every((id) => typeof id === 'string')) throw new Error('The backup has invalid settings.')

  return {
    schemaVersion: 1,
    profile: { coins: raw.profile.coins, totalXp: raw.profile.totalXp, companions: [...new Set(raw.profile.companions as string[])] },
    habits,
    completions,
    rewardClaims,
    focusSessions: raw.focusSessions as AppData['focusSessions'],
    camp: { items: campItems.map((item) => ({ ...item })), lastFarmClaimAt: raw.camp.lastFarmClaimAt },
    settings: { reminderEnabled: raw.settings.reminderEnabled, reminderTime: raw.settings.reminderTime, collapsedHabitGroups: [...raw.settings.collapsedHabitGroups] as string[] },
  }
}

export function loadData(): AppData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? validateAndNormalize(JSON.parse(saved) as unknown) : createInitialData()
  } catch (error) {
    console.warn('Mosslight data could not be loaded; starting fresh.', error)
    return createInitialData()
  }
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch (error) {
    console.error('Mosslight data could not be saved.', error)
    return false
  }
}

export function parseBackup(text: string): AppData {
  let raw: unknown
  try { raw = JSON.parse(text) as unknown } catch { throw new Error('That file is not valid JSON.') }
  return validateAndNormalize(raw)
}

export const makeFreshData = () => createInitialData()
