import { itemById } from './catalog.js'
import { projectFarm } from './economy.js'
import { levelForXP, profileTotals } from './model.js'

export const GRID_COLUMNS = 5
export const GRID_ROWS = 5

export function landSize(level) {
  if (level >= 6) return 5
  if (level >= 3) return 4
  return 3
}

export function campLandSize(state) {
  return landSize(levelForXP(profileTotals(state).xp))
}

export function isOpenCell(cellIndex, level) {
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= GRID_COLUMNS * GRID_ROWS) return false
  const size = landSize(level)
  const row = Math.floor(cellIndex / GRID_COLUMNS)
  const col = cellIndex % GRID_COLUMNS
  return row < size && col < size
}

export function decorationAt(state, cellIndex) {
  return state.campItems.find((item) => item.cellIndex === cellIndex) ?? null
}

export function placeCampItem(state, instanceId, cellIndex, level = levelForXP(profileTotals(state).xp), now = new Date()) {
  const owned = state.campItems.find((item) => item.id === instanceId)
  if (!owned) return { ok: false, state, reason: 'not-owned' }
  if (!isOpenCell(cellIndex, level)) return { ok: false, state, reason: 'locked-cell' }
  const occupant = decorationAt(state, cellIndex)
  if (occupant && occupant.id !== instanceId) return { ok: false, state, reason: 'occupied' }
  const startsGarden = owned.itemId === 'berry-garden' && owned.cellIndex === null
  const farmProjection = startsGarden ? projectFarm(state, now) : null
  const campItems = state.campItems.map((item) => item.id === instanceId ? { ...item, cellIndex } : item)
  return {
    ok: true,
    state: {
      ...state,
      campItems,
      ...(farmProjection ? { farmBank: farmProjection.bank, farmLastCollectedAt: now.toISOString() } : {}),
    },
  }
}

export function pickUpCampItem(state, instanceId, now = new Date()) {
  const owned = state.campItems.find((item) => item.id === instanceId)
  if (!owned || owned.cellIndex === null) return { ok: false, state, reason: 'not-placed' }
  const farmProjection = owned.itemId === 'berry-garden' ? projectFarm(state, now) : null
  return {
    ok: true,
    state: {
      ...state,
      campItems: state.campItems.map((item) => item.id === instanceId ? { ...item, cellIndex: null } : item),
      ...(farmProjection ? { farmBank: farmProjection.bank, farmLastCollectedAt: now.toISOString() } : {}),
    },
  }
}

export function itemLabel(itemId) {
  return itemById(itemId)?.name ?? 'Unknown decoration'
}
