<p align="center">
  <img src="logo.svg" width="96" height="96" alt="quillcal logo">
</p>

<h1 align="center">quillcal</h1>

<p align="center">
  Write your events by hand. Ship a calendar everyone can subscribe to.
</p>

<p align="center">
  <img src="screenshot.png" width="640" alt="quillcal preview of a workshop schedule">
</p>

---

**quillcal** turns a plain-text list of events into a proper `.ics` calendar file —
the same format Apple Calendar, Google Calendar, Outlook, and Fantastical all read.
Write your schedule in a simple, human file you can keep in git or a shared doc,
then hand people one clean calendar they can import or subscribe to.

No accounts. No servers. No dependencies. One small command-line tool.

## Who it's for

- **Studios, teachers and workshop leaders** publishing a season of classes
- **Meetup and community organizers** sharing a recurring event series
- **Course creators** turning a syllabus into a subscribe-able schedule
- **Anyone** who would rather type five lines than click through a calendar UI ten times

## Why it's nice

- **Readable source of truth.** Events live in a plain file you can diff, review and reuse.
- **Real timezone math.** Times are converted to exact UTC instants using the system
  timezone database, so 6:30pm in New York lands at 6:30pm for everyone — DST included.
- **All-day and multi-day events.** `2026-10-03..2026-10-04` just works.
- **Recurring series.** `repeat: weekly x6` becomes a proper `RRULE`.
- **Reminders.** `alarm: 1d, 1h` becomes standards-compliant `VALARM` triggers.
- **A preview that reads like a designer built it.** Color-codes timed events, all-day
  spans, recurring series and reminders so you can proof your schedule at a glance.
- **Correct .ics output.** Escaped text, folded lines, deterministic UIDs — validated by tests.

## Install

quillcal is a single, dependency-free Node.js tool (Node 18+).

```bash
git clone https://github.com/brod-dev/quillcal.git
cd quillcal
npm link          # optional: puts `quillcal` on your PATH
```

Or run it in place without linking:

```bash
node bin/quillcal.js preview samples/workshops.txt
```

## Use

Preview your schedule with color:

```bash
quillcal preview samples/workshops.txt
```

Build the calendar file:

```bash
quillcal build samples/workshops.txt -o workshops.ics
```

Then import `workshops.ics` into any calendar app, or host it at a URL and let
people **subscribe** so your updates flow to them automatically.

## The event format

```
name: Riverside Studio — Fall Workshops
tz: America/New_York

2026-09-08 18:30-20:30 Intro to Watercolor
  at: Riverside Studio, 12 Mill Street
  note: All materials provided.
  alarm: 1d, 1h
  repeat: weekly x6

2026-10-03..2026-10-04 Regional Makers Fair
  at: Downtown Armory

2026-11-26 Studio Closed — Holiday

# lines starting with # are comments
```

**Event line:** `DATE [START-END] TITLE`. Omit the time for an all-day event; use
`DATE..DATE` for a multi-day span.

**Attributes** (indented under an event): `at` / `location`, `note` / `description`,
`url`, `alarm` (`30m`, `2h`, `1d`, comma-separated), `repeat` (`daily` / `weekly` /
`monthly` / `yearly`, optional `x<count>`), and per-event `tz`.

**Settings** (top level): `name` for the calendar title, `tz` for the default timezone.

If anything looks off — a bad date, an unknown field, a time with no timezone —
`quillcal preview` lists it as a note so you can fix it before you ship.

## Develop

```bash
npm test    # runs the unit tests (node --test)
```

Tests cover the timezone conversion, the parser, and the RFC 5545 output
(escaping, line folding, RRULE, VALARM, all-day DATE values).

## License

MIT © 2026 brod-dev
