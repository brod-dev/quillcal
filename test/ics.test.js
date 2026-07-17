'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parse } = require('../src/parse');
const { build } = require('../src/ics');

const FIXED = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));

function make(src) { return build(parse(src), FIXED); }

test('wraps output in a VCALENDAR with CRLF endings', () => {
  const ics = make('2026-08-03 18:00 A\n');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
  assert.ok(ics.includes('VERSION:2.0'));
});

test('emits one VEVENT per event', () => {
  const ics = make('2026-08-03 18:00 A\n2026-08-04 All Day\n');
  const count = (ics.match(/BEGIN:VEVENT/g) || []).length;
  assert.strictEqual(count, 2);
});

test('converts a timed NY event to the right UTC DTSTART', () => {
  const ics = make('tz: America/New_York\n2026-08-03 18:00-19:30 A\n');
  // 18:00 EDT (-4) -> 22:00 UTC
  assert.ok(ics.includes('DTSTART:20260803T220000Z'));
  assert.ok(ics.includes('DTEND:20260803T233000Z'));
});

test('renders all-day events as DATE values', () => {
  const ics = make('2026-08-15 Open House\n');
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20260815'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20260816'));
});

test('includes RRULE, VALARM and escaped text', () => {
  const ics = make('tz: America/New_York\n2026-08-03 18:00 Paint, draw; play\n  alarm: 30m\n  repeat: weekly x4\n');
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;COUNT=4'));
  assert.ok(ics.includes('BEGIN:VALARM'));
  assert.ok(ics.includes('TRIGGER:-PT30M'));
  assert.ok(ics.includes('SUMMARY:Paint\\, draw\\; play'));
});

test('folds long lines to 75 octets', () => {
  const long = 'X'.repeat(200);
  const ics = make(`2026-08-03 18:00 ${long}\n`);
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'line exceeded 75 octets');
  }
});
