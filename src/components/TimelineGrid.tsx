import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowUp, CalendarClock, Minus, Plus, Star, Trash2 } from 'lucide-react'
import {
  formatClock,
  getOffsetLabel,
  getSlotInstant,
  getTimezoneAbbreviation,
  getWorkStatus,
  type WorkStatus,
} from '../utils/timeMath'
import type { TeamMember } from '../utils/urlState'

type TimelineGridProps = {
  members: TeamMember[]
  primaryId: string
  referenceTimezone: string
  date: string
  selectedStart: number
  durationMinutes: number
  overlaps: number[]
  now: number
  use24Hour: boolean
  onSelectRange: (start: number, durationMinutes: number) => void
  onSetPrimary: (id: string) => void
  onMoveMember: (id: string, direction: -1 | 1) => void
  onRemoveMember: (id: string) => void
  editingMemberId: string | null
  onEditAvailability: (id: string) => void
}

const HOURS = Array.from({ length: 48 }, (_, slot) => slot)

function statusStyle(status: WorkStatus): string {
  return `status-${status.kind}`
}

export default function TimelineGrid({
  members,
  primaryId,
  referenceTimezone,
  date,
  selectedStart,
  durationMinutes,
  overlaps,
  now,
  use24Hour,
  onSelectRange,
  onSetPrimary,
  onMoveMember,
  onRemoveMember,
  editingMemberId,
  onEditAvailability,
}: TimelineGridProps) {
  const isDragging = useRef(false)
  const dragStart = useRef(0)

  const selectRange = (end: number) => {
    const start = Math.min(dragStart.current, end)
    const last = Math.max(dragStart.current, end)
    onSelectRange(start, Math.min(1440, (last - start + 1) * 30))
  }

  const endDrag = () => {
    isDragging.current = false
  }

  useEffect(() => {
    window.addEventListener('mouseup', endDrag)
    return () => window.removeEventListener('mouseup', endDrag)
  }, [])

  const beginDrag = (slot: number) => {
    isDragging.current = true
    dragStart.current = slot
    onSelectRange(slot, 30)
  }

  const moveDrag = (slot: number) => {
    if (isDragging.current) selectRange(slot)
  }

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!isDragging.current) return
    const touch = event.touches[0]
    const target = document.elementFromPoint(touch.clientX, touch.clientY)?.closest<HTMLElement>('[data-slot]')
    const slot = Number(target?.dataset.slot)
    if (target && Number.isInteger(slot)) moveDrag(slot)
  }

  const referenceParts = new Intl.DateTimeFormat('en-US', {
    timeZone: referenceTimezone,
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const currentHour = Number(referenceParts.find((part) => part.type === 'hour')?.value ?? 0)
  const currentMinute = Number(referenceParts.find((part) => part.type === 'minute')?.value ?? 0)
  const currentPercent = ((currentHour * 60 + currentMinute) / 1440) * 100
  const bestScore = overlaps.length ? Math.max(...overlaps) : 0
  const selectedInstant = getSlotInstant(date, referenceTimezone, selectedStart)

  return (
    <div className="timeline-scroll" onTouchMove={handleTouchMove} onTouchEnd={endDrag}>
      <div className="timeline-content">
        <div className="timeline-header timeline-row">
          <div className="sticky-label timeline-label header-label">
            <span className="eyebrow">Local time</span>
          </div>
          <div className="time-track">
            {HOURS.map((slot) => (
              <div className="hour-mark" key={slot}>
                {slot % 2 === 0 ? (
                  <span>{formatClock(getSlotInstant(date, referenceTimezone, slot), referenceTimezone, use24Hour)}</span>
                ) : (
                  <span className="half-hour-mark">:30</span>
                )}
              </div>
            ))}
            <div className="current-time-line header-current-line" style={{ left: `${currentPercent}%` }}>
              <span className="current-time-tag">NOW</span>
            </div>
          </div>
        </div>

        <div className="timeline-row overlap-row">
          <div className="sticky-label timeline-label overlap-label">
            <div>
              <div className="label-title">Best overlap</div>
              <div className="label-subtitle">Available per slot</div>
            </div>
          </div>
          <div className="time-track overlap-track">
            {HOURS.map((slot) => {
              const score = overlaps[slot] ?? 0
              const best = score > 0 && score === bestScore
              return (
                <button
                  type="button"
                  key={slot}
                  className={`overlap-cell ${best ? 'overlap-best' : ''} ${slot >= selectedStart && slot < selectedStart + durationMinutes / 30 ? 'overlap-selected' : ''}`}
                  style={{ '--overlap': members.length ? score / members.length : 0 } as React.CSSProperties}
                  aria-label={`${formatClock(getSlotInstant(date, referenceTimezone, slot), referenceTimezone, use24Hour)}: ${score} teammates available${best ? ', best overlap' : ''}`}
                  title={`${score} of ${members.length} available · click to start here`}
                  onClick={() => onSelectRange(slot, durationMinutes)}
                >
                  {score > 0 ? score : ''}
                </button>
              )
            })}
          </div>
        </div>

        <div className="member-rows">
          {members.map((member, index) => {
            const isPrimary = member.id === primaryId
            return (
              <div className={`timeline-row member-row ${isPrimary ? 'primary-row' : ''}`} key={member.id}>
                <div className="sticky-label timeline-label member-label">
                  <div className="member-topline">
                    <span className="member-name">{member.name}</span>
                    <div className="member-actions">
                      <button
                        type="button"
                        className={`icon-button schedule-control ${editingMemberId === member.id ? 'is-active' : ''}`}
                        aria-label={`${editingMemberId === member.id ? 'Close' : 'Edit'} ${member.name}'s availability`}
                        aria-expanded={editingMemberId === member.id}
                        title="Edit availability"
                        onClick={() => onEditAvailability(member.id)}
                      >
                        <CalendarClock size={13} />
                      </button>
                      <button
                        type="button"
                        className={`icon-button primary-toggle ${isPrimary ? 'is-primary' : ''}`}
                        aria-label={isPrimary ? `${member.name} is the reference timezone` : `Use ${member.name} as reference timezone`}
                        title={isPrimary ? 'Primary timezone' : 'Set as primary timezone'}
                        onClick={() => onSetPrimary(member.id)}
                      >
                        <Star size={13} fill={isPrimary ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="icon-button row-control"
                        aria-label={`Move ${member.name} up`}
                        title="Move up"
                        disabled={index === 0}
                        onClick={() => onMoveMember(member.id, -1)}
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className="icon-button row-control"
                        aria-label={`Move ${member.name} down`}
                        title="Move down"
                        disabled={index === members.length - 1}
                        onClick={() => onMoveMember(member.id, 1)}
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className="icon-button remove-control"
                        aria-label={`Remove ${member.name}`}
                        title="Remove teammate"
                        onClick={() => onRemoveMember(member.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="member-meta">
                    <span>{member.city}</span>
                    <span className="utc-badge">{getOffsetLabel(selectedInstant, member.timezone)}</span>
                  </div>
                  <div className="member-clock">
                    <span>{formatClock(now, member.timezone, use24Hour)}</span>
                    <span className="clock-zone">{getTimezoneAbbreviation(now, member.timezone)}</span>
                  </div>
                </div>
                <div className="time-track member-track">
                  {HOURS.map((slot) => {
                    const instant = getSlotInstant(date, referenceTimezone, slot)
                    const status = getWorkStatus(instant, member.timezone, member.availability)
                    const isSelected =
                      slot * 30 < selectedStart * 30 + durationMinutes &&
                      slot * 30 + 30 > selectedStart * 30
                    return (
                      <button
                        type="button"
                        key={slot}
                        data-slot={slot}
                        className={`time-cell ${statusStyle(status)} ${isSelected ? 'time-cell-selected' : ''}`}
                        aria-label={`${member.name}, ${formatClock(instant, member.timezone, use24Hour)}, ${status.label}`}
                        title={`${formatClock(instant, member.timezone, use24Hour)} ${getTimezoneAbbreviation(instant, member.timezone)} · ${status.label}`}
                        onMouseDown={(event) => {
                          event.preventDefault()
                          beginDrag(slot)
                        }}
                        onMouseEnter={() => moveDrag(slot)}
                        onMouseUp={endDrag}
                        onTouchStart={(event) => {
                          event.preventDefault()
                          beginDrag(slot)
                        }}
                      />
                    )
                  })}
                  <div className="current-time-line" style={{ left: `${currentPercent}%` }} />
                </div>
              </div>
            )
          })}
          {members.length === 0 && (
            <div className="empty-timeline">
              <div className="empty-symbol"><Plus size={19} /></div>
              <div className="font-medium">Your timeline is ready</div>
              <div className="text-muted text-sm">Add teammates to find the hours that work for everyone.</div>
            </div>
          )}
          {members.length > 0 && (
            <div className="timeline-row add-hint-row">
              <div className="sticky-label timeline-label add-hint">
                <Minus size={13} />
                <span>Drag across the grid to select a meeting window</span>
              </div>
              <div className="time-track empty-track" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
