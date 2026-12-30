import {
  timeAgo,
  truncate,
  isValidEmail,
  isValidHttpsUrl,
  getDateGroupLabel,
  countSentToday,
} from '../src/utils/formatters';

describe('timeAgo', () => {
  it('returns "just now" for recent timestamps', () => {
    const now = new Date().toISOString();
    expect(timeAgo(now)).toBe('just now');
  });

  it('returns minutes ago for timestamps within an hour', () => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    expect(timeAgo(fiveMinutesAgo)).toBe('5m ago');
  });

  it('returns hours ago for timestamps within a day', () => {
    const threeHoursAgo = new Date(
      Date.now() - 3 * 60 * 60 * 1000,
    ).toISOString();
    expect(timeAgo(threeHoursAgo)).toBe('3h ago');
  });

  it('returns days ago for timestamps beyond a day', () => {
    const twoDaysAgo = new Date(
      Date.now() - 2 * 24 * 60 * 60 * 1000,
    ).toISOString();
    expect(timeAgo(twoDaysAgo)).toBe('2d ago');
  });

  it('returns "just now" for future timestamps', () => {
    const future = new Date(Date.now() + 60 * 1000).toISOString();
    expect(timeAgo(future)).toBe('just now');
  });
});

describe('truncate', () => {
  it('returns the string as-is if shorter than maxLength', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  it('returns the string as-is if exactly maxLength', () => {
    expect(truncate('hello', 5)).toBe('hello');
  });

  it('truncates and adds ellipsis if longer than maxLength', () => {
    expect(truncate('hello world', 8)).toBe('hello...');
  });
});

describe('isValidEmail', () => {
  it('returns true for valid emails', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('test.user@domain.co')).toBe(true);
  });

  it('returns false for invalid emails', () => {
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail('notanemail')).toBe(false);
    expect(isValidEmail('@domain.com')).toBe(false);
    expect(isValidEmail('user@')).toBe(false);
    expect(isValidEmail('user @domain.com')).toBe(false);
  });
});

describe('getDateGroupLabel and countSentToday', () => {
  const now = new Date(2026, 11, 28, 15, 0, 0);

  it('classifies Today, Yesterday, and Earlier timestamps', () => {
    expect(getDateGroupLabel('2026-12-28 08:15:00', now)).toBe('Today');
    expect(getDateGroupLabel('2026-12-27 22:45:00', now)).toBe('Yesterday');
    expect(getDateGroupLabel('2026-12-25 12:00:00', now)).toBe('Earlier');
  });

  it('counts only sent entries logged today', () => {
    expect(
      countSentToday(
        [
          {status: 'sent', loggedAt: '2026-12-28 09:00:00'},
          {status: 'failed', loggedAt: '2026-12-28 10:00:00'},
          {status: 'sent', loggedAt: '2026-12-27 18:00:00'},
          {status: 'sent', loggedAt: '2026-12-28 14:30:00'},
        ],
        now,
      ),
    ).toBe(2);
  });
});

describe('isValidHttpsUrl', () => {
  it('accepts valid HTTPS webhook URLs', () => {
    expect(isValidHttpsUrl('https://hc-ping.com/1234-5678')).toBe(true);
    expect(
      isValidHttpsUrl(
        'https://kuma.example.com/api/push/abc123?status=up&msg=OK',
      ),
    ).toBe(true);
  });

  it('rejects empty, HTTP, or malformed URLs', () => {
    expect(isValidHttpsUrl('')).toBe(false);
    expect(isValidHttpsUrl('http://hc-ping.com/1234')).toBe(false);
    expect(isValidHttpsUrl('https://localhost/ping')).toBe(false);
    expect(isValidHttpsUrl('https://example.com/with space')).toBe(false);
  });
});
