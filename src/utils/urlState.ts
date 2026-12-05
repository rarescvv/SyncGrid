import { isValidTimezone } from './timeMath'

export type TeamMember = {
  id: string
  name: string
  city: string
  timezone: string
}

export type PlannerState = {
  title: string
  date: string
  members: TeamMember[]
  primaryId: string
  selectedStart: number
  durationMinutes: number
  use24Hour: boolean
  theme: 'dark' | 'light'
}

const VALID_DURATIONS = new Set([30, 45, 60, 90, 120])

function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function validateState(value: unknown): PlannerState | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as Record<string, unknown>
  if (
    typeof candidate.title !== 'string' ||
    !isDateKey(candidate.date) ||
    !Array.isArray(candidate.members) ||
    typeof candidate.primaryId !== 'string' ||
    typeof candidate.selectedStart !== 'number' ||
    !Number.isInteger(candidate.selectedStart) ||
    candidate.selectedStart < 0 ||
    candidate.selectedStart > 47 ||
    typeof candidate.durationMinutes !== 'number' ||
    !VALID_DURATIONS.has(candidate.durationMinutes) ||
    typeof candidate.use24Hour !== 'boolean' ||
    (candidate.theme !== 'dark' && candidate.theme !== 'light')
  ) {
    return null
  }

  const members: TeamMember[] = []
  for (const member of candidate.members) {
    if (!member || typeof member !== 'object') return null
    const row = member as Record<string, unknown>
    if (
      typeof row.id !== 'string' ||
      typeof row.name !== 'string' ||
      typeof row.city !== 'string' ||
      typeof row.timezone !== 'string' ||
      !isValidTimezone(row.timezone)
    ) {
      return null
    }
    members.push({
      id: row.id,
      name: row.name.slice(0, 60),
      city: row.city.slice(0, 60),
      timezone: row.timezone,
    })
  }
  if (members.length > 100 || new Set(members.map((member) => member.id)).size !== members.length) return null
  if (candidate.primaryId && !members.some((member) => member.id === candidate.primaryId)) return null

  return {
    title: candidate.title.slice(0, 120),
    date: candidate.date,
    members,
    primaryId: candidate.primaryId,
    selectedStart: candidate.selectedStart,
    durationMinutes: candidate.durationMinutes,
    use24Hour: candidate.use24Hour,
    theme: candidate.theme,
  }
}

export function encodeState(state: PlannerState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(state))
  let binary = ''
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function decodeState(hash: string): PlannerState | null {
  const encoded = hash.replace(/^#?s=/, '')
  if (!encoded || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    return validateState(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return null
  }
}
