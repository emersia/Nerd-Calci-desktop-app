import type { DateTimeValue } from './types';

const TIMEZONE_ALIASES: Record<string, string> = {
  utc: 'UTC',
  gmt: 'UTC',
  japan: 'Asia/Tokyo',
  tokyo: 'Asia/Tokyo',
  jst: 'Asia/Tokyo',
  india: 'Asia/Kolkata',
  ist: 'Asia/Kolkata',
  mumbai: 'Asia/Kolkata',
  delhi: 'Asia/Kolkata',
  bangalore: 'Asia/Kolkata',
  bengaluru: 'Asia/Kolkata',
  kolkata: 'Asia/Kolkata',
  singapore: 'Asia/Singapore',
  sgt: 'Asia/Singapore',
  london: 'Europe/London',
  uk: 'Europe/London',
  bst: 'Europe/London',
  paris: 'Europe/Paris',
  france: 'Europe/Paris',
  berlin: 'Europe/Berlin',
  germany: 'Europe/Berlin',
  cet: 'Europe/Berlin',
  cest: 'Europe/Berlin',
  amsterdam: 'Europe/Amsterdam',
  zurich: 'Europe/Zurich',
  dubai: 'Asia/Dubai',
  uae: 'Asia/Dubai',
  seoul: 'Asia/Seoul',
  korea: 'Asia/Seoul',
  beijing: 'Asia/Shanghai',
  china: 'Asia/Shanghai',
  shanghai: 'Asia/Shanghai',
  hongkong: 'Asia/Hong_Kong',
  'hong kong': 'Asia/Hong_Kong',
  sydney: 'Australia/Sydney',
  australia: 'Australia/Sydney',
  melbourne: 'Australia/Melbourne',
  auckland: 'Pacific/Auckland',
  newyork: 'America/New_York',
  'new york': 'America/New_York',
  nyc: 'America/New_York',
  est: 'America/New_York',
  edt: 'America/New_York',
  chicago: 'America/Chicago',
  cst: 'America/Chicago',
  cdt: 'America/Chicago',
  denver: 'America/Denver',
  mst: 'America/Denver',
  mdt: 'America/Denver',
  losangeles: 'America/Los_Angeles',
  'los angeles': 'America/Los_Angeles',
  la: 'America/Los_Angeles',
  sf: 'America/Los_Angeles',
  'san francisco': 'America/Los_Angeles',
  pst: 'America/Los_Angeles',
  pdt: 'America/Los_Angeles',
  toronto: 'America/Toronto',
  vancouver: 'America/Vancouver',
  brazil: 'America/Sao_Paulo',
  'sao paulo': 'America/Sao_Paulo',
};

export function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function resolveTimezone(name: string): string {
  const key = name.trim().toLowerCase();
  const alias = TIMEZONE_ALIASES[key];
  const candidate = alias ?? name.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    throw new Error(`Unknown timezone "${name}". Try "UTC", "Tokyo", "India", or "America/New_York".`);
  }
}

function getDatePartsInTz(epochMs: number, timeZone: string) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = dtf.formatToParts(new Date(epochMs));
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

/** Converts wall-clock Y/M/D H:M:S in a given timezone to UTC epoch ms */
export function zonedPartsToEpochMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string
): number {
  const approxUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const actual = getDatePartsInTz(approxUtc, timeZone);
  const actualAsUtc = Date.UTC(
    actual.year,
    actual.month - 1,
    actual.day,
    actual.hour,
    actual.minute,
    actual.second
  );
  const offset = actualAsUtc - approxUtc;
  const adjusted = approxUtc - offset;
  // Re-verify across DST boundary
  const check = getDatePartsInTz(adjusted, timeZone);
  const checkAsUtc = Date.UTC(check.year, check.month - 1, check.day, check.hour, check.minute, check.second);
  const offset2 = checkAsUtc - adjusted;
  return approxUtc - offset2;
}

export function makeToday(nowMs: number = Date.now(), tz: string = getLocalTimezone()): DateTimeValue {
  const p = getDatePartsInTz(nowMs, tz);
  return {
    kind: 'datetime',
    epochMs: zonedPartsToEpochMs(p.year, p.month, p.day, 0, 0, 0, tz),
    timezone: tz,
    dateOnly: true,
    format: 'default',
  };
}

export function makeNow(nowMs: number = Date.now(), tz: string = getLocalTimezone()): DateTimeValue {
  return {
    kind: 'datetime',
    epochMs: nowMs,
    timezone: tz,
    dateOnly: false,
    format: 'default',
  };
}

