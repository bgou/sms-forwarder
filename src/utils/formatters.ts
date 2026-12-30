export function timeAgo(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();

  if (diffMs < 0) {
    return 'just now';
  }

  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) {
    return 'just now';
  }
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  return `${diffDays}d ago`;
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) {
    return str;
  }
  return str.slice(0, maxLength - 3) + '...';
}

function parseLocalDate(dateString: string): Date | null {
  const normalized = dateString.includes('T')
    ? dateString
    : dateString.replace(' ', 'T');
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

export function getDateGroupLabel(
  dateString: string,
  now: Date = new Date(),
): 'Today' | 'Yesterday' | 'Earlier' {
  const parsed = parseLocalDate(dateString);
  if (!parsed) {
    return 'Earlier';
  }
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfToday.getDate() - 1);

  if (parsed >= startOfToday) {
    return 'Today';
  }
  if (parsed >= startOfYesterday) {
    return 'Yesterday';
  }
  return 'Earlier';
}

export function countSentToday(
  entries: Array<{status: 'sent' | 'failed'; loggedAt: string}>,
  now: Date = new Date(),
): number {
  return entries.filter(
    entry =>
      entry.status === 'sent' &&
      getDateGroupLabel(entry.loggedAt, now) === 'Today',
  ).length;
}

export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function isValidHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed.toLowerCase().startsWith('https://')) {
    return false;
  }
  const rest = trimmed.slice('https://'.length);
  if (!rest || /\s/.test(rest)) {
    return false;
  }
  const host = rest.split('/')[0]?.split('?')[0] ?? '';
  return host.length > 0 && host.includes('.');
}
