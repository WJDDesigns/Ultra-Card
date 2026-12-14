import { describe, it, expect } from 'vitest';
import type { HomeAssistant } from '../../ha/types';
import { buildEntityPressCall, buildKeyCall, buildLaunchCall, resolveCommandSet } from '../uc-tv-remote-service';
import { daysFromState, sortBins } from '../uc-bin-collection-service';
import { normalizeBlocks, todayKey, timeToMinutes } from '../uc-scheduler-service';
import { filterEvents, mapFrigateEvents } from '../uc-detection-events-service';
import { currentSlot, localBriefing, parseBriefing } from '../uc-daily-briefing-service';
import { analyzeBinary, analyzeNumeric } from '../uc-anomaly-watch-service';
import { collectRightNow, countdown, ruleMatches } from '../uc-right-now-service';
import {
  type BoardChore,
  isChoreDone,
  leaderboard,
  parseBoard,
  weekStart,
} from '../uc-family-board-service';

function hassWith(states: Record<string, { state: string; attributes?: Record<string, unknown>; last_changed?: string }>): HomeAssistant {
  const full: Record<string, unknown> = {};
  for (const [id, s] of Object.entries(states)) {
    full[id] = {
      entity_id: id,
      state: s.state,
      attributes: s.attributes || {},
      last_changed: s.last_changed || new Date().toISOString(),
      last_updated: s.last_changed || new Date().toISOString(),
    };
  }
  return { states: full } as unknown as HomeAssistant;
}

describe('TV remote service', () => {
  it('picks the key table from the integration, explicit choice first', () => {
    expect(resolveCommandSet('auto', 'roku', 'remote.tv')).toBe('roku');
    expect(resolveCommandSet('apple_tv', 'roku', 'remote.tv')).toBe('apple_tv');
    expect(resolveCommandSet(undefined, '', 'media_player.lg')).toBe('lg_webos');
    expect(resolveCommandSet(undefined, '', 'remote.unknown')).toBe('generic');
  });

  it('sends volume to the media player and d-pad keys to the remote', () => {
    expect(buildKeyCall('roku', 'volume_up', 'remote.tv', 'media_player.tv')).toEqual({
      domain: 'media_player',
      service: 'volume_up',
      data: { entity_id: 'media_player.tv' },
    });
    const up = buildKeyCall('android_tv', 'up', 'remote.tv');
    expect(up?.domain).toBe('remote');
    expect(up?.service).toBe('send_command');
    expect(buildKeyCall('lg_webos', 'up', 'media_player.lg')?.domain).toBe('webostv');
  });

  it('launches a known source on the media player', () => {
    expect(buildLaunchCall('HDMI 1', 'remote.tv', 'media_player.tv', ['HDMI 1']).service).toBe('select_source');
  });

  it('presses hand-mapped entities by domain', () => {
    expect(buildEntityPressCall('button.lg_remote_up')).toEqual({
      domain: 'button',
      service: 'press',
      data: { entity_id: 'button.lg_remote_up' },
    });
    expect(buildEntityPressCall('script.panasonic_send_power_on')?.service).toBe('turn_on');
    expect(buildEntityPressCall('automation.tv_on')?.service).toBe('trigger');
    expect(buildEntityPressCall('switch.ir_blaster')).toEqual({
      domain: 'homeassistant',
      service: 'toggle',
      data: { entity_id: 'switch.ir_blaster' },
    });
    expect(buildEntityPressCall('')).toBeNull();
  });
});

describe('Bin collection service', () => {
  const now = new Date(2026, 11, 8, 9, 0);
  it('reads day counts, dates and words', () => {
    expect(daysFromState('3', {}, now)).toBe(3);
    expect(daysFromState('2026-12-10', {}, now)).toBe(2);
    expect(daysFromState('Tomorrow', {}, now)).toBe(1);
    expect(daysFromState('Heute', {}, now)).toBe(0);
    expect(daysFromState('x', { daysTo: 5 }, now)).toBe(5);
    expect(daysFromState('unavailable', {}, now)).toBeNull();
  });

  it('sorts the soonest bin first and unknowns last', () => {
    const sorted = sortBins([
      { days: null } as any,
      { days: 4 } as any,
      { days: 1 } as any,
    ]);
    expect(sorted.map(b => b.days)).toEqual([1, 4, null]);
  });
});

