import { CORE_MANIFESTS } from '../../modules/module-manifest-data';
import type { SmartModuleSpec } from './smart-module-types';

const LIBRARY_ONLY_TYPES = new Set([
  'video_bg',
  'living_canvas',
  'dynamic_weather',
  'background',
  'screensaver',
  'time_machine',
  'virtual_pet',
  'badge_of_honor',
  'external_card',
  'native_card',
  'pagebreak',
  'navigation',
  'popup',
  // Needs an uploaded floor plan picture and hand-placed markers.
  'floorplan',
  'linked_row',
]);

const CONTAINER_TYPES = new Set([
  'horizontal',
  'vertical',
  'stack',
  'grid',
  'tabs',
  'accordion',
  'slider',
  'grid_layout',
  'flip_card',
  'drawer',
  'scroll_row',
  'state_switcher',
  'linked_row',
]);

const KEYWORD_OVERRIDES: Record<string, string[]> = {
  horizontal: ['beside', 'side-by-side', 'next-to', 'row'],
  vertical: ['stack', 'under', 'below', 'column'],
  grid: ['tiles', 'matrix', 'cards'],
  info: ['status', 'attribute', 'details'],
  light: ['lights', 'bulbs', 'lamp'],
  media_player: ['music', 'audio', 'speaker', 'tv'],
  status_summary: ['activity', 'history', 'timeline'],
  gauge: ['fuel', 'tank', 'meter', 'percentage'],
  bar: ['progress bar', 'percentage bar', 'progress'],
  camera: ['live feed', 'surveillance', 'security camera'],
  camera_grid: ['camera grid', 'nvr', 'multiview', 'camera wall', 'cctv grid'],
  image: ['picture', 'photo'],
  qr_code: ['qr', 'qrcode', 'wifi code'],
  dog_duty: ['dog duty', 'dog poop', 'yard camera', 'pet waste', 'dog map'],
  cleaning_zones: ['cleaning zones', 'room cleaning', 'chore map', 'housekeeping', 'clean rooms'],
  battery_fleet: ['battery fleet', 'battery prediction', 'replace batteries', 'battery forecast'],
  plant_care: ['plant care', 'water plants', 'watering schedule', 'houseplants', 'plant moisture'],
  laundry_tracker: ['laundry tracker', 'laundry', 'wash cycle', 'forgotten laundry', 'wet clothes'],
  vehicle_maintenance: ['vehicle maintenance', 'car maintenance', 'oil change', 'service interval', 'odometer'],
  vampire_power: ['vampire power', 'phantom load', 'standby power', 'idle power', 'energy waste'],
  unifi: ['unifi', 'ubiquiti', 'udm', 'network rack', 'switch ports', 'access point', 'unifi network'],
  bambu: ['bambu', 'bambu lab', 'x1c', 'p1s', 'a1', 'ams', '3d printer bambu', 'bambulab'],
  printer_3d: ['3d printer', 'octoprint', 'moonraker', 'klipper', 'prusa', 'prusalink', 'print progress'],
  floorplan: ['floorplan', 'floor plan', 'house map', 'home map', 'room map', 'picture elements'],
  rain_radar: ['rain radar', 'weather radar', 'radar', 'precipitation map', 'rain map', 'storm radar', 'rainviewer'],
  rss_feed: ['rss', 'rss feed', 'news feed', 'atom feed', 'headlines', 'news', 'blog feed', 'podcast feed'],
  irrigation: ['irrigation', 'sprinkler', 'sprinklers', 'sprinkler zones', 'garden watering', 'lawn watering', 'opensprinkler', 'rachio'],
  energy_price: ['energy price', 'electricity price', 'spot price', 'nordpool', 'nord pool', 'tibber', 'octopus agile', 'cheapest hours', 'ev charging plan', 'smart charging'],
  vehicle: ['vehicle', 'car', 'ev', 'electric car', 'tesla', 'car battery', 'car charging', 'charge limit', 'car range'],
  tv_remote: ['tv remote', 'remote control', 'remote', 'apple tv remote', 'android tv remote', 'roku remote', 'd-pad'],
  lawn_mower: ['lawn mower', 'robot mower', 'mower', 'automower', 'mowing'],
  bin_collection: ['bin collection', 'bin day', 'trash day', 'garbage day', 'waste collection', 'recycling day', 'bins'],
  scheduler: ['scheduler', 'weekly schedule', 'heating schedule', 'schedule helper', 'time schedule', 'timetable editor'],
  detection_events: ['detection events', 'frigate', 'frigate events', 'person detection', 'camera detections', 'snapshots', 'last seen'],
  assist_chat: ['assist chat', 'assist', 'voice assistant', 'chat with home assistant', 'talk to home', 'conversation'],
  daily_briefing: ['daily briefing', 'morning briefing', 'ai summary', 'daily summary', 'home summary', 'good morning'],
  anomaly_watch: ['anomaly watch', 'anomalies', 'unusual activity', 'something unusual', 'odd behavior', 'anomaly detection'],
  right_now: ['right now', 'what needs attention', 'needs attention', 'context aware', 'smart status', 'priority list'],
  family_board: ['family board', 'chore chart', 'chores', 'meal plan', 'family notes', 'fridge notes', 'kids chores'],
  calendar: ['events', 'schedule', 'agenda'],
  battery_monitor: ['battery', 'low battery', 'phone battery'],
  area_summary: ['room summary', 'room tile', 'floor plan'],
  auto_entity_list: ['auto entities', 'entity list', 'filtered list'],
  'dynamic-list': ['jinja list', 'template list'],
  slider_control: ['slider control', 'dimmer'],
  spinbox: ['stepper', 'number stepper'],
  animated_weather: ['weather animation', 'animated weather'],
  animated_forecast: ['forecast animation'],
  animated_clock: ['flip clock', 'animated clock'],
  energy_display: ['energy flow', 'sankey'],
  solar_analytics: ['solar panel', 'solar power'],
  lunar_phase: ['moon phase', 'moon', 'lunar', 'full moon', 'moonrise', 'moonset'],
  sports_score: ['sports', 'scoreboard', 'nfl', 'nba'],
  vacuum: ['robot vacuum', 'roomba'],
  text_input: ['input text', 'text helper'],
  number_input: ['input number', 'number helper'],
  boolean_input: ['input boolean', 'boolean helper'],
  select_input: ['input select', 'select helper'],
  datetime_input: ['input datetime', 'date picker'],
  slider_input: ['input slider', 'range input'],
  button_input: ['input button', 'press button'],
  counter_input: ['input counter'],
  color_input: ['color picker', 'input color'],
  update_monitor: ['pending updates', 'firmware updates', 'update list'],
  clock: ['digital clock', 'current time'],
  humidifier: ['dehumidifier', 'humidity control'],
  boiler: ['boiler', 'water heater', 'central heating', 'opentherm', 'hot water', 'dhw', 'furnace'],
  train: ['train', 'trains', 'departures', 'departure board', 'commute', 'public transport', 'transit', 'timetable', 'station', 'metro', 'tram', 'bus departures'],
  washer: ['washer', 'washing machine', 'laundry'],
  dryer: ['dryer', 'tumble dryer', 'laundry'],
  dishwasher: ['dishwasher', 'dish washer'],
  fridge: ['fridge', 'refrigerator', 'freezer'],
  range: ['range', 'oven', 'stove', 'cooktop'],
  todo_list: ['todo', 'to-do', 'shopping list', 'task list', 'checklist'],
  weather: ['current weather', 'weather forecast', 'temperature outside'],
};

