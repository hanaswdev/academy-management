---
name: design-system
description: >
  Build or change UI in a service that uses the React design system (package
  `design-system`, rules in `markdown/STYLE.md`). Use for any screen,
  component, color, size, layout, copy or mobile work under `frontend/`, and
  when moving an existing screen onto the design system.
---

# Design system

You build screens from the design system's parts and tokens. You do not invent look or behavior. The rules live in `markdown/STYLE.md` (STYLE below); this skill tells you where to look and what never to do. STYLE wins when the two disagree.

Paths assume the standard service layout: run every command from the service root, with `frontend/` holding the app. README section 2 of the design system has the layout and install steps.

## Before you write UI

1. Find how the design system is installed, and import from that name only:
   - `frontend/node_modules/design-system/` → `import { Button } from "design-system";`
   - `frontend/src/design-system/` (folder copy) → a relative path such as `"./design-system"`, or `"@/design-system"` if `vite.config.js` has that alias.
   - STYLE examples write `@/design-system`. Translate them to the name above.
2. Read the STYLE checklist and STYLE 1 (stacking rules), then the sections your task touches. Read STYLE 11.1 (imports) and 11.3 (what a service may change) once per session.
3. Take props from the type file, never from memory: `frontend/node_modules/design-system/src/design-system/index.d.ts`, or `frontend/src/design-system/index.d.ts` for a folder copy. STYLE 14 lists the same props per part with examples.

## Pick, don't build

- Use the biggest unit that fits: a pattern (`OrgPicker`) before parts, parts before your own markup. The table in STYLE 11.4 maps each job to a part and names the look-alike you must not use.
- Screen frame, navigation per width and header rules: STYLE 10. Stacking order and spacing: STYLE 1.
- Tabular data goes in `Table` (`columns` · `rows`). Only an irregular table (grouped headers, merged cells) uses `<table className="ds-table">` (STYLE 9.3).
- Table, Dropdown and Tabs draw from data arrays, not child markup (STYLE 13.6).
- Code goes in `CodeBlock`. Syntax highlighting is built in (prismjs inside the design system, languages listed in STYLE 14): pass `language` and install nothing else. Languages outside the list show as plain text.
- A tree you pick from (departments, folders) is `Tree`, on PC: `line` for guide lines, `multiple` for checkboxes, `icon` for a leading icon, `stickyPath` for a one-line path inside a scroll area. Depth has no limit. Picking people or departments from the org chart is `OrgPicker` (STYLE 8).
- List rows live in a list card (`List`, default `variant="card"`); one screen uses one list form. Lists have no size setting: row height follows the content. A row that is itself the action uses `ListItem action` (`primary` · `danger`); one line of help under the card is `List note` (STYLE 6).
- `Table line="grid"` adds column lines. `ViewSwitch motion` picks the switch motion (`slide` · `push` · `fade`).

## Styling rules

- Tokens only, for color, size, spacing, radius, shadow and motion (STYLE 11.2). No raw hex or px; 1px lines and icon sizes are the only exceptions.
- Pick a part's look with props: `variant` · `size` · `tone` · `shape` and the rest in STYLE 14. Heights are fixed per `size`. Panels (Modal, Drawer, BottomSheet, Popover, Card) take `width` · `height` props (STYLE 1.4).
- `className` and `style` are for outer layout only: margin, width from the parent, position. Never override `.ds-*` selectors or part variables (STYLE 11.3). Form widths come from the column, not from shrinking each field.
- Buttons follow STYLE 4: one `primary` per screen; `secondary` adds inside a card or section and leads a table or filter action row; `outline` is cancel, close and helper tools; `ghost` is a weak action; `danger` is a risky action inside a row; `contrast` only stops a running process; `text` is a rare undo under the main button.
- Colors follow STYLE 2: selection is neutral, never blue. Never borrow a token with the same value but a different meaning.
- Secondary text color follows the surface it sits on: parts use `--color-text-secondary` on white surfaces and `--color-text-secondary-strong` on gray surfaces. Never set it by hand.
- Cards have no border and no shadow; only floating panels have a shadow. Modal, BottomSheet, Drawer and Popover that hold cards switch to the grouped background on their own; `grouped={false}` keeps the panel surface.
- A service's brand color goes in `frontend/src/styles/brand.css`, imported after `design-system.css`, with a light and a dark block of public tokens only (STYLE 2.6).
- The service's own color variables point to design-system semantic colors, never to raw values: `--app-accent: var(--color-action-primary);` (STYLE 13.1).
- Icons come from `react-icons/lu` only. Never use text symbols (✕ ‹ › ⋯) as icons (STYLE 11.3).

## Stacking, spacing and alignment

A summary of STYLE 1 ~ 6. STYLE holds the full tables; use the same numbers.

