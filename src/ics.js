'use strict';

const crypto = require('crypto');
const { zonedTimeToUTC } = require('./tz');

const PRODID = '-//quillcal//quillcal calendar builder//EN';

function pad(n, w = 2) { return String(n).padStart(w, '0'); }

function utcStamp(date) {
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) + 'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) + 'Z'
  );
}

function dateStamp(parts) {
  return `${parts.y}${pad(parts.mo)}${pad(parts.d)}`;
}

function addDays(parts, n) {
  const dt = new Date(Date.UTC(parts.y, parts.mo - 1, parts.d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return { y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

// RFC 5545 text escaping for property values.
function esc(s) {
  return String(s)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

// Fold lines longer than 75 octets, continuing with a leading space (RFC 5545 3.1).
function fold(line) {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const out = [];
  let start = 0;
  let limit = 75;
  while (start < bytes.length) {
    let end = Math.min(start + limit, bytes.length);
    // Do not split a multibyte character across a fold.
    while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--;
    out.push(bytes.slice(start, end).toString('utf8'));
    start = end;
    limit = 74; // account for the leading space on continuation lines
  }
  return out.join('\r\n ');
}

function alarmTrigger({ amount, unit }) {
  const u = unit === 'm' ? `${amount}M` : unit === 'h' ? `${amount}H` : `${amount}D`;
  return unit === 'd' ? `-P${amount}D` : `-PT${u}`;
}

function uidFor(event, dtstart) {
  const h = crypto.createHash('sha1');
  h.update(`${event.title}|${dtstart}|${event.line}`);
  return `${h.digest('hex').slice(0, 20)}@quillcal`;
}

function buildEvent(event, stampNow) {
  const lines = [];
  const push = (k, v) => lines.push(fold(`${k}:${v}`));

  let dtstartValue;
  if (event.allDay) {
    const startDate = dateStamp(event.date);
    const endParts = event.endDate ? addDays(event.endDate, 1) : addDays(event.date, 1);
    dtstartValue = startDate;
    lines.push('BEGIN:VEVENT');
    push('UID', uidFor(event, `D${startDate}`));
    push('DTSTAMP', stampNow);
    lines.push(fold(`DTSTART;VALUE=DATE:${startDate}`));
    lines.push(fold(`DTEND;VALUE=DATE:${dateStamp(endParts)}`));
  } else {
    const [sh, sm] = event.startTime.split(':').map(Number);
    let startInstant, endInstant;
    if (event.effectiveTz) {
      startInstant = zonedTimeToUTC(event.date.y, event.date.mo, event.date.d, sh, sm, event.effectiveTz);
    } else {
      startInstant = new Date(Date.UTC(event.date.y, event.date.mo - 1, event.date.d, sh, sm));
    }
    let eh, em;
    if (event.endTime) { [eh, em] = event.endTime.split(':').map(Number); }
    else { eh = sh + 1; em = sm; } // default one-hour duration
    const endBase = event.date;
    if (event.effectiveTz) {
      endInstant = zonedTimeToUTC(endBase.y, endBase.mo, endBase.d, eh % 24, em, event.effectiveTz);
      if (eh >= 24) endInstant = new Date(endInstant.getTime() + 24 * 3600 * 1000 * Math.floor(eh / 24));
    } else {
      endInstant = new Date(Date.UTC(endBase.y, endBase.mo - 1, endBase.d, eh, em));
    }
    dtstartValue = utcStamp(startInstant);
    lines.push('BEGIN:VEVENT');
    push('UID', uidFor(event, dtstartValue));
    push('DTSTAMP', stampNow);
    push('DTSTART', dtstartValue);
    push('DTEND', utcStamp(endInstant));
  }

  push('SUMMARY', esc(event.title));
  if (event.location) push('LOCATION', esc(event.location));
  if (event.description) push('DESCRIPTION', esc(event.description));
  if (event.url) push('URL', esc(event.url));
  if (event.repeat) {
    let rrule = `FREQ=${event.repeat.freq}`;
    if (event.repeat.count) rrule += `;COUNT=${event.repeat.count}`;
    push('RRULE', rrule);
  }
  for (const a of event.alarms) {
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(fold(`DESCRIPTION:${esc(event.title)}`));
    lines.push(`TRIGGER:${alarmTrigger(a)}`);
    lines.push('END:VALARM');
  }
  lines.push('END:VEVENT');
  return lines;
}

function build(parsed, now = new Date()) {
  const stampNow = utcStamp(now);
  const out = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    fold(`X-WR-CALNAME:${esc(parsed.calendar.name)}`),
  ];
  if (parsed.calendar.tz) out.push(fold(`X-WR-TIMEZONE:${esc(parsed.calendar.tz)}`));
  for (const ev of parsed.events) out.push(...buildEvent(ev, stampNow));
  out.push('END:VCALENDAR');
  return out.join('\r\n') + '\r\n';
}

module.exports = { build, esc, fold, utcStamp };
