#!/usr/bin/env node
/**
 * Studio loop runner: uses UC Studio like a person on every screen size, runs the
 * checks after every step and writes what it found.
 *
 *   node scripts/studio-loop/run.mjs --self-test
 *   node scripts/studio-loop/run.mjs [--base http://localhost:8123] [--tokens /tmp/loop/tokens.json]
 *        [--devices desktop,phone] [--journeys open,select-card] [--out .harness-output/studio-loop/run]
 *
 * Output: <out>/findings.json (+ step pictures). Feed it to `catalog.mjs sync`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { DEVICES } from './devices.mjs';
import { JOURNEYS } from './journeys.mjs';

const require = createRequire(import.meta.url);
const { inPage, CHECKS } = require('./checks.cjs');
const LESSONS = require('./lessons.cjs');
const IGNORE = JSON.parse(fs.readFileSync(new URL('./ignore.json', import.meta.url), 'utf8'));

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};
const has = k => args.includes(`--${k}`);

async function launch() {
  const cloud = '/opt/pw-browsers/chromium';
  if (fs.existsSync(cloud)) return chromium.launch({ executablePath: cloud });
  return chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
}

const ignored = f =>
  IGNORE.some(i => (i.key && f.key.includes(i.key)) || (i.check && i.check === f.check && (!i.label || f.label === i.label)));

// ---------------------------------------------------------------------------
async function selfTest(browser) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  let bad = 0;
  const seen = new Set();
  for (const ex of LESSONS) {
    seen.add(ex.check);
    await page.setContent(`<!doctype html><body style="margin:0;font:14px sans-serif">${ex.html}</body>`);
    const found = await page.evaluate(
      `(${inPage.toString()})(${JSON.stringify({ root: 'document', touch: !!ex.touch, only: [ex.check], skipInside: [] })})`
    );
    const hit = found.some(f => f.check === ex.check);
    if (hit !== ex.bad) {
      bad++;
      console.log(`  FAIL ${ex.check}: ${ex.bad ? 'missed' : 'wrongly flagged'} ${ex.from || ex.html.slice(0, 70)}`);
    }
  }
  const pageChecks = Object.keys(CHECKS).filter(c => !['not-loaded', 'js-error', 'step-failed', 'slow'].includes(c));
  for (const c of pageChecks) if (!seen.has(c)) console.log(`  WARN no lesson for check ${c}`);
  await page.close();
  console.log(bad ? `self-test: ${bad} lesson(s) forgotten` : `self-test: all ${LESSONS.length} lessons pass`);
  return bad === 0;
}

// ---------------------------------------------------------------------------
async function runJourney(browser, base, tokens, devName, journey, outDir, findings) {
  const dev = DEVICES[devName];
  const ctxB = await browser.newContext({
    viewport: { width: dev.width, height: dev.height },
    hasTouch: dev.touch,
    isMobile: dev.touch && dev.width < 600,
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  });
  await ctxB.addInitScript(
    ([t, b]) => {
      if (!localStorage.getItem('hassTokens'))
        localStorage.setItem(
          'hassTokens',
          JSON.stringify({ ...t.tokens, hassUrl: b, clientId: t.cid, expires: Date.now() - 1000 })
        );
    },
    [tokens, base]
  );
  const page = await ctxB.newPage();
  let logs = [];
  page.on('pageerror', e => logs.push(`uncaught: ${e.message}`));
  page.on('console', m => {
    if (m.type() === 'error') logs.push(m.text());
  });

  const shots = path.join(outDir, devName);
  fs.mkdirSync(shots, { recursive: true });
  let stepNo = 0;

  const push = (f, step, shot) => {
    const full = { ...f, device: devName, journey: journey.id, step, shot };
    if (!ignored(full)) findings.push(full);
  };

  const ctx = {
    page,
    device: { name: devName, ...dev },
    q: sel =>
      page.locator(
        sel
          .split(',')
          .map(s => `uc-studio ${s.trim()}`)
          .join(', ')
      ),
    text: (t, sel = '*') => page.locator(`uc-studio ${sel}`, { hasText: t }).first(),
    card: t => page.locator('uc-studio .canvas').getByText(t, { exact: true }).first(),
    async goto(url) {
      await page.goto(base + url, { waitUntil: 'domcontentloaded' });
      await page.locator('uc-studio .canvas').first().waitFor({ timeout: 30000 });
      await page.waitForTimeout(2500);
    },
    async press(loc) {
      if (!(await loc.isVisible().catch(() => false))) await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      if (dev.touch) await loc.tap({ timeout: 4000 });
      else await loc.click({ timeout: 4000 });
      await page.waitForTimeout(350);
    },
    async menu(loc) {
      await loc.click({ button: 'right', timeout: 4000 });
      await page.waitForTimeout(350);
    },
    expect(ok, why) {
      if (!ok) throw Object.assign(new Error(why), { stepFail: true });
    },
    async dirty() {
      return page
        .locator('uc-studio .draft.dirty')
        .first()
        .isVisible()
        .catch(() => false);
    },
    async step(name, fn) {
      stepNo++;
      logs = [];
      const t0 = Date.now();
      const shot = `${devName}/${journey.id}-${String(stepNo).padStart(2, '0')}.jpg`;
      try {
        await fn();
      } catch (e) {
        const why = e.stepFail ? e.message : `could not do it: ${String(e.message).split('\n')[0].slice(0, 160)}`;
        push({ check: 'step-failed', severity: 'high', key: `step-failed|${journey.id}|${name}`, label: `${journey.what}: ${name}`, detail: why }, name, shot);
      }
      const ms = Date.now() - t0;
      await page.waitForTimeout(250);
      const found = await page
        .evaluate(`(${inPage.toString()})(${JSON.stringify({ touch: dev.touch })})`)
        .catch(e => [{ check: 'not-loaded', severity: 'high', key: 'not-loaded', label: 'checks', detail: String(e.message).slice(0, 120) }]);
      for (const f of found) push(f, name, shot);
      for (const l of logs) push({ check: 'js-error', severity: 'high', key: `js-error|${l.replace(/https?:\/\/\S+/g, '<url>').replace(/\d+/g, 'N').slice(0, 140)}`, label: l.slice(0, 120), detail: l.slice(0, 400) }, name, shot);
      if (ms > 6000) push({ check: 'slow', severity: 'low', key: `slow|${journey.id}|${name}`, label: name, detail: `${ms} ms` }, name, shot);
      await page.screenshot({ path: path.join(outDir, shot), type: 'jpeg', quality: 55 }).catch(() => {});
      process.stdout.write('.');
    },
  };

  try {
    await journey.run(ctx);
  } catch (e) {
    push({ check: 'step-failed', severity: 'high', key: `step-failed|${journey.id}|setup`, label: `${journey.what}: getting started`, detail: String(e.message).split('\n')[0].slice(0, 200) }, 'setup', null);
  }
  await ctxB.close();
}

// ---------------------------------------------------------------------------
async function main() {
  const browser = await launch();
  const okLessons = await selfTest(browser);
  if (has('self-test')) {
    await browser.close();
    process.exit(okLessons ? 0 : 1);
  }
  if (!okLessons) {
    console.log('Stopping: fix checks.cjs until every lesson passes.');
    process.exit(1);
  }
  const base = arg('base', 'http://localhost:8123');
  const tokens = JSON.parse(fs.readFileSync(arg('tokens', '/tmp/loop/tokens.json'), 'utf8'));
  const devices = arg('devices', Object.keys(DEVICES).join(',')).split(',');
  const pick = arg('journeys', null)?.split(',');
  const journeys = JOURNEYS.filter(j => !pick || pick.includes(j.id));
  const outDir = path.resolve(arg('out', '.harness-output/studio-loop/run'));
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const findings = [];
  for (const d of devices) {
    process.stdout.write(`${d} `);
    for (const j of journeys) await runJourney(browser, base, tokens, d, j, outDir, findings);
    process.stdout.write('\n');
  }
  await browser.close();

  // Same problem on several steps → one finding with every place it showed.
  const byKey = new Map();
  for (const f of findings) {
    const k = `${f.key}@@${f.device}`;
    const e = byKey.get(k);
    if (e) {
      e.seen.push(`${f.journey}/${f.step}`);
    } else byKey.set(k, { ...f, seen: [`${f.journey}/${f.step}`] });
  }
  const result = {
    at: new Date().toISOString(),
    devices,
    journeys: journeys.map(j => j.id),
    steps: findings.length,
    findings: [...byKey.values()],
  };
  fs.writeFileSync(path.join(outDir, 'findings.json'), JSON.stringify(result, null, 2));
  const count = {};
  for (const f of result.findings) count[f.check] = (count[f.check] || 0) + 1;
  console.log(`\n${result.findings.length} findings:`, count);
  console.log(`Written ${path.join(outDir, 'findings.json')}`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
