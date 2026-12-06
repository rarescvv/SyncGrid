import { Plus, X } from 'lucide-react'
import type { TeamMember, UnavailableBlock, WeeklyAvailability } from '../utils/urlState'

type MemberScheduleEditorProps = {
  member: TeamMember
  onChange: (availability: WeeklyAvailability) => void
  onClose: () => void
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

function formatTime(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

function parseTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

export default function MemberScheduleEditor({ member, onChange, onClose }: MemberScheduleEditorProps) {
  const updateDay = (weekday: number, update: (day: WeeklyAvailability[number]) => WeeklyAvailability[number]) => {
    onChange(member.availability.map((day, index) => index === weekday ? update(day) : day))
  }

  const updateBlock = (weekday: number, blockId: string, changes: Partial<UnavailableBlock>) => {
    updateDay(weekday, (day) => ({
      ...day,
      unavailable: day.unavailable.map((block) =>
        block.id === blockId ? { ...block, ...changes } : block,
      ),
    }))
  }

  return (
    <section className="availability-editor" aria-label={`${member.name}'s availability settings`}>
      <header className="availability-editor-header">
        <div>
          <h3>{member.name} availability</h3>
          <p>Times are local to {member.city}. Set sleep and other unavailable periods by weekday.</p>
        </div>
        <button type="button" className="icon-button close-schedule" aria-label="Close availability settings" onClick={onClose}>
          <X size={15} />
        </button>
      </header>
      <div className="availability-help">
        End times before start times continue into the next day. Equal start and end times mean all day.
      </div>
      <div className="availability-days">
        {DISPLAY_ORDER.map((weekday) => {
          const day = member.availability[weekday]
          return (
            <details className="availability-day" key={weekday}>
              <summary>
                <span>{WEEKDAYS[weekday]}</span>
                <span className="availability-day-meta">
                  Sleep {formatTime(day.sleepStart)}–{formatTime(day.sleepEnd)}
                  {day.unavailable.length > 0 ? ` · ${day.unavailable.length} unavailable` : ''}
                </span>
              </summary>
              <div className="availability-day-content">
                <div className="sleep-time-fields">
                  <label>
                    <span>Sleep starts</span>
                    <input
                      type="time"
                      step="900"
                      value={formatTime(day.sleepStart)}
                      onChange={(event) => {
                        const minute = parseTime(event.target.value)
                        if (minute !== null) updateDay(weekday, (current) => ({ ...current, sleepStart: minute }))
                      }}
                    />
                  </label>
                  <label>
                    <span>Sleep ends</span>
                    <input
                      type="time"
                      step="900"
                      value={formatTime(day.sleepEnd)}
                      onChange={(event) => {
                        const minute = parseTime(event.target.value)
                        if (minute !== null) updateDay(weekday, (current) => ({ ...current, sleepEnd: minute }))
                      }}
                    />
                  </label>
                </div>
                <div className="unavailable-blocks">
                  <div className="unavailable-heading">
                    <span>Other unavailable hours</span>
                    <button
                      type="button"
                      className="text-button"
                      disabled={day.unavailable.length >= 12}
                      onClick={() => updateDay(weekday, (current) => ({
                        ...current,
                        unavailable: [
                          ...current.unavailable,
                          { id: crypto.randomUUID(), startMinute: 9 * 60, endMinute: 10 * 60, label: 'Unavailable' },
                        ],
                      }))}
                    >
                      <Plus size={13} /> Add period
                    </button>
                  </div>
                  {day.unavailable.length === 0 ? (
                    <p className="no-unavailable">No additional unavailable hours.</p>
                  ) : (
                    day.unavailable.map((block) => (
                      <div className="unavailable-block" key={block.id}>
                        <label className="unavailable-label">
                          <span className="sr-only">Unavailable period label</span>
                          <input
                            value={block.label}
                            maxLength={40}
                            onChange={(event) => updateBlock(weekday, block.id, { label: event.target.value })}
                            aria-label="Unavailable period label"
                          />
                        </label>
                        <label className="unavailable-time">
                          <span className="sr-only">Starts</span>
                          <input
                            type="time"
                            step="900"
                            value={formatTime(block.startMinute)}
                            onChange={(event) => {
                              const minute = parseTime(event.target.value)
                              if (minute !== null) updateBlock(weekday, block.id, { startMinute: minute })
                            }}
                            aria-label="Unavailable period starts"
                          />
                        </label>
                        <span className="time-separator">to</span>
                        <label className="unavailable-time">
                          <span className="sr-only">Ends</span>
                          <input
                            type="time"
                            step="900"
                            value={formatTime(block.endMinute)}
                            onChange={(event) => {
                              const minute = parseTime(event.target.value)
                              if (minute !== null) updateBlock(weekday, block.id, { endMinute: minute })
                            }}
                            aria-label="Unavailable period ends"
                          />
                        </label>
                        <button
                          type="button"
                          className="icon-button remove-control"
                          aria-label={`Remove ${block.label} period`}
                          onClick={() => updateDay(weekday, (current) => ({
                            ...current,
                            unavailable: current.unavailable.filter((item) => item.id !== block.id),
                          }))}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))
                  )}
                  {day.unavailable.length >= 12 && <p className="availability-limit">Up to 12 periods can be added per day.</p>}
                </div>
              </div>
            </details>
          )
        })}
      </div>
    </section>
  )
}
