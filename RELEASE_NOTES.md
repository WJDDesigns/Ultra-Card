# 🎉 Ultra Card - The Ultimate Home Assistant Card Experience

## Version 3.14.7

Stable 3.14.7 brings all twelve 3.14.7 betas together, and it's the biggest release Ultra Card has had. The headline is UC Studio, a full-page editor for your whole dashboard that now shows up for everyone, not just beta testers. On top of that you get 11 new modules (including Vehicle with an Ultra Vehicle Card importer), a Floorplan that turns into a 3D room planner, light and dark versions of every theme with a Material refresh and three new looks, a much better FreeSpace editor, a simpler Add Module, a phone-friendly card editor, and a long list of fixes. Thanks to everyone who tested the betas, and especially to larrysansan, giumatt, Steve Markus, Rustam751 and everyone on Discord who sent in ideas and bug reports.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing a lot of files in that folder after updating is normal.

**Update Ultra Card Connect to 1.15.0 too, then restart Home Assistant.** UC Studio lives in Connect, and 1.15.0 is the version that shows it with the stable card. It also brings the Hub up to this version.

### 🚀 New Features

- **UC Studio** - A new UC Studio entry in your sidebar opens a full-page editor for your dashboards. See the whole view on a canvas, click any card or module to edit it on the side, add modules straight into a card, and rearrange everything from Layers or the card map, which shows a card's rows and columns so you can drag modules, columns and rows around. Preview on phone, tablet and desktop, create, rename and remove dashboards, copy one of Home Assistant's automatic dashboards into one you can edit, switch a page's layout, and give cards Size and Visibility like Home Assistant's own editor. It has keyboard shortcuts, undo and redo, restore points saved in Home Assistant so they follow you to every device, and it's translated into every language Ultra Card supports
- **11 new modules** - Vehicle, TV Remote, Lawn Mower (Pro), Bin Collection, Scheduler (Pro), Detection Events (Pro), Assist Chat, Daily Briefing (Pro), Anomaly Watch (Pro), Right Now (Pro) and Family Board (Pro)
- **Vehicle brings over Ultra Vehicle Card** - Battery or fuel, range, charging with a draggable charge limit, lock, climate, location and doors, with pictures that change with the car's state, extra bars, status icons and info chips. Paste an Ultra Vehicle Card's YAML and it comes straight over
- **TV Remote, your way** - A D-pad remote for the common TV platforms where every button can press any entity, run an action or be hidden, with a few layouts to pick from, so it works with pretty much any TV, projector or IR blaster
- **Floorplan room planner** - Raise your room zones into a 3D house you can turn and zoom (Pro), then furnish it with 23 kinds of objects linked to your devices: lights glow in their colour, fans spin, doors swing and blinds drop. Pick real-looking floors and walls, draw rooms right on the preview, and use multiple floors, a measuring tool, a temperature heatmap, motion pulses, people in their rooms and real sunlight
- **Light and dark for every theme** - Every built-in theme now follows Home Assistant's light and dark mode. Material moves to Google's newest Material 3 Expressive look, there are new Fluent and Doom themes, and Metallic finally looks like real spun metal
- **Light & glass for Liquid Glass** - One set of glass settings for every card in the Hub under Themes, with a light that can follow the sun, the pointer or your phone's tilt (Pro). Glass now stays clear unless you pick a tint colour
- **A much better FreeSpace editor** - Copy, paste and duplicate cards, a Layers list, zoom, a hand tool, select several cards on touch screens, copy a layout to another screen size, spacing guides, canvas settings and your view's wallpaper behind the editor
- **One tile per module family** - Related modules share one tile in Add Module with a Style switcher, so you can change style any time and keep your settings. Popup takes over from Drawer, and your saved Drawers turn into Popups automatically
- **Automatic device sections in the Custom YAML Card** - Paste the YAML of one of Home Assistant's automatic device sections and you get the same heading, badges and tiles, kept up to date
- **Light presets for whole rooms** - A Light preset can target an area or a label, and new lights added there are picked up automatically
- **Camera name on a 3×3 grid and Calendar popup animations** - Pick where a camera's name sits from a grid, and choose how the Calendar's day popup opens. Thanks to larrysansan for both ideas
- **Tabs glide and a new Lawn Mower graphic** - The active tab slides to the new one in every style, and the mower gets a detailed animated drawing

### 🔧 Improvements

- **The card editor on phones** - The "..." menu slides up from the bottom with big buttons, every module has a red delete button, menus open upward when there's no room, and Add Module opens almost full screen
- **Simpler Add Module and Design tab** - Add Module is down to three tabs and searches Standard and Pro together, and the Design tab shows the basics first with the rest under More styling
- **A smoother first run** - Getting Started skips steps you've done, new modules pick a matching device instead of starting empty, and presets on a new card replace the starter card
- **Easier to read everywhere** - Faint text fixed across every module and theme, rounded corners inside rounded cards, and long translated labels turn into dropdowns when they don't fit
- **Navigation matches your theme** - The default Navigation bar uses your card theme's colours and font
- **Translations** - Italian is about 98% done thanks to giumatt, German got several big updates from larrysansan, and everything new is translated into every language
- **Clearer names** - Slider is now Carousel, Slider Control is Slider, Slider Input is Helper Slider and Grid is Entity Grid. Old names still show up in search
- **Gentler Pro snapshot checks** - Snapshot settings are reused for 6 hours, and a failed check backs off instead of retrying every minute

### 🐛 Bug Fixes

- **Navigation stopped updating on Home Assistant 2027.1** - A Navigation bar using JS templates kept its old colours, badges or visibility until you reloaded, because of a change in how Home Assistant 2027.1 hands out states. Thanks to Rustam751 for the fix
- **Show Units turned off still showed units** - Units written with no space, like `25%`, are hidden again. Thanks to doctrdre for reporting
- **Update entity pictures broken** - Integration logos and add-on icons load again on Home Assistant 2026.11 and newer. Thanks to Knucklehead Smiff for reporting
- **Editor fields jumped back while typing** - Text and colour fields keep exactly what you type
- **Editor toggles sat above their titles** - Switches line up with their labels again. Thanks to larrysansan for reporting
- **FreeSpace view settings were empty** - On Home Assistant 2026.12 the FreeSpace settings in the view dialog are back, and the toolbar no longer slides over Home Assistant's tabs
- **Image uploads** - SVG and WebP uploads (like floor plans) work and go to your Home Assistant media folder
- **Custom YAML Card from the Cards tab** - It no longer shows "Card not loaded" when added from the Cards tab
- **Smaller fixes** - Popup side panels run the full height of the screen, Liquid Glass blur actually shows, slider tracks are back, no more box inside a box on themed cards, Add Module from Getting Started works, new Gauges don't grab a date sensor, and the Vehicle picture shows

### 🧰 Under the Hood

- The text editor, build tools and other libraries are on their latest versions

## Version 3.14.7-beta12

A small beta to close out the year. Home Assistant can now add a device to a dashboard straight from its device page, which makes an automatic section that keeps itself up to date. Those sections didn't show up when you pasted them into a Custom YAML Card, and now they do. This is a pre-release for testing, so let me know on GitHub or Discord if anything looks off.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **Automatic device sections in the Custom YAML Card** - Paste the YAML of one of Home Assistant's automatic device sections (the one with `strategy: type: device`) and you get the same heading, battery badge and tiles Home Assistant shows. It updates when you rename the device or add entities, and the section's list, area heading and category options carry over

### 🐛 Bug Fixes

- **Custom YAML Card from the Cards tab** - Adding it from the Cards tab saved it with a made-up card type, so it showed "Card not loaded: custom:custom-yaml-card" until you pasted a full card. It now starts as an empty YAML card, and existing ones show the paste prompt again
- **Dependency updates** - The text editor and a few build tools are on their latest versions

## Version 3.14.7-beta11

A small UC Studio beta. Cards with more than one module used to send you back to the old builder to arrange rows and columns. Studio now has its own card map for that, so you can see and shape a card's rows and columns without leaving it. UC Studio is still a preview and only shows up when you run a beta of the card. This is a pre-release for testing, so let me know on GitHub or Discord if anything looks off.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

**Ultra Card Connect 1.14.2** is out alongside this beta. The UC Studio page lives in Connect, so update it to get the card map, then restart Home Assistant.

### 🚀 New Features

- **Card map in UC Studio** - Select a card with several modules and the settings panel shows its rows and columns as a small map, with every module in its place. Tap a module to edit it, or use the plus buttons to add a row, a column or a module right where you want it
- **Drag to rearrange** - Drag a module into another column, drag a column left or right by its header, and drag a row up or down
- **Row and column settings in Studio** - Tap a row or a column to open its own Settings, Design, Actions and Logic, with buttons to move, duplicate or remove it, and pick a row's column widths from thumbnails
- **Rows and columns on the canvas and in Layers** - The row or column you pick is outlined on the card itself, and Layers lists each card's rows and columns

### 🔧 Improvements

- **No more old builder in Studio** - The "Arrange rows and columns" link that opened the old builder is gone, since the card map covers it

## Version 3.14.7-beta10

This beta is all about UC Studio. After a day of living in the first preview I reworked how it is laid out, so the canvas gets more room and each area is easier to tell apart, and I filled a lot of the gaps between Studio and Home Assistant's own editor. UC Studio is still a preview and only shows up when you run a beta of the card. This is a pre-release for testing, so let me know on GitHub or Discord if anything looks off.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

**Ultra Card Connect 1.14.1** is out alongside this beta. The UC Studio page lives in Connect, so update it to get the new layout, then restart Home Assistant.

### 🚀 New Features

- **A new layout for UC Studio** - The left rail is gone. Add, undo and redo, history, screen size, canvas tools, background and settings now sit in one tool strip under a calmer top bar, grouped and labelled, so the canvas gets the full width
- **Create and manage dashboards** - Make a new dashboard, rename or remove one, and copy one of Home Assistant's automatic dashboards into a dashboard you can edit, all from Studio
- **Page layout picker** - Choose how a page is laid out and switch between Home Assistant's layouts and FreeSpace
- **Size and Visibility for cards** - Cards on Sections pages get Size and Visibility tabs like in Home Assistant's editor, and sections get their own visibility rules
- **Keyboard shortcuts** - Copy, paste, duplicate and Tab between cards, with a shortcuts list you can open any time
- **UC Studio in your language** - Studio's text is now translated into every language Ultra Card supports

### 🔧 Improvements

- **Layers stands apart** - Layers sits in its own tinted tray above the settings, with a clear handle to fold or resize it
- **Easier settings tabs** - Content, Design, Actions, Logic and Layout are a pill bar with a solid active tab, and the settings title bar uses your primary colour so you always know what you are editing
- **Faster edits** - Adding, moving or removing a card redraws only the section it touches instead of the whole page, and the first click on a card loads less
- **Better on phones and tablets** - The canvas fits a phone screen, buttons are big enough to tap, and the settings tabs fit on a tablet
- **Restore points follow you** - Restore points are saved in Home Assistant instead of the browser, so they are there on every device
- **Update notice** - Studio tells you when the card and Connect are out of step, so you know to update or refresh
- **Find modules faster** - The search box sits above the module list in Add

### 🐛 Bug Fixes

- **Layers rows jumped on hover** - A row inside a card grew taller when you hovered over it. Rows keep their height now
- **Arrow keys in Studio** - Arrow keys nudge the card you picked again, also after you click a settings tab
- **Undo took two presses** - Undo after adding a module or taking one out on a FreeSpace page is one step again
- **Black colour swatch** - An unset colour in the look for several cards no longer shows as black
- **Messages over the phone sheet** - On phones, messages show at the top instead of covering the bottom sheet

## Version 3.14.7-beta9

This one is big. It brings the first preview of UC Studio, a full-page editor for your whole dashboard, turns the Floorplan module into a real room planner, makes Ultra Card a lot friendlier the first time you open it, and changes Liquid Glass so it stays clear unless you ask for a tint. This is a pre-release for testing, so let me know on GitHub or Discord if anything looks off.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

**Ultra Card Connect 1.14.0** is out alongside this beta. You need it for UC Studio to show up in your sidebar, and it also saves your Liquid Glass tint colour for every device. Restart Home Assistant after updating.

### 🚀 New Features

- **UC Studio (preview)** - A new UC Studio entry in your sidebar opens a full-page editor for your dashboards. See your whole view on a canvas, click any card or module to edit it on the side, add modules straight into a card, rearrange everything from the Layers panel, and preview on phone, tablet and desktop. This is an early preview, so the text is English only for now and a few rough edges are still being sanded down. Please tell me what you think
- **Floorplan room planner** - Furnish your 3D house with 23 kinds of objects, from lamps, TVs and fans to sofas, beds and plants. Link them to your devices and they come alive: lights glow in their colour, fans spin, doors swing and blinds drop. Drag them around in the editor and they snap to the walls
- **Floors and walls that look real** - Pick wood, tile, concrete and more for floors and walls, for the whole house or room by room
- **More Floorplan tools** - Pinch to zoom the plan, multiple floors with a switcher, a measuring tool, drawn walls with doors, a room heatmap from your temperature sensors, motion pulses, people shown in their room, real sunlight from the sun's position, and Undo in the editor
- **Liquid Glass tint colour** - Pick your own tint colour and strength in the Hub under Themes, or leave it clear

### 🔧 Improvements

- **Clear glass by default** - Liquid Glass no longer adds a blue-pink tint on its own. It stays clear unless a tint entity or your own tint colour says otherwise
- **Markers stay out of the way in 3D** - A marker hides when a 3D object already shows the same device, so icons don't float over your lamps and TVs. You can turn this off
- **A smoother first run** - Getting Started skips steps you've already done, new modules pick a matching device from your home instead of starting empty, and a preset on a brand new card replaces the starter card instead of stacking under it
- **Tidier editor** - The toolbar is now a Presets button and one More menu, Add Module searches Standard and PRO together with real modules first, and the Text module opens on your text instead of size controls
- **Light Control starts simple** - A new Light Control is a plain on/off button named after your light
- **Translations** - All the new settings are translated into every language

### 🐛 Bug Fixes

- **Add Module from Getting Started** - Picking a module there did nothing. It now adds it to your card
- **Gauge picked a date sensor** - New Gauges no longer grab a timestamp sensor and show the year as the value

## Version 3.14.7-beta8

This beta is mostly about how things look. Every theme now has a light and a dark version that follows Home Assistant, Material got a refresh, there are two new themes, and Metallic finally looks like real metal. I also snuck in a few things you asked for, like more control over the TV Remote and Light presets that work with whole rooms. This is a pre-release for testing, so let me know on GitHub or Discord if anything looks off.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

**Ultra Card Connect 1.13.1** is out alongside this beta. Update it to get the new Metallic light settings in the Hub.

### 🚀 New Features

- **Light and dark for every theme** - All the built-in themes now switch between light and dark with Home Assistant, and text stays easy to read in both. Neumorphic Light and Dark are now just one Neumorphic theme (your existing cards keep working)
- **Material refresh** - Material now uses Google's newest Material 3 Expressive look, with rounder shapes, bolder buttons and bouncier motion
- **New Fluent theme** - The clean look from Microsoft's apps
- **New Doom theme** - Iron cards with gold corners over a stone hall, with a bright daytime hall in light mode
- **Metallic looks like real metal** - Spun aluminium with fine rings and a shine that faces the light. You can set where the light comes from in the Hub under Themes, or have it follow the sun
- **TV Remote, your way** - Every button can now press any entity, run an action or be hidden, so it works with pretty much any TV, projector or IR blaster. There are also two new layouts and an optional rewind and fast forward row
- **Light presets for whole rooms** - A Light preset can now target an area or a label, and new lights you add there are picked up automatically

### 🔧 Improvements

- **Navigation matches your theme** - The default Navigation bar now uses your card theme's colours and font
- **Easier to read everywhere** - I went through every module and fixed text that was too faint on some themes. Colours you pick yourself are left alone
- **Theme polish** - Green Terminal's light mode loses its stripes, Wood knots look more real, the Doom background has a softer blur, and Battery Fleet no longer runs to the edge of the card
- **Doom on phones** - Phones get a tall version of the Doom background, so it no longer looks stretched
- **Light settings only where they matter** - The Hub only shows the glass or metal light settings when you're actually using Liquid Glass or Metallic
- **Long labels fit** - Option buttons in the editor turn into a dropdown when the words don't fit, so translated labels don't overlap anymore
- **Translations** - All the new settings are translated into every language, with clearer German wording in a few spots

## Version 3.14.7-beta7

The seventh 3.14.7 beta brings global Light & glass settings for the Liquid Glass theme (with a dark mode that follows Home Assistant), a 3D view for the Floorplan module, room editing right on the Floorplan preview, tabs that glide, and a big round of visual fixes found by checking every module in every theme. It also fixes card export/import, presets and share links, which broke in beta2, and image uploads for SVG and WebP. This is a pre-release for testing, so please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

**Ultra Card Connect 1.13.0** comes out alongside this beta. Update it so your Light & glass settings are saved for every device. With an older Connect they are kept per browser.

### 🚀 New Features

- **Light & glass for Liquid Glass** - One set of glass settings for every card, in the Hub under Themes: opacity, blur, edge refraction, quality and a rim light. The light can sit at a fixed angle (free) or follow the real sun and weather, the pointer or your phone's tilt (Pro), and the glass can take its tint from an entity's colour. Defaults match Apple's Liquid Glass, and a live preview shows each change as you drag
- **Liquid Glass dark mode** - Liquid Glass follows Home Assistant's light and dark mode, with smoked glass, white text and a night wallpaper in dark mode
- **Floorplan 3D view** (Pro) - Raise your room zones into a 3D house you can turn and zoom. The plan picture becomes the floor, lights glow in their own colour, and markers keep their icons and actions. Save camera angles as views that show as buttons on the plan. Two optional settings zoom out to keep the whole house in view while turning, and hide markers behind walls
- **Edit Floorplan rooms on the preview** - Press Room zones at the top left of the editor preview to draw rooms, move them and drag their corners. Polygon rooms get corner handles too
- **Tabs glide** - The active tab highlight glides to the new tab in every style and theme. It follows the Transition Duration setting and your device's Reduce Motion setting
- **Lawn Mower graphic** - A detailed animated robot mower that mows, heads home, charges in its dock and shows pause and error badges

### 🔧 Improvements

- **Rounded corners inside cards** - Boxes inside a rounded card now follow its corners in every theme, so you no longer see square boxes in Tabs, Auto Entity List, Status Summary, Calendar, People, Virtual Pet, Accordion and more
- **Easier to read in light mode** - Blue and status colours used as text are darkened in light mode, including in Train, Plant Care, Vehicle Maintenance, Vacuum, Sports, Update Monitor, Tabs and Toggle
- **UniFi Blank style** - The Blank rack style really is blank now, with no dark bars behind devices, and its text follows the light or dark theme
- **Tidier modules** - Energy Price shows fewer hour labels, Calendar month cells drop times that don't fit, Entity Grid names wrap at spaces, and Alert Center and Auto Entity List show translated states
- **Translations** - The new Light & glass, Floorplan 3D and room editing settings are translated into every language, plus more German fixes from larrysansan. Thank you, larrysansan

### 🐛 Bug Fixes

- **Export, import, presets and share links** - These stopped working in beta2 and work again
- **Image uploads** - Uploading an SVG or WebP (for example a floor plan) failed with "Bad Request". Uploads now go to your Home Assistant media folder, and the picture shows straight after uploading
- **Liquid Glass cards weren't blurred** - The glass blur and edge refraction now actually show
- **Box inside a box** - Cards with a single module under a theme no longer show the module's own panel inside the card
- **Slider tracks** - Sliders that only showed the knob (Helper Slider, Vehicle charge limit, Cover on Neumorphic) show their track again
- **Moon, Flip clock, Graphs and Button on themed cards** - No more square blurred boxes, ghost boxes or divider strips, and their text is readable

## Version 3.14.7-beta6

The sixth 3.14.7 beta adds 11 new modules: Vehicle, TV Remote, Lawn Mower, Bin Collection, Scheduler, Detection Events and Assist Chat, plus four new kinds of module: Daily Briefing, Anomaly Watch, Right Now and Family Board. The Vehicle module also brings over the best of Ultra Vehicle Card, with an importer for your existing UVC cards. This is a pre-release for testing, so please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **Vehicle** - Your car or EV at a glance: battery or fuel, range, charging with a draggable charge limit, lock, climate, start/stop charging, location, odometer and doors. Pick the battery sensor and the rest fills in from the same car
- **Ultra Vehicle Card features in Vehicle** - Pictures that change with the car's state, a picture from an entity, a side-by-side layout, extra bars, a row of status icons with tap actions, and extra info chips
- **Import from Ultra Vehicle Card** - Paste an Ultra Vehicle Card's YAML into the Vehicle module and its entities, picture, bars, icons and info come straight over
- **TV Remote** - A D-pad remote for Android TV, Apple TV, Roku, Samsung, LG and Harmony, with volume, sources and app shortcuts
- **Lawn Mower** (Pro) - Mow, pause and dock with battery, status and the next scheduled start
- **Bin Collection** - Which bin goes out next, from Waste Collection Schedule sensors, day counts, dates or a calendar
- **Scheduler** (Pro) - See and edit Home Assistant schedule helpers as a week view, right on the card
- **Detection Events** (Pro) - Recent Frigate events or motion and person sensors as a grid of snapshots, with clips when you tap
- **Assist Chat** - Talk or type to Home Assistant Assist from any dashboard
- **Daily Briefing** (Pro) - A short summary of your home: weather, what's open or unlocked, low batteries and who's home
- **Anomaly Watch** (Pro) - Spots sensors behaving unusually compared to their own recent history
- **Right Now** (Pro) - Shows only what needs you at this moment, like an open garage, a running timer or a low battery, with one-tap actions
- **Family Board** (Pro) - Shared notes, chores with points and a meal plan for the week, stored in a Home Assistant to-do list

### 🔧 Improvements

- **Import starts closed** - The Ultra Vehicle Card import panel starts collapsed so the car settings come first. Open it when you need it

### 🐛 Bug Fixes

- **Vehicle picture didn't show** - Pictures uploaded or picked from the media browser now show in the Vehicle module

## Version 3.14.7-beta5

The fifth 3.14.7 beta brings a big batch of German translations from larrysansan, plus routine dependency updates. This is a pre-release for testing, so please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🔧 Improvements

- **German translations** - 665 more German strings, covering the Weather, Train departures, Time Machine, Camera Grid, Flip, Grid, Switcher, Solar, Todo, Update Monitor and Humidifier editors and more. Thank you, larrysansan
- **Dependency updates** - The rich text editor (Tiptap), code editor and build tools are on their latest versions

## Version 3.14.7-beta4

The fourth 3.14.7 beta is a big upgrade to the FreeSpace editor. You can copy, paste and duplicate cards, see every card in a Layers list, zoom in and out, drag the canvas with a hand tool, and see your view's wallpaper while you edit. This beta also fixes editor fields that jumped back while you typed. This is a pre-release for testing, so please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **Copy, paste and duplicate in FreeSpace** - Use Ctrl/Cmd + C, X, V and D, or the new toolbar buttons. Copied cards can be pasted into another FreeSpace view or dashboard, and pasted cards step aside so they don't land on top of the originals
- **Layers** - A list of every card from top to bottom. Click a card to select it, drag the grip (or press Alt + Up/Down) to change which card sits on top, and hide or lock cards from the list. Cards that have ended up off the canvas are flagged and can be brought back in one tap
- **Zoom while editing** - Zoom in and out with the toolbar, Ctrl/Cmd + scroll or pinch, or Ctrl/Cmd + plus/minus. Ctrl/Cmd + 0 fits the window and Ctrl/Cmd + 1 shows true size
- **Hand tool** - Turn on the hand in the toolbar (or press H, or hold Space) to drag around the canvas without moving cards
- **Select several on touch screens** - A toolbar toggle so you can tap cards to add them to a selection, or drag a box around them, without a keyboard
- **Copy layout from another screen size** - Give Laptop, Tablet or Phone the same layout as another screen size, shrunk to fit
- **Canvas settings** - A new Canvas panel lets you pick dots, lines or no guides, change the grid size and dot size, and choose how much of the view's wallpaper shows while you edit
- **Equal spacing guides** - While you drag a card, it snaps to match the gaps between the cards around it
- **Keyboard shortcuts sheet** - Press ? in the FreeSpace editor to see every shortcut

### 🔧 Improvements

- **Wallpaper in the editor** - The view's background now shows under the guides while you edit FreeSpace, instead of a plain dark canvas
- **Easier FreeSpace view settings** - The settings in the view dialog are grouped into Canvas size, Layout and Canvas background, with shorter labels and help text
- **Pick images and colours** - The FreeSpace canvas background now uses Home Assistant's image picker (with upload) and colour picker instead of typing a URL
- **Stretch pin scales evenly** - Cards pinned to "Stretch with the screen" now keep their proportions instead of getting skinny on smaller screens
- **Exact positions** - Typed values and arrow-key nudges are no longer pulled back onto the grid
- **Add Module tabs** - On desktop, the card-type tabs in Add Module now share the row evenly with centred labels

### 🐛 Bug Fixes

- **Editor fields jumped back while typing** - Text and colour fields in the module editor (like a module's name or an icon colour) could flick back to an older value while you typed. They now keep exactly what you type
- **FreeSpace view settings were empty** - On Home Assistant 2026.12 the "FreeSpace view specific settings" section in the view dialog showed nothing. All the settings are back
- **Toolbar covered the view tabs** - When you scrolled, the FreeSpace toolbar slid over Home Assistant's header and tabs. It now stays just below them
- **False "Cut off" badge** - Transparent cards (like the Bambu printer card) showed "Cut off" even when nothing was hidden. The badge now only shows when content really is cut off

## Version 3.14.7-beta3

The third 3.14.7 beta makes the card editor much easier to use on a phone. Delete is now easy to find, menus no longer hide behind the editor's buttons, and Add Module gets out of the way so you see modules sooner. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🔧 Improvements

- **Phone-friendly module menu** - On phones, the "..." menu on rows, columns and modules now slides up from the bottom of the screen with big buttons, the item's name at the top and Delete in red at the bottom. It can no longer end up hidden under the Save / Cancel bar
- **Delete button on every module** - On phones, each module shows a red delete button right next to "...", so it's obvious how to remove one. Deleted something by mistake? Undo still brings it back
- **Menus open upward when needed** - On tablets and desktops, the "..." menu opens upward when there isn't room below it
- **Add Module on phones** - Add Module now opens almost full screen with a shorter header. Search and the Gallery / List switch share one row, so modules start much higher up, and the keyboard no longer pops up the moment it opens

### 🐛 Bug Fixes

- **Rows slid under Getting Started** - On phones the layout tree could scroll inside the editor, pushing Row 1 under the Getting Started panel. The editor now scrolls as one page
- **Doubled search border** - The Add Module search box showed a box inside a box when tapped. It now shows one clean outline
- **Greyed-out menu items** - Menu items that should be unavailable (like Delete on the last tab section) could still be tapped. They are now properly disabled
- **Popup side panels** - Left and right Popup panels now run the full height of the screen instead of stopping at 90%

## Version 3.14.7-beta2

The second 3.14.7 beta makes the editor simpler. Related modules now share one tile in Add Module with a Style switcher, Add Module is down to three tabs, the Design tab shows the basics first, and Popup takes over from Drawer. Your saved cards keep working: Drawer modules turn into Popups automatically. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **One tile per module family, with a Style switcher** - Modules that do the same job now share one tile in Add Module: Row / Column (Horizontal, Vertical, Scroll Row), Text (Text, Markdown), Clock, Weather, View Background, Appliance, Battery and 3D Printer. Pick the tile, then switch style any time from the new Style chips at the top of General. Your entity, text, actions, logic, design and child modules carry over. Search still finds every module by name
- **Popup absorbs Drawer** - Popup gains a Panel Height for top and bottom panels and a Close on Background Click option, so it covers everything Drawer did. Drawer is gone from Add Module, and saved Drawer modules turn into matching Popup side panels when the card loads

### 🔧 Improvements

- **Add Module down to 3 tabs** - Modules, Presets and Code. Ultra Modules and 3rd party Cards are now a toggle inside Modules, and Community presets and My Favorites a toggle inside Presets
- **Design tab basics first** - Text, Background, Sizes, Spacing and Border show by default. The rest sit under **More styling**, which opens by itself when one of those sections already has changes
- **Hover Effects moved to Design** - Hover Effects now live at the top of Design → Animations instead of the Actions tab
- **General colours and fonts win** - Changing a colour, font or alignment in General now replaces the same setting in Design, so the change always shows. Per-device Design overrides are kept
- **Clearer names** - Slider is now **Carousel**, Slider Control is **Slider**, Slider Input is **Helper Slider** and Grid is **Entity Grid**. Old names still find them in search. Gauge moved to Data and External Card to Content
- **Light Import/Export is back** - The Light module's Import/Export and Advanced settings were hidden on an unused tab. They now sit at the bottom of General
- **Tidier code** - Unused editor tabs and about 1,300 lines of repeated type definitions removed

### ⚠️ Please test

- Saved Drawer modules turn into Popups. Check that a card with a Drawer still opens and looks right, and tell us if anything moved

## Version 3.14.7-beta1

The first 3.14.7 beta brings back hidden units, fixes update entity pictures and lopsided editor toggles on current Home Assistant, adds a 3×3 grid for camera name positions and popup animations for the Calendar, and welcomes a nearly complete Italian translation. This is a pre-release for testing — please report anything odd on GitHub or Discord.

🏆 **Honorable mentions: larrysansan, Knucklehead Smiff, doctrdre and giumatt.** doctrdre's sensors started wearing their units again after being told not to, like a % sign that just wouldn't take the hint 📏. Knucklehead Smiff's bright red Peloton logo turned into a sad grey question mark, skipping class without a note 🚴. larrysansan spotted toggles floating above their labels and asked for a clearer way to place camera names and an animated calendar popup, and giumatt translated almost all of Ultra Card into Italian 🇮🇹. Grazie and thanks to all of you.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **Camera name position on a 3×3 grid** - Camera and Camera Grid now pick the name position from a grid of arrow buttons laid out where the name will appear, with new Middle left and Middle right spots. Thanks to larrysansan for the idea
- **Calendar popup animation** - When the month view shows a day's events in a popup, you can choose how it opens (None, Fade, Scale up, Scale down or Slide from any side), plus its easing and speed, just like the Popup module. The default stays the quick fade. Thanks to larrysansan for the idea

### 🔧 Improvements

- **Italian translation** - Italian is now about 98% translated. Thanks to giumatt
- **German translation update** - Another round of German fixes from larrysansan
- **Gentler Pro snapshot checks** - Snapshot settings are reused for 6 hours, and a failed check backs off instead of retrying every minute
- **Updated libraries** - The rich text editor and other dependencies are up to date

### 🐛 Bug Fixes

- **Show Units turned off still showed units** - Home Assistant now writes some units with no space, like `25%` or `21°C`, so Ultra Card missed them. Info, Icon, Bar and Graphs hide them again when Show Units is off. Thanks to doctrdre for reporting
- **Update entity pictures broken** - Since Home Assistant 2026.11, integration logos (for example on `update.*` entities) and add-on icons need your Home Assistant sign-in, so the Image module showed "Image failed to load". Ultra Card now loads them through Home Assistant's signed links. Thanks to Knucklehead Smiff for reporting
- **Editor toggles sat above their titles** - On current Home Assistant the on/off switches in module settings floated higher than their labels. They now line up again everywhere. Thanks to larrysansan for reporting

## Version 3.14.6

Stable 3.14.6 is a security fix first. Barkley, the security scanner for the Home Assistant Marketplace, flagged two places where Ultra Card added your Home Assistant login to a web request: loading a QR Code logo and uploading an image in the editor. The upload only ever went to your own Home Assistant, but the QR Code logo check could be fooled by a logo address written as `//other-site/logo.png`, which would have sent the login along with it. Ultra Card no longer reads your login at all. Both requests now go through Home Assistant's own sign-in, which only talks to your Home Assistant. This release also brings the editor fixes for Home Assistant's new Web Awesome look, the Navigation editor caret, the audit fixes and the latest German update. Thanks to Schneebly for raising the Barkley report.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

**Update Ultra Card Connect to 1.12.6 too.** It brings the Hub up to this version, with the same login fix, the Web Awesome sign-in dialog and the accessibility fixes.

### 🔒 Security

- **Your Home Assistant login stays on Home Assistant** - The QR Code logo and image upload no longer read your login. They use Home Assistant's own authenticated requests, only for addresses on your Home Assistant, and logos from other sites load with no credentials. A logo address like `//other-site/logo.png` could previously carry the login to that site

### 🔧 Improvements

- **Faster dashboards** - Translations are split into a small part for dashboards and a larger part only the editor loads, so English dashboards load about 300 KB less, and 3rd Party Cards no longer redraw the whole card on every state change
- **Editor accessibility** - Icon buttons have names, clickable areas work from the keyboard and show a focus ring
- **Weather layer** - The Open-Meteo weather map layer now loads from Ultra Card's own GitHub Pages instead of a public CDN
- **German translation** - German is now about 85% translated, including the Appliance and UniFi editors. Thanks to larrysansan

### 🐛 Bug Fixes

- **Editor dropdowns on current Home Assistant** - Home Assistant replaced its old Material components with Web Awesome, so six Navigation dropdowns showed no choices and Map's Add Marker showed as plain text. They now use Home Assistant's own fields, and the Hub sign-in dialog, Cover and Timer buttons follow the new look
- **Navigation editor caret** - The arrow on each path, stack and media player row now opens and closes the item, with the mouse or the keyboard

## Version 3.14.5

Stable 3.14.5 is a quick follow-up to 3.14.4. Home Assistant recently removed two building blocks from its frontend, the text field and the loading spinner, and every editor field that used them simply disappeared on current Home Assistant. This release swaps them for Ultra Card's own versions so those fields are back, and brings the latest German translation update.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🔧 Improvements

- **German translation** - German is now about 83% translated. Thanks to larrysansan

### 🐛 Bug Fixes

- **Missing editor fields on current Home Assistant** - Text fields that had vanished from the editor are back, including the Light Control preset name, Map settings, the Navigation badge, Slider width, Graphs forecast limits, the manual user ID in Visible to Users and the backup name. Loading spinners show again too. Thanks to domodial for reporting it (#247)

## Version 3.14.4

Stable 3.14.4 brings everything from the fifteen 3.14.4 betas into one release. Any colour can now follow the state of your entities, long module settings fold into sections, and the Calendar grew into a full calendar: page through months, add, edit and delete events, weather on days and a popup for each day. Cameras can jump to fullscreen when the doorbell rings, the Accordion opens sideways, Bosch, Siemens and Neff appliances are recognised through Home Connect, and the 3rd Party Card can run tap actions. It also closes four security holes, replaces the browser's plain confirm boxes with proper dialogs, makes almost all of the editor translatable, and fixes a long list of Discord reports. Thanks to everyone who tested the betas, and especially to larrysansan and Steve Markus for most of the ideas and bug reports in this release.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

**Update Ultra Card Connect to 1.12.5 too.** It brings the Hub up to this version, so the module "?" docs button lands on the right page and the Hub uses the new confirmation dialogs.

### 🚀 New Features

- **Colour by entity state** - Every colour field can now change with your entities. Open a colour's dropdown and pick "Color by entity state", then add rules such as "turn yellow when a light is on" or "turn red while the radiator is heating", plus a colour to use otherwise, or the entity's own colour (a light follows the bulb's actual RGB colour). A rule can check a state, an attribute or a template, across one or several entities, and the editor marks the rule that's active right now. Works for module colours, Design tab colours, rows, columns and the card background. The old "Use Entity Color" switch on the Popup trigger and Button module is folded into this, and existing cards are converted automatically. Thanks to the community member who suggested it
- **Collapsible settings sections** - Long module settings are split into sections you can fold away, each drawn as one box with a coloured edge and a round arrow button. The first section starts open, each module remembers what you left open, and a collapsed section shows a short summary and a dot when something differs from the default. Expand all and Collapse all sit at the top. Thanks to larrysansan for the feedback
- **Add Module: collapsible categories** - Every category in the Add Module picker can be folded, showing how many modules it holds. Works in Gallery and List view, and your choice is remembered
- **Calendar: a full calendar** - Month, Week and Day views get previous / next arrows and a Today button, optional view switcher buttons, calendar filter chips (per calendar or grouped by person), weather on upcoming days, and the time and weather in the header. Month view can show event names with their start time inside each day, and a day's events can open under the month or in a popup. Thanks to larrysansan for most of these ideas
- **Calendar: add, edit and delete events** - An optional + button creates an event on any calendar that accepts new ones. Turn on Edit events and tap an event to change its title, date, time, location and description, or delete it; for repeating events you choose just that one or that one and all following. Thanks to larrysansan for the request
- **Calendar: settings per view and event rules** - Each view has its own settings section, and per-view Event Display gives each view its own time, location and description choices. Event rules match events by name and rename them, add an icon or give them a colour. Also new: Show Calendar Name, and Cut off / Wrap for long event names in month days
- **Camera: open fullscreen when something happens** - New Open Fullscreen When setting. Pick an event, binary sensor, input boolean or switch (a doorbell ring, for example) and the camera opens fullscreen each time it fires, then closes after Close After seconds. Choose which users it opens for and which devices it skips. Every new ring goes live and opens fullscreen, whatever the device clock says. Thanks to larrysansan for the idea
- **Accordion opens left or right** - Expand Direction now has Left and Right, with In Place or Overlay. Choose a Vertical Tab header (a slim strip with the title running sideways) or a normal Bar, set the Panel Width, and pick which way a sideways title reads (Auto, Reads Up or Reads Down). Thanks to Steve Markus and larrysansan for the ideas
- **Bosch, Siemens and Neff appliances** - The Washer, Dryer and Dishwasher modules recognise Home Connect and Home Connect Alt appliances. Pick any entity of the appliance and the card finds operating state, finish time, door, power, child lock, remote control, the running program and the Pause / Resume / Stop buttons, with German names and states. Program and setting dropdowns show Home Assistant's translated names and labels drop the brand prefix. Thanks to larrysansan for the idea and for testing with a real dryer
- **3rd Party Card: Tap, Hold and Double-tap actions** - A new Actions tab lets the card run actions, and a popup set to Trigger via Module now opens from cards like WebRTC cameras that swallow taps. Leave the actions on Nothing to keep the embedded card's own controls. Thanks to Steve Markus for the request
- **Activity Feed: 24h time** - New Time Format setting (Auto, 24h or 12h). Auto follows your Home Assistant profile. Thanks to larrysansan for the idea
- **Translation status page** - [TRANSLATIONS.md](https://github.com/WJDDesigns/Ultra-Card/blob/main/TRANSLATIONS.md) shows a percentage for every language and a to-do list of the text still in English, grouped by module, with instructions for editing on GitHub

### 🔧 Improvements

- **Proper confirmation dialogs** - Deleting a favorite, replacing a card or layout on import, deleting or clearing custom variables, withdrawing or deleting a preset in the Hub, and stopping a 3D print now use Ultra Card's own dialog instead of the browser's. Buttons say what they do, destructive ones are highlighted, and Cancel has focus first. The Confirm Action dialog is translated too
- **Much more of the editor can be translated** - About 1,800 pieces of editor text that only lived in the code are now in every language file, along with the Column Sizing heading and the "this module does not have ... settings" messages
- **German translation** - German is now about 80% translated, including the full Laundry Tracker. Thanks to larrysansan for update after update
- **Laundry Tracker and Washer / Dryer: Home Connect door sensors** - The door picker accepts Home Connect door sensors (only "open" counts as open, so a door locked during a wash counts as shut) and now shows for washers and dryers too. Picking any entity of a Home Connect machine fills in its door sensor. Thanks to larrysansan for reporting
- **Appliance: Graphic size everywhere** - Compact gets its own Graphic size slider (24–120px) and Hero graphics can shrink down to 64px, for every appliance type. Thanks to larrysansan for reporting
- **Module documentation button** - The "?" next to Module Name and the Documentation button on the About tab open the module's page in Ultra Card Hub, or the public wiki without Connect. Thanks to larrysansan for reporting it did nothing
- **Module settings: cleaner layout** - Toggles sit on the same row as their title with the description underneath, sections that only held a description were folded into their neighbours, and the Full Width label in row settings stays on one line
- **"HACS" hints now say "Marketplace"** - Home Assistant 2026.11 has HACS built in as Marketplace

### 🔒 Security

- **Preset catalog only talks to ultracard.io** - The fallbacks through public proxy services and a script tag are gone. When the site can't be reached the catalog uses its saved copy
- **Preset names and descriptions are read as plain text** - Embedded markup in catalog text can no longer run
- **Confirm Action dialog shows values as text** - A crafted URL, path, entity or service can no longer run script in the dialog
- **URL actions refuse script links** - URL actions and Text links no longer open `javascript:`, `data:`, `vbscript:`, `blob:` or `file:` addresses. Web links, dashboard paths, `tel:`, `mailto:` and app links work as before
- **Image module error state** - Size and margin values are no longer written into the failed-image placeholder as markup

### 🐛 Bug Fixes

- **Navigation bar hidden under the phone's buttons** - With the Android Companion app drawing to the bottom of the screen, the bar now leaves room for the phone's system bars, notches and status bars, the same way Home Assistant's own footer does. Thanks to larrysansan for the report
- **Navigation: last card hidden behind the bottom bar** - The dashboard gets extra room at the bottom equal to the bar's height, so every card can scroll clear of it
- **Navigation icon colours stopped updating** - Icons coloured by entity state, badges and item visibility froze when the card holding the bar was off screen (seen on Android). Thanks to larrysansan for reporting
- **Live camera stuck on an old picture** - A visible live stream that stops moving for 30 seconds is now restarted, which was happening on Chromebooks. Thanks to Steve Markus for reporting
- **Cameras not filling a Horizontal layout** - Cameras side by side now share the full width of the row instead of stopping at 500px each. A max width you set yourself is still respected. Thanks to Steve Markus for reporting
- **Camera: fullscreen left listeners behind** - Each fullscreen view left two listeners holding on to the closed video, which added up on wall tablets
- **Accordion: open panel see-through in Overlay mode** - The panel now floats above the cards below it with a solid background
- **"Chunk load failure" on the en locale** - If the language file failed to load once, the card now retries quietly and keeps working in English meanwhile
- **Calendar fixes** - Events later in the month (such as a birthdays calendar) now load, all-day events no longer show a day early in time zones ahead of UTC, multi-day events stop on the right day, and Week and Day views show each event once. Show Location, Show Event Time and the shared Event Display toggles are honoured everywhere, the Add event dropdown is readable in dark themes, the editor preview follows a changed calendar, and Show Event Count works with event names. Thanks to larrysansan for the reports
- **Graphs: Fill Area wouldn't turn off** - It now updates straight away, and entity options no longer scroll sideways in a narrow editor
- **Pro: Start with Empty Card ignored** - New cards now start empty when this is on in the Hub. Thanks to larrysansan for reporting
- **Date & Time input: date cut off** - Date and time wrap onto separate lines when they don't fit side by side
- **Animated Weather and Forecast icons** - The windy-and-cloudy condition shows the wind icon instead of a broken image, and icons load from a fixed, permanent address
- **Lunar Phase: background timer** - The refresh now stops when no Lunar Phase module is on screen
- **Editor spacing** - Section descriptions no longer touch the first field in Drawer, Grid, Scroll Row and Flip Card settings, and the People COMPACT badge no longer covers the arrow

### 🧰 Under the Hood

- Release and CI workflows pin every GitHub Action to an exact commit, and Dependabot keeps those pins current
- Added a SECURITY.md with how to report a vulnerability privately
- Updated webpack, tiptap, js-yaml and other build libraries

## Version 3.14.4-beta15

The fifteenth 3.14.4 beta makes the module documentation "?" button actually open the docs, restarts live camera streams that freeze on an old picture, and brings another German update. This is a pre-release for testing — please report anything odd on GitHub or Discord.

🏆 **Honorable mentions: larrysansan and Steve Markus.** larrysansan kept pressing the little "?" next to Module Name and nothing happened, the help button that needed help 📖. Steve's driveway camera on his Chromebook was still showing a sunny afternoon long after dark, a camera stuck in the past like a holiday photo on the fridge 📸🌙. Thanks to both of you, the docs open and the cameras keep up with the present.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🔧 Improvements

- **German translation update** - German is now about 80% translated. Thanks to larrysansan for another German update

### 🐛 Bug Fixes

- **Module documentation button did nothing** - The "?" next to Module Name and the Documentation button on the About tab now open the module's page in Ultra Card Hub (in a new browser tab, or the same tab in the Companion app). Modules without a page of their own open the Modules overview, and without Ultra Card Connect installed the public wiki opens instead. Thanks to larrysansan for reporting
- **Live camera stuck on an old picture** - A camera shown as a live stream (for example when Go Live When stays on) could freeze on one frame without an error, which happened on Chromebooks. The card now notices when a visible live stream stops moving for 30 seconds and restarts it, backing off if the restart doesn't help. Thanks to Steve Markus for reporting

## Version 3.14.4-beta14

The fourteenth 3.14.4 beta lets cameras fill a Horizontal layout instead of stopping at 500px each, keeps the Full Width label in row settings on one line, and brings another German update. This is a pre-release for testing — please report anything odd on GitHub or Discord.

🏆 **Honorable mention: Steve Markus.** Steve lined two cameras up side by side and noticed they were huddled in the corner, leaving half the row empty like the last two people at a party. Thanks to Steve, the cameras now take up the whole dance floor 📹🕺

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🔧 Improvements

- **German translation update** - Thanks to larrysansan for another German update

### 🐛 Bug Fixes

- **Cameras not filling a Horizontal layout** - New Camera modules start with a 500px max width, so two or more cameras side by side in a Horizontal layout stopped at 500px each and left the rest of the row empty on wide screens. Cameras inside a Horizontal layout now share the full width of the row. A max width you set yourself is still respected. Thanks to Steve Markus for reporting
- **Row settings: Full Width label wrapping** - The Full Width toggle took up half the row and squeezed its label onto two lines. The label now stays on one line

## Version 3.14.4-beta13

The thirteenth 3.14.4 beta lets you fold the categories in the Add Module picker, tidies the spacing and toggle alignment in module settings, adds a translation status page so translators can see exactly what is left, makes about 1,800 more pieces of editor text translatable, and brings another German update. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **Add Module: collapsible categories** - Every category heading in the Add Module picker (Layout Containers, Data & Lists, Content & Media, Controls, Input Helpers) now has a collapse toggle. A folded category shows how many modules it holds. Works in Gallery and List view, and your choice is remembered. Everything starts open
- **Translation status page** - Translators can now see their progress in [TRANSLATIONS.md](https://github.com/WJDDesigns/Ultra-Card/blob/main/TRANSLATIONS.md): a percentage for every language and a to-do list of the text still in English, grouped by module, with step-by-step instructions for editing on GitHub. It updates itself whenever new text is added

### 🔧 Improvements

- **Much more of the editor can be translated** - About 1,800 pieces of editor text (module settings like "Drawer Panel" or "Card Faces") only lived in the code, so translators couldn't reach them. They are now in every language file. Percentages on the status page drop for now because these strings are counted for the first time; the text itself shows in English until translated, same as before
- **German translation update** - Thanks to larrysansan for another German update
- **Module settings: cleaner sections** - Toggles now sit on the same row as their title with the description underneath, so they line up whether or not a setting has a description. Sections that only held a description were folded into the section next to them (Flip Card, Grid Layout, Background, State Switcher)

### 🐛 Bug Fixes

- **Section descriptions touching the first field** - In Drawer, Grid, Scroll Row and Flip Card settings the first field sat right against the section description. It now has its normal spacing
- **People: COMPACT badge covering the arrow** - The layout badge on People data items sat on top of the expand arrow

## Version 3.14.4-beta12

The twelfth 3.14.4 beta lets the 3rd Party Card module run tap, hold and double-tap actions, lets you edit and delete calendar events right from the Calendar module, makes the appliance Graphic size slider work in Compact and smaller Hero layouts, and brings a big German translation update. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **3rd Party Card: Tap, Hold and Double-tap actions** - The module has a new Actions tab. Embedded cards like WebRTC cameras swallow taps, so a popup set to Trigger via Module never opened from them. Once an action is set, or a popup uses the module as its trigger, Ultra Card takes the taps on that card (the embedded card's own buttons won't get them while that's on). Leave the actions on Nothing to keep the card's own controls. Thanks to Steve Markus for the request
- **Calendar: edit and delete events** - Turn on Edit events and tap an event to change its title, date, time, location and description, or delete it. For repeating events you can change only that event or that event and all the following ones. Works with calendars that allow editing in Home Assistant, such as Local Calendar; events from read-only calendars keep your normal tap action. Thanks to larrysansan for the request

### 🔧 Improvements

- **German translation update** - Thanks to larrysansan for a large German update, merged with the newer calendar strings and fixed placeholders so values show up properly

### 🐛 Bug Fixes

- **Appliance: Graphic size in Compact and small Hero sizes** - In Compact the graphic was fixed at 40px, so the slider did nothing. Compact now has its own Graphic size slider (24–120px); existing cards stay at 40px until you move it. Hero had a hidden 110px minimum, so the graphic now shrinks down to 64px. Applies to every appliance type. Thanks to larrysansan for reporting

### 🧰 Under the Hood

- webpack updated to 5.112.2 and all tiptap editor packages to 3.33.0

## Version 3.14.4-beta11

The eleventh 3.14.4 beta lets the Laundry Tracker use Bosch, Siemens and Neff door sensors from Home Connect, keeps the open Accordion panel solid in Overlay mode, stops a bottom Navigation bar from hiding the last card, and finishes the German Laundry Tracker translation. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🔧 Improvements

- **Laundry Tracker: Home Connect door sensors** - The Door / Lid sensor only offered binary sensors, but Bosch, Siemens and Neff machines on Home Connect report the door as a sensor (open, closed, locked). Sensors can now be picked, and only "open" counts as open, so a door locked during a wash is treated as shut. Picking any entity of a Home Connect washer or dryer also fills in its door sensor, and its operation state when there is no power sensor. Thanks to larrysansan for reporting
- **Washer and Dryer: door sensor** - The Door sensor picker now shows for washers and dryers too (it was dishwasher only), accepts Home Connect door sensors, and Home Connect Alt doors are found automatically
- **German: Laundry Tracker fully translated** - Thanks to larrysansan. Also fixes the "Move to dryer" hint, which showed a raw placeholder
- **"HACS" hints now say "Marketplace"** - Home Assistant 2026.11 has HACS built in as Marketplace

### 🐛 Bug Fixes

- **Accordion: open panel see-through in Overlay mode** - With Expand Style set to Overlay, cards further down the dashboard could show through the open panel, making its items hard to read. The panel now always floats above the cards below it and has a solid background (the Content background or Accordion background colour on top of your card colour), also on themes with see-through panes
- **Navigation: last card hidden behind the bottom bar** - On a phone, when a dashboard filled the screen exactly, the last card sat behind a bottom Navigation bar with no way to scroll to it. The dashboard now gets extra room at the bottom equal to the bar's height (including floating margin and the phone's system bar), so every card can scroll clear of it

### 🧰 Under the Hood

- Updated build tooling and GitHub Actions (checkout, setup-node, upload-artifact, github-script, action-gh-release, globals, webpack-cli)

## Version 3.14.4-beta10

The tenth 3.14.4 beta is a security and polish release. It closes four ways that content from outside your own dashboard (a downloaded preset, a shared YAML snippet, or a third party sitting between you and ultracard.io) could run script inside Home Assistant, replaces the browser's plain confirm boxes with proper dialogs, and fixes a memory leak in the camera fullscreen viewer.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🔒 Security

- **Preset catalog only talks to ultracard.io** - If ultracard.io could not be reached (an ad blocker, Pi-hole, or a DNS hiccup), the preset catalog was retried through public proxy services and then through a script tag. Both are gone. When the site cannot be reached the catalog now uses its saved copy
- **Preset names and descriptions are read as plain text** - Catalog text was decoded in a way that let embedded markup load and run. It is now parsed without ever becoming live page content
- **Confirm Action dialog shows values as text** - With Confirm Action turned on, the URL, path, entity or service in the action was written into the dialog as HTML. A crafted value could run script when the element was tapped. Everything in the dialog is now plain text
- **URL actions refuse script links** - URL actions and the text module's link no longer open `javascript:`, `data:`, `vbscript:`, `blob:` or `file:` addresses. Web links, dashboard paths, `tel:`, `mailto:` and app links such as `spotify:` or `homeassistant://` work as before
- **Image module error state** - Size and margin values from the card config are no longer written into the "image failed to load" placeholder as markup

### 🔧 Improvements

- **Proper confirmation dialogs** - Deleting a favorite, replacing a card or layout on import, deleting or clearing custom variables, withdrawing or deleting one of your presets in the Hub, and stopping a 3D print now use Ultra Card's own dialog instead of the browser's. Buttons say what they do (Delete, Replace, Withdraw), destructive ones are highlighted, and Cancel has focus first so Enter cannot delete by accident
- **Confirm Action dialog is translated** - Its title, message, buttons and action descriptions now follow your Home Assistant language in all shipped languages
- **More of the editor is translated** - The "this module does not have ... settings" messages and the Column Sizing heading are no longer English-only

### 🐛 Bug Fixes

- **Camera: fullscreen left listeners behind** - Every time a camera was opened fullscreen, two mouse listeners stayed on the page after it closed, each holding on to the closed video. On a wall tablet that opens cameras all day this added up. They are now removed when the viewer closes
- **Date & Time input: date cut off** - With both date and time shown in a normal-width card the date lost its last digit. The two fields now wrap onto separate lines when they do not fit side by side
- **Animated Weather and Forecast: missing icon when windy and cloudy** - The "windy-variant" condition pointed at an icon that does not exist and showed a broken image. It now shows the wind icon
- **Animated Weather and Forecast: icons pinned** - The weather icons were loaded from a branch that has since been removed upstream. They now load from a fixed, permanent address
- **Lunar Phase: background timer** - The once-a-minute refresh kept running after the last Lunar Phase module left the screen. It now stops and restarts on its own

### 🧰 Under the Hood

- Release and CI workflows pin every GitHub Action to an exact commit, and Dependabot keeps those pins current
- `js-yaml` updated to 4.3.2
- Added a SECURITY.md with how to report a vulnerability privately

## Version 3.14.4-beta9

The ninth 3.14.4 beta makes doorbell cameras go live and open fullscreen on every ring, adds a popup for a day's events in the Calendar, and stops the "locale en" chunk error. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### ✨ New Features

- **Calendar: day's events in a popup** - Month view has a new Show the Day's Events setting: Under the Month (as before) or Popup. The popup covers the screen and closes with X, a tap outside, Escape or moving to another page. Thanks to larrysansan for the idea
- **Calendar: Show Calendar Name** - A new toggle hides the calendar name under events in the day details and Grid cards, for all views or per view

### 🐛 Bug Fixes

- **Camera: doorbell didn't go live or reopen fullscreen** - Go Live When and Open Fullscreen When used Home Assistant's timestamp for each ring, so a tablet or phone whose clock differed from the server's stayed on snapshots, and fullscreen didn't open again after closing it and ringing a second time. Every new ring now goes live and opens fullscreen, whatever the device clock says. Thanks to larrysansan for reporting
- **Calendar: shared Event Display toggles ignored** - With Different Settings per View on, changing the shared Show Event Time, End Time, Location or Description toggles did nothing in the month day details. Views still on the shared value now follow the change, and views set differently keep their own
- **"Chunk load failure" on the en locale** - If the language file failed to load once (a phone waking up, Home Assistant restarting, flaky Wi-Fi), the card never tried again and showed a reload message. It now retries quietly a couple of times, and the card keeps working in English meanwhile

## Version 3.14.4-beta8

The eighth 3.14.4 beta lets a camera jump to fullscreen when the doorbell rings, gives the Calendar per-view settings and event rules, adds a 24h option to the Activity Feed and fixes a handful of bugs. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

A big thank you to larrysansan, who found, tested or asked for almost everything in this beta and translated the German side too. Seriously, take a day off and go touch some grass. The bug reports will still be here when you get back 🌱

### ✨ New Features

- **Camera: open fullscreen when something happens** - New Open Fullscreen When setting under Tap Camera Opens Fullscreen. Pick an event, binary sensor, input boolean or switch (a doorbell ring, for example) and the camera opens fullscreen each time it fires, then closes after Close After seconds (60 by default, 0 keeps it open). Choose which users it opens for and which devices it skips. Rings older than a minute don't pop up when the dashboard loads. Thanks to larrysansan for the idea
- **Calendar: settings per view** - The editor has a section for each view the card offers, with only that view's settings. Turn on per-view Event Display to give each view its own time, location and description choices
- **Calendar: event rules** - Match events by name (contains or exact) and rename them, add an icon or give them a colour
- **Calendar: time and weather in the header** - Show the current time, the weather, or both in the calendar header
- **Activity Feed: 24h time** - New Time Format setting (Auto, 24h or 12h) for absolute times. Auto follows your Home Assistant profile, so German users get 18:51 instead of 6:51 PM. Thanks to larrysansan for the idea

### 🔧 Improvements

- **Bosch, Siemens and Neff appliances: cleaner settings** - Program and setting dropdowns show Home Assistant's translated names (for example "Trocknen: Zeitprogramm Kalt" instead of a long API key), labels drop the brand and device prefix ("Finish time" instead of "Bosch Trockner - Finish time"), the program picker is simply called Program, and each dropdown shows the entity's icon. Thanks to larrysansan for testing with a real dryer
- **Calendar: long event names** - New Cut off / Wrap choice for event names inside month days
- **German translation** - Updated German texts from larrysansan, plus fixed placeholders in the plant care tooltip
- **Dependency updates** - Routine updates to the libraries the card is built with

### 🐛 Bug Fixes

- **Graphs: Fill Area wouldn't turn off** - Turning Fill Area off left the fill on the chart until another setting changed. It now updates straight away
- **Graphs: entity options scrolled sideways** - In a narrow editor the Show Points / Fill Area and Line Width / Line Style rows no longer overflow; they stack when there isn't room
- **Pro: Start with Empty Card ignored** - With Start with Empty Card turned on in the Hub, new Ultra Cards still got the starter modules. New cards now start empty. Thanks to larrysansan for reporting
- **Calendar: Show Location off was ignored** - The day list under the month showed locations anyway. Show Event Time now applies there too, and the Day view honours time, end time and description
- **Calendar: unreadable Add event dropdown** - The calendar picker in the Add event form showed light text on white in dark themes
- **Calendar: editor preview stuck on the old calendar** - Changing a calendar's entity in the editor now updates the preview
- **Calendar: Show Event Count with event names** - It did nothing when Events in Days was set to names; it now shows a small count next to the date

## Version 3.14.4-beta7

The seventh 3.14.4 beta gives the Calendar a big update, adds Bosch, Siemens and Neff Home Connect support to the appliance modules, and keeps Navigation icon colours live. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### ✨ New Features

- **Calendar: page through months, weeks and days** - Month, Week and Day views now have previous / next arrows in the header, plus a Today button when you've moved away from today
- **Calendar: event details on days** - Month view can show event names with their start time inside each day instead of dots (Events in Days setting). Tapping a day lists its events under the month with name, time or All day, location and calendar
- **Calendar: view switcher** - Optional buttons in the header switch between views, and you choose which ones to offer, for example only Week and Day
- **Calendar: weather on days** - Pick a weather entity and the daily forecast icon and temperature appear on upcoming days
- **Calendar: add events** - An optional + button opens a form to create an event (title, all day or start and end time, location, description) on any calendar that accepts new events, such as Local Calendar, Google or CalDAV
- **Calendar: filter calendars** - Optional chips in the header show or hide calendars, one per calendar or grouped by person (set a person on each calendar). Your choice is remembered on each device
- **Bosch, Siemens and Neff appliances** - The Washer, Dryer and Dishwasher modules now recognise Home Connect and Home Connect Alt appliances. Pick any entity of the appliance and the card finds operating state, finish time, door, power, child lock, remote control, the running program and the Pause / Resume / Stop buttons, including German entity names and states. Thanks to larrysansan for the idea

### 🐛 Bug Fixes

- **Calendar: second calendar's events missing** - Month, Week and Day views only loaded the next 7 days (Days to Show), so events later in the month, such as a birthdays calendar, never appeared. They now load every date they show
- **Calendar: all-day events on the wrong day** - In time zones ahead of UTC (most of Europe) all-day events showed one day early in the list view. Multi-day events no longer spill onto the day after they end, and Week and Day views show each event once instead of in every hour it covers
- **Navigation icon colours stop updating** - Icons coloured by entity state, badges and item visibility in the Navigation bar froze until the app restarted when the card holding the bar wasn't on screen (seen on Android). The bar now follows those entities itself. Thanks to larrysansan for reporting

## Version 3.14.4-beta6

The sixth 3.14.4 beta lets you choose which way the title reads on a sideways Accordion. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🔧 Improvements

- **Accordion title direction** - When an Accordion opens Left or Right with the Vertical Tab header, a new Title Direction setting picks which way the sideways title reads: Auto (upward on a tab at the left, downward on a tab at the right, as before), Reads Up or Reads Down. This flips only the title, so you no longer need a 3D Transform rotation that turns the whole module upside down. Thanks to larrysansan for the idea

## Version 3.14.4-beta5

The fifth 3.14.4 beta lets the Accordion open sideways as well as up and down. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### ✨ New Features

- **Accordion opens left or right** - Expand Direction now has Left and Right next to Down, Up and Auto, and they work with both In Place and Overlay. Picking one shows two more settings: Header Style (Vertical Tab, a slim strip with the title running sideways, or Bar, the normal header) and Panel Width (300 px by default, and never wider than the screen). The panel slides open sideways and the modules inside keep their size while it moves. Existing accordions don't change. Thanks to Steve Markus for the idea

## Version 3.14.4-beta4

The fourth 3.14.4 beta fixes the Navigation bar hiding under the phone's own navigation buttons in the newest Android Companion app. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Navigation bar hidden under the phone's buttons** - The Android Companion app 2026.10 now draws the dashboard right to the bottom of the screen, so a Navigation bar at the bottom sat underneath the phone's own navigation buttons. The bar now leaves room for the phone's system bars the same way Home Assistant's own footer does: a docked bar keeps its background to the screen edge with the icons lifted above the buttons, and a floating bar sits above them. Top, left and right bars, the collapse handle and the media player get the same treatment, so notches and status bars are handled too. Nothing changes on desktop or on phones without these bars. Thanks to larrysansan for the report

## Version 3.14.4-beta3

The third 3.14.4 beta makes the folding settings sections in the module editors easier to read, so it's clear what each section holds. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🔧 Improvements

- **Clearer folding settings sections** - Each folding section in a module's settings is now one box with a coloured edge and a round arrow button in its header, so it no longer looks like just another field or dropdown. In modules like Camera, where some settings sat below the section's box, those settings are now drawn inside the same box, so you can see exactly what the section opens and closes. Thanks to larrysansan for the feedback

## Version 3.14.4-beta2

The second 3.14.4 beta folds the old "Use Entity Color" switch into the new colour-by-state picker, so there's one place to set it up. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🔧 Improvements

- **Colour by entity state: follow an entity's own colour** - The state colour editor has a new "Otherwise use an entity's own color" setting. Pick a light and the colour follows the bulb's actual RGB colour whenever none of your rules match, with on/off defaults for lights, switches and sensors that have no colour
- **Old "Use Entity Color" switch removed** - The Popup trigger button, Popup trigger icon and Button module no longer have their own "Use Entity Color" switch, since "Color by entity state" now does the same job. Cards that used it are converted automatically when they load, so they keep the same colours: each state colour becomes a rule and the entity's own colour is used otherwise. Thanks to the tester who spotted the duplicate

## Version 3.14.4-beta1

The first 3.14.4 beta lets any colour follow the state of your entities, and makes long module settings easier to find your way around. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Colour by entity state** - Every colour field can now change with your entities. Open a colour's dropdown and pick "Color by entity state", then add rules such as "turn yellow when a light is on" or "turn red while the radiator is heating", plus a colour to use otherwise. A rule can check an entity's state, one of its attributes or a template, and can need all or any of several entities. The first rule that matches wins, and the editor marks the one that's active right now. It works for module colours, Design tab colours, rows, columns and the card background, with no templates needed. Thanks to the community member who suggested it
- **Collapsible settings sections** - Long module settings are now split into sections you can fold away. The first section starts open, the rest are collapsed, and each module remembers what you left open. A collapsed section shows a short summary of its settings and a dot when something in it differs from the default. Expand all and Collapse all buttons sit at the top. Thanks to the community member who suggested it

## Version 3.14.3

Stable 3.14.3 brings everything from the nine 3.14.3 betas into one release. There's a new free RSS Feed module with tabs and a news ticker, QR codes for Wi-Fi, contacts, maps and more, and the Lock module can now be unlocked with a PIN you set or by tapping the card. Cards no longer go blank when a module has no entity yet, the navigation bar is back straight after a reload, Alarmo arms again, and a long list of Discord reports is fixed. Thanks to everyone who tested the betas, and especially to larrysansan for most of the ideas and bug reports in this release.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

**Update Ultra Card Connect to 1.12.4 too.** The RSS Feed module loads feeds through Connect, and Connect 1.12.4 also brings the Hub up to this version.

### 🚀 New Features

- **RSS Feed module (free)** - Paste one or more RSS, Atom or JSON Feed links and get the latest headlines, merged newest first. Choose a list with thumbnails, compact headlines or large image cards, with optional summaries, time ago and feed name. Keyword filters and an age limit hide what you don't want. Thanks to larrysansan for the idea
- **RSS Feed: feeds as tabs** - Show each feed in its own tab, with an optional "All" tab. Give every feed its own name, icon and colour, and move feeds up or down to change their order
- **RSS Feed: ticker layout** - A Ticker layout scrolls the latest headlines across the card, with a speed setting. It pauses when you hover and stays still if your device asks for reduced motion
- **RSS Feed: paste a web page** - If you paste a news page instead of its feed, the module finds the feed that page links to and loads it
- **QR Code: content types** - Pick what the code is for and fill in the fields: Wi-Fi, a map location or route (from an entity or an address), WhatsApp, phone, text message, email, a contact card (name from a person entity), what a Spotify player is playing, or a social profile. Thanks to larrysansan for the idea
- **Lock: unlock with a PIN** - Set "Unlock with" to "Enter a PIN" and type a PIN of at least 4 digits in the editor. Unlock and Open then show a keypad and only go ahead with the right PIN. The PIN is checked in the card and never sent to the lock, so it works with any lock. Thanks to larrysansan for the idea
- **Lock: tap the card to lock and unlock** - The Lock module's Tap, Hold and Double tap actions now work. Set one to Toggle and tapping the card locks or unlocks, going through your "Unlock with" choice (pattern, PIN or confirmation) first. Handy for an icon-only lock
- **Lock: slide to unlock in Compact** - The Compact layout now works with "Slide to unlock". The slider sits under the chip
- **Card Settings: Visibility for the whole card** - The old "Visible to Users" section is now "Visibility", with the same options rows and modules have: Visible to Users, Hide on Devices, and display conditions (entity state, attribute, time or template). While you edit, a hidden card stays visible but faded
- **Navigation: Current dashboard only** - A new scope shows the navigation bar on every view of the dashboard you added it to, but not on your other dashboards
- **Navigation: put stacks anywhere** - Drag a stack between your paths and the navigation bar keeps that order. Thanks to larrysansan for the request
- **Separator: icon and alignment** - Add an icon before or after the separator text, with its own size and colour, and place the text and icon left, centre or right. Leave the text empty for an icon-only separator. Thanks to larrysansan for the idea
- **Calendar: open locations in a maps app** - The "Open location in" setting makes an event's location tappable, opening it in Google Maps, Apple Maps, OpenStreetMap or Waze. Thanks to larrysansan for the idea
- **Accordion: title icon** - Add an icon before or after the Accordion title, with its own colour
- **Variables in entity fields** - Entity fields that support variables now have a "Use a variable" list. A chip shows which entity the variable points to, with an Unlink button to go back to a fixed entity

### 🔧 Improvements

- **Lock: name, icons and colours** - New Name field, a searchable icon picker, a separate Unlocked icon, and Locked / Unlocked colours for the icon, ring, glow, button, badge and swipe slider. The Design tab's text settings now apply to the Lock. Thanks to larrysansan for the requests
- **Stack: one anchor for all layers** - A "Use this anchor for all layers" button copies the selected layer's anchor and offsets to every layer in one click. Thanks to Martin for the report
- **RSS Feed: more news sites load** - Connect fetches feeds like a browser does, reads the whole feed, and handles feeds with web-page characters such as `&nbsp;`. If Connect can't get a feed, the card tries the browser before showing an error. Sites that refuse to share their feed now say so instead of showing a vague error. Thanks to larrysansan and Wayne for testing dozens of feeds
- **RSS Feed: clearer ticker settings** - In the Ticker layout, the image, summary and time options are greyed out with a note, because the ticker only shows headlines
- **German translations** - Better wording for the Lock and QR Code modules, and the 3D Printer module is now translated. Thanks to larrysansan
- **Library updates** - Updated the drag-and-drop, text editor and build tools the card uses. Nothing should look different

### 🐛 Bug Fixes

- **Cards went blank** - A People, To-do, Weather, Vacuum or Climate module with no entity picked yet made the whole card disappear. The card now stays visible and the module asks you to pick an entity. Thanks to larrysansan for the report
- **Navigation bar missing after a reload** - An "All views" or "Current dashboard only" navigation bar now shows straight away after a browser reload on any view. Thanks to larrysansan for the report
- **Alarm Panel: Alarmo wouldn't arm** - The arm buttons called the wrong Home Assistant service. They now arm your alarm, Vacation mode is detected, and the arm modes start from what your alarm supports, in both layouts. Thanks to larrysansan for the report
- **Hidden modules came back after switching views** - Modules hidden by entity state now stay hidden after moving to another view and back. Thanks to larrysansan for the report
- **Calendar: wrong events** - Several Calendar modules on one dashboard could show each other's events. Each now keeps its own and updates as soon as you change calendars, and "Strip country" works in the table view and on addresses over several lines. Thanks to larrysansan for the report
- **RSS Feed: PC-WELT, Capital and hessenschau feeds** - Feed addresses with encoded characters such as `%2C` no longer loop on the site's redirect, capital.de/rss loads Capital's open feed, and long feeds are no longer cut off. Thanks to larrysansan and Wayne for the reports
- **Auto snapshots repeating every minute** - On wall tablets, kiosk browsers or private windows that can't keep site storage, the daily auto snapshot ran again every minute and filled up your snapshot list. It now runs at most once a day
- **Popup "Trigger via Module" with Tap action None** - A popup set to open from a module now opens on tap even when that module's Tap action is None. Thanks to Steve Markus for the report
- **Lock fixes** - The pattern can be reached in icon-only mode, an icon-only lock sits centred with a really transparent background, the buttons follow Alignment when name and state are hidden, the Hero layout no longer shows an empty circle, and the PIN hint fits on one line. Thanks to larrysansan for the reports
- **Text links stuck blue and underlined** - The underline now takes the link's colour, and an "Underline links" switch turns it off. Thanks to larrysansan for the report
- **Text: icon jumped above the text** - Adding a tap, hold or double-tap action no longer moves the icon above the text. Thanks to larrysansan for the report
- **Toggle: title didn't update** - Turning "Show title" on or off, or changing the title, now updates the preview straight away. Thanks to larrysansan for the report
- **Energy Display: Show icons did nothing** - Icons now show in both the circle and box layouts. Thanks to larrysansan for the report
- **Select Input: raw option names** - Options now show the translated names Home Assistant uses, and the dropdown follows your theme colours. Thanks to larrysansan for the report
- **Layout names not shown in the editor** - Names you give to Horizontal, Vertical, Tabs, Accordion and other layouts now show in the layout tree. Thanks to larrysansan for the report
- **Builder toolbar** - All toolbar icons stay on one line in a narrow or full-screen editor. Thanks to larrysansan for the report
- **Editor fixes** - Number boxes are wider, long descriptions wrap instead of ending in "…", global actions set to "Nothing" show it, Navigation sliders get a number box and reset button and no longer cut the knob in half, and the Responsive Column Layout popup stays on screen on phones. Thanks to larrysansan for the reports
- **Translations** - The Lock alignment and confirmation options and the Toggle and More Info labels in the Actions tab are now translated

## Version 3.14.3-beta9

The ninth 3.14.3 beta fixes RSS feeds that showed "This address isn't an RSS, Atom or JSON feed" even though the address was right. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

**Update Ultra Card Connect to 1.12.3 too.** It passes on the whole feed instead of only the first part, and brings the Hub up to this beta.

### 🐛 Bug Fixes

- **RSS Feed: "not a feed" on some sites** - Ultra Card Connect only passed on the first few KB of a feed, so longer feeds such as hessenschau.de were cut off and couldn't be read. Connect 1.12.3 passes on the whole feed, and the module now also shows the complete headlines from a cut-off feed if you're still on an older Connect. Thanks to larrysansan for the report

## Version 3.14.3-beta8

The eighth 3.14.3 beta fixes the builder toolbar and makes the RSS Feed module read more news sites. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

No Ultra Card Connect update is needed for this beta. Connect 1.12.2 is still current.

### 🚀 New Features

- **RSS Feed: paste a web page** - If you paste a news page instead of its feed, the module now finds the feed that page links to and loads it

### 🐛 Bug Fixes

- **Builder toolbar: icons on a second row** - In a narrow editor, the keyboard shortcuts and full screen buttons dropped onto a line of their own. All toolbar icons now stay on one line. Thanks to larrysansan for the report
- **RSS Feed: "not a feed" error** - Feeds that use web-page characters such as `&nbsp;` or `&ouml;` now load instead of showing "This address isn't an RSS, Atom or JSON feed". Thanks to larrysansan for the report

## Version 3.14.3-beta7

The seventh 3.14.3 beta fixes the Lock, Text, Navigation and Toggle issues reported on Discord this weekend. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

No Ultra Card Connect update is needed for this beta. Connect 1.12.2 is still current.

### 🚀 New Features

- **Lock: slide to unlock in Compact** - The Compact layout now works with "Slide to unlock". The slider sits under the chip
- **Navigation: put stacks anywhere** - Drag a stack between your paths and the navigation bar keeps that order. Before, stacks always came after all the paths. Thanks to larrysansan for the request

### 🐛 Bug Fixes

- **Lock: buttons ignored Alignment** - With the name and state both hidden, the buttons always sat on the right. "Spread out" now centres them, and Left or Right moves them to that side. Thanks to larrysansan for the report
- **Lock: empty circle in Hero** - The Hero layout showed an empty circle when the icon was turned off. It's gone now. Thanks to larrysansan for the report
- **Text: icon jumped above the text** - Adding a tap, hold or double-tap action moved the icon above the text. It now stays in front of or behind the text as you set it. Thanks to larrysansan for the report
- **Toggle: title didn't update** - Turning "Show title" on or off, or changing the title, now updates the preview straight away, inside a Slider too. Thanks to larrysansan for the report
- **Navigation: slider knob cut off** - The editor sliders no longer cut the knob in half at 0. Thanks to larrysansan for the report
- **Translations** - The Lock alignment and confirmation options and the Toggle and More Info labels in the Actions tab are now translated

## Version 3.14.3-beta6

🎃 **Happy Halloween!** The sixth 3.14.3 beta is a treat, not a trick: it fixes cards going blank, brings the navigation bar back after a reload, gets Alarmo arming again and clears up a long list of editor issues reported on Discord. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

No Ultra Card Connect update is needed for this beta. Connect 1.12.2 is still current.

### 🚀 New Features

- **Accordion: title icon before or after** - Put the title icon in front of or behind the title. The icon, its position and its colour now sit together in one box
- **RSS Feed: clearer ticker settings** - In the Ticker layout, the image, summary and time options are greyed out with a note, because the ticker only shows headlines

### 🐛 Bug Fixes

- **Cards went blank** - A People, To-do, Weather, Vacuum or Climate module with no entity picked yet made the whole card disappear. The card now stays visible and the module asks you to pick an entity. Thanks to larrysansan for the report
- **Navigation bar missing after a reload** - An "All views" or "Current dashboard only" navigation bar only showed once you had opened the view its card is on. It now shows straight away after a browser reload on any view. Thanks to larrysansan for the report
- **Alarm Panel: Alarmo wouldn't arm** - The arm buttons called the wrong Home Assistant service, so nothing happened. They now arm your alarm, and Vacation mode is detected correctly. Thanks to larrysansan for the report
- **Calendar: wrong events** - Several Calendar modules on one dashboard could show each other's events. Each now keeps its own, updates as soon as you change calendars, and "Strip country" works in the table view and on addresses over several lines. Thanks to larrysansan for the report
- **Energy Display: Show icons did nothing** - Icons now show in both the circle and box layouts. Thanks to larrysansan for the report
- **Select Input: raw option names** - Options now show the translated names Home Assistant uses, and the dropdown list follows your theme colours. Thanks to larrysansan for the report
- **Editor fixes** - Number boxes are wider so values aren't cut off, long descriptions wrap instead of ending in "…", global actions set to "Nothing" show it, the Navigation offset and spacing sliders get a number box and reset button, the full-screen toolbar wraps on narrower screens, and the Responsive Column Layout popup stays on screen on phones. Thanks to larrysansan for the reports

## Version 3.14.3-beta5

The fifth 3.14.3 beta fixes several bugs reported on Discord and adds RSS feed tabs, a news ticker, a "Current dashboard only" Navigation option and Accordion title icons. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

**Update Ultra Card Connect to 1.12.2 too.** It gets RSS feeds through from more sites that turn away Home Assistant, and brings the Hub up to this beta.

### 🚀 New Features

- **RSS Feed: feeds as tabs** - Show each feed in its own tab, with an optional "All" tab. Give every feed its own name, icon and colour, and move feeds up or down to change their order
- **RSS Feed: ticker layout** - A new Ticker layout scrolls the latest headlines across the card, with a speed setting. It pauses when you hover and stays still if your device asks for reduced motion
- **Navigation: Current dashboard only** - A new scope shows the navigation bar on every view of the dashboard you added it to, but not on your other dashboards
- **Accordion: title icon** - Add an icon in front of the Accordion title, with its own colour
- **Variables in entity fields** - Entity fields that support variables now have a "Use a variable" list. When a field uses a variable, a chip shows which entity it points to, with an Unlink button to go back to a fixed entity

### 🐛 Bug Fixes

- **Lock: icon-only lock not centred** - A Lock showing only its icon now sits in the centre (or left/right if you choose) without extra padding, and a transparent background really is transparent. Thanks to larrysansan for the report
- **Alarm Panel: arm modes didn't match the alarm** - The arm-mode switches now start from what your alarm says it supports (this helps Alarmo), the standard layout shows every mode you enable, and the compact layout now follows your arm modes too. Thanks to larrysansan for the report
- **Hidden modules came back after switching views** - Modules hidden by entity state showed up again after moving to another view and back. They now stay hidden. Thanks to larrysansan for the report
- **Layout names not shown in the editor** - Names you give to Horizontal, Vertical, Tabs, Accordion and other layouts now show in the layout tree. Thanks to larrysansan for the report
- **Editor toolbar misaligned in full screen** - The toolbar now wraps and shows only icons when the editor is narrow. Thanks to larrysansan for the report

## Version 3.14.3-beta4

The fourth 3.14.3 beta adds visibility settings for the whole card and updates German translations. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Card Settings: Visibility for the whole card** - The old "Visible to Users" section is now "Visibility", with the same options rows and modules have: Visible to Users, Hide on Devices, and display conditions (entity state, attribute, time or template). While you edit, a hidden card stays visible but faded so you can still change it

### 🔧 Improvements

- **German translations** - Better wording for the Lock and QR Code modules, and the 3D Printer module is now translated. Thanks to larrysansan
- **Library updates** - Updated the drag-and-drop, text editor and build tools the card uses. Nothing should look different

## Version 3.14.3-beta3

The third 3.14.3 beta fixes RSS feeds from sites that block Home Assistant and makes the Lock slider follow your colours. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

**Update Ultra Card Connect to 1.12.1 too.** It fixes loading feeds from news sites that turn away Home Assistant.

### 🐛 Bug Fixes

- **RSS Feed: some news feeds wouldn't load** - Several big news sites (heise, Focus, Zeit, FAZ, Stern) refuse feed requests that don't look like a browser. Connect 1.12.1 now fetches feeds like a browser does, and if Connect still can't get a feed, the card tries loading it straight from the browser before showing an error. Thanks to larrysansan for the report
- **Lock: slide-to-unlock stayed blue** - With Locked / Unlocked colours set, the buttons took the colour but the swipe slider kept the theme's blue. The slider now follows your Locked / Unlocked colours too. Thanks to larrysansan for the report

## Version 3.14.3-beta2

The second 3.14.3 beta adds a free RSS Feed module, many new QR code types, separator icons and more Lock styling, and fixes link underlines and Stack alignment. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

**Update Ultra Card Connect to 1.12.0 too.** The RSS Feed module loads feeds through Connect, so it can read sites that block being loaded straight from a dashboard.

### 🚀 New Features

- **RSS Feed module (free)** - Paste one or more RSS, Atom or JSON Feed links and get the latest headlines, merged newest first. Choose a list with thumbnails, compact headlines or large image cards, with optional summaries, time ago and feed name. Keyword filters and an age limit hide what you don't want. Thanks to larrysansan for the idea
- **QR Code: content types** - Pick what the code is for and fill in the fields: Wi-Fi, a map location or route (from an entity or an address), WhatsApp, phone, text message, email, a contact card (name from a person entity), what a Spotify player is playing, or a social profile. Thanks to larrysansan for the idea
- **Separator: icon and alignment** - Add an icon before or after the separator text, with its own size and colour, and place the text and icon left, centre or right. Leave the text empty for an icon-only separator. Thanks to larrysansan for the idea
- **Calendar: open locations in a maps app** - New "Open location in" setting makes an event's location tappable, opening it in Google Maps, Apple Maps, OpenStreetMap or Waze. Thanks to larrysansan for the idea

### 🔧 Improvements

- **Lock: name, icons and colours** - New Name field, a searchable icon picker, a separate Unlocked icon, and Locked / Unlocked colours for the icon, ring, glow, button and badge. Card colour sets the background. The Design tab's text colour, size, weight, font and alignment now apply to the Lock. Thanks to larrysansan for the requests
- **Stack: one anchor for all layers** - Each Stack layer has its own anchor. A new "Use this anchor for all layers" button copies the selected layer's anchor and offsets to every layer in one click. Thanks to Martin for the report

### 🐛 Bug Fixes

- **Text links stuck blue and underlined** - Links in the Text module always got an underline in the theme colour, even after you coloured the link. The underline now takes the link's colour, and a new "Underline links" switch turns it off. Thanks to larrysansan for the report
- **Lock PIN hint too wide** - The PIN keypad's hint text now fits on one line in longer languages

## Version 3.14.3-beta1

The first 3.14.3 beta lets you unlock a Lock module by tapping the card, adds a PIN you set in the card, and fixes Popups triggered by a module. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Lock: unlock with a PIN** - Set "Unlock with" to "Enter a PIN" and type a PIN of at least 4 digits in the editor. Unlock and Open then show a keypad and only go ahead with the right PIN; a wrong one shakes and lets you try again. The PIN is checked in the card and never sent to the lock, so it works with any lock. Thanks to larrysansan for the idea
- **Lock: tap the card to lock and unlock** - The Lock module's Tap, Hold and Double tap actions now work. Set one to Toggle and tapping the card locks or unlocks, going through your "Unlock with" choice (pattern, PIN or confirmation) first. Handy with the lock / unlock buttons hidden for an icon-only lock

### 🐛 Bug Fixes

- **Pattern unlock in icon-only mode** - With the lock / unlock buttons hidden, there was no way to reach the pattern. Tapping the card (Tap action set to Toggle) now asks for it. With Slide to unlock, a tap outside the slider always asks for confirmation first. Thanks to larrysansan for the report
- **Popup "Trigger via Module" with Tap action None** - A popup set to open from a module didn't open when that module's Tap action was None. It now opens on tap. Thanks to Steve Markus for the report

## Version 3.14.2

Stable 3.14.2 brings everything from the eight 3.14.2 betas into one release. The Lock module can now ask for a slide, a PIN code or a drawn pattern before it unlocks, the weather modules read your own station sensors and get a wind compass, hourly forecasts and charts, and global variables sync across your devices. Hidden cards now close up properly, and cameras work again inside Horizontal containers, Popups and Drawers. Thanks to everyone who tested the betas, and especially to larrysansan for most of the ideas and bug reports in this release.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

**Using the Hub?** The Hub's new global variable search and groups come with Ultra Card Connect 1.11.0, released alongside this version.

### 🚀 New Features

- **Lock: slide to unlock** - Set "Unlock with" to Slide and the Unlock and Open buttons become sliders, so a stray tap can't unlock the door. Works in the Hero and Standard layouts. The slider knob icon switches from locked to unlocked when you reach the end
- **Lock: PIN code keypad** - "Ask for PIN code" shows a keypad and sends the code to the lock, so locks that need a code now work from the card. Automatic asks only when the lock needs one
- **Lock: draw a pattern to unlock** - Set "Unlock with" to "Draw a pattern" and draw your pattern (at least 4 dots) in the editor. Unlock and Open then ask for the pattern first, like a phone's lock screen. The pattern is saved in the dashboard, so it stops accidental unlocks but isn't a real password
- **Lock "Show lock / unlock buttons"** - New Display option to hide the Lock and Unlock buttons, for example for a status-only lock
- **Weather station sensors** - Weather and Animated Weather can read temperature, humidity, feels like, dew point, pressure, wind, gust, rain and UV from your own sensors. A sensor wins over the weather entity and falls back to it when unavailable
- **Wind compass and more weather details** - Weather shows a wind direction arrow and optional feels like, gust, pressure, rain, UV and dew point. Animated Weather gets the same items plus a wind compass dial. New items stay off unless you turn them on
- **Hourly forecast and forecast charts** - Animated Forecast can start on hourly, open a day's hours when tapped, and show chart rows (chance of rain, rain, UV, temperature, wind) under the forecast. Each value picks Bars or Line, and arrows set their order. Graphs forecast mode adds Chance of Rain and UV Index
- **Animated Forecast: swipe for more** - Turn on "Swipe for More" to scroll sideways through up to 14 days or 48 hours
- **Animated Forecast: colour by value** - Set Colors to "By Value" to colour bars and lines by their value: UV by the WHO scale, temperature from blue to red, rain from light to dark blue, wind from green to red
- **Animated Forecast: Hour Number Only** - Shows just the hour (for example "14") instead of "14 Uhr" or "2 PM" in hourly forecasts
- **Global variables on every device** - Global Custom Variables are now saved to your Home Assistant user, so every browser and the companion app you sign in with gets the same set. If two devices have different copies, the newest one wins
- **Make a card variable global** - Card variables have a new globe button that moves them to your global variables, so every card can use them
- **Search entities and group global variables** - The Entity field in the Hub's Variables tab searches by entity ID or name as you type, and global variables can have a Group with filter chips to show one group at a time (needs Ultra Card Connect 1.11.0)
- **Navigation: visibility per item** - Each path and stack has a Visibility section: Visible to Users, Hide on Devices (the same Desktop, Laptop, Tablet and Mobile picker as other modules), and Show only when an entity is (or isn't) a state
- **Update Monitor "Hide when up to date"** - Hides the module on the dashboard when no updates are pending
- **Camera Live / Snapshot badge** - Optional small badge in the top corner showing whether the camera is live or a snapshot

### 🔧 Improvements

- **State picker for condition values** - For "=" and "!=" conditions on an entity, the Value field now lists that entity's states (such as on/off) and still accepts a typed value. Applies to the Logic tab, Popup triggers, Accordion and Grid filters
- **Hidden rows stay visible in the editor** - Rows, columns and modules set to hide on the device you're editing on now show faded with a dashed outline in the card editor instead of disappearing
- **Lock alignment in every layout** - Left and Right now move the lock to that side in the Standard and Compact layouts too, not only Hero. Their default stays spread across the card and is now called "Spread out", so existing cards look the same
- **Clearer Lock "Show open button"** - The option is greyed out with a note when your lock can't unlatch, since the Open button can never show for it

### 🐛 Bug Fixes

- **Hidden Ultra Card leaving a gap** - When a card hides itself through Visible to Users, an entity condition, Logic or Hide on Devices, it now closes up instead of leaving an empty box or a gap in the sections view. Home Assistant always shows hidden cards while the dashboard is in edit mode
- **Cameras inside a Horizontal container** - A Camera set to a percentage width (the default 100%) now shows inside a Horizontal container instead of shrinking to nothing. Map, Weather Radar, Camera Grid and Stack modules are fixed too
- **Live cameras in Popups and Drawers** - A live Camera inside a Popup or Drawer now plays instead of staying blank, and modules inside a Popup get all of their styling
- **Camera after returning to the app** - A camera no longer shows the broken-image icon or goes blank after the app has been in the background
- **Toggle action on locks** - Toggle as a tap, hold or double-tap action now works on lock entities. Buttons and input buttons now get pressed and scenes get activated the same way
- **Visible to Users on Navigation** - Logic > Visible to Users now works on Navigation, Background, Video Background, Dynamic Weather and Living Canvas
- **Global variables in Logic conditions** - A $variable picked as a Logic condition entity showed "unknown entity" and never matched. Conditions now use card variables first, then global ones
- **Dynamic List and Action sources going stale** - Changing a To-do list template or an Action source kept showing the old result until the page was reloaded
- **Forecast line chart** - The line chart under Animated Forecast drew nothing, and once drawn its points drifted away from their columns. Both are fixed
- **Readable dropdowns in dark themes** - The add dropdowns in Lunar Phase hidden items and other list settings no longer show near-white text on a white list

## Version 3.14.2-beta8

The eighth 3.14.2 beta adds pattern unlock to the Lock module. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Lock: draw a pattern to unlock** - Set "Unlock with" to "Draw a pattern" and draw your pattern (at least 4 dots) in the editor. Unlock and Open then ask for the pattern first, like a phone's lock screen. A wrong pattern flashes red and nothing happens. The pattern is saved in the dashboard, so it stops accidental unlocks but isn't a real password. Thanks to larrysansan for the idea

## Version 3.14.2-beta7

The seventh 3.14.2 beta follows up on Discord feedback from beta6: hidden cards now close up for every kind of condition, Navigation uses the same Hide on Devices picker as other modules, and the Lock slider and Animated Forecast get a few extra options. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Animated Forecast: Bars or Line per value** - Each chart value (temperature, rain, UV, wind and so on) now picks its own Bars or Line style, so you can mix them in one chart
- **Animated Forecast: change the order** - Up and down arrows next to each chart value set the order the rows show in
- **Animated Forecast: Hour Number Only** - Shows just the hour (for example "14") instead of "14 Uhr" or "2 PM" in hourly forecasts. Thanks to larrysansan for all three ideas

### 🔧 Improvements

- **Navigation uses Hide on Devices** - Navigation items now use the same Desktop, Laptop, Tablet and Mobile picker as every other module. Existing desktop and mobile settings carry over
- **Lock slider icon** - The slider knob icon is centred and switches from a locked to an unlocked icon (or closed to open door) when you reach the end. Thanks to larrysansan for the idea

### 🐛 Bug Fixes

- **Hidden Ultra Card still leaving a gap** - beta6 only closed up the space for Visible to Users. Cards whose rows are all hidden by an entity condition, Logic or Hide on Devices now close up too. Note that Home Assistant always shows hidden cards while the dashboard is in edit mode. Thanks to larrysansan for reporting it

## Version 3.14.2-beta6

The sixth 3.14.2 beta works through the Discord feature requests and bug reports: slide to unlock and PIN codes for the Lock module, per-item visibility in Navigation, more forecast and colour by value in Animated Forecast, and easier global variables. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Lock: slide to unlock** - Set "Unlock with" to Slide and the Unlock and Open buttons become sliders, so a stray tap can't unlock the door. Works in the Hero and Standard layouts
- **Lock: PIN code keypad** - "Ask for PIN code" shows a keypad and sends the code to the lock, so locks that need a code now work from the card. Automatic asks only when the lock needs one. Thanks to larrysansan for the idea
- **Navigation: visibility per item** - Each path and stack has a Visibility section: Visible to Users, Hide on desktop or mobile, and Show only when an entity is (or isn't) a state
- **Animated Forecast: swipe for more** - Turn on "Swipe for More" to scroll sideways through up to 14 days or 48 hours. Forecast Days and Hours set how many show at once
- **Animated Forecast: colour by value** - Set Colors to "By Value" to colour bars and lines by their value: UV by the WHO scale, temperature from blue to red, rain from light to dark blue, wind from green to red. Thanks to larrysansan for the mockups
- **Make a card variable global** - Card variables have a new globe button that moves them to your global variables, so every card can use them
- **Search entities for global variables** - The Entity field in the Hub's Variables tab searches by entity ID or name as you type
- **Group global variables** - Global variables can have a Group, and the Hub shows filter chips so you can see one group at a time

### 🐛 Bug Fixes

- **Global variables in Logic conditions** - A $variable picked as a Logic condition entity showed "unknown entity" and never matched. Conditions now use card variables first, then global ones, and the editor shows which variable is in use. Thanks to larrysansan for reporting it
- **Dynamic List and Action sources going stale** - Changing a To-do list template or an Action source kept showing the old result until the page was reloaded
- **Animated Forecast line chart missing** - The line chart style drew nothing because the chart had no size
- **Hidden Ultra Card leaving a gap** - When an Ultra Card hides itself through its conditions, Home Assistant's sections view now closes up the empty space

## Version 3.14.2-beta5

The fifth 3.14.2 beta makes the Lock module's Alignment setting work in every layout. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Lock alignment in Standard and Compact** - Alignment only worked in the Hero layout. Left and Right now move the lock to that side in the Standard and Compact layouts too. Their default stays spread across the card and is now called "Spread out", so existing cards look the same. Thanks to larrysansan for reporting it

## Version 3.14.2-beta4

The fourth 3.14.2 beta syncs global variables across your devices, adds button options to the Lock module, and fixes two things reported in Discord. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Global variables on every device** - Global Custom Variables are now saved to your Home Assistant user, so every browser and the companion app you sign in with gets the same set. Before, they only lived in the browser where you made them. If two devices have different copies, the newest one wins
- **Lock "Show lock / unlock buttons"** - New Display option to hide the Lock and Unlock buttons, for example for a status-only lock. Works in the hero, standard and compact layouts

### 🔧 Improvements

- **Clearer Lock "Show open button"** - The option is greyed out with a note when your lock can't unlatch (no Open feature), since the Open button can never show for it. Thanks to larrysansan for the question

### 🐛 Bug Fixes

- **No empty card for hidden users** - When Logic > Visible to Users hides everything in a card, column or row from the current user, it now collapses instead of leaving an empty box with its background and padding. Thanks to larrysansan for reporting it
- **Forecast line chart lines up** - The line chart under Animated Forecast now puts each point over its day or hour column instead of drifting toward the edges. Thanks to larrysansan for reporting it

## Version 3.14.2-beta3

The third 3.14.2 beta brings station sensors, a wind compass and forecast charts to the weather modules, fixes live cameras inside Popups and Drawers, and adds a few things asked for in Discord. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Weather station sensors** - Weather and Animated Weather can read temperature, humidity, feels like, dew point, pressure, wind, gust, rain and UV from your own sensors. A sensor wins over the weather entity and falls back to it when unavailable
- **Wind compass and more weather details** - Weather shows a wind direction arrow and optional feels like, gust, pressure, rain, UV and dew point. Animated Weather gets the same items plus a wind compass dial. New items stay off unless you turn them on, so existing cards don't change
- **Hourly forecast and forecast charts** - Animated Forecast can start on hourly, open a day's hours when tapped, and show bar or line chart rows (chance of rain, rain, UV, temperature, wind) under the forecast. Graphs forecast mode adds Chance of Rain and UV Index
- **Update Monitor "Hide when up to date"** - Hides the module on the dashboard when no updates are pending. Thanks to larrysansan for the idea
- **Camera Live / Snapshot badge** - Optional small badge in the top corner showing whether the camera is live or a snapshot. Thanks to larrysansan for the idea

### 🔧 Improvements

- **State picker for condition values** - For "=" and "!=" conditions on an entity, the Value field now lists that entity's states (such as on/off) and still accepts a typed value. Applies to the Logic tab, Popup triggers, Accordion and Grid filters. Thanks to larrysansan for the idea
- **Hidden rows stay visible in the editor** - Rows, columns and modules set to hide on the device you're editing on now show faded with a dashed outline in the card editor instead of disappearing. Thanks to larrysansan for reporting it

### 🐛 Bug Fixes

- **Readable dropdowns in dark themes** - The add dropdowns in Lunar Phase hidden items and other list settings no longer show near-white text on a white list. Thanks to larrysansan for reporting it
- **Camera after returning to the app** - A camera no longer shows the broken-image icon or goes blank after the app has been in the background. Snapshots keep the last good frame and fetch a fresh link, and live streams restart after 30 seconds away. Thanks to larrysansan for reporting it
- **Live cameras in Popups and Drawers** - A live Camera inside a Popup or Drawer now plays instead of staying blank on current Home Assistant versions
- **Styling inside Popups** - Modules inside a Popup now get all of their styling, matching Drawers

## Version 3.14.2-beta2

The second 3.14.2 beta fixes the Toggle action on locks and makes Visible to Users work on Navigation and other overlay modules. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Toggle action on locks** - Toggle as a tap, hold or double-tap action now works on lock entities: a locked lock unlocks and any other lock locks. Before, nothing happened. Buttons and input buttons now get pressed and scenes get activated the same way. Thanks to larrysansan for reporting it
- **Visible to Users on Navigation** - Logic > Visible to Users (Show only for / Hide for) now works on Navigation, Background, Video Background, Dynamic Weather and Living Canvas, including user visibility set on their row or column. Thanks to larrysansan for reporting it

## Version 3.14.2-beta1

The first 3.14.2 beta fixes cameras, maps and radar that disappeared inside a Horizontal container. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Cameras inside a Horizontal container** - A Camera set to a percentage width (the default 100%) now shows inside a Horizontal container instead of shrinking to nothing. Map, Weather Radar, Camera Grid and Stack modules had the same problem and are fixed too. They share the row when there's room and move onto their own line on narrow screens

## Version 3.14.1

Stable 3.14.1 makes Ultra Card much lighter on ultracard.io and brings the 3.14.1 beta fix for cards inside Drawers and Popups. The presets and themes catalogs are now cached for hours instead of minutes and are shared by every card on the page, so a dashboard no longer asks ultracard.io for the same list over and over.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🔧 Improvements

- **Far fewer requests to ultracard.io** - The community presets catalog is cached for 6 hours instead of 5 minutes, and every card on a dashboard shares one request. Opening the Presets tab uses the cached list; the refresh button still loads a fresh one
- **Gentler when ultracard.io is busy** - If loading presets fails, Ultra Card waits before trying again (from 5 minutes up to 6 hours) and shows the presets it already has, instead of retrying through several fallback routes at once
- **Account tab and themes load from cache** - Billing details in the Hub's Account tab are reused for 10 minutes, and the themes catalog for an hour

### 🐛 Bug Fixes

- **More info from cards in a Drawer or Popup** - A Home Assistant card inside a Drawer or Popup, such as a tile card set to "More info", now opens the entity's detail view when tapped; before, nothing happened. The same fix applies to other dialogs and actions those cards open. Thanks to larrysansan for reporting it

## Version 3.14.1-beta1

The first 3.14.1 beta fixes cards inside a Drawer or Popup that couldn't open Home Assistant's detail view. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **More info from cards in a Drawer or Popup** - A Home Assistant card inside a Drawer or Popup, such as a tile card set to "More info", now opens the entity's detail view when tapped; before, nothing happened. The same fix applies to other dialogs and actions those cards open. Thanks to larrysansan for reporting it

## Version 3.14.0

Stable 3.14.0 brings everything from the eleven 3.14.0 betas into one release. There are five new modules (Weather Radar, Floorplan and Irrigation for everyone; Energy Price & EV and Linked Row for Pro), a big FreeSpace update with undo, auto height, locking, grouping and fit to screen, and a Camera that works as a video doorbell. The editor is much faster to type in, dashboards repaint less, and every module was checked for readability in light and dark themes. Thanks to everyone who tested the betas and reported issues on GitHub and Discord, to larrysansan for nearly 1,200 German translations, and to Open-Meteo for letting Ultra Card use their weather map layer.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Added the Weather Radar module** - An animated radar loop over a map centered on your home, an entity or coordinates, with play/pause, a timeline scrubber, a Light to Heavy legend, a full screen button with pan and zoom, and a map that follows your light or dark theme. RainViewer's free radar is the default, so no key or account is needed
- **Weather layers on the radar map** - Under "Weather layer", show Temperature, Precipitation, Wind, Clouds or Air quality (PM2.5) under the radar for the current hour, free from Open-Meteo with no key; "Auto" picks the most detailed weather model for your area. These are model forecasts, not radar
- **More radar sources** - Choose OpenWeather (keys with Weather Maps 2.0 get an hourly loop with three forecast hours) or Rainbow.ai (current rain plus a 2-hour forecast in half-hour steps) and enter your own key
- **Google, Mapbox and MapTiler maps** - Draw the radar over Google Maps, Mapbox or MapTiler in light, dark, streets or satellite with your own key; Esri stays the free default and takes over again if a key is refused
- **Added the Floorplan module** - Upload a picture of your floor plan and drop entities on it; icons change with state, lights glow in their own colour, and rooms can fill with colour while something in them is on
- **Added the Irrigation module** - Sprinkler and valve zones from any integration (OpenSprinkler, Rachio, Irrigation Unlimited, B-hyve or plain switches) with timed runs, remaining time, rain delay, rain sensor, next run, flow, water used and soil moisture
- **Added the Energy Price & EV module (Pro)** - Pick your Nord Pool, Tibber, Octopus, ENTSO-e, Energi Data Service or Amber price sensor and get today's and tomorrow's price curve, cheap and expensive hours, the cheapest time to run an appliance, and an EV charge plan that reaches your target by departure
- **Added the Linked Row module (Pro)** - Build a row of modules once, show it on any dashboard, and edit it in one place to update every copy; shared through Ultra Card Connect 1.10.0 or later, and it keeps working from its saved copy if Connect is missing or offline
- **Camera action buttons** - Add buttons over the camera feed, such as unlocking the front door, opening a gate or switching on a porch light; they also show in the fullscreen view, locks ask for a second tap before they unlock, and the icon follows the entity
- **Go live on a doorbell ring** - Under Stream Mode, pick an entity in "Go Live When", such as a doorbell event, motion sensor or toggle helper, and a snapshot camera switches to a live stream while it's on, then stays live for the number of seconds you choose. If the browser blocks sound on a stream that starts by itself, it plays muted and the audio button turns the sound on
- **Clock time from an entity** - Pick a date or time entity under "Time from entity", such as when the dishwasher finishes or an `input_datetime` helper, and the Clock shows that time instead of the current one
- **Full screen Map** - Turn on "Full Screen Button" under Map Controls to open the map full screen with pan and zoom; it's on for new Map modules and off for existing ones
- **Hide when empty for Battery Monitor** - The module disappears when no batteries match, for example when "Show only below low threshold" is on and every battery is fine, and a column, row or card left with nothing to show hides too, so no gap is left. It always stays visible while editing ([#156](https://github.com/WJDDesigns/Ultra-Card/issues/156))
- **Ultra Card in "Add to dashboard > By entity"** - Pick an entity in Home Assistant's Add to dashboard dialog and Ultra Card offers ready-made cards for it, such as light buttons or sliders, a thermostat, a graph or a gauge; Pro modules are only offered to Pro users
- **FreeSpace Undo and Redo** - Toolbar buttons plus Ctrl+Z and Ctrl+Shift+Z step back through every change to the view while you edit it, including Use Desktop, deletes and edits made in Home Assistant's card editor
- **FreeSpace Auto height** - A card can grow and shrink with its content instead of having a fixed height, and cards whose content is cut off show a "Cut off" badge while editing
- **FreeSpace Lock and Group** - Lock a card so it can't be moved or resized by accident, or group cards so clicking one selects and moves them all together
- **FreeSpace Hide on this screen** - Hide a card on Desktop, Laptop, Tablet or Phone; hidden cards stay visible, faded, while editing
- **FreeSpace canvas background** - An image (optionally a different one per screen size), colour or gradient behind the cards that moves and scales with them, so a floorplan stays lined up with the cards placed on it
- **FreeSpace Fit to screen** - A view setting that scales the whole layout to fill the screen with no scrolling, made for wall tablets
- **FreeSpace starter layouts** - An empty FreeSpace view offers Wall tablet, Phone home and Desktop overview layouts filled with your own lights, weather, camera, thermostat and media player
- **A "reload to finish updating" notice** - When HACS has installed a newer Ultra Card than the page is still running (the usual "clear your cache" problem), the editor says so and offers a Reload button
- **Undo after deleting** - Deleting a row, column or module shows a toast with Undo, so a mis-tap next to Duplicate is one click to reverse
- **Move up / Move down inside layouts** - Modules inside Horizontal, Vertical and nested layouts can be reordered from their ⋯ menu, which works on phones and tablets where dragging is unreliable
- **Presets button on the layout toolbar** - Opens the preset browser directly instead of only through Add Module
- **Pro lock cards explain why Pro isn't unlocking** - The card says whether Ultra Card Connect isn't installed, is signed out, needs you to sign in again, can't reach ultracard.io, or the subscription isn't active

### 🔧 Improvements

- **Much faster typing in the editor** - Edits are sent to Home Assistant once you pause instead of on every keystroke, and the dashboard behind the editor no longer redraws as you type
- **Undo groups your typing** - Edits within a moment of each other are one undo step, so typing a label no longer fills the history one letter at a time
- **Dashboards repaint less** - A clock showing seconds, a running timer, train or moon-phase module only refreshes its own card, a time condition checks once a minute, and an embedded card no longer triggers a dashboard scan every few seconds; idle repaints dropped by about a quarter to a third in testing
- **Smaller download** - The main file is about 5% smaller and the editor about 11% smaller; video and background effects load only on cards that use them
- **Keyboard and screen reader support in the editor** - Tree rows, colour swatches, chips and selector cards work with Enter and Space, menus and tabs are announced properly, there's a visible focus ring, and dialogs close with Escape and keep focus inside
- **Easier to read in light themes** - Editor headings, action headers, selected buttons and colour picker values read on white, and the layout tree's column and layout headers meet contrast guidelines
- **Better phone layouts and bigger tap targets** - Lock buttons drop under the title on phones, grid names wrap to two lines, and Climate +/−, moon-phase dots, slider dots and tree buttons are easier to tap
- **Readable text in more places** - Bar percentage labels, the Virtual Pet screen, UniFi setup badges and labels, printer status pills, activity feed and alarm badges, and the battery fleet count
- **New modules start ready to use** - Info binds a temperature sensor by default and Button has a default label
- **Consistent controls** - Row, column and card settings use the same switches, dropdowns and sliders as module settings; the icon colour picker no longer offers gradients, which icons can't show
- **FreeSpace editing helpers** - Lines and numbers show the distance to the nearest cards while dragging, Keep ratio (or holding Shift) keeps a card's proportions, and Snap to grid remembers how you left it
- **More of the editor is translated** - The Add Module, Cards, Presets and Favorites selectors, find-and-replace and snapshot dialogs, and new messages are available in all 16 languages
- **German translations** - Nearly 1,200 strings translated by community contributor larrysansan, and German now uses the formal "Sie" everywhere
- **Spinbox without an entity says so** - In the editor, a spinbox with no entity notes that its value only changes on screen and isn't saved

### 🐛 Bug Fixes

- **Fixed whole cards going blank before setup** - Area Summary, Boiler, Cleaning Zones, Dishwasher, Dryer, Range, Fridge, Washer, Dog Duty, Laundry Tracker, Plant Care, Solar Analytics, Sports Score, Status Summary and Train now show their "Select a…" placeholder instead of an "invalid configuration" message
- **Fixed "Access blocked" tiles in the Map module** - The default street style now loads Esri's street map instead of OpenStreetMap tiles, which were being blocked on Home Assistant dashboards
- **Fixed Slider Control showing 0 for covers and fans** - The bar now reads the cover position or fan speed instead of the on/off state
- **Fixed text lines running together** - Text modules with more than one paragraph show each paragraph on its own line again
- **Fixed the FreeSpace menu hiding behind cards** - The card options menu now always opens on top of other cards
- **Fixed intro animations inside layouts** - Modules inside a Horizontal, Vertical, Stack or Accordion layout now play their intro animation
- **Fixed animated clocks inside layouts not ticking** - Clocks nested in Horizontal, Tabs and other layouts now update
- **Fixed editor errors in 61 module editors** - Translation errors and snapshot/backup crashes in the editor are gone
- **Fixed duplicate Native Card ids** - Native cards added in quick succession could get the same id
- **Fixed a broken style rule in the Icon module** - A stray brace could stop the toggle slider style that followed it from applying
- **Fixed the responsive-scaling flash** - Cards with responsive scaling no longer flash to full size on every state change
- **Fixed popups** - Popups reposition when the window resizes, and dragging and resizing work on touch screens and with a pen
- **Fixed dialogs overflowing small phone screens**
- **Fixed the Vertical layout gap description** - It no longer says the gap is in rem when the unit picker shows px
- **Fixed the Ultra Card Hub logging an error after Ultra Card Connect is updated** while Home Assistant stays open

---

## Version 3.14.0-beta11

The eleventh 3.14.0 beta turns Rain Radar into Weather Radar: alongside the radar, the map can now show temperature, precipitation, wind, clouds or air quality for the current hour, free from Open-Meteo. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Weather layers on the radar map** - Pick a layer under the new "Weather layer" setting: Temperature, Precipitation, Wind, Clouds or Air quality (PM2.5); it draws under the radar for the current hour with a small legend, needs no account or key, and "Auto" picks the most detailed weather model for your area; these are model forecasts from Open-Meteo, not radar

### 🔧 Improvements

- **Rain Radar is now Weather Radar** - The module shows as Weather Radar in the module list; existing cards keep working with no changes
- **Thanks to Open-Meteo** - For letting Ultra Card use their weather map layer, and to the Discord member who suggested it

## Version 3.14.0-beta10

The tenth 3.14.0 beta fixes the Camera's "Go Live When" trigger, which could leave the card showing a still snapshot instead of the live stream. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Go Live When stuck on snapshot** - When a "Go Live When" entity switched the Camera to live, the stream could sit on a frozen frame until you reloaded the page or opened full screen; it now starts playing right away, and if the browser blocks sound on a stream that starts by itself, it plays muted and the audio button turns the sound on

## Version 3.14.0-beta9

The ninth 3.14.0 beta lets the Clock module show a time from an entity, such as when the dishwasher finishes, plays intro animations on modules inside layouts, and brings a big German translation update from the community. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Clock time from an entity** - Pick a date or time entity under "Time from entity", such as a timestamp sensor or an `input_datetime` helper, and the Clock shows that time instead of the current one; the date line shows only when the entity has a date, and the clock shows --:-- while the entity is unavailable

### 🔧 Improvements

- **German translations** - About 480 German strings updated or newly translated, thanks to larrysansan

### 🐛 Bug Fixes

- **Intro animations inside layouts** - Modules placed inside a Horizontal, Vertical, Stack or Accordion layout now play their intro animation, the same way they already do at the top level of a card; state animations keep working as before

## Version 3.14.0-beta8

The eighth 3.14.0 beta fixes two bugs reported on Discord: text with several lines showing all on one line, and the FreeSpace card menu opening underneath other cards. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Text lines run together** - Text modules with more than one paragraph showed every paragraph side by side on a single line; each paragraph is back on its own line, with left, center and right alignment working as before
- **FreeSpace menu hidden behind cards** - The card options menu (the ⋮ button or right-click) could open underneath other cards on the canvas; it now always shows on top, and the card goes back to its own layer when the menu closes

## Version 3.14.0-beta7

The seventh 3.14.0 beta turns the Camera module into a video doorbell: buttons over the feed that stay with you in fullscreen, and a live stream that starts by itself when someone rings. The Map module also gets the full screen button from Rain Radar. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Camera action buttons** - Add buttons over the camera feed in the new Action Buttons section, such as unlocking the front door, opening a gate or switching on a porch light; they also show at the bottom of the fullscreen view, locks ask for a second tap before they unlock, and the icon follows the entity, such as an open or closed lock
- **Go live on a doorbell ring** - Under Stream Mode, pick an entity in "Go Live When", such as a doorbell event, motion sensor or toggle helper, and a snapshot camera switches to a live stream while it's on, then stays live for the number of seconds you choose before dropping back
- **Full screen Map** - Turn on "Full Screen Button" under Map Controls to open the map full screen with pan and zoom; it's on for new Map modules and off for existing ones

### 🔧 Improvements

- **Doorbell ideas from the community** - Thanks to the Discord member who set up a Ring doorbell and suggested the lock button, full screen Map and live stream switching

## Version 3.14.0-beta6

The sixth 3.14.0 beta adds Rainbow.ai as a Rain Radar source with a 2-hour rain forecast, and a "Hide when empty" option to the Battery Monitor, so a battery list with nothing to show no longer leaves an empty panel or a gap on your dashboard. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Rainbow.ai radar source with forecast** - Choose Rainbow.ai under Map and radar and enter your own key from developer.rainbow.ai to see the current rain plus a 2-hour forecast in half-hour steps; Rainbow.ai includes 30,000 map tiles a month at no cost and bills your account for more, and RainViewer stays the free default
- **Hide when empty for Battery Monitor** - Turn it on in the General tab and the module disappears from the dashboard when no batteries match, for example when "Show only below low threshold" is on and every battery is fine; a column, row or whole card left with nothing to show hides too, so no gap is left between cards. It always stays visible while editing

### 🔧 Improvements

- **Requested on GitHub** - Thanks to jrdeee for suggesting hiding empty modules (#156)
- **Rain Radar ideas from the community** - Thanks to larrysansan for suggesting a radar source with a free forecast

## Version 3.14.0-beta5

The fifth 3.14.0 beta builds on the new Rain Radar module with a full screen view, OpenWeather as an optional radar source, and Google, Mapbox or MapTiler maps underneath. Ultra Card also now shows up in Home Assistant's "Add to dashboard > By entity" picker. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Full screen Rain Radar** - A button in the top right corner opens the radar full screen with pan and zoom, and the same button minimizes it again; it can be turned off under Display
- **OpenWeather radar source** - Choose OpenWeather under Map and radar and enter your own API key; keys with Weather Maps 2.0 get an hourly loop with three forecast hours, other keys show the current rain, and RainViewer stays the free default
- **Google, Mapbox and MapTiler maps** - Pick a map provider and enter your own key to draw the radar over Google Maps, Mapbox or MapTiler in light, dark, streets or satellite; Esri stays the free default and takes over again if a key is refused
- **Ultra Card in "Add to dashboard > By entity"** - Pick an entity in Home Assistant's Add to dashboard dialog and Ultra Card now offers ready-made cards for it, such as light buttons or sliders, a thermostat, a graph or a gauge; Pro modules are only offered to Pro users

### 🔧 Improvements

- **Rain Radar ideas from the community** - Full screen and OpenWeather support were suggested by larrysansan on Discord

### 🐛 Bug Fixes

- **Fixed Slider Control showing 0 for covers and fans** - The bar now reads the cover position or fan speed instead of the on/off state

## Version 3.14.0-beta4

The fourth 3.14.0 beta adds the new Rain Radar module, fixes the Map module's "Access blocked" street maps, and brings another large batch of German translations from the community. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Added the Rain Radar module** - An animated radar loop of the last two hours over a map centered on your home, an entity or coordinates, with play/pause, a timeline scrubber, a Light to Heavy legend and a map that follows your light or dark theme; uses RainViewer's free radar, so no API key or account is needed

### 🔧 Improvements

- **More German translations** - 392 more strings translated by community contributor larrysansan, covering Energy Price & EV, Floorplan, Linked Row, preset sharing and the Themes hub, bringing German to about 65%
- **German uses the formal "Sie" everywhere** - Nine strings that said "du" now match the rest of the German translation

### 🐛 Bug Fixes

- **Fixed "Access blocked" tiles in the Map module** - The default street style now loads Esri's street map instead of OpenStreetMap tiles, which were being blocked on Home Assistant dashboards

## Version 3.14.0-beta3

The third 3.14.0 beta is a big FreeSpace update: undo and redo, cards that grow with their content, locking, grouping, hiding cards on some screen sizes, a canvas background for floorplans, and a fit-to-screen mode for wall tablets. It also brings a large batch of German translations from the community. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Added Undo and Redo to FreeSpace** - Toolbar buttons plus Ctrl+Z and Ctrl+Shift+Z step back through every change to the view while you edit it, including Use Desktop, deletes and edits made in Home Assistant's card editor
- **Added Auto height to FreeSpace cards** - A card can grow and shrink with its content instead of having a fixed height, and cards whose content is cut off show a "Cut off" badge while editing
- **Added Lock and Group to FreeSpace** - Lock a card so it can't be moved or resized by accident, or group cards so clicking one selects and moves them all together
- **Added Hide on this screen to FreeSpace** - Hide a card on Desktop, Laptop, Tablet or Phone; hidden cards stay visible, faded, while editing
- **Added a FreeSpace canvas background** - An image (optionally a different one per screen size), colour or gradient behind the cards that moves and scales with them, so a floorplan stays lined up with the cards placed on it
- **Added Fit to screen for FreeSpace** - A view setting that scales the whole layout to fill the screen with no scrolling, made for wall tablets
- **Added FreeSpace starter layouts** - An empty FreeSpace view offers Wall tablet, Phone home and Desktop overview layouts filled with your own lights, weather, camera, thermostat and media player

### 🔧 Improvements

- **FreeSpace shows spacing while dragging** - Lines and numbers show the distance to the nearest cards as you drag or resize
- **FreeSpace can keep a card's proportions** - Turn on Keep ratio, or hold Shift while resizing
- **FreeSpace remembers Snap to grid** - The toggle stays the way you left it in this browser
- **More German translations** - 304 more strings translated by community contributor larrysansan, bringing German to about 58%

## Version 3.14.0-beta2

The second 3.14.0 beta adds four new modules: Floorplan and Irrigation for everyone, and Energy Price & EV and Linked Row for Pro. It also fixes a long list of editor and readability problems found by testing every module in light and dark themes on desktop and phone sizes. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Added the Floorplan module** - Upload a picture of your floor plan and drop entities on it; icons change with state, lights glow in their own colour, and rooms can fill with colour while something in them is on
- **Added the Irrigation module** - Sprinkler and valve zones from any integration (OpenSprinkler, Rachio, Irrigation Unlimited, B-hyve or plain switches) with timed runs, remaining time, rain delay, rain sensor, next run, flow, water used and soil moisture
- **Added the Energy Price & EV module (Pro)** - Pick your Nord Pool, Tibber, Octopus, ENTSO-e, Energi Data Service or Amber price sensor and get today's and tomorrow's price curve, cheap and expensive hours, the cheapest time to run an appliance, and an EV charge plan that reaches your target by departure
- **Added the Linked Row module (Pro)** - Build a row of modules once, show it on any dashboard, and edit it in one place to update every copy; shared through Ultra Card Connect 1.10.0 or later, and it keeps working from its saved copy if Connect is missing or offline

### 🔧 Improvements

- **Easier to read in light themes** - Editor section headings, action headers and selected buttons use a deeper blue that reads on white, and colour picker values are readable in every module editor
- **Better phone layouts** - Lock buttons drop under the title on phones so the full name shows, and grid names wrap to two lines instead of being cut off
- **Bigger tap targets** - Climate +/−, moon-phase dots and slider dots are easier to tap
- **New modules start ready to use** - Info binds a temperature sensor by default and Button has a default label
- **Readable text in more places** - Bar percentage labels, the Virtual Pet screen, UniFi setup badges and labels on light themes, printer status pills, activity feed and alarm badges, and the battery fleet count

### 🐛 Bug Fixes

- **Fixed whole cards going blank before setup** - Area Summary, Boiler, Cleaning Zones, Dishwasher, Dryer, Range, Fridge, Washer, Dog Duty, Laundry Tracker, Plant Care, Solar Analytics, Sports Score, Status Summary and Train could make the entire card render nothing (and show an "invalid configuration" message) until they were configured; they now show their "Select a…" placeholder
- **Fixed editor errors in 61 module editors** - Translation errors and snapshot/backup crashes in the editor are gone
- **Fixed the Vertical layout gap description** - It no longer says the gap is in rem when the unit picker shows px

## Version 3.14.0-beta1

The first 3.14.0 beta is a speed and polish release. Typing in the card editor no longer makes Home Assistant and every card on the dashboard redo their work on each keystroke, undo now steps back one edit instead of one letter, and dashboards with clocks, timers or embedded cards repaint far less. It also adds keyboard and screen reader support across the editor, a "reload to finish updating" notice, and clearer messages when Pro isn't unlocking. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 150 files in that folder after updating is normal.

### 🚀 New Features

- **Added a "reload to finish updating" notice** - When HACS has installed a newer Ultra Card than the page is still running (the usual "clear your cache" problem), the editor says so and offers a Reload button
- **Added Undo after deleting** - Deleting a row, column or module shows a toast with Undo, so a mis-tap next to Duplicate is one click to reverse
- **Added Move up / Move down for modules inside layouts** - Modules inside Horizontal, Vertical and nested layouts can be reordered from their ⋯ menu, which works on phones and tablets where dragging is unreliable
- **Added a Presets button to the layout toolbar** - Opens the preset browser directly instead of only through Add Module
- **Pro lock cards explain why Pro isn't unlocking** - When a Pro module is locked, the card says whether Ultra Card Connect isn't installed, is signed out, needs you to sign in again, can't reach ultracard.io, or the subscription isn't active

### 🔧 Improvements

- **Much faster typing in the editor** - Edits are sent to Home Assistant once you pause instead of on every keystroke (30 characters went from 30 updates to 1 in testing), and the dashboard behind the editor no longer redraws as you type
- **Undo groups your typing** - Edits within a moment of each other are one undo step, so typing a label no longer fills the history one letter at a time
- **Dashboards repaint less** - A clock showing seconds, a running timer, train or moon-phase module only refreshes its own card, not every Ultra Card on the page; a card with a time condition checks once a minute instead of on every state change; an embedded card no longer triggers a dashboard scan every few seconds. In testing, idle repaints dropped by about a quarter to a third
- **Smaller download** - The main file is about 5% smaller and the editor about 11% smaller; video and background effects load only on cards that use them
- **Keyboard and screen reader support in the editor** - Tree rows, colour swatches, chips and selector cards work with Enter and Space, menus and tabs are announced properly, there's a visible focus ring, and dialogs close with Escape and keep focus inside while open
- **Easier to read layout tree** - Column and layout headers use darker orange and green so their white text meets contrast guidelines; buttons are larger on touch screens
- **More of the editor is translated** - The Add Module, Cards, Presets and Favorites selectors, the find-and-replace and snapshot dialogs, and new messages are available in all 16 languages
- **Consistent controls** - Row, column and card settings use the same switches, dropdowns and sliders as module settings; the icon colour picker no longer offers gradients, which icons can't show
- **Spinbox without an entity says so** - In the editor, a spinbox with no entity notes that its value only changes on screen and isn't saved

### 🐛 Bug Fixes

- **Fixed animated clocks inside layouts not ticking** - Clocks nested in Horizontal, Tabs and other layouts now update
- **Fixed duplicate Native Card ids** - Native cards added in quick succession could get the same id
- **Fixed a broken style rule in the Icon module** - A stray brace could stop the toggle slider style that followed it from applying
- **Fixed the responsive-scaling flash** - Cards with responsive scaling no longer flash to full size on every state change
- **Fixed popups not repositioning when the window resizes**
- **Fixed popup dragging and resizing on touch screens and with a pen**
- **Fixed dialogs overflowing small phone screens**
- **Fixed the Ultra Card Hub logging an error after Ultra Card Connect is updated** while Home Assistant stays open

---

## Version 3.13.3

Stable 3.13.3 fixes overlay HVAC dropdown menus that opened too narrow. Thanks to Konijntje on Discord for spotting it.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🐛 Bug Fixes

- **Fixed overlay dropdown menus cutting off their right padding** - When a dropdown's invisible title covers a label like "Off", the menu could open narrower than its options, so labels ran into the right edge. The menu is now wide enough for its options, with even padding on both sides, and stays centred under the label and arrow. No card changes are needed

## Version 3.13.2

Stable 3.13.2 adds Simplified Chinese, fixes BEKO / HomeWhiz washers that always showed Idle, and lets you drop modules and cards into a Grid or other layout inside a Tabs section. Thanks to [@IBeanCN](https://github.com/IBeanCN) for the Chinese translation and to everyone who reported these issues.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **Added Simplified Chinese** - The editor and Hub follow Home Assistant when it's set to Chinese (Simplified) ([#151](https://github.com/WJDDesigns/Ultra-Card/pull/151))
- **Added a FreeSpace docs link in the Hub** - The FreeSpace card on the Hub home tab links to the new guide at [ultracard.io/freespace](https://ultracard.io/freespace/)

### 🔧 Improvements

- **Appliance module understands more washer states** - States from integrations that prefix their values, like HomeWhiz's `device_state_running` or `washer_substate_remove_laundry`, are recognised. A `*_sub_state` sensor is linked as the job state automatically, and its label reads "Remove Laundry" instead of the raw value
- **Updated libraries** - Lit, DOMPurify and the code editor are on their latest patch releases

### 🐛 Bug Fixes

- **Fixed BEKO / HomeWhiz washers always showing Idle** - The washer now shows Running, Paused and Done for HomeWhiz devices. A finished cycle shows Done until you empty it ([#147](https://github.com/WJDDesigns/Ultra-Card/issues/147))
- **Fixed adding modules and cards to a layout inside a Tabs section** - Dragging a module onto a Grid, Horizontal or Vertical layout inside a Tabs section now drops it inside the layout. Cards picked from the Cards tab land there too, instead of in the column ([#148](https://github.com/WJDDesigns/Ultra-Card/issues/148))

## Version 3.13.1

Stable 3.13.1 brings every fix since 3.13.0 into one release, so beta and stable users are on the same build again. Overlay HVAC dropdowns open correctly and centred under what you see, Drawer triggers get Popup's alignment and icon styling, the Text module's link box and gradients work, graphs on long-open dashboards stay fresh, and FreeSpace handles Laptop and Tablet better. Thanks to everyone who tested the betas and reported issues on Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added left / centre / right alignment on Drawer triggers** - Drawer now has the same alignment row as Popup, so Icon Only and the button can sit left, centre or right. Existing cards stay on the left
- **Added icon size, background and padding on Drawer Icon Only** - Set the icon size and choose None, Circle or Rounded square behind it, with a padding slider, like the Popup trigger. Existing Icon Only drawers keep their circle
- **FreeSpace Laptop and Tablet fit the Desktop layout** - On Use Desktop, Laptop and Tablet now show the Desktop layout shrunk to fit the screen and centred. Cards are never made bigger. In edit mode this is a preview; choose Custom to arrange that screen size, and it starts from exactly what you saw
- **FreeSpace Align to Canvas** - With several cards selected, the toolbar has a Selection / Canvas switch. Canvas moves the cards together as one block to the left, centre, right or top of the canvas, keeping their spacing
- **FreeSpace Reset to Desktop** - On Laptop, Tablet or Phone, the toolbar can put the selected cards back where Desktop has them, shrunk to fit that screen size

### 🔧 Improvements

- **One place for text alignment** - The rich text toolbar no longer has its own alignment buttons. Alignment lives in the Design tab, so the two can't disagree. Existing aligned text still shows as before
- **More editor text is translated** - Animation settings, Duration and the native card settings headers now follow your Home Assistant language, with German filled in

### 🐛 Bug Fixes

- **Fixed overlay HVAC mode menus clipping or landing in the wrong place** - Chevron-only dropdowns portaled onto the dashboard were measured before they laid out, so heat / cool / dry / off were cut off. They now open wide enough to read, stay on screen, and open under their dropdown in the card editor too. Full-width and compact dropdowns are unchanged
- **Fixed blank-glyph dropdown spacers** - A closed title made of blank characters (such as Braille blanks) widens the tap area and the open menu again, and tapping a label it covers (like "Off" over an HVAC gauge) opens the dropdown instead of the entity's more-info. The open menu is centred under the icon, label and arrow you see rather than under the invisible spacer. No card changes are needed
- **Fixed Drawer Icon Only ignoring Design size** - Width and height from the Design tab now size the Icon Only trigger, and the icon sits in the middle of it. 42px is only the default when width and height are empty
- **Fixed Popup alignment Right sitting on the left** - Left, centre and right now use the full module width, so Right is on the right
- **Fixed drawer icon backgrounds** - The background hugs the icon like the Popup trigger's instead of a fixed oversized circle, and None really removes it
- **Fixed the Text module link box** - The link field can be typed into again. It opens as a full-width bar under the toolbar: type or paste a URL and press Enter or Apply. Remove takes a link off again
- **Fixed keyboard shortcuts in the rich text editor** - Enter, Backspace and shortcuts like Cmd/Ctrl+B work as expected inside the Text module editor
- **Fixed gradient colors on text and icons** - A gradient on the Text module's text or icon, or on a drawer trigger, now shows the gradient instead of plain or missing color
- **Fixed Text module icon and text alignment** - The icon lines up with the middle of the text
- **Fixed graphs not refreshing on long-open dashboards** - History graphs on wall tablets or dashboards left open now refetch in the background as the data ages (every minute for 1 hour graphs, up to every 30 minutes for long ranges and forecasts), keeping the old curve on screen while loading ([#154](https://github.com/WJDDesigns/Ultra-Card/issues/154))
- **Fixed the Conditional card's Card tab staying empty** - Picking a nested card inside a native Conditional card works again
- **Fixed Tabs section titles disappearing** - Choosing a long custom icon no longer hides the section title field

### ⚠️ Breaking Changes

- **Drawer Icon Background None now means no background** - In the 3.13.1 betas, None still drew the circular fill. It now shows the bare icon, like Popup. Icon Only drawers that never chose a background keep their circle; if you picked None during the betas and want the circle back, choose Circle

---

## Version 3.13.1-beta4

The fourth 3.13.1 beta gives Drawer triggers the same alignment and icon styling Popup already has: left / centre / right, plus icon size, colour, and a none / circle / rounded background. Existing Drawer cards stay left-aligned, and Icon Only still uses the circular fill when background is none. It includes everything from beta1–beta3. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added left / centre / right alignment on Drawer triggers** - Popup already had this. Drawer now has the same row, so Icon Only and the button can sit left, centre or right. Existing cards stay on the left
- **Added icon size, colour and background shape on Drawer Icon Only** - Size, colour, and none / circle / rounded (with padding) match the Popup trigger icon. This is not the Icon module tab: no active / inactive, entity colour, or templates. With background set to none, the circular fill from Trigger Background and Design size is unchanged

---

## Version 3.13.1-beta3

The third 3.13.1 beta centres the glyph in a Drawer Icon Only trigger. After beta2, a large circular button still sat the icon in the top half of the circle. It includes everything from beta1 and beta2. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Fixed the Drawer Icon Only glyph sitting above centre** - A large circular trigger kept the icon in the top half of the circle. The icon now fills the inner box and sits on the midline. Design size from beta2 is unchanged

---

## Version 3.13.1-beta2

The second 3.13.1 beta fixes two Discord layout bugs: a Drawer set to Icon Only no longer ignores the Design tab size, and a Popup trigger set to Right actually sits on the right. It includes everything from beta1. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Fixed Drawer Icon Only ignoring Design size** - Switching the trigger to Icon Only left width and height in the Design tab, but the button snapped to 42×42. The icon now fills the size you set. 42px is only the default when width and height are empty
- **Fixed Popup alignment Right sitting on the left** - Ausrichtung **Rechts** still put the trigger on the left because the row shrank to the icon. Left, centre and right now use the full module width, so Right is on the right

---

## Version 3.13.1-beta1

The first 3.13.1 beta fixes overlay HVAC cards on the live dashboard. After 3.13.0, a chevron-only mode menu still clipped heat / cool / dry to "he" / "co" when the menu was portaled onto the page, because it was measured while hidden. The menu now sizes to its option labels, stays on screen, and does not change full-width or compact dropdowns. This is a pre-release for testing — please report anything odd on GitHub or Discord, especially overlay climate cards.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Fixed overlay HVAC mode menus clipping on the dashboard** - Chevron-only dropdowns that portal to the page were measured before their icons laid out, so the menu stayed as narrow as the chevron and cut off heat / cool / dry / off. Those menus now open wide enough to read, centred under the chevron and kept on screen. Full-width and compact dropdowns still match the trigger, and the card YAML is unchanged

---

## Version 3.13.0

Stable 3.13.0 ships **FreeSpace**, a free-form dashboard view where you can drag, resize, rotate and layer any card on a canvas, with a toolbar, pins, multi-select and per-screen layouts. Layout width now lives in Hub → Home and covers FreeSpace and Sections, and the chevron-only HVAC mode dropdown opens wide enough to read again. This is the foundation — FreeSpace will keep getting more amazing over time. Thanks to everyone who tested the betas.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added FreeSpace** - A custom Lovelace view layout (`custom:ultra-freespace-view`) for free-form dashboards. Drag, resize, rotate and layer any card, native or custom, on a canvas that looks like Home Assistant Sections. Click to select, double-click to open the card editor, right-click for edit, duplicate, layer, pin and delete. Alignment guides and snap-to-grid help you line things up. With Ultra Card Connect installed, FreeSpace is in the view Layout dropdown and Hub → Home shows **FreeSpace is ready**. Existing FreeSpace views keep rendering without Connect. [Docs](docs/freespace.md)
- **Added the FreeSpace toolbar** - A toolbar at the top of the view in edit mode. It always shows Desktop / Laptop / Tablet / Phone. With nothing selected it offers Snap to grid and Add card. Select a card to get X / Y / W / H / rotation fields, pin, align to the canvas edges, bring forward or send back, and Edit, Duplicate and Delete. Button labels collapse to icons with tooltips when space is tight
- **Added pins** - Pin a card Left (the default), Right, Center, or Left & right from the toolbar or the right-click menu. A right-pinned card keeps its distance from the right edge as the screen gets wider, and Left & right stretches with it. Pins work with Full width on, and a dashed line shows which edge the selected card is pinned to. Existing cards stay pinned left, so nothing moves on update
- **Added multi-select** - Shift-, Ctrl- or Cmd-click cards, drag a box on empty space, or press Cmd/Ctrl+A. Drag any selected card to move the group, nudge it with the arrow keys, and use the toolbar to align to the selection (left, center, right, top, middle, bottom), distribute evenly, pin, or delete them all at once
- **Added Use Desktop / Custom for each screen size** - Laptop, Tablet and Phone start on **Use Desktop** and show the Desktop layout. Move or resize a card there and that screen size switches to **Custom**, copying the Desktop positions for every card first so nothing else jumps. Choose Use Desktop again to reset it
- **FreeSpace settings in the view editor** - Canvas width for each screen size, minimum height, snap grid and phone behaviour are set under **FreeSpace view specific settings** when you edit the view
- **Import from Sections** - Switch a Sections view to FreeSpace and a banner offers to move its cards onto the canvas in one save

### 🔧 Improvements

- **Layout width moved to Hub → Home** - The HA default / Full width / Custom width setting moved from Hub → Themes into its own **Layout width** card on Hub → Home, above FreeSpace. It now covers FreeSpace as well as Sections: with Full width on, every screen size fills the view, and with it off the canvas stays centred at its design width
- **FreeSpace looks the same in edit mode and on the dashboard** - Cards keep a 1:1 size when you press Done, and Phone or Tablet previews on a wide screen show at true device size instead of being blown up. The dot grid covers the whole background while editing, and dashed lines mark the canvas edges when Full width is off
- **Device edges when editing smaller screens** - Editing Phone, Tablet or Laptop on a bigger screen shows a centered frame at that device's width with dashed lines on both sides, whether Full width is on or off, so cards are placed within the real device instead of across the monitor
- **FreeSpace loads before anything else in Ultra Card** - The FreeSpace view is registered first thing at startup, so an unrelated startup problem can no longer leave a FreeSpace view showing "Configuration error". If a phone still shows it after updating, reset the Companion app's frontend cache so it picks up the new files
- **FreeSpace card menu and view settings are translatable** - The right-click menu and the FreeSpace settings in the view editor use Ultra Card's translations, so they follow your Home Assistant language as translations land
- **Faster group moves** - Nudging several selected cards with the arrow keys now saves once when you let go instead of on every key repeat

### 🐛 Bug Fixes

- **Fixed the HVAC mode dropdown clipping its options** - After the overlay layout fix, a chevron-only dropdown opened a menu as narrow as the chevron, so heat / cool / dry / off were cut off. A narrow trigger now opens a menu sized to its options, centred under the chevron and kept on screen. Full-width dropdowns are unchanged, and so is the card YAML
- **Fixed the selection border staying on a card after pressing Done** - Leaving edit mode now clears the selection and any open card menu
- **Fixed a card jumping to another card's spot after a delete** - After moving a card and then deleting any card before it, a different card could appear in the moved card's position, and the next align or layer action saved it there. Positions now come from your saved dashboard as soon as each save finishes
- **Fixed dragging, resizing and rotating on touch screens** - On tablets and phones the browser took a drag on a selected card as a page scroll and cancelled it. Press and hold a selected card to move it, or drag its handles to resize or rotate
- **Fixed Edit in the card menu** - Choosing Edit from the right-click or ⋮ menu also sent a malformed edit request. It now opens the card editor once, like double-click does
- **Fixed the Desktop canvas default shown in the view editor** - The editor and docs said Desktop defaults to 1400, but FreeSpace has always used 1200. They now say 1200. Nothing moves on existing views
- **Fixed outdated FreeSpace hints in other languages** - Some languages still pointed to Hub → Themes for Full width. They now show the current wording

### ⚠️ Breaking Changes

- **Screen sizes follow Desktop directly** - A screen size without its own layout now always uses the Desktop layout. In 3.13.0-beta1, Phone fell back to a Tablet layout (then Laptop) when one existed. If you arranged Tablet but not Phone during the betas, pick **Custom** on Phone and arrange it

---

## Version 3.13.0-beta6

The sixth 3.13.0 beta makes blank-glyph dropdown spacers tappable again, so an overlay label like "Off" opens the dropdown it sits under. It includes everything from beta1 to beta5. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Fixed taps on a blank-glyph spacer going to the module underneath** - Beta5 brought the spacer back, but it didn't receive taps, so tapping a label it covered (like "Off" over an HVAC gauge) opened that entity's more-info instead of the dropdown. The spacer is part of the dropdown button again, like in 3.10, so tapping the label opens the mode menu. No card changes are needed

---

## Version 3.13.0-beta5

The fifth 3.13.0 beta finishes the overlay HVAC dropdown fix from the "Layout bug on 3.10.0" Discord thread. Blank-glyph spacer titles work again, and dropdown menus open properly inside the card editor. It includes everything from beta1 to beta4. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Fixed blank-glyph dropdown titles being ignored** - A closed title made of blank characters (such as Braille blanks) is a deliberate spacer that widens the tap area and the open menu. Since 3.12 it was dropped, so the menu shrank to the arrow alone. The spacer counts again, so the menu spans the label and arrow like it did in 3.10. The arrow still stays right next to the label, and no card changes are needed
- **Fixed dropdown menus not showing in the card editor** - Home Assistant's newer editor dialog moved or clipped the open menu, so it landed under the wrong card or didn't appear at all. The menu now opens under its dropdown in the editor preview too

---

## Version 3.13.0-beta4

The fourth 3.13.0 beta fixes the Text and Drawer module issues reported on Discord: the link box takes typing again, gradient colors work on text and icons, and the drawer's icon background now matches the popup. FreeSpace also gets better Laptop and Tablet handling, and graphs keep their history fresh on dashboards that stay open for days. It includes everything from beta1 to beta3. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🔧 Improvements

- **FreeSpace Laptop and Tablet fit the Desktop layout** - On Use Desktop, Laptop and Tablet now show the Desktop layout shrunk to fit the screen and centered. Cards are never made bigger. In edit mode this is a preview; choose Custom to arrange that screen size, and it starts from exactly what you saw
- **FreeSpace Align to Canvas** - With several cards selected, the toolbar has a Selection / Canvas switch. Canvas moves the cards together as one block to the left, center, right or top of the canvas, keeping their spacing
- **FreeSpace Reset to Desktop** - On Laptop, Tablet or Phone, the toolbar can put the selected cards back where Desktop has them, shrunk to fit that screen size
- **Drawer icon size and background controls** - Icon-style drawer triggers have an Icon Size slider, an Icon Background choice (None, Circle, Rounded square) and a padding slider, like the popup trigger
- **One place for text alignment** - The rich text toolbar no longer has its own alignment buttons. Alignment lives in the Design tab, so the two can't disagree. Existing aligned text still shows as before

### 🐛 Bug Fixes

- **Fixed the Text module link box** - The link field could not be typed into and sat out of place over the editor. It now opens as a full-width bar under the toolbar: type or paste a URL and press Enter or Apply. Remove takes a link off again
- **Fixed keyboard shortcuts in the rich text editor** - Enter, Backspace and shortcuts like Cmd/Ctrl+B now work as expected inside the Text module editor
- **Fixed gradient colors on text and icons** - Choosing a gradient for the Text module's text or icon, or for a drawer trigger, now shows the gradient instead of plain or missing color
- **Fixed Text module icon and text alignment** - The icon now lines up with the middle of the text
- **Fixed drawer icon background padding** - The drawer trigger's background now hugs the icon like the popup trigger's does, instead of a fixed oversized circle
- **Fixed drawer Icon Background None** - Choosing None now really removes the background behind the drawer icon
- **Fixed graphs not refreshing on long-open dashboards** - History graphs on wall tablets or dashboards left open stayed on the time window from first load. They now refetch in the background as the data ages (every minute for 1 hour graphs, up to every 30 minutes for long ranges and forecasts), keeping the old curve on screen while loading ([#154](https://github.com/WJDDesigns/Ultra-Card/issues/154))

---

## Version 3.13.0-beta3

The third 3.13.0 beta is a FreeSpace polish pass before the stable release. Deleting a card no longer moves a different one, dragging and resizing should now work on touch screens, and the card menu and view settings can be translated. It includes everything from beta1 and beta2. This is a pre-release for testing — please report anything odd on GitHub or Discord, especially from tablets and phones.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🔧 Improvements

- **FreeSpace card menu and view settings are translatable** - The right-click menu and the FreeSpace settings in the view editor were English only. They now use Ultra Card's translations, so they will follow your Home Assistant language as translations land
- **Faster group moves** - Nudging several selected cards with the arrow keys now saves once when you let go instead of on every key repeat

### 🐛 Bug Fixes

- **Fixed a card jumping to another card's spot after a delete** - After moving a card and then deleting any card before it, a different card could appear in the moved card's position, and the next align or layer action saved it there. Positions now come from your saved dashboard as soon as each save finishes
- **Fixed dragging, resizing and rotating on touch screens** - On tablets and phones the browser took a drag on a selected card as a page scroll and cancelled it. Press and hold a selected card to move it, or drag its handles to resize or rotate
- **Fixed Edit in the card menu** - Choosing Edit from the right-click or ⋮ menu also sent a malformed edit request. It now opens the card editor once, like double-click does
- **Fixed the Desktop canvas default shown in the view editor** - The editor and docs said Desktop defaults to 1400, but FreeSpace has always used 1200. They now say 1200. Nothing moves on existing views
- **Fixed outdated FreeSpace hints in other languages** - Some languages still pointed to Hub → Themes for Full width. They now show the current wording

---

## Version 3.13.0-beta2

The second 3.13.0 beta turns FreeSpace into a proper canvas editor. A toolbar across the top holds the screen sizes and changes with what you select: exact position fields, alignment, layering, and pins that keep cards stuck to the left or right edge as the screen gets wider. You can select several cards at once to align, distribute or move them together, and each screen size can follow the Desktop layout or have its own. FreeSpace is also on for everyone with Ultra Card Connect, with no switch to find. It includes everything from beta1. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added the FreeSpace toolbar** - A toolbar at the top of the view in edit mode. It always shows Desktop / Laptop / Tablet / Phone. With nothing selected it offers Snap to grid and Add card. Select a card to get X / Y / W / H / rotation fields, align to the canvas edges, bring forward or send back, and Edit, Duplicate and Delete. Button labels collapse to icons with tooltips when space is tight
- **Added pins** - Pin a card Left (the default), Right, Center, or Left & right from the toolbar or the right-click menu. A right-pinned card keeps its distance from the right edge as the screen gets wider, and Left & right stretches with it. Pins work with Full width on, and a dashed line shows which edge the selected card is pinned to. Existing cards stay pinned left, so nothing moves on update
- **Added multi-select** - Shift-, Ctrl- or Cmd-click cards, drag a box on empty space, or press Cmd/Ctrl+A. Drag any selected card to move the group, nudge it with the arrow keys, and use the toolbar to align to the selection (left, center, right, top, middle, bottom), distribute evenly, pin, or delete them all at once
- **Added Use Desktop / Custom for each screen size** - Laptop, Tablet and Phone start on **Use Desktop** and show the Desktop layout. Move or resize a card there and that screen size switches to **Custom**, copying the Desktop positions for every card first so nothing else jumps. Choose Use Desktop again to reset it. This replaces the Copy from Desktop button

### 🔧 Improvements

- **FreeSpace is on with Ultra Card Connect** - The Enable FreeSpace switch is gone. If Connect is installed, FreeSpace is in the view Layout dropdown and Hub → Home shows **FreeSpace is ready**
- **Device edges when editing smaller screens** - Editing Phone, Tablet or Laptop on a bigger screen shows a centered frame at that device's width with dashed lines on both sides, whether Full width is on or off, so cards are placed within the real device instead of across the monitor
- **FreeSpace loads before anything else in Ultra Card** - The FreeSpace view is registered first thing at startup, so an unrelated startup problem can no longer leave a FreeSpace view showing "Configuration error". If a phone still shows it after updating, reset the Companion app's frontend cache so it picks up the new files

### 🐛 Bug Fixes

- **Fixed the selection border staying on a card after pressing Done** - Leaving edit mode now clears the selection and any open card menu

### ⚠️ Breaking Changes

- **Screen sizes follow Desktop directly** - A screen size without its own layout now always uses the Desktop layout. In beta1, Phone fell back to a Tablet layout (then Laptop) when one existed. If you arranged Tablet but not Phone, pick **Custom** on Phone and arrange it

---

## Version 3.13.0-beta1

The first 3.13.0 beta introduces **FreeSpace**, a free-form dashboard view where you can drag, resize, rotate and layer any card anywhere, with its own Desktop, Laptop, Tablet and Phone layouts. Full width now lives in Hub → Home and covers both Sections and FreeSpace. The chevron-only HVAC mode dropdown opens wide enough to read again. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added FreeSpace** - A custom Lovelace view layout (`custom:ultra-freespace-view`) for free-form dashboards. Drag, resize, rotate and layer any card, native or custom, on a canvas that looks like Home Assistant Sections. Click to select, double-click to open the card editor, right-click for edit, duplicate, layer and delete. Alignment guides and snap-to-grid help you line things up. Turn it on in Hub → Home when Ultra Card Connect is installed, then pick **FreeSpace (Ultra Card)** as the view's layout. Existing FreeSpace views keep rendering without Connect. [Docs](docs/freespace.md)
- **Separate layouts per screen size** - FreeSpace has a Desktop / Laptop / Tablet / Phone bar in edit mode. Each size keeps its own positions, and a size you have not arranged falls back to the next larger one. **Copy from Desktop** seeds a smaller size so you only have to tweak it. On phones, cards stack in reading order until you arrange a Phone layout
- **FreeSpace settings in the view editor** - Canvas width for each screen size, minimum height, snap grid and phone behaviour are set under **FreeSpace view specific settings** when you edit the view
- **Import from Sections** - Switch a Sections view to FreeSpace and a banner offers to move its cards onto the canvas in one save

### 🔧 Improvements

- **Layout width moved to Hub → Home** - The HA default / Full width / Custom width setting moved from Hub → Themes into its own **Layout width** card on Hub → Home, above FreeSpace. It now covers FreeSpace as well as Sections: with Full width on, every screen size fills the view, and with it off the canvas stays centred at its design width
- **FreeSpace looks the same in edit mode and on the dashboard** - Cards keep a 1:1 size when you press Done, and Phone or Tablet previews on a wide screen show at true device size instead of being blown up. The dot grid covers the whole background while editing, and dashed lines mark the canvas edges when Full width is off. Cards placed outside the lines keep working

### 🐛 Bug Fixes

- **Fixed the HVAC mode dropdown clipping its options** - After the overlay layout fix, a chevron-only dropdown opened a menu as narrow as the chevron, so heat / cool / dry / off were cut off. A narrow trigger now opens a menu sized to its options, centred under the chevron and kept on screen. Full-width dropdowns are unchanged, and so is the card YAML

---

## Version 3.12.0

Stable 3.12.0 ships the Camera Grid module, Hub Sections view width, UniFi Protect-only UNVR/ENVR as NVRs, overlay HVAC layout fixes from the betas, and **Ultra Card Pro Lifetime**: $99 once, with loyalty credit for what you have already paid. Thanks to everyone who tested the betas.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added the Camera Grid module** - An NVR-style grid for several cameras in one module, with regular, auto-fit, masonry, spotlight and custom layouts. Tiles can be cameras, logos/images, text, a clock, or empty spacers. Adaptive streaming keeps large tiles live and the rest on snapshots. Tap to spotlight, hold for fullscreen, optional motion spotlight, status badges, and paging

- **Added Hub Sections view width** - Home Assistant caps each Sections column at 500px, so a two-column view on a wide screen leaves empty space on both sides. Hub → Themes now has HA default, Full width, or a custom max column width, plus optional column gap / side padding. It is per browser, applies to every dashboard, and Masonry / Panel views are unchanged

- **Added Ultra Card Pro Lifetime** - One $99 payment for Pro for the life of Ultra Card. Every Pro payment you have already made counts as loyalty credit (minimum $29 remaining). Hit $99 cumulative paid and you convert automatically and billing stops. Early supporters at $60+ paid are grandfathered at launch. Pricing and the Hub account tab show your personal Lifetime price when logged in

### 🔧 Improvements

- **UniFi Protect-only UNVR and ENVR classify as NVRs** - Ubiquiti types those as "console" (the same bucket as UDM / Cloud Key), so a Protect-only UNVR was treated as a gateway and dropped as a duplicate UDM shell. Console-typed devices whose model is an NVR now classify as NVR, including ENVR variants and bare "NVR"

### 🐛 Bug Fixes

- **Fixed overlay HVAC Off/mode controls overlapping or hiding the chevron** - Cards that overlay a state label and a dropdown chevron on a gauge with `space-between` and a large negative gap were spreading on wide columns (3.10/3.11) then stacking as "Offv" after beta1. The engine now clusters those children and ignores the compensatory negative gap, so the chevron sits beside Off at every width. No change to the card YAML
- **Fixed Braille-blank dropdown titles taking layout width** - A custom closed title of Braille blanks used to park a chevron next to a label was still occupying space, which shoved the chevron off the control. Visually empty titles collapse so only the chevron remains
- **Fixed custom gauge value offsets jumping in 3.11.0** - Default centered gauges stay optically in the ring. Gauges with a custom y offset keep the 3.10 origin so overlay cards that were tuned around that shift do not jump

---

## Version 3.12.0-beta2

This beta adds the Camera Grid module and finishes the overlay HVAC layout fix from beta1. Existing cards keep their YAML — the engine now clusters Off and the mode chevron without rewriting your row. It includes everything from beta1. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added the Camera Grid module** - An NVR-style grid for several cameras in one module, with regular, auto-fit, masonry, spotlight and custom layouts. Tiles can be cameras, logos/images, text, a clock, or empty spacers. Adaptive streaming keeps large tiles live and the rest on snapshots. Tap to spotlight, hold for fullscreen, optional motion spotlight, status badges, and paging

- **Added Hub Sections view width** - Home Assistant caps each Sections column at 500px, so a two-column view on a wide screen leaves empty space on both sides. Hub → Themes now has HA default, Full width, or a custom max column width, plus optional column gap / side padding. It is per browser, applies to every dashboard, and Masonry / Panel views are unchanged

### 🔧 Improvements

- **UniFi Protect-only UNVR and ENVR classify as NVRs** - Ubiquiti types those as "console" (the same bucket as UDM / Cloud Key), so a Protect-only UNVR was treated as a gateway and dropped as a duplicate UDM shell. Console-typed devices whose model is an NVR now classify as NVR, including ENVR variants and bare "NVR"

### 🐛 Bug Fixes

- **Fixed overlay HVAC Off/mode controls overlapping or hiding the chevron** - Cards that overlay a state label and a dropdown chevron on a gauge with `space-between` and a large negative gap were spreading on wide columns (3.10/3.11) then stacking as "Offv" after beta1. The engine now clusters those children and ignores the compensatory negative gap, so the chevron sits beside Off at every width. No change to the card YAML
- **Fixed Braille-blank dropdown titles taking layout width** - A custom closed title of Braille blanks used to park a chevron next to a label was still occupying space, which shoved the chevron off the control. Visually empty titles collapse so only the chevron remains
- **Fixed custom gauge value offsets jumping in 3.11.0** - Default centered gauges stay optically in the ring. Gauges with a custom y offset keep the 3.10 origin so overlay cards that were tuned around that shift do not jump

---

## Version 3.12.0-beta1

The first 3.12.0 beta lets Hub Themes stretch Home Assistant's Sections view past the 500px column cap, classifies Protect-only UNVR/ENVR gear as NVRs, and keeps overlay HVAC Off/mode controls from drifting apart when the card gets wider. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added Hub Sections view width** - Home Assistant caps each Sections column at 500px, so a two-column view on a wide screen leaves empty space on both sides. Hub → Themes now has HA default, Full width, or a custom max column width, plus optional column gap / side padding. It is per browser, applies to every dashboard, and Masonry / Panel views are unchanged

### 🔧 Improvements

- **UniFi Protect-only UNVR and ENVR classify as NVRs** - Ubiquiti types those as "console" (the same bucket as UDM / Cloud Key), so a Protect-only UNVR was treated as a gateway and dropped as a duplicate UDM shell. Console-typed devices whose model is an NVR now classify as NVR, including ENVR variants and bare "NVR"

### 🐛 Bug Fixes

- **Fixed overlay HVAC Off/mode controls spreading apart on wider columns** - Cards that stack a state label and a dropdown chevron over a gauge with a negative-gap horizontal row were using space-between, so the controls drifted apart as the column got wider. Overlapping children now stay clustered in the middle of the arc
- **Fixed custom gauge value offsets jumping in 3.11.0** - Default centered gauges stay optically in the ring. Gauges with a custom y offset keep the 3.10 origin so overlay cards that were tuned around that shift do not jump

---

## Version 3.11.0

The stable 3.11.0 release. Smart Cards can now be designed by any AI you already run in Home Assistant, with no daily limit, and the cards that come out are properly laid out from your own rooms and entities. 3D printing arrives with two new modules: **Bambu Lab** (PRO) for the ha-bambulab integration and **3D Printer** for OctoPrint, Moonraker/Klipper and PrusaLink. The Hub gets a full visual refresh, UniFi switches show every port they actually have, gauge values sit in the middle of the ring, and the theme you pick in the Hub stays picked. Thanks to everyone who tested the betas and reported issues.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Bring your own AI to Smart Cards, with no quota** - Any AI Task entity or LLM conversation agent set up in Home Assistant (OpenAI, Anthropic, Google, Ollama and friends) can design your Smart Cards. Pick which one from the new **Design with** dropdown when you have more than one; the choice is remembered. Because it runs on your own AI there is no free-generation counter, and the built-in Assist agent is no longer mistaken for an AI it cannot be. Without an AI, the local composer still builds the card from your entities
- **Smart Cards knows your rooms** - The builder reads the area, device and entity registries, so "the living room lights" picks the lights that actually live in the living room, config and diagnostic entities are kept out of the way, and the AI is handed a relevance-ranked, room-annotated inventory instead of a raw dump. Switches, sensors, vacuums, cameras, people, scenes and more get the right module and icon
- **Added the Bambu Lab module (PRO)** - Works with the [ha-bambulab](https://github.com/greghesp/ha-bambulab) integration and finds your printers on its own. Five views: Printer (an H2D-style illustration with live nozzle, bed and chamber badges, status screen and progress ring), Dashboard, Camera, Farm and Compact. Pause, resume, stop, chamber light, speed profile and fan sliders are built in, and the print job block shows the cover thumbnail, layers and time left
- **Every AMS you own** - AMS, AMS Lite, AMS 2 Pro, AMS HT and the external spool holder all appear, with the colour, material and remaining filament for each slot and the humidity index per unit. Pick Stacked, Grid or Spools-only when you have more than one unit, and drag to reorder or hide units in the editor
- **Added the 3D Printer module** - The free card for every other printer. Choose OctoPrint, Moonraker/Klipper or PrusaLink and press **Auto-fill entities**, or map the entities yourself. Hero, Standard, Compact and Camera layouts with temps, fans, progress, job info and controls, drawn as an enclosed or bedslinger printer or with your own photo
- **Camera as snapshot or live stream** - Both printer cards can show the camera as a self-refreshing snapshot with an adjustable interval, or as live video. Tapping the camera opens the full-size dialog

### 🔧 Improvements

- **Smart tab is one page** - Status, AI picker and prompt live together on a single Compose screen; Generate takes you straight to a live preview with **Apply Preset** and **Regenerate** buttons. The style picker and the separate Continue and Apply steps are gone
- **Generated cards are actually designed** - Every Smart layout goes through a design pass: card padding, spacing between sections, compact controls grouped into soft rounded panels, columns stretched to fill, and module defaults filled in so the preview renders instead of sitting on a skeleton
- **"Who is home" shows everyone** - Household prompts (who is home, the family, everyone, presence) expand to every person in your home even when the AI only picked one. Naming a person still keeps the card to that person
- **No more dividers** - Smart Cards no longer drops separator lines between sections; spacing handles it. Ask for a divider and you still get one
- **Hub refresh** - Every Hub tab uses shared design tokens, a branded header with your account chip, a keyboard-accessible tab strip with arrow-key navigation, auto-fit grids, clearer sync banners and loading states, and plain-language billing errors. The Dashboard renders the changelog as formatted markdown
- **Everything on the printer cards opens more-info** - Temperatures, fans, spools, progress, status, job details and the camera each open their entity's dialog. Items lift on hover instead of shrinking when pressed, and the badges on the illustration pop into place when the card appears. Animations respect the module's intensity setting and your reduced-motion preference
- **Style presets that change the look** - Theme, Dark, Light, Glass and Carbon paint their own surface on both printer modules, and Ultra themes can set the printer style like any other module style
- **Farm view fits narrow tiles** - Tiles shrink the illustration, drop the badges and show every spool in one strip when space is tight
- **Community themes are listed as community** - A theme's section in the Hub catalog (Default or Community) is now set by the catalog moderators rather than guessed from who submitted it, and community previews are a clean shot of the theme on real cards
- **New themes are announced on Discord** - When a community theme is approved it is posted to the `#themes` channel with its preview, author and a link to the gallery, the same way presets are

### 🐛 Bug Fixes

- **Fixed the global default theme picked in the Hub reverting to HA Native** - Choosing a theme in the Hub, then opening a dashboard, pulled the older synced value back over your pick. The Hub now syncs the choice to Ultra Card Connect straight away, and a pick you just made always wins over a stale read
- **Fixed the COMMUNITY badge hiding the theme name in the default theme picker** - On narrow tiles the badge squeezed the name down to a single letter; it now sits on the corner of the swatch
- **Fixed gauge values sitting high in the circle** - Centered values in radial and modern gauges had a hard-coded upward offset and a tall line box; the digits now sit in the middle of the ring
- **Fixed Liquid Glass turning unreadable on someone else's wallpaper** - The theme's panes now carry their own frosted sky wash, so the dark ink stays legible when another theme or card owns the page background
- **Fixed UniFi switches showing only connected ports** - Home Assistant's UniFi integration only creates port link-speed sensors when a port has a live link, so a USW Flex 2.5G 8 with five cables looked like a 5-port switch. The card now pads missing ports from the catalog SKU and model, and lights all nine jacks on the Flex 2.5G 8 and Flex 2.5G 8 PoE product photos
- **Fixed the UniFi setup banner appearing on the dashboard** - The setup wizard, including Dismiss, now only shows in the editor, and Dismiss actually works there instead of looking clickable on the live card and doing nothing
- **Fixed the UniFi "Showing X of Y devices" note appearing on the dashboard** - It is an editor hint and now only shows in the editor preview
- **Fixed Smart previews stuck loading** - Modules generated without their full settings (People, for example) threw while rendering and left the preview skeleton up forever
- **Fixed Smart Cards using Assist's spoken reply as the card** - When Ultra Card Connect answered with a plain Assist reply, the prompt became the title and the speech became the description. Those replies are now detected and the card is built properly on the frontend
- **Fixed "weather with forecast" crashing the composer** - The animated weather builder recursed into itself on Pro tiers and hit the call-stack limit
- **Fixed Smart warnings disappearing** - Frontend sanitizer warnings were being overwritten by the server's; both are shown now
- **Fixed the blue focus ring left around a tapped icon on iPhone** - Closing a more-info dialog handed focus back to the icon that opened it, and WebKit drew the keyboard focus ring around it until something else was tapped. Pointer-driven focus is now quiet while keyboard users still get the ring ([#138](https://github.com/WJDDesigns/Ultra-Card/issues/138))

---

## Version 3.11.0-beta4

The fourth 3.11.0 beta keeps the UniFi setup banner in the editor, where it belongs. Dismiss was showing on the live dashboard and did nothing when tapped. It includes everything from beta1 through beta3. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Fixed the UniFi setup banner appearing on the dashboard** - The setup wizard, including Dismiss, now only shows in the editor. Dismiss actually works there instead of looking clickable on the live card and doing nothing

---

## Version 3.11.0-beta3

The third 3.11.0 beta brings 3D printing to Ultra Card. **Bambu Lab** (PRO) turns the ha-bambulab integration into a live printer card: an H2D-style illustration with temperature badges, every AMS and spool you own, snapshot or live camera, controls, and a farm view for all your printers. **3D Printer** (free) does the same for OctoPrint, Moonraker/Klipper, PrusaLink, or any entities you map by hand. Everything on both cards taps through to the entity's more-info dialog. It includes everything from beta1 and beta2. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added the Bambu Lab module (PRO)** - Works with the [ha-bambulab](https://github.com/greghesp/ha-bambulab) integration and finds your printers on its own. Five views: Printer (an H2D-style illustration with live nozzle, bed and chamber badges, status screen and progress ring), Dashboard, Camera, Farm and Compact. Pause, resume, stop, chamber light, speed profile and fan sliders are built in, and the print job block shows the cover thumbnail, layers and time left
- **Every AMS you own** - AMS, AMS Lite, AMS 2 Pro, AMS HT and the external spool holder all appear, with the colour, material and remaining filament for each slot and the humidity index per unit. Pick Stacked, Grid or Spools-only when you have more than one unit, and drag to reorder or hide units in the editor
- **Added the 3D Printer module** - The free card for every other printer. Choose OctoPrint, Moonraker/Klipper or PrusaLink and press **Auto-fill entities**, or map the entities yourself. Hero, Standard, Compact and Camera layouts with temps, fans, progress, job info and controls, drawn as an enclosed or bedslinger printer or with your own photo
- **Camera as snapshot or live stream** - Both printer cards can show the camera as a self-refreshing snapshot with an adjustable interval, or as live video. Tapping the camera opens the full-size dialog

### 🔧 Improvements

- **Everything on the printer cards opens more-info** - Temperatures, fans, spools, progress, status, job details and the camera each open their entity's dialog. Items lift on hover instead of shrinking when pressed, and the badges on the illustration pop into place when the card appears. Animations respect the module's intensity setting and your reduced-motion preference
- **Style presets that change the look** - Theme, Dark, Light, Glass and Carbon paint their own surface on both printer modules, and Ultra themes can set the printer style like any other module style
- **Farm view fits narrow tiles** - Tiles shrink the illustration, drop the badges and show every spool in one strip when space is tight

### 🐛 Bug Fixes

- **Fixed the UniFi "Showing X of Y devices" note appearing on the dashboard** - It is an editor hint and now only shows in the editor preview

---

## Version 3.11.0-beta2

The second 3.11.0 beta fixes UniFi switches that looked smaller than they really are: Home Assistant only creates link-speed sensors for ports that are up, so a 9-port Flex with five cables showed as 5/5. The card now uses the real hardware port count, fills empty jacks in as down, and lights the Flex 2.5G 8 faceplate on the chassis. It includes everything from beta1. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🐛 Bug Fixes

- **Fixed UniFi switches showing only connected ports** - Home Assistant's UniFi integration only creates port link-speed sensors when a port has a live link, so a USW Flex 2.5G 8 with five cables looked like a 5-port switch. The card now pads missing ports from the catalog SKU and model, and lights all nine jacks on the Flex 2.5G 8 and Flex 2.5G 8 PoE product photos

---

## Version 3.11.0-beta1

The first 3.11.0 beta is about Smart Cards: describe a card in plain words and get a finished, well-designed Ultra Card built from your own entities. The Smart tab is now a single page, any AI you already run in Home Assistant can design the card with no daily limit, and the cards that come out are properly spaced and grouped instead of a flat list. The Hub also gets a full visual refresh and a focus-ring bug on iPhone is fixed. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Bring your own AI to Smart Cards, with no quota** - Any AI Task entity or LLM conversation agent set up in Home Assistant (OpenAI, Anthropic, Google, Ollama and friends) can now design your Smart Cards. Pick which one from the new **Design with** dropdown when you have more than one; the choice is remembered. Because it runs on your own AI there is no free-generation counter, and the built-in Assist agent is no longer mistaken for an AI it cannot be. Without an AI, the local composer still builds the card from your entities
- **Smart Cards knows your rooms** - The builder now reads the area, device and entity registries, so "the living room lights" picks the lights that actually live in the living room, config and diagnostic entities are kept out of the way, and the AI is handed a relevance-ranked, room-annotated inventory instead of a raw dump. Switches, sensors, vacuums, cameras, people, scenes and more get the right module and icon

### 🔧 Improvements

- **Smart tab is one page** - Status, AI picker and prompt live together on a single Compose screen; Generate takes you straight to a live preview with **Apply Preset** and **Regenerate** buttons. The style picker and the separate Continue and Apply steps are gone
- **Generated cards are actually designed** - Every Smart layout goes through a design pass: card padding, spacing between sections, compact controls grouped into soft rounded panels, columns stretched to fill, and module defaults filled in so the preview renders instead of sitting on a skeleton
- **"Who is home" shows everyone** - Household prompts (who is home, the family, everyone, presence) expand to every person in your home even when the AI only picked one. Naming a person still keeps the card to that person
- **No more dividers** - Smart Cards no longer drops separator lines between sections; spacing handles it. Ask for a divider and you still get one
- **Hub refresh** - Every Hub tab uses shared design tokens, a branded header with your account chip, a keyboard-accessible tab strip with arrow-key navigation, auto-fit grids, clearer sync banners and loading states, and plain-language billing errors. The Dashboard renders the changelog as formatted markdown

### 🐛 Bug Fixes

- **Fixed Smart previews stuck loading** - Modules generated without their full settings (People, for example) threw while rendering and left the preview skeleton up forever
- **Fixed Smart Cards using Assist's spoken reply as the card** - When Ultra Card Connect answered with a plain Assist reply, the prompt became the title and the speech became the description. Those replies are now detected and the card is built properly on the frontend
- **Fixed "weather with forecast" crashing the composer** - The animated weather builder recursed into itself on Pro tiers and hit the call-stack limit
- **Fixed Smart warnings disappearing** - Frontend sanitizer warnings were being overwritten by the server's; both are shown now
- **Fixed the blue focus ring left around a tapped icon on iPhone** - Closing a more-info dialog handed focus back to the icon that opened it, and WebKit drew the keyboard focus ring around it until something else was tapped. Pointer-driven focus is now quiet while keyboard users still get the ring ([#138](https://github.com/WJDDesigns/Ultra-Card/issues/138))

---

## Version 3.10.0

The stable 3.10.0 release. Ultra Card loads much faster, you can generate a whole dashboard in one click, and Themes restyle every card at once. Two new PRO modules land as well: Boiler and Train Departures. Your existing cards keep their look until you pick a theme. Thanks to everyone who tested the betas and reported issues.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you.

### 🚀 New Features

- **Added Ultra Dashboard** - Create a full dashboard from your areas and floors in one click (Settings → Dashboards → Add dashboard). Pick a style, then take control and edit every card in the visual editor. Needs Home Assistant 2026.5 or newer, and only uses free modules
- **Added Themes** - One setting restyles every Ultra Card: colours, corners, shadows, wallpaper, and how buttons, bars, and panels look. Fifteen themes ship with the card. Build your own in the Hub or at ultracard.io/theme-builder, share it with the community, or turn any Home Assistant theme into an Ultra theme
- **Added the Boiler module (PRO)** - An animated boiler for OpenTherm, water heater, and central heating. Point it at your boiler and it shows temperature, flame, pressure, and a target you can adjust
- **Added the Train Departures module (PRO)** - A live departure board for your commute. Modern or LED style, with times, delays, and a minutes-to-go countdown
- **Added layout controls to the Icon module** - Put each icon left, right, above, or below its name and state, and choose how the item sits in its cell
- **Added more ways to style the Popup trigger and its animation** - Background shape and colour on the trigger, plus speed, easing, and slide-in-from-the-edge on the open animation
- **Ultra Cards follow Home Assistant themes** - Border, radius, shadow, and card-mod rules that target `ha-card` now apply the same way they do on built-in cards. New cards inherit the theme instead of baking in a fixed look

### 🔧 Improvements

- **Made Ultra Card much smaller and faster** - The file every dashboard loads is about 93% smaller than in 3.9.0. Modules, the editor, translations, and heavy libraries load only when needed, so dashboards open quicker on phones, tablets, and wall panels
- **Ultra Card tells you when a reload is needed after an update** - After updating, a Reload button appears if the page is still running old files
- **A cleaner Design tab** - Consistent fields, labels, and reset buttons. Arrow keys nudge values in the unit you typed. Copy Design no longer duplicates an Element ID
- **Themes apply more consistently** - Glass and similar pane styles reach more modules. Light and Button Input follow the theme. Metallic, Vapor, and Beach look better, and bar values stay readable on light cards

### 🐛 Bug Fixes

- **Fixed Dynamic Weather effects falling back to the slower path** - The background helper now starts correctly on HACS installs
- **Fixed Dynamic Lists not updating, and getting stuck on placeholders after a reload**
- **Fixed the editor hanging on deeply nested layouts**
- **Fixed drag and drop into empty columns and layouts**
- **Fixed CSS variables with a fallback being cut off**
- **Fixed entity pickers dropping the entity you just chose** - Happened on newer Home Assistant frontends
- **Fixed Buttons not filling a Stack Overlay layer**
- **Fixed Ultra Cards ignoring theme border and corner styles**
- **Fixed Text Shadow and 3D Transform values disappearing from the editor**
- **Fixed several Design tab quirks** - Font dropdown showing blank, section reset wiping the wrong device, animation duration pretending a value was set, and locked spacing saving three times
- **Fixed drag and drop and keyboard reordering in the layout tree**

---

## Version 3.10.0-beta10

The tenth 3.10.0 beta adds two new PRO modules: **Boiler**, an animated boiler card for OpenTherm, water heater and central-heating setups, and **Train Departures**, a live departure board for your commute with a modern look or an LED dot-matrix style. It also fixes an entity picker bug on newer Home Assistant frontends that dropped the entity you had just picked, and lets Buttons fill a Stack Overlay layer edge to edge. It includes everything from beta9. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added the Boiler module (PRO)** - An animated boiler card for OpenTherm, water heater and central-heating systems. Point it at a boiler or water heater entity and optionally at flow, return and target temperature, pressure, modulation, flame, heating, hot-water and power switch entities. The boiler graphic changes colour with the water temperature (cold, warm and hot thresholds and colours are yours to set), the flame and pipes animate while it is firing, a pressure readout with your own safe range is shown, and the target temperature can be adjusted from the card. Standard and Compact layouts, with every readout, the mode chips and the power button individually switchable
- **Added the Train Departures module (PRO)** - A departure board for one route. Feed it departure timestamp sensors from your public-transport integration (planned, expected, delay, platform and destination attributes from the common integrations are picked up automatically) or hand it a template for anything else, and it shows the next departures as train icons coloured by status (on time, delayed, cancelled), the planned and expected times, a live minutes-to-go countdown and any delay or cancellation. Choose **Modern** or **LED** board style, Standard or Compact layout, how many departures to show, the delay threshold, an "imminent" window, and 12 or 24-hour times. Three ready-made templates for it are in the template cheatsheet
- **Front-view trains on a receding track** - Each train in the board is drawn head-on: a bogie with a wheel at each side sitting on two rails that fan out toward you over sleepers that roll forward while the train is approaching. The LED style carves the windows, door seam and lamp rings out of the dot grid in the board colour with dim lit panes and headlights on, so the train shape reads clearly instead of collapsing into a glowing blob

### 🔧 Improvements

- **Boiler and Train Departures show up everywhere the other modules do** - Both have screenshots and hover animations in the Add Module gallery, entries in the module directory, and are understood by the Smart Card composer, so asking for a "boiler" or "train departures" card picks them and fills in sensible fields
- **Releases can no longer ship without their files** - The GitHub release is created as a draft and only published after `ultra-card.js` and its `uc-*.js` chunks are attached and verified, so HACS never sees an asset-less release like 3.10.0-beta8 again

### 🐛 Bug Fixes

- **Fixed entity pickers dropping the entity you just chose** - On newer Home Assistant frontends, picking an entity in a multi-entity field (the Train Departures sensors, and other chip-list pickers) would add it and immediately wipe it again, and the picker itself sometimes rendered as an empty box. The picker's own change event was escaping the chip list and hitting the module with the wrong payload, and newer frontends now pass a state object rather than an id to the filter. Both are handled
- **Fixed Buttons not filling a Stack Overlay layer** - A Button with height set to 100% inside a Stack Overlay layer used to collapse to its content height, so a full-tile tap target was not possible ([#132](https://github.com/WJDDesigns/Ultra-Card/issues/132)). Button containers now respect the design height and the percentage carries through the layer like it does for Images

---

## Version 3.10.0-beta9

The ninth 3.10.0 beta makes Ultra Card's outer shell behave like a built-in Home Assistant card. Cards now render as a real `ha-card`, so HA themes and card-mod themes (including unusual ones like TET-49) apply border, radius, shadow and decoration the same way they do for every other card. New cards also stop freezing default chrome into their YAML so they can inherit the active theme. It includes everything from beta7. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**Replaces 3.10.0-beta8.** That release was published without its files, so HACS delivered only `ultra-card.js` with none of the `uc-*.js` chunks it needs. If you installed beta8 you will see a missing visual editor, modules stuck loading, and a permanent "Ultra Card was updated. Reload the page" message that no reload or cache clear fixes. Redownload Ultra Card in HACS and pick this version, then hard-refresh.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🔧 Improvements

- **Ultra Cards follow Home Assistant themes like built-in cards** - The card shell is now a real `ha-card`, so theme variables for background, border width and colour, corner radius, shadow and backdrop filter apply automatically. card-mod theme rules that target `ha-card` (corner brackets, sharp frames, custom fonts, glow) also reach Ultra Cards the same way they reach every other card
- **New cards inherit theme chrome instead of baking it in** - Fresh cards from the picker no longer write a fixed 12px radius, divider-colour border or background into their YAML. Those fields stay unset so the Home Assistant theme (or an Ultra Card theme) can supply them. Existing cards keep whatever you already saved
- **Border settings can inherit from the theme** - In Card Settings → Border & Shadow, clearing radius, width or colour hands control back to the Home Assistant theme, and empty fields show "Inherit from theme" so that is obvious

### 🐛 Bug Fixes

- **Fixed Ultra Cards ignoring theme border and corner styles** - Themes that set `--ha-card-border-width`, `--ha-card-border-color` or a tight `--ha-card-border-radius` were not reflected on Ultra Cards because the shell was a plain `div` that never read those variables. They now match neighbouring built-in cards

---

## Version 3.10.0-beta7

The seventh 3.10.0 beta is a polish release. The **Design tab** — the panel that styles every row, column and module — has been gone over from top to bottom so it is consistent, predictable and a little smarter, and a handful of long-standing quirks in it are fixed. The **Metallic**, **Vapor** and **Beach** themes have been refined, and bar values stay readable on light themes. It includes everything from beta6. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🔧 Improvements

- **A cleaner, more consistent Design tab** - Every section (Text, Background, Sizes, Spacing, Border, Position, shadows, Overflow, 3D Transform, Animations, Custom Targeting) now uses the same field layout, labels, hints and reset buttons. The Copy / Paste / Reset to Theme / Reset All buttons sit in a tidy 2×2 grid so no label is cut off, the per-field reset arrow only lights up when there is something to reset, dropdowns show their "Default" or "None" choice instead of an empty box and no longer carry a redundant clear button, and example hints are short enough to fit their fields
- **Spacing accepts any unit, and says so** - Margin and padding fields explain that they take px, rem, em, %, vw, auto or calc(), and that a bare number means pixels
- **Arrow keys respect the unit you typed** - Pressing Up/Down in a size, spacing, border or shadow field nudges the value in its own unit (1rem → 1.1rem, 5% → 10%, 1.5 → 2.5) instead of forcing pixels. Hold Shift to step ten times faster, Alt/Option for ten times finer. Empty fields start at 1px, rotations at 1deg
- **Reset All is thorough, but leaves your targeting alone** - It now clears every visual setting including background filters, 3D transform and animations, while keeping the CSS variable prefix, extra classes and element ID you set under Custom Targeting
- **Copy Design no longer carries the Element ID** - IDs have to be unique, so pasting a copied design onto another module will not duplicate one
- **Duration, Delay and Timing line up** - Mixed rows of text fields and dropdowns now share a baseline instead of sitting at different heights
- **Metallic theme reworked** - The card is a brushed-aluminium plate with spun-metal controls and sunk tracks; inner panes are a lighter alloy raised off the plate, and module backdrops become a faint glaze so the metal shows through instead of flat grey slabs
- **Vapor and Beach themes vary more** - Vapor cards now draw a sun, a moon or a bare sky and show or skip the grid from their own seed so neighbouring cards stop repeating; the Beach shell that was clipped at the dome is gone
- **Bar values readable on light themes** - The value text drawn across a bar flips to dark text with a light halo when the card is light. The module's default look is unchanged
- **ultracard.io Theme Builder** - The preview's brightness label stays readable on tinted themes like Terminal

### 🐛 Bug Fixes

- **Fixed Text Shadow and 3D Transform values disappearing from the editor** - Values were saved and rendered correctly but came back blank when you reopened the module's Design tab
- **Fixed section reset wiping the desktop design while editing a device** - Resetting a section on Laptop, Tablet or Mobile now clears only that device's overrides
- **Fixed the Font dropdown showing blank** - The font you had picked was not shown as selected when the Design tab first opened
- **Fixed the animation Duration field pretending a value was set** - It showed "2s" as if you had typed it; it now shows the default as a hint and stays empty until you set one
- **Fixed locked spacing saving three times** - Locking margin or padding to edit all sides together now saves in a single step

---

## Version 3.10.0-beta6

The sixth 3.10.0 beta finishes what beta5 started: **every module style surface now speaks Theme Engine.** Light and Button Input follow theme control recipes, painted panes across the card announce themselves so glass and neumorphic backdrops actually apply, and coverage gates keep that from drifting. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

**Themes still do nothing until you pick one.** Cards keep their current look. Per-module styles you set by hand still win; modules left on "Theme" now pick up control and pane recipes consistently.

### 🚀 New Features

- **Light and Button Input now follow Theme Engine control recipes** - Their button style setting resolves through the same themed control pipeline as other controls. New modules default to **Theme** so they inherit `recipes.control`; older `filled` / `outlined` / `text` values still map cleanly to the matching recipe
- **Theme glass and neumorphic panes apply across modules** - Modules that paint a card-like surface now use `--uc-pane-*` tokens and announce `data-uc-role="pane"`, so theme backdrop-filter, border and shadow recipes reach popups, entity wrappers, calendars, maps, media players, gauges, navigation chrome and the rest of the painted UI — not just a handful of early adopters

### 🔧 Improvements

- **Theme module style coverage is gated at 100%** - Allow-listed style keys, Hub fields and surface-role registration stay in lockstep, and every `--uc-pane-*` consumer must declare the pane role (with a short, documented carve-out list for templates, full-bleed backgrounds and dead CSS)
- **Residual card backgrounds fall back through pane tokens** - Live `color-mix` and solid card-background paints across entity and layout modules now prefer `--uc-pane-bg`, so a theme's pane surface wins without each module inventing its own chrome
- **Built-in themes ship inside the website plugin as a fallback** - Plugin 1.3.37 embeds `data/builtin-themes.json` so the Theme Builder / harness still has the default catalog when the channel copy is missing, and phone hero offsets are measured from the real fixed header so content no longer sits under the three-row header

### 🐛 Bug Fixes

- **Fixed theme glass not applying on modules that already used pane colours** - Several modules referenced pane CSS variables but never set `data-uc-role="pane"`, so backdrop recipes from the theme base CSS never attached. Those surfaces now announce the role

---

## Version 3.10.0-beta5

The fifth 3.10.0 beta adds **Themes**: one setting that restyles every Ultra Card on a dashboard at once — surface, corners, colours, shadows, wallpaper and the way each module draws its buttons, bars and panels. Fifteen themes ship with the card, from Liquid Glass and Material 3 to Green Terminal, Neumorphic and Wood, and you can build your own in the Hub or in the new Theme Builder on ultracard.io, then share it with the community. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

**Nothing changes until you pick a theme.** Every card keeps its current look. Bar, slider and button styles you chose by hand stay exactly as they were; only modules left on the new "Theme" setting follow the theme.

### 🚀 New Features

- **Added Themes: restyle every card at once** - Open the Ultra Card Hub and go to the new **Themes** tab, or pick a theme for one card under Card Settings → Appearance → Theme. A theme controls the card chrome (background, border, radius, shadow, blur), the accent and text palette, the inner panes that rows, tiles and chips draw, and per-module defaults. Set one as the **Global default** to theme your whole dashboard; set a different one on any card to override it. Ultra Dashboard now writes its style as a theme too
- **Fifteen built-in themes** - Glass, Bold, Monochrome, Material (following the Material 3 baseline with an expressive-shapes wallpaper), Neumorphic Light and Dark, Liquid Glass (Apple-style see-through glass with real refraction at the bezel), Hillary, Moose, Metallic, Beach, Vapor, Gummy, Wood and Green Terminal, plus HA Native which simply follows your Home Assistant theme. Several deal each card its own hue, highlight placement or artwork, so neighbouring cards never match exactly
- **Themes can paint the view** - A theme may set the Lovelace view background behind its cards (most of the built-ins do; Glass, Bold and Monochrome leave yours alone). Cards claim and release it cleanly, and your own view background wins if you set one
- **Build your own theme** - The Hub's theme editor and the **Theme Builder at ultracard.io/theme-builder** offer Simple mode (starter, surface, corners, shadow, density, font, accent and palette, page background) and Advanced mode (every token, pane styling, card chrome overrides, per-module defaults, grayscale and colour filters, custom CSS, image or SVG wallpapers with size limits, import/export JSON). A contrast fixer keeps text readable, "Tint everything to the accent" recolours a theme like Terminal to any hue, **Surprise me** generates a coherent random theme, and **Reset** returns to the starter you picked
- **Community theme catalog** - Submit a theme from the builder; after review it appears under Community in the Hub and on the new **ultracard.io/themes** gallery alongside the built-in Default themes, with live previews, star ratings, download counts, JSON copy/download and "Remix in builder". My Themes in the website dashboard tracks your submissions and syncs them into the Hub through Ultra Card Connect. Every submitted theme is sanitised server-side and scanned for CSS that could hide or cover content
- **Import a Home Assistant theme** - Turn any installed HA theme into a local Ultra theme from the Hub, light and dark variants included

### 🔧 Improvements

- **One surface vocabulary for every module** - Bar, slider, button, spinbox, popup, tabs, grid, entity list, activity feed, area summary and UniFi rack now share the same set of surface recipes (flat, glass, glossy, neumorphic, metallic, outline and friends) applied to four roles: controls, tracks, fills and panes. A theme picks a recipe per role and every module follows; your existing per-module style dropdowns still work and still win. Modules also expose `data-uc-surface` and `data-uc-role` attributes for theme CSS
- **Radii step down concentrically** - Inner elements scale their corners with the theme's card radius so nested panes and controls stay proportional at any size
- **Pinned palettes stay readable** - When a theme sets primary or card colours, the companion Home Assistant colours (secondary background, dividers, text) are derived automatically so nothing disappears
- **Hub Themes tab mirrors Presets** - Themes / My Themes with Default and Community sections, ratings and install counts, and the My Presets rows no longer collide on phones

### 🐛 Bug Fixes

- **Monochrome actually desaturates everything** - Modules with their own colours are now included through the new grayscale token
- **Theme picker hover effects only on pointer devices** - No stuck hover states on touch screens

---

## Version 3.10.0-beta4

The fourth 3.10.0 beta turns Ultra Card into a dashboard builder. **Ultra Dashboard** creates a complete, good-looking dashboard from your areas and floors in one click — and unlike every other generated dashboard, you can take control of it and edit every single card in the visual editor. It is free, it needs Home Assistant 2026.5 or newer, and it uses only free modules. This beta also finishes the Dynamic List live-update bug from [#130](https://github.com/WJDDesigns/Ultra-Card/issues/130) and tightens drag-and-drop and keyboard reordering in the layout tree. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added Ultra Dashboard, a complete dashboard in one click** - Go to Settings → Dashboards → Add dashboard and pick **Ultra Dashboard** under Community dashboards. You get a Home page with a clock and weather header, a tile for every room grouped by floor, and People, Alerts, Batteries and Updates blocks, plus a page for each room with its lights, climate, media, covers, fans, locks, cameras, security sensors and switches — each block only appears when the room has something for it. Rooms with no devices are skipped, and diagnostic entities like signal strength stay out of the way
- **Pick a style, then take control and edit anything** - Open the dashboard's Edit menu to choose between four styles (Classic, Soft, Glass and Bold), pages per area or per floor, which areas to include, and which Home blocks to show. When you are happy, choose **Take control**: every card becomes a regular Ultra Card that opens in the visual editor with its rows, columns and modules, so you can restyle a room, add a module, or rearrange a page like any other card. No other community dashboard can do this
- **Use just one room anywhere** - The room page is also available as a view you can drop into any existing dashboard with `strategy: { type: custom:ultra-dashboard-area, area: kitchen }`. See [docs/ultra-dashboard.md](https://github.com/WJDDesigns/Ultra-Card/blob/main/docs/ultra-dashboard.md)

### 🔧 Improvements

- **Room tiles pick the right thermometer** - When a room has several temperature or humidity sensors, the room tile now prefers one that is reporting a number and is not attached to an appliance, so a kitchen shows the room temperature rather than the oven or the fridge
- **The download stays small** - Ultra Dashboard adds about 1 KB to the file every dashboard loads; the generator and its settings panel are fetched only when you create or edit an Ultra Dashboard
- **Templates that return a CSS variable with a fallback now work** - A template producing `var(--my-color, #000000)` was being replaced with the default color. It is now used as written, matching the color picker fix in beta3. Thanks for the report in [#129](https://github.com/WJDDesigns/Ultra-Card/issues/129)

### 🐛 Bug Fixes

- **Fixed Dynamic Lists not updating after you save the card** - Changing a sensor on the live dashboard did nothing until you refreshed the page, and after every edit you had to press F5 before values started moving again. The list now keeps updating as soon as you save, including the Temperature Sensors example. Follow-up to [#130](https://github.com/WJDDesigns/Ultra-Card/issues/130)
- **Fixed drag and drop in the layout tree** - Dragging a row, column or module could highlight the wrong drop target, leave a dimmed ghost behind, or drop onto itself. The tree now tracks the drag cleanly from start to drop
- **Fixed moving a row, column or module down with the keyboard** - Moving an item down could land it in the wrong place because the insert point was off by one. It now swaps with the next sibling

---

## Version 3.10.0-beta3

The third 3.10.0 beta cuts the download nearly in half again and works through the open GitHub reports: icon layout options, popup customization, the editor hanging on deeply nested layouts, drag and drop into empty columns, CSS variables with fallbacks, and Dynamic Lists stuck on placeholders after a page reload. The "Loading..." flash on phones from [#124](https://github.com/WJDDesigns/Ultra-Card/issues/124) should be much shorter now that the first download is 93% smaller than 3.9.0. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🚀 New Features

- **Added layout controls to the Icon module** - Each icon can now sit to the left, right, above or below its name and state, and you can choose how the icon and text are spread out, where the whole item sits in its cell, and how the text is aligned. Same controls the Info module already had. Existing icon modules look exactly as before. Thanks for the request in [#125](https://github.com/WJDDesigns/Ultra-Card/issues/125)
- **Added more ways to style the Popup trigger and its animation** - The trigger icon can have a circle or rounded-square background with its own color and padding, and can take its color from an entity's state just like the Icon module does. The open animation now has a speed slider, an easing choice (including a springy one), and a "slide in from the screen edge" option for the slide animations. Thanks for the request in [#128](https://github.com/WJDDesigns/Ultra-Card/issues/128)

### 🔧 Improvements

- **Made Ultra Card 40% smaller to download than beta2** - The file every dashboard has to load is now 0.85 MB, down from 1.4 MB in beta2 and 12.5 MB in 3.9.0 (0.21 MB compressed, down from 0.33 MB). The settings panels for the built-in modules (Text, Icon, Image, Info, Bar, Button, Separator, Horizontal and Vertical) and the English text for the editor now travel with the editor instead of with every dashboard. Dashboards never needed either of them
- **Settings panels open without a flash** - The editor fetches the built-in modules' settings the moment it opens, so the first module you click shows its options straight away. If a module's settings are still on their way, a short loading indicator appears instead of a blank panel

### 🐛 Bug Fixes

- **Fixed the editor hanging or misbehaving with deeply nested layouts** - Horizontal and Vertical layouts nested several levels deep could make the editor freeze, or edit and delete the wrong module. The editor now follows the exact path to the module you clicked, however deep it is. Thanks for the report in [#126](https://github.com/WJDDesigns/Ultra-Card/issues/126)
- **Fixed drag and drop into empty columns and layouts** - Dropping a module onto an empty column or an empty Horizontal/Vertical layout used to land it next to the container instead of inside it, so you had to add a throwaway module first. Dropping onto the empty area now puts the module inside, and the Add Module button lights up to show where it will go. Thanks for the report in [#127](https://github.com/WJDDesigns/Ultra-Card/issues/127)
- **Fixed CSS variables with a fallback being cut off** - Typing a color like `var(--my-color, #000000)` into a color field was rejected and saved as a broken value. It is now accepted as written. The Bar module's value text also stays on top of the bar even if a color value is malformed. Thanks for the report in [#129](https://github.com/WJDDesigns/Ultra-Card/issues/129)
- **Fixed Dynamic Lists stuck on placeholders after a page reload** - A Dynamic List loaded fresh (for example after pressing F5) could show grey placeholder boxes for its items forever, and lists built from to-do entities could miss state changes. Items now fill in as soon as they are ready and update live. Thanks for the report in [#130](https://github.com/WJDDesigns/Ultra-Card/issues/130)

---

## Version 3.10.0-beta2

The second 3.10.0 beta trims the download further, makes cards appear faster on first load, and fixes the Dynamic Weather background helper that beta1 said it had fixed but hadn't. If you are on beta1, update and reload your browser once — after this release Ultra Card will tell you itself whenever a reload is needed. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🔧 Improvements

- **Made Ultra Card another 13% smaller to download** - The file every dashboard has to load is now 1.4 MB, down from 1.6 MB in beta1 and 12.5 MB in 3.9.0 (0.33 MB compressed). The Design, Logic and Actions tabs that every module shares now travel with the editor instead of with every dashboard, since only the editor ever shows them
- **Cards appear faster on first load** - Ultra Card now reads your card's configuration the moment it arrives and fetches every module it needs in one go, including modules nested inside layouts, popups, drawers and tabs. Before, each module was requested only when it came time to draw it, so nested layouts loaded one layer at a time
- **Ultra Card now tells you when a reload is needed after an update** - Because the card is now delivered in pieces, a browser tab left open across an update could end up asking for files that no longer exist. Ultra Card now notices that, shows a single "Ultra Card was updated. Reload the page to finish." message with a Reload button, and any module that could not load offers the same button in place of a broken preview. Genuine connection problems are told apart from updates and reported as such

### 🐛 Bug Fixes

- **Fixed Dynamic Weather's background helper really not starting** - Beta1 claimed to fix this, but the file that runs weather effects off the main thread was still being requested from the wrong address, so effects kept falling back to the slower path. The build now works out the right folder, the release check refuses to ship a build where it doesn't, and this time it has been confirmed loading from the HACS folder on a live Home Assistant
- **Fixed module settings staying blank while a module was still loading** - Opening a module's settings before its file had arrived showed nothing. It now shows a short loading indicator and fills in the moment the module is ready

---

## Version 3.10.0-beta1

The first 3.10.0 beta is all about speed. Ultra Card now arrives in pieces instead of one giant file: the part every dashboard loads is 87% smaller than in 3.9.0, and everything else — modules, the editor, translations, the heavy 3D and map libraries — is fetched only when a dashboard or the editor actually needs it. Nothing about how you build cards changes. This is a pre-release for testing — please report anything odd on GitHub or Discord.

**If you install by hand instead of through HACS:** copy every file from this release into `www/community/Ultra-Card/`, not just `ultra-card.js`. HACS does this for you. Seeing around 120 files in that folder after updating is normal.

### 🔧 Improvements

- **Made Ultra Card 87% smaller to download** - The file every dashboard has to load before any card appears went from 12.5 MB to 1.6 MB (3 MB down to 0.4 MB compressed). Dashboards open faster, especially on phones, tablets, wall panels and remote connections, and the browser holds far less in memory
- **Modules now load only when a dashboard uses them** - Each of the 94 modules is its own small file that your browser fetches the first time a card needs it, then keeps cached. A dashboard with a couple of gauges no longer downloads the map, vacuum, calendar, UniFi and eighty other modules it never shows. The everyday modules — Text, Icon, Image, Info, Bar, Button, Separator, Horizontal and Vertical — are still built in, so common cards appear instantly with no placeholder
- **The editor now loads only when you open it** - The visual editor, the rich text editor, the template editor and the code libraries behind them are downloaded the first time you edit a card, not on every dashboard view
- **Translations now load only for your language** - English is built in; the other fourteen languages are fetched on demand instead of all shipping to everyone
- **Heavy libraries stay out of the way until a card needs them** - The 3D engine behind Dynamic Weather and Living Canvas, the map library, the slider engine, the QR generator and the bundled default image are fetched only by cards that use those modules
- **Made the Ultra Card Hub panel 93% smaller** - The Hub in the sidebar loads 0.3 MB instead of 4.2 MB, and its tabs load as you open them
- **Updates no longer fight the browser cache** - Every piece has a fingerprinted filename, so after an update your browser fetches the new files instead of running a stale copy for up to a month

### 🐛 Bug Fixes

- **Fixed Dynamic Weather's background helper never starting on HACS installs** - Since 3.6.0 the file that runs weather effects off the main thread could not be found when Ultra Card was installed through HACS, so effects fell back to the slower path. It now loads from the right place

---

## Version 3.9.0

The stable 3.9.0 release adds **Visible to Users**. You can show or hide modules, rows, columns, icons, or the whole card for specific Home Assistant users. Same idea as Lovelace's Visibility → User option, just inside Ultra Card. Thanks for the request in [#123](https://github.com/WJDDesigns/Ultra-Card/issues/123).

### 🚀 New Features

- **Added Visible to Users** - Show or hide a module, row, column, icon, or the whole card for specific Home Assistant users. Find it on the Logic tab, in Card Settings, and on each icon. Leave it empty and everyone still sees it. The editor stays usable so you can keep editing something you hid from yourself

### 🔧 Improvements

- **Improved cloud outage messaging in Hub login and diagnostics** - When Ultra Card cloud is briefly unreachable, you get a plain outage message instead of host or CDN details

---

## Version 3.8.0

The stable 3.8.0 release. This rolls up everything from the 3.8.0 betas — the UniFi Network module, a collapsible navbar, transparent cards, and a quieter console — plus labels on Auto Entities, Info name/value order, and native card editor fixes. Thanks to everyone who tested the betas and reported issues.

### 🚀 New Features

- **Added the UniFi Network module (PRO)** - Live monitoring for your Ubiquiti gear, built entirely on Home Assistant's UniFi integration: a virtual rack with real product photos, a per-port panel with RX/TX bars and PoE controls, a topology map, a sortable client table, and WAN latency. Ports light up on the photo itself. Cameras, doorbells, and NVRs from UniFi Protect are discovered alongside the network gear, and you can pin a device's uplink when Home Assistant cannot report one
- **Added a collapsible navbar to the Navigation module** - Collapse it behind an edge handle, shrink it to an icon rail, or hide it as you scroll. It remembers your choice, can dim the dashboard behind a side navbar, and closes on Escape or after you tap a route. Mobile can use a left or right navbar instead of only top or bottom
- **Added a Transparent Card option** - One switch in Card Appearance removes the background, border, and shadow so only your modules show on the dashboard
- **Added Labels filter to the Auto Entities List** - Tag an entity, its device or its area in Home Assistant and it flows into the list the same way the Areas filter already works
- **Added a Name and Value order control to the Info module** - Put the value above the name so a big reading can sit over its label
- **Added an Open In Same Tab choice for URL actions** - Tap, hold and double-tap links, navigation routes and global actions can replace the current page instead of always opening a new browser tab
- **Added preset authoring and creator dashboard pages to the website** - Preset creators can submit and manage their own presets from ultracard.io

### 🔧 Improvements

- **Improved the console during a normal dashboard session** - Favorites, snapshots, session sync, custom variables, sports data, the native card wrapper, and the Dropdown module no longer narrate their internals. The support logs are still there behind the `UC_DEBUG` flag, and warnings and errors are untouched
- **Improved the UniFi module's topology, temperatures, and port lights** - Live links animate with the measured rate; a dashed edge means the parent was inferred, not that the link is idle. Temperature reads every probe and labels which one it used. Unmapped hardware gets the same lit openings as a row under the photo, and measured port maps were added for the UDM-Pro, UDM-SE, and ten more switches
- **Improved the Dog Duty module over camera footage** - Duty markers drop the coloured plate and pulsing ring for a drop shadow, so the glyphs stay legible over any picture
- **Improved the Video Background editor** - The video source fields use the standard editor controls, so they behave like every other module
- **Improved the Template Mode documentation on ultracard.io** - Every preview is real module code evaluating real Jinja against a simulated home you can drive, and the property reference is generated from the same data as the in-card cheatsheet
- **Improved the Text module template hint** - It now says HTML tags render as literal text, so colour belongs in the JSON fields rather than in markup
- **Improved the website modules and presets pages** - Both are generated from the same module manifest and preview harness the card itself uses, so they can no longer drift out of date

### 🐛 Bug Fixes

- **Fixed preset ratings never recording** - Ratings submitted from Home Assistant were rejected by the server, which is why the marketplace showed blank stars next to healthy download counts
- **Fixed a closed Dropdown menu leaving a ghost list on the dashboard** - Switching views, re-rendering the editor, or removing a card while a menu was open left a copy of the option list painted over whatever replaced the card
- **Fixed QR templates that return `qr_content` doing nothing, and the QR module taking seconds to draw** - The documented object form now renders, and it no longer starts a fresh encode on every re-render while one is already running
- **Fixed the Bar module ignoring a template's `label` property**
- **Fixed four wrong entries in the template property reference** - `color` also applies to bars and `value` to gauges and spinboxes; bar `left_label`, `right_label`, `value_min`, `value_max` and the icon `active` flag were missing entirely
- **Fixed bar and gauge gradient percentages snapping back in the visual editor** - Every colour stop is editable again, so you no longer have to drop into YAML to move the first or last one
- **Fixed native card modules getting stranded on a config their own editor rejects** - A missing stub or missing visual editor is no longer remembered from a card class Home Assistant had not finished loading
- **Fixed entity rows being offered as embeddable cards** - Rows only work inside an Entities card, and a layout that already holds one now explains itself instead of just looking broken
- **Fixed cloud sign-in failures showing only a generic authentication error** - Login now reports a wrong password separately from Ultra Card cloud being temporarily unreachable
- **Fixed Hub diagnostics treating a temporary cloud outage as a generic failure** - Cloud reachability now shows when Ultra Card cloud is briefly unavailable, without blaming your password

---

## Version 3.8.0-beta2

### 🚀 New Features

- **Added Labels filter to the Auto Entities List** - Tag an entity, its device or its area in Home Assistant and it flows straight into the list, the same way the Areas filter already works (#114)
- **Added a Name and Value order control to the Info module** - Put the value above the name so a big reading can sit over its label, instead of the name always coming first (#113)
- **Added an Open In Same Tab choice for URL actions** - Tap, hold and double-tap links, navigation routes and global actions can now replace the current page instead of always opening a new browser tab
- **Added preset authoring and creator dashboard pages to the website integration** - Preset creators can submit and manage their own presets from ultracard.io

### 🔧 Improvements

- **Improved the Text module template hint** - It now says HTML tags render as literal text, so colour belongs in the JSON fields rather than in markup
- **Improved the website modules and presets pages** - Both are generated from the same module manifest and preview harness the card itself uses, so they can no longer drift out of date

### 🐛 Bug Fixes

- **Fixed bar and gauge gradient percentages snapping back in the visual editor** - Every colour stop is editable again, so you no longer have to drop into YAML to move the first or last one (#115)
- **Fixed native card modules getting stranded on a config their own editor rejects** - A missing stub or missing visual editor is no longer remembered from a card class Home Assistant had not finished loading
- **Fixed entity rows being offered as embeddable cards** - Rows only work inside an Entities card, and a layout that already holds one now explains itself instead of just looking broken
- **Fixed cloud sign-in failures showing only a generic authentication error** - Login now reports a wrong password separately from Ultra Card cloud being temporarily unreachable
- **Fixed Hub diagnostics treating a temporary cloud outage as a generic failure** - Cloud reachability now shows when Ultra Card cloud is briefly unavailable, without blaming your password

---

## Version 3.8.0-beta1

The first 3.8.0 beta. The headline is the new UniFi Network module — a virtual rack with real Ubiquiti product photos and live port lights, plus topology, ports, clients and WAN health — which now discovers UniFi Protect cameras and NVRs alongside your network gear. The Navigation module also learns how to get out of the way, cards can go fully transparent, and a normal dashboard session no longer floods the browser console. This is a pre-release for testing — please report anything odd on GitHub or Discord.

### 🚀 New Features

- **Added the UniFi Network module (PRO)** - Live monitoring for your Ubiquiti gear, built entirely on Home Assistant's UniFi integration: a virtual rack with real product photos, a per-port panel with RX/TX bars and PoE controls, a topology map, a sortable client table, and WAN latency. Ports light up on the photo itself — speed-coloured openings, receive and transmit LEDs that blink with actual throughput, and a PoE bar underneath
- **Added UniFi Protect cameras and NVRs to the UniFi module (PRO)** - Cameras, doorbells, and NVRs are discovered alongside network gear when the UniFi Protect integration is set up. Camera tiles show a live snapshot with a motion glow and doorbell ring badge, NVRs mount in the rack, and the console a Protect install runs on is never listed twice
- **Added a collapsible navbar to the Navigation module** - Give the navbar back to your dashboard: collapse it behind an edge handle, shrink it to an icon rail, or hide it as you scroll. It remembers your choice, can dim the dashboard behind a side navbar, and closes on Escape or after you tap a route
- **Added left and right navbar positions on mobile** - Mobile mode can use a side navbar instead of only top or bottom
- **Added a Transparent Card option** - One switch in Card Appearance removes the background, border, and shadow so only your modules show on the dashboard
- **Added Topology link pinning to the UniFi module (PRO)** - Pin a device's uplink when Home Assistant cannot report one — Protect cameras never do — or when the card's guess lands on the wrong switch

### 🔧 Improvements

- **Improved the console during a normal dashboard session** - Favorites, snapshots, session sync, custom variables, sports data, the native card wrapper, and the Dropdown module no longer narrate their internals. The support logs are still there behind the `UC_DEBUG` flag, and warnings and errors are untouched
- **Improved topology edges in the UniFi module** - Every live link now flows: the animation speed tracks the measured rate, colour and thickness follow the negotiated link speed, and a link that is up but unmeasured drifts slowly instead of looking dead. A dashed edge now means the parent was inferred, not that the link is idle. Cameras and access points with no ports of their own borrow the rate from the parent switch port named after them
- **Improved temperature reporting in the UniFi module** - The card reads every temperature probe and labels which one it used (`Temp · Local`), so access points finally show a temperature. The setup wizard's Enable sensors button now turns those probe entities on for you
- **Improved port lights on UniFi hardware without a port map** - Unmapped models render the same lit openings and LEDs as a row beneath the photo instead of guessing where the jacks are. Measured port maps were added for the UDM-Pro, UDM-SE, and ten more switches, with the numbering checked against each unit's silkscreen
- **Improved the Dog Duty module over camera footage** - Duty markers drop the coloured plate and pulsing ring for a drop shadow, so the glyphs stay legible over any picture and can be bigger
- **Improved the Video Background editor** - The video source fields use the standard editor controls, so they behave like every other module
- **Improved the Template Mode documentation on ultracard.io** - The page now teaches Template Mode by running it: every preview is real module code evaluating real Jinja against a simulated home you can drive, and the property reference is generated from the same data as the in-card cheatsheet, so it cannot drift

### 🐛 Bug Fixes

- **Fixed preset ratings never recording** - Every rating submitted from Home Assistant was rejected by the server, which is why the marketplace showed blank stars next to healthy download counts. Ratings now save, your own stars show up in the dialog, and the average updates in place
- **Fixed a closed Dropdown menu leaving a ghost list on the dashboard** - Switching views, re-rendering the editor, or removing a card while a menu was open left a copy of the option list painted, unstyled, over whatever replaced the card
- **Fixed QR templates that return `qr_content` doing nothing** - The documented object form now renders
- **Fixed the QR module taking seconds to draw** - It no longer starts a fresh encode on every re-render while one is already running
- **Fixed the Bar module ignoring a template's `label` property** - A documented property that silently did nothing now works
- **Fixed four wrong entries in the template property reference** - `color` also applies to bars and `value` to gauges and spinboxes; bar `left_label`, `right_label`, `value_min`, `value_max` and the icon `active` flag were missing entirely

---

## Version 3.7.0

The stable 3.7.0 release. This rolls up everything from the 3.7.0 betas — new appliance modules, layout containers, household PRO modules, the Add Module gallery, privacy and performance work — plus Hub preset authoring and category updates. Thanks to everyone who tested the betas and reported issues.

### ⚠️ Breaking Changes

- **Downloaded presets no longer run JavaScript through navigation actions** - A preset could previously mark itself as trusted and have its JavaScript run against your Home Assistant. Cards you build yourself are completely unaffected, and no preset in the marketplace uses this. If you have a downloaded card that genuinely relied on it, add `allow_navigation_js_from_untrusted: true` to that card once you have read what its code does

### 🚀 New Features

- **Added Washer, Dryer, Dishwasher, Refrigerator, and Range & Oven modules** - Free animated appliance cards with live cycle status, time remaining, controls, and brand-aware auto-setup from a single entity (SmartThings, LG ThinQ, and more), each in hero, standard, and compact layouts
- **Added Time Machine module (PRO)** - Rewind your dashboard with a draggable history timeline to see what every card looked like at any moment, complete with playback and event markers; graphs travel back in time with you
- **Added Grid Layout, Flip Card, Drawer, Scroll Row, and State Switcher modules** - New free layout containers for CSS grid packing, front/back flips, slide-in panels, horizontal snap scrolling, and logic-driven module switching
- **Added Dog Duty, Cleaning Zones, Battery Fleet, Plant Care, Laundry Tracker, Vehicle Maintenance, and Vampire Power modules (PRO)** - Household tracking modules that work from the sensors and to-do lists you already have (Dog Duty is the only one that needs AI vision)
- **Added a gallery view to the Add Module picker** - Every module shows a real screenshot; hovering a tile plays a short loop. Gallery / List preference is remembered, and reduced-motion systems keep animations off
- **Added a Close Popup After Action option** - Modules inside a Popup can close that popup on tap, hold, or double tap — including when the action is Nothing, so a plain Close button needs no action at all
- **Added a review prompt before a downloaded preset is applied** - If a preset can call a service, load something from a third-party site, or embed another card, you get a short summary naming the module responsible, and you choose whether to continue
- **Added automatic discovery of your Home Assistant's native cards** - The Cards tab reads the cards your install actually has instead of a hand-maintained list
- **Added My Presets authoring in the Hub** - Browse and manage presets you submitted to ultracard.io, see review status and moderator notes, edit pending or live presets, and submit new ones with a required featured image plus optional gallery photos
- **Added author status prompts on the Hub dashboard** - See how many of your presets are awaiting review or need changes, with a shortcut into My Presets

### 🔧 Improvements

- **Improved preset categories** - Marketplace and Hub presets now use Layout, Content, Data, Controls, Inputs, and Media (aligned with the module libraries). Older category names are mapped automatically
- **Improved the Hub preset submit dialog** - Featured image is required, gallery photos are optional (up to five), and category choices match the new taxonomy
- **Improved how cloud favorites sync** - Favorite row data is preserved more reliably when downloading from the cloud, including payloads that arrive as objects instead of JSON strings
- **Improved the Icon module editor** - Collapsible rows with drag-and-drop reordering, optional name labels, and a header that shows the icon and its entity at a glance
- **Improved the new-card experience** - Adding an Ultra Card starts with a working card built from your own entities, and Ultra Card gets a proper showcase tile in Home Assistant's card picker
- **Improved the module browser** - Standard and PRO modules live in two separate libraries with a cleaner switcher, module counts, and search scoped to the library you are viewing
- **Improved template editing across every module** - Templates that return a JSON key the module does not use now show a warning with a suggestion for the key you probably meant
- **Improved the template cheatsheet and inline help** - Icon and Info list every property they support
- **Improved how much work the card asks of Home Assistant** - Ordinary templates hold a single subscription instead of being torn down and recreated on every entity change
- **Improved cleanup when you leave a dashboard** - Modules release template subscriptions and timers once nothing on the page is using them, so wall tablets no longer get slower the longer they stay on
- **Improved battery use on phones and tablets** - Clocks, progress bars, and media player countdowns pause while the tab is in the background
- **Improved performance on installs with a lot of entities** - Entity-discovery modules reuse search results instead of rescanning on every update
- **Improved editor responsiveness on large cards** - The editor redraws when something it is showing has changed, not on every state change in the system
- **Improved rendering of decorative cards** - Cards with no entities no longer re-render on every system state change
- **Improved keyboard access across card controls** - Buttons, images, bars, gauges, toggles, clocks, and QR codes can be reached with Tab and activated with Enter or Space
- **Improved the privacy of presets you publish** - Submitting to the marketplace genuinely removes IPs and personal names, lists what was taken out, and reminds you that entity IDs and friendly names remain in the code you share
- **Improved how styling in downloaded content is handled** - Third-party image URLs inside style rules are stripped from downloaded content while colours, alignment, and the rest of the author's styling are kept
- **Improved error reporting for a broken card configuration** - Invalid configs show Home Assistant's normal configuration error instead of a half-built card
- **Improved card sizing on masonry dashboards** - The card tells Home Assistant how tall it is
- **Improved the module previews on ultracard.io/modules** - Website demos animate on their own, with corrected demo data for many modules

### 🐛 Bug Fixes

- **Fixed templates returning `state` doing nothing** - Returning `{ "state": "..." }` now works alongside `state_text`
- **Fixed cloud sync deleting favorites that only existed on this device** - Downloading favorites merges into your local list instead of replacing it
- **Fixed card backups failing when signed in through Ultra Card Connect** - Backups go through Connect instead of contacting the cloud directly
- **Fixed variable sync reporting success when it had actually failed**
- **Fixed the Colors tab claiming your colours were backed up to the cloud** - Colour sync was never finished; the card now says plainly that colours are saved on this device
- **Fixed actions set to `call-service` doing nothing** - The older action name is handled again alongside `perform-action`
- **Fixed several native card problems** - Slow-loading cards, duplicate editors, and wrong internal names for Activity and Webpage cards; saved cards under a wrong name are repaired on load
- **Fixed the Screensaver, Dynamic List, and Clock modules leaving timers running**
- **Fixed card appearance templates being rebuilt after unrelated edits**
- **Fixed a template-supplied colour being able to break out of the Lunar Phase module's markup**
- **Fixed the Markdown module showing unsanitised content when a template failed**
- **Fixed the duplicate Copy button on saved favorites**
- **Fixed an error when a card was removed mid-edit**
- **Fixed known vulnerabilities in bundled dependencies**

---

## Version 3.7.0-beta5

A stability, performance and privacy pass over the whole card. Most of it is invisible, but it should feel noticeably lighter on slower hardware, stop getting slower the longer a tablet is left on, and close a few ways your data could quietly go missing. Please report anything odd on GitHub or Discord — this is a pre-release for testing.

### ⚠️ Breaking Changes

- **Downloaded presets no longer run JavaScript through navigation actions** - A preset could previously mark itself as trusted and have its JavaScript run against your Home Assistant. Cards you build yourself are completely unaffected, and no preset in the marketplace uses this. If you have a downloaded card that genuinely relied on it, add `allow_navigation_js_from_untrusted: true` to that card once you have read what its code does

### 🚀 New Features

- **Added a review prompt before a downloaded preset is applied** - If a preset can call a service, load something from a third-party site, or embed another card, you now get a short summary of exactly that, naming the module responsible, and you choose whether to continue. Presets that only style things are added as before with no prompt
- **Added automatic discovery of your Home Assistant's native cards** - The Cards tab reads the cards your install actually has instead of a list maintained by hand, so nothing is offered that your Home Assistant cannot build, and new HA cards appear on their own

### 🔧 Improvements

- **Improved how much work the card asks of Home Assistant** - Every template the card watches is a real task on your HA server, and the card was throwing those away and recreating them each time a tracked entity changed. Templates written the usual way, with `states('sensor.x')` and friends, now hold a single subscription for as long as they are on screen. On a dashboard full of templated icons and colours this is the difference between constant churn and near silence, and it shows up most on a Raspberry Pi
- **Improved cleanup when you leave a dashboard** - Modules used to leave template subscriptions and timers running behind them, which is why a wall tablet left on for hours got gradually slower. They are now released once no card on the page is using that module
- **Improved battery use on phones and tablets** - Clocks, progress bars and media player countdowns stop doing work while the tab is in the background instead of ticking away unseen
- **Improved performance on installs with a lot of entities** - Modules that search every entity you own, such as alert lists, auto entity lists and battery, power and update discovery, now reuse their results instead of searching again on every update
- **Improved editor responsiveness on large cards** - The editor redraws when something it is actually showing has changed, rather than on every state change anywhere in your system
- **Improved rendering of decorative cards** - A card with no entities in it, like a divider, label or image, no longer re-renders every time anything in your system changes
- **Improved keyboard access across card controls** - Buttons, images, bars, gauges, toggles, clocks and QR codes can be reached with Tab and activated with Enter or Space. Controls that do nothing when tapped are skipped rather than becoming empty tab stops
- **Improved the privacy of presets you publish** - Submitting to the marketplace described itself as privacy protected while only removing your colour list. IP addresses and personal names are now genuinely removed, the submit dialog lists exactly what was taken out, and it reminds you that your entity IDs and friendly names are still part of the code you are about to share
- **Improved how styling in downloaded content is handled** - An image URL inside a style rule fires a request the moment the card renders, which quietly tells a third party you looked at it. Those are now removed from downloaded content, while colours, alignment and the rest of the author's styling are kept exactly as intended
- **Improved error reporting for a broken card configuration** - An invalid config used to draw a half-built card and log a warning nobody would see. Home Assistant now shows its normal configuration error instead
- **Improved card sizing on masonry dashboards** - The card tells Home Assistant how tall it is, so it no longer has to guess and sit oddly next to its neighbours

### 🐛 Bug Fixes

- **Fixed cloud sync deleting favorites that only existed on this device** - Downloading favorites replaced your local list instead of merging into it, so anything you had not uploaded yet was lost
- **Fixed card backups failing when signed in through Ultra Card Connect** - The backup service was contacting the cloud directly instead of going through Connect
- **Fixed variable sync reporting success when it had actually failed**
- **Fixed the Colors tab claiming your colours were backed up to the cloud** - Colour sync was never finished, yet the Hub reported success and showed a recent "last synced" time, and the tab showed a tick even on failure. Your colours are saved on this device and the card now says so plainly. Sync will return when it genuinely works
- **Fixed actions set to `call-service` doing nothing** - Only the newer `perform-action` name was handled, so anything written with the older name silently did nothing
- **Fixed several native card problems** - A slow-loading card was misread as having no visual editor, one module could build three editors at once, and the Activity and Webpage cards were listed under the wrong internal name so they failed to add. Cards already saved under a wrong name are repaired when they load
- **Fixed the Screensaver, Dynamic List and Clock modules leaving timers running** - Each left work behind after its card was gone
- **Fixed card appearance templates being rebuilt after unrelated edits**
- **Fixed a template-supplied colour being able to break out of the Lunar Phase module's markup**
- **Fixed the Markdown module showing unsanitised content when a template failed**
- **Fixed the duplicate Copy button on saved favorites**
- **Fixed known vulnerabilities in bundled dependencies**

---

## Version 3.7.0-beta4

The Add Module picker now shows you what each module looks like instead of asking you to recognise it by name. Hover any tile and it plays. Please report anything odd on GitHub or Discord — this is a pre-release for testing.

### 🚀 New Features

- **Added a gallery view to the Add Module picker** - Every module now shows a real screenshot of itself, so you can find what you want by looking instead of reading through a list of names. Hovering a tile plays a short loop of that module in motion, so animated ones show what they actually do before you add them. Layout containers get the same treatment rather than appearing as plain buttons, and a Gallery / List switch above the grid remembers whichever you prefer. If your system asks for reduced motion, the animations stay off
- **Added a Close Popup After Action option** - For a module sitting inside a Popup, turning this on makes its tap, hold, or double tap action close that popup too. It also applies when the action is set to Nothing, so a plain Close button needs no action at all

### 🔧 Improvements

- **Improved the module previews on ultracard.io/modules** - The demos on the website now animate on their own instead of sitting frozen, and a long list of individual modules had their demo data corrected so each one shows a realistic example

### 🐛 Bug Fixes

- **Fixed an error when a card was removed mid-edit** - Cleaning up a form after its document had already been torn down could throw, which showed up as a broken editor after certain dashboard changes

---

## Version 3.7.0-beta3

Seven new PRO modules for keeping track of the house — cleaning, plants, laundry, the car, batteries, standby power, and the dog. None of them need an LLM except Dog Duty; they work from the sensors and to-do lists you already have. Please report anything odd on GitHub or Discord — this is a pre-release for testing.

### 🚀 New Features

- **Added Dog Duty module (PRO)** - Points your yard camera at the lawn and uses AI vision to mark where the dog went, on a map you can scrub back through in time, with cleanup tracking so you know what you've already picked up
- **Added Cleaning Zones module (PRO)** - Draw your rooms on a floorplan and give each one a cleaning interval; rooms shade from fresh to overdue as time passes and you tap one to log that it's been cleaned. Zones can be dragged, resized, and rotated to line up with rooms that aren't square to the image, and a robot vacuum can mark rooms clean on its own
- **Added Battery Fleet module (PRO)** - Finds every battery in your home on its own and ranks them by how urgently they need attention, working out each one's drain rate from history to estimate how many days it has left. Devices without enough history say so instead of showing a made-up number
- **Added Plant Care module (PRO)** - Watering and fertilizing schedules for your houseplants with photos, an optional moisture sensor per plant, and a seasonal adjustment that waters less in summer and more in winter. One tap to log a watering, with an undo
- **Added Laundry Tracker module (PRO)** - Watches your washer and dryer power sensors to work out when a cycle starts and finishes, then reminds you about the load still sitting in the machine. Includes a cycle history timeline, running costs, and optional notifications
- **Added Vehicle Maintenance module (PRO)** - Service intervals tracked by both mileage and time, with twelve ready-made presets (oil, tires, brakes, filters and more), a service log with costs, and a projection of how many days away the next service is based on how much you actually drive
- **Added Vampire Power module (PRO)** - Finds the devices quietly drawing power around the clock and ranks them by what they cost you per year. It measures each device's true standby floor rather than its average, so a TV that's genuinely idle at 43 W isn't reported as 66 W

### 🔧 Improvements

- **Improved template editing across every module** - Templates that return a JSON key the module doesn't actually use now show a warning right under the editor, with a suggestion for the key you probably meant. Previously those keys were silently ignored, which looked like the template was broken. This covers the Icon, Info, Bar, Gauge, Graphs, Camera, Dropdown, Markdown, QR Code, Spinbox, Status Summary, Text, and Toggle modules, plus card appearance templates and row and column visibility templates
- **Improved the template cheatsheet and inline help** - The Icon and Info modules now list every property they support instead of only the first couple, so you don't have to guess what's available

### 🐛 Bug Fixes

- **Fixed templates returning `state` doing nothing** - The template context calls the entity's value `state`, so returning `{ "state": "..." }` was the natural thing to write — but only `state_text` was read, and the result was silently dropped. Both now work

---

## Version 3.7.0-beta2

### 🚀 New Features

- **Added Grid Layout module** - New free layout container using true CSS grid, with fixed or auto-fit columns, per-module column and row spans, dense masonry-style packing, and its own mobile breakpoint with a separate column count
- **Added Flip Card module** - New free layout container with a front and back face; flip it by tapping, hovering, or automatically from an entity's state, horizontally or vertically
- **Added Drawer module** - New free layout container that puts modules in a slide-in panel opened by a button or icon; slides in from the left, right, top, or bottom (bottom works as a bottom sheet) and closes via the X button, clicking outside, or Escape
- **Added Scroll Row module** - New free layout container that scrolls modules horizontally with snap points and a peek at the next item, plus optional scroll arrows, edge fading, and scrollbar visibility control
- **Added State Switcher module** - New free layout container that shows exactly one of its modules at a time based on each module's Logic conditions, with fade, slide, and scale transitions between them

### 🔧 Improvements

- **Improved the Icon module editor** - Each icon is now a collapsible row with drag-and-drop reordering, an optional name label, and a header that shows the icon and its entity at a glance
- **Improved the new-card experience** - Adding an Ultra Card now starts with a working card built from your own entities instead of placeholder content, and Ultra Card gets a proper showcase tile in Home Assistant's card picker

---

## Version 3.7.0-beta1

### 🚀 New Features

- **Added Washer module** - Free animated washing machine card with live cycle status, time remaining, start/pause/stop controls, and cycle settings like water temperature, spin level, and soil level
- **Added Dryer module** - Free animated dryer card with cycle status, time remaining, controls, and extras like wrinkle prevent
- **Added Dishwasher module** - Free animated dishwasher card with cycle status, time remaining, door alerts, and wash options like sanitize and storm wash
- **Added Refrigerator module** - Free fridge card with fridge and freezer temperatures, adjustable setpoints, door open alerts, water filter reminders, and quick toggles for ice and cooling features
- **Added Range & Oven module** - Free range card that lights up cooktop burners when they are on, shows oven status with mode and temperature, supports double ovens, and includes an oven light toggle
- **Added automatic appliance setup** - Pick a single entity and each appliance module finds the rest of the device on its own (works with SmartThings, LG ThinQ, and other brands); everything auto-detected shows up in the editor so you can remove or swap it
- **Added appliance card layouts** - Every appliance module comes in hero, standard, and compact layouts with toggles for exactly what info to show
- **Added Time Machine module (PRO)** - Rewind your dashboard with a draggable history timeline to see what every card looked like at any moment, complete with playback and event markers; graphs travel back in time with you

### 🔧 Improvements

- **Improved module browser** - Standard and PRO modules now live in two separate libraries with a cleaner switcher and module counts, and search stays inside the library you are viewing

---

## Version 3.6.1

**Critical hotfix — please update immediately if you installed 3.6.0.**

### 🐛 Bug Fixes

- **Fixed all cards failing to load after updating to 3.6.0** - 3.6.0 split the card into separate module files that HACS does not download, so every card showed "Loading chunk failed" errors (often pointing at an unrelated resource path) and nothing rendered. Ultra Card is once again shipped as a single self-contained `ultra-card.js`, exactly like 3.5.x. After updating, hard-refresh your browser (Ctrl/Cmd+Shift+R) or clear the app cache

## Version 3.6.0

The stable 3.6.0 release. This rolls up everything from the 3.6.0 betas plus a redesigned Hub, billing management, Connect diagnostics, and a set of live update fixes. Thanks to everyone who tested the betas and reported issues.

### 🚀 New Features

- **Added billing management to the Hub** - Pro subscribers can now see their plan, subscription status, next and last payment dates, and recent invoices right in the Account tab. Buttons take you straight to the exact page on ultracard.io for payment method changes and cancellations, which have to finish there for payment security
- **Added a Connect diagnostics panel** - The Account tab now has a Diagnostics view with live status tiles for your Connect version, sign-in state, token, and cloud reachability, plus a downloadable report you can attach to bug reports. Reports never include passwords or tokens
- **Added Connect version checking** - Ultra Card now knows which version of Ultra Card Connect you have installed. Card Health warns you when Connect needs updating, and features like Smart Cards and media upload tell you to update Connect instead of failing silently
- **Added an HVAC animation toggle to the Climate Module** - The heating and cooling pulse effect can now be disabled directly from the module's Dial & Temperature settings, including when the module is used inside a popup. Existing cards keep the animation enabled by default
- **Added Layout controls to the Icon module** - Choose how many columns your icons use, adjust the spacing between them, and set alignment and wrapping right from the editor
- **Added unlock confirmation to the Lock module** - Unlocking or opening now asks you to confirm first so a stray tap can't unlock your door (on by default, can be turned off)
- **Added editable preset buttons to the Timer module** - You can now add, change, and remove the quick-start duration buttons
- **Added name and icon overrides to the Cover module** - Rename covers and pick their icon right in the editor
- **Added a gap control and page counter to the Slider layout** - Adjust the space between slides and see how many pages your slider has at a glance
- **Added state display and gradient fill options to the Slider module** - Show the entity's current state next to the slider and color the fill with your own gradient

### 🔧 Improvements

- **Redesigned the Hub navigation** - One clean row of tabs (Home, Favorites, Presets, Colors, Variables, Templates, Account, Docs) instead of the old two level menu. The Account tab is organized into Overview, Pro Tools, and Diagnostics so nothing is buried in one long scroll, and About now lives inside Docs
- **Simplified sign-in** - Your ultracard.io login is now handled entirely by the Ultra Card Connect integration, so it persists across every device and browser with no tokens stored in your browser
- **Full light/dark theme audit across the entire editor** - We reviewed every part of the card editor (the builder, all module settings, dialogs, color pickers, and more) and fixed around 250 places where colors were hardcoded instead of following your theme
- **Better support for custom themes** - Buttons, badges, and icons that sit on your theme's primary color now use Home Assistant's matching text color, so they stay readable even with unusual theme color choices
- **Improved keyboard and screen reader support across the card** - Toggles, sliders, tabs, dropdowns, the alarm keypad, and vacuum page dots can now all be used without a mouse or touch
- **Improved the editor's live preview** - More changes show up instantly without closing and reopening the editor
- **Improved translations** - More of the editor is translated instead of English-only
- **Improved consistency between the layout modules** - Rows and columns now space and align their content the same way

### 🐛 Bug Fixes

- **Fixed media player cards not updating live** - Pressing play, pause, or skip now updates the card immediately, album art loads reliably, and media players nested inside tabs and layouts stay in sync with what's actually playing
- **Fixed controls inside tabs and nested layouts not refreshing** - Lights, covers, fans, vacuums, and toggles anywhere in your layout now reflect state changes instantly, even when buried several layers deep
- **Fixed text, number, slider, and color inputs sharing values** - Editing one input no longer causes other inputs on the same card or popup to display the same value; each input keeps its own pending value
- **Fixed tap, hold, and double-tap actions that did nothing on several modules** - The Actions tab now works on the Slider, Media Player, Tabs, and Slider layout instead of being settings with no effect
- **Fixed duplicated Toggle cards affecting each other** - Tapping a toggle on one card no longer makes copies of that card flicker or change
- **Fixed layouts with tap actions blocking everything inside them** - Buttons, sliders, and other controls inside a row or column now keep working even when the layout itself has a tap action
- **Fixed popups covering everything on the screen** - Popups now layer correctly with the rest of Home Assistant instead of sitting on top of absolutely everything
- **Fixed invisible icons in the card builder when using light mode** - The drag handle, module icon, and three-dot menu on module rows now display correctly in both light and dark mode
- **Fixed modules inside Tabs ignoring their display conditions** - Show/hide logic now works the same inside tabs as it does everywhere else
- **Fixed Slider layout ignoring setting changes** - Changes to autoplay, arrows, pagination, speed, and other options now take effect right away
- **Fixed several places where entity shortcuts ($variables) didn't work** - Icons, dropdown options, and the Virtual Pet now resolve card variables everywhere

## Version 3.6.0-beta4

### 🚀 New Features

- **Added an HVAC animation toggle to the Climate Module** - The heating and cooling pulse effect can now be disabled directly from the module's Dial & Temperature settings, including when the module is used inside a popup. Existing cards keep the animation enabled by default

## Version 3.6.0-beta3

A focused light mode and theme polish release. Please report anything odd on GitHub or Discord — this is a pre-release for testing.

### 🐛 Bug Fixes

- **Fixed invisible icons in the card builder when using light mode** - The drag handle, module icon, and three-dot menu on module rows were showing white-on-white in light themes. They now display correctly in both light and dark mode

### ✨ Improvements

- **Full light/dark theme audit across the entire editor** - We reviewed every part of the card editor (the builder, all module settings, dialogs, color pickers, and more) and fixed around 250 places where colors were hardcoded instead of following your theme
- **Better support for custom themes** - Buttons, badges, and icons that sit on your theme's primary color now use Home Assistant's matching text color, so they stay readable even with unusual theme color choices
- **Dark mode polish** - Fixed dropdowns and panels that showed up as white boxes in dark mode, hover highlights that were invisible on dark backgrounds, and color picker badges that were unreadable on dark themes

## Version 3.6.0-beta2

A big polish pass across every module, based on a full review of the card. Please report anything odd on GitHub or Discord — this is a pre-release for testing.

### 🚀 New Features

- **Added Layout controls to the Icon module** - Choose how many columns your icons use, adjust the spacing between them, and set alignment and wrapping right from the editor
- **Added unlock confirmation to the Lock module** - Unlocking or opening now asks you to confirm first so a stray tap can't unlock your door (on by default, can be turned off)
- **Added editable preset buttons to the Timer module** - You can now add, change, and remove the quick-start duration buttons
- **Added name and icon overrides to the Cover module** - Rename covers and pick their icon right in the editor
- **Added a gap control and page counter to the Slider layout** - Adjust the space between slides and see how many pages your slider has at a glance
- **Added state display and gradient fill options to the Slider module** - Show the entity's current state next to the slider and color the fill with your own gradient

### 🐛 Bug Fixes

- **Fixed tap, hold, and double-tap actions that did nothing on several modules** - The Actions tab now works on the Slider, Media Player, Tabs, and Slider layout instead of being settings with no effect
- **Fixed duplicated Toggle cards affecting each other** - Tapping a toggle on one card no longer makes copies of that card flicker or change
- **Fixed layouts with tap actions blocking everything inside them** - Buttons, sliders, and other controls inside a row or column now keep working even when the layout itself has a tap action
- **Fixed popups covering everything on the screen** - Popups now layer correctly with the rest of Home Assistant instead of sitting on top of absolutely everything
- **Fixed tab border colors not showing** - Choosing a border color in the Tabs module now shows the border immediately
- **Fixed modules inside Tabs ignoring their display conditions** - Show/hide logic now works the same inside tabs as it does everywhere else
- **Fixed Slider layout ignoring setting changes** - Changes to autoplay, arrows, pagination, speed, and other options now take effect right away
- **Fixed several places where entity shortcuts ($variables) didn't work** - Icons, dropdown options, and the Virtual Pet now resolve card variables everywhere

### 🔧 Improvements

- **Improved keyboard and screen reader support across the card** - Toggles, sliders, tabs, dropdowns, the alarm keypad, and vacuum page dots can now all be used without a mouse or touch
- **Improved the editor's live preview** - More changes show up instantly without closing and reopening the editor
- **Improved translations** - More of the editor is translated instead of English-only
- **Improved consistency between the layout modules** - Rows and columns now space and align their content the same way

---

## Version 3.6.0-beta1

### 🐛 Bug Fixes

- **Fixed text input modules showing another input's typed value** - Editing one entity-backed text input no longer causes every other text input in the popup or card to display the same value; each input keeps its own pending value
- **Fixed number input modules sharing pending values across inputs** - Each number input now tracks its own pending value and debounce timer, so stepping or typing in one field no longer repaints other number inputs
- **Fixed slider input modules sharing drag state and pending values** - Each slider now tracks its own drag state and pending value, so moving one slider no longer affects the displayed position of others
- **Fixed color input debounce collisions** - Quickly editing a second color input no longer cancels the first input's pending update to Home Assistant

---

## Version 3.5.0

### 🚀 New Features

- **Added Smart Card AI generation** - Describe what you want in plain language and Ultra Card builds the layout automatically using your real Home Assistant entities
- **Added 5 new free modules available to everyone** - Weather, Digital Clock, To-Do List, Update Monitor, and Humidifier
- **Added Lunar Phase module with live moon data, illumination, moonrise/moonset times, a monthly calendar view, and an animated night-sky background** - Improved calendar display and event handling
- **Added Card Appearance Templates** - A single template can now drive the entire card's background, border, padding, and shadow based on entity state
- **Added Today time period to the Graphs module so you can plot data from midnight to right now** - Enhanced module functionality for better user experience
- **Added Hub Docs tab with unified sidebar navigation and deep links to release notes and help content from inside the panel** - Enhanced bar visualization and progress display
- **Added Preset variable support to entity pickers in control modules so entities passed through presets resolve correctly everywhere** - Enhanced variable handling and value evaluation

### 🔧 Improvements

- **Improved Maps to load fully offline by bundling the map stylesheet locally instead of fetching it from an external CDN** - Improved styling and visual appearance
- **Improved Tabs with full keyboard navigation using arrow keys, and overflowing tab bars now scroll instead of clipping** - Resolved content overflow and clipping issues
- **Improved Popups with Escape to close, proper focus trapping, and focus returned to the trigger element when closed** - Improved popup behavior and display reliability
- **Improved Nested layouts inside Tabs sections with full add, edit, duplicate, delete, and collapse support** - Better layout handling and organization
- **Improved Accordion live preview so style and color changes appear instantly in the editor** - Test your responsive designs directly in the editor preview
- **Improved Live preview across all control modules so option changes reflect immediately without needing to close and reopen the editor** - Test your responsive designs directly in the editor preview
- **Improved The Dropdown module template mode to support more entity domains and clean up properly** - Enhanced dropdown functionality and responsiveness

### 🐛 Bug Fixes

- **Fixed popup modules freezing** - Entity state changes now update controls inside an open popup in real time
- **Fixed editor dialogs appearing as small clipped windows** - Preset wizard, variable mapping, entity mapper, and image preview now open full screen above everything else
- **Fixed Multiple climate and vacuum module instances sharing state when placed on the same dashboard** - Enhanced climate control interface and usability
- **Fixed timer progress and cleanup** - Timers now count from the correct duration and stop running after the module is removed
- **Fixed toggle flicker after tapping** - The active state no longer briefly reverts while waiting for the entity to confirm
- **Fixed Box shadows not rendering on Horizontal and Vertical layout containers** - Better layout handling and organization
- **Fixed Numerous Accordion issues including open/close persistence, content clipping, and default state applying in the editor** - Improved accordion behavior and styling
- **Fixed Stack Overlay layer ordering and drag anchor resetting when layers are hidden or repositioned** - Corrected behavior for more reliable operation
- **Fixed Inactive tab background color not applying across all tab styles** - Enhanced color handling and customization options
- **Fixed Tab content losing its state when switching between tabs** - Improved state tracking and automatic updates
- **Fixed Slider module options not taking effect when changed in the editor** - Enhanced module functionality for better user experience
- **Fixed Layout container tap and hold actions not firing on Slider and Accordion containers** - Improved accordion behavior and styling
- **Fixed Popups staying open when their module is hidden by a logic condition** - Enhanced module functionality for better user experience
- **Fixed Full-screen popups not filling the viewport on mobile** - Better viewport detection and responsive layouts
- **Fixed Empty layout containers showing a blank box when all children are hidden by logic** - Better layout handling and organization

---

## Version 3.5.0-beta6

### 🚀 New Features

- **Added 5 new free modules** - Weather, Digital Clock, To-Do List, Update Monitor, and Humidifier are now available to every user at no cost
- **Added Smart Card AI support for the new free modules so they can be generated automatically from natural language prompts** - Enhanced module functionality for better user experience

### 🔧 Improvements

- **Improved Smart Card generation with a new card composer that builds smarter, more reliable layouts** - Better layout handling and organization
- **Improved AI composition planning and module sanitization for cleaner, more accurate generated cards** - Enhanced module functionality for better user experience

---

## Version 3.5.0-beta5

### 🚀 New Features

- **Added preset variable support to entity pickers in control modules** - Entities supplied through preset variables now resolve correctly across the alarm panel, climate, fan, light, lock, media player, vacuum, and other control modules.

### 🔧 Improvements

- **Improved live preview updates in the module editor** - Changing options in the alarm panel, button, climate, cover, dropdown, external card, fan, icon, light, lock, media player, slider, spinbox, timer, toggle, vacuum, and virtual pet modules now refreshes the preview instantly.
- **Improved dropdown module template mode** - Unified template mode now resolves the source entity through preset variables, supports non-select entity domains for option actions, and properly cleans up scroll listeners.

### 🐛 Bug Fixes

- **Fixed editor overlays opening as a small clipped window inside the card editor** - The preset wizard, variable mapping dialog, entity mapper, and preset image preview are now promoted to the browser top layer so they display full screen and paint above the Add Module popup.
- **Fixed climate and vacuum modules sharing state between multiple instances** - Slider drag values and map swipe state are now tracked per module so several cards on one dashboard behave independently.
- **Fixed timer progress and cleanup issues** - Timer progress now calculates from the original duration, and intervals are fully cleaned up when a timer module is removed so no orphaned timers keep running.
- **Fixed toggle module flicker after tapping a toggle point** - An optimistic state window prevents the active state from briefly reverting while waiting for the entity to update.

---

## Version 3.5.0-beta4

### 🔧 Improvements

- **Improved Tabs keyboard accessibility** - Tabs can now be navigated with arrow keys, Home, and End, and overflowing tab bars scroll instead of being clipped
- **Improved popup accessibility** - Popups now support Escape to close, keep keyboard focus inside while open, and return focus to the trigger when closed
- **Improved Accordion editor feedback** - Style and color changes in the Accordion editor now refresh the live preview instantly
- **Improved Navigation module editor** - Restored the desktop position option for the media player widget, added hold and double-tap action options for routes, and haptic sub-settings now follow the master toggle
- **Improved layout module polish** - Variable-based entities now resolve in Accordion titles and popup fields, vertical alignment can be reset to default on Horizontal layouts, page breaks show a labeled divider in the editor preview, and stack layer selection no longer leaks between stack modules

### 🐛 Bug Fixes

- **Fixed box shadows on layout containers** - Box shadows configured in the Design tab now render correctly on Horizontal and Vertical layouts
- **Fixed Accordion open behavior** - Manual open/close now persists when using conditional open modes, "Always Open" accordions can be closed as described, and changing the default state in the editor takes effect immediately
- **Fixed Accordion content clipping** - Tall content inside an open accordion is no longer cut off
- **Fixed Stack Overlay layer ordering** - Hiding a layer with logic conditions no longer reshuffles the stacking order of the remaining layers
- **Fixed Stack Overlay drag re-anchoring** - Dragging a layer now keeps its chosen anchor point instead of resetting it to top-left, and the editor anchor grid now matches what actually renders
- **Fixed Tabs inactive tab background** - The inactive tab background color setting now applies across all tab styles
- **Fixed tab content losing state when switching tabs** - Tab content stays mounted on dashboards so videos, inputs, and scroll positions survive switching between tabs
- **Fixed Slider settings not applying** - Changing autoplay, loop, arrows, pagination, speed, and other slider options now reinitializes the slider correctly
- **Fixed layout container actions** - Tap, hold, and double-tap actions configured on Slider and Accordion containers now fire correctly
- **Fixed popups left open when hidden by logic** - Popups now close and clean up properly when their module is hidden by logic conditions
- **Fixed editing a popup while it is open** - Configuration changes now refresh an open popup live instead of requiring it to be closed and reopened
- **Fixed full screen popup height** - Full screen popups now truly fill the screen, including on mobile dynamic viewports
- **Fixed blank layout containers** - Horizontal and Vertical layouts whose children are all hidden by logic now render nothing on the dashboard instead of an empty box

---

## Version 3.5.0-beta3

### 🚀 New Features

- **Added new Lunar Phase module** - Animated moon phase tracker with live moon data (illumination, distance, moonrise/moonset, next phases), a month calendar, a horizon altitude graph, four layout styles, and an animated night-sky background with starfield (Pro)

### 🔧 Improvements

- **Improved nested layouts inside tabs sections** - Nested layouts now display their child modules directly in the layout tree with full add, edit, duplicate, delete, and collapse support, including deeper nesting levels
- **Improved Navigation module editor** - Action type and URL fields now use the standard Ultra Card form controls for a more consistent editing experience
- **Improved smart selector preset flow** - The selector now stays open after choosing a preset so you can keep browsing

### 🐛 Bug Fixes

- **Fixed popup modules freezing** - Entity-driven modules inside an open popup (toggles, selects, and other live controls) now update in real time when entity states change instead of freezing at the state they had when the popup opened
- **Fixed duplicate action for nested layouts inside tabs sections** - Duplicating a nested layout now targets the correct tab section

---

## Version 3.5.0-beta2

Here's what's new since 3.5.0-beta1:

### 🚀 New Features

- **🤖 Smart card generation** - A brand-new **Smart** tab in the card builder turns a plain-language prompt ("show my living room lights and temperature") into a ready-to-use Ultra Card. It works through your existing Home Assistant Assist pipeline or an Ultra Card Pro cloud connector, automatically matches the layout to your real entities, sanitizes the result, and corrects the plan so you only ever get valid modules.
- **🎨 Card appearance templates** - Card Settings now has an **Appearance Template Mode** that lets a single Jinja template drive the whole card's look. Return a color string for background-only, or JSON with `card_background`, `card_border_color`, `card_border_radius`, `card_border_width`, `card_padding`, and `card_shadow_*` keys to make the entire card react to state. New cheatsheet entries and Hub → Templates examples show exactly how.

### 🔧 Improvements

- **📈 "Today" time period for Graphs** - The Graphs module can now plot from local midnight to right now, in addition to the existing rolling windows (last hour, day, week, etc.).
- **🗺️ Maps now render fully offline** - The Map module bundles Leaflet's stylesheet locally instead of fetching it from an external CDN, so maps load reliably without outbound requests to unpkg.
- **Presets carry card appearance** - Importing/exporting a full card preset now preserves the card-level Appearance Template settings alongside the other card styles.

### 🌐 Translations

- **Synced localized strings** - Updated the supported locale files for the new Smart and card-appearance copy.

---

## Version 3.5.0-beta1

### 🚀 New Features

- **Hub Docs tab and unified sidebar navigation** - Added the new Hub navigation model with a dedicated Docs tab, new shared navigation types, and smarter tab routing so account, dashboard, presets, favorites, colors, variables, and docs all stay in sync across panel and editor contexts.
- **Linked docs experience in-panel** - Added `ultra-link` support and docs rendering paths so Hub can deep-link to release/help content directly from the sidebar experience.

### 🔧 Improvements

- **Module editor quality pass for Bar, Dropdown, Slider, Icon, Info, and Stack modules** - Improved layout controls, field organization, and module behavior consistency across key modules updated in this beta.
- **Dashboard and tab wiring cleanup** - Refactored Hub dashboard/tab internals with shared dashboard types and navigation helpers for cleaner state flow and easier future tab additions.

### 🐛 Bug Fixes

- **Hub tab stability fixes** - Resolved tab switching edge cases across dashboard/account/favorites/presets/colors/variables flows and improved account/dashboard rendering transitions.
- **Preset service and type alignment fixes** - Patched preset service typing/integration paths and aligned updated module/panel data contracts.

### 🌐 Translations

- **Updated localized strings across supported languages** - Synced new Hub navigation/docs text and related UI copy across all translated locale files.

---

## Version 3.4.0

Three months in the making and ten betas later, **3.4.0** is the biggest single Ultra Card update yet. Six brand-new modules. A from-the-ground-up refresh that makes every editor look and feel the same. Sharper translations in 13 languages. And dozens of small fixes that smooth out the rough edges you've been telling us about.

Here's what's new since 3.3.1:

### 🚀 Six brand-new modules

We added more modules in 3.4.0 than in any previous release, and every one of them is designed to do something useful out of the box with zero configuration.

- **🔐 Alarm Panel** - A full-featured alarm control with a 3×4 PIN keypad, three layouts (Hero, Standard, Compact), automatic arm-mode detection, and a pulsing ring when triggered. Drop it on a dashboard and you're done.
- **☀️ Solar Analytics** - Live solar power, grid import/export, battery charge, self-sufficiency percentage, and today's energy totals, all in beautiful ring gauges. Available in Full and Compact layouts.
- **🖼️ Screensaver** - Turn any tablet into a true kiosk. Ten visual styles to choose from (Classic, Minimal, Neon, Retro, Frosted Glass, Photo Corner, Sunrise, Dark Luxe, Split, Ambient), an idle timer, image slideshows, weather, and entity-driven activation. The full-screen overlay actually covers the *whole* screen, corner to corner, on every device.
- **🔋 Battery Monitor Pro** - Auto-discovers every battery in your home (sensors, vacuums, trackers, phones, anything with a battery) and highlights what needs charging. Five visual styles (List, Bars, Cards, Rings, Strip), critical/low color thresholds, charging indicators, and per-device overrides.
- **📋 Auto Entities List** - Dynamically lists your Home Assistant entities by domain, device class, state, or keyword. Four row styles, sortable, with optional per-row colors that tint themselves to match your RGB lights. Localized in all 13 languages.
- **🎨 Stack Overlay layout** - Layer modules on top of each other for hero images with overlaid text, camera feeds with corner badges, clock-and-weather combos, or album art with media controls. Each layer gets nine anchor points and four ready-made presets so the most common patterns are one click.

### ✨ New features & powers

- **🎲 3D Transform controls** - Every module, row, and column now gets a 3D Transform section in its Design tab. Tilt cards forward and back, spin them, or turn them sideways with perspective, rotateX, rotateY, and rotateZ.
- **👻 "Never" display mode** - Temporarily hide a module without deleting it. Perfect for iterating on a dashboard without losing work.
- **🎯 Smarter Text module templates** - Templates can now drive the icon and icon color along with the text and background. One template, total control.
- **🤖 AI-powered translation pipeline** - We rebuilt our translation tooling around AI so the 13 languages we support stay current and natural-sounding instead of lagging behind the English version.

### 🎨 A completely refreshed editor

This is the biggest visual change in 3.4.0, and you'll feel it the moment you open the editor.

- **Every module editor now looks identical.** File pickers, icon pickers, color pickers, segmented buttons, sliders, and chip lists all use the same shared components. No more "this module's source picker looks slightly different from that module's." Sliders even use Home Assistant's native slider style now, so they match the rest of HA pixel-for-pixel.
- **The "Add Module" picker is now organized.** Modules are grouped into Data & Lists, Content & Media, Controls, and Input Helpers, each with a header icon and description. Way faster to scan as the catalog grows.
- **The mobile editor finally makes sense.** On phones, the live preview now docks right under the tabs where you can actually see it as you edit, instead of being banished to the bottom of the dialog.
- **One scrollbar, not two.** When you opened a module's settings, you used to get *two* scrollbars fighting each other. Scroll the inner one all the way down and the bottom of the form was still hidden. Now there's one clean scroll surface that just works.
- **The Background module got a fresh layout.** Its four stacked cards are now one cohesive card with a segmented icon picker for source type, matching the rest of the editor.
- **The light color picker fits in narrow panels.** RGB, HS, and XY input grids no longer overflow off the right edge in the module editor's side panel.
- **The Slider Control bar header now breathes.** The drag handle, type badge, entity name, visibility toggles, and duplicate/delete buttons are no longer crammed into a single squeezed row in narrow panels.
- **Live preview scrolls with the page by default** so you can see your changes without manually pinning it.
- **Dropped the auto cloud-backup banner** that used to pop up on every editor open. Cloud restore now only happens when you explicitly ask for it.

### 🌍 Translations refreshed in 13 languages

All thirteen languages got a top-to-bottom refresh: Catalan, Czech, Danish, German, English (US/GB), Spanish, French, Italian, Dutch, Polish, Swedish, and Norwegian (Bokmål, Nynorsk, generic). Formality is now respected (formal *Sie* in German, *vous* in French, etc.), technical terminology is preserved (entity_id, RGB, Home Assistant), and every new editor string is translated everywhere. Style preset names now show in your language too.

### 📷 Better images everywhere

Every file picker in Ultra Card now happily accepts modern formats: **WebP, AVIF, HEIC, HEIF, JPEG XL, APNG, BMP, TIFF, ICO, SVG**, and the old standbys. iOS Safari, Android, and HA companion apps that used to silently hide your HEIC photos can finally see them.

### 🐛 Bug fixes & polish

A pile of small-but-meaningful fixes:

- **Mobile no longer accidentally taps things while you're scrolling.** Tapping a button, icon, navbar item, row, column, or module mid-scroll is now correctly recognized as a scroll, not a tap.
- **Spinbox rapid clicks stack correctly.** Smashing the +/- buttons on a thermostat or number entity now adds up cleanly instead of collapsing onto the same value.
- **Images from the Home Assistant media browser actually show up.** Files picked from `media-source://` paths now resolve and display as expected.
- **Third-party custom cards load reliably.** Cards whose script registers after the dashboard (Bubble Card variants, Better Moment Card, etc.) now show a brief "Loading…" placeholder and swap in cleanly once they're ready, instead of rendering as a broken element forever.
- **The Add Module popup no longer gets clipped on iPad.**
- **No more flash of "Sample Text"** when a Text module with a template first paints or re-mounts.
- **Area Summary now reacts to live state** for auto-discovered entities (turn on an RGB light and it bumps to the top of the list).
- **Nested layouts are fully covered everywhere.** Entity detection, import/export, template migration, and module-limit counting all correctly walk into Stack Overlay, Accordion, Popup, and Slider containers.
- **`$variable` entity pickers no longer silently overwrite themselves** with the resolved entity ID.
- **Module margin defaults migrate cleanly** from older saved cards so your spacing doesn't suddenly change.
- **The Markdown module's HTML Support card** is now structured cleanly.
- **"Template Mode" is consistently capitalized** across every module that uses it.

### 🛠️ Behind the scenes

A new automated test guards the editor refactor. Any future module that introduces a one-off file picker, switch, or segmented button will now fail CI before it ships. We also added a Layout tab test suite covering every module type, and a module-tabs audit script so we can spot-check what every module exposes in its Design areas.

### 💛 Thank you, beta testers

The ten beta releases this cycle gave us six weeks of real-world feedback, and almost every fix above came from someone telling us "hey, this thing does X, could it do Y instead?" Keep it coming.

Enjoy 3.4.0. 🎉

---

## Version 3.4.0-beta10

### 🔧 Improvements

- **Improved every module editor to look and feel identical with a canonical UI refactor** - 51 modules (every `*-module.ts`) had their `renderGeneralTab` migrated off bespoke `<input type="file">`, `<ha-switch>`, `<ha-icon-picker>`, raw `<select>`, and ~10 hand-rolled segmented-button class names (`option-btn`, `layout-style-option`, `view-mode-btn`, `style-btn`, `control-button-group`, `position-option`, `position-grid`, `alignment-btn`, `orientation-btn`, `species-btn`) plus the old `filter-chip` pattern. Every module now renders through the same shared helpers (`renderFileField`, `renderChipListField`, `renderSegmentedField`, `renderIconField`, `renderColorField`, `renderSliderField`, `renderEntityPickerWithVariables`, `renderFieldSection`, `renderSettingsSection`) so file uploads, icon pickers, segmented controls, chip lists, color pickers, and sliders look pixel-identical from one module to the next — no more "this module's source picker looks slightly different from that module's".
- **Improved file uploads with a new `<ultra-file-picker>` component** - Single source of truth for module file/image uploads: primary-color "Choose file" button, dashed drop-zone framing, current-file chip with × to clear, toast notifications on success/failure, and an uploading spinner state. Replaces ~12 different hand-rolled `<input type="file">` implementations that each had their own dashed-zone, button color, and path-display behavior.
- **Improved icon pickers with a new `<ultra-icon-field>` component** - Wraps `<ha-icon-picker>` with the same field-title / field-description typography used by every other shared field helper, so an icon picker in one module is visually indistinguishable from one in another module.
- **Improved segmented controls with a new `<ultra-segmented>` component** - Single mutually-exclusive-string picker used everywhere (source-type, alignment, direction, layout-style, badge corner, etc.). Auto-picks grid layout (4 → 2×2, 6 → 3-col, 9 → 3×3) so the old "3 buttons + 1 leftover wrap" pattern is gone, and supports an `icon` per option for visual segmented choices.
- **Improved chip lists with a new `<ultra-chip-list>` component** - One implementation for "list of strings or entity ids with add/remove" UI. Three modes (`free-text` for keywords, `entity` with `ha-entity-picker` for entity ids, `select` for domain dropdowns) and two variants (`primary` for additive lists, `exclude` red chips for exclusion lists). Replaces every per-module `domain-chips` / `filter-chip` implementation.
- **Improved sliders by switching `renderSliderField` to HA-native `<ha-slider>`** - The slider track and thumb now visually match every other slider in Home Assistant (settings dialogs, light brightness, etc.) instead of a custom `<input type="range">`. The Hover Effects animation Duration slider in `global-actions-tab.ts` was migrated to the same native slider so all slider-style numeric inputs across the editor look identical. The shared layout-tab test harness was updated to recognize `<ha-slider>` as an interactive control.
- **Improved Auto Entity List pinned/hidden entity UX** - Pinned and hidden entity lists now render as friendly-name chips you click to expand inline overrides (vs. the previous "expand the row" pattern). The `ha-entity-picker` is remounted after each selection so the combobox reliably clears, the chip text uses the entity's friendly name (falling back to the entity id slug), and active chips get a subtle ring so the currently-edited entity is obvious.
- **Improved global Design tab consistency** - The background-image uploader was migrated to `<ultra-file-picker>` and the responsive-mode toggle now goes through `UcFormUtils.boolean` instead of a raw `<ha-switch>`, removing the last in-module "this looks different from everything else" widgets in the Design tab.
- **Improved Bar module General tab structure** - The percentage-type picker, configuration sub-modes, "Bar Percentage Entity", and "Limit Value Entity" fields are now all contained inside a single visible `.settings-section` box instead of floating outside the section frame, matching every other module's section-wrapped layout.

### 🚀 New Features

- **Added a canonical-patterns static test that blocks every forbidden bespoke widget** - New `src/modules/__tests__/module-canonical-general-tab.test.ts` (~285 lines) scans every module's `renderGeneralTab` for ~15 forbidden patterns (`<input type="file">`, `<input type="checkbox">`, `<ha-switch>`, `<ha-icon-picker>`, raw `<select>`, `option-btn`, `layout-style-option`, `view-mode-btn`, `style-btn`, `control-button-group`, `position-option`, `position-grid`, `alignment-btn`, `orientation-btn`, `species-btn`, `filter-chip`, bare `conditional-fields-group` without a header, nested `injectUcFormStyles` inside a `<style>` tag). Every module must either be in the explicit `CANONICAL_ENFORCED_MODULES` list (60+ modules) or have a documented carve-out reason, so any future module that reintroduces a bespoke widget fails CI. A companion regression-guard test pins the shared `.settings-section` CSS (background, border-radius, padding) so a future refactor cannot silently strip the visible section box again.
- **Added `BaseUltraModule.renderFileField`, `renderChipListField`, `renderSegmentedField`, `renderIconField`, and `renderColorField` helpers** - The canonical module-authoring API now covers every common widget out of the box. Each helper handles the field-title / field-description typography, container spacing, and `triggerPreviewUpdate` wiring so module authors never have to think about it.
- **Added `<ultra-segmented>` icon support per option** - Segmented options can declare a `mdi:` icon that renders above the label, replacing per-module hand-rolled "icon + label inside a button" segmented widgets (people layout, virtual pet species, etc.).

### 🐛 Bug Fixes

- **Fixed `renderUcForm` label semantics by renaming `hideLabels` → `showLabels`** - The fifth argument now reads naturally: pass `showLabels: true` only when the schema has friendly human-readable `label` strings. The previous double-negative (`hideLabels = true` to hide labels) led to several modules leaking raw underscored field names (`_add_data_item` etc.) into the UI when authors forgot to pass `hideLabels`. The default flips so the common case (no labels) is correct without explicit opt-in.
- **Fixed Auto Entity List entity-picker reset after each pin/hide selection** - The `ha-entity-picker` used to keep the previously-selected entity in its text field after a pin/hide, so the next add could silently re-target the same entity. The picker is now remounted with a fresh `keyed()` block after every selection, mirroring HA's own behavior.

### 🌐 Translations

- **Added new editor strings across all 13 languages** - New translation keys for "Choose file" / "Remove file" upload labels, the attribute-entity description, Auto-entity-list direction / alignment / badge-corner labels, info-module data-item type labels (Location / Battery / Time Info / Media / Sensor / Device State / Attribute / Toggle), pinned/hidden-entity chip add labels and override headings, and the dropdown Template-Mode section now ship in Catalan, Czech, Danish, German, English (US/GB), Spanish, French, Italian, Dutch, Polish, Swedish, Norwegian (Bokmål / Nynorsk / generic).

---

## Version 3.4.0-beta9

### 🚀 New Features

- **Added 3D Transform controls to the Design tab** - Every module, row, and column now gets a new "3D Transform" section in its Design tab with a perspective field plus rotateX, rotateY, and rotateZ fields, so you can tilt cards forward/back, turn them left/right, or spin them in place using one or more transform properties. A shared transform-3d-utils helper keeps the behavior identical for plain modules, the Bar module, and the Stack Overlay container, and Stack layers automatically relax overflow clipping when a child uses a 3D transform so rotated corners no longer get chopped off at the layer boundary.

### 🔧 Improvements

- **Improved mobile editor by docking the live preview directly under the tabs** - On phones, Home Assistant's live card preview was previously pushed to the bottom of the edit dialog where it was easy to miss while scrolling through fields. The editor now relocates HA's .element-preview node into a slot between the Builder / Card Settings tabs and the form content so the preview sits right where you're working. The actual DOM node is moved (not cloned) so HA's preview-update machinery is unaffected, and the element is restored to its original parent when the dialog closes or the viewport widens back to desktop.
- **Improved Layout tab maintainability by removing dead code** - Dropped a legacy "Other" sub-tab from the Tabs-section child editor (about 30 lines), removed an unreachable _renderLogicTab method (about 108 lines that was superseded by the shared GlobalLogicTab.render path), and cleaned up an out-of-scope isBarModule reference inside row-design rendering. Net effect: layout-tab.ts is 29 lines smaller and easier to reason about, with no behavior change.
- **Improved Layout tab test coverage and module-audit tooling** - Six new Vitest suites (about 700 lines) cover the tab structure for every module type (modules, rows, columns, layout containers, tabs-section children, plus an all-modules general-tab harness) so future module additions can't accidentally drop or rename a tab. A companion scripts/audit-module-tabs.cjs script walks every module and writes docs/sanity-check/design-area-tabs-audit.md so we can spot-check which Design areas each module surfaces. Test environment switched from node to jsdom (with a shared setup file) so module render paths can be exercised end-to-end.

---

## Version 3.4.0-beta8

### 🚀 New Features

- **Added "Show item border" toggle to the Battery Monitor module** - A new boolean setting in the Display section lets you remove the 1 px outline drawn around each device tile, for a cleaner borderless look on dashboards that already use card backgrounds or dividers. Applies to all four visual styles (List, Bar, Card, Ring) and defaults to on so existing battery-monitor configs render identically.

---

## Version 3.4.0-beta7

### 🚀 New Features

- **Added Stack Overlay layout module** - A new layout container that layers child modules on top of each other with anchor-based absolute positioning — perfect for hero images with overlaid text, camera feeds with corner badges, side-by-side clock and weather widgets, or album-art-plus-media-controls. Each child has 9 anchor points (top/middle/bottom × left/center/right), pixel/percent offsets, configurable width/height/opacity, and an optional z-index override. The container itself supports six aspect ratios (16:9, 4:3, 3:2, 1:1, 2:3, auto) plus a clip-overflow toggle. Four ready-made presets are included (Hero, Camera + badge, Clock + weather, Media) so the most common overlay patterns are one click. Fully integrated into nested-layout drag-and-drop, entity detection and mapping, export/import ID regeneration, template migration, third-party module-limit counting, and preset wizards.
- **Added "Never" display mode** - Modules can now be set to display_mode: 'never' to completely hide them without deleting them, which makes it easy to temporarily disable a tile while iterating on a dashboard without losing its configuration.

### 🔧 Improvements

- **Improved cloud backup UX by removing the automatic newer-backup notification banner** - The editor no longer pings the cloud backup endpoint on every open or surfaces an auto-popup banner suggesting you load a newer remote backup. Cloud restore now happens only when you explicitly open the snapshots panel, which removes a confusing auto-prompt that could overwrite unsaved local edits and trims unnecessary network requests from every editor open. The corresponding checkForUpdates() backup API and all related banner UI (~250 lines) were removed.
- **Improved layout preview to scroll with the page by default** - The preview window in the Layout tab now starts unpinned so it follows the page as you scroll instead of sticking to the viewport. You can still pin it back into place with the existing toggle.

### 🐛 Bug Fixes

- **Fixed nested-container coverage in entity detection, import/export, template migration, and third-party module-limit counting** - Services that traverse nested modules (uc-entity-detector, uc-entity-mapper, uc-export-import-service, template-migration, third-party-limit-service, wizard-adaptation-engine) now correctly recurse through Stack Overlay containers and the previously-missed Accordion, Popup, and Slider containers. Imports and exports re-ID nested children consistently, entity remapping reaches deeper into nested layouts, template migration honors container nesting on every layer, and third-party module limits count every layer regardless of which layout wraps it.

---

## Version 3.4.0-beta6

### 🚀 New Features

- **Added Auto Entities List module** - A new data module that dynamically discovers and lists Home Assistant entities by domain, device_class, state, and keyword filters, with four row styles (Compact, Detailed, Slim, Card), pinned and hidden entities, sort by name / last-changed / state / domain, configurable columns and row spacing, optional entity-color highlighting (e.g. RGB lights tint their own row), per-row label/icon/color overrides, and full action support (tap/hold/double-tap). Localized across all 13 supported languages.
- **Added dynamic icon and icon_color support to Text-module templates** - Unified templates on Text modules can now return `icon` and `icon_color` in addition to `content`, `color`, and `container_background_color`, letting a single template drive both the displayed value and the icon glyph and color from one expression (e.g. swap between mdi:fire / mdi:thermometer / mdi:snowflake based on a temperature sensor). The flash-of-default-content cache from beta4 was extended to cover icon and icon_color too, so re-mounts paint the last-good icon instantly. New cheatsheet example, supported-keys table, and module docs updated.

### 🔧 Improvements

- **Improved module picker layout with four themed groups** - The "Add Module" picker now organizes modules into Data & Lists, Content & Media, Controls, and Input Helpers (each with its own header icon and description) instead of one long flat "Content Modules" list, making the growing module catalog much faster to scan. Group rendering is now shared via a single helper for consistent spacing and styling. Dynamic List was also recategorized from layout into the new Data & Lists group, where it fits the auto-list, alert-center, activity-feed, battery-monitor, and area-summary family.

---

## Version 3.4.0-beta5

### 🚀 New Features

- **Added Battery Monitor Pro module** - A new auto-discovery module that scans Home Assistant for `sensor.*_battery` entities, `device_class: battery` binary_sensors, and any entity exposing a `battery_level` attribute (vacuums, trackers, phones), then highlights the lowest devices with critical / low / OK color states. Five visual styles are included out of the box — List (compact rows), Bars (full-width meters), Cards (tile grid), Rings (circular gauges), and Strip (heatmap) — plus configurable critical (≤10%) and low (≤25%) thresholds, an optional "show only below low threshold" filter, lowest-first / highest-first / alphabetical / unchanged sort orders, charging indicator detection, exclude-pattern and hidden-entity lists, per-entity label/icon/color overrides, and full color theming for critical, low, OK, charging, primary text, secondary text, and card background. Discovery mode supports Auto, Manual, or Both so you can mix curated picks with automatic discovery.
- **Added Ultra Card-module-patch-by-id global event for deep nested-module updates** - New `src/utils/uc-layout-patch-module.ts` helper plus a Layout Tab listener that lets a module dispatch `{ moduleId, updates }` and have the editor patch its own settings anywhere in the layout tree, including modules nested inside vertical stacks, horizontal stacks, panels, panes, tabs, and sections. This unblocks in-place module-side actions (e.g. Battery Monitor's "remove this entity" chip) that previously could not write back through the editor when nested.

---

## Version 3.4.0-beta4

### 🐛 Bug Fixes

- **Fixed 3rd-party cards breaking when their script loads after the dashboard** - Custom cards whose element class hadn't yet registered (e.g. better-moment-card, some Bubble Card variants) would render as HTMLUnknownElement, and the hass/config we assigned would silently shadow the prototype setters once the element later upgraded — permanently preventing cards that only paint inside `set hass` from rendering. Ultra Card now detects the unregistered class up-front, shows a lightweight "Loading..." placeholder, and uses customElements.whenDefined() to swap in the real element after registration completes (with a 15 s timeout fallback so a typo doesn't show "Loading" forever).
- **Fixed Module picker being clipped inside Home Assistant's edit-dialog on iPad** - The "Add Module" popup was rendered inside an HA ancestor that established a CSS containing block (transform/filter/contain), so `position: fixed; inset: 0` collapsed against the dialog surface instead of the viewport. The picker is now promoted into the browser's top layer via the Popover API so it always covers the full viewport. Browsers without Popover API support (Safari < 17) silently keep the previous in-flow behavior.
- **Fixed flash of "Sample Text" in template-mode Text modules on first paint and re-mount** - Unified templates resolve asynchronously, so the module would briefly show the default placeholder (or the user-saved text field) for one frame before the subscription settled. The text module now caches the last successful state_text, color, and container_background_color per template key and seeds re-renders from that cache; when no cached or live value is available it renders an invisible non-breaking space so the line keeps its height without any visible layout shift.
- **Fixed Area Summary not reacting to live state on auto-discovered entities** - The host card's shouldUpdate filter only saw entity IDs statically present in the module config (pinned/hidden/temperature/humidity), so changes to auto-resolved lights, climate, and quick-action entities (e.g. an ESP32 RGB LED turning on) would not trigger a re-render. Added a new getRuntimeEntityIds() hook on BaseUltraModule; Area Summary now exposes its runtime-resolved entities and the host card recomputes them on every shouldUpdate so external state changes always paint live.

---

## Version 3.4.0-beta3

### 🚀 New Features

- **Added AI-powered translation pipeline** - New scripts/translate-locale.js uses OpenAI gpt-4o-mini with batched JSON-schema responses to translate locale files at roughly 20x the speed of the previous Google Translate engine, with glossary masking, per-language formality hints, and placeholder preservation.
- **Added translation tooling** - New translation-coverage.js, prune-stale-translations.js, refreshed translation-stats.js, and per-locale .meta.json files for tracking AI-translated keys and detecting regressions.
- **Added translation glossary** - New src/translations/_glossary.json defines never-translate technical terms (Home Assistant, entity_id, RGB, etc.) and per-language formality preferences (formal Sie for German, vous for French, etc.).

### 🔧 Improvements

- **Improved translations across all 13 languages** - Filled or refreshed translations in German, French, Spanish, Italian, Dutch, Polish, Swedish, Danish, Norwegian Bokmål, Norwegian, Norwegian Nynorsk, Czech, and Catalan, with the vast majority of UI strings now displaying correctly in the user's language.
- **Improved translations:fill missing-key detection** - Keys absent entirely from a locale (not just keys that match English) are now picked up automatically, making npm run translations:fill --all a true one-stop command after adding new English strings.
- **Improved prepare-build.js sync** - Now logs which specific keys were backfilled per locale for easier debugging.
- **Updated ESLint to v10 with flat config** - Replaced legacy .eslintrc.js with eslint.config.js using the typescript-eslint flat config style.

### 🐛 Bug Fixes

- **Fixed Style preset variant labels showing in English for non-English users** - Migrated editor.area_summary.preset to a clean nested structure with a separate preset_label key, so localize() can resolve variant names (Iconic soft, Graph glow, Compact controls, Photo overlay) in the user's language.
- **Fixed silent translation corruption from literal-dotted keys** - Hardened scripts/lib/translation-flat.js to throw clearly when a translation key contains a literal dot or produces duplicate flat paths, preventing the structural mismatch that previously caused area_summary.preset issues.

---

## Version 3.4.0-beta2

### 🐛 Bug Fixes

- **Mobile scroll suppression** — Tapping a button, icon, navbar route, row, column, or any module while scrolling on a phone no longer accidentally fires the action. All gesture handlers now track pointer movement and treat the gesture as a scroll/drag (instead of a tap) once the pointer travels past a 10 px threshold, mirroring the browser's own native click-suppression behavior. Removed `preventDefault()` on `pointerdown`/`pointerup` so native scrolling is no longer blocked.
- **Spinbox rapid-click stacking** — Successive +/- presses on entity-linked spinboxes (climate, number, input_number) now correctly stack with optimistic state, instead of collapsing onto the same value while waiting for the entity round-trip. A per-module optimistic value is held for ~1.5 s of inactivity so each tap operates on the freshest user-facing number, then yields back to entity state.
- **Image module media-source URIs** — Images picked from the Home Assistant media browser (`media-source://...` URIs) now resolve via the WebSocket call `media_source/resolve_media` and display correctly. Falls back to the legacy `/local/` rewrite when the media_source integration is unavailable, so existing setups with files in `/config/www/` keep working.
- **Default-margin migration repair pass (v2 → v3)** — Cards saved under v3.4.0-beta1 / earlier 3.3.x betas could lose their top/bottom 8 px defaults on modules that had at least one explicit margin direction set (e.g. `margin_left: -10px`). A v3 repair pass now restores the missing legacy 8 px top/bottom defaults, mirrors them to **both** the flat key (`margin_top`) and the design key (`design.margin_top`) so all module render paths agree, and also covers modules nested inside vertical/horizontal containers.
- **`$variable` entity picker overwrite** — Entity pickers bound to a `$variable` no longer silently overwrite the variable reference with the resolved entity ID on autocomplete hydration, focus/blur, or parent re-render events. Regression introduced in 3.3.0-beta2 when these pickers started displaying the resolved entity instead of the raw variable.

### 🔧 Improvements

- **Area Summary live re-sort** — Quick-action badge ordering and visibility now react to live entity state (e.g. a light turning on bumps it up the list, locks pin to the top when active) without requiring a full discovery cache re-resolve. Pinned-entity order is preserved across the live re-sort.
- **Documentation links** — README points to the new wiki for module documentation and the documentation home page.

### 🧪 Testing

- Added `media-resolver.test.ts` and `image-upload.test.ts` covering media-source resolution, caching, fallback behavior, and `getImageUrl` paths.
- Expanded `template-migration.test.ts` with full coverage of the v1/v2 → v3 module-default-margin migration (zero-explicit, partial-explicit, container-nested, and idempotency cases).

---

## Version 3.4.0-beta1

### 🚀 New Pro Modules

- **Alarm Panel** — Full `alarm_control_panel` control with three layouts (Hero, Standard, Compact), a 3×4 PIN keypad, arm-mode buttons auto-detected from `supported_features`, triggered-state pulsing ring animation, and optimistic state management
- **Solar Analytics** — Live solar power, grid import/export balance, battery SoC ring gauges, self-sufficiency %, and today's energy totals (kWh produced / imported / exported) in Full and Compact layouts
- **Screensaver** — Kiosk-grade full-screen overlay with 10 visual styles (Classic, Minimal, Neon, Retro, Frosted Glass, Photo Corner, Sunrise, Dark Luxe, Split, Ambient), configurable idle timeout, image slideshow, weather display, and binary sensor activation

### ✨ Screensaver Highlights

- **10 distinct styles** — each with its own background, typography, and animation treatment (animated gradients, CRT scanlines, neon glow, backdrop-filter glass, floating orbs, gold editorial)
- **Body portal rendering** — the full-screen overlay is appended directly to `document.body`, completely escaping HA card shadow-DOM and CSS `transform` containment so `position:fixed` truly covers 100vw × 100vh
- **Reliable dismiss** — all `@click` / `@keydown` handlers on a single outer wrapper div; Lit `TemplateResult` spreading in element-attribute position is avoided
- **Smart re-activation guard** — after a manual tap-dismiss, idle-timer re-activation is blocked for one full `idle_timeout` period; entity-triggered re-activation uses a separate short `trigger_buffer` (default 5 s)
- **Entity transition detection** — fires on OFF→ON state transitions only, not on every hass render tick; entity-driven dismiss does not stamp the manual-dismiss guard
- **Editor style preview** — 180 px inline preview box with live clock visible only in `ha-preview` context; invisible on the dashboard (`:host { display:none }` when sole module in card)
- **Configurable trigger buffer** — 0–60 s slider controls how long after a manual dismiss the activation entity can re-trigger

---

## Version 3.3.0-beta29

### 🚀 New Features

- **Added support for Jinja templates in tap, hold, and double-tap actions** - URL, Navigation Path, Entity, and Service Data fields now render at tap time
- **Added A dedicated Actions section to the Template Cheatsheet with copy-ready examples for URL, navigate, and perform-action templates** - Enhanced template processing and dynamic content evaluation
- **Added Inline "Supports Jinja templates" hint with a one-click Examples button under tap, hold, and double-tap action editors** - Enhanced template processing and dynamic content evaluation
- **Added per-tick Bar scale customization via unified templates** - Return a ticks array of position, label, and per-tick color
- **Added Cheatsheet examples for Bar ticks templates (battery range highlight, fuel gauge with reserve mark, dynamic colors via Jinja loop)** - Enhanced template processing and dynamic content evaluation

### 🔧 Improvements

- **Improved Bar edge label clamping by accounting for first and last character anchor offset so edge labels no longer drift inward unnecessarily** - Enhanced bar visualization and progress display
- **Improved Bar custom-labels editor copy with a clearer placeholder and an explicit tip about the dash hide token** - Enhanced bar visualization and progress display
- **Improved Bar tick label hide tokens** - Now dash, underscore, none, {none}, and hide are all accepted in both static custom labels and unified-template ticks

---

## Version 3.3.0-beta28

### 🔧 Improvements

- **Improved Bar scale edge-label clamping behavior with explicit per-bar control.** - Enhanced bar visualization and progress display
- **Improved live editor responsiveness for Bar scale labels during width changes.** - Test your changes directly in the editor preview

### 🐛 Bug Fixes

- **Fixed Bar edge clamping regressions so edge labels no longer reset or misalign during real-time resize.** - Resolved content overflow and clipping issues
- **Fixed Bar clamp overlap handling by prioritizing edge labels and hiding conflicting adjacent ticks only when needed.** - Improved text rendering and styling capabilities

---

## Version 3.3.0-beta27

### 🔧 Improvements

- **Improved Import wizard by hiding duplicate default-action entity mappings** - Enhanced action handling and user interaction response

### 🐛 Bug Fixes

- **Fixed Import behavior so default actions inherit module entity resolution at runtime** - Enhanced module functionality for better user experience

---

## Version 3.3.0-beta26

### 🔧 Improvements

- **Improved Dropdown portal re-parenting to the active overlay container when context changes** - Enhanced dropdown functionality and responsiveness

### 🐛 Bug Fixes

- **Fixed Overlay host resolution so dropdowns, graph tooltips, and camera fullscreen modals render above popup content** - Enhanced dropdown functionality and responsiveness
- **Fixed Action entity detection and mapping to stop inheriting or forcing primary entities on default actions** - Enhanced action handling and user interaction response

---

## Version 3.3.0-beta25

### 🚀 New Features

- **Added Boolean input option to show or hide entity names independently from labels** - Better entity state handling and real-time display
- **Added Alignment control (None, Left, Center, Right) for boolean input content row and label** - Enhanced row layout and organization

### 🔧 Improvements

- **Improved Boolean input state text placement to flow beside the toggle and after optional entity names** - Improved toggle state handling and reliability
- **Improved Boolean input editor by showing entity-name toggle only for switch and checkbox styles** - Improved toggle state handling and reliability

### 🐛 Bug Fixes

- **Fixed Boolean input label behavior so custom labels no longer force entity names in switch and checkbox modes** - Better entity state handling and real-time display

---

## Version 3.3.0-beta24

### What's in this build

This beta improves Bar scale readability on smaller screens, makes import mapping catch action entities more reliably, and hardens migration/clipboard behavior in the editor flow.

- **Bar scale readability controls** — Added `Clamp Edge Labels Inward` plus optional mobile-only scale settings for breakpoint targeting, reduced label density, and numeric label abbreviation (for example `1200 -> 1.2k`) to prevent overlap on tight layouts.
- **Action entity import mapping** — Entity detector and mapper now scan/remap entities inside action configs (`tap_action`, `hold_action`, `double_tap_action`, side actions, and `target.entity_id` arrays), so imported cards preserve action targets more consistently.
- **Template migration parity in editor** — Opening a card in the visual editor now auto-migrates legacy template fields at config level and emits an internal config update when migration changed data, helping repaired configs persist without extra manual steps.
- **Clipboard storage fallback reliability** — Export/import clipboard writes now correctly check storage helper return values before falling back, improving behavior when localStorage is unavailable or quota-limited.
- **Regression coverage updates** — Added migration tests for full-config auto-migration paths to reduce risk of template regressions between runtime and editor.

---

## Version 3.3.0-beta23

### What’s in this build

This beta focuses on editor productivity, safer interactions, and better accessibility/localization in the import/favorites flow.

- **Paste actions in overflow menus** — Added missing `Paste` options to three-dot menus across regular modules, layout modules, nested layouts, deep-nested layout children, and tabs section children. Paste now appears contextually when clipboard content exists.
- **Favorite and import dialog upgrades** — Added localization hooks, proper dialog semantics (`role="dialog"` / `aria-modal`), keyboard support (`Esc` close + tab trapping), and focus restoration for a cleaner, more accessible workflow.
- **Snapshot restore polish** — Restore method now defaults to Smart on open, selected method resets on close, and dialog styling now respects Home Assistant theme tokens for better visual consistency.
- **Safer confirm behavior** — Destructive confirms now default focus to Cancel and require explicit Confirm focus when pressing Enter, reducing accidental destructive actions.
- **Config validation feedback** — Added deduplicated validation toasts in the editor so invalid config issues surface clearly without repeated spam.
- **Documentation refresh** — Updated development path guidance (`HA_DEPLOY_PATH`) and refreshed README copy for module count and supported languages.

---

## Version 3.3.0-beta22

### What’s in this build

This beta is mostly a **wide reliability and polish pass** across the card, editor, and modules—things should feel a bit more predictable when you tweak settings, use nested layouts, or work with colors and backups.

- **Editor & layout** — Smoother day‑to‑day use when building cards, searching for cards to add, and working with rows, tabs, accordions, sliders, popups, and similar layout pieces.
- **Modules & controls** — Many small fixes and cleanups so individual modules behave more consistently with your configuration.
- **Colors & visuals** — Tweaks to color pickers, gradients, and related UI so choices line up better with what you see on the dashboard.
- **Backups, snapshots, and optional cloud flows** — Continued hardening so those tools stay dependable next to your normal editing workflow.

**Heads up:** There are no intentional breaking changes to existing cards. If anything looks odd after updating, try a browser refresh; if it persists, re‑save the card once and let us know.

---

## Version 3.3.0-beta21

### 🚀 New Features

- **Added Alert Center module with active alert rollup, severity-based sorting, manual include/hidden entity pickers, accent styling, and tile radius controls** - Enhanced module functionality for better user experience
- **Added Alert Center module wiring across type definitions, core loader registry, module manifest metadata, translations, and dedicated documentation** - Enhanced module functionality for better user experience
- **Added Manual temperature and humidity entity overrides for Area / Room Summary to avoid incorrect auto-discovery sources** - Better entity state handling and real-time display

### 🔧 Improvements

- **Improved Area / Room Summary editor with accent color picker integration, entity name toggle, photo overlay source options (upload/url/entity), and configurable tile border radius** - Improved toggle state handling and reliability

### 🐛 Bug Fixes

- **Fixed Area / Room Summary preview stability by isolating resolve cache per render context and reducing unnecessary immediate refresh triggers** - Test your changes directly in the editor preview
- **Fixed Pinned entity behavior so pinned entities are always surfaced in quick actions (unless hidden), with improved pinned/hidden chip picker UX and alignment refinements** - Enhanced action handling and user interaction response

---

## Version 3.3.0-beta19

### 🔧 Improvements

- **Improved Bar scale label rendering to avoid edge text cutoff while preserving visual alignment.** - Improved text rendering and styling capabilities

### 🐛 Bug Fixes

- **Fixed Bar tick and percentage label alignment so labels center with start/end ticks.** - Enhanced bar visualization and progress display
- **Fixed Bar module wrapper clipping by preventing automatic overflow:hidden on bar wrappers unless explicitly configured.** - Resolved content overflow and clipping issues

---

## Version 3.3.0-beta18

### 🔧 Improvements

- **Improved Bar scale label rendering to avoid edge text cutoff while preserving visual alignment.** - Improved text rendering and styling capabilities

### 🐛 Bug Fixes

- **Fixed Bar tick and percentage label alignment so labels center with start/end ticks.** - Enhanced bar visualization and progress display
- **Fixed Bar module wrapper clipping by preventing automatic overflow:hidden on bar wrappers unless explicitly configured.** - Resolved content overflow and clipping issues

---

## Version 3.3.0-beta18

### 🐛 Critical Fix: Stable IDs for Pasted YAML Info/Icon Template Items

**TL;DR:** The tester sample revealed why direct YAML paste could keep the top Info item blue while a duplicated/imported card worked. The pasted YAML's first `info_entities` item had no child `id`, while the duplicated item had one. Missing child IDs can make template cache keys unstable between render/setup paths, so the template result is written under one key while the render reads another and falls back to blue. Beta18 automatically assigns stable deterministic child IDs during normalization.

**What changed:**

- Automatically assigns stable IDs to child template items that are missing them:
  - `info_entities`
  - `icons`
  - `toggle_points`
  - status summary `entities`
- This is fully automatic. No migration button, no user action, no card duplication required.
- Added regression coverage for already-unified `info_entities` pasted without IDs.
- Built from a clean scope for this template/ID fix; unrelated local bar-module work was left out.

### ⚠️ Testing Focus

- Paste the tester YAML directly into a dashboard. The top Info item should color correctly without importing through Ultra Card and without duplication.
- Regression-check duplicated/imported Info modules and Icon modules.

---

## Version 3.3.0-beta17

### 🐛 Critical Fix: Automatic Self-Heal for Half-Migrated Template Configs

**TL;DR:** Some existing cards still stayed blue after beta16 because they were already in a half-migrated state: `unified_template_mode` was enabled, but `unified_template` was empty while legacy fields like `dynamic_color_template` still existed. The migrator saw unified mode and skipped them. Beta17 repairs those configs automatically during card load.

**What changed:**

- No migration button was added. Migration remains fully automatic.
- `autoMigrateConfigSlice()` now only skips migration when there is a usable, non-empty `unified_template`.
- Half-migrated Info/Icon entries are repaired from legacy fields such as `dynamic_color_template`.
- Template migration now runs recursively during config validation (`setConfig`) so existing saved cards are normalized before rendering, not only when a duplicate/editor path happens to re-render a module.
- Added regression coverage for half-migrated `info_entities` where unified mode is enabled but the unified template is blank.

### ⚠️ Testing Focus

- Existing Info modules that stayed blue should self-heal after installing and hard-refreshing, without duplicating cards/modules.
- Duplicated Info modules and Icon modules should keep working as they did in beta15/beta16.

---

## Version 3.3.0-beta16

### 🐛 Critical Fix: Existing Info Modules Auto-Migrate Correctly

**TL;DR:** Beta15 fixed live template color updates, but some existing saved **Info** modules still needed to be duplicated before colors started working. Duplicating created a freshly normalized module config. Beta16 makes the existing saved config self-heal automatically.

**What changed:**

- Fixed the legacy template auto-migration path for Info modules: current configs store rows in `info_entities`, but the migration helper only checked the older/intermediate `entities` shape.
- Existing Info modules with legacy template fields such as `dynamic_color_template` now migrate to unified templates during render, the same way duplicated modules did.
- Icon modules were already covered by the migration path; this release closes the Info-module gap so users should not need to duplicate cards/modules.
- Added a regression test proving `info_entities` legacy dynamic color templates become unified `icon_color` templates automatically.

### ⚠️ Testing Focus

- Upgrade, hard-refresh the dashboard, and confirm existing Info modules with template-driven icon colors start working without duplicating.
- Regression-check Icon modules with template-driven icon colors; they should continue working from beta15.

---

## Version 3.3.0-beta15

### 🐛 Critical Fix: Unified template colors update again (reverts beta14 injection approach)

**TL;DR:** In Developer Tools → Template, a template that only pulled entity state via prepended `{% set _uc_state_obj = states('sensor.x') %}` did **not** register entity listeners — HA never re-pushed `render_template` results. Beta14 relied on that for “subscribe once” behavior, so unified `icon_color` / JSON templates evaluated **once** and froze. **Beta15** removes the injection, restores `**buildEntityContext` → `variables`**, and `**TemplateService` re-subscribes** whenever `computeEntitySignature(entity, hass)` changes (state + key attributes), with a **per-key generation counter** so stale websocket callbacks are ignored.

**What changed:**

- `**injectEntityContextIntoTemplate` is no longer used** in icon, info, bar, gauge, spinbox, toggle, dropdown, text, markdown, camera, graphs, status-summary, or dynamic-list paths (helper remains in `uc-template-processor.ts` for compatibility).
- `**subscribeToTemplate(..., entitySignature?)`** — when `entitySignature` is passed, Ultra Card unsubscribes and opens a fresh `render_template` subscription whenever the signature changes so HA always receives up-to-date `variables` (`state`, `attributes`, `unit`, etc.). When omitted (layout columns, logic conditions, etc.), behavior stays “subscribe once”.
- **Race safety:** monotonic `_liveGenByKey`; callbacks from superseded subscriptions are dropped. **First WS message** after each subscribe always writes `hass.__uvc_template_strings` and fires `onResultChanged` (no “unchanged string” skip on first push).
- **Anti-flash:** `_lastUnifiedIconDisplayColorByKey` / `_lastUnifiedInfoIconColorByKey` restored for the brief window around re-subscribe.
- **Dynamic list (todo-template / action):** stable subscription keys per module + signatures derived from todo entities + item payload / watch entities + response JSON so list templates refresh without leaking one subscription per items hash.

### ⚠️ Testing Focus

- **Rainbow `icon_color` on `input_number` / sensor** — should track live without refresh (same JSON template users reported stuck on beta14).
- Info + icon unified templates using `{{ state }}`, `state_number`, `attributes.*`.
- Dynamic list todo-template and action sources after edits / todo changes.

---

## Version 3.3.0-beta14

### 🐛 Critical Fix: Reverted template engine to the proven 3.2.1 model + entity context auto-tracking

After several betas of patching around edge cases, beta14 takes a different approach: we went back to the `3.2.1` template service (which was stable in production for months) and solved the original "one step behind" bug at its root, so all the fragile race-condition fixes become unnecessary.

**What changed under the hood:**

- **Entity context is now injected directly into the Jinja template** before it's sent to Home Assistant. Your `{{ state }}`, `{{ attributes.foo }}`, `{{ state_number }}`, etc. are automatically prepended with `{% set state = states('sensor.xxx').state %}` etc. HA's `render_template` websocket sees these `states(...)` calls, auto-tracks the referenced entity, and re-evaluates + re-pushes the template on every state change — no resubscription required.
- **Template service reverted to a "subscribe once, never refresh" model** matching 3.2.1. No more signature comparison, generation tokens, synchronous cache invalidations, or hold-cache workarounds. The websocket is the single source of truth; whatever it pushes becomes the current value.
- `**updateHass` carries over `__uvc_template_strings`** from the outgoing hass object to the new one, so results don't get lost when HA creates a new hass object on every entity state change.

**What this fixes:**

- ✅ Info module unified-template colors now update live on every state change (including fast-changing sensors).
- ✅ Icon module colors keep the same behavior they had in 3.2.1, without the race conditions introduced by later betas.
- ✅ Bar, gauge, spinbox, toggle, and dropdown unified-template entities also benefit from the auto-tracking injection.
- ✅ No more "stuck at white/neutral", "one step behind", or "blue flash then correct" symptoms.

### ⚠️ Testing Focus

- Unified template `icon_color` on fast-updating sensors in both info and icon modules.
- Templates that use `{{ state }}`, `{{ state_number }}`, `{{ attributes.* }}`, `{{ friendly_name }}`, `{{ unit }}` — all should receive live updates without a page refresh.
- If you already use `{{ states('sensor.xxx') }}` directly, nothing changes for you.

---

## Version 3.3.0-beta13

### 🐛 Bug Fixes

- **Info module unified template colors never update on fast-changing sensors** — Identified the root cause: hold caches (`_lastUnifiedInfoIconColorByKey` etc.) were only populated in the render path, but `subscribeToTemplate` clears `hass.__uvc_template_strings[key]` *synchronously* before the render reads the value whenever entity state changes. This meant the hold was never set for frequently-updating sensors, so the color stayed permanently neutral/white. Fix: hold caches are now populated immediately inside the WS subscription callback (before the 100 ms debounce), so the holds always survive the next render's synchronous cache invalidation.
- **Icon module: same hold-cache race condition hardened** — Applied the same callback-time hold-cache update to all five subscription sites in the icon module via a new `_refreshIconHoldCaches()` helper. Icon module worked previously because icon entities tend to change state infrequently; this makes it robust for fast-changing entities too.

### ⚠️ Testing Focus

- **Frequently-updating sensors** (fuel consumption, temperature, power draw, etc.) with unified template colors in info module items — colors should now update on every state change without flash or stuck values.
- Tap/toggle entities used in icon module should be unaffected (regression check).

---

## Version 3.3.0-beta12

### 🔧 Improvements

- **Info module anti-flash: neutral initial color** — The `displayIconColor` fallback chain in unified template mode no longer includes `entity.icon_color` (which defaults to `var(--primary-color)` / primary blue). It now falls back to `entity.state_color` then `var(--secondary-text-color)`, so the icon stays in a neutral tone while the first websocket result is in flight instead of flashing blue.
- **Extended last-known-color caching to all info module colors** — The in-memory anti-flash cache now covers `icon_color`, `name_color`, `state_color`, and icon itself. When the template cache is briefly cleared during re-subscription, all four values hold their last resolved state rather than reverting to defaults.
- **Toggle module template subscriptions now context-aware** — Changed the subscription key prefix from `toggle_unified_` to `unified_toggle_` so the template service treats toggle templates as string-based. Subscriptions now correctly refresh when context variables (e.g. `{{ state }}`) change, matching the behavior of icon, info, bar, gauge, and spinbox modules. The old `if (!hasTemplateSubscription)` guard is also removed so the signature comparison is reached on every render.

### 🐛 Bug Fixes

- **Info module unified template colors not updating after initial render** — Root cause was the fallback to `entity.icon_color: var(--primary-color)` which masked the held cache value and made subsequent re-renders look stuck or flash blue. Now fixed with both the fallback chain change and the broader per-key hold cache.

---

## Version 3.3.0-beta11

### 🔧 Improvements

- **More reliable multi-template refreshes** — `triggerPreviewUpdate` now clears and reschedules a single debounced `ultra-card-template-update` dispatch instead of skipping when a timer was already armed, so overlapping websocket callbacks from different modules no longer get dropped on busy dashboards.
- **Snappier template follow-through** — Default debounce for template-driven updates is reduced from 150ms to 50ms for module triggers, the main card listener, and the global actions tab helper.
- **Smoother unified-template icon colors (Info)** — While unified mode is waiting on HA, the icon color chain avoids defaulting to primary blue: it prefers design / `icon_color` / `state_color`, then secondary text.
- **Smoother unified-template icon colors (Icon)** — When the per-key template cache is briefly empty during resubscribe, the renderer reuses the last successful unified `icon_color` for that key (in-memory), with sensible fallbacks when no prior color exists yet.

### 🐛 Bug Fixes

- **Unified icon / info colors sticking or lagging** — Addresses the interaction between cache invalidation, websocket `render_template` results, and UI refresh scheduling so templated colors and text keep up with entity state without requiring a full page reload.

### 🧹 Cleanup

- **Removed debug instrumentation** — Temporary session logging (`fetch` to local ingest, Palisade-specific traces) has been stripped from `template-service`, `info-module`, and `icon-module`.

### ⚠️ Note

- If you rely on very fast entity churn, sanity-check mixed unified-template cards; behavior should match or improve vs beta10, with less “first callback wins” starvation.

---

## Version 3.3.0-beta10

### 🔧 Improvements

- **Improved string-template refresh timing with immediate priming after subscription changes** - When unified/info/state string templates resubscribe due to context changes, the engine now performs an immediate one-shot evaluation so the current state is available without waiting for websocket timing.
- **Refined template key reset behavior during subscription replacement** - Old per-key template string cache entries are now cleared during teardown to prevent stale values from leaking into the next render.

### 🐛 Bug Fixes

- **Fixed unified template values rendering one state behind in icon/info modules** - Color and text templates that rely on `state` context no longer lag by one transition (for example 5/7/9 threshold color mappings now update on the correct current value).

### ⚠️ Warning

- Testing focus: verify rapid value changes (5→7→9 and reverse), mixed template-heavy dashboards, and confirm no regressions in non-templated active/inactive icon behavior.

---

## Version 3.3.0-beta9

### 🔧 Improvements

- **Improved unified template subscriptions to refresh when template context variables change** - String-based template subscriptions now compare a stable signature of template + variables and automatically resubscribe when context changes, preventing stale `state`-driven values.
- **Refined template subscription lifecycle cleanup with a shared key-level unsubscribe path** - Ensures stale subscriptions and cached results are consistently cleared during refresh and prefix/global teardown.

### 🐛 Bug Fixes

- **Fixed icon and info unified template updates that could stall after the first state change** - Templates that rely on runtime context like `state|float` (for `icon_color`, `state_text`, and related fields) now continue updating without requiring a manual page refresh.

### ⚠️ Warning

- Testing focus: verify dashboards with heavy unified templates, rapid entity updates, and mixed icon/info modules to confirm no regression in update frequency or responsiveness.

---

## Version 3.3.0-beta8

### 🚀 New Features

- **Added Dedicated difference-mode validation states for missing or invalid current/total entities to prevent silent 0% output** - Improved state tracking and automatic updates

### 🔧 Improvements

- **Improved Bar custom tick labels by supporting per-tick hidden labels via -, none, {none}, {{none}}, or hide tokens and updated helper text** - Improved text rendering and styling capabilities
- **Updated Info module size defaults UX with explicit module-wide defaults, clear per-entity guidance, and apply-to-all actions for text and icon sizing** - Enhanced module functionality for better user experience

### 🐛 Bug Fixes

- **Fixed Bar difference mode so it no longer depends on a main entity and added clearer fallback entity handling in the visual editor** - Better entity state handling and real-time display

---

## Version 3.3.0-beta2

This beta replaces every floating settings popup in the editor with a clean slide-in panel and ships a round of fit-and-finish fixes across borders, entity pickers, condition labels, and the clipboard export path.

---

### 🚀 New Features

- **Settings Slide-In Panels** — All floating draggable popups in the editor (module settings, row settings, column settings, layout child settings, and tabs section child settings) are replaced with a full-height slide-in panel that takes over the editor area. The editor tabs hide while a settings panel is open, giving the settings form more room and keeping the workspace clean. A back arrow (←) replaces the × close button.
- **Fullscreen Exit Button** — When the editor is in fullscreen mode, a dedicated back arrow appears in the editor header for quick exit, complementing the existing keyboard shortcut.

### 🔧 Improvements

- **Border rendering for all modules** — `getBorderCSS()` now reads both the legacy flat properties (`border_width`, `border_color`, `border_style`) and the current nested `border` object (`border.width`, `border.color`, `border.style`). Borders set via the Design tab now render correctly on horizontal, vertical, and all other layout modules.
- **Entity picker variable display** — `renderEntityPickerWithVariables` resolves `$variable` references before passing the value to `ha-form`, so the picker shows the entity's friendly name and icon instead of the raw variable token.
- `**ha-form` field labels** — The default `computeLabel` now prefers `schema.label` over `schema.name`, fixing fields that were showing their internal key name instead of the configured display label.
- **Logic condition operator labels** — "contains", "not_contains", "has_value", and "no_value" condition operators are now properly title-cased ("Contains", "Not Contains", "Has Value", "No Value") across accordion, bar, popup, grid, dynamic list, info, and all other modules that use logic conditions.
- **Clipboard export** — The multi-step read-back verification and `execCommand` fallback are removed in favour of a simpler contract: if `navigator.clipboard.writeText` resolves without throwing, the write succeeded. If it throws (HTTP context, permission denied, mobile WebView), the shortcode dialog is shown immediately instead of a silent false-success.
- **Entity field descriptions** — Several module entity pickers now include a description below the field explaining what to select: Bar (source entity and limit entity), Slider Control, Gauge, Calendar, Animated Weather, and Background (entity source mode).
- **Animated Weather module** — Entity picker now shows a description guiding users to pick a `weather.*` entity.
- **Background module** — Entity source mode picker now shows a description for supported entity types (person, camera, media player).
- **Boolean Input module** — Entity type label corrected from "input_boolean" to "Input Boolean" for consistency with HA naming.
- **Dropdown module** — Source mode descriptions updated from "select/input_select" to "Select or Input Select" for consistency.
- **Dynamic list module** — Watch entities label corrected from "state_changed refresh" to "state changed refresh".

### 🐛 Bug Fixes

- **Column settings panel scroll** — The column settings panel now correctly uses the `.module-tab-content` scroll container when open, fixing cases where the settings body could not be scrolled.
- **Module settings panel scroll** — Same fix applied to all five settings panel types — the scroll container lookup now searches for `.module-settings-panel .module-tab-content` as an additional candidate, so long settings forms are always scrollable.

---

## Version 3.3.0-beta1

The first beta of 3.3.0 brings a friendlier editor, smarter entity handling, a new toast notification layer, and a wave of accessibility and consistency improvements across nearly every module.

---

### 🚀 New Features

- **Getting Started Banner** — First-time users see a welcome banner in the editor with quick-action buttons: Start from a Preset, Add Your First Module, and Explore the Hub. Dismisses permanently via "Don't show again."
- **Keyboard Shortcuts Dialog** — A new keyboard icon in the editor toolbar opens a panel listing all available shortcuts (Esc to exit fullscreen, Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z redo, and more).
- **Toast Notification Service** — A new lightweight `uc-toast-service` provides non-blocking status toasts throughout the editor. Undo, redo, copy, export, import, backup and snapshot actions now confirm success or failure with a brief message instead of a silent operation.
- **Confirm Service** — A new `uc-confirm-service` provides a styled, accessible confirmation dialog with full ARIA support, keyboard (Escape) dismissal, and support for destructive-action styling and custom button labels. Replaces inline browser `confirm()` calls.
- **Card-Level Entity Remap** — Entity Find & Replace is now available as a toolbar button that runs the full Preset Wizard flow across the entire card in one step. The previous per-row "Remap Entities" option has been replaced with this card-wide workflow.
- **Column Gap Control** — Columns now support an explicit `gap` property via the Design tab, letting you set precise spacing between child modules within a column.

### 🔧 Improvements

- **Attribute change detection** — `shouldUpdate()` now compares state objects by reference (`oldEntity !== newEntity`) instead of only checking `state` and `last_changed`. This means brightness changes, color shifts, and any other attribute-only updates now trigger a card re-render correctly without needing a state change.
- **Undo / Redo feedback** — Undo and redo now show a brief toast so you always know an action was applied.
- **Reduced motion accessibility** — A `prefers-reduced-motion` media query is now applied globally so all card animations and transitions respect the OS accessibility setting.
- **Layout template error logging** — Layout template subscription failures now include the error message in the console warning instead of silently swallowing it.
- **Config validation error logging** — Config validation failures now log the error message rather than failing silently.
- **Cover module** — Entity picker updated to use `renderEntityPickerWithVariables`, enabling HA variable references. Slider styles are now injected from the base module for visual consistency.
- **Accordion module** — Title entity and open-logic condition pickers now use `renderEntityPickerWithVariables`. The card renderer uses `buildDesignStyles` and `wrapWithAnimation` for full Design-tab and animation support.
- **Background module** — Editor panels migrated to standard `renderSettingsSection` / `renderFieldSection` base helpers, reducing custom HTML and ensuring visual consistency with the rest of the editor.
- **Badge of Honor module** — Badge size slider and related fields migrated to `renderSliderField` base helper, replacing duplicate inline HTML.
- **Graphs module** — Title font size, value font size, and bar display limit controls migrated to unified base slider helpers. Chart layout and time-intervals toggle fields cleaned up.
- **Error state indicators** — Modules that are missing required configuration (entity not set, no content, no icons, no range, etc.) now show a clear, actionable in-editor message guiding you to the correct tab instead of a blank preview.
- **Clipboard export reliability** — Export now verifies the clipboard write succeeded on Android and mobile WebViews. Falls back to `execCommand` with the textarea positioned in the visible viewport to ensure it works on all platforms.
- **Editor image upload** — Upload failures now surface a toast error message immediately.
- **Animated Clock, Weather, Forecast module editors** — Migrated to use standard base form helpers for a consistent look.

### 🐛 Bug Fixes

- **Camera entity switching** — Fixed a regression where switching the camera entity in live/stream mode could silently fail. The camera module now uses the stored element reference to update `stateObj` directly on `ha-camera-stream`, with a rerender fallback if the element has not yet mounted.
- **Bar module dot clipping** — In minimal bar style, the dot indicator no longer bleeds outside the bar container. The dot's `left` position is now clamped with `CSS clamp()` so it stays fully within bounds at both extremes.
- **Action confirmation dialog focus** — The confirmation overlay now correctly focuses the primary (confirm) button on open, falling back to the secondary (cancel) button, ensuring keyboard users can act immediately.

---

## Version 3.2.1

Maybe 3.2.0 was not as stable as I thought it would be — this patch release fixes a regression where **Text** modules created before the WYSIWYG update could display **“Sample Text”** after upgrading from 3.1.x, instead of your saved content. The default `rich_text_content` now stays empty until you edit in the WYSIWYG editor, so legacy `text` values are preserved correctly when the config is merged with defaults.

---

## Version 3.2.0

Ultra Card 3.2.0 is the biggest release since 3.0 — packed with new modules, a smarter editor, and a faster card under the hood. Here's everything that's new since 3.1.0.

---

### New Modules

- **Fan Control** — Control speed, preset modes, oscillation, and direction for any fan entity. The hero layout features an animated fan graphic that spins faster as you crank up the speed. Only shows controls your fan actually supports, keeping the UI clean.
- **Lock Control** — Lock, unlock, and open (when supported) any lock entity. Includes optimistic UI so the state updates instantly while Home Assistant catches up.
- **Living Canvas (Pro)** — A full-view animated WebGL backdrop with mood presets like aurora, plasma, particles, and mesh gradients. Tune speed and intensity, or tie the visuals to entity states.
- **Activity Feed (Pro)** — A real-time timeline of your home's activity, showing entity state changes as they happen. Choose between timeline and social-style views.
- **Virtual Pet (Pro)** — A digital companion whose mood is driven by your smart home data. Think Tamagotchi meets Home Assistant.
- **Text Input** — A text field linked to `input_text` helpers, with optional multiline support and a rich text (WYSIWYG) editor.
- **DateTime Input** — Date and time picker linked to `input_datetime` helpers.
- **Number Input** — Number field with optional stepper buttons, linked to `input_number` helpers.
- **Slider Input** — Range slider linked to `input_number` helpers.
- **Select Input** — Dropdown or chip-style selector linked to `input_select` helpers.
- **Boolean Input** — Toggle, checkbox, or pill-style switch linked to `input_boolean` or switch entities.
- **Button Input** — A press button linked to `input_button` helpers.
- **Counter Input** — Increment, decrement, and reset controls linked to counter helpers.
- **Color Input** — Color picker linked to `input_text` or light entities.

### New Tools & Features

- **Entity Find & Replace** — Swap entity IDs across your entire card layout in one step. Great for migrating or cloning cards.
- **Preset Wizard** — When applying a preset, a guided setup dialog walks you through customizing the entities and settings before it's applied to your card.
- **Collapse / Expand All Rows** — Quickly collapse or expand every row in the editor for easier navigation on large cards.
- **Favorites Search** — Filter your saved favorites by name, description, or tags.
- **Popup Button Styling** — Popup trigger buttons now support 9 different styles, icon positioning, entity-based colors, and state color mapping.

### Improvements

- **Faster card rendering** — Modules now load on demand instead of all at once, cutting the initial load time nearly in half. The card intelligently preloads what it needs in the background.
- **Smarter editor** — The editor now shows a loading indicator while initializing, and the module selector is organized into clear categories including a new "Input Modules" section.
- **Smoother updates** — Multiple rapid state changes are batched together so the card re-renders once instead of many times, resulting in a noticeably snappier feel.
- **Smaller download** — The main file is about half the size it was, with the rest loaded only when needed. Your browser does less work on every page load.
- **Better error handling** — Saved settings (favorites, colors, presets) are now protected against private browsing and full-storage edge cases, so nothing silently disappears.
- **Cleaner console** — Debug messages that used to flood the browser console are now silent by default. Developers can re-enable them with `window.__UC_DEBUG = true`.
- **Dynamic color templates** — Status Summary custom color templates are now fully functional.
- **Fullscreen editor** — The fullscreen editing experience has been rewritten for better compatibility with recent Home Assistant dialog changes.
- **Cloud backup toggle** — You can now enable or disable real-time auto-save for cloud backups from snapshot settings.
- **All 14 languages updated** — Every new module and feature is fully translated.

### Bug Fixes

- **Horizontal layout re-render** — Fixed a case where horizontal layouts wouldn't update when their children changed.
- **Bar module editor** — Fixed editor fields that weren't saving correctly.
- **Graph module full-card mode** — Graphs now properly fill the entire card when configured to do so.
- **Preset skip** — Fixed an issue where skipping a preset wizard step could leave the card in a broken state.
- **Editor accordion** — Fixed accordion sections in the editor not expanding or collapsing properly.
- **Color picker** — Fixed a double-swatch display issue in the Color Input module.
- **Text Input clear button** — The clear button now responds instantly instead of waiting for a delay.
- **Editor preview** — Fixed the live preview not updating when switching entities or breakpoints.
- **Text module defaults** — Text modules no longer default to bold uppercase; they now inherit the page font weight and use normal casing.
- **Memory leaks fixed** — Fixed event listeners that weren't being cleaned up when a card was removed from the dashboard.
- **Popup button rendering** — Fixed trigger buttons not showing correctly in certain popup configurations.

### Known Issue: HACS Download Error on HA 2026.04

Some users on Home Assistant 2026.04.1 may see an "Unknown error" when installing or updating through HACS. This is a bug in HACS itself (not Ultra Card) where it fails to read the plugin filename during post-install. If you hit this:

1. **Update HACS** to the latest version from Settings > Devices & Services
2. **Clear HACS data** — go to HACS > three-dot menu > "Clear all data" > restart HA > try again
3. **Manual install** as a fallback — download all files from the GitHub release and place them in your `config/www/community/Ultra-Card/` folder

This has been reported upstream and needs a fix in HACS.

---

## Version 3.1.0

### What's New

- **New Energy Display module** — See your home's energy usage at a glance with a visual flow diagram showing solar, grid, battery, home, and EV consumption all in one place.
- **New Dynamic List module** — Automatically display a live list of items from your Home Assistant to-do lists or custom templates — great for shopping lists, chores, or any HA to-do entity.
- **New QR Code module** — Generate a QR code right on your dashboard from any text, entity state, or template. Fully styleable with custom colors and a logo overlay.
- **Hub tabs overhaul** — The Hub sidebar now has dedicated tabs for Templates, Variables, Colors, Favorites, Presets, Dashboards, Account, and Pro — all easier to navigate.
- **Preset sharing** — Share your card presets with the community directly from the Hub, or import presets shared by others.
- **Dynamic layout templates** — Use Home Assistant templates to control your card's layout in real time, showing or hiding sections automatically based on your entity states.
- **Catalan language support** — Ultra Card is now available in Catalan.

### Improvements

- **Favorite colors now saved to Home Assistant** — Your favorite colors are stored in the integration, so they survive browser cache clears and work across all your devices and browsers.
- **Smarter editor loading** — The card editor now loads much faster. Module settings and presets only load when you actually open them, so the editor feels snappier.
- **To-do list sorting** — Sort your Dynamic List items by name, due date, or status, in ascending or descending order.
- **Timer module syncs with HA** — Timer modules linked to a Home Assistant `timer.*` entity now stay in sync automatically.
- **No more third-party card limits** — All users can now add unlimited third-party cards to their layouts.
- **Hub sidebar scrolls correctly on mobile** — The Hub panel now scrolls properly on phones and tablets.
- **Action confirmation dialogs are fully customizable** — You can now set custom text for the confirm and cancel buttons, or hide either button entirely.

### Bug Fixes

- **Blank card after install fixed** — A major issue where all cards showed blank after installing a beta was fully resolved. All module files now install correctly through HACS.
- **Cards no longer flash "Loading..." on startup** — The brief loading text visible when a card first renders has been removed.
- **Close buttons in editor dialogs no longer cause jumps** — Clicking the X button on row, column, and module settings dialogs no longer causes the dialog to snap or move.
- **Login form removed from editor** — The inline username/password login in the card editor has been removed. Authentication is now handled through the Hub Account tab only, which is cleaner and more secure.
- **Snapshot actions (Pro) no longer fail on fresh load** — Fixed a timing issue where Hub Pro snapshot actions could fail with a "must be logged in" error immediately after the page loaded.
- **Dashboard card counts now accurate** — The Hub Dashboard tab now correctly counts cards on modern dashboard layouts that use sections.
- **Favorite colors no longer disappear** — Colors previously lost when clearing the browser cache are now safely stored in Home Assistant.
- **Icon module animations now display correctly** — Custom icon animations now render properly inside the card's shadow DOM.
- **Editor popup pickers no longer appear behind dialogs** — Module picker dropdowns now correctly appear in front of the editor panel.
- **Various performance and stability improvements** — Icon module rendering is faster, template subscriptions are cleaned up properly, and many internal operations that could slow the card down have been optimized.

---

## Version 3.1.0-beta20

### 🚀 New Features

- **Add** - Action confirmation dialog now supports custom button text and show/hide controls — new config fields confirm_action_show_confirm_button, confirm_action_show_cancel_button, confirm_action_confirm_text, and confirm_action_cancel_text let you tailor the dialog to each action
- **Add** - Confirmation dialog settings panel in the editor — when confirm_action is enabled a collapsible sub-section appears with toggles to show/hide each button and text inputs for button labels
- **Add** - New ConfirmationDialogOptions interface passed through ultra-link to the confirmation service so confirm/cancel customisations are honoured at runtime
- **Add** - Confirmation dialog replaced with a fully custom overlay modal — fixes the ha-dialog button rendering issues seen in some HA versions; the new modal uses a fixed-position backdrop, proper ARIA roles, keyboard (Escape) dismissal, and scoped CSS variables for theming
- **Add** - Simple entity mapper dialog now appends to the active open dialog in the DOM (via findOverlayHost) instead of always appending to document.body, fixing cases where it appeared behind the editor panel

### 🐛 Bug Fixes

- **Fix** - Removed all debug/instrumentation fetch calls (agent log regions) left in ultra-link.ts and uc-action-confirmation-service.ts including the private _debugLog method that was POSTing data to a local debug endpoint

---

## Version 3.1.0-beta19

### 🐛 Bug Fixes

- **Fix** - Editor dialog close buttons no longer cause a jump/snap when clicked — all settings popups (module, row, column, layout child, tabs section child) now use a 180ms closing animation guard before hiding, preventing the drag-position reset from firing mid-animation
- **Fix** - Row settings dialog close button, duplicate, and delete actions now route through the new _closeRowSettings() method with the animation guard instead of directly setting _showRowSettings = false
- **Fix** - Icon module animation update no longer walks all shadow roots in the document — _updateIconAnimationClasses now only queries the card's own renderRoot/shadowRoot with a scoped selector, eliminating O(n) DOM traversal on every state update
- **Fix** - Icon module _injectKeyframesForAllSplitPreviewIcons simplified — uses a Set to deduplicate icons, queries only the card's own roots, and retries once after 120ms only when zero icons were found (removed the 10-attempt retry loop)
- **Fix** - Removed invalid CSS rules from icon module that used :contains() (not supported in CSS) which caused unintended side effects on labels in some browsers
- **Fix** - Icon module CSS selectors for dynamic_icon_template_mode and dynamic_color_template_mode switches now scoped under .icon-module-general-settings to avoid bleeding into other ha-form instances
- **Fix** - Removed debug/instrumentation fetch call (agent log) left in uc-todo-service.ts that was sending internal session data to a local debug endpoint on every todo entity refresh
- **Fix** - Dynamic list module and module registry whitespace/lint cleanup

---

## Version 3.1.0-beta18

### 🛠 UI/UX Fixes

- **Fix** - Row and Column settings dialogs no longer jump/move off-screen when clicking the close (×) button. Dragging now starts only from non-interactive header areas, so header action buttons (close/duplicate/delete) do not trigger popup drag
- **Fix** - Preserves existing draggable dialog behavior for intentional drag interactions while preventing accidental movement on action clicks

---

## Version 3.1.0-beta17

### 🔧 Emergency HACS Compatibility Fix

> ⚠️ **After updating, do a hard reload in your browser (Ctrl+Shift+R / Cmd+Shift+R).**

- **Fix** - Eliminates runtime `ChunkLoadError` / `uc-*.js` 404 failures for core modules by changing module loaders to webpack eager mode. Core module implementations are now bundled into `ultra-card.js` while keeping the async loader API, so cards continue to work even if an installation only fetches the main bundle
- **Fix** - Removed `filename` from `hacs.json` to avoid single-file download behavior in HACS setups and improve multi-file asset compatibility
- **Fix** - Resolves blank cards and editor module settings failing to open when chunk files are missing (`uc-509.js`, `uc-6900.js`, etc.)

---

## Version 3.1.0-beta16

### 🔧 Hotfix — Panel Version & Chunk Delivery

> ⚠️ **After updating, please also update Ultra Card Connect (the integration) via HACS, restart Home Assistant, then hard reload your browser (Ctrl+Shift+R / Cmd+Shift+R).**

- **Fix** - Hub sidebar panel showing wrong version (e.g. beta11) while cards showed beta15 — the panel is served by the Ultra Card Connect integration, not HACS. The integration now ships all 174 uc-*.js chunk files alongside ultra-card-panel.js so the panel loads correctly and shows the right version
- **Fix** - sync:panel script now copies all chunk files to the integration www/ folder (previously only the panel bundle was copied, leaving stale chunks from older builds)
- **Fix** - Cards still blank after beta15 install — confirmed root cause: HACS serves individual release assets, not zip contents. All 174 module chunk files are now attached as individual GitHub release assets so HACS downloads them correctly on install/update

---

## Version 3.1.0-beta15

### 🔧 Hotfix

> ⚠️ **After updating, please do a hard reload in your browser (Ctrl+Shift+R / Cmd+Shift+R) or clear your browser cache.**

- **Fix** - All uc-*.js lazy-load chunk files are now correctly attached as individual release assets so HACS downloads them properly. Beta14 included the files in the zip archive but HACS downloads individual release assets, not zip contents — all 174 module chunk files are now attached directly to the release
- **Fix** - Release workflow updated to automatically attach all uc-*.js chunks as individual GitHub release assets on every future release

---

## Version 3.1.0-beta14

### 🔧 Critical Hotfix

> ⚠️ **After updating, please do a hard reload in your browser (Ctrl+Shift+R / Cmd+Shift+R) or clear your browser cache to ensure the new files are loaded correctly.**

- **Fix** - All Ultra Cards showing blank / "Unknown Module: text" after installing beta13 — the release packaging now correctly includes all lazy-load chunk files (uc-*.js) that the module system requires. Beta13 introduced webpack code splitting so each module loads on demand; those chunk files were missing from the HACS release, causing every module fetch to 404 and every card to render blank
- **Fix** - Ultra Card Hub panel version mismatch (showing "beta11" while card was "beta13") — ultra-card-panel.js is now included in the release package
- **Fix** - postbuild script now copies all chunk files and panel bundle to the repo root on every build, keeping local dev deployments and HACS releases consistent

---

## Version 3.1.0-beta13

### 🚀 New Features

- **Add** - Lazy module loading system — module implementations are now loaded on demand via dynamic imports using a new module-loaders registry, reducing initial bundle parse time
- **Add** - Module manifest data table — static metadata for all modules is now available without loading implementations, enabling fast module selector and editor rendering
- **Add** - New editor selector tabs — card selector, modules selector, presets selector, and favorites selector are now split into dedicated tab components for better code organisation and maintainability
- **Add** - Config validation now runs asynchronously (async/await) so module handlers are guaranteed to be loaded before validate/createDefault is called
- **Add** - Template service gains unsubscribeTemplatesByPrefix() — layout template subscriptions are now cleanly torn down and re-registered when config.layout changes
- **Add** - Presets service lazy loads WordPress presets only when the Presets tab is first opened, avoiding unnecessary network requests on card initialise
- **Add** - Config cache in UltraCard — layout-derived data (entity IDs, module types, logic conditions etc.) is now memoised and only recalculated when config.layout actually changes, reducing per-render work

### 🐛 Bug Fixes

- **Fix** - Loading screen now renders an empty template instead of a visible "Loading..." text flash in both the card and editor
- **Fix** - Editor login section simplified — the inline username/password login form and all associated state (_showLoginForm, _loginError, _isLoggingIn) have been removed; authentication is now handled exclusively through the Hub Account tab or Ultra Card Connect integration
- **Fix** - Action confirmation dialog buttons replaced with mwc-button elements in the correct HA dialog action slots, fixing buttons not rendering or responding in ha-dialog
- **Fix** - Logic service no longer logs console.warn when hass is unavailable — silently returns true (show by default) via a private _canEvaluateLogic() guard
- **Fix** - Ultra-card.ts hass setter now wraps layout template service setup in a try/catch so a template subscription failure does not break the entire card update cycle
- **Fix** - SetConfig is now non-blocking — config validation and correction run in a .then() chain so the call returns immediately and never blocks the Lit update cycle
- **Fix** - Module preview service correctly triggers onModuleEnsureRequested callback when a module type is not yet loaded, allowing the host element to re-render once the module arrives

---

## Version 3.1.0-beta10

### 🐛 Bug Fixes

- **Fix** - Favorite colors _haLoaded flag now only latches after a successful HA load — transient failures during early HA boot or slow connections no longer permanently block retries for the session
- **Fix** - Hub panel now uses 100dvh instead of 100% for host height, ensuring correct scrolling on all devices including mobile when HA's panel host has no explicit height
- **Fix** - Dashboard scanner getCurrentDashboardPath now returns null instead of "default" when URL doesn't contain /lovelace/, fixing the sidebar panel incorrectly scanning the wrong dashboard and finding zero cards
- **Fix** - Dashboard scanner getDashboardStats now counts cards in modern sections-layout views (view.sections[n].cards), fixing card counts of 0 on sections-layout dashboards
- **Fix** - Icon module active property editor fields now guard against undefined values from ha-form value-changed events, preventing accidental deletion of icon properties across all field types (select, text, toggle)
- **Fix** - Removed 3rd-party card limit enforcement for free users — 3rd party cards are now unlimited for all users and the "Want Unlimited? Get Pro" upgrade prompt has been removed from the layout tab

---

## Version 3.1.0-beta9

### 🚀 New Features

- **Add** - Sync:panel script added to package.json for syncing Hub panel to the integration

### 🐛 Bug Fixes

- **Fix** - Battery node now correctly reverses flow direction when discharging (acts as source)
- **Fix** - Energy display node labels no longer clip above the canvas edge — label now renders below the node when node is near the top
- **Fix** - Icon module editor no longer inadvertently deletes inactive_icon_background, active_icon_animation, or inactive_icon_animation when HA fires a value-changed event with undefined values
- **Fix** - Favorite colors service now suppresses repeated 404 console spam when Ultra Card Pro Cloud integration is not installed — logs a single informational message instead
- **Fix** - Favorite colors service correctly sets _haLoaded flag on both success and all error paths, preventing duplicate HA sync requests

---

## Version 3.1.0-beta7

### 🐛 Bug Fixes

- **Fix "Must be logged in" error on snapshot actions** — Resolved a race condition where the Hub Pro tab could call snapshot API methods before the auth service singleton had been populated from the integration sensor. The `hub-pro-tab` now calls `ucCloudAuthService.setIntegrationUser()` directly in its `updated()` hook, ensuring the auth service is always in sync with the sensor state regardless of component load order.
- **Fix favorite colors disappearing after browser cache clear / reboot** — Favorite colors were previously stored only in `localStorage`, meaning they were lost when clearing the browser cache, using incognito mode, or accessing HA from a different browser or device. Colors are now persisted to Home Assistant's integration store via two new API endpoints (`GET/POST /api/ultra_card_pro_cloud/favorite_colors`). The Colors tab loads favorites from HA on first open and syncs every add, edit, and delete back to HA automatically, with `localStorage` kept as a local cache.

---

## Version 3.1.0-beta4

### 🚀 New Features

- **Add QR Code module** - New Pro module that generates styled QR codes from static text, HA templates, or entity states, with customizable dot/corner styles, logo overlay, foreground/background colors, and tap actions
- **Add sort options to Dynamic List module** - Sort todo and template lists by summary (A-Z), due date, or status (incomplete/completed first), with ascending or descending direction

### 🔧 Improvements

- **Improve Dynamic List module** - Sort direction selector only shown when a sort field is selected
- **Improve import dialog UX** - Highlight the From Clipboard button as the recommended import method with primary color accent

### 🐛 Bug Fixes

- **Fix icon module animation keyframes** - Inject animation CSS into shadow DOM so custom animations render correctly inside shadow root
- **Fix editor popup containment** - Patch HA dialog transform and overflow constraints so module popup pickers escape the dialog clipping boundary without leaving residual styles
- **Fix popup drag on mobile** - Reset margin-based positioning on mobile and use CSS layout instead of drag-based left/top
- **Fix QR code async re-render** - Card listens for uc-qr-data-ready event and calls requestUpdate so QR images appear after async toDataURL generation
- **Fix import dialog Android clipboard truncation** - Detect truncated paste on Android and show a tip recommending the From Clipboard button; use async clipboard API with requestAnimationFrame fallback

---

## Version 3.1.0-beta3

### 🚀 New Features

- **Todo List source for Dynamic List module** — Dynamic List now supports a `todo` source type alongside Jinja2 templates. Pick any HA `todo.*` entity (Local Todo, M365, etc.), combine multiple lists via "Also include", and filter by status (needs_action, completed, or both)
- **Todo item display customization** — Configure how each todo item renders: choose text/icon/bar module type, set primary & secondary fields (summary, description, due, status), per-status icons with color pickers, icon position, and text alignment
- **Todo Service** — New `uc-todo-service.ts` fetches and caches items from HA `todo.get_items`, supporting multi-entity aggregation with deduplication
- **Dynamic List layout options** — Added wrap, columns, rows, limit, limit_behavior (show_more / paginate), and horizontal/vertical alignment controls with full editor UI
- **Show More / Pagination** — When a limit is set, Dynamic List renders either a "Show More" button or prev/next page controls with item count

### 🔧 Improvements

- **Timer module HA entity sync** — Timer module now reads state from a linked HA `timer.*` entity on each render, computing remaining seconds from the entity's `remaining` attribute and `last_changed` timestamp. Uses a change-detection map to avoid redundant interval restarts
- **Timer state service `syncFromEntity()`** — New method on `timerStateService` that maps HA entity states (`active` → running, `paused` → paused, `idle` → idle) to local timer state, only acting when `haState` or `lastChanged` actually changes
- **Text module `justify` alignment** — Text module flex container now maps `justify` alignment to `flex-start` with `text-align: justify`
- **Text module click handler** — `handleClick` now passes `config` to support config-aware tap actions

### 🐛 Bug Fixes

- **Timer initial state moved after entity sync** — `getState()` is now called after `syncFromEntity()` so the very first render of a linked timer entity shows the correct status and remaining time

---

## Version 3.1.0-beta2

### 🚀 New Features

- **Dynamic List Module** — New `dynamic-list` module type that uses a Jinja2 template to generate a list of modules at runtime. Includes built-in example templates for doors/windows, tire pressure, and more

### 🔧 Improvements

- **Hub panel mobile responsiveness** — Tab strip now scrolls horizontally on narrow viewports, hiding the scrollbar while keeping it functional; narrow layout (≤870px) detected via `MediaQueryList` for reactive updates
- **Mobile burger menu** — Hub panel header shows a hamburger button on narrow screens that fires `hass-toggle-menu` to open the HA sidebar
- **Share Preset dialog mobile layout** — Dialog now uses `min()`-clamped widths, full-viewport sizing on mobile, field rows collapse to single-column below 480px, and font-size 16px on inputs to prevent iOS auto-zoom
- **Share Preset dialog buttons** — Replaced `mwc-button` with native `<button>` elements using a consistent `footer-btn` style; Submit button is now disabled until all required fields are valid
- **Z-index consistency** — Overflow context menus now use `Z_INDEX.CONTEXT_MENU` constant instead of hardcoded `9999`; Share Preset dialog boosted above all editor overlays via `--mdc-dialog-z-index: 8000`
- **Overflow menu auto-close** — Open overflow menus are now closed when the Share Preset dialog opens and after successful Hub authentication

### 🐛 Bug Fixes

- **Template parsing crash fix** — `columns_template` and `modules_template` no longer crash when the template service returns an already-parsed array; both now short-circuit before `JSON.parse` for array values and use `String(raw).trim()` for safer string coercion
- **Overflow menu persisting behind dialog** — Fixed overflow menu remaining visible beneath the Share Preset dialog by closing it before the dialog is shown

---

## Version 3.1.0-beta1

Early access to the **3.1** line. This beta focuses on the Hub sidebar, sharing presets with the community, and layouts that respond to your home’s state.

### What's new

- **Clearer Hub tabs** — Favorites, colors, variables, presets, and account-related items are organized into dedicated tabs in the sidebar so everyday tasks are easier to find.
- **Preset sharing** — Share a preset with the community or pull in presets others have shared, without leaving the Hub.
- **Layouts that follow your entities** — Use Home Assistant templates so parts of your card’s layout (such as rows or modules) can show or hide based on real conditions.
- **Connection feedback** — Improved messaging around Ultra Card Connect so it’s easier to see when the integration is linked and the Hub is ready to use.

### Install notes

- This release includes corrected version tagging for the bundles and adds an integration zip so the sidebar Hub can be installed alongside the card when you need a manual or bundle-based setup.

---

## Version 3.0.0

### 🔗 Ultra Card Connect

- **Integration renamed to Ultra Card Connect** — The companion integration is now called "Ultra Card Connect" and is **required for all users** (free and Pro) to access the sidebar Hub
- **Updated Pro tab install instructions** — The Pro tab now directs users to search for "Ultra Card Connect" in HACS with clear messaging that it's needed by everyone, not just Pro subscribers
- **Updated integration status text** — Sidebar Pro tab now shows "Connected via Ultra Card Connect" when authenticated

### 🚀 New Features

- **Dashboard tab scans all dashboards** — The Hub Dashboard tab now counts Ultra Cards and views across all your dashboards (not just the current one), giving accurate totals for your entire Home Assistant setup
- **Bar template support** — Template service now supports `bar_left_` and `bar_right_` template prefixes for bar module customization

### 🐛 Bug Fixes

- **Fixed entity tracking for nested module arrays** — `shouldUpdate()` now correctly detects entity changes inside nested arrays (`icons`, `info_entities`, `data_items`, `data_items_compact`, `data_items_banner`, and more). Cards using these module types will now re-render properly when their entities change state

---

## Version 3.0.0-beta1

### 🚀 New Features

- **Added new Ultra Card sidebar (Hub) with all settings** - Dashboard, Favorites, Presets, Colors, Variables, Templates, Pro, and About
- **Added Short intro blurbs on each Hub tab explaining what each tab is for** - New capability for improved dashboard customization

### 🔧 Improvements

- **Moved Favorites, Presets, Colors, Variables, and related settings into the new sidebar for both Pro and non-Pro users** - Improved favorites functionality and storage
- **Non-Pro users must install the Ultra Card Pro Cloud integration to see the new sidebar and access these settings** - Enhanced Pro user features and customization options
- **Pro users only need to update the Ultra Card Pro Cloud integration to see the new sidebar** - Enhanced Pro user features and customization options

### 🐛 Bug Fixes

- **Fixed Ultra Card Hub panel not loading when deployed via HACS** - Deploy script now includes ultra-card-panel.js

---

## Version 2.5.0

This release delivers our largest update since 2.2.0 with **91 changes** across the board.

**📊 By the numbers:** 28 new features | 42 bug fixes | 21 improvements

### 🙏 Thank You, Discord Community

A huge thank you to the Ultra Card Discord community. Your feature requests and bug reports are a major reason we have such a capable, stable card builder. Your feedback shapes every release. Keep it coming.

### 🚀 New Features

- Added live search for modules and cards
- Added custom variables system
- Added custom sizing for columns
- Added search in modules, cards, and presets
- Added global and card-specific variable scope
- Added viewport column breakpoint menu
- Added Pro toggle to remove default modules on new cards
- Added Robot Vacuum module for Pro users
- Added device breakpoints for custom designs per device
- Added device breakpoints in Live Preview
- Added icon and text size sliders for Text module
- Added 24-hour grace period for Pro user verification
- Added conditional logic for grid entities with override
- Added People module
- Added default title and value size in graph module
- Added default Home Assistant font
- Added Navigation module with dock-style layout
- Added time interval toggle for graphs
- Added show/hide dock toggle when editing
- Added navigation module scrolling on mobile
- Added attribute display in icon and info modules
- Added template cheatsheet button with copy support
- Added popup module icon sizing
- Added special variable import
- Added Media Player module
- Redesigned builder layout for better desktop and mobile experience
- Improved graph module value refresh

### 🐛 Bug Fixes

- Fixed Ultra Card being pre-selected when adding new cards
- Fixed state mode variables not updating in real time
- Fixed card-specific variables not resolving after save
- Fixed local and card-specific variables not resolving in templates
- Fixed variable save button deleting variables on mobile
- Fixed variables lost on browser cache clear
- Fixed gauge module design issues
- Fixed design tab not working with gauge modules
- Fixed preset loading issues
- Fixed global and local variable scope issues
- Fixed Pro button border in add module window
- Fixed double border in row builder
- Fixed popup issues with multiple browser windows
- Fixed comparison operators in active/inactive state conditions
- Fixed gauge value offsets
- Fixed horizontal module navigation conflict with popups
- Fixed toggle state tracking
- Fixed gradients not saving to favorites
- Fixed mobile padding inconsistency
- Fixed popup rendering issues
- Fixed UC card pre-selection when adding cards
- Fixed column settings not showing
- Fixed bar module left and right action areas causing crashes
- Fixed number entities not displaying in slider module
- Fixed double background in horizontal and vertical modules
- Fixed icon module template animation issues
- Fixed tabs overflow with nested modules
- Fixed overflow menu not showing on modules
- Fixed border radius and background in layout module
- Fixed bar module template input
- Fixed map module UI overlaps
- Fixed icon module template and JSON issues
- Fixed column inheritance
- Fixed overflow of children in columns
- Fixed theme color and opacity
- Fixed nested tab in popup in new builder
- Fixed tab module inside popup
- Fixed slider control changes not being accepted
- Fixed toggle justification in horizontal layout
- Fixed popup behavior with navigation module
- Fixed video background not displaying
- Fixed navigation module covering UI
- Fixed mobile navigation stacks
- Fixed favorite colors
- Fixed navigation path issues
- Fixed stacks not showing notifications in navigation
- Fixed nested modules not showing overflow and edit
- Fixed popup auto-close
- Fixed deeply nested modules
- Fixed z-index in graph module
- Fixed camera title overlaying UI
- Fixed variable mode template error
- Fixed variable persistence

### 🔧 Improvements

- Improved toggle auto maker and behavior
- Improved variable display
- Improved graph module
- Improved popup stability
- Improved actions service
- Improved presets with ratings and image previews
- Improved custom variables
- Improved sprocket UI element
- Improved logging to avoid impacting main site
- Improved drag and drop builder
- Improved media player control for inactive actions
- Improved album art refresh in navigation
- Major performance improvements
- Removed old logging
- Redesigned variable layout
- Redesigned variable edit form
- Improved variable sections
- Replaced full_object with attribute mode for variables
- Improved custom variables and module ID handling
- Improved variable import and export
- Further builder layout improvements

---

## Version 2.5.0-beta-RC2

### 🐛 Bug Fixes

- **Fixed Issues with slider control module and changes not being accepted** - Enhanced module functionality for better user experience
- **Fixed Toggle module justification in horizontal layout** - Enhanced module functionality for better user experience
- **Fixed Popup behavior when using navigation module** - Enhanced module functionality for better user experience

---

## Version 2.5.0-beta-RC1

### 🚀 New Features

- **Added Popup Module Icon Sizing** - Enhanced module functionality for better user experience

### 🔧 Improvements

- **Major Performance Improvements** - Improved performance and responsiveness
- **Turned to RC as Release Candidate** - Refined functionality for smoother operation

---

## Version 2.5.0-beta10.1

### 🚀 New Features

- **Added Attribute display in icon/info modules** - Enhanced module functionality for better user experience
- **Added Cheatsheet button where Unified template displays with copy support** - Enhanced template processing and dynamic content evaluation

### 🐛 Bug Fixes

- **Fixed Bideo Background not displaying** - Corrected behavior for more reliable operation
- **Fixed Navigation module covering up UI and added offset controls** - Enhanced module functionality for better user experience

---

## Version 2.5.0-beta8

### 🔧 Improvements

- **Improved Drag and drop builder, seriously its pretty improved** - Refined functionality for smoother operation

### 🐛 Bug Fixes

- **Fix for Video BG not working after Betas** - Enhanced video playback and background support

---

## Version 2.5.0-beta7

### 🔧 Improvements

- **More drag and drop builder improvmenets** - Refined functionality for smoother operation

### 🐛 Bug Fixes

- **Fix for mobile navigation stacks not working** - Better mobile device support and touch interaction handling
- **Fix for favorite colors.** - Enhanced color handling and customization options

---

## Version 2.5.0-beta6

### 🚀 New Features

- **Added Show/hide dock toggle for editing which will help with covering over the save button in UI** - Enhanced button interaction and visual feedback

### 🔧 Improvements

- **Improved Drag and drop function and drop zone** - Refined functionality for smoother operation

### 🐛 Bug Fixes

- **Fixed Favorite Color system issues** - Enhanced color handling and customization options

---

## Version 2.5.0-beta5

### 🚀 New Features

- **Added Navigation module scrolling when in mobile** - Enhanced module functionality for better user experience

### 🔧 Improvements

- **Improved Drag and drop logic for builder** - Refined functionality for smoother operation
- **Updated Album art refresh for navigation module - matches Home Assistant** - Enhanced module functionality for better user experience

---

## Version 2.5.0-beta4

### 🔧 Improvements

- **Improved Drag and drop builder for better control** - Enhanced for improved user experience
- **Improved Media player control for inactive actions** - Enhanced action handling and user interaction response

### 🐛 Bug Fixes

- **Fixed Navigation path issues in Navigation Module** - Enhanced module functionality for better user experience
- **Fixed Stacks not showing notifications in Navigation Module** - Enhanced module functionality for better user experience
- **Fixed Issue with nested modules not showing overflow/edit** - Resolved content overflow and clipping issues
- **Fixed Popup container auto close issues (maybe?)** - Improved popup behavior and display reliability

---

## Version 2.5.0-beta3

### 🚀 New Features

- **Added special import of variables** - Now will show up inside variable area

### 🔧 Improvements

- **Other stuff** - Refined functionality for smoother operation

### 🐛 Bug Fixes

- **Fix for deeply nested modules** - Enhanced module functionality for better user experience

---

## Version 2.5.0-beta2

### ⚠️ Breaking Changes

- **Removed Old logging** - Enhanced functionality and reliability

---

## Version 2.5.0-beta1

### ⚠️ Breaking Changes

- **Removed Old logging** - Enhanced functionality and reliability

---

## Version 2.5.0-beta1

### 🚀 New Features

- **Added Time intervals on graphs as toggle** - Improved toggle state handling and reliability
- **Added New navigation module to allow a dock style navigation system for icon paths** - Enhanced module functionality for better user experience

### 🔧 Improvements

- **Potential fix for drag and drop issues in builder** - Refined functionality for smoother operation
- **Potential fixes for auto close popup container issues** - Improved popup behavior and display reliability

### 🐛 Bug Fixes

- **Fixed issue where column settings were not showing up** - Now placed column settings for changing column size in row as button.

---

## Version 2.3.0-beta33

### 🚀 New Features

- **Added New People module** - Enhanced module functionality for better user experience

### 🔧 Improvements

- **Cleaned up module titles** - Enhanced module functionality for better user experience

### 🐛 Bug Fixes

- **Fixed Issue with tabs modules missing edit buttons** - Enhanced module functionality for better user experience
- **Fixed Issue with tabs layout nesting issues** - Better layout handling and organization
- **Fixed Other stuff but by now I forgot... Look its been a long winter and sometimes I forget stuff and yadda yadda yadda just try this beta.** - Corrected behavior for more reliable operation

---

## Version 2.3.0-beta32

### 🚀 New Features

- **Added Default title/value size in graph module and added text size for them** - Enhanced module functionality for better user experience

### 🐛 Bug Fixes

- **Fixed Z-index issue in Graph Module where some dropdowns appear under other UI** - Enhanced dropdown functionality and responsiveness
- **Fixed Camera title overlaying over UI** - Improved camera feed handling and reliability

---

## Version 2.3.0-beta31

### 🐛 Bug Fixes

- **Fix issue where the Left and Right action  areas of the bar module caused crashes** - Enhanced module functionality for better user experience
- **Fix issue with number entities not being properly displayed in slider module** - Enhanced module functionality for better user experience

---

## Version 2.3.0-beta29

### 🚀 New Features

- **Added Default Home Assistant font as the default font not browser's font** - Enhanced typography and font options

### 🐛 Bug Fixes

- **Fix issue with double background in horizontal and vertical modules** - Enhanced module functionality for better user experience
- **Fix for icon module template animation issue** - Smoother animations and visual transitions
- **Fix for tabs module overflow of nested modules** - Resolved content overflow and clipping issues

---

## Version 2.3.0-beta28

### 🐛 Bug Fixes

- **Fixed Issue where overflow menu did not show on modules** - Resolved content overflow and clipping issues
- **Fixed Border radius and background inside layout module issue** - Enhanced module functionality for better user experience

---

## Version 2.3.0-beta27

### 🚀 New Features

- **Additional fix for themed color opacity issues** - Enhanced color handling and customization options

### 🐛 Bug Fixes

- **Fixed Left side of bar module to use the new template input system** - Enhanced template processing and dynamic content evaluation
- **Fixed Overlaps of UI for maps module** - Enhanced module functionality for better user experience
- **Fixed Issues with json and template for icon module** - Enhanced template processing and dynamic content evaluation

---

## Version 2.3.0-beta26

### 🐛 Bug Fixes

- **Fixed Column inheritance issues** - Improved column layout and responsive behavior
- **Fixed Overflow of children in columns** - Resolved content overflow and clipping issues
- **Fixed Theme color and opacity issues** - Enhanced color handling and customization options

---

## Version 2.3.0-beta25

### 🐛 Bug Fixes

- **Fixed Column inheritance issues** - Improved column layout and responsive behavior
- **Fixed Overflow of children in columns** - Resolved content overflow and clipping issues
- **Fixed Theme color and opacity issues** - Enhanced color handling and customization options

---

## Version 2.3.0-beta25

### 🐛 Bug Fixes

- **Fixed issue with nested tab module inside popup module inside new builder**
- **Fixed icon module template json issue**

---

## Version 2.3.0-beta25

### 🐛 Bug Fixes

- **Fixed issue with nested tab module inside popup module inside new builder**
- **Fixed icon module template json issue**

---

## Version 2.3.0-beta22

### 🚀 New Features

- **Added viewport column breakpoint menu** - New breakpoint menu for responsive column layouts across different viewports
- **Added Pro User toggle to remove default modules on new cards** - Pro users can now disable default modules when creating new cards

### 🐛 Bug Fixes

- **Fixed double border issue with row builder** - Resolved visual border duplication in row builder
- **Fixed issues with popup module with multiple windows** - Corrected popup behavior when using multiple browser windows
- **Fixed using certain operators in active/inactive state** - Resolved issues with comparison operators in state conditions

---

## Version 2.3.0-beta20

### 🚀 New Features

- **Added new Robot Vacuum Module for Pro Users** - Control and monitor your robot vacuum with a dedicated module

### 🐛 Bug Fixes

- **Fixed Gauge offsets for values** - Corrected offset calculations for gauge value display
- **Fixed horizontal module navigation conflict with popups** - Resolved navigation conflicts when using horizontal modules with popups

### 🔧 Improvements

- **Improved variable display** - Enhanced variable display functionality across modules
- **Improved Graph Module** - Better performance and functionality for graph visualizations

---

## Version 2.3.0-beta18

### 🚀 New Features

- **Added new device breakpoints for custom designs per device layouts** - Create unique designs for different screen sizes with new responsive breakpoint system
- **Added device breakpoints in Live Preview for testing** - Test your responsive designs directly in the editor preview
- **Added Icon Size/Text size sliders for Text Module** - More granular control over text module appearance

### 🐛 Bug Fixes

- **Fixed issue with Ultra Card toggle state for tracking** - Resolved toggle state tracking issues
- **Fixed issues with gradients being saved to favorites** - Gradient colors now save correctly to favorites

### 🔧 Improvements

- **Improved popup code to fix issues** - Various popup module stability improvements

### ⚠️ Warning

Probably broke other stuff so enjoy at your own risk, I mean it...

---

## Version 2.3.0-beta17

### 🐛 Bug Fixes

- **Fixed mobile padding discrepancy** - Resolved padding inconsistencies on mobile devices
- **Fixed popup module rendering issues** - Corrected rendering problems affecting popup modules

---

## Version 2.3.0-beta15

### 🚀 Improvements

- **Improved actions service** - Enhanced actions service for better reliability and performance

### 🐛 Bug Fixes

- **Fixed preset loading issues** - Resolved issues with preset loading functionality

---

## Version 2.3.0-beta14

### 🚀 New Features

- **Added 24-hour grace period for pro user verification** - Pro users now have a 24-hour grace period during any server issues to ensure uninterrupted access
- **Added conditional logic for grid entities with override** - Grid entities now support conditional logic with override capabilities for more flexible configurations

---

## Version 2.3.0-beta13

### 🚀 Improvements

- **Tightened up the sprocket looking thing** - Visual refinements to the sprocket UI element
- **Improved logging so it doesn't take down the main site** - Optimized logging system to prevent performance issues affecting the main site

### 🐛 Bug Fixes

- **Fixed issue with global and local variables** - Resolved variable scope issues affecting both global and local variable functionality

---

## Version 2.3.0-beta12

### 🚀 Improvements

- **Improved custom variables** - Enhanced custom variables system for better performance and reliability
- **Improved presets to include ratings and multiple image previews** - Presets now feature rating system and support for multiple preview images

### 🐛 Bug Fixes

- **Fixed Pro Button border issue in add module window** - Resolved border styling issue affecting Pro button display in the add module interface

---

## Version 2.3.0-beta7

### 🐛 Bug Fixes

- **Fixed UC card being pre-selected when adding new cards** - Removed automatic backup events that were interfering with HA's card picker
- **Fixed state mode variables not updating in real-time** - State mode now outputs a Jinja expression so HA's template engine handles reactivity

---

## Version 2.3.0-beta6

### 🐛 Bug Fixes

- **Fixed UC card being pre-selected when adding new cards** - Removed automatic backup events that were interfering with HA's card picker
- **Fixed state mode variables not updating in real-time** - State mode now outputs a Jinja expression so HA's template engine handles reactivity

---

## Version 2.3.0-beta5

### 🐛 Bug Fixes

- **Fixed card-specific variables not resolving after config save** - Variables with `isGlobal: false` now work correctly even after Home Assistant serialization

---

## Version 2.3.0-beta4

### 🐛 Bug Fixes

- **Fixed local/card-specific variables not resolving in templates** - Card-specific variables now properly resolve when used in templates
- **Fixed variable save button deleting variables on mobile** - Added safety check to prevent accidental deletion when state gets out of sync

---

## Version 2.3.0-beta3

### 🚀 New Features

- **Global/Card-Specific Variable Scope** - Custom variables now support two scopes:
  - **Global**: Variables sync across all Ultra Cards on your dashboard (stored in localStorage + backup)
  - **This Card**: Variables only available in the specific card (stored in card config)
- **Variable Scope Toggle** - When adding or editing a variable, choose between Global or Card-specific scope with visual toggle buttons
- **Scope Badges** - Variables now display scope badges (Global/This Card) for easy identification

### 🐛 Bug Fixes

- **Fixed variables lost on browser cache clear** - Global variables are now automatically backed up to card config and restored when localStorage is cleared. This ensures variables survive:
  - Browser cache/data clearing
  - Switching browsers
  - Private/Incognito mode
  - Works fully offline without cloud sync

### 🎨 UI Improvements

- **Redesigned Variable Item Layout** - Cleaner preview with header containing name, scope badge, and action buttons; body showing entity, type, and resolved value
- **Redesigned Variable Edit Form** - Full-width stacked form that fits within the card, with all fields including the new scope toggle
- **Better Variable Sections** - Separate sections for Global and Card-specific variables with clear headers and delete buttons

---

## Version 2.3.0-beta2

### 🚀 New Features

- **Added new custom variables system** - Create and manage custom variables for dynamic card configuration
- **Added custom sizing for columns** - More control over column widths and layout flexibility
- **Added searching in modules/cards/presets** - Quickly find modules, cards, and presets with the new search functionality

### 🚀 Improvements

- **Added new toggle auto maker and adjusted behavior** - Enhanced toggle module with auto maker functionality and improved behavior

### 🐛 Bug Fixes

- **Fixed gauge module design issues** - Resolved design problems affecting gauge modules
- **Fixed design tab not working with gauge modules** - Design tab now properly applies to gauge modules

---

## Version 2.3.0-beta1

### 🚀 New Features

- **Added new live search for modules and cards** - A powerful live search feature that allows you to quickly find and add modules and cards in the editor. Simply start typing and the interface will filter available options in real-time for faster workflow.

---

## Version 2.2.0 🚀

Welcome to **Ultra Card 2.2.0** — our biggest update since 2.0! This release packs a whole weather system, new modules galore, typography freedom, and enough bug fixes to make your dashboard smoother than butter on a hot pan. Let's dive in!

---

### 🌦️ Dynamic Weather Module — Rain or Shine, Your Dashboard Shines!

Say hello to the **Dynamic Weather Module**, a gorgeous new way to visualize weather conditions right on your dashboard! This module brings weather to life with:

- **GPU-accelerated effects** for rain, snow, fog, and sun beams — no more micro-stutters
- **Instance-scoped rendering** — each weather module operates independently
- **Seamless integration** with your weather entities

**How to use:** Add a new module, select "Dynamic Weather", pick your weather entity, and watch the magic happen. Customize effects intensity and let your dashboard match the sky outside!

---

### 🆕 New Modules — Your Dashboard's New Best Friends

**🔘 Toggle Module**
A sleek new toggle for quick on/off controls! Perfect for lights, switches, and automations.

- Customizable styling and colors
- Match state templating for dynamic icons based on entity state
- Just add a Toggle module, select your entity, and tap away!

**📊 Status Module**
Display entity status information with enhanced visual feedback. Great for showing device states, connection status, or any entity that needs a quick visual indicator.

**🏀 Sports Score Module**
Live sports scores on your dashboard? Yes, please! 

- Display real-time game scores and information
- **New in 2.2.0:** Extended text color customization options
- Keep your eye on the game while managing your smart home

**📅 Pro Calendar Module** *(Pro Feature)*
A beautiful calendar module with customizable views and event display. 

- Drag-and-drop list for reordering items when clipped
- Height display option for compact list view
- Perfect for keeping track of your schedule at a glance

**📐 Grid Module**
Create flexible grid-based layouts with ease!

- **Image icons for entities** — use custom images instead of standard icons
- Perfect for photo galleries, device grids, or custom dashboards

**🎹 Accordion Module**
Collapsible sections for organized content!

- Comprehensive styling, colors, and behavior settings
- Keep your dashboard tidy while packing in more information

---

### 🎨 Typography & Design — Express Yourself!

**Google Fonts Integration** 
Access **30+ beautiful font families** directly from Google Fonts! No more boring Arial — pick from:

- Space Grotesk, Poppins, Montserrat, Playfair Display, and many more
- Fonts load dynamically from Google CDN when selected
- Apply different fonts across your entire card or per-module

**Enhanced Card Mod Support**
All design properties now generate CSS custom properties that you can override with card-mod:

```yaml
style: |
  :host {
    --my-row-bg-color: red;
    --my-row-text-color: white;
  }
```

---

### 🎴 Cards Tab — Native Meets 3rd Party

The **3rd Party tab** has evolved into the **Cards tab**! Now you can add:

- **Native Home Assistant cards** (button, entity, gauge, etc.)
- **3rd party custom cards** (Mushroom, Mini Graph, etc.)
- **YAML cards** — perfect for WebRTC or other YAML-based configurations

All cards live together harmoniously in one unified interface. Simply click to add!

---

### 📷 Camera Module — Hollywood Upgrade

Your camera feeds just got a serious upgrade:

- **Parity with HA** — layout and controls now mirror native Home Assistant behavior
- **Playback mode selector** — choose how your camera streams
- **Fixed audio reliability** — no more lingering audio issues
- **WebRTC compatibility** — fixed initial play issues

---

### 🪟 Popup Module — Now with Entity Triggers!

**Entity-Triggered Popups** — Automate your popup displays!

**How to use:**

1. Create a popup module with your desired content
2. In popup settings, select an entity as the trigger
3. Configure the trigger condition (state equals "on", numeric threshold, etc.)
4. The popup automatically opens when conditions are met
5. Optionally configure auto-close when conditions clear

Perfect for alerts, notifications, or context-sensitive information!

---

### 📊 Charts & Gauges — More Control, Better Visuals

**Graph Module Enhancements:**

- **Min/Max values** — set custom ranges for better data visualization
- No more auto-scaling surprises!

**Bar Module Improvements:**

- **Min/Max values** — constrain your bars to meaningful ranges
- Horizontal flip for arc and speedometer styles

**Chart Module:**

- Now displays bar count correctly
- Apex Chart display improvements

**Dropdown Module:**

- Specify visible items count
- Header customization with configurable icon and title
- Only one dropdown open at a time — no more UI conflicts

---

### 🎛️ Module Improvements — The Little Things Matter

**Icon Module:**

- Choose between **static icon** or **entity-based** icons
- Background padding slider for perfect spacing

**Info Module:**

- New **distribution options** for layout control
- Change layout direction even without an icon

**Button Module:**

- **Icon size configuration** — make those icons as big or small as you want

**Slider Module:**

- **Settable slider direction** — horizontal or vertical, your choice!
- Reduced lag in climate module sliders

**Climate Module:**

- Improved interaction handling and responsiveness
- Removed the extra "custom name" field that was causing confusion

**Spinbox Module:**

- Fixed mobile button deselection issues
- No more focus retention problems on mobile

---

### 📋 Module Management — Copy, Paste, Export, Import!

**Module Copy/Paste System**
Copy any module and paste it elsewhere — complete with all its settings!

**Card Export/Import**
Export your entire card configuration (including all settings) and import it anywhere. Share your creations with the community!

**Export Glyph Support**
Unicode characters, zero-width spaces, and special glyphs are now preserved during export operations.

---

### 🐛 Bug Fixes — Squashed 'Em All!

**Layout & Display:**

- Fixed transform origin issues causing incorrect scaling in responsive cards
- Fixed border placement and background colors based on entity state
- Fixed text color issues in text module
- Fixed background image visibility in rows/columns
- Fixed overflow behavior in layout modules
- Fixed vertical module design tab configuration
- Fixed row arrange drag and drop functionality
- Fixed nested layout rendering issues

**Module-Specific:**

- Fixed toggle module functionality and state change sensing
- Fixed info module templating issues
- Fixed popup modules nesting and z-index conflicts
- Fixed popup edit mode visibility issues
- Fixed sports score module update issues
- Fixed gauge and climate module z-index problems
- Fixed markdown module underscore rendering
- Fixed chart module bar count display

**Mobile & Touch:**

- Fixed mobile button deselection in spinbox module
- Fixed dropdown not closing when swiping on mobile
- Fixed spinbox focus retention on mobile
- Improved iPad user interface issues

**3rd Party Integration:**

- Possible fix for mushroom template issues as 3rd party module
- Fixed WebRTC camera card compatibility
- Improved 3rd party card stability

**Camera:**

- Fixed audio playback issues
- Fixed WebRTC initial play problems

**Dropdown:**

- Fixed duplicate dropdown conflicts
- Improved synchronization across editor and rendered cards

---

### 🎨 UI/UX Improvements

- Improved popup display logic and positioning
- Added overlay toggle option for popups
- Migration tool improvements
- Pro Cards naming standardization
- Calendar module height display option for compact list view
- Better nested layout rendering in builder

---

### 📝 A Note on the Background Module

The legacy all-in-one background module has been **removed** to avoid conflicts with core Home Assistant view behavior. If you were using it, you can achieve similar effects with the card's built-in background options or the Video Background module (Pro).

---

### 🙏 Special Thanks

A massive thank you to the Ultra Card Discord community! Your bug reports, feature requests, and continuous feedback made this release possible. Every crash log, every "hey this is weird" message, and every "wouldn't it be cool if..." helped shape Ultra Card 2.2.0.

You're the real MVPs! 🏆

---

### 🚀 Getting Started

Already using Ultra Card? Just update through HACS and enjoy the new features!

New to Ultra Card? Check out [ultracard.io](https://ultracard.io) to get started.

**Pro tip:** After updating, do a hard refresh (Ctrl+Shift+R / Cmd+Shift+R) to ensure you're running the latest version!

---

*Ultra Card 2.2.0 — Because your smart home deserves a smarter dashboard.*

---

## Version 2.2.0-beta14

### 🚀 New Features

- **Image Icons for Grid Module Entities** - Added the ability to use image icons for entities within the grid module for enhanced visual customization.
- **Accordion Module Customization** - Added comprehensive customization options to the accordion module including styling, colors, and behavior settings.
- **Entity-Triggered Popups** - Added the ability to use entities to trigger popups. To use this feature:
  1. Create a popup module with your desired content
  2. In the popup settings, select an entity as the trigger
  3. Configure the trigger condition (e.g., state equals "on", numeric threshold, etc.)
  4. The popup will automatically open when the entity meets the trigger condition
  5. You can also configure the popup to auto-close when the condition is no longer met

### 🐛 Bug Fixes

- **Fixed Sports Score Module Update Issue** - Resolved an issue where the sports score module was not properly updating when scores changed.
- **Fixed Background Image Visibility in Rows/Columns** - Corrected visibility issues with background images in row and column layouts.
- **Fixed Popup Edit Mode Issues** - Resolved visibility and interaction problems with popups when in edit mode, ensuring proper display and functionality.

---

## Version 2.2.0-beta10

### 🚀 New Features

- **Added bar module min/max values**
- **Added the ability to change layout direction in info module without icon**

### 🚀 Improvements

- **Improved nested layout rendering issues in builder**

### 🐛 Bug Fixes

- **Fixed WebRTC card initial play issue**
- **Fixed toggle functionality and sensing state changes from other modules**

---

## Version 2.2.0-beta8

### 🔧 Maintenance

- **Bumped for new version issues** - Version number correction and release asset fixes.

---

## Version 2.0.0-beta7

### 🚀 New Features

- **New Pro Calendar Module** - Added a new calendar module for Ultra Card Pro members, providing integrated calendar functionality with customizable views and event display options.

### 🐛 Bug Fixes

- **Fixed Toggle Module Functionality Issue** - Resolved an issue where the toggle module was not properly responding to user interactions or updating entity states correctly.
- **Fixed Info Module Templating Issue** - Corrected template evaluation problems in the info module that were causing incorrect or missing dynamic content display.
- **Fixed Popup Modules Nesting Issue** - Resolved layout conflicts when popup modules were nested within other modules, ensuring proper rendering and z-index handling.
- **Possible Fix for WebRTC Camera Card** - Potential fix for compatibility issues when using WebRTC camera cards as 3rd party card integrations within Ultra Card layouts.

---

## Version 2.2.0-beta5

### 🚀 New Features

- **Added support for native home assistant cards** - Native Home Assistant cards can now be integrated directly into Ultra Card layouts alongside 3rd party cards.
- **New toggle module** - Added a new toggle module for quick on/off controls with customizable styling.
- **New status module** - Added a new status module for displaying entity status information with enhanced visual feedback.

### 🚀 Improvements

- **Changed 3rd party tab to cards tab and merged native with 3rd party** - The 3rd party tab has been renamed to "Cards" tab and now includes both native Home Assistant cards and 3rd party cards in a unified interface.
- **Improved 3rd party card stability** - Enhanced stability and reliability for 3rd party card integration with better error handling and caching.
- **Improved popup display logic** - Enhanced popup rendering and positioning logic for better user experience across all modules.
- **Improved iPad user interface issues** - Fixed various UI issues specific to iPad devices including touch interactions and layout rendering.
- **Added min and max values in graphs** - Graph modules now support configurable min and max value ranges for better data visualization control.
- **Added settable slider direction for slider module** - Slider module now supports configurable direction (horizontal/vertical) for flexible layout options.

### 🐛 Bug Fixes

- **Fixed border placement in modules as well as background color based on state** - Resolved border positioning issues and ensured background colors properly reflect entity states across all modules.
- **Fixed text color issue on text module** - Resolved text color rendering issues in the text module to ensure proper color display.

---

## Version 2.2.0-beta4

### 🚀 New Features

- **Icon size to button module** - Added icon size configuration option to the button module for better control over icon display.

### 🚀 Improvements

- **Added distribution options in info module** - Enhanced info module with new distribution options for better layout control.
- **Adjusted audio tweaks to camera module** - Improved audio handling and controls in the camera module.

### 🐛 Bug Fixes

- **Possible fix for mushroom template when adding as 3rd party module** - Potential fix for template handling issues when mushroom cards are added as 3rd party modules.
- **Fix z-index issue in gauge modules and popups** - Resolved z-index conflicts in gauge modules and their popup dialogs.
- **Possible fix for spinbox module keeping focus on mobile** - Potential fix for focus retention issues in spinbox module on mobile devices.
- **Possible fix for dropdown not closing when swiping out on mobile** - Potential fix for dropdown menu behavior when swiping on mobile devices.
- **Fixed z-index for climate module and popups** - Resolved z-index issues affecting climate module and its popup dialogs.

---

## Version 2.2.0-beta3

### 🚀 New Features

- **Google Font support** - Added comprehensive Google Fonts integration with 30+ popular font families. Fonts are dynamically loaded from Google CDN when selected, providing access to professional typography options throughout the card.

### 🚀 Improvements

- **Improved dropdown behavior** - Enhanced dropdown module to ensure only one dropdown can be open at a time across all instances, preventing UI conflicts and improving user experience.
- **Improved CSS for Card Mod targeting** - Enhanced CSS variable generation system with better prefix support and more comprehensive variable coverage. All design properties now generate CSS custom properties (e.g., --my-row-bg-color, --my-row-text-color) that can be easily overridden using card-mod, making it easier to style Ultra Cards from external CSS.
- **Exporting allows for glyphs** - Enhanced export functionality to properly preserve Unicode characters including empty character glyphs (zero-width spaces, non-breaking spaces, etc.) during clipboard and file export operations.

### 🐛 Bug Fixes

- **Fix transform origin issue in some cards** - Resolved transform origin problems that were causing incorrect scaling and rotation behavior in certain card configurations, particularly affecting cards with responsive scaling enabled.

---

## Version 2.2.0-beta2

### 🚀 Improvements

- **Camera module parity with HA** - Updated camera module layout and controls to mirror native Home Assistant behavior, including a new playback mode selector.
- **Dropdown header customization** - Added configurable icon and title controls so dropdown headers can better reflect their context.
- **Removed legacy background module** - Eliminated the all-in-one background module to avoid conflicts with core Home Assistant view behavior.
- **Improved dropdown synchronization** - Tightened dropdown syncing logic to ensure selections remain aligned across editor previews and rendered cards.

### 🐛 Bug Fixes

- **Dynamic Weather module instance handling** - Resolved an issue where dynamic weather changes were not scoped per module instance.
- **Camera audio reliability** - Fixed lingering audio playback problems inside the camera module.

---

## Version 2.2.0-beta1

### 🚀 New Features

- **Added new Dynamic Weather Module** - New Dynamic Weather Module with enhanced weather visualization capabilities
- **Added New Background Module** - New Background Module for advanced background customization

### 🐛 Bug Fixes

- **Possible Fix for Camera Module Audio** - Potential fix for audio issues in Camera Module
- **Possible Fix for Dropdown Module duplicates causing conflicts** - Potential fix for duplicate dropdown modules causing conflicts
- **Possible Fix for mobile buttons not deselecting after being pressed (spinbox module)** - Potential fix for mobile button deselection issues in Spinbox Module

---

## Version 2.1.0

## 🚀 Major Features

### Unified Template System

- **Revolutionary new template system** - Replaces multiple template boxes with one powerful unified template
  - Control multiple properties from a single template (icon, color, name, state text, and their colors)
  - Uses entity context variables (state, entity, attributes, name) for seamless entity remapping
  - Returns JSON objects for multi-property control or simple strings for single properties
  - Fully implemented in 5 core modules: Icon, Info, Text, Bar, and Markdown
  - Basic structure added to Graphs, Spinbox, and Camera modules
  - See UNIFIED_TEMPLATES.md for complete documentation and examples

### New Modules

- **Map Module** - Interactive map functionality for visualizing locations
- **Climate Module** (Pro) - New Climate Module added for Ultra Card Pro members
- **Slider Control Module** - Powerful new module for controlling numeric values with sliders, offering flexible configuration and real-time updates

### Enhanced Module Features

- **Gauge Module Enhancements**
  - Added color templating and value templating support
  - Added Icon Pointers for Gauge Module - Icons can now be used as pointers inside the track
- **Template Mode Support**
  - Added Template mode to Graphs Module
  - Spinbox Module templating support
  - Camera Module templating support
  - Background templating added to icon and info modules

## 🐛 Bug Fixes

### Critical Fixes

- **Fixed Migration Quote Bug** - Migration now properly wraps template code in quotes for valid JSON
- **Fixed Migration Whitespace** - Normalized whitespace to prevent parsing errors from newlines and tabs
- **Fixed Template Object Parsing** - Fixed critical bug where Home Assistant returned templates as objects instead of strings
- **Fixed Template Boolean Parsing** - Templates are no longer incorrectly interpreted as boolean values

### Module-Specific Fixes

- **Fixed icon templates conflicting with animations** - Resolved conflicts between icon templates and animation systems
- **Fixed separator CSS spacing** - Resolved separator spacing issues across various alignment configurations
- **Fixed dropdown module issues in slider** - Resolved issues with dropdown module functionality when used within slider modules
- **Fixed dropdown clipping** - Resolved issue where dropdowns in slider modules were being clipped by container boundaries
- **Fixed slider update issues** - Resolved problems with slider module updates
- **Fixed slider auto play** - Corrected auto play functionality in slider modules to work reliably
- **Fixed light module issues** - Corrected various problems affecting the light module functionality
- **Fixed light module color settings** - Corrected color setting functionality in the light module
- **Fixed input limitation on light module** - Resolved input constraints in light module for XY and HS color modes
- **Fixed spinbox module hover button on mobile** - Fixed hover button behavior on mobile devices for spinbox module
- **Fixed nowrap in modules** - Fixed potential issues with nowrap functionality in modules

### UI & Display Fixes

- **Fixed gradient opacity issues in bar module**
- **Fixed clock visibility on smaller displays**
- **Fixed field cursor jump issues**
- **Fixed video background bug**
- **Fixed animation alignment issues**
- **Fixed odd card panel heights** - Corrected card panel height issues across various viewport sizes
- **Fixed color pick and button style issues** - Resolved color picker and button styling problems
- **Fixed clipboard issue on some browsers** - Fixed clipboard functionality issues on certain browsers

### Editor & Configuration Fixes

- **Fixed modules without entities** - Added entity selection capability to action tab for modules without entities
- **Improved module config error handling** - Enhanced error handling for module configuration issues

## 🚀 Improvements

### Template System

- **Improved template migration to unified template mode** - Enhanced template migration process with cleaner output
- **Improved template mode input box recognition** - Enhanced template mode input box recognition for better user experience
- **Improved template mode field** - Enhanced template mode field functionality
- **Improved template mode in some modules** - Enhanced template mode functionality in various modules
- **Cleaner Migration Output** - Single-line JSON format for better readability and reliability

### CSS & Layout Improvements

- **Improved CSS standardized CSS** - Enhanced and standardized CSS across the card
- **Improved CSS for nested layouts** - Enhanced CSS handling for nested layout structures
- **Improved nested layout logic** - Enhanced nested layout system with automatic scaling and better layout handling for complex card structures
- **Improved CSS handling of bar modules and separator modules** - Enhanced CSS handling to better accommodate space constraints
- **Improved word wrap** - Enhanced word wrap functionality and added individual reset controls for text items in the design tab

### Module Improvements

- **Improved Slider Module based on swiper** - Enhanced slider module with better performance and features using Swiper library (Note: vertical slider is still not complete)
- **Improved dropdown module** - Enhanced dropdown module with automatic up/down detection, arrow click behavior, and padding conflict resolution
- **Improved whitespace for modules** - Better whitespace handling across modules
- **Improved popup header for Safari browsers** - Enhanced popup header compatibility for Safari browsers
- **Updated alignment options in info module** - Improved alignment options available in the info module
- **Added alignments to column** - New alignment options for column modules

### Design Tab Enhancements

- **Added white space to design tab** - White space controls added to design tab (works with some modules)
- **Added separate reset values to text items** - Individual reset controls for text items in the design tab
- **Adjusted z-index and spacing** - Improved z-index handling and spacing adjustments across modules

### Light Module Enhancements

- **Enhanced light module** - New features and functionality added
- **Improved light module navigation** - Enhanced navigation and user experience within the light module

### Performance & Developer Experience

- **Reduced flooding of console warnings** - Reduced excessive console warning messages
- **Removed debug logging** - Cleaned up console output for production use
- **Removed Smart Scaling** - Removed smart scaling feature as it wasn't working as expected

---

## 🙏 Special Thanks

A huge thank you to the Ultra Card Discord community for their invaluable bug reports, feature requests, and continuous feedback that helped shape this release. Your contributions make Ultra Card better with every update!

---

## Version 2.1.0-beta21

### 🐛 Bug Fixes

- **Possible fix to clipboard issue on some browsers** - Fixed clipboard functionality issues on certain browsers

---

## Version 2.1.0-beta20

### 🐛 Bug Fixes

- **Fix spinbox module hover button on mobile** - Fixed hover button behavior on mobile devices for spinbox module
- **Fix modules that do not have an entity to add entity selection for action tab** - Added entity selection capability to action tab for modules without entities

### 🚀 Improvements

- **Improved template migration to unified template mode** - Enhanced template migration process for unified template mode
- **Dropdown module improvements and features** - Various improvements and new features for dropdown module

---

## Version 2.1.0-beta19

### 🚀 Improvements

- **Improved dropdown module with automatic up/down detection, arrow click behavior and padding conflicts** - Enhanced dropdown module with better detection and interaction handling
- **Improved popup header for safari based browsers** - Enhanced popup header compatibility for Safari browsers
- **Improved whitespace for modules** - Better whitespace handling across modules
- **Improved template mode field** - Enhanced template mode field functionality
- **Reduce flooding of console warnings** - Reduced excessive console warning messages

---

## Version 2.1.0-beta18

### 🐛 Bug Fixes

- **Possible fix for nowrap in modules** - Fixed potential issues with nowrap functionality in modules

---

## Version 2.1.0-beta17

### 🚀 Improvements

- **Improved word wrap and added separate reset values to text items in design tab** - Enhanced word wrap functionality and added individual reset controls for text items in the design tab

---

## Version 2.1.0-beta16

### 🚀 Improvements

- **Improved template mode input box recognition** - Enhanced template mode input box recognition for better user experience
- **Built a hut out of popscicle sticks** - Added popscicle stick hut functionality

---

## Version 2.1.0-beta15

### 🚀 Improvements

- **Added color templating and value templating to Gauge Module** - Gauge Module now supports dynamic color and value templating for enhanced customization

### 🐛 Bug Fixes

- **Fixed issue where icon templates were conflicting with animations** - Resolved conflicts between icon templates and animation systems

---

## Version 2.1.0-beta14

### 🚀 Improvements

- **Added new Climate Module for pro members** - New Climate Module added for Ultra Card Pro members
- **Added white space to design tab** - White space controls added to design tab (works with some modules)
- **Adjusted z-index and spacing** - Improved z-index handling and spacing adjustments across modules
- **Improved template mode in some modules** - Enhanced template mode functionality in various modules
- **Added background templating to icon and info module** - Background templating support added to icon and info modules

---

## Version 2.1.0-beta13

### 🚀 Improvements

- **Improved css handling of bar modules and separator modules to allow for space constraints** - Enhanced CSS handling for bar and separator modules to better accommodate space constraints

---

## Version 2.1.0-beta12

### 🐛 Bug Fixes

- **Fixed separator css to make sure it creates space in different alignment settings** - Resolved separator spacing issues across various alignment configurations

---

## Version 2.1.0-beta11

### 🚀 Improvements

- **Improved CSS standardized CSS** - Enhanced and standardized CSS across the card
- **Added Template mode to Graphs Module** - Template mode support added to the Graphs module
- **Spinbox Module** - New Spinbox module added
- **Camera Module** - New Camera module added

---

## Version 2.1.0-beta10

### 🚀 Improvements

- **Improved CSS for nested layouts** - Enhanced CSS handling for nested layout structures
- **Added alignments to column** - New alignment options for column modules

---

## Version 2.1.0-beta9

### 🐛 Bug Fixes

- **Improved and fixed nested layout css** - Enhanced CSS handling for nested layouts
- **Fixed slider update issues** - Resolved problems with slider module updates
- **Fixed issues with light module color settings** - Corrected color setting functionality in the light module

---

## Version 2.1.0-beta8

### 🚀 Major Improvements

- **Improved Slider Module based on swiper** - Enhanced slider module with better performance and features using Swiper library (Note: vertical slider is still not complete)
- **Removed Smart Scaling** - Removed smart scaling feature as it wasn't working as expected

### 🐛 Bug Fixes

- **Fixed input limitation on light module in xy and hs** - Resolved input constraints in light module for XY and HS color modes
- **Fixed odd card panel heights in different viewport sizing** - Corrected card panel height issues across various viewport sizes
- **Fixed color pick and button style issues** - Resolved color picker and button styling problems
- **Improved module config error handling** - Enhanced error handling for module configuration issues
- **Updated alignment options in info module** - Improved alignment options available in the info module

---

## Version 2.1.0-beta7

### 🐛 Bug Fixes

- **Fixed dropdown module issues in slider** - Resolved issues with dropdown module functionality when used within slider modules
- **Fixed light module issues** - Corrected various problems affecting the light module functionality
- **Improved light module navigation** - Enhanced navigation and user experience within the light module

---

## Version 2.1.0-beta6

### 🐛 Critical Migration Fixes

- **Fixed Migration Quote Bug** - Migration now properly wraps template code in quotes for valid JSON
- **Fixed Migration Whitespace** - Normalized whitespace to prevent parsing errors from newlines and tabs
- **Cleaner Migration Output** - Single-line JSON format for better readability and reliability

### 📋 What Was Fixed

The "Migrate to Unified Template" button now generates properly formatted JSON:

**Before (Broken)**:

- icon_color property was missing quotes around template code
- Multi-line format with excessive whitespace
- Result: Invalid JSON that wouldn't parse

**After (Fixed)**:

- Template code properly wrapped in quotes for valid JSON
- Clean single-line format
- Result: Valid JSON that parses correctly

Thanks LightningManGTS and Konijntje for reporting!

---

## Version 2.1.0-beta5

### 🚀 Major Features

- **Unified Template System** - Revolutionary new template system that replaces multiple template boxes with one powerful unified template
  - Control multiple properties from a single template (icon, color, name, state text, and their colors)
  - Uses entity context variables (state, entity, attributes, name) for seamless entity remapping
  - Returns JSON objects for multi-property control or simple strings for single properties
  - Fully implemented in 5 core modules: Icon, Info, Text, Bar, and Markdown
  - Basic structure added to Graphs, Spinbox, and Camera modules
  - See UNIFIED_TEMPLATES.md for complete documentation and examples

### 🐛 Bug Fixes

- **Fixed Template Object Parsing** - Fixed critical bug where Home Assistant returned templates as objects instead of strings
- **Fixed Template Boolean Parsing** - Templates are no longer incorrectly interpreted as boolean values
- **Removed Debug Logging** - Cleaned up console output for production use

### 📋 Module Support

**Fully Supported (6 Properties)**:

- Icon Module: icon, icon_color, name, name_color, state_text, state_color
- Info Module: icon, icon_color, name, name_color, state_text, state_color

**Fully Supported (Content + Color)**:

- Text Module: content, color
- Bar Module: value, color
- Markdown Module: content, color

**Basic Structure Added**:

- Graphs Module (fields added, rendering TBD)
- Spinbox Module (fields added, rendering TBD)
- Camera Module (fields added, rendering TBD)

---

## Version 2.1.0-beta4

### 🧪 Experimental Features

- **New Template System for Testing** - Experimental template evaluation system for advanced testing and validation

---

## Version 2.1.0-beta3

### 🐛 Bug Fixes & Improvements

- **Improved Nested Layout Logic** - Enhanced nested layout system with automatic scaling and better layout handling for complex card structures
- **Fixed Dropdown Clipping** - Resolved issue where dropdowns in slider modules were being clipped by container boundaries
- **Fixed Slider Auto Play** - Corrected auto play functionality in slider modules to work reliably

---

## Version 2.0.0

Ultra Card 2.0 represents a complete transformation of the Home Assistant card experience, featuring a complete TypeScript rewrite, revolutionary new modules, and professional-grade features that set the new standard for dashboard customization.

## 🌟 General Improvements

### ⚡ Performance & Reliability

- **Complete TypeScript Rewrite** - Improved reliability, type safety, and maintainability
- **Smart Versioning System** - Version numbers embedded in filenames for better cache management
- **Optimized Rendering** - Enhanced update mechanism for 3rd party cards matching native Home Assistant behavior
- **Memory Management** - Optimized preset loading and caching system
- **Clean Console Output** - Removed debug logging for professional, noise-free experience

### 🎨 Global Design System

- **Professional Spacing Defaults** - Consistent 8px margins across all modules
- **Global Design Controls** - Complete control over margins, padding, and spacing
- **Responsive Text Scaling** - Text modules scale appropriately on different screen sizes
- **Font Weight Consistency** - Proper bold/normal weight rendering across all elements
- **Transparency Slider** - Color pickers include transparency/alpha slider for full RGBA control
- **Card Shadow Options** - Customizable shadow options in card settings
- **Border Customization** - Comprehensive border customization options
- **Theme Compatibility** - Seamless integration with both light and dark Home Assistant themes

### 📱 Mobile & Responsive Design

- **Responsive by Default** - All modules use responsive design principles
- **Touch Gesture Support** - Enhanced pinch to zoom and swipe gestures
- **Mobile Menu Visibility** - Improved overflow menu handling on mobile devices
- **Container-Friendly Design** - Modules stay within their containers across all screen sizes

### 🎯 Smart Features

- **Haptic Feedback** - Global tactile feedback option for all interactions
- **Auto Action Linking** - Automatic action linking for icon and info modules
- **Entity Image Support** - Rich visual displays with entity image integration

### 🎨 Design & Layout Enhancements

- **Export & Paste Row Functionality** - Copy complete row configurations and import from clipboard
- **Collapsible Rows** - Better editor organization with expandable/collapsible rows
- **Row Naming & Headers** - Enhanced row headers with improved naming and layout options
- **Module Nesting Support** - Layout modules can contain other layout modules (1 level deep)

### 🔗 Action System Enhancements

- **Toggle Entity Field** - New entity field for toggle actions providing better control
- **Enhanced Action System** - Improved integration with Home Assistant's native action system
- **Entity Source Support** - Dropdown module supports select and input_select entities
- **Smart Action Linking** - Automatic action linking for new modules

## 🆓 Free Features

### 🎛️ New Free Modules

- **Interactive Slider Module** - Numeric input controls with smooth animations and customizable styling
- **Smart Spinbox Module** - Increment/decrement controls for precise numeric adjustments
- **Dynamic Dropdown Module** - Interactive selectors with Home Assistant actions and entity source support
- **Professional Gauge Module** - Beautiful gauge-style data visualizations with customizable ranges
- **Enhanced Separator Module** - Both horizontal and vertical orientations with multiple styling options

### 🎥 Camera Module Revolution

- **Fullscreen Toggle** - Immersive camera viewing with one-click fullscreen mode
- **Pinch to Zoom** - Enhanced touch gesture handling for better zoom functionality
- **Audio Toggle Control** - Camera feeds with audio support and controls
- **Responsive Design** - Automatically adapts to different screen sizes and layouts

### 📊 Bar Module Enhancements

- **Minimal Bar Style** - Sleek minimal progress bar with thin line and dot indicator
- **Dynamic Line Thickness** - Controlled by bar height setting with proportional dot scaling
- **Full Gradient Support** - Complete gradient mode support (Full, Cropped, Value-Based)

### 💡 Light Module Improvements

- **On/Off Toggle** - Convenient toggle control for quick on/off switching
- **Auto Bulb Detection** - Automatic detection for bulbs supporting both RGBWW/RGBCCT
- **Enhanced Color Control** - Better color picker integration and control

### 📝 Text & Content Modules

- **CodeMirror Editor** - Modern markdown module with syntax highlighting and better editing experience
- **Template Support** - Enhanced template input fields with better code editing
- **YAML Support** - Improved YAML configuration and editing capabilities

## 💎 Pro Features

### 🎬 Video Background Module

- **Professional Video Backgrounds** - Add stunning video backgrounds to any card for enhanced visual appeal
- **Glass Blur Effects** - Advanced glass styling with adjustable blur intensity for perfect translucent appearances
- **Seamless Integration** - Works with all card layouts and responsive designs

### 🎨 Pro Animation Modules

- **Animated Clock** - Beautiful flip clock with smooth animations and customizable styles
- **Animated Weather** - Current weather display with animated weather icons
- **Animated Forecast** - Multi-day weather forecast with animated icons and detailed information

### ☁️ Cloud Integration & Sync

- **Ultra Card Pro Cloud Integration** - Seamless cloud sync capabilities with HACS integration
- **Auto Dashboard Snapshots** - Automatic daily snapshots of all Ultra Cards with 30-day retention
- **Manual Card Backups** - Create named backups of individual cards with up to 30 backups total
- **Smart Replace Restore** - Enhanced snapshot restore that matches cards by custom name or position

### 🎴 3rd Party Card Integration

- **Native Card Support** - Integrate ANY Home Assistant custom card directly into Ultra Card layouts
- **Click-to-Add Interface** - Simply click any card to add it to your layout
- **Native Configuration** - Configure cards using their own native editors
- **Live Preview** - See exactly how cards will look before adding them
- **Smart Caching** - No flashing or reloading with intelligent card element caching

### 📊 Pro Bar Module Features

- **Glass Blur Slider** - Enhanced glass effect customization with adjustable blur intensity

## 🛍️ Misc Features

### 🌐 Preset Marketplace

- **Integrated Marketplace** - Browse curated community-created card presets directly from the editor
- **One-Click Installation** - Install presets instantly without manual JSON copying
- **Category Filtering** - Browse by category (Dashboards, Vehicles, Weather, etc.)
- **Preview Before Install** - See preset screenshots and descriptions before applying

### ⭐ Favorites System

- **Mark Favorite Presets** - Star your most-used presets for quick access
- **Favorites Tab** - Dedicated section for your starred presets
- **Smart Recommendations** - System learns from your favorites to suggest similar presets
- **Persistent Storage** - Favorites sync across browser sessions

### 🛠️ Developer Experience

- **Enhanced Error Handling** - Better error messages and recovery for marketplace operations
- **Improved Mobile Support** - Enhanced touch interactions and responsive design
- **Accessibility Improvements** - Better keyboard navigation and screen reader support

## 📋 Complete Module Reference

### 🆓 Free Modules

**🏠 Icon Module**

- Display entity states with customizable icons, colors, and labels
- Support for active/inactive states with different icons and colors
- Template-based dynamic icon and color selection
- Hover animations and click actions

**📊 Bar Module**

- Visual progress bars for numeric entity values
- Multiple styles: Standard, Minimal (thin line with dot), Glass
- Gradient support with Full, Cropped, and Value-Based modes
- Customizable colors, animations, and sizing

**📝 Text Module**

- Display custom text content with rich formatting
- Template support for dynamic content
- Multiple text sizes and styling options
- Perfect for labels, descriptions, and custom information

**ℹ️ Info Module**

- Display entity information in organized rows
- Support for multiple info items per module
- Template-based dynamic content
- Customizable labels, values, and formatting

**📷 Camera Module**

- Display camera feeds with fullscreen support
- Pinch to zoom and pan controls
- Audio toggle for cameras with audio support
- Responsive design that adapts to container sizes

**🎛️ Slider Module**

- Interactive slider controls for numeric inputs
- Smooth animations and customizable styling
- Perfect for dimmers, volume controls, and adjustable values
- Auto-play functionality with customizable timing

**🔢 Spinbox Module**

- Numeric input with increment/decrement controls
- Precise value adjustment for any numeric entity
- Customizable step values and ranges
- Ideal for temperature controls and precise adjustments

**📋 Dropdown Module**

- Interactive dropdown selectors with custom options
- Support for Home Assistant actions (More Info, Toggle, Navigate, etc.)
- Entity source mode for select and input_select entities
- Drag & drop option reordering

**📊 Gauge Module**

- Beautiful gauge-style data visualizations
- Customizable ranges, colors, and needle styles
- Perfect for temperature, pressure, and percentage displays
- Smooth animations and responsive design

**📏 Separator Module**

- Horizontal and vertical separators for layout organization
- Multiple styles: line, double line, dotted, shadow, blank space
- Customizable colors, thickness, and positioning
- Perfect for visual organization and section breaks

**🖼️ Image Module**

- Display images with unlimited height support
- Customizable aspect ratios and cropping
- Support for local and remote images
- Responsive design with container adaptation

**📈 Graph Module**

- Display entity history graphs and statistics
- Forecast controls for weather and prediction data
- Customizable time ranges and data points
- Integration with Home Assistant's history system

**🎯 Light Module**

- Specialized light controls with on/off toggle
- Auto-detection for RGBWW/RGBCCT bulbs
- Enhanced color picker integration
- Smart default actions for lighting control

### 💎 Pro Modules

**🎬 Video Background Module**

- Add stunning video backgrounds to any card
- Professional video integration with responsive design
- Glass blur effects with adjustable intensity
- Perfect for creating immersive dashboard experiences

**🕐 Animated Clock Module**

- Beautiful flip clock with smooth animations
- Multiple clock styles and customization options
- Real-time updates with smooth transitions
- Perfect for dashboard centerpieces and time displays

**🌤️ Animated Weather Module**

- Current weather display with animated weather icons
- Dynamic weather representations
- Smooth animations that respond to weather changes
- Professional weather visualization

**📅 Animated Forecast Module**

- Multi-day weather forecast with animated icons
- Detailed weather information and predictions
- Smooth transitions between forecast periods
- Comprehensive weather data visualization

**🎨 Layout Modules**

- **Row Module**: Horizontal layout container for organizing modules
- **Column Module**: Vertical layout container for stacked modules
- **Horizontal Module**: Specialized horizontal arrangement
- **Grid Module**: Grid-based layout system
- **Slider Module**: Carousel-style module container

### 🔧 System Modules

**🎴 3rd Party Card Module**

- Integrate ANY Home Assistant custom card
- Native configuration using each card's own editor
- Live preview and smart caching
- Seamless integration with Ultra Card layouts

**⚙️ Action System**

- Comprehensive action support for all modules
- More Info, Toggle, Navigate, URL, Perform Action, Assist
- Entity picker integration
- Smart default actions for new modules

## 🎉 What's New in 2.0

Ultra Card 2.0 represents the culmination of months of development, user feedback, and innovation. This release transforms the Home Assistant dashboard experience with:

- **Complete TypeScript Foundation** for reliability and performance
- **Revolutionary Module System** with 15+ new module types
- **Professional Pro Features** for power users and organizations
- **3rd Party Card Integration** breaking down barriers between card ecosystems
- **Advanced Design System** with professional spacing and responsive controls
- **Preset Marketplace** for community-driven card sharing
- **Smart Features** that adapt to your workflow and preferences

## 🚀 Getting Started

Ultra Card 2.0 is available now with both free and Pro tiers. Pro users get access to advanced modules, cloud sync, 3rd party card integration, and priority support.

**Upgrade to Ultra Card Pro**: [ultracard.io](https://ultracard.io)

---

*Ultra Card 2.0 - Redefining what's possible with Home Assistant dashboards.*