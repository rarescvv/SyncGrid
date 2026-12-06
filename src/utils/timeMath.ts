import type { WeeklyAvailability } from './urlState'

export type ZonedParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

export type WorkStatus = {
  label: string
  kind: 'core' | 'flexible' | 'sleeping' | 'unavailable'
  available: boolean
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>()
const offsetFormatters = new Map<string, Intl.DateTimeFormat>()
const slotInstants = new Map<string, number>()

function getPartsFormatter(timezone: string): Intl.DateTimeFormat {
  let formatter = partsFormatters.get(timezone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
    partsFormatters.set(timezone, formatter)
  }
  return formatter
}

function readParts(epochMs: number, timezone: string): ZonedParts {
  const values = getPartsFormatter(timezone).formatToParts(epochMs)
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(values.find((part) => part.type === type)?.value ?? 0)
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: pick('hour'),
    minute: pick('minute'),
    second: pick('second'),
  }
}

function pseudoEpoch(parts: ZonedParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
}

export function getZonedParts(epochMs: number, timezone: string): ZonedParts {
  return readParts(epochMs, timezone)
}

export function getUtcOffsetMinutes(epochMs: number, timezone: string): number {
  const roundedEpoch = Math.floor(epochMs / 60_000) * 60_000
  return (pseudoEpoch(readParts(roundedEpoch, timezone)) - roundedEpoch) / 60_000
}

