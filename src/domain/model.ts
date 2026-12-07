export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type Page = 'today' | 'camp' | 'stats' | 'settings'
export type RewardKind = 'habit' | 'focus'

export interface Habit {
  id: string
  name: string
  icon: string
  /** Local weekday numbers. All seven values means every day. */
  schedule: Weekday[]
  createdAt: string
  archivedAt?: string
}

export interface RewardClaim {
  id: string
  kind: RewardKind
  sourceId: string
  date: string
  coins: number
  xp: number
  companionId?: string
}

export interface FocusSession {
  id: string
  date: string
  minutes: number
  completedAt: string
  rewardClaimId: string
}

export interface CampItem {
  instanceId: string
  itemId: string
  col: number
  row: number
}

export interface AppSettings {
  reminderEnabled: boolean
  reminderTime: string
  collapsedHabitGroups: string[]
}

export interface AppData {
  schemaVersion: 1
  profile: {
    coins: number
    totalXp: number
    companions: string[]
  }
  habits: Habit[]
  /** Completion history keyed by local YYYY-MM-DD. Archived habits retain their history. */
  completions: Record<string, string[]>
  /** Idempotency ledger: reversing a checkbox never reverses or re-grants a reward. */
  rewardClaims: Record<string, RewardClaim>
  focusSessions: FocusSession[]
  camp: {
    items: CampItem[]
    /** Last time passive garden income was collected or initialized. */
    lastFarmClaimAt: string
  }
  settings: AppSettings
}

export interface ShopItem {
  id: string
  name: string
  emoji: string
  cost: number
  description: string
  category: 'decor' | 'garden'
  coinsPerHour?: number
}

export interface Companion {
  id: string
  name: string
  emoji: string
  description: string
}

export interface RewardResult {
  coins: number
  xp: number
  companion?: Companion
  claim: RewardClaim
  alreadyClaimed: boolean
}

export const WEEKDAYS: { short: string; full: string; value: Weekday }[] = [
  { short: 'S', full: 'Sunday', value: 0 },
  { short: 'M', full: 'Monday', value: 1 },
  { short: 'T', full: 'Tuesday', value: 2 },
  { short: 'W', full: 'Wednesday', value: 3 },
  { short: 'T', full: 'Thursday', value: 4 },
  { short: 'F', full: 'Friday', value: 5 },
  { short: 'S', full: 'Saturday', value: 6 },
]

export const SHOP: ShopItem[] = [
  { id: 'mushroom-lamp', name: 'Mushroom lamp', emoji: '🍄', cost: 35, description: 'A tiny glow for cozy evenings.', category: 'decor' },
  { id: 'flower-patch', name: 'Wildflower patch', emoji: '🌼', cost: 45, description: 'The bees have excellent taste.', category: 'garden' },
  { id: 'berry-patch', name: 'Berry patch', emoji: '🫐', cost: 90, description: 'Grows 2 dew-coins every hour, even while you rest.', category: 'garden', coinsPerHour: 2 },
  { id: 'pond', name: 'Pebble pond', emoji: '🪷', cost: 70, description: 'A very small lake with very large dreams.', category: 'decor' },
  { id: 'reading-nook', name: 'Reading nook', emoji: '📚', cost: 110, description: 'For books and dramatic sighs.', category: 'decor' },
  { id: 'wind-chime', name: 'Wind chime', emoji: '🎐', cost: 125, description: 'Plays the forest’s unofficial theme song.', category: 'decor' },
  { id: 'star-stone', name: 'Star stone', emoji: '🌟', cost: 160, description: 'A little reminder that you’re doing great.', category: 'decor' },
  { id: 'tiny-cabin', name: 'Tiny cabin', emoji: '🏡', cost: 220, description: 'Room for one spirit and twelve blankets.', category: 'decor' },
]

export const COMPANIONS: Companion[] = [
  { id: 'sprig', name: 'Sprig', emoji: '🌱', description: 'Your brave little forest guide.' },
  { id: 'moth', name: 'Mallow', emoji: '🦋', description: 'A night-light enthusiast.' },
  { id: 'mushroom', name: 'Button', emoji: '🍄', description: 'Has never once been in a hurry.' },
  { id: 'frog', name: 'Puddle', emoji: '🐸', description: 'Professional pond inspector.' },
  { id: 'bird', name: 'Pipkin', emoji: '🐦', description: 'Collects shiny things and compliments.' },
  { id: 'bee', name: 'Bumble', emoji: '🐝', description: 'Runs on pollen and positive feedback.' },
]

export const makeId = (prefix = 'id') => `${prefix}_${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`}`

export function createInitialData(now = new Date()): AppData {
  return {
    schemaVersion: 1,
    profile: { coins: 70, totalXp: 0, companions: ['sprig'] },
    habits: [
      { id: 'habit-water', name: 'Drink a glass of water', icon: '💧', schedule: [0, 1, 2, 3, 4, 5, 6], createdAt: now.toISOString() },
      { id: 'habit-stretch', name: 'Stretch for five minutes', icon: '🧘', schedule: [1, 2, 3, 4, 5], createdAt: now.toISOString() },
    ],
    completions: {},
    rewardClaims: {},
    focusSessions: [],
    camp: {
      items: [{ instanceId: 'starter-tent', itemId: 'tiny-cabin', col: 2, row: 1 }],
      lastFarmClaimAt: now.toISOString(),
    },
    settings: { reminderEnabled: false, reminderTime: '09:00', collapsedHabitGroups: [] },
  }
}
