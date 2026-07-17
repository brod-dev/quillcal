'use strict';

const { isValidZone } = require('./tz');

// quillcal event grammar (line based, indent-free directives, indented attributes):
//
//   name: Watercolor Workshops
//   tz: America/New_York
//
//   2026-08-03 18:00-19:30 Intro to Watercolor
//     at: Studio 5, 12 Main St
//     note: Bring your own brushes
//     alarm: 30m, 1d
//     repeat: weekly x4
//
//   2026-08-15..2026-08-17 Regional Craft Fair   (multi-day, all-day)

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const EVENT_START = /^(\d{4}-\d{2}-\d{2})(?:\.\.(\d{4}-\d{2}-\d{2}))?(?:\s+(\d{2}:\d{2})(?:-(\d{2}:\d{2}))?)?\s+(.+?)\s*$/;
const DIRECTIVE = /^([A-Za-z]+)\s*:\s*(.*)$/;

const ATTR_ALIASES = {
  at: 'location', location: 'location', where: 'location',
  note: 'description', notes: 'description', description: 'description', desc: 'description',
  url: 'url', link: 'url',
  alarm: 'alarm', reminder: 'alarm', remind: 'alarm',
  repeat: 'repeat', recur: 'repeat', every: 'repeat',
  tz: 'tz', timezone: 'tz',
};

function parseDateParts(s) {
  const m = DATE.exec(s);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return null;
  return { y, mo, d };
}

function parseAlarm(value, warnings, line) {
  const out = [];
  for (const raw of value.split(',')) {
    const t = raw.trim();
    if (!t) continue;
    const m = /^(\d+)\s*([mhd])$/i.exec(t);
    if (!m) {
      warnings.push(`line ${line}: could not read reminder "${t}" (use e.g. 30m, 2h, 1d)`);
      continue;
    }
    out.push({ amount: +m[1], unit: m[2].toLowerCase() });
  }
  return out;
}

function parseRepeat(value, warnings, line) {
  const t = value.trim().toLowerCase();
  const m = /^(daily|weekly|monthly|yearly)(?:\s+x\s*(\d+))?$/.exec(t);
  if (!m) {
    warnings.push(`line ${line}: could not read repeat "${value}" (use e.g. weekly, weekly x4, monthly x6)`);
    return null;
  }
  const freq = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' }[m[1]];
  const count = m[2] ? +m[2] : null;
  return { freq, count };
}

function parse(text) {
  const lines = text.split(/\r?\n/);
  const events = [];
  const warnings = [];
  const cal = { name: 'quillcal calendar', tz: null };
  let current = null;

  const flush = () => { if (current) { events.push(current); current = null; } };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineNo = i + 1;
    const trimmed = rawLine.trim();

    if (trimmed === '' || trimmed.startsWith('#')) continue; // blank or comment

    const indented = /^\s/.test(rawLine);

    // Indented attribute lines belong to the current event.
    if (indented && current) {
      const d = DIRECTIVE.exec(trimmed);
      if (!d) { warnings.push(`line ${lineNo}: ignored "${trimmed}" (expected key: value)`); continue; }
      const key = ATTR_ALIASES[d[1].toLowerCase()];
      const val = d[2].trim();
      if (!key) { warnings.push(`line ${lineNo}: unknown field "${d[1]}"`); continue; }
      if (key === 'alarm') current.alarms.push(...parseAlarm(val, warnings, lineNo));
      else if (key === 'repeat') { const r = parseRepeat(val, warnings, lineNo); if (r) current.repeat = r; }
      else if (key === 'tz') { if (isValidZone(val)) current.tz = val; else warnings.push(`line ${lineNo}: unknown timezone "${val}"`); }
      else current[key] = val;
      continue;
    }

    // A new event line.
    const ev = EVENT_START.exec(trimmed);
    if (ev) {
      flush();
      const start = parseDateParts(ev[1]);
      if (!start) { warnings.push(`line ${lineNo}: invalid date "${ev[1]}"`); continue; }
      const endDate = ev[2] ? parseDateParts(ev[2]) : null;
      if (ev[2] && !endDate) { warnings.push(`line ${lineNo}: invalid end date "${ev[2]}"`); }
      const allDay = !ev[3];
      current = {
        title: ev[5].trim(),
        date: start,
        endDate: endDate || null,
        allDay,
        startTime: ev[3] || null,
        endTime: ev[4] || null,
        location: null,
        description: null,
        url: null,
        alarms: [],
        repeat: null,
        tz: null,
        line: lineNo,
      };
      if (!allDay && ev[4]) {
        const [sh, sm] = ev[3].split(':').map(Number);
        const [eh, em] = ev[4].split(':').map(Number);
        if (eh * 60 + em <= sh * 60 + sm) warnings.push(`line ${lineNo}: "${current.title}" ends at or before it starts`);
      }
      continue;
    }

    // A top-level directive (calendar-wide setting).
    const dir = DIRECTIVE.exec(trimmed);
    if (dir) {
      flush();
      const key = dir[1].toLowerCase();
      const val = dir[2].trim();
      if (key === 'name' || key === 'calendar' || key === 'title') cal.name = val;
      else if (key === 'tz' || key === 'timezone') {
        if (isValidZone(val)) cal.tz = val;
        else warnings.push(`line ${lineNo}: unknown timezone "${val}"`);
      } else warnings.push(`line ${lineNo}: unknown setting "${dir[1]}"`);
      continue;
    }

    warnings.push(`line ${lineNo}: could not read "${trimmed}"`);
  }
  flush();

  // Resolve effective timezone per timed event; warn if none set.
  for (const e of events) {
    e.effectiveTz = e.tz || cal.tz || null;
    if (!e.allDay && !e.effectiveTz) {
      warnings.push(`"${e.title}" has a time but no timezone; it will float to each viewer's local clock`);
    }
  }

  return { calendar: cal, events, warnings };
}

module.exports = { parse, parseDateParts, parseAlarm, parseRepeat };
