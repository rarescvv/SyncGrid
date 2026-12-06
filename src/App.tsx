import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Command,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react'
import { TIMEZONES } from './data/timezones'
import MeetingSummary from './components/MeetingSummary'
import MemberScheduleEditor from './components/MemberScheduleEditor'
import TimelineGrid from './components/TimelineGrid'
import { getOffsetLabel, getOverlapCounts, getSlotInstant } from './utils/timeMath'
import {
  createDefaultAvailability,
  decodeState,
  encodeState,
  type PlannerState,
  type TeamMember,
  type WeeklyAvailability,
} from './utils/urlState'

const DURATIONS = [
  { minutes: 30, label: '30m' },
  { minutes: 45, label: '45m' },
  { minutes: 60, label: '1h' },
  { minutes: 90, label: '1.5h' },
  { minutes: 120, label: '2h' },
]

type Toast = { message: string; tone: 'success' | 'error' }

function getTodayKey(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function createDemoState(): PlannerState {
  const members: TeamMember[] = [
    { id: 'alex-bucharest', name: 'Alex', city: 'Bucharest', timezone: 'Europe/Bucharest', availability: createDefaultAvailability() },
    { id: 'maya-london', name: 'Maya', city: 'London', timezone: 'Europe/London', availability: createDefaultAvailability() },
    { id: 'jordan-new-york', name: 'Jordan', city: 'New York', timezone: 'America/New_York', availability: createDefaultAvailability() },
    { id: 'sam-san-francisco', name: 'Sam', city: 'San Francisco', timezone: 'America/Los_Angeles', availability: createDefaultAvailability() },
  ]
  return {
    title: 'Distributed team sync',
    date: getTodayKey(),
    members,
    primaryId: members[0].id,
    selectedStart: 32,
    durationMinutes: 90,
    use24Hour: true,
    theme: 'dark',
  }
}

function initialState(): PlannerState {
  return decodeState(window.location.hash) ?? createDemoState()
}

function App() {
  const [planner, setPlanner] = useState<PlannerState>(initialState)
  const [now, setNow] = useState(() => Date.now())
  const [newCity, setNewCity] = useState('')
  const [newName, setNewName] = useState('')
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(() =>
    window.location.hash && !decodeState(window.location.hash)
      ? { message: 'This share link could not be read. The demo plan has been restored.', tone: 'error' }
      : null,
  )
  const [copied, setCopied] = useState<'link' | 'invite' | null>(null)

  const primaryMember = planner.members.find((member) => member.id === planner.primaryId)
  const referenceTimezone = primaryMember?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC'
  const orderedMembers = useMemo(() => {
    const primary = planner.members.find((member) => member.id === planner.primaryId)
    if (!primary) return planner.members
    return [primary, ...planner.members.filter((member) => member.id !== planner.primaryId)]
  }, [planner.members, planner.primaryId])
  const overlaps = useMemo(
    () => getOverlapCounts(planner.date, referenceTimezone, planner.members),
    [planner.date, referenceTimezone, planner.members],
  )
  const chosenCity = TIMEZONES.find((option) => option.city.toLocaleLowerCase() === newCity.trim().toLocaleLowerCase())

  const updatePlanner = (changes: Partial<PlannerState>) => {
    setPlanner((current) => ({ ...current, ...changes }))
  }

  const notify = (message: string, tone: Toast['tone'] = 'success') => {
    setToast({ message, tone })
  }

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    const loadFromHash = () => {
      if (!window.location.hash) {
        setPlanner(createDemoState())
        return
      }
      const restored = decodeState(window.location.hash)
      if (restored) {
        setPlanner(restored)
        setToast(null)
      } else {
        setPlanner(createDemoState())
        notify('This share link could not be read. The demo plan has been restored.', 'error')
      }
    }
    window.addEventListener('hashchange', loadFromHash)
    return () => window.removeEventListener('hashchange', loadFromHash)
  }, [])

  const addMember = () => {
    if (!chosenCity) {
      notify('Choose a city from the suggestions to add its timezone.', 'error')
      return
    }
    const sameCityMembers = planner.members.filter((member) =>
      member.city.trim().toLocaleLowerCase() === chosenCity.city.toLocaleLowerCase(),
    )
    const memberName = newName.trim()
    if (
      sameCityMembers.length > 0 &&
      (!memberName ||       sameCityMembers.some((member) => member.name.trim().toLocaleLowerCase() === memberName.toLocaleLowerCase()))
    ) {
      notify(`Enter a unique teammate name to add another person in ${chosenCity.city}.`, 'error')
      return
    }
    const member: TeamMember = {
      id: crypto.randomUUID(),
      name: memberName || chosenCity.city,
      city: chosenCity.city,
      timezone: chosenCity.timezone,
      availability: createDefaultAvailability(),
    }
    updatePlanner({
      members: [...planner.members, member],
      primaryId: planner.primaryId || member.id,
    })
    setNewCity('')
    setNewName('')
    notify(`${member.name} added to the team.`)
  }

  const removeMember = (id: string) => {
    const members = planner.members.filter((member) => member.id !== id)
    if (editingMemberId === id) setEditingMemberId(null)
    updatePlanner({
      members,
      primaryId: planner.primaryId === id ? members[0]?.id ?? '' : planner.primaryId,
    })
  }

  const updateMemberAvailability = (id: string, availability: WeeklyAvailability) => {
    updatePlanner({
      members: planner.members.map((member) =>
        member.id === id ? { ...member, availability } : member,
      ),
    })
  }

  const moveMember = (id: string, direction: -1 | 1) => {
    const members = [...orderedMembers]
    const from = members.findIndex((member) => member.id === id)
    const to = from + direction
    if (from <= 0 || to < 1 || to >= members.length) return
    ;[members[from], members[to]] = [members[to], members[from]]
    updatePlanner({ members })
  }

  const copyShareLink = async () => {
    const hash = `#s=${encodeState(planner)}`
    const shareUrl = `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`
    window.history.replaceState(null, '', shareUrl)
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied('link')
      notify('Shareable link copied to clipboard.')
    } catch (error) {
      console.error('Unable to copy the shareable link:', error)
      notify('Clipboard access was denied. The share link is in the address bar.', 'error')
    }
  }

  const copyInvite = async (invite: string) => {
    try {
      await navigator.clipboard.writeText(invite)
      setCopied('invite')
      notify('Meeting invite copied to clipboard.')
    } catch (error) {
      console.error('Unable to copy the meeting invite:', error)
      notify('Clipboard access was denied. Please try again from a secure browser context.', 'error')
    }
  }

  const addButtonDisabled = !chosenCity
  const todayKey = getTodayKey()
  const editingMember = planner.members.find((member) => member.id === editingMemberId)

  return (
    <div className={`app-shell theme-${planner.theme}`}>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#" aria-label="SyncGrid home">
            <span className="brand-mark"><Command size={17} strokeWidth={2.2} /></span>
            <span>sync<span>grid</span></span>
          </a>
          <div className="topbar-right">
            <div className="privacy-chip"><span /> 100% client-side</div>
            <div className="topbar-divider" />
            <button type="button" className="topbar-action" onClick={() => updatePlanner(createDemoState())}>
              <RotateCcw size={14} /> <span>Reset demo</span>
            </button>
            <button
              type="button"
              className="topbar-action clear-action"
              onClick={() => updatePlanner({ members: [], primaryId: '' })}
            >
              <X size={14} /> <span>Clear all</span>
            </button>
            <button
              type="button"
              className="theme-toggle"
              aria-label={`Switch to ${planner.theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${planner.theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={() => updatePlanner({ theme: planner.theme === 'dark' ? 'light' : 'dark' })}
            >
              {planner.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main className="page-wrap">
        <section className="page-heading">
          <div className="heading-copy">
            <h1>Team schedule</h1>
            <p>Compare local schedules and choose a meeting window.</p>
          </div>
          <div className="heading-date">
            <label htmlFor="meeting-date"><CalendarDays size={15} /> Meeting date</label>
            <div className="date-control">
              <input
                id="meeting-date"
                type="date"
                value={planner.date}
                onChange={(event) => {
                  if (event.target.value) updatePlanner({ date: event.target.value })
                }}
              />
              {planner.date === todayKey && <span className="today-pill">TODAY</span>}
            </div>
          </div>
        </section>

        <section className="planner-panel" aria-label="Team timezone planner">
          <div className="panel-toolbar">
            <div className="panel-heading">
              <div>
                <h2>Your team</h2>
                <span>{planner.members.length} {planner.members.length === 1 ? 'teammate' : 'teammates'} · Reference: {primaryMember?.city ?? referenceTimezone}</span>
              </div>
            </div>
            <div className="panel-controls">
              <div className="format-toggle" role="group" aria-label="Time format">
                <button
                  type="button"
                  className={planner.use24Hour ? 'active' : ''}
                  aria-pressed={planner.use24Hour}
                  onClick={() => updatePlanner({ use24Hour: true })}
                >
                  24h
                </button>
                <button
                  type="button"
                  className={!planner.use24Hour ? 'active' : ''}
                  aria-pressed={!planner.use24Hour}
                  onClick={() => updatePlanner({ use24Hour: false })}
                >
                  12h
                </button>
              </div>
              <div className="timezone-chip">
                <span className="chip-pulse" /> {getOffsetLabel(getSlotInstant(planner.date, referenceTimezone, planner.selectedStart), referenceTimezone)}
              </div>
            </div>
          </div>

          <div className="add-member-row">
            <div className="add-member-heading">
              <div className="add-member-icon"><Plus size={14} /></div>
              <span>Add teammate</span>
            </div>
            <div className="add-member-form">
              <label className="add-field city-field">
                <span className="sr-only">Search city</span>
                <input
                  list="timezone-city-options"
                  value={newCity}
                  onChange={(event) => setNewCity(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && chosenCity) addMember()
                  }}
                  placeholder="Search a city or timezone…"
                  autoComplete="off"
                />
                <datalist id="timezone-city-options">
                  {TIMEZONES.map((option) => (
                    <option
                      key={`${option.city}-${option.timezone}`}
                      value={option.city}
                      label={`${option.country} · ${option.timezone}`}
                    />
                  ))}
                </datalist>
                <ChevronDown size={14} className="field-chevron" />
              </label>
              <label className="add-field name-field">
                <span className="sr-only">Teammate name</span>
                <input
                  value={newName}
                  maxLength={60}
                  onChange={(event) => setNewName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && chosenCity) addMember()
                  }}
                  placeholder="Name (required if city is shared)"
                />
              </label>
              <button type="button" className="button add-button" disabled={addButtonDisabled} onClick={addMember}>
                <Plus size={15} /> Add to team
              </button>
            </div>
          </div>

          <div className="duration-toolbar">
            <div className="duration-options">
              <span className="duration-label"><Clock3 size={14} /> Meeting length</span>
              {DURATIONS.map((option) => (
                <button
                  type="button"
                  key={option.minutes}
                  className={`duration-option ${planner.durationMinutes === option.minutes ? 'selected' : ''}`}
                  aria-pressed={planner.durationMinutes === option.minutes}
                  onClick={() => updatePlanner({ durationMinutes: option.minutes })}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="legend">
              <span><i className="legend-swatch core-swatch" /> Core</span>
              <span><i className="legend-swatch flexible-swatch" /> Flexible</span>
              <span><i className="legend-swatch sleeping-swatch" /> Sleep</span>
              <span><i className="legend-swatch unavailable-swatch" /> Unavailable</span>
            </div>
          </div>

          <TimelineGrid
            members={orderedMembers}
            primaryId={planner.primaryId}
            referenceTimezone={referenceTimezone}
            date={planner.date}
            selectedStart={planner.selectedStart}
            durationMinutes={planner.durationMinutes}
            overlaps={overlaps}
            now={now}
            use24Hour={planner.use24Hour}
            onSelectRange={(selectedStart, durationMinutes) => updatePlanner({ selectedStart, durationMinutes })}
            onSetPrimary={(primaryId) => updatePlanner({ primaryId })}
            onMoveMember={moveMember}
            onRemoveMember={removeMember}
            editingMemberId={editingMemberId}
            onEditAvailability={(id) => setEditingMemberId((current) => current === id ? null : id)}
          />

          {editingMember && (
            <MemberScheduleEditor
              member={editingMember}
              onChange={(availability) => updateMemberAvailability(editingMember.id, availability)}
              onClose={() => setEditingMemberId(null)}
            />
          )}

          <div className="panel-footnote">
            <span><span className="current-time-dot" /> Current time</span>
            <span>Sleep and unavailable hours are set per teammate.</span>
          </div>
        </section>

        <MeetingSummary
          title={planner.title}
          date={planner.date}
          referenceTimezone={referenceTimezone}
          selectedStart={planner.selectedStart}
          durationMinutes={planner.durationMinutes}
          members={orderedMembers}
          use24Hour={planner.use24Hour}
          copied={copied}
          onTitleChange={(title) => updatePlanner({ title })}
          onCopyLink={copyShareLink}
          onCopyInvite={(invite) => void copyInvite(invite)}
        />

        <footer className="site-footer">
          <div><span className="footer-logo"><Command size={13} /></span> SyncGrid <span className="footer-separator">·</span> Thoughtful scheduling for distributed teams.</div>
          <div className="footer-right"><span><span className="footer-lock" /> Your data never leaves this browser</span><span className="footer-separator">·</span> {new Date(planner.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
        </footer>
      </main>

      {toast && (
        <div className={`toast toast-${toast.tone}`} role="status" aria-live="polite">
          {toast.tone === 'success' ? <Check size={16} /> : <X size={16} />}
          {toast.message}
        </div>
      )}
      <div className="sr-only" aria-live="polite">{copied === 'link' ? 'Share link copied' : copied === 'invite' ? 'Meeting invite copied' : ''}</div>
    </div>
  )
}

export default App
