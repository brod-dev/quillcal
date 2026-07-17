'use strict';

// Terminal preview with an intentional "ink & paper" palette.
// Color carries meaning: timed events, all-day spans, recurring series and
// reminders each get a consistent hue so the schedule is scannable at a glance.

const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  ink: '\x1b[38;5;24m',      // deep teal-ink  -> event titles
  ochre: '\x1b[38;5;172m',   // muted amber    -> times & reminders
  sage: '\x1b[38;5;65m',     // sage green     -> all-day spans
  plum: '\x1b[38;5;96m',     // muted plum     -> recurring series
  grey: '\x1b[38;5;244m',    // warm grey      -> secondary detail
  rule: '\x1b[38;5;180m',    // soft rule line
  warn: '\x1b[38;5;130m',    // amber warning
};

function useColor() {
  if (process.env.NO_COLOR) return false;
  if (process.env.FORCE_COLOR === '1') return true;
  return Boolean(process.stdout.isTTY);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fmtDate(p) {
  const wd = WD[new Date(Date.UTC(p.y, p.mo - 1, p.d)).getUTCDay()];
  return `${wd} ${MONTHS[p.mo - 1]} ${p.d}, ${p.y}`;
}

function humanRepeat(r) {
  const base = { DAILY: 'every day', WEEKLY: 'every week', MONTHLY: 'every month', YEARLY: 'every year' }[r.freq];
  return r.count ? `${base}, ${r.count}x` : base;
}

function humanAlarm(a) {
  const unit = a.unit === 'm' ? 'min' : a.unit === 'h' ? 'hr' : 'day';
  return `${a.amount} ${unit}${a.amount === 1 ? '' : 's'} before`;
}

function render(parsed) {
  const color = useColor();
  const c = (code, s) => (color ? code + s + C.reset : s);
  const out = [];

  out.push('');
  out.push('  ' + c(C.bold + C.ink, parsed.calendar.name));
  const meta = [];
  meta.push(`${parsed.events.length} event${parsed.events.length === 1 ? '' : 's'}`);
  if (parsed.calendar.tz) meta.push(parsed.calendar.tz);
  out.push('  ' + c(C.grey, meta.join('  ·  ')));
  out.push('  ' + c(C.rule, '─'.repeat(46)));

  if (parsed.events.length === 0) {
    out.push('');
    out.push('  ' + c(C.grey, 'No events yet. Add a line like:'));
    out.push('  ' + c(C.dim, '2026-08-03 18:00-19:30 Intro to Watercolor'));
    out.push('');
  }

  for (const e of parsed.events) {
    out.push('');
    if (e.allDay) {
      const span = e.endDate ? `${fmtDate(e.date)}  →  ${fmtDate(e.endDate)}` : fmtDate(e.date);
      out.push('  ' + c(C.sage, '▐ ') + c(C.bold + C.ink, e.title));
      out.push('    ' + c(C.sage, 'all day') + '  ' + c(C.grey, span));
    } else {
      const time = e.endTime ? `${e.startTime}–${e.endTime}` : `${e.startTime}`;
      out.push('  ' + c(C.ochre, '▐ ') + c(C.bold + C.ink, e.title));
      out.push('    ' + c(C.ochre, time) + '  ' + c(C.grey, fmtDate(e.date)) +
        (e.effectiveTz ? '  ' + c(C.grey, e.effectiveTz) : c(C.warn, '  (floating)')));
    }
    if (e.location) out.push('    ' + c(C.grey, '@ ' + e.location));
    if (e.repeat) out.push('    ' + c(C.plum, '↻ ' + humanRepeat(e.repeat)));
    for (const a of e.alarms) out.push('    ' + c(C.ochre, '◇ ' + humanAlarm(a)));
    if (e.description) out.push('    ' + c(C.dim, e.description));
  }

  if (parsed.warnings.length) {
    out.push('');
    out.push('  ' + c(C.rule, '─'.repeat(46)));
    out.push('  ' + c(C.warn, `${parsed.warnings.length} note${parsed.warnings.length === 1 ? '' : 's'}:`));
    for (const w of parsed.warnings) out.push('    ' + c(C.warn, '• ') + c(C.grey, w));
  }
  out.push('');
  return out.join('\n');
}

module.exports = { render };
