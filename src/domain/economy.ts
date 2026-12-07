import { COMPANIONS, SHOP, makeId, type AppData, type CampItem, type Companion, type FocusSession, type RewardClaim, type RewardKind } from './model'
import { dateKey } from './dates'

export const HABIT_REWARD = { coins: 8, xp: 12 }
export const FOCUS_REWARD = { coins: 16, xp: 20 }
export const COMPANION_CHANCE = 0.04
export const FARM_MAX_HOURS = 24

export function award(data: AppData, claimId: string, kind: RewardKind, sourceId: string, date: string, random = Math.random): { data: AppData; result: { coins: number; xp: number; companion?: Companion; claim: RewardClaim; alreadyClaimed: boolean } } {
  const existing = data.rewardClaims[claimId]
  if (existing) return { data, result: { coins: existing.coins, xp: existing.xp, companion: existing.companionId ? COMPANIONS.find((c) => c.id === existing.companionId) : undefined, claim: existing, alreadyClaimed: true } }

  const reward = kind === 'habit' ? HABIT_REWARD : FOCUS_REWARD
  let companion: Companion | undefined
  const unlocked = new Set(data.profile.companions)
  if (unlocked.size < COMPANIONS.length && random() < COMPANION_CHANCE) {
    const available = COMPANIONS.filter((candidate) => !unlocked.has(candidate.id))
    companion = available[Math.floor(random() * available.length)]
  }

  const claim: RewardClaim = { id: claimId, kind, sourceId, date, coins: reward.coins, xp: reward.xp, companionId: companion?.id }
  return {
    data: {
      ...data,
      profile: {
        ...data.profile,
        coins: data.profile.coins + reward.coins,
        totalXp: data.profile.totalXp + reward.xp,
        companions: companion ? [...data.profile.companions, companion.id] : data.profile.companions,
      },
      rewardClaims: { ...data.rewardClaims, [claimId]: claim },
    },
    result: { ...reward, companion, claim, alreadyClaimed: false },
  }
}

export function toggleHabitCompletion(data: AppData, habitId: string, date: string, now = new Date()): { data: AppData; reward?: ReturnType<typeof award>['result']; completed: boolean } {
  const habit = data.habits.find((item) => item.id === habitId)
  if (!habit || habit.archivedAt) return { data, completed: false }
  const existing = new Set(data.completions[date] ?? [])
  if (existing.has(habitId)) {
    existing.delete(habitId)
    return { data: { ...data, completions: { ...data.completions, [date]: [...existing] } }, completed: false }
  }
  existing.add(habitId)
  const completedData = { ...data, completions: { ...data.completions, [date]: [...existing] } }
  const claim = award(completedData, `habit:${habitId}:${date}`, 'habit', habitId, date)
  return { data: claim.data, reward: claim.result.alreadyClaimed ? undefined : claim.result, completed: true }
}

export function addFocusSession(data: AppData, minutes: number, now = new Date()): { data: AppData; result: ReturnType<typeof award>['result']; session: FocusSession } {
  const id = makeId('focus')
  const day = dateKey(now)
  const claim = award(data, `focus:${id}`, 'focus', id, day)
  const session: FocusSession = { id, date: day, minutes, completedAt: now.toISOString(), rewardClaimId: claim.result.claim.id }
  return { data: { ...claim.data, focusSessions: [...claim.data.focusSessions, session] }, result: claim.result, session }
}

export function buyItem(data: AppData, itemId: string, now = new Date()): { data: AppData; error?: string; instance?: CampItem } {
  const item = SHOP.find((candidate) => candidate.id === itemId)
  if (!item) return { data, error: 'That item isn’t in the catalog.' }
  if (data.profile.coins < item.cost) return { data, error: 'A few more dew-coins first.' }
  const instance: CampItem = { instanceId: makeId('camp'), itemId, col: -1, row: -1 }
  return {
    data: {
      ...data,
      profile: { ...data.profile, coins: data.profile.coins - item.cost },
      camp: {
        ...data.camp,
        items: [...data.camp.items, instance],
        lastFarmClaimAt: item.coinsPerHour ? now.toISOString() : data.camp.lastFarmClaimAt,
      },
    },
    instance,
  }
}

export function placeCampItem(data: AppData, instanceId: string, col: number, row: number): { data: AppData; error?: string } {
  const item = data.camp.items.find((candidate) => candidate.instanceId === instanceId)
  if (!item) return { data, error: 'Choose an item from your backpack first.' }
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0) return { data, error: 'That spot is outside your camp.' }
  if (data.camp.items.some((candidate) => candidate.instanceId !== instanceId && candidate.col === col && candidate.row === row)) return { data, error: 'That cozy spot is already taken.' }
  return { data: { ...data, camp: { ...data.camp, items: data.camp.items.map((candidate) => candidate.instanceId === instanceId ? { ...candidate, col, row } : candidate) } } }
}

export function collectFarm(data: AppData, now = new Date()): { data: AppData; coins: number } {
  const hourlyRate = data.camp.items.reduce((rate, placed) => rate + (SHOP.find((item) => item.id === placed.itemId)?.coinsPerHour ?? 0), 0)
  if (hourlyRate <= 0) return { data, coins: 0 }
  const elapsedMs = Math.max(0, now.getTime() - new Date(data.camp.lastFarmClaimAt).getTime())
  const coins = Math.floor(Math.min(elapsedMs / 3_600_000, FARM_MAX_HOURS) * hourlyRate)
  if (coins < 1) return { data, coins: 0 }
  return {
    data: {
      ...data,
      profile: { ...data.profile, coins: data.profile.coins + coins },
      camp: { ...data.camp, lastFarmClaimAt: now.toISOString() },
    },
    coins,
  }
}

export function farmCoinsReady(data: AppData, now = new Date()): number {
  const hourlyRate = data.camp.items.reduce((rate, placed) => rate + (SHOP.find((item) => item.id === placed.itemId)?.coinsPerHour ?? 0), 0)
  if (hourlyRate <= 0) return 0
  const elapsed = Math.max(0, now.getTime() - new Date(data.camp.lastFarmClaimAt).getTime())
  return Math.floor(Math.min(elapsed / 3_600_000, FARM_MAX_HOURS) * hourlyRate)
}
