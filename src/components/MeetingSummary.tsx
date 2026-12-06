import { CalendarDays, Check, Clock3, Copy, ExternalLink, Globe2, Link2, Users } from 'lucide-react'
import {
  formatClock,
  formatDateLabel,
  getSlotInstant,
  getTimezoneAbbreviation,
  getWorkStatus,
} from '../utils/timeMath'
import type { TeamMember } from '../utils/urlState'

type MeetingSummaryProps = {
  title: string
  date: string
  referenceTimezone: string
  selectedStart: number
  durationMinutes: number
  members: TeamMember[]
  use24Hour: boolean
  copied: 'link' | 'invite' | null
  onTitleChange: (title: string) => void
  onCopyLink: () => void
  onCopyInvite: (invite: string) => void
}

function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return remainder ? `${hours} hr ${remainder} min` : `${hours} hr`
}

export default function MeetingSummary({
  title,
  date,
  referenceTimezone,
  selectedStart,
  durationMinutes,
  members,
  use24Hour,
  copied,
  onTitleChange,
  onCopyLink,
  onCopyInvite,
}: MeetingSummaryProps) {
  const start = getSlotInstant(date, referenceTimezone, selectedStart)
  const end = start + durationMinutes * 60_000
  const inviteText = [
    `${title || 'Team meeting'}`,
    `${formatDateLabel(start, referenceTimezone)} · ${formatClock(start, referenceTimezone, use24Hour)}–${formatClock(end, referenceTimezone, use24Hour)} ${getTimezoneAbbreviation(start, referenceTimezone)}${getTimezoneAbbreviation(start, referenceTimezone) === getTimezoneAbbreviation(end, referenceTimezone) ? '' : ` → ${getTimezoneAbbreviation(end, referenceTimezone)}`} (${durationLabel(durationMinutes)})`,
    '',
    ...members.map((member) => {
      const localStart = formatClock(start, member.timezone, use24Hour)
      const localEnd = formatClock(end, member.timezone, use24Hour)
      const localDate = formatDateLabel(start, member.timezone)
      const endDate = formatDateLabel(end, member.timezone)
      const datePart = localDate === endDate ? localDate : `${localDate} – ${endDate}`
      const startZone = getTimezoneAbbreviation(start, member.timezone)
      const endZone = getTimezoneAbbreviation(end, member.timezone)
      return `${member.name} (${member.city}): ${datePart}, ${localStart}–${localEnd} ${startZone}${startZone === endZone ? '' : ` → ${endZone}`} · ${getWorkStatus(start, member.timezone, member.availability).label}`
    }),
    '',
    'Planned with SyncGrid',
  ].join('\n')

  return (
    <section className="meeting-card" aria-labelledby="meeting-heading">
      <div className="meeting-card-header">
        <div className="meeting-card-title">
          <h2 id="meeting-heading">Time breakdown</h2>
        </div>
        <div className="duration-pill"><Clock3 size={13} /> {durationLabel(durationMinutes)}</div>
      </div>

      <label className="meeting-title-field">
        <span>Meeting title</span>
        <input
          value={title}
          maxLength={120}
          onChange={(event) => onTitleChange(event.target.value)}
          placeholder="e.g. Weekly team sync"
        />
      </label>

      <div className="meeting-time-range">
        <div className="meeting-range-clock">{formatClock(start, referenceTimezone, use24Hour)} <span>—</span> {formatClock(end, referenceTimezone, use24Hour)}</div>
        <div className="meeting-range-meta">
          <span><CalendarDays size={13} /> {formatDateLabel(start, referenceTimezone)}</span>
          <span><Globe2 size={13} /> {referenceTimezone}</span>
        </div>
      </div>

      {members.length ? (
        <div className="local-time-list">
          <div className="local-list-heading">
            <span><Users size={14} /> Team local times</span>
            <span>Availability at start</span>
          </div>
          {members.map((member) => {
            const localStart = formatClock(start, member.timezone, use24Hour)
            const localEnd = formatClock(end, member.timezone, use24Hour)
            const startDate = formatDateLabel(start, member.timezone)
            const endDate = formatDateLabel(end, member.timezone)
            const status = getWorkStatus(start, member.timezone, member.availability)
            const startZone = getTimezoneAbbreviation(start, member.timezone)
            const endZone = getTimezoneAbbreviation(end, member.timezone)
            return (
              <div className="local-time-row" key={member.id}>
                <div className="local-member">
                  <span className="avatar-dot">{member.name.charAt(0).toUpperCase()}</span>
                  <div className="local-member-copy">
                    <div className="local-member-name">{member.name} <span>{member.city}</span></div>
                    <div className="local-member-date">
                      {startDate === endDate ? startDate : `${startDate} → ${endDate}`}
                      <span className="local-abbreviation">{startZone === endZone ? startZone : `${startZone} → ${endZone}`}</span>
                    </div>
                  </div>
                </div>
                <div className="local-meeting-result">
                  <div className="local-clock-range">{localStart} <span>–</span> {localEnd}</div>
                  <span className={`work-status status-badge-${status.kind}`}>
                    {status.label}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="meeting-empty">Add a teammate to see local meeting times and availability.</div>
      )}

      <div className="meeting-actions">
        <button type="button" className="button button-primary" onClick={onCopyLink}>
          {copied === 'link' ? <Check size={15} /> : <Link2 size={15} />}
          {copied === 'link' ? 'Link copied' : 'Copy shareable link'}
        </button>
        <button type="button" className="button button-secondary" onClick={() => onCopyInvite(inviteText)}>
          {copied === 'invite' ? <Check size={15} /> : <Copy size={15} />}
          {copied === 'invite' ? 'Invite copied' : 'Copy chat invite'}
        </button>
      </div>
      <div className="meeting-footer"><ExternalLink size={12} /> Share the link to open this exact plan in any browser.</div>
    </section>
  )
}
