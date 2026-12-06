// Copied from Core (Eternal Core 3.4.10+, Source/GamingModeDeckyPlugin/src/coreFocus.ts): the one focus and hover
// standard every page inside Core follows. Keep it equal to Core's copy, except for the 3.4.15 change below.
//
// Armory 1.3.5 (Core's 3.4.15 queue, items 3, 12, 23 and 34) is ahead of Core's 3.4.14 copy: Vonn dropped the crimson
// ring on art ("we never agreed on the red border. A short red line underneath will suffice.") and set the rule for
// everything compact: "Left bar only for wide list rows; everything compact/short/square (icon buttons, tabs, rail
// icons, small buttons, tiles, art) gets a short line underneath, inside the box." So here:
//   short : buttons, choices, tabs, small fields: the grey fill and a SHORT crimson line (28 x 3 px, the open-tab
//           marker's size) centred along the bottom, inside the box.
//   tile  : art: no fill (the art is never covered) and no ring; the same short line, drawn by the tile's ::after
//           (focusTileRule), above the image, inside the tile.
// The ring (focusRingValue, CORE_FOCUS.ring) is gone.
/* eslint-disable quotes -- kept verbatim from Core (double quotes) */
//
// Vonn: "The way the power menu looks should be the standard and that design pattern should be used throughout. Black
// starfield background with crimson bar and gray highlights on hover." And: "If it can't do a left bar it should be a
// crimson line underneath."
//
// Every focused or hovered thing Core styles takes its look from here, in one of three forms:
//   row   : list-like items (menu rows, settings rows, toggle and slider rows, list buttons, cards in a list): the soft
//           grey fill, the crimson bar inside the left edge, white text. Nothing else: no ring, no lift, no glow, no
//           underline, no inset shadow.
//   under : what cannot take a left bar (horizontal tabs, segmented controls, buttons in a row, top-bar items, fields):
//           the same grey fill and a crimson line along the bottom, inside the corners.
//   tile  : art (game covers, collection tiles, app icons, window previews): 3.4.15, the short crimson line underneath,
//           inside the tile (was the rounded crimson ring, 3.4.8 queue 44); the art is never covered by a fill.
//
// Pure and import-free on purpose: coreUiStyles.ts (Steam's windows) and corePalette.ts (Core's own pages) both build
// on it, and tests load it alone.

// The power menu's focused row as the TV shows it (3.4.9 UI Tour, 37-power-menu.jpg, a capture of Big Picture's frame):
// rgb(75, 84, 93). Inside Steam's context menus Core writes `liftedFill` instead: Steam brightens a focused context-menu
// item on its own (the same tour frame shows every colour in that row lifted about 1.75x: #2A2F36 becomes #4B545D, the
// bar's #E0314A becomes about #FF567D), so writing the target there would land far lighter than the power menu.
export const CORE_FOCUS = {
  fill: "#4B545D",
  liftedFill: "#2A2F36",
  bar: "#E0314A",
  text: "#FFFFFF",
  // The left bar: 3 px wide, 6 px in from the left edge, clear of the top and bottom by 8 px, rounded ends.
  edge: { widthPx: 3, insetPx: 6, endPx: 8 },
  // The line underneath: 3 px tall, 4 px up from the bottom edge, clear of the corners by 10 px, rounded ends.
  line: { heightPx: 3, bottomPx: 4, insetPx: 10 },
  // 3.4.15: the short line (compact things and art): 28 px wide, 3 px tall, 5 px up from the bottom edge, centred,
  // rounded ends (the size of Core's open-tab marker).
  short: { widthPx: 28, heightPx: 3, bottomPx: 5 },
} as const;

export type CoreFocusKind = "row" | "under" | "short" | "tile";
export type CoreFocusOptions = { fill?: string; bar?: string; text?: string };

type Bar = { widthPx: number; insetPx: number; endPx: number };
type Line = { heightPx: number; bottomPx: number; insetPx: number };
type Short = { widthPx: number; heightPx: number; bottomPx: number };