const AI_FIELD_OVERRIDES: Record<string, { purpose: string; fields: string[]; example?: Record<string, unknown> }> = {
  text: {
    purpose: 'Headings, labels, short status text.',
    fields: ['text', 'font_size', 'font_weight', 'alignment'],
    example: { type: 'text', text: 'Kitchen Lights', font_size: 18, font_weight: '600' },
  },
  markdown: {
    purpose: 'Rich text only when the user explicitly asks for notes or formatted text.',
    fields: ['content'],
  },
  info: {
    purpose: 'Entity name, state, units, and attributes in rows.',
    fields: ['info_entities', 'columns', 'alignment', 'text_size', 'icon_size'],
    example: {
      type: 'info',
      info_entities: [{ entity: 'sensor.temperature', name: 'Temperature', show_state: true }],
      columns: 1,
    },
  },
  icon: {
    purpose: 'Entity-aware icons with active/inactive states and colors.',
    fields: ['icons', 'columns', 'alignment'],
  },
  button: {
    purpose: 'Action buttons for navigation, services, toggles, and scenes.',
    fields: ['label', 'icon', 'show_icon', 'tap_action', 'style'],
  },
  bar: {
    purpose: 'Horizontal progress bars for numeric sensors such as fuel level, battery, or percentage values.',
    fields: ['entity', 'name', 'percentage_min', 'percentage_max', 'show_percentage', 'bar_style', 'height'],
    example: {
      type: 'bar',
      entity: 'sensor.car_fuel_level',
      name: 'Fuel Level',
      percentage_min: 0,
      percentage_max: 100,
      show_percentage: true,
    },
  },
  gauge: {
    purpose: 'Circular or arc gauge readouts for fuel level, tank percentage, or numeric sensors.',
    fields: ['entity', 'name', 'min_value', 'max_value', 'gauge_style', 'gauge_size'],
    example: {
      type: 'gauge',
      entity: 'sensor.car_fuel_level',
      name: 'Fuel Level',
      min_value: 0,
      max_value: 100,
    },
  },
  light: {
    purpose: 'Light preset buttons with on/off/toggle, brightness, and color styling.',
    fields: ['presets', 'layout', 'columns', 'button_style'],
  },
  lock: {
    purpose: 'Lock/unlock controls with status display.',
    fields: ['entity', 'name', 'layout', 'show_state', 'show_open_button'],
  },
  cover: {
    purpose: 'Cover, garage door, shade, and blind controls.',
    fields: ['entity', 'name', 'layout', 'show_state'],
  },
  fan: {
    purpose: 'Fan speed and control UI.',
    fields: ['entity', 'name', 'layout'],
  },
  climate: {
    purpose: 'Thermostat and climate control UI.',
    fields: ['entity'],
  },
  media_player: {
    purpose: 'Media playback controls with album art and progress.',
    fields: ['entity', 'name', 'layout'],
  },
  status_summary: {
    purpose: 'Activity/status list for multiple entities.',
    fields: ['entities', 'show_icon', 'show_state', 'title'],
  },
  grid: {
    purpose: 'Display entities in a grid of tiles.',
    fields: ['entities', 'style_preset', 'columns'],
  },
  horizontal: {
    purpose: 'Place modules side-by-side, such as icon + buttons.',
    fields: ['modules', 'gap', 'gap_unit', 'alignment', 'vertical_alignment'],
  },
  vertical: {
    purpose: 'Stack modules vertically as a grouped section.',
    fields: ['modules', 'gap', 'gap_unit', 'horizontal_alignment'],
  },
  stack: {
    purpose: 'Layer modules on top of each other.',
    fields: ['modules', 'layers'],
  },
  tabs: {
    purpose: 'Organize modules into tabbed sections.',
    fields: ['sections'],
  },
  accordion: {
    purpose: 'Collapsible sections containing child modules.',
    fields: ['modules', 'title_text'],
  },
  separator: {
    purpose: 'Visual divider between sections.',
    fields: ['style', 'thickness', 'margin'],
  },
  image: {
    purpose: 'Static image from URL, path, or entity picture.',
    fields: ['image_url', 'entity', 'fit', 'tap_action'],
  },
  camera: {
    purpose: 'Live camera feed from a camera entity.',
    fields: ['entity', 'name', 'live_view'],
  },
  camera_grid: {
    purpose: 'NVR-style grid of several camera feeds in one module.',
    fields: ['tiles', 'layout', 'columns'],
  },
  calendar: {
    purpose: 'Upcoming calendar events from calendar entities.',
    fields: ['entities', 'days_to_show', 'view'],
  },
  qr_code: {
    purpose: 'QR code from text, URL, template, or entity state.',
    fields: ['content_source', 'text', 'entity'],
  },
  dog_duty: {
    purpose: 'Yard map with AI-detected dog waste markers from a camera and to-do list.',
    fields: ['camera_entity', 'todo_entity', 'lookback_hours'],
  },
  timer: {
    purpose: 'Countdown timer with optional completion action.',
    fields: ['duration', 'name', 'tap_action'],
  },
  people: {
    purpose: 'Person presence cards with avatar and location.',
    fields: ['entities', 'layout'],
  },
  toggle: {
    purpose: 'Multi-state toggle buttons with custom actions.',
    fields: ['states', 'entity'],
  },
  spinbox: {
    purpose: 'Numeric stepper for entity or helper values.',
    fields: ['entity', 'min', 'max', 'step'],
  },
  slider_control: {
    purpose: 'Slider control for lights, covers, fans, or numeric entities.',
    fields: ['entity', 'min', 'max'],
  },
  dropdown: {
    purpose: 'Dropdown selector for scenes, services, or entity options.',
    fields: ['options', 'entity'],
  },
  area_summary: {
    purpose: 'Room/area summary tile with auto-discovered entities.',
    fields: ['area', 'show_climate', 'show_lights'],
  },
  alert_center: {
    purpose: 'Prioritized alert and warning list.',
    fields: ['entities', 'max_items'],
  },
  battery_monitor: {
    purpose: 'Battery level monitor for devices and phones.',
    fields: ['entities', 'style_preset', 'low_threshold'],
  },
  animated_clock: {
    purpose: 'Animated flip clock display.',
    fields: ['format', 'show_seconds'],
  },
  animated_weather: {
    purpose: 'Animated current weather display.',
    fields: ['weather_entity'],
  },
  animated_forecast: {
    purpose: 'Animated multi-day weather forecast.',
    fields: ['weather_entity', 'days'],
  },
  graphs: {
    purpose: 'Historical charts for entity statistics.',
    fields: ['entities', 'hours_to_show'],
  },
  energy_display: {
    purpose: 'Energy flow visualization between grid, solar, battery, and home.',
    fields: ['entities', 'layout'],
  },
  solar_analytics: {
    purpose: 'Solar production and grid balance analytics.',
    fields: ['entities'],
  },
  lunar_phase: {
    purpose: 'Animated moon phase tracker with lunar data, calendar, and horizon graph.',
    fields: ['default_view', 'layout'],
    example: { type: 'lunar_phase', default_view: 'phase', layout: 'full' },
  },
  sports_score: {
    purpose: 'Live sports scores and upcoming games.',
    fields: ['team', 'league'],
  },
  vacuum: {
    purpose: 'Robot vacuum control with map and stats.',
    fields: ['entity'],
  },
  map: {
    purpose: 'Interactive map with entity markers.',
    fields: ['entities', 'default_zoom'],
  },
  auto_entity_list: {
    purpose: 'Auto-filtered entity list by domain or device class.',
    fields: ['filters', 'max_items'],
  },
  'dynamic-list': {
    purpose: 'Template-driven dynamic module list.',
    fields: ['template'],
  },
  text_input: {
    purpose: 'Text input linked to input_text helpers.',
    fields: ['entity'],
  },
  number_input: {
    purpose: 'Number input linked to input_number helpers.',
    fields: ['entity'],
  },
  boolean_input: {
    purpose: 'Toggle linked to input_boolean or switch entities.',
    fields: ['entity'],
  },
  select_input: {
    purpose: 'Select dropdown linked to input_select helpers.',
    fields: ['entity'],
  },
  datetime_input: {
    purpose: 'Date/time picker linked to input_datetime helpers.',
    fields: ['entity'],
  },
  slider_input: {
    purpose: 'Range slider linked to input_number helpers.',
    fields: ['entity'],
  },
  button_input: {
    purpose: 'Press button linked to input_button helpers.',
    fields: ['entity'],
  },
  counter_input: {
    purpose: 'Counter linked to counter helpers.',
    fields: ['entity'],
  },
  color_input: {
    purpose: 'Color picker linked to input_text or light entities.',
    fields: ['entity'],
  },
  update_monitor: {
    purpose: 'List of pending Home Assistant and device updates with install actions.',
    fields: ['show_up_to_date', 'max_items'],
  },
  clock: {
    purpose: 'Simple digital clock with optional date line.',
    fields: ['time_format', 'show_seconds', 'show_date'],
  },
  humidifier: {
    purpose: 'Humidifier and dehumidifier control with target humidity and modes.',
    fields: ['entity', 'name'],
  },
  boiler: {
    purpose: 'Animated boiler card with water temperature, flame and pipe animations, pressure, and target control.',
    fields: ['entity', 'name', 'layout'],
  },
  train: {
    purpose: 'Departure board for a train route: the next departures as status-colored train icons with times and a live countdown.',
    fields: ['departure_entities', 'name', 'layout', 'board_style', 'max_departures'],
    example: { type: 'train', departure_entities: ['sensor.commute_departure_time', 'sensor.commute_departure_time_next'], name: 'Triangeln – Trelleborg C', layout: 'standard', board_style: 'modern', max_departures: 3 },
  },
  washer: {
    purpose: 'Animated washing machine card with cycle status, remaining time, controls, and metrics.',
    fields: ['entity', 'layout', 'show_title', 'show_status', 'show_controls', 'show_metrics', 'enable_animations'],
    example: {
      type: 'washer',
      entity: 'select.washer',
      layout: 'standard',
      show_title: true,
      show_status: true,
      enable_animations: true,
    },
  },
  dryer: {
    purpose: 'Animated dryer card with cycle status, remaining time, controls, and metrics.',
    fields: ['entity', 'layout', 'show_title', 'show_status', 'show_controls', 'show_metrics', 'enable_animations'],
    example: {
      type: 'dryer',
      entity: 'select.dryer',
      layout: 'standard',
      show_title: true,
      show_status: true,
      enable_animations: true,
    },
  },
  dishwasher: {
    purpose: 'Animated dishwasher card with cycle status, remaining time, controls, and wash options.',
    fields: ['entity', 'layout', 'show_title', 'show_status', 'show_controls', 'show_metrics', 'enable_animations'],
    example: {
      type: 'dishwasher',
      entity: 'select.dishwasher',
      layout: 'standard',
      show_title: true,
      show_status: true,
      enable_animations: true,
    },
  },
  fridge: {
    purpose: 'Refrigerator card with fridge/freezer temperatures, setpoints, door alerts, and feature switches.',
    fields: ['entity', 'layout', 'show_title', 'show_status', 'show_temperatures', 'show_metrics', 'enable_animations'],
    example: {
      type: 'fridge',
      entity: 'sensor.refrigerator_fridge_temperature',
      layout: 'standard',
      show_title: true,
      show_status: true,
      enable_animations: true,
    },
  },
  range: {
    purpose: 'Kitchen range/oven card with cooktop burner indicators, oven status, temperature and set point, and light control.',
    fields: ['entity', 'layout', 'show_title', 'show_status', 'show_temperatures', 'show_cooktop', 'show_controls', 'enable_animations'],
    example: {
      type: 'range',
      entity: 'sensor.range_oven_machine_state',
      layout: 'standard',
      show_title: true,
      show_status: true,
      enable_animations: true,
    },
  },
  todo_list: {
    purpose: 'Interactive to-do or shopping list backed by todo entities.',
    fields: ['entity', 'show_completed', 'max_items'],
  },
  weather: {
    purpose: 'Current weather conditions and a simple daily or hourly forecast.',
    fields: ['weather_entity', 'forecast_type', 'forecast_count'],
    example: { type: 'weather', weather_entity: 'weather.home', forecast_type: 'daily', forecast_count: 5 },
  },
  cleaning_zones: {
    purpose:
      'Floorplan with tappable room regions that track how long since each room was cleaned. Zones and their geometry are drawn by the user in the editor, so only the storage list and display options can be set from a prompt.',
    fields: ['todo_entity', 'view_mode', 'default_interval_days', 'staleness_style'],
    example: { type: 'cleaning_zones', todo_entity: 'todo.cleaning', view_mode: 'both', default_interval_days: 7 },
  },
  battery_fleet: {
    purpose:
      'Auto-discovers every battery entity and ranks them by urgency, using recorder history to estimate drain rate and predict replacement dates. Needs no entity configuration.',
    fields: ['discovery_mode', 'history_days', 'layout', 'sort_mode', 'low_threshold'],
    example: { type: 'battery_fleet', discovery_mode: 'auto', history_days: 14, layout: 'table', sort_mode: 'urgency' },
  },
  plant_care: {
    purpose:
      'Watering and fertilizing schedules for houseplants, with optional per-plant moisture sensors. Individual plants are added by the user in the editor.',
    fields: ['todo_entity', 'layout', 'default_water_interval_days', 'moisture_source'],
    example: { type: 'plant_care', todo_entity: 'todo.plants', layout: 'grid', default_water_interval_days: 7 },
  },
  laundry_tracker: {
    purpose:
      'Detects washer and dryer cycles from power sensors and warns when a finished load is left sitting. Appliances and their wattage thresholds are configured by the user in the editor.',
    fields: ['history_days', 'layout', 'energy_rate', 'show_idle_alert'],
    example: { type: 'laundry_tracker', history_days: 7, layout: 'stack', show_idle_alert: true },
  },
  vehicle_maintenance: {
    purpose:
      'Tracks vehicle service intervals by odometer distance or elapsed time, whichever comes first, with a cost-tracked service log.',
    fields: ['vehicle_name', 'odometer_entity', 'distance_unit', 'layout', 'todo_entity'],
    example: { type: 'vehicle_maintenance', vehicle_name: 'Model 3', odometer_entity: 'sensor.model_3_odometer', distance_unit: 'mi', layout: 'hero' },
  },
  vampire_power: {
    purpose:
      'Analyzes recorder history for every power sensor to find always-on standby loads and ranks them by annual cost. Needs no entity configuration.',
    fields: ['discovery_mode', 'history_days', 'energy_rate', 'cost_period', 'layout'],
    example: { type: 'vampire_power', discovery_mode: 'auto', history_days: 7, energy_rate: 0.15, cost_period: 'year' },
  },
  unifi: {
    purpose:
      'Auto-discovers Ubiquiti UniFi network gear and renders a virtual rack, port panel, topology map, clients, or WAN health view with live LEDs and traffic.',
    fields: ['view', 'rack_style', 'animation_intensity', 'topology_layout', 'show_advanced'],
    example: { type: 'unifi', view: 'rack', rack_style: 'dark', animation_intensity: 'full' },
  },
  bambu: {
    purpose:
      'Auto-discovers Bambu Lab printers via ha-bambulab and renders printer, dashboard, camera, farm, or compact views with AMS, temps, fans, and print controls.',
    fields: ['view', 'style', 'animation_intensity', 'show_ams', 'show_controls', 'show_temps'],
    example: { type: 'bambu', view: 'printer', style: 'dark', animation_intensity: 'full' },
  },
  printer_3d: {
    purpose:
      'Generic 3D printer card with manual entity mapping (or OctoPrint / Moonraker / PrusaLink auto-fill) for temps, progress, camera, and controls.',
    fields: [
      'layout',
      'style',
      'status_entity',
      'progress_entity',
      'nozzle_temp_entity',
      'bed_temp_entity',
    ],
    example: {
      type: 'printer_3d',
      layout: 'standard',
      style: 'dark',
      status_entity: 'sensor.printer_status',
      progress_entity: 'sensor.printer_progress',
    },
  },
  irrigation: {
    purpose:
      'Sprinkler / irrigation control for any integration: one row per zone (switch or valve) with run/stop, run time, and remaining time. Optional master valve, rain delay, rain sensor, next run, flow, water used, and per-zone soil moisture.',
    fields: ['zones', 'default_duration_minutes', 'layout', 'title', 'rain_delay_entity', 'master_entity'],
    example: {
      type: 'irrigation',
      zones: [
        { id: 'zone_front', entity: 'switch.front_lawn_sprinkler' },
        { id: 'zone_back', entity: 'switch.back_yard_sprinkler' },
      ],
      default_duration_minutes: 10,
      layout: 'full',
    },
  },
  rss_feed: {
    purpose:
      'Latest headlines from one or more RSS, Atom or JSON Feed URLs, merged newest first, with optional images, summaries, keyword filters and list / compact / cards layouts. Needs no entities.',
    fields: ['feeds', 'max_items', 'layout', 'title', 'show_image', 'show_summary', 'include_keywords'],
    example: {
      type: 'rss_feed',
      feeds: ['https://example.com/feed.xml'],
      max_items: 6,
      layout: 'list',
    },
  },
  rain_radar: {
    purpose:
      'Animated rain radar loop (RainViewer) over a map centered on the Home Assistant home location. Works with no entities; markers for people or zones are optional.',
    fields: ['title', 'zoom', 'map_style', 'marker_entities', 'show_forecast'],
    example: {
      type: 'rain_radar',
      title: 'Rain near home',
      zoom: 7,
      map_style: 'auto',
      marker_entities: ['person.example'],
    },
  },
  floorplan: {
    purpose:
      'A picture of the home (floor plan) with entity markers placed by x/y percent, light glow, and optional room zones that fill with color while their entity is on. Needs an uploaded image.',
    fields: ['image', 'markers', 'zones', 'show_names', 'show_states', 'glow_lights'],
    example: {
      type: 'floorplan',
      image: '/local/floorplan.png',
      markers: [
        { id: 'm_lamp', entity: 'light.example_lamp', x: 30, y: 40 },
        { id: 'm_door', entity: 'binary_sensor.example_door', x: 70, y: 85 },
      ],
      zones: [],
    },
  },
  vehicle: {
    purpose: 'Car or EV status: battery or fuel, range, charging with a charge-limit slider, lock, climate and location. Picking the battery sensor fills the other car entities from the same device.',
    fields: ['battery_entity', 'range_entity', 'charging_entity', 'charge_limit_entity', 'lock_entity', 'climate_entity', 'name', 'layout'],
    example: { type: 'vehicle', battery_entity: 'sensor.model_y_battery', name: 'Model Y' },
  },
  tv_remote: {
    purpose: 'TV remote with d-pad, back/home, volume, channels, inputs and app shortcuts for a remote.* entity (Android TV, Apple TV, Roku, Samsung, Harmony) or an LG webOS media_player. Any button can instead press a button/script entity or run an action (buttons map), or be hidden.',
    fields: ['entity', 'media_player_entity', 'dpad_style', 'layout', 'buttons'],
    example: { type: 'tv_remote', entity: 'remote.living_room_tv', media_player_entity: 'media_player.living_room_tv' },
  },
  lawn_mower: {
    purpose: 'Robot lawn mower status and start / pause / dock controls with battery and blade stats.',
    fields: ['entity', 'battery_entity'],
    example: { type: 'lawn_mower', entity: 'lawn_mower.automower' },
  },
  bin_collection: {
    purpose: 'Which bin goes out next, with days to go, from Waste Collection Schedule sensors, day-count or date sensors, or calendar events.',
    fields: ['bins', 'layout'],
    example: { type: 'bin_collection', bins: [{ entity: 'sensor.recycling' }, { entity: 'sensor.general_waste' }], layout: 'tiles' },
  },
  scheduler: {
    purpose: 'Week timeline of Home Assistant Schedule helpers (schedule.*) that can be edited in place.',
    fields: ['entities', 'allow_edit'],
    example: { type: 'scheduler', entities: ['schedule.heating'] },
  },
  detection_events: {
    purpose: 'Latest person / car / animal / package detections with snapshots and clips, from Frigate or from detection sensors. Works without configuration.',
    fields: ['source', 'labels', 'max_events', 'layout'],
    example: { type: 'detection_events', source: 'auto', max_events: 6, layout: 'grid' },
  },
  assist_chat: {
    purpose: 'Chat with Home Assistant Assist by typing or speaking, with quick prompt chips. Needs no entities.',
    fields: ['agent_entity', 'suggestions', 'layout'],
    example: { type: 'assist_chat', suggestions: ['Turn off all lights', 'Is the garage open?'] },
  },
  daily_briefing: {
    purpose: 'An AI-written morning / evening summary of the home: calendar, weather and anything that needs attention. Uses an AI Task or conversation agent and falls back to a plain summary.',
    fields: ['ai_entity', 'weather_entity', 'calendar_entities'],
    example: { type: 'daily_briefing', weather_entity: 'weather.home' },
  },
  anomaly_watch: {
    purpose: 'Learns normal behaviour from history and lists what is unusual right now (power spikes, doors open too long). Automatic by default; optionally a fixed list of sensors.',
    fields: ['entities', 'sensitivity', 'learning_days', 'max_items'],
    example: { type: 'anomaly_watch', sensitivity: 'medium' },
  },
  right_now: {
    purpose: 'Self-arranging list of what matters in the home at this moment (leaks, open garage at night, unlocked doors, timers, appliances finishing...), most urgent first, with one-tap fixes. Needs no entities.',
    fields: ['max_items', 'layout'],
    example: { type: 'right_now', max_items: 5, layout: 'cards' },
  },
  family_board: {
    purpose: 'Family notes, chores with points and a weekly leaderboard, and a meal plan, saved in a to-do list.',
    fields: ['todo_entity', 'people', 'default_section'],
    example: { type: 'family_board', todo_entity: 'todo.family_board' },
  },
  energy_price: {
    purpose:
      'Electricity price curve for today and tomorrow from Nord Pool, Tibber, Octopus, ENTSO-e, Energi Data Service, Amber or a generic price sensor (format auto-detected), with the current price level, the cheapest window to run an appliance, and an optional EV charge plan.',
    fields: ['price_entity', 'window_hours', 'window_label', 'ev_enabled', 'ev_soc_entity', 'ev_departure_time'],
    example: { type: 'energy_price', price_entity: 'sensor.nordpool_kwh_se3_sek_3_10_025', window_hours: 3 },
  },
};

