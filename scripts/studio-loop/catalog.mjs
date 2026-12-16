#!/usr/bin/env node
/**
 * The Studio loop's memory: every finding ever made, its status, and a summary
 * of each round. Lives in scripts/studio-loop/catalog.json (committed), so the
 * next agent starts where the last one stopped.
 *
 *   node scripts/studio-loop/catalog.mjs sync <findings.json> --round N
 *        merge an automatic run: new findings are added, ones that no longer
 *        show up on every screen they were seen on are marked fixed, fixed ones
 *        that come back are reopened as regressions
 *   node scripts/studio-loop/catalog.mjs add --round N --title "..." --type ux --severity medium
 *        --area layers --devices phone,tablet [--detail "..."] [--source agent|wayne] [--status idea]
 *   node scripts/studio-loop/catalog.mjs set SL-012 --status fixed --round N --fix "what changed" --lesson "check/journey that guards it"
 *   node scripts/studio-loop/catalog.mjs round N --note "what this round was about"
 *   node scripts/studio-loop/catalog.mjs list [--status open] [--round N]
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { CHECKS } = require('./checks.cjs');
const LESSONS = require('./lessons.cjs');
const FILE = new URL('./catalog.json', import.meta.url);

const args = process.argv.slice(2);
const cmd = args[0];
const arg = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};

const load = () =>
  fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { next: 1, items: [], rounds: [] };
const save = c => fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
const newId = c => `SL-${String(c.next++).padStart(3, '0')}`;
const SEV = { high: 3, medium: 2, low: 1 };

// Automatic findings name the place by its DOM path; keep the key stable across devices.
const AREA = [
  [/\.top\b|page-tab|\.pages/, 'top bar'],
  [/\.rail\b|\.bottom\b/, 'side rail'],
  [/button\.layer|\.layer/, 'layers'],
  [/add-tile|add-grid|add-filter/, 'add list'],
  [/\.menu\b/, 'menus'],
  [/\.p-tabs|\.p-head|\.p-bar/, 'right panel header'],
  [/uc-collapsible|settings-section|module-|accordion-|ha-selector|ha-form|ha-textfield/, 'module settings'],
  [/\.p-body|\.panel/, 'right panel'],
  [/\.fly/, 'flyouts'],
  [/\.canvas|\.ring/, 'canvas'],
];
const GROUPED = new Set(['small-target', 'tiny-text', 'no-label']);
const areaOf = key => (AREA.find(([re]) => re.test(key)) || [null, 'studio'])[1];

function sync(file, round) {
  const c = load();
  const run = JSON.parse(fs.readFileSync(file, 'utf8'));
  const seen = new Map();
  for (const raw of run.findings) {
    // Many small things of one kind in one place are one job: group them.
    const f = GROUPED.has(raw.check)
      ? { ...raw, key: `${raw.check}|${areaOf(raw.key)}`, label: areaOf(raw.key), examples: [raw.label || raw.key.split('|')[1]] }
      : raw;
    const e = seen.get(f.key) || { ...f, devices: new Set(), places: new Set(), examples: new Set() };
    for (const x of f.examples || []) e.examples.add(x);
    e.devices.add(f.device);
    for (const p of f.seen || []) e.places.add(p);
    if (SEV[f.severity] > SEV[e.severity]) e.severity = f.severity;
    seen.set(f.key, e);
  }
  let added = 0;
  let closed = 0;
  let reopened = 0;
  for (const [key, f] of seen) {
    let item = c.items.find(i => i.key === key);
    if (!item) {
      const meta = CHECKS[f.check] || { type: 'bug', what: f.check };
      item = {
        id: newId(c),
        title: GROUPED.has(f.check) ? `${meta.what} (${f.label})` : `${meta.what}${f.label ? `: ${f.label}` : ''}`,
        type: meta.type,
        severity: f.severity,
        area: GROUPED.has(f.check) ? f.label : areaOf(key),
        devices: [],
        status: 'open',
        source: 'auto',
        check: f.check,
        key,
        round_found: round,
        detail: f.detail,
        shot: f.shot,
      };
      c.items.push(item);
      added++;
    } else if (item.status === 'fixed') {
      item.status = 'open';
      item.regressions = (item.regressions || 0) + 1;
      item.round_reopened = round;
      delete item.round_fixed;
      reopened++;
    }
    item.devices = [...new Set([...(item.devices || []), ...f.devices])].sort();
    item.places = [...f.places].slice(0, 6);
    item.round_seen = round;
    item.detail = GROUPED.has(f.check) ? `${f.examples.size} place(s), e.g. ${[...f.examples].slice(0, 6).join(' · ')}` : f.detail;
    if (f.shot) item.shot = f.shot;
  }
  // Gone on every screen size it was seen on, in a run that covered them and its journey.
  for (const item of c.items) {
    if (item.source !== 'auto' || item.status !== 'open' || seen.has(item.key)) continue;
    const covered = item.devices.every(d => run.devices.includes(d));
    const journeys = (item.places || []).map(p => p.split('/')[0]);
    const ran = journeys.length === 0 || journeys.some(j => run.journeys.includes(j));
    if (covered && ran) {
      item.status = 'fixed';
      item.round_fixed = round;
      item.fix = item.fix || 'no longer found by the checks';
      closed++;
    }
  }
  c.last_run = { round, at: run.at, devices: run.devices, journeys: run.journeys, findings: run.findings.length };
  save(c);
  console.log(`round ${round}: ${added} new, ${closed} gone, ${reopened} came back`);
}

function add(round) {
  const c = load();
  const item = {
    id: newId(c),
    title: arg('title'),
    type: arg('type', 'ux'),
    severity: arg('severity', 'medium'),
    area: arg('area', 'studio'),
    devices: (arg('devices', 'all') || 'all').split(','),
    status: arg('status', 'open'),
    source: arg('source', 'agent'),
    round_found: round,
    detail: arg('detail', ''),
  };
  if (arg('shot')) item.shot = arg('shot');
  if (!item.title) throw new Error('--title is required');
  c.items.push(item);
  save(c);
  console.log(item.id, item.title);
}

function set(id, round) {
  const c = load();
  const item = c.items.find(i => i.id === id);
  if (!item) throw new Error(`no ${id}`);
  for (const k of ['status', 'fix', 'lesson', 'severity', 'type', 'area', 'title', 'detail']) {
    const v = arg(k);
    if (v !== undefined) item[k] = v;
  }
  if (item.status === 'fixed' && round) item.round_fixed = round;
  save(c);
  console.log(item.id, item.status, item.title);
}

function snapshot(round) {
  const c = load();
  const count = (pred, by) => {
    const o = {};
    for (const i of c.items.filter(pred)) for (const k of [].concat(by(i))) o[k] = (o[k] || 0) + 1;
    return o;
  };
  const real = i => i.status !== 'idea' && i.status !== 'wontfix';
  const r = {
    round,
    date: new Date().toISOString().slice(0, 10),
    note: arg('note', ''),
    found: c.items.filter(i => real(i) && i.round_found === round).length,
    fixed: c.items.filter(i => i.status === 'fixed' && i.round_fixed === round).length,
    open: c.items.filter(i => i.status === 'open').length,
    regressions: c.items.filter(i => i.round_reopened === round).length,
    ideas: c.items.filter(i => i.status === 'idea' && i.round_found === round).length,
    lessons: LESSONS.length,
    openByType: count(i => i.status === 'open', i => i.type),
    openByDevice: count(i => i.status === 'open', i => i.devices),
    foundByType: count(i => real(i) && i.round_found === round, i => i.type),
  };
  c.rounds = c.rounds.filter(x => x.round !== round).concat(r).sort((a, b) => a.round - b.round);
  save(c);
  console.log(r);
}

function list() {
  const c = load();
  const st = arg('status');
  const rd = arg('round') ? +arg('round') : null;
  for (const i of c.items) {
    if (st && i.status !== st) continue;
    if (rd && i.round_found !== rd) continue;
    console.log(`${i.id} [${i.status}] ${i.severity} ${i.type} ${i.area} (${(i.devices || []).join(',')}) ${i.title}`);
  }
}

const round = arg('round') ? +arg('round') : undefined;
if (cmd === 'sync') sync(args[1], round);
else if (cmd === 'add') add(round);
else if (cmd === 'set') set(args[1], round);
else if (cmd === 'round') snapshot(+args[1]);
else if (cmd === 'list') list();
else console.log('usage: catalog.mjs sync|add|set|round|list (see the top of this file)');