- Stack a screen as header → sections → (phone) bottom bar. A section is a title above its cards; a card holds a list or a few blocks.
- Spacing, PC · phone: title ↔ description and label ↔ field 4; items in a group and section title ↔ card 8; card ↔ card 12; field ↔ field 16; inside a card 24 · 16; section ↔ section 32 · 24; screen sides 24 ~ 40 · 16. Use `ds-stack` steps (`--text` · `--item` · `--card` · `--section`), never raw numbers.
- Surfaces, bottom to top: screen background (light gray, dark black) → card (Card, Table, list card, top bar) → floating panel (sheet, modal, drawer, popover, menu). Overlays (states, fills, lines) are text color with alpha. Parts know the surface they sit on.
- List rows, phone · PC: sides 16 · 24, top and bottom 8 · 10, one-line row 52 · 44, lead column 44 · 36, row with a lead part 64 · 60. If some rows have a lead part, every row keeps the lead width so text and separators start on one line. A separator belongs to the row above it. Touch targets are 44 or more on touch devices.
- Alignment has two layers (STYLE 1.3). First, every edge sits on one of four lines: left margin line (16 · 24), lead axis (center of the lead column), text start line (left margin + lead column + 12 = 72) and right margin line (16 · 24). Rows with three or more lines of text align lead and end parts to the top. Second, only the corrections listed in STYLE 1.3 move off a line — the chevron's tip ends 2 inside the right margin line. Anything else off a line is a bug.
- One surface, one action: hover, press, selected and focus share one box, and pressing anywhere in it does the same thing. A part with its own action inside a row (checkbox, switch, button) has its own surface (STYLE 3.3).
- Text is one line with an ellipsis by default; an end fade only through `Truncate mode="fade"`. Horizontally scrolling rows fade at their overflowing edge (STYLE 5.2).
- Scrolling boxes use `ScrollArea`: an overlay thumb, no track, nothing pushed aside (STYLE 9.6).

## Migrating an existing service

Work through STYLE 13 as a checklist, one item at a time, and run each grep it gives:

- 13.1 the service's own colors and hard-coded brand values
- 13.2 modal size against the content it holds
- 13.3 mobile settings
- 13.4 button variants, matched by look, not by name
- 13.5 old CSS and global classes
- 13.6 the declarative APIs
- 13.7 required props and default differences

Replace removed and old token names and removed prop values with the names in STYLE 11.6.

## Mobile

- Phone services and app webviews set `<html data-platform="mobile">` once, in `frontend/index.html` (STYLE 11.3, 13.3).
- Navigation: Sidebar at 1024 and up, TabBar below; never both for the same menu (STYLE 10.1).
- Picking from the org chart: `OrgPicker` with `fill` on a full screen, sheet or modal (only the card body scrolls; a Modal needs `height`). It shows three columns when its own width is 912 or more (`layout` auto) and the card form below that; a single-person popover uses a sized box with `layout="narrow"` and `fill`. One person: `multiple={false}` (value is an id or null). People who cannot be picked get `disabled` + `note` with the reason. `line`, `defaultExpanded` and `sticky` are ignored; remove them (STYLE 8).
- Sidebar account row: open a menu with `user.wrap: (row) => <Menu trigger={row} items={…} />` (Popover the same way), a dialog with `user.onClick`; no hand-made button over the row.
- Short confirm or input → Modal. Picking from below, or long content on a phone → BottomSheet (STYLE 11.4).
- Fixed bars use the safe-area variables `--safe-t` · `--safe-b` · `--safe-l` · `--safe-r` (STYLE 10.3).
- No horizontal scroll at 360px width, except inside a table (STYLE 10.1).

## Copy

- UI text is Korean, noun form, formal: 선택 · 변경 · 저장, never 「~해요」. Only empty states and error titles end in 「~습니다」 (STYLE 5.3).
- Sample text uses obviously fictional names and numbers (홍길동 · 20260002 · 010-1234-5678) and no words that point to a real service (STYLE 5.3).
- Normalize every string you save, send or compare to NFC with `nfc()` from the package, including file names and pasted text (STYLE 5.4).
- Icon-only buttons, groups and tables need an accessible name (STYLE 12.3).

## Never

- Never edit anything in `node_modules`. Edit a folder copy (`frontend/src/design-system/`) only when a human asks you to change or extend a part, and say which files you changed (STYLE 11.6).
- Never upload changed parts back to the design-system repository. A changed part belongs to the service (STYLE 11.6).
- Never use removed or old token names or removed prop values (STYLE 11.6).
- Never invent a new part when nothing fits. Compose existing parts and tokens as STYLE 11.6 allows; if that is not enough, stop and tell a human what is missing.

## Before you finish

1. Run the service's type check if it has one, then build: `npm run build --prefix frontend`.
2. Grep your changes for raw values; every hit must be a 1px line or an icon size:

   ```bash
   grep -rnE "#[0-9a-fA-F]{3,8}\b|[0-9]+px" frontend/src --include=*.css --include=*.jsx --include=*.tsx --exclude-dir=design-system
   ```

3. Look at the screen in light, in dark (`data-theme="dark"`), and at 360px phone width with `data-platform="mobile"`.
4. Walk the STYLE checklist once more.