export function getOffsetLabel(epochMs: number, timezone: string): string {
  const offset = getUtcOffsetMinutes(epochMs, timezone)
  const sign = offset >= 0 ? '+' : '-'
  const hours = Math.floor(Math.abs(offset) / 60)
  const minutes = Math.abs(offset) % 60
  return `UTC${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function getTimezoneAbbreviation(epochMs: number, timezone: string): string {
  let formatter = offsetFormatters.get(timezone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'short',
    })
    offsetFormatters.set(timezone, formatter)
  }
  return formatter.formatToParts(epochMs).find((part) => part.type === 'timeZoneName')?.value ?? timezone
}

export function formatClock(epochMs: number, timezone: string, use24Hour: boolean): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: use24Hour ? 'h23' : 'h12',
  }).format(epochMs)
}

export function formatDateKey(date: Date, timezone: string): string {
  const parts = readParts(date.getTime(), timezone)
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
}

export function formatDateLabel(epochMs: number, timezone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(epochMs)
}

function parseDate(dateKey: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateKey.split('-').map(Number)
  return { year, month, day }
}

function nextDateKey(dateKey: string, days: number): string {
  const { year, month, day } = parseDate(dateKey)
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function localDateTimeToEpoch(dateKey: string, minuteOfDay: number, timezone: string): number {
  const dayOffset = Math.floor(minuteOfDay / 1440)
  const minute = ((minuteOfDay % 1440) + 1440) % 1440
  const normalizedDate = nextDateKey(dateKey, dayOffset)
  const normalized = parseDate(normalizedDate)
  const target = Date.UTC(normalized.year, normalized.month - 1, normalized.day, Math.floor(minute / 60), minute % 60)
  const offsets = new Set<number>()

  for (let hours = -36; hours <= 36; hours += 3) {
    offsets.add(getUtcOffsetMinutes(target + hours * 3_600_000, timezone))
  }

  const exactMatches: number[] = []
  const shiftedMatches: Array<{ epoch: number; difference: number }> = []
  for (const offset of offsets) {
    const candidate = target - offset * 60_000
    const actual = readParts(candidate, timezone)
    const actualLocalTime = pseudoEpoch(actual)
    if (
      actual.year === normalized.year &&
      actual.month === normalized.month &&
      actual.day === normalized.day &&
      actual.hour === Math.floor(minute / 60) &&
      actual.minute === minute % 60
    ) {
      exactMatches.push(candidate)
    } else {
      shiftedMatches.push({ epoch: candidate, difference: actualLocalTime - target })
    }
  }

  if (exactMatches.length > 0) return Math.min(...exactMatches)

  for (let minuteAhead = 1; minuteAhead <= 180; minuteAhead += 1) {
    const nextWallTime = target + minuteAhead * 60_000
    const wallDate = new Date(nextWallTime)
    const matches: number[] = []
    for (const offset of offsets) {
      const candidate = nextWallTime - offset * 60_000
      const actual = readParts(candidate, timezone)
      if (
        actual.year === wallDate.getUTCFullYear() &&
        actual.month === wallDate.getUTCMonth() + 1 &&
        actual.day === wallDate.getUTCDate() &&
        actual.hour === wallDate.getUTCHours() &&
        actual.minute === wallDate.getUTCMinutes()
      ) {
        matches.push(candidate)
      }
    }
    if (matches.length > 0) return Math.min(...matches)
  }

  const afterGap = shiftedMatches
    .filter((match) => match.difference > 0)
    .sort((a, b) => a.difference - b.difference || a.epoch - b.epoch)[0]
  if (afterGap) return afterGap.epoch

  const beforeGap = shiftedMatches.sort((a, b) => b.difference - a.difference || a.epoch - b.epoch)[0]
  if (beforeGap) return beforeGap.epoch
  throw new RangeError(`Unable to resolve local time in ${timezone}`)
}

export function getSlotInstant(dateKey: string, timezone: string, slot: number): number {
  const key = `${dateKey}|${timezone}|${slot}`
  const cached = slotInstants.get(key)
  if (cached !== undefined) return cached
  const instant = localDateTimeToEpoch(dateKey, slot * 30, timezone)
  if (slotInstants.size >= 20_000) {
    const oldest = slotInstants.keys().next().value
    if (oldest !== undefined) slotInstants.delete(oldest)
  }
  slotInstants.set(key, instant)
  return instant
}

function isWithinRange(startMinute: number, endMinute: number, minute: number): boolean {
  if (startMinute === endMinute) return true
  return startMinute < endMinute
    ? minute >= startMinute && minute < endMinute
    : minute >= startMinute
}

function spillsIntoDay(startMinute: number, endMinute: number, minute: number): boolean {
  return endMinute <= startMinute && minute < endMinute
}

export function getWorkStatus(
  epochMs: number,
  timezone: string,
  availability: WeeklyAvailability,
): WorkStatus {
  const parts = readParts(epochMs, timezone)
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
  const previousWeekday = (weekday + 6) % 7
  const today = availability[weekday]
  const yesterday = availability[previousWeekday]
  const minute = parts.hour * 60 + parts.minute

  const unavailable = today.unavailable.find((block) =>
    isWithinRange(block.startMinute, block.endMinute, minute),
  ) ?? yesterday.unavailable.find((block) =>
    spillsIntoDay(block.startMinute, block.endMinute, minute),
  )
  if (unavailable) {
    return { label: unavailable.label.trim() || 'Unavailable', kind: 'unavailable', available: false }
  }

  if (
    isWithinRange(today.sleepStart, today.sleepEnd, minute) ||
    spillsIntoDay(yesterday.sleepStart, yesterday.sleepEnd, minute)
  ) {
    return { label: 'Sleeping', kind: 'sleeping', available: false }
  }

  if (minute >= 9 * 60 && minute < 17 * 60) {
    return { label: 'Core Work', kind: 'core', available: true }
  }
  return { label: 'Flexible', kind: 'flexible', available: true }
}

export function getOverlapCounts(
  dateKey: string,
  referenceTimezone: string,
  members: Array<{ timezone: string; availability: WeeklyAvailability }>,
): number[] {
  if (members.length === 0) return Array(48).fill(0)
  return Array.from({ length: 48 }, (_, slot) => {
    const instant = getSlotInstant(dateKey, referenceTimezone, slot)
    return members.reduce(
      (count, member) => count + (getWorkStatus(instant, member.timezone, member.availability).available ? 1 : 0),
      0,
    )
  })
}

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone })
    return true
  } catch {
    return false
  }
}
