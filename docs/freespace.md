# FreeSpace

FreeSpace is a custom Lovelace **view layout** shipped with Ultra Card. It lets you place any card anywhere on a scaled artboard: drag, resize, rotate, and layer cards over each other, while keeping Home Assistant’s native edit dialogs and a Sections-like look.

Requires **[Ultra Card Connect](https://github.com/WJDDesigns/ultra-card-connect)** for discoverability and edit tools. Existing FreeSpace views keep rendering without Connect.

Also published on **[ultracard.io/freespace](https://ultracard.io/freespace/)** and the **[GitHub wiki](https://github.com/WJDDesigns/Ultra-Card/wiki/FreeSpace)**.

## Enable

Install Ultra Card Connect (HACS → Integrations). That's it: FreeSpace is on for everyone who has Ultra Card and Connect installed, and there is no switch to turn on. Hub → Home shows **FreeSpace is ready** when Connect is detected.

## Use

1. Edit a dashboard.
2. Pencil the view → **Layout** → **FreeSpace (Ultra Card)**.
3. Add cards with the FAB (or HA’s add-card flow).
4. In edit mode:
   - **Click** a card to select it (highlight + handles).
   - **Shift-, Ctrl- or Cmd-click** to add or remove cards from the selection, or **drag on empty space** to draw a selection box (mouse and pen). **Cmd/Ctrl+A** selects every card.
   - To move around a large or zoomed canvas, turn on **Hand** in the toolbar (or press H, or hold Space) and drag. Cards don't move while it's on.
   - On a touch screen, turn on **Select several** in the toolbar: taps add or remove cards, and dragging on empty space draws a selection box.
   - **Double-click** to open HA’s card editor.
   - **Right-click** (or the ⋮ button) for edit / duplicate / layer / pin / delete.
   - **Click empty space** to deselect.
   - Drag to move (dragging one selected card moves the whole selection); resize with edge/corner handles.
   - Arrow keys nudge the selection 1px (10px with Shift). Delete removes it.
   - Rotate with the **top-left** rotate icon (only when selected; hold **Shift** to snap 15°).
   - Hold **Shift** while resizing to keep the card's proportions.
   - **Ctrl+Z** (Cmd+Z) undoes, **Ctrl+Shift+Z** or **Ctrl+Y** redoes.
   - **Ctrl+C**, **Ctrl+X** and **Ctrl+V** copy, cut and paste the selected cards, also into another FreeSpace view or dashboard in the same browser. Pasted cards land where they were copied from, or 16px down and right when a copy already sits there. **Ctrl+D** duplicates them right next to the originals.
   - While you drag or resize one card, orange lines show the distance to the nearest cards. While dragging, the card also snaps to equal spacing: the same gap on both sides when it sits between two cards, or a gap already used between other cards. Matched gaps turn blue.
   - **Ctrl + scroll** (or pinch on a trackpad), **Ctrl +** and **Ctrl -** zoom the canvas while editing. **Ctrl+0** fits the window again, **Ctrl+1** shows true size.
   - Press **?** for the list of keyboard shortcuts.

On an empty FreeSpace view, edit mode offers three **starter layouts** (Wall tablet, Phone home, Desktop overview). They fill the view with cards for your first matching entities (lights, weather, camera, thermostat, media player); slots with no match get a placeholder card to edit.

### Toolbar

The toolbar at the top of the view in edit mode always shows **Undo / Redo**, **Hand**, **Canvas** (dots, lines or no guides, grid size, dot size and how much of the view's wallpaper shows while editing), **Select several**, **Layers**, the zoom controls, **Keyboard shortcuts** and the breakpoints, plus **Use Desktop / Custom** on Laptop, Tablet and Phone and **Copy layout from** (see Breakpoints). With nothing selected it shows **Snap to grid** (remembered in this browser), **Add card**, and **Paste** when cards have been copied.

### Layers

**Layers** opens a list of every card from the top layer down, named after the card's name, title or entity. Click a row to select the card (Shift-click to add it to the selection), double-click to edit it. Drag the grip (or focus it and press the up and down arrows) to change the stacking order. Each row has **Hide on this screen** and **Lock** buttons, and a card that sits off the canvas gets a button that moves it back on. The panel stays open between visits in this browser.

Undo covers every change to this view while you edit it, including Use Desktop, deletes and edits made in Home Assistant's card editor. It only rolls back this view, and the history is cleared when you leave edit mode.

With **one card** selected:

- **X / Y / W / H / °** fields for exact position, size and rotation
- **Auto height**: the card is as tall as its content (see below)
- **Keep ratio**: resizing keeps the width:height ratio (Shift switches it for one drag)
- **Lock**, **Hide on this screen**, and **Ungroup** when the card is in a group
- **Pin**: Left, Center, Right, or Left & right (see below)
- **Align**: left, center, right or top of the canvas (16px inset)
- **Layer**: bring to front, forward, backward, send to back
- **Reset to Desktop** (Laptop, Tablet, Phone): put the card back where Desktop has it, shrunk to fit this screen size
- **Edit**, **Duplicate**, **Copy**, **Delete**

With **two or more** selected:

- **Align to Selection** (default): line the cards up with each other: left, center, right, top, middle, bottom
- **Align to Canvas**: move the cards together as one block to the canvas left, center, right or top, keeping their spacing
- **Distribute** horizontally or vertically (3 or more cards), spacing them evenly between the outermost two
- **Pin** all selected cards at once
- **Lock**, **Hide on this screen**, **Group** or **Ungroup** all selected cards
- **Reset to Desktop** (Laptop, Tablet, Phone) for all selected cards
- **Duplicate** or **Copy** all selected cards
- **Delete** all selected cards (asks first)

### Auto height

By default a card is exactly as tall as its **H** value and anything taller is cut off. In edit mode a **Cut off** badge marks cards whose content does not fit. Turn on **Auto height** (toolbar or right-click menu) and the card grows and shrinks with its content, for example an entities card whose rows come and go. Dragging the top or bottom handle, or typing an H value, switches it back to a fixed height.

### Lock, hide and group

- **Lock** keeps a card from being moved, resized or rotated by accident (handy on touch screens). A locked card can still be selected, edited, layered and deleted. Align, Distribute and arrow keys skip locked cards.
- **Hide on this screen** hides the card on the breakpoint you are editing. Hidden cards stay visible, faded with a **Hidden** badge, while editing. Hiding on Desktop also hides the card on Laptop, Tablet and Phone while they use Desktop; to hide a card only on Phone, choose **Custom** for Phone first. (Home Assistant's own card visibility conditions keep working too.)
- **Group** ties two or more selected cards together. Clicking any of them selects the whole group, so they move, align and pin as one. Shift-click still picks single cards.

Lock, hide and group are saved per breakpoint, like positions. Choosing **Custom** for a breakpoint copies them from Desktop.

### Pins

A pin controls what happens to a card when the screen is wider or narrower than when you placed it. It is set per card, per breakpoint, from the toolbar or the right-click menu (**Pin to**).

| Pin | When the screen gets wider |
|-----|----------------------------|
| Left (default) | Keeps its distance from the left edge |
| Right | Keeps its distance from the right edge |
| Center | Stays the same distance from the middle |
| Left & right (stretch) | Grows and shrinks with the screen: its position and width scale by the same amount, so it keeps its share of the width (never below 80px) |

Pins only change anything when **Full width** is on (Hub → Home → Layout width), because that is when the canvas width follows the screen. With Full width off the canvas has a fixed width and every pin looks the same. While editing, a dashed line connects the selected card to the edge it is pinned to. Pinned cards can overlap on a much narrower screen; they are not reflowed.

In YAML a pin looks like `pin: right` with `ref_w: 1920` (the canvas width the card was placed at) next to `x`/`y`/`w`/`h`. The toolbar writes `ref_w` for you. If you write a pin by hand, include `ref_w`; a pin without it is ignored and the card stays pinned left.

### Breakpoints

Edit mode shows a **Desktop / Laptop / Tablet / Phone** bar. Each breakpoint has its own artboard width. Laptop, Tablet and Phone are each either **Use Desktop** or **Custom**:

- **Use Desktop** (default): Laptop and Tablet show the Desktop layout shrunk to fit the screen and centered. Cards are never enlarged. While editing, this is a preview: choose **Custom** to move cards.
- **Custom**: the breakpoint has its own positions. Choosing Custom copies the shrunk, centered Desktop picture for every card, so nothing jumps.
- Choosing **Use Desktop** again (it asks first) removes that breakpoint's positions so it follows Desktop again.
- **Copy layout from** gives the breakpoint you are editing the same arrangement as another one (Desktop, or any Custom breakpoint), for example Tablet to Phone. Cards are shrunk and centred when the source is wider, never enlarged. If the breakpoint already has its own layout it asks first; Undo brings it back.

A card with no layout for a breakpoint always falls back to its Desktop layout, never to another breakpoint.

| Breakpoint | Min width | Default artboard |
|------------|-----------|------------------|
| Desktop    | ≥ 1440px  | 1200             |
| Laptop     | ≥ 1024px  | 1100             |
| Tablet     | ≥ 768px   | 768              |
| Phone      | &lt; 768px    | 390              |

On phones, while Phone uses Desktop and `narrow: stack` is set (the default), cards stack in reading order. Choose **Custom** to arrange a Phone layout.

### Fit to screen (wall tablets)

**View settings → FreeSpace view specific settings → Fit** chooses how the canvas fits the screen:

- **Fit width, scroll down** (default): the canvas follows the screen width and the page scrolls when cards go further down.
- **Fit to screen**: the whole layout is scaled up or down so every card is on screen with no scrolling, centered. Made for wall-mounted tablets and kiosks. It applies to every breakpoint except a stacked Phone.

### Canvas background

**FreeSpace view specific settings → Canvas background** draws an image and/or colour behind the cards. Unlike the view's own Background setting, it is part of the canvas: it moves and scales with the cards, so a floorplan or house photo stays lined up with the cards placed on it.

- **Image**: upload an image or pick one from Media with Home Assistant's media picker (the same one the Picture card uses). In YAML a plain URL such as `/local/floorplan.png` (a file in `config/www`) works too. **Image per screen size** can set a different image for Laptop, Tablet or Phone.
- **Color**: pick a theme color from Home Assistant's color picker, or type any CSS value, e.g. `#1c1c1c` or `linear-gradient(#123, #345)`.
- **Image size**: Fit canvas width (default), Cover, Contain, Stretch, Tile or Original size. **Image position** and **Image opacity** fine-tune it.

## Config

```yaml
type: custom:ultra-freespace-view
title: Living room
freespace:
  canvas_widths: # set these in View settings → FreeSpace view specific settings
    desktop: 1200
    laptop: 1100
    tablet: 768
    phone: 390
  min_height: 800
  grid: 8
  narrow: stack # stack | scale (phone fallback when no phone layout)
  fit: width # width | screen (wall tablets: no scrolling)
  background:
    image: /local/floorplan.png
    images:
      phone: /local/floorplan-phone.png
    color: '#1c1c1c'
    size: fit_width # fit_width | cover | contain | stretch | repeat | original
    position: top center
    opacity: 100
cards:
  - type: tile
    entity: light.sofa
    view_layout:
      desktop:
        x: 96
        y: 64
        w: 320
        h: 160
        r: 0
        z: 2
        auto_h: true # height follows the content (h = last measured height)
        locked: true # cannot be moved or resized
        group: g1 # cards with the same group move together
        keep_ratio: true # keep proportions when resizing
      phone:
        x: 16
        y: 16
        w: 358
        h: 120
        r: 0
        z: 2
        hidden: true # not shown on Phone
```

In the view editor (pencil on the view), **FreeSpace view specific settings** lets you set each breakpoint’s canvas size, snap grid, min height, and phone fallback behaviour.

**Sizing (Sections-like):** Edit and live use the same rules. Hub → Home → **Layout width** (Full width) applies to FreeSpace and Sections. With Full width on, the dashboard fills the screen on every device. With it off, the design canvas is centered and edit mode shows dashed width bounds. Editing a smaller breakpoint on a bigger screen (Phone on a desktop) always shows a centered frame at that device's canvas width, with dashed lines at its left and right edges. Cards outside the lines still work. The edit-mode dot grid is a full-bleed background layer behind the cards.

## Importing from Sections

If you switch a Sections view to FreeSpace and HA left `sections:` in the YAML, edit mode shows an **Import sections** banner. That flattens section cards into positioned `cards` and removes `sections` in one save.

## Architecture notes

- Custom element: `ultra-freespace-view` (always registered from `ultra-card.js`).
- Implementation chunk: `uc-freespace.<hash>.js` (lazy).
- Layout dropdown entry is injected by a guarded patch of `hui-view-editor` (same idea as layout-card), only when Connect is installed.
- Persistence: `lovelace.saveConfig` on pointer-up / menu actions (never mid-drag).

See also: [bundle strategy](bundle-strategy.md), [Ultra Dashboard](ultra-dashboard.md).
