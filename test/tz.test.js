'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { zonedTimeToUTC, isValidZone } = require('../src/tz');

test('converts EST (winter) wall time to UTC', () => {
  // 2026-01-15 12:00 in New York is UTC-5 -> 17:00 UTC
  const d = zonedTimeToUTC(2026, 1, 15, 12, 0, 'America/New_York');
  assert.strictEqual(d.getUTCHours(), 17);
  assert.strictEqual(d.getUTCDate(), 15);
});

test('converts EDT (summer) wall time to UTC', () => {
  // 2026-07-15 12:00 in New York is UTC-4 -> 16:00 UTC
  const d = zonedTimeToUTC(2026, 7, 15, 12, 0, 'America/New_York');
  assert.strictEqual(d.getUTCHours(), 16);
});

test('converts a positive-offset zone correctly', () => {
  // 2026-07-15 09:00 in Tokyo is UTC+9 -> 00:00 UTC same day
  const d = zonedTimeToUTC(2026, 7, 15, 9, 0, 'Asia/Tokyo');
  assert.strictEqual(d.getUTCHours(), 0);
  assert.strictEqual(d.getUTCDate(), 15);
});

test('validates zone names', () => {
  assert.ok(isValidZone('Europe/London'));
  assert.ok(!isValidZone('Mars/Olympus'));
});
