/** Format currency values */
export function formatCurrency(amount: number, currency = 'INR', locale = 'en-IN'): string {
  if (amount === 0 || amount === null || amount === undefined) {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: 2 }).format(0);
  }
  return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount);
}

/** Format number with locale */
export function formatNumber(num: number, locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale).format(num);
}

/** Format date */
export function formatDate(dateString: string, options: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'short',
  day: 'numeric'
}, locale = 'en-IN'): string {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'Asia/Kolkata' }).format(date);
}

/** Format date time */
export function formatDateTime(dateString: string, locale = 'en-IN'): string {
  return formatDate(dateString, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }, locale);
}

/** Get current time in IST */
export function getISTNow(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
}

/** Format relative time (e.g., "2 hours ago") */
export function formatRelativeTime(dateString: string, locale = 'en-IN'): string {
  const date = new Date(dateString);
  // Use IST for "now" comparison
  const now = getISTNow();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(dateString, {}, locale);
}

/** Truncate text */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

/** Generate initials from name */
export function getInitials(firstName: string, lastName: string): string {
  return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
}

/** Debounce function */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/** Classnames utility */
export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}

/** Convert a date string (YYYY-MM-DD) to UTC ISO string for start/end of day in IST */
export function toISTDateBoundary(dateStr: string, isEndOfDay: boolean): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  // 00:00:00 IST = previous day 18:30:00 UTC
  // 23:59:59 IST = same day 18:29:59 UTC
  const date = new Date(Date.UTC(year, month - 1, day, isEndOfDay ? 18 : 18, isEndOfDay ? 29 : 30, isEndOfDay ? 59 : 0));
  if (!isEndOfDay) {
    date.setUTCDate(date.getUTCDate() - 1);
  }
  return date.toISOString();
}