const ENTITY_DOMAIN_OVERRIDES: Record<string, string[]> = {
  info: ['*'],
  icon: ['*'],
  status_summary: ['*'],
  grid: ['*'],
  bar: ['sensor'],
  gauge: ['sensor'],
  light: ['light'],
  lock: ['lock'],
  cover: ['cover'],
  fan: ['fan'],
  climate: ['climate'],
  media_player: ['media_player'],
  camera: ['camera'],
  camera_grid: ['camera'],
  image: ['camera', '*'],
  vacuum: ['vacuum'],
  people: ['person', 'device_tracker'],
  calendar: ['calendar'],
  text_input: ['input_text'],
  number_input: ['input_number'],
  boolean_input: ['input_boolean', 'switch'],
  select_input: ['input_select'],
  datetime_input: ['input_datetime'],
  slider_input: ['input_number'],
  button_input: ['input_button'],
  counter_input: ['counter'],
  color_input: ['input_text', 'light'],
  battery_monitor: ['sensor', 'binary_sensor'],
  spinbox: ['number', 'input_number'],
  slider_control: ['light', 'cover', 'fan', 'number', 'input_number'],
  dropdown: ['input_select', 'select'],
  toggle: ['*'],
  timer: ['*'],
  map: ['device_tracker', 'person'],
  auto_entity_list: ['*'],
  'dynamic-list': ['*'],
  area_summary: ['*'],
  alert_center: ['*'],
  graphs: ['sensor'],
  energy_display: ['sensor'],
  solar_analytics: ['sensor'],
  lunar_phase: ['*'],
  sports_score: ['*'],
  qr_code: ['*'],
  dog_duty: ['camera', 'todo'],
  cleaning_zones: ['todo'],
  battery_fleet: ['sensor', 'binary_sensor'],
  plant_care: ['todo', 'sensor'],
  laundry_tracker: ['sensor', 'binary_sensor'],
  vehicle_maintenance: ['sensor', 'input_number', 'todo'],
  vampire_power: ['sensor'],
  unifi: ['sensor', 'switch', 'button', 'device_tracker', 'light', 'update'],
  bambu: ['sensor', 'binary_sensor', 'button', 'fan', 'light', 'number', 'select', 'camera', 'image'],
  printer_3d: ['sensor', 'binary_sensor', 'button', 'switch', 'light', 'fan', 'camera', 'image', 'script'],
  irrigation: ['switch', 'valve', 'binary_sensor', 'sensor', 'number', 'select', 'script'],
  energy_price: ['sensor', 'event'],
  vehicle: ['sensor', 'number', 'input_number'],
  tv_remote: ['remote', 'media_player'],
  lawn_mower: ['lawn_mower'],
  bin_collection: ['sensor', 'calendar', 'input_datetime'],
  scheduler: ['schedule'],
  detection_events: ['*'],
  assist_chat: ['*'],
  daily_briefing: ['*'],
  anomaly_watch: ['*'],
  right_now: ['*'],
  family_board: ['todo'],

  animated_weather: ['weather'],
  animated_forecast: ['weather'],
  animated_clock: ['*'],
  update_monitor: ['update'],
  clock: ['*'],
  humidifier: ['humidifier'],
  boiler: ['water_heater', 'climate', 'sensor'],
  train: ['sensor'],
  washer: ['select', 'input_select', 'sensor', 'switch', 'binary_sensor', 'number'],
  dryer: ['select', 'input_select', 'sensor', 'switch', 'binary_sensor', 'number'],
  dishwasher: ['select', 'input_select', 'sensor', 'switch', 'binary_sensor', 'number'],
  fridge: ['sensor', 'binary_sensor', 'number', 'switch', 'select', 'input_select'],
  range: ['sensor', 'binary_sensor', 'select', 'input_select', 'light', 'button', 'switch', 'number'],
  todo_list: ['todo'],
  weather: ['weather'],
  separator: ['*'],
  text: ['*'],
  markdown: ['*'],
  horizontal: ['*'],
  vertical: ['*'],
  stack: ['*'],
  tabs: ['*'],
  accordion: ['*'],
  slider: ['*'],
  grid_layout: ['*'],
  flip_card: ['*'],
  drawer: ['*'],
  scroll_row: ['*'],
  state_switcher: ['*'],
};

