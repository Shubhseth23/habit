import { SHOP, type AppData } from './model.ts'

export interface LevelProgress {
  level: number
  xpIntoLevel: number
  xpForNextLevel: number
  progress: number
  nextLandLevel?: number
  evolution: 'seedling' | 'sprout' | 'bloom' | 'elder'
}

export function levelProgress(totalXp: number): LevelProgress {
  let remaining = Math.max(0, totalXp)
  let level = 1
  let needed = 100
  while (remaining >= needed) {
    remaining -= needed
    level += 1
    needed = 100 + (level - 1) * 50
  }
  const nextLandLevel = [3, 5, 8].find((target) => target > level)
  const evolution = level >= 10 ? 'elder' : level >= 6 ? 'bloom' : level >= 3 ? 'sprout' : 'seedling'
  return { level, xpIntoLevel: remaining, xpForNextLevel: needed, progress: Math.min(100, (remaining / needed) * 100), nextLandLevel, evolution }
}

export function unlockedCampSize(level: number): { columns: number; rows: number } {
  return {
    columns: Math.min(8, 5 + Math.floor(Math.max(0, level - 1) / 2)),
    rows: Math.min(6, 4 + Math.floor(Math.max(0, level - 3) / 3)),
  }
}

export function farmCoinsPerHour(data: AppData): number {
  return data.camp.items.reduce((rate, placed) => rate + (SHOP.find((item) => item.id === placed.itemId)?.coinsPerHour ?? 0), 0)
}
