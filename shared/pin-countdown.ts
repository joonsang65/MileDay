const MILLISECONDS_PER_DAY = 86_400_000;

export function formatPinCountdown(date: string, today: string): string {
  // API date keys use YYYY-MM-DD. UTC keeps daylight saving changes out of the count.
  const days = (Date.parse(date) - Date.parse(today)) / MILLISECONDS_PER_DAY;
  return days === 0 ? "D-Day" : `D-${days}`;
}