const DEVICE_CLASS_OVERRIDES: Record<string, string[]> = {
  bar: ['battery', 'fuel', 'moisture', 'humidity'],
  gauge: ['battery', 'fuel'],
  battery_monitor: ['battery'],
  battery_fleet: ['battery'],
  vampire_power: ['power'],
  laundry_tracker: ['power'],
};

const UNIT_HINT_OVERRIDES: Record<string, string[]> = {
  bar: ['%'],
  gauge: ['%'],
};

function normalizeKeyword(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function extractKeywordTokens(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .split(/[^a-z0-9]+/)
    .map(part => part.trim())
    .filter(part => part.length >= 3);
}

function buildPromptAliases(type: string, manifestTags: string[] = []): string[] {
  const set = new Set<string>();
  const add = (value: string): void => {
    const normalized = normalizeKeyword(value);
    if (!normalized || normalized.length < 2) return;
    set.add(normalized);
    extractKeywordTokens(value).forEach(token => set.add(token));
  };

  add(type);
  add(type.replace(/_/g, ' '));
  manifestTags.forEach(add);
  (KEYWORD_OVERRIDES[type] || []).forEach(add);

  return Array.from(set).sort();
}

function buildPromptPhrases(type: string): RegExp[] {
  const phrases: RegExp[] = [];
  const escaped = type.replace(/_/g, '[ _]');
  phrases.push(new RegExp(`\\b${escaped}\\b`, 'i'));
  (KEYWORD_OVERRIDES[type] || []).forEach(alias => {
    const pattern = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    phrases.push(new RegExp(`\\b${pattern}\\b`, 'i'));
  });
  return phrases;
}

function manifestCategory(type: string): SmartModuleSpec['category'] {
  const manifest = CORE_MANIFESTS.find(item => item.type === type);
  const category = manifest?.category || 'data';
  if (category === 'layout') return 'layout';
  if (category === 'input') return 'input';
  if (category === 'media') return 'media';
  if (category === 'interactive') return 'control';
  if (category === 'content') return 'content';
  return 'data';
}

function buildSpecForType(type: string): SmartModuleSpec {
  const manifest = CORE_MANIFESTS.find(item => item.type === type);
  const tags = manifest?.tags || [];
  const aiOverride = AI_FIELD_OVERRIDES[type];
  const isPro = tags.includes('pro');
  const isSmartComposable = !LIBRARY_ONLY_TYPES.has(type);
  const entityDomains = ENTITY_DOMAIN_OVERRIDES[type] || ['*'];

  return {
    type,
    title: manifest?.title || type,
    category: manifestCategory(type),
    tier: isPro ? 'pro' : 'free',
    isContainer: CONTAINER_TYPES.has(type),
    isSmartComposable,
    entityDomains,
    ...(DEVICE_CLASS_OVERRIDES[type] ? { deviceClasses: DEVICE_CLASS_OVERRIDES[type] } : {}),
    ...(UNIT_HINT_OVERRIDES[type] ? { unitHints: UNIT_HINT_OVERRIDES[type] } : {}),
    promptAliases: buildPromptAliases(type, tags),
    promptPhrases: buildPromptPhrases(type),
    aiFields: aiOverride?.fields || ['entity'],
    ...(aiOverride?.example ? { aiExample: aiOverride.example } : {}),
    aiPurpose: aiOverride?.purpose || manifest?.description || `${manifest?.title || type} module`,
    ...(isPro && type === 'climate' ? { proDowngradeType: 'info' } : {}),
    ...(isPro && type === 'animated_clock' ? { proDowngradeType: 'clock' } : {}),
    ...(isPro &&
    (type === 'animated_weather' || type === 'animated_forecast' || type === 'dynamic_weather')
      ? { proDowngradeType: 'weather' }
      : {}),
  };
}

/** Metadata specs for every manifest module plus library-only entries. */
export const SMART_MODULE_SPEC_DEFINITIONS: SmartModuleSpec[] = CORE_MANIFESTS.map(manifest =>
  buildSpecForType(manifest.type)
);

export const SMART_LIBRARY_ONLY_TYPES = LIBRARY_ONLY_TYPES;
export const SMART_CONTAINER_TYPE_SET = CONTAINER_TYPES;

export function getManifestTypesMissingRegistry(): string[] {
  const registered = new Set(SMART_MODULE_SPEC_DEFINITIONS.map(spec => spec.type));
  return CORE_MANIFESTS.filter(manifest => !registered.has(manifest.type)).map(manifest => manifest.type);
}
