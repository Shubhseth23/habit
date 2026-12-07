import { addDays as shiftDateKey, toDateKey } from "./date.js";
import { HABIT_ICONS, COMPANIONS } from "./catalog.js";

export const STATE_VERSION = 1;
export const STORAGE_KEY = "mosslight.local.v1";

export function createId(prefix = "item") {
  const randomId = globalThis.crypto?.randomUUID?.();
  if (randomId) return `${prefix}_${randomId}`;
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 11)}`;
}

export function createInitialState(now = new Date()) {
  const today = toDateKey(now);
  const schedule = { mode: "daily", weekdays: [] };
  const seedHabits = [
    { id: "starter-water", name: "Drink a glass of water", icon: "drop" },
    { id: "starter-read", name: "Read a few pages", icon: "book" },
    { id: "starter-stretch", name: "Stretch for a moment", icon: "sun" },
  ];
  return {
    version: STATE_VERSION,
    profile: { displayName: "Friend", createdAt: today },
    habits: seedHabits.map((habit) => ({
      ...habit,
      createdAt: today,
      archivedAt: null,
      scheduleHistory: [{ effectiveFrom: today, schedule }],
    })),
    completions: [],
    rewardLedger: [{
      id: "welcome-coins",
      key: "welcome-coins",
      source: "welcome",
      coins: 45,
      xp: 0,
      createdAt: now.toISOString(),
      companionId: null,
      itemId: null,
    }],
    unlockedCompanions: ["mossling"],
    campItems: [],
    farmLastCollectedAt: null,
    farmBank: 0,
    focusSessions: [],
    focusTimer: {
      status: "idle",
      durationSeconds: 25 * 60,
      remainingSeconds: 25 * 60,
      endsAt: null,
      sessionId: null,
    },
    preferences: {
      reminderEnabled: false,
      reminderTime: "18:00",
      lastReminderDate: null,
      statsRange: 30,
    },
  };
}

export function completionKey(habitId, date) {
  return `${habitId}:${date}`;
}

export function getCompletion(state, habitId, date) {
  return state.completions.some((entry) => entry.habitId === habitId && entry.date === date);
}

export function currentSchedule(habit, date) {
  const applicable = habit.scheduleHistory
    .filter((entry) => entry.effectiveFrom <= date)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  return applicable.at(-1)?.schedule ?? null;
}

export function isHabitActiveOn(habit, date) {
  if (date < habit.createdAt) return false;
  return habit.archivedAt === null || date < habit.archivedAt;
}

export function isHabitScheduledOn(habit, date) {
  if (!isHabitActiveOn(habit, date)) return false;
  const schedule = currentSchedule(habit, date);
  if (!schedule) return false;
  if (schedule.mode === "daily") return true;
  const parsed = new Date(`${date}T12:00:00`);
  return schedule.weekdays.includes(parsed.getDay());
}

export function habitsForDate(state, date) {
  return state.habits.filter((habit) => isHabitScheduledOn(habit, date));
}

export function dayCompletionStats(state, date) {
  const due = habitsForDate(state, date);
  const completed = due.filter((habit) => getCompletion(state, habit.id, date)).length;
  return {
    date,
    due: due.length,
    completed,
    rate: due.length ? completed / due.length : 0,
  };
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
}

function isName(value, max = 60) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

function isTimestamp(value) {
  return typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value));
}

function isSchedule(value) {
  if (!isObject(value)) return false;
  if (value.mode === "daily") return Array.isArray(value.weekdays) && value.weekdays.length === 0;
  return value.mode === "weekdays" && Array.isArray(value.weekdays) &&
    value.weekdays.length >= 1 && value.weekdays.length <= 7 &&
    value.weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
    new Set(value.weekdays).size === value.weekdays.length;
}

function collectError(errors, message) {
  if (errors.length < 30) errors.push(message);
}

export function validateState(input) {
  const errors = [];
  if (!isObject(input)) return { ok: false, errors: ["The backup must contain a JSON object."], state: null };
  if (input.version !== STATE_VERSION) collectError(errors, `Unsupported backup version. Expected ${STATE_VERSION}.`);
  if (!isObject(input.profile) || !isName(input.profile.displayName, 40) || !isDateKeyLike(input.profile.createdAt)) {
    collectError(errors, "Profile information is missing or invalid.");
  }
  if (!Array.isArray(input.habits) || input.habits.length > 200) collectError(errors, "The backup has an invalid habits list.");
  if (!Array.isArray(input.completions) || input.completions.length > 200000) collectError(errors, "The backup has an invalid completions list.");
  if (!Array.isArray(input.rewardLedger) || input.rewardLedger.length > 200000) collectError(errors, "The backup has an invalid reward ledger.");
  if (!Array.isArray(input.unlockedCompanions) || !Array.isArray(input.campItems) || input.campItems.length > 100) {
    collectError(errors, "The backup has invalid camp or companion data.");
  }
  if (!isObject(input.focusTimer) || !isObject(input.preferences)) collectError(errors, "Focus timer or preferences are missing.");
  if (input.focusSessions !== undefined && (!Array.isArray(input.focusSessions) || input.focusSessions.length > 200000)) {
    collectError(errors, "The backup has an invalid focus-session list.");
  }
  if (errors.length) return { ok: false, errors, state: null };

  const habitIds = new Set();
  const normalizedHabits = [];
  for (const habit of input.habits) {
    if (!isObject(habit) || !isId(habit.id) || habitIds.has(habit.id) || !isName(habit.name, 60) ||
        !HABIT_ICONS.some((icon) => icon.id === habit.icon) || !isDateKeyLike(habit.createdAt) ||
        !(habit.archivedAt === null || isDateKeyLike(habit.archivedAt)) ||
        !Array.isArray(habit.scheduleHistory) || habit.scheduleHistory.length < 1 || habit.scheduleHistory.length > 100) {
      collectError(errors, "A habit has invalid or duplicate data.");
      continue;
    }
    habitIds.add(habit.id);
    const scheduleHistory = [...habit.scheduleHistory].sort((a, b) => String(a?.effectiveFrom).localeCompare(String(b?.effectiveFrom)));
    let previousDate = "";
    let historyValid = true;
    for (const entry of scheduleHistory) {
      if (!isObject(entry) || !isDateKeyLike(entry.effectiveFrom) || entry.effectiveFrom < habit.createdAt ||
          entry.effectiveFrom <= previousDate || !isSchedule(entry.schedule)) {
        historyValid = false;
        break;
      }
      previousDate = entry.effectiveFrom;
    }
    if (!historyValid || scheduleHistory[0]?.effectiveFrom !== habit.createdAt ||
        (habit.archivedAt && habit.archivedAt < habit.createdAt)) {
      collectError(errors, `The schedule history for “${habit.name.trim()}” is invalid.`);
      continue;
    }
    normalizedHabits.push({
      id: habit.id,
      name: habit.name.trim(),
      icon: habit.icon,
      createdAt: habit.createdAt,
      archivedAt: habit.archivedAt,
      scheduleHistory: scheduleHistory.map((entry) => ({
        effectiveFrom: entry.effectiveFrom,
        schedule: { mode: entry.schedule.mode, weekdays: [...entry.schedule.weekdays].sort((a, b) => a - b) },
      })),
    });
  }

  const completionIds = new Set();
  const normalizedCompletions = [];
  for (const completion of input.completions) {
    if (!isObject(completion) || !isId(completion.habitId) || !habitIds.has(completion.habitId) ||
        !isDateKeyLike(completion.date) || !isTimestamp(completion.completedAt)) {
      collectError(errors, "A completion record has invalid data.");
      continue;
    }
    const key = `${completion.habitId}:${completion.date}`;
    if (completionIds.has(key)) {
      collectError(errors, "The backup contains duplicate completion records.");
      continue;
    }
    completionIds.add(key);
    normalizedCompletions.push({ habitId: completion.habitId, date: completion.date, completedAt: completion.completedAt });
  }

  const ledgerKeys = new Set();
  const ledgerIds = new Set();
  const normalizedLedger = [];
  let coinBalance = 0;
  let xpBalance = 0;
  for (const event of input.rewardLedger) {
    if (!isObject(event) || !isId(event.id) || ledgerIds.has(event.id) || typeof event.key !== "string" ||
        event.key.length < 1 || event.key.length > 180 || ledgerKeys.has(event.key) ||
        !["welcome", "habit", "focus", "purchase", "farm"].includes(event.source) ||
        !Number.isSafeInteger(event.coins) || Math.abs(event.coins) > 1000000 ||
        !Number.isSafeInteger(event.xp) || event.xp < 0 || event.xp > 1000000 || !isTimestamp(event.createdAt) ||
        !(event.companionId === null || COMPANIONS.some((companion) => companion.id === event.companionId)) ||
        !(event.itemId === null || typeof event.itemId === "string")) {
      collectError(errors, "A reward or purchase record has invalid data.");
      continue;
    }
    if (event.source === "purchase" && (event.coins >= 0 || !event.itemId)) {
      collectError(errors, "A shop purchase record is invalid.");
      continue;
    }
    if (event.source === "welcome" && (event.coins < 0 || event.xp !== 0)) {
      collectError(errors, "The welcome gift record is invalid.");
      continue;
    }
    ledgerIds.add(event.id);
    ledgerKeys.add(event.key);
    coinBalance += event.coins;
    xpBalance += event.xp;
    normalizedLedger.push({
      id: event.id,
      key: event.key,
      source: event.source,
      coins: event.coins,
      xp: event.xp,
      createdAt: event.createdAt,
      companionId: event.companionId,
      itemId: event.itemId ?? null,
    });
  }
  if (!Number.isSafeInteger(coinBalance) || coinBalance < 0) collectError(errors, "The backup would leave the coin balance below zero.");
  if (!Number.isSafeInteger(xpBalance) || xpBalance < 0) collectError(errors, "The backup has an invalid experience balance.");

  const companionIds = new Set(COMPANIONS.map((companion) => companion.id));
  const unlockedCompanions = input.unlockedCompanions.filter((id) => typeof id === "string" && companionIds.has(id));
  if (unlockedCompanions.length !== input.unlockedCompanions.length || new Set(unlockedCompanions).size !== unlockedCompanions.length ||
      !unlockedCompanions.includes("mossling")) {
    collectError(errors, "Unlocked companion data is invalid.");
  }
  for (const event of normalizedLedger) {
    if (event.companionId && !unlockedCompanions.includes(event.companionId)) {
      collectError(errors, "A reward refers to a companion that is not unlocked.");
    }
  }

  const occupiedCells = new Set();
  const itemIds = new Set();
  const normalizedItems = [];
  for (const item of input.campItems) {
    if (!isObject(item) || !isId(item.id) || itemIds.has(item.id) ||
        !DECORATION_IDS.has(item.itemId) ||
        !(item.cellIndex === null || (Number.isInteger(item.cellIndex) && item.cellIndex >= 0 && item.cellIndex < 30)) ||
        !isTimestamp(item.purchasedAt)) {
      collectError(errors, "A camp item has invalid data.");
      continue;
    }
    itemIds.add(item.id);
    if (item.cellIndex !== null) {
      if (occupiedCells.has(item.cellIndex)) collectError(errors, "Two camp items occupy the same patch.");
      occupiedCells.add(item.cellIndex);
    }
    normalizedItems.push({ id: item.id, itemId: item.itemId, cellIndex: item.cellIndex, purchasedAt: item.purchasedAt });
  }
  for (const item of normalizedItems) {
    if (!normalizedLedger.some((event) => event.source === "purchase" && event.key === `purchase:${item.id}` && event.itemId === item.itemId)) {
      collectError(errors, "A camp item is missing its purchase record.");
    }
  }
  for (const event of normalizedLedger.filter((entry) => entry.source === "purchase")) {
    if (!normalizedItems.some((item) => item.id === event.key.slice("purchase:".length) && item.itemId === event.itemId)) {
      collectError(errors, "A shop record refers to a missing camp item.");
    }
  }

  const focus = input.focusTimer;
  if (!["idle", "running", "paused", "complete"].includes(focus.status) ||
      !Number.isInteger(focus.durationSeconds) || focus.durationSeconds < 60 || focus.durationSeconds > 3 * 60 * 60 ||
      !Number.isInteger(focus.remainingSeconds) || focus.remainingSeconds < 0 || focus.remainingSeconds > focus.durationSeconds ||
      !(focus.endsAt === null || isTimestamp(focus.endsAt)) || !(focus.sessionId === null || isId(focus.sessionId)) ||
      (focus.status === "running" && (!focus.endsAt || !focus.sessionId)) ||
      (focus.status === "paused" && !focus.sessionId)) {
    collectError(errors, "The saved focus timer is invalid.");
  }

  const rawSessions = Array.isArray(input.focusSessions) ? input.focusSessions : [];
  const focusSessionIds = new Set();
  const normalizedFocusSessions = [];
  for (const session of rawSessions) {
    if (!isObject(session) || !isId(session.id) || focusSessionIds.has(session.id) ||
        !Number.isInteger(session.minutes) || session.minutes < 1 || session.minutes > 180 ||
        !isTimestamp(session.completedAt) || session.rewardKey !== `focus:${session.id}` ||
        !normalizedLedger.some((event) => event.source === "focus" && event.key === session.rewardKey)) {
      collectError(errors, "A focus session has invalid or missing reward data.");
      continue;
    }
    focusSessionIds.add(session.id);
    normalizedFocusSessions.push({ id: session.id, minutes: session.minutes, completedAt: session.completedAt, rewardKey: session.rewardKey });
  }
  if (normalizedLedger.some((event) => event.source === "focus" && !normalizedFocusSessions.some((session) => session.rewardKey === event.key))) {
    collectError(errors, "A focus reward is missing its completed session.");
  }

  const preferences = input.preferences;
  if (typeof preferences.reminderEnabled !== "boolean" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(preferences.reminderTime) ||
      !(preferences.lastReminderDate === null || isDateKeyLike(preferences.lastReminderDate)) ||
      ![7, 30, 90].includes(preferences.statsRange)) {
    collectError(errors, "Reminder or statistics preferences are invalid.");
  }
  if (!(input.farmLastCollectedAt === null || isTimestamp(input.farmLastCollectedAt))) {
    collectError(errors, "The garden collection timestamp is invalid.");
  }
  if (input.farmBank !== undefined && (typeof input.farmBank !== "number" || !Number.isFinite(input.farmBank) || input.farmBank < 0 || input.farmBank > 50)) {
    collectError(errors, "The garden’s stored dew is invalid.");
  }
  if (normalizedItems.some((item) => item.itemId === "berry-garden") && !input.farmLastCollectedAt) {
    collectError(errors, "The berry garden is missing its accrual start time.");
  }
  if (errors.length) return { ok: false, errors, state: null };
  const cleanState = {
    version: STATE_VERSION,
    profile: { displayName: input.profile.displayName.trim(), createdAt: input.profile.createdAt },
    habits: normalizedHabits,
    completions: normalizedCompletions,
    rewardLedger: normalizedLedger,
    unlockedCompanions,
    campItems: normalizedItems,
    farmLastCollectedAt: input.farmLastCollectedAt,
    farmBank: input.farmBank ?? 0,
    focusSessions: normalizedFocusSessions,
    focusTimer: {
      status: focus.status,
      durationSeconds: focus.durationSeconds,
      remainingSeconds: focus.remainingSeconds,
      endsAt: focus.endsAt,
      sessionId: focus.sessionId,
    },
    preferences: {
      reminderEnabled: preferences.reminderEnabled,
      reminderTime: preferences.reminderTime,
      lastReminderDate: preferences.lastReminderDate,
      statsRange: preferences.statsRange,
    },
  };
  return { ok: true, errors: [], state: cleanState };
}

function isDateKeyLike(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day, 12);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

import { DECORATIONS } from "./catalog.js";
const DECORATION_IDS = new Set(DECORATIONS.map((item) => item.id));

export const localDateKey = toDateKey;

export function profileTotals(state) {
  return state.rewardLedger.reduce((totals, event) => ({ coins: totals.coins + event.coins, xp: totals.xp + event.xp }), { coins: 0, xp: 0 });
}

export function levelProgress(totalXp) {
  let xp = Math.max(0, totalXp);
  let level = 1;
  let needed = 100;
  while (xp >= needed) {
    xp -= needed;
    level += 1;
    needed = 100 + (level - 1) * 50;
  }
  return { level, xpIntoLevel: xp, xpForNextLevel: needed, ratio: needed ? xp / needed : 0, nextLandLevel: [3, 6].find((target) => target > level) };
}

export function levelForXP(totalXp) {
  return levelProgress(totalXp).level;
}

export function currentStreak(state, habit, through = localDateKey()) {
  let cursor = through;
  if (isHabitScheduledOn(habit, cursor) && !getCompletion(state, habit.id, cursor)) cursor = shiftDateKey(cursor, -1);
  let streak = 0;
  for (let count = 0; cursor && count < 370; count += 1) {
    if (cursor < habit.createdAt) break;
    if (isHabitScheduledOn(habit, cursor)) {
      if (!getCompletion(state, habit.id, cursor)) break;
      streak += 1;
    }
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function bestStreak(state, habit, through = localDateKey()) {
  const lastDay = habit.archivedAt && habit.archivedAt <= through ? shiftDateKey(habit.archivedAt, -1) : through;
  let cursor = habit.createdAt;
  let best = 0;
  let run = 0;
  for (let count = 0; cursor && cursor <= lastDay && count < 3700; count += 1) {
    if (isHabitScheduledOn(habit, cursor)) {
      if (getCompletion(state, habit.id, cursor)) {
        run += 1;
        best = Math.max(best, run);
      } else run = 0;
    }
    cursor = shiftDateKey(cursor, 1);
  }
  return best;
}

export const WEEKDAYS = [
  { short: 'S', label: 'Sunday', value: 0 },
  { short: 'M', label: 'Monday', value: 1 },
  { short: 'T', label: 'Tuesday', value: 2 },
  { short: 'W', label: 'Wednesday', value: 3 },
  { short: 'T', label: 'Thursday', value: 4 },
  { short: 'F', label: 'Friday', value: 5 },
  { short: 'S', label: 'Saturday', value: 6 },
];

export function isHabitComplete(state, date, habitId) {
  return getCompletion(state, habitId, date);
}

export function getHabitStreak(state, habit, through = localDateKey()) {
  return currentStreak(state, habit, through);
}

export function mascotStage(level) {
  return level >= 10 ? 'elder' : level >= 6 ? 'bloom' : level >= 3 ? 'leaf' : 'sprout';
}

export function dateLabel(key, options = { weekday: 'short', month: 'short', day: 'numeric' }) {
  const date = new Date(`${key}T12:00:00`);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : new Intl.DateTimeFormat(undefined, options).format(date);
}