// The left bar as background layers (two round caps and the bar between them): no pseudo-element, survives any corner.
export function focusEdgeLayers(color: string = CORE_FOCUS.bar, bar: Bar = CORE_FOCUS.edge): Record<string, string> {
  const r = bar.widthPx / 2, x = bar.insetPx + r, y = bar.endPx + r;
  const cap = (at: string) => `radial-gradient(circle at ${x}px ${at}, ${color} ${r}px, transparent ${r + 0.1}px)`;
  return {
    "background-image": `${cap(`${y}px`)}, ${cap(`calc(100% - ${y}px)`)}, linear-gradient(${color}, ${color})`,
    "background-size": `100% 100%, 100% 100%, ${bar.widthPx}px calc(100% - ${2 * y}px)`,
    "background-position": `0 0, 0 0, ${bar.insetPx}px 50%`,
    "background-repeat": "no-repeat",
    "box-shadow": "none",
  };
}

// The line underneath, the same way (round caps, a bar between them), so a rounded corner never bends it (3.4.9: the
// inset-shadow underline bent at the corners of rounded tabs).
export function focusLineLayers(color: string = CORE_FOCUS.bar, line: Line = CORE_FOCUS.line): Record<string, string> {
  const r = line.heightPx / 2, x = line.insetPx + r, y = line.bottomPx + r;
  const cap = (at: string) => `radial-gradient(circle at ${at} calc(100% - ${y}px), ${color} ${r}px, transparent ${r + 0.1}px)`;
  return {
    "background-image": `${cap(`${x}px`)}, ${cap(`calc(100% - ${x}px)`)}, linear-gradient(${color}, ${color})`,
    "background-size": `100% 100%, 100% 100%, calc(100% - ${2 * x}px) ${line.heightPx}px`,
    "background-position": `0 0, 0 0, 50% calc(100% - ${line.bottomPx}px)`,
    "background-repeat": "no-repeat",
    "box-shadow": "none",
  };
}

// 3.4.15: the short line, centred along the bottom inside the box (round caps and a bar between them), as background
// layers for anything that has a fill of its own.
export function focusShortLayers(color: string = CORE_FOCUS.bar, short: Short = CORE_FOCUS.short): Record<string, string> {
  const r = short.heightPx / 2, half = short.widthPx / 2 - r, y = short.bottomPx + r;
  const cap = (at: string) => `radial-gradient(circle at ${at} calc(100% - ${y}px), ${color} ${r}px, transparent ${r + 0.1}px)`;
  return {
    "background-image": `${cap(`calc(50% - ${half}px)`)}, ${cap(`calc(50% + ${half}px)`)}, linear-gradient(${color}, ${color})`,
    "background-size": `100% 100%, 100% 100%, ${short.widthPx - short.heightPx}px ${short.heightPx}px`,
    "background-position": `0 0, 0 0, 50% calc(100% - ${short.bottomPx}px)`,
    "background-repeat": "no-repeat",
    "box-shadow": "none",
  };
}

// 3.4.15: the short line as a pseudo-element's declarations, for art (an image covers the element's own background).
export function focusShortMark(color: string = CORE_FOCUS.bar, short: Short = CORE_FOCUS.short): Record<string, string> {
  return {
    content: '""', position: "absolute", left: "50%", bottom: `${short.bottomPx}px`, width: `${short.widthPx}px`,
    height: `${short.heightPx}px`, "margin-left": `${-short.widthPx / 2}px`, "border-radius": `${short.heightPx}px`,
    background: color, "pointer-events": "none", "z-index": "20",
  };
}

// What every form clears: whatever another rule (Steam's, a plugin's, an older one of Core's) drew for focus.
const CLEARED = { outline: "none", "outline-offset": "0", filter: "none", animation: "none", transform: "none", translate: "none", scale: "none", "text-shadow": "none" } as const;