export function makeDate(year: number, month: number, day: number, tz: string = getLocalTimezone()): DateTimeValue {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Invalid calendar date: ${year}-${month}-${day}.`);
  }
  return {
    kind: 'datetime',
    epochMs: zonedPartsToEpochMs(year, month, day, 0, 0, 0, tz),
    timezone: tz,
    dateOnly: true,
    format: 'default',
  };
}

export function makeDateTime(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  tz: string = getLocalTimezone()
): DateTimeValue {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Invalid calendar date: ${year}-${month}-${day}.`);
  }
  return {
    kind: 'datetime',
    epochMs: zonedPartsToEpochMs(year, month, day, hour, minute, second, tz),
    timezone: tz,
    dateOnly: false,
    format: 'default',
  };
}

/** Adds calendar-aware months or years, clamping day-of-month (e.g. Jan 31 + 1 month = Feb 28/29) */
export function addCalendarDuration(
  dt: DateTimeValue,
  amount: number,
  unit: 'ms' | 's' | 'min' | 'h' | 'day' | 'week' | 'month' | 'year'
): DateTimeValue {
  if (unit === 'month' || unit === 'year') {
    const p = getDatePartsInTz(dt.epochMs, dt.timezone);
    const totalMonths = p.year * 12 + (p.month - 1) + Math.round(unit === 'year' ? amount * 12 : amount);
    const newYear = Math.floor(totalMonths / 12);
    const newMonth = ((totalMonths % 12) + 12) % 12 + 1;
    const maxDay = new Date(Date.UTC(newYear, newMonth, 0)).getUTCDate();
    const newDay = Math.min(p.day, maxDay);
    return {
      ...dt,
      epochMs: zonedPartsToEpochMs(newYear, newMonth, newDay, p.hour, p.minute, p.second, dt.timezone),
    };
  }

  let deltaMs = 0;
  let dateOnly = dt.dateOnly;
  switch (unit) {
    case 'ms':
      deltaMs = amount;
      dateOnly = false;
      break;
    case 's':
      deltaMs = amount * 1000;
      dateOnly = false;
      break;
    case 'min':
      deltaMs = amount * 60_000;
      dateOnly = false;
      break;
    case 'h':
      deltaMs = amount * 3_600_000;
      dateOnly = false;
      break;
    case 'day':
      deltaMs = amount * 86_400_000;
      break;
    case 'week':
      deltaMs = amount * 7 * 86_400_000;
      break;
  }

  return {
    ...dt,
    epochMs: dt.epochMs + deltaMs,
    dateOnly,
  };
}

export function diffDateTimes(
  start: DateTimeValue,
  end: DateTimeValue,
  unit: 's' | 'min' | 'h' | 'day' | 'week' | 'month' | 'year'
): number {
  const diffMs = end.epochMs - start.epochMs;
  switch (unit) {
    case 's':
      return diffMs / 1000;
    case 'min':
      return diffMs / 60_000;
    case 'h':
      return diffMs / 3_600_000;
    case 'day':
      return Math.round((diffMs / 86_400_000) * 10000) / 10000;
    case 'week':
      return Math.round((diffMs / (7 * 86_400_000)) * 10000) / 10000;
    case 'month':
      return Math.round((diffMs / (30.436875 * 86_400_000)) * 100) / 100;
    case 'year':
      return Math.round((diffMs / (365.2425 * 86_400_000)) * 100) / 100;
  }
}

export function formatDateTime(dt: DateTimeValue): string {
  const p = getDatePartsInTz(dt.epochMs, dt.timezone);
  const pad = (n: number) => String(n).padStart(2, '0');

  if (dt.format === 'timestamp') {
    return String(Math.floor(dt.epochMs / 1000));
  }

  if (dt.format === 'iso8601') {
    if (dt.dateOnly) {
      return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
    }
    const localIso = `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
    if (dt.timezone === 'UTC') return `${localIso}Z`;
    const offsetMin = Math.round(
      (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - dt.epochMs) / 60000
    );
    const sign = offsetMin >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMin);
    return `${localIso}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
  }

  if (dt.format === 'time') {
    return `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
  }

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const shortDate = `${months[p.month - 1]} ${p.day}, ${p.year}`;

  if (dt.format === 'date' || dt.dateOnly) {
    return shortDate;
  }

  const tzLabel = dt.timezone === getLocalTimezone() ? '' : ` (${dt.timezone.split('/').pop()?.replace(/_/g, ' ')})`;
  return `${shortDate}, ${pad(p.hour)}:${pad(p.minute)}${tzLabel}`;
}
