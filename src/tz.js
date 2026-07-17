'use strict';

// Zero-dependency timezone math built on the Intl database that ships with Node.
// Converts a wall-clock time in an IANA zone to the correct UTC instant, DST included.

function zoneOffsetMs(instant, tz) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const parts = {};
  for (const p of dtf.formatToParts(instant)) parts[p.type] = p.value;
  let hour = parseInt(parts.hour, 10);
  if (hour === 24) hour = 0;
  const asUTC = Date.UTC(
    parseInt(parts.year, 10),
    parseInt(parts.month, 10) - 1,
    parseInt(parts.day, 10),
    hour,
    parseInt(parts.minute, 10),
    parseInt(parts.second, 10)
  );
  return asUTC - instant.getTime();
}

// Treat (y, mo, d, h, mi) as wall-clock time in `tz`; return the matching Date (UTC instant).
function zonedTimeToUTC(y, mo, d, h, mi, tz) {
  const naive = Date.UTC(y, mo - 1, d, h, mi, 0);
  let offset = zoneOffsetMs(new Date(naive), tz);
  let utc = naive - offset;
  // One refinement pass handles the DST transition edges cleanly.
  offset = zoneOffsetMs(new Date(utc), tz);
  utc = naive - offset;
  return new Date(utc);
}

function isValidZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch (_) {
    return false;
  }
}

module.exports = { zonedTimeToUTC, zoneOffsetMs, isValidZone };
