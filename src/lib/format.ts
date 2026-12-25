export function formatDay(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    timeZone: 'UTC',
  });
}

export function formatShortDay(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function formatFee(fee: number): string {
  return fee === 0 ? 'Free' : `₹${fee.toLocaleString('en-IN')}`;
}

export function formatTeamRange(min: number, max: number): string {
  if (min === 1 && max === 1) return 'Solo';
  if (min === max) return `Team of ${min}`;
  return `Team ${min}–${max}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${start}–${end}`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const FEST_DAYS = [
  { value: 'all', label: 'All Days' },
  { value: '2027-02-12', label: '12 Feb' },
  { value: '2027-02-13', label: '13 Feb' },
  { value: '2027-02-14', label: '14 Feb' },
];

export const FEST_CATEGORIES = ['All', 'Technical', 'Cultural', 'Workshop', 'Sports', 'Gaming'] as const;
