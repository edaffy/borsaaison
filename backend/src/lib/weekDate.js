import { todayStrForMarket } from './marketDate.js';

const WEEKDAYS = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

function marketTimezone(market) {
  return market === 'bist' ? 'Europe/Istanbul' : 'America/New_York';
}

function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().split('T')[0];
}

export function weekStartStrForMarket(market) {
  const tz = marketTimezone(market);
  const todayStr = todayStrForMarket(market);
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'long',
  }).format(new Date());
  const dow = WEEKDAYS[weekday] ?? 0;
  const daysFromMonday = dow === 0 ? 6 : dow - 1;
  return addDaysToDateStr(todayStr, -daysFromMonday);
}

export function weekEndStrForMarket(market) {
  const start = weekStartStrForMarket(market);
  return addDaysToDateStr(start, 6);
}

export function formatWeekLabel(weekStart, weekEnd, market) {
  const locale = market === 'bist' ? 'tr-TR' : 'tr-TR';
  const start = new Date(`${weekStart}T12:00:00Z`);
  const end = new Date(`${weekEnd}T12:00:00Z`);
  const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}
