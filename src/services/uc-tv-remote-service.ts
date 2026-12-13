/**
 * Key names for the TV Remote module. Each TV integration names its remote
 * keys differently; this maps the module's buttons onto them.
 */

export type TvKey =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'ok'
  | 'back'
  | 'home'
  | 'menu'
  | 'info'
  | 'volume_up'
  | 'volume_down'
  | 'mute'
  | 'channel_up'
  | 'channel_down'
  | 'play_pause'
  | 'rewind'
  | 'forward';

export type TvCommandSet =
  'android_tv' | 'apple_tv' | 'roku' | 'samsung' | 'lg_webos' | 'harmony' | 'generic';

const TABLES: Record<TvCommandSet, Partial<Record<TvKey, string>>> = {
  android_tv: {
    up: 'DPAD_UP',
    down: 'DPAD_DOWN',
    left: 'DPAD_LEFT',
    right: 'DPAD_RIGHT',
    ok: 'DPAD_CENTER',
    back: 'BACK',
    home: 'HOME',
    menu: 'MENU',
    info: 'INFO',
    volume_up: 'VOLUME_UP',
    volume_down: 'VOLUME_DOWN',
    mute: 'MUTE',
    channel_up: 'CHANNEL_UP',
    channel_down: 'CHANNEL_DOWN',
    play_pause: 'MEDIA_PLAY_PAUSE',
    rewind: 'MEDIA_REWIND',
    forward: 'MEDIA_FAST_FORWARD',
  },
  apple_tv: {
    up: 'up',
    down: 'down',
    left: 'left',
    right: 'right',
    ok: 'select',
    back: 'menu',
    home: 'home',
    menu: 'top_menu',
    volume_up: 'volume_up',
    volume_down: 'volume_down',
    play_pause: 'play_pause',
    rewind: 'skip_backward',
    forward: 'skip_forward',
  },
  roku: {
    up: 'up',
    down: 'down',
    left: 'left',
    right: 'right',
    ok: 'select',
    back: 'back',
    home: 'home',
    menu: 'info',
    info: 'info',
    volume_up: 'volume_up',
    volume_down: 'volume_down',
    mute: 'volume_mute',
    channel_up: 'channel_up',
    channel_down: 'channel_down',
    play_pause: 'play',
    rewind: 'reverse',
    forward: 'forward',
  },
  samsung: {
    up: 'KEY_UP',
    down: 'KEY_DOWN',
    left: 'KEY_LEFT',
    right: 'KEY_RIGHT',
    ok: 'KEY_ENTER',
    back: 'KEY_RETURN',
    home: 'KEY_HOME',
    menu: 'KEY_MENU',
    info: 'KEY_INFO',
    volume_up: 'KEY_VOLUP',
    volume_down: 'KEY_VOLDOWN',
    mute: 'KEY_MUTE',
    channel_up: 'KEY_CHUP',
    channel_down: 'KEY_CHDOWN',
    play_pause: 'KEY_PLAY',
    rewind: 'KEY_REWIND',
    forward: 'KEY_FF',
  },
  lg_webos: {
    up: 'UP',
    down: 'DOWN',
    left: 'LEFT',
    right: 'RIGHT',
    ok: 'ENTER',
    back: 'BACK',
    home: 'HOME',
    menu: 'MENU',
    info: 'INFO',
    volume_up: 'VOLUMEUP',
    volume_down: 'VOLUMEDOWN',
    mute: 'MUTE',
    channel_up: 'CHANNELUP',
    channel_down: 'CHANNELDOWN',
    play_pause: 'PLAY',
    rewind: 'REWIND',
    forward: 'FASTFORWARD',
  },
  harmony: {
    up: 'DirectionUp',
    down: 'DirectionDown',
    left: 'DirectionLeft',
    right: 'DirectionRight',
    ok: 'Select',
    back: 'Back',
    home: 'Home',
    menu: 'Menu',
    info: 'Info',
    volume_up: 'VolumeUp',
    volume_down: 'VolumeDown',
    mute: 'Mute',
    channel_up: 'ChannelUp',
    channel_down: 'ChannelDown',
    play_pause: 'Play',
    rewind: 'Rewind',
    forward: 'FastForward',
  },
  generic: {
    up: 'up',
    down: 'down',
    left: 'left',
    right: 'right',
    ok: 'select',
    back: 'back',
    home: 'home',
    menu: 'menu',
    info: 'info',
    volume_up: 'volume_up',
    volume_down: 'volume_down',
    mute: 'mute',
    channel_up: 'channel_up',
    channel_down: 'channel_down',
    play_pause: 'play_pause',
    rewind: 'rewind',
    forward: 'fast_forward',
  },
};

