#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { parse } = require('../src/parse');
const { build } = require('../src/ics');
const { render } = require('../src/render');

const VERSION = require('../package.json').version;

const HELP = `quillcal ${VERSION} — turn a plain-text event list into a shareable calendar file

USAGE
  quillcal preview <file>          Show a color summary of your events
  quillcal build <file> [-o out]   Write an .ics calendar (default: <file>.ics)
  quillcal --help                  Show this help
  quillcal --version               Show version

EVENT FORMAT
  name: Watercolor Workshops
  tz: America/New_York

  2026-08-03 18:00-19:30 Intro to Watercolor
    at: Studio 5, 12 Main St
    note: Bring your own brushes
    alarm: 30m, 1d
    repeat: weekly x4

  2026-08-15..2026-08-17 Regional Craft Fair

  # lines starting with # are comments
`;

function fail(msg) {
  process.stderr.write(`quillcal: ${msg}\n`);
  process.exit(1);
}

function readInput(file) {
  if (!file) fail('no input file given (try: quillcal preview events.txt)');
  let text;
  try { text = fs.readFileSync(file, 'utf8'); }
  catch (_) { fail(`cannot read "${file}"`); }
  return parse(text);
}

function main(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    process.stdout.write(HELP);
    return;
  }
  if (args.includes('--version') || args.includes('-v')) {
    process.stdout.write(VERSION + '\n');
    return;
  }

  const cmd = args[0];
  const rest = args.slice(1);

  if (cmd === 'preview') {
    const parsed = readInput(rest.find((a) => !a.startsWith('-')));
    process.stdout.write(render(parsed) + '\n');
    return;
  }

  if (cmd === 'build') {
    const positional = rest.filter((a, i) => !a.startsWith('-') && rest[i - 1] !== '-o' && rest[i - 1] !== '--out');
    const file = positional[0];
    const parsed = readInput(file);
    let out = null;
    const oi = rest.findIndex((a) => a === '-o' || a === '--out');
    if (oi !== -1) out = rest[oi + 1];
    if (!out) {
      const base = path.basename(file).replace(/\.[^.]+$/, '');
      out = `${base || 'calendar'}.ics`;
    }
    const ics = build(parsed);
    try { fs.writeFileSync(out, ics); }
    catch (_) { fail(`cannot write "${out}"`); }
    const n = parsed.events.length;
    process.stdout.write(`Wrote ${n} event${n === 1 ? '' : 's'} to ${out}\n`);
    if (parsed.warnings.length) {
      process.stdout.write(`(${parsed.warnings.length} note${parsed.warnings.length === 1 ? '' : 's'} — run "quillcal preview ${file}" to see them)\n`);
    }
    return;
  }

  fail(`unknown command "${cmd}" (try: quillcal --help)`);
}

main(process.argv);
