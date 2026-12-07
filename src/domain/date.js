const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function toDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateKey(key) {
  if (typeof key !== "string") return null;
  const match = DATE_KEY_RE.exec(key);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) return null;
  return date;
}

export function isDateKey(key) {
  return parseDateKey(key) !== null;
}

export function addDays(key, amount) {
  const date = parseDateKey(key);
  if (!date || !Number.isInteger(amount)) return null;
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

export function weekdayOf(key) {
  return parseDateKey(key)?.getDay() ?? -1;
}

export function dateRange(startKey, endKey, limit = 4000) {
  if (!isDateKey(startKey) || !isDateKey(endKey) || startKey > endKey) return [];
  const result = [];
  for (let key = startKey; key <= endKey && result.length < limit; key = addDays(key, 1)) {
    result.push(key);
  }
  return result;
}

export function formatDate(key, options = { weekday: "short", month: "short", day: "numeric" }) {
  const date = parseDateKey(key);
  return date ? new Intl.DateTimeFormat(undefined, options).format(date) : "Unknown date";
}

export function formatLongDate(key) {
  return formatDate(key, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export function formatMonthYear(key) {
  return formatDate(key, { month: "long", year: "numeric" });
}

export function timestampIsValid(value) {
  return typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value));
}
