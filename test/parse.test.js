'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parse } = require('../src/parse');

const SRC = `
name: Demo
tz: America/New_York

2026-08-03 18:00-19:30 Timed Event
  at: Studio 5
  note: hello
  alarm: 30m, 1d
  repeat: weekly x4

2026-08-15 All Day Event

2026-10-03..2026-10-04 Multi Day

2026-13-40 Broken Date Line
`;

test('parses calendar settings', () => {
  const p = parse(SRC);
  assert.strictEqual(p.calendar.name, 'Demo');
  assert.strictEqual(p.calendar.tz, 'America/New_York');
});

test('parses the expected number of valid events', () => {
  const p = parse(SRC);
  assert.strictEqual(p.events.length, 3);
});

test('reads a timed event with attributes', () => {
  const p = parse(SRC);
  const e = p.events[0];
  assert.strictEqual(e.title, 'Timed Event');
  assert.strictEqual(e.allDay, false);
  assert.strictEqual(e.startTime, '18:00');
  assert.strictEqual(e.endTime, '19:30');
  assert.strictEqual(e.location, 'Studio 5');
  assert.strictEqual(e.alarms.length, 2);
  assert.deepStrictEqual(e.repeat, { freq: 'WEEKLY', count: 4 });
  assert.strictEqual(e.effectiveTz, 'America/New_York');
});

test('detects all-day and multi-day events', () => {
  const p = parse(SRC);
  assert.strictEqual(p.events[1].allDay, true);
  assert.strictEqual(p.events[2].allDay, true);
  assert.ok(p.events[2].endDate);
});

test('collects a warning for the broken date', () => {
  const p = parse(SRC);
  assert.ok(p.warnings.some((w) => /invalid date/.test(w)));
});