/** Integration (platform) id → key table. */
const PLATFORM_SETS: Record<string, TvCommandSet> = {
  androidtv_remote: 'android_tv',
  androidtv: 'android_tv',
  apple_tv: 'apple_tv',
  roku: 'roku',
  samsungtv: 'samsung',
  webostv: 'lg_webos',
  harmony: 'harmony',
};

/** Picks the key table: an explicit choice wins, then the entity's integration, then generic. */
export function resolveCommandSet(
  requested: string | undefined,
  platform: string,
  entityId: string
): TvCommandSet {
  if (requested && requested !== 'auto' && requested in TABLES) return requested as TvCommandSet;
  const byPlatform = PLATFORM_SETS[platform];
  if (byPlatform) return byPlatform;
  // LG webOS has no remote entity: the TV is controlled through its media_player.
  if (entityId.startsWith('media_player.')) return 'lg_webos';
  return 'generic';
}

/** The integration's name for a key, or undefined when that remote has no such key. */
export function commandFor(set: TvCommandSet, key: TvKey): string | undefined {
  return TABLES[set][key];
}

export interface TvServiceCall {
  domain: string;
  service: string;
  data: Record<string, unknown>;
}

/**
 * The service call that presses `key`. Volume keys go to the media player when
 * one is linked (it reports the level and works for every brand).
 */
export function buildKeyCall(
  set: TvCommandSet,
  key: TvKey,
  entityId: string,
  mediaPlayer?: string | undefined,
  muted?: boolean | undefined
): TvServiceCall | null {
  if (mediaPlayer && (key === 'volume_up' || key === 'volume_down')) {
    return { domain: 'media_player', service: key, data: { entity_id: mediaPlayer } };
  }
  if (mediaPlayer && key === 'mute') {
    return {
      domain: 'media_player',
      service: 'volume_mute',
      data: { entity_id: mediaPlayer, is_volume_muted: !muted },
    };
  }
  const command = commandFor(set, key);
  if (!command) return null;
  if (set === 'lg_webos' && entityId.startsWith('media_player.')) {
    return { domain: 'webostv', service: 'button', data: { entity_id: entityId, button: command } };
  }
  return { domain: 'remote', service: 'send_command', data: { entity_id: entityId, command } };
}

/**
 * Opening an app or input: a media player source when it has one by that name,
 * otherwise the remote's activity (Harmony activities, Android TV app links).
 */
export function buildLaunchCall(
  target: string,
  entityId: string,
  mediaPlayer: string | undefined,
  sourceList: string[]
): TvServiceCall {
  if (mediaPlayer && sourceList.includes(target)) {
    return {
      domain: 'media_player',
      service: 'select_source',
      data: { entity_id: mediaPlayer, source: target },
    };
  }
  if (entityId.startsWith('media_player.')) {
    return {
      domain: 'media_player',
      service: 'select_source',
      data: { entity_id: entityId, source: target },
    };
  }
  return { domain: 'remote', service: 'turn_on', data: { entity_id: entityId, activity: target } };
}

/**
 * Pressing a hand-mapped entity: buttons are pressed, scripts and scenes run,
 * automations trigger, anything else toggles.
 */
export function buildEntityPressCall(entityId: string): TvServiceCall | null {
  const id = (entityId || '').trim();
  const domain = id.split('.')[0];
  if (!domain || !id.includes('.')) return null;
  const data = { entity_id: id };
  switch (domain) {
    case 'button':
    case 'input_button':
      return { domain, service: 'press', data };
    case 'script':
    case 'scene':
      return { domain, service: 'turn_on', data };
    case 'automation':
      return { domain, service: 'trigger', data };
    case 'remote':
    case 'media_player':
      return { domain, service: 'toggle', data };
    default:
      return { domain: 'homeassistant', service: 'toggle', data };
  }
}
