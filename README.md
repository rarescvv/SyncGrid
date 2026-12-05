# SyncGrid

SyncGrid is a browser-only timezone and overlap planner for distributed teams. Compare a team's local work hours on one shared timeline, find a good meeting window, and share the complete plan with a URL.

## Features

- **Preloaded demo team** — start with Alex in Bucharest, Maya in London, Jordan in New York, and Sam in San Francisco. Reset the demo or clear the team at any time.
- **Global city and timezone picker** — search more than 60 major cities, add an optional teammate name, reorder the list, remove people, and choose the reference timezone.
- **DST-aware 24-hour timeline** — choose a meeting date and view each teammate's local time against the reference timezone. Time calculations use the browser's native `Intl.DateTimeFormat` and IANA timezone data, including non-whole-hour UTC offsets.
- **Work-hour and overlap view** — distinguish core hours (09:00–17:00), flexible hours (07:00–09:00 and 17:00–22:00), and sleeping hours. The overlap row shows how many teammates are in core hours for each half-hour slot.
- **Interactive meeting selection** — drag across the grid or choose a 30-minute, 45-minute, 1-hour, 1.5-hour, or 2-hour duration. See the selected window converted into every teammate's local date, time, timezone abbreviation, and work-hours status.
- **Share and export** — copy a URL-encoded plan or a ready-to-paste chat invite for Slack, Discord, and other messaging apps.
- **Dark and light themes** — responsive layout with a horizontally scrollable timeline on smaller screens.
- **Private by design** — no backend, accounts, API keys, or third-party requests. Planner data stays in the browser unless you share the generated URL or copied invite.

## Tech stack

- [Vite](https://vite.dev/) and [React](https://react.dev/)
- TypeScript
- Tailwind CSS
- [lucide-react](https://lucide.dev/)
- Native `Intl.DateTimeFormat` and IANA timezone identifiers

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To create and serve a production build:

```sh
npm run build
npm run preview
```

## Sharing a plan

Use **Copy shareable link** to encode the meeting title, date, team, primary timezone, selected time, duration, display format, and theme into the URL hash. Anyone opening that link can restore the same plan in their browser. The URL fragment is not sent to a server by the app.

## Work-hour definitions

Work status is calculated from each teammate's local wall-clock time: core work is 09:00–17:00, flexible time is 07:00–09:00 and 17:00–22:00, and sleeping time is 22:00–07:00. These are planning defaults rather than personal availability settings.
