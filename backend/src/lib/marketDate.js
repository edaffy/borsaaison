export function todayStrForMarket(market) {
  const tz = market === 'bist' ? 'Europe/Istanbul' : 'America/New_York';
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
}