describe('Scheduler service', () => {
  it('merges overlapping blocks and treats 00:00 end as midnight', () => {
    expect(
      normalizeBlocks([
        { from: '17:00:00', to: '22:00:00' },
        { from: '06:00', to: '08:00' },
        { from: '07:30', to: '09:00' },
        { from: '23:00', to: '00:00' },
        { from: '10:00', to: '09:00' },
      ])
    ).toEqual([
      { from: '06:00:00', to: '09:00:00' },
      { from: '17:00:00', to: '22:00:00' },
      { from: '23:00:00', to: '24:00:00' },
    ]);
  });

  it('maps times and weekdays', () => {
    expect(timeToMinutes('07:30:00')).toBe(450);
    expect(todayKey(new Date(2026, 11, 6))).toBe('sunday');
    expect(todayKey(new Date(2026, 11, 7))).toBe('monday');
  });
});

describe('Detection events service', () => {
  const raw = [
    { id: 'a', camera: 'driveway', label: 'person', start_time: 1000, end_time: 1010, has_clip: true, has_snapshot: true },
    { id: 'b', camera: 'yard', label: 'dog', start_time: 2000, end_time: null, has_clip: false, has_snapshot: false },
  ];
  it('builds Frigate media URLs', () => {
    const events = mapFrigateEvents(raw as any, 'frigate');
    expect(events[0]?.clip).toBe('/api/frigate/frigate/notifications/a/clip.mp4');
    expect(events[1]?.clip).toBeNull();
    expect(events[1]?.snapshot).toContain('/b/thumbnail.jpg');
  });

  it('filters by label and camera, newest first', () => {
    const events = mapFrigateEvents(raw as any, 'frigate');
    expect(filterEvents(events, {}, 3_000_000).map(e => e.id)).toEqual(['b', 'a']);
    expect(filterEvents(events, { labels: ['person'] }, 3_000_000).map(e => e.id)).toEqual(['a']);
    expect(filterEvents(events, { cameras: ['yard'] }, 3_000_000).map(e => e.id)).toEqual(['b']);
  });
});

describe('Daily briefing service', () => {
  it('uses the latest refresh time that has passed, or yesterday’s last one', () => {
    expect(currentSlot(['06:00', '17:00'], new Date(2026, 11, 8, 9, 0))).toBe('2026-12-08T06:00');
    expect(currentSlot(['06:00', '17:00'], new Date(2026, 11, 8, 18, 0))).toBe('2026-12-08T17:00');
    expect(currentSlot(['06:00', '17:00'], new Date(2026, 11, 8, 5, 0))).toBe('2026-12-07T17:00');
  });

  it('splits an AI reply into a headline and bullets', () => {
    expect(parseBriefing('**Busy day ahead**\n- Dentist at 3\n- Rain later\n')).toEqual({
      headline: 'Busy day ahead',
      bullets: ['Dentist at 3', 'Rain later'],
    });
  });

  it('writes a plain summary without AI', () => {
    expect(localBriefing([]).headline).toBe('All quiet at home.');
  });
});

describe('Anomaly watch service', () => {
  const HOUR = 3600_000;
  const DAY = 24 * HOUR;
  const now = Date.UTC(2026, 11, 8, 12);

  it('flags a value far above the usual for this time of day', () => {
    const points = [];
    for (let t = now - 15 * DAY; t < now; t += HOUR / 2) points.push({ t, state: String(200 + ((t / HOUR) % 3) * 5) });
    expect(analyzeNumeric('sensor.power', points, 205, now, 14, 3)).toBeNull();
    const hit = analyzeNumeric('sensor.power', points, 900, now, 14, 3);
    expect(hit?.kind).toBe('higher');
  });

  it('flags a door open much longer than it ever is', () => {
    const points = [];
    for (let d = 10; d >= 1; d--) {
      const open = now - d * DAY;
      points.push({ t: open, state: 'on' }, { t: open + 2 * 60_000, state: 'off' });
    }
    points.push({ t: now - 2 * HOUR, state: 'on' });
    expect(analyzeBinary('binary_sensor.door', points, now)?.kind).toBe('open_too_long');
  });
});

