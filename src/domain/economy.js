import { COMPANIONS, itemById } from './catalog.js'
import { createId, getCompletion, isHabitScheduledOn, levelForXP, localDateKey, profileTotals } from './model.js'

export const REWARDS = Object.freeze({
  habit: { coins: 8, xp: 12 },
  focus: { coins: 16, xp: 20 },
})
export const COMPANION_CHANCE = 0.04
export const MAX_FARM_HOURS = 24
export const MAX_FARM_BANK = 50

function maybeUnlockCompanion(state, random) {
  const unlocked = new Set(state.unlockedCompanions)
  const available = COMPANIONS.filter((companion) => !unlocked.has(companion.id))
  if (!available.length || random() >= COMPANION_CHANCE) return { unlockedCompanions: state.unlockedCompanions, companion: null }
  const companion = available[Math.floor(random() * available.length)]
  return { unlockedCompanions: [...state.unlockedCompanions, companion.id], companion }
}

export function awardEvent(state, { key, source, coins, xp, itemId = null, companionChance = false }, now = new Date(), random = Math.random) {
  const existing = state.rewardLedger.find((event) => event.key === key)
  if (existing) return { state, event: existing, duplicate: true, companion: existing.companionId ? COMPANIONS.find((item) => item.id === existing.companionId) ?? null : null, levelledUp: false }
  if (!Number.isSafeInteger(coins) || !Number.isSafeInteger(xp) || xp < 0) throw new Error('Invalid reward amount.')
  const beforeLevel = levelForXP(profileTotals(state).xp)
  const unlock = companionChance ? maybeUnlockCompanion(state, random) : { unlockedCompanions: state.unlockedCompanions, companion: null }
  const event = {
    id: createId('reward'), key, source, coins, xp,
    createdAt: now.toISOString(),
    companionId: unlock.companion?.id ?? null,
    itemId,
  }
  const nextState = {
    ...state,
    rewardLedger: [...state.rewardLedger, event],
    unlockedCompanions: unlock.unlockedCompanions,
  }
  const afterLevel = levelForXP(profileTotals(nextState).xp)
  return { state: nextState, event, duplicate: false, companion: unlock.companion, levelledUp: afterLevel > beforeLevel }
}

export function toggleHabit(state, habitId, date, now = new Date(), random = Math.random) {
  const habit = state.habits.find((item) => item.id === habitId)
  if (!habit || !isHabitScheduledOn(habit, date)) return { state, completed: false, error: 'That habit is not scheduled for this day.' }
  if (date > localDateKey(now)) return { state, completed: false, error: 'You can’t mark a future day just yet.' }
  if (getCompletion(state, habitId, date)) {
    return {
      state: { ...state, completions: state.completions.filter((entry) => !(entry.habitId === habitId && entry.date === date)) },
      completed: false,
    }
  }
  const completion = { habitId, date, completedAt: now.toISOString() }
  const withCompletion = { ...state, completions: [...state.completions, completion] }
  const reward = REWARDS.habit
  const awarded = awardEvent(withCompletion, {
    key: `habit:${date}:${habitId}`,
    source: 'habit',
    ...reward,
    companionChance: true,
  }, now, random)
  return { ...awarded, completed: true }
}

export function completeFocusSession(state, minutes, now = new Date(), random = Math.random, sessionId = createId('focus')) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) throw new Error('Focus session length must be between 1 and 180 minutes.')
  const existing = state.focusSessions.find((session) => session.id === sessionId)
  if (existing) return { state, duplicate: true, session: existing, event: state.rewardLedger.find((event) => event.key === existing.rewardKey) ?? null, companion: null, levelledUp: false }
  const reward = awardEvent(state, {
    key: `focus:${sessionId}`,
    source: 'focus',
    ...REWARDS.focus,
    companionChance: true,
  }, now, random)
  const session = { id: sessionId, minutes, completedAt: now.toISOString(), rewardKey: reward.event.key }
  return { ...reward, state: { ...reward.state, focusSessions: [...reward.state.focusSessions, session] }, session }
}

export function purchaseItem(state, itemId, now = new Date()) {
  const item = itemById(itemId)
  if (!item) return { state, ok: false, reason: 'unknown-item' }
  if (profileTotals(state).coins < item.cost) return { state, ok: false, reason: 'not-enough-coins' }
  const farmProjection = item.id === 'berry-garden' ? projectFarm(state, now) : null
  const instance = { id: createId('campitem'), itemId, cellIndex: null, purchasedAt: now.toISOString() }
  const event = {
    id: createId('reward'), key: `purchase:${instance.id}`, source: 'purchase',
    coins: -item.cost, xp: 0, createdAt: now.toISOString(), companionId: null, itemId,
  }
  return {
    state: {
      ...state,
      rewardLedger: [...state.rewardLedger, event],
      campItems: [...state.campItems, instance],
      ...(farmProjection ? { farmBank: farmProjection.bank, farmLastCollectedAt: now.toISOString() } : {}),
    },
    ok: true,
    item,
    instance,
  }
}

export function placedGardenCount(state) {
  return state.campItems.filter((item) => item.itemId === 'berry-garden' && item.cellIndex !== null).length
}

export function projectFarm(state, now = new Date()) {
  const gardens = placedGardenCount(state)
  const lastCollected = state.farmLastCollectedAt ? Date.parse(state.farmLastCollectedAt) : now.getTime()
  const elapsedMs = Math.min(Math.max(0, now.getTime() - lastCollected), MAX_FARM_HOURS * 60 * 60 * 1000)
  const bank = Math.min(MAX_FARM_BANK, Math.max(0, state.farmBank ?? 0) + (gardens * elapsedMs) / (6 * 60 * 60 * 1000))
  return { bank, coins: Math.floor(bank), gardens, elapsedMs }
}

export function collectFarm(state, now = new Date()) {
  const projection = projectFarm(state, now)
  const coins = projection.coins
  const farmBase = {
    ...state,
    farmBank: projection.bank - coins,
    farmLastCollectedAt: now.toISOString(),
  }
  if (!coins) return { state: farmBase, coins: 0 }
  const reward = awardEvent(farmBase, {
    key: `farm:${createId('claim')}`,
    source: 'farm',
    coins,
    xp: 0,
  }, now)
  return { state: reward.state, coins }
}

export function accrueFarm(state, now = new Date()) {
  const projection = projectFarm(state, now)
  return {
    ...state,
    farmBank: projection.bank,
    farmLastCollectedAt: now.toISOString(),
  }
}

export function gardenProgress(state, now = new Date()) {
  return projectFarm(state, now).bank % 1
}