// The declarations of one form. `fill`, `bar` and `text` change the colours only (a crimson primary button keeps its
// crimson fill and takes a white line; Steam's context menus take liftedFill).
export function focusDeclarations(kind: CoreFocusKind, options: CoreFocusOptions = {}): Record<string, string> {
  const fill = options.fill ?? CORE_FOCUS.fill, bar = options.bar ?? CORE_FOCUS.bar, text = options.text ?? CORE_FOCUS.text;
  if (kind === "tile") return { outline: "none", "outline-offset": "0", filter: "none", animation: "none", "box-shadow": "none" };
  const layers = kind === "row" ? focusEdgeLayers(bar) : kind === "short" ? focusShortLayers(bar) : focusLineLayers(bar);
  return { "background-color": fill, ...layers, color: text, ...CLEARED };
}

// The same as CSS text ("a:b;c:d"), for Core's own pages (style elements in the components).
export function focusCssText(kind: CoreFocusKind, options: CoreFocusOptions & { important?: boolean } = {}): string {
  const bang = options.important ? " !important" : "";
  return Object.entries(focusDeclarations(kind, options)).map(([key, value]) => `${key}:${value}${bang}`).join(";");
}

// One whole rule: `selectors{declarations}`.
export function focusRule(selectors: string | string[], kind: CoreFocusKind, options: CoreFocusOptions & { important?: boolean } = {}): string {
  const list = (Array.isArray(selectors) ? selectors : [selectors]).filter(Boolean);
  return list.length ? `${list.join(",")}{${focusCssText(kind, options)}}` : "";
}

// 3.4.15: art's whole focus: the tile clears any ring or outline, and its ::after draws the short line. The tile must be
// positioned (relative or absolute) for the line to sit inside it.
export function focusTileRule(selectors: string | string[], options: { bar?: string; important?: boolean } = {}): string {
  const list = (Array.isArray(selectors) ? selectors : [selectors]).filter(Boolean);
  if (!list.length) return "";
  const bang = options.important ? " !important" : "";
  const css = (values: Record<string, string>) => Object.entries(values).map(([key, value]) => `${key}:${value}${bang}`).join(";");
  return `${list.join(",")}{${css(focusDeclarations("tile"))}}${list.map((selector) => `${selector}::after`).join(",")}{${css(focusShortMark(options.bar ?? CORE_FOCUS.bar))}}`;
}

// Armory 1.3.6 (owner decision for Core's three plugins): primary buttons (Download and apply, Apply filters, Core's
// Play) are gunmetal at rest, the same resting look as every other button, with no crimson fill. Focused, they turn
// flat crimson and show the short white line: 28 x 3 px, centred, 4 px up from the bottom, inside the button. The line
// is a solid ::after, not gradient layers, and nothing draws a ring or an outline.
export const CORE_PRIMARY = {
  fill: "#E0314A",
  line: "#FFFFFF",
  text: "#FFFFFF",
  short: { widthPx: 28, heightPx: 3, bottomPx: 4 },
} as const;

// A primary button's whole focus: the flat crimson fill on the button (any gradient or ring cleared) and the white line
// as its ::after. The button must be positioned (primaryRestDeclarations sets that) for the line to sit inside it.
export function focusPrimaryRule(selectors: string | string[], options: { important?: boolean } = {}): string {
  const list = (Array.isArray(selectors) ? selectors : [selectors]).filter(Boolean);
  if (!list.length) return "";
  const bang = options.important ? " !important" : "";
  const css = (values: Record<string, string>) => Object.entries(values).map(([key, value]) => `${key}:${value}${bang}`).join(";");
  const button = { "background-color": CORE_PRIMARY.fill, "background-image": "none", color: CORE_PRIMARY.text, "box-shadow": "none", border: "0", ...CLEARED };
  return `${list.join(",")}{${css(button)}}${list.map((selector) => `${selector}::after`).join(",")}{${css(focusShortMark(CORE_PRIMARY.line, CORE_PRIMARY.short))}}`;
}

// What a primary button needs at rest besides the plugin's ordinary button look: a position for its ::after, and no
// line until it is focused.
export function primaryRestRule(selectors: string | string[], options: { important?: boolean } = {}): string {
  const list = (Array.isArray(selectors) ? selectors : [selectors]).filter(Boolean);
  if (!list.length) return "";
  const bang = options.important ? " !important" : "";
  return `${list.join(",")}{position:relative${bang}}${list.map((selector) => `${selector}::after`).join(",")}{content:none${bang}}`;
}