describe('Right Now service', () => {
  it('evaluates rule conditions', () => {
    expect(ruleMatches('on', 'on')).toBe(true);
    expect(ruleMatches('31', '>30')).toBe(true);
    expect(ruleMatches('29', '>30')).toBe(false);
    expect(ruleMatches('home', '!=home')).toBe(false);
    expect(ruleMatches('away', '!= home')).toBe(true);
    expect(ruleMatches('5', '<=5')).toBe(true);
  });

  it('ranks a leak above an open garage and adds the close action', () => {
    const now = new Date(2026, 11, 8, 23, 0).getTime();
    const hass = hassWith({
      'binary_sensor.leak': { state: 'on', attributes: { device_class: 'moisture', friendly_name: 'Laundry leak' } },
      'cover.garage': {
        state: 'open',
        attributes: { device_class: 'garage', friendly_name: 'Garage' },
        last_changed: new Date(now - 20 * 60_000).toISOString(),
      },
      'media_player.tv': { state: 'playing', attributes: { media_title: 'News' } },
    });
    const items = collectRightNow(hass, { now });
    expect(items[0]?.key).toBe('safety');
    const garage = items.find(i => i.key === 'garage_open');
    expect(garage?.urgent).toBe(true);
    expect(garage?.action?.service).toBe('close_cover');
    expect(items[items.length - 1]?.key).toBe('media');
  });

  it('respects the watch list, exclusions and custom rules', () => {
    const hass = hassWith({
      'binary_sensor.leak': { state: 'on', attributes: { device_class: 'moisture' } },
      'sensor.co2': { state: '1400' },
    });
    expect(collectRightNow(hass, { watch: ['media'] })).toEqual([]);
    expect(collectRightNow(hass, { exclude: ['binary_sensor.leak'] }).length).toBe(0);
    const custom = collectRightNow(hass, {
      watch: ['media'],
      rules: [{ id: 'r1', entity: 'sensor.co2', state: '>1000', message: 'Open a window', priority: 80 }],
    });
    expect(custom[0]?.fallback).toBe('Open a window');
  });

  it('formats countdowns', () => {
    expect(countdown(65_000)).toBe('1:05');
    expect(countdown(3_725_000)).toBe('1:02:05');
  });
});

describe('Family board service', () => {
  const now = new Date(2026, 11, 9, 12, 0); // Wednesday
  const ago = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();

  it('starts the week on Monday or Sunday', () => {
    expect(weekStart(now, 'monday').getDate()).toBe(7);
    expect(weekStart(now, 'sunday').getDate()).toBe(6);
  });

  it('sorts records into notes, chores and meals', () => {
    const board = parseBoard([
      { uid: '1', summary: 'n', status: 'needs_action', payload: { kind: 'note', text: 'Hi', at: ago(1) } },
      { uid: '2', summary: 'n', status: 'needs_action', payload: { kind: 'note', text: 'Pinned', pinned: true, at: ago(9) } },
      { uid: '3', summary: 'Dishes', status: 'needs_action', payload: { kind: 'chore', title: '', points: 5, repeat: 'daily' } as any },
      { uid: '4', summary: 'm', status: 'needs_action', payload: { kind: 'meal', date: '2026-12-09', text: 'Tacos' } },
      { uid: '5', summary: 'junk', status: 'needs_action', payload: null as any },
    ]);
    expect(board.notes.map(n => n.text)).toEqual(['Pinned', 'Hi']);
    expect(board.chores[0]?.title).toBe('Dishes');
    expect(board.meals[0]?.text).toBe('Tacos');
  });

  it('resets repeating chores each day or week', () => {
    const daily = { kind: 'chore', title: 'x', points: 1, repeat: 'daily', done: [{ by: 'p', at: ago(30) }] } as const;
    expect(isChoreDone(daily as unknown as BoardChore, now)).toBe(false);
    expect(isChoreDone({ ...daily, done: [{ by: 'p', at: ago(1) }] } as unknown as BoardChore, now)).toBe(true);
    const weekly = { ...daily, repeat: 'weekly', done: [{ by: 'p', at: ago(30) }] };
    expect(isChoreDone(weekly as unknown as BoardChore, now)).toBe(true);
  });

  it('adds up this week’s points per person', () => {
    const rows = leaderboard(
      [
        { kind: 'chore', title: 'a', points: 5, repeat: 'daily', done: [{ by: 'person.a', at: ago(2) }, { by: 'person.b', at: ago(26) }] },
        { kind: 'chore', title: 'b', points: 10, repeat: 'weekly', done: [{ by: 'person.b', at: ago(3) }, { by: 'person.a', at: ago(24 * 9) }] },
      ],
      ['person.a', 'person.b', 'person.c'],
      now
    );
    expect(rows.map(r => [r.person, r.points])).toEqual([
      ['person.b', 15],
      ['person.a', 5],
      ['person.c', 0],
    ]);
  });
});
