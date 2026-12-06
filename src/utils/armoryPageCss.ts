// Core's look and focus on Armory's game page and its panels (the artwork workspace, the details panel, the
// composer, the logo positioner and the filters). Colours, corners and layout live in src/styles (with Core's
// palette from _core.scss); every focused or hovered look comes from here, built on Core's focus standard
// (coreFocus.ts, with the 3.4.15 short line):
//   row   : wide, text-led rows (the Manage tab's artwork cards): the grey fill and the crimson bar in its own gutter at
//           the left (the card's text and art start 22 px in, clear of the bar).
//   short : everything compact (tabs, action buttons, choices, checks, arrows, the apply buttons): the grey fill and a
//           short crimson line underneath, inside the box. A crimson button keeps its crimson and takes a white line.
//   under : the one field-like control (the filters' game picker): the grey fill and the full line underneath.
//   tile  : art (search results, the logo positioner's stage): no fill and no ring, the short line inside the tile.
// Tabs carry exactly one marker: the open tab a short crimson line inside its box; while the tab row has the focus, the
// focused tab has it (with the grey fill) and the open tab keeps only its white label.
// No large gunmetal boxes (Vonn, 3.4.15): items sit straight on the starfield under small grey section headings, nothing
// has a plate at rest, and only the focused item takes the grey #4B545D plate with its crimson marker. A chosen option
// (Portrait / Square, Logo / Background, a filter choice) shows as the open tab does: white label, short crimson line,
// no plate. The two primary actions (Download and apply, Apply filters), 1.3.6: gunmetal at rest like every other
// button (no crimson fill); focused, flat crimson with the short white line 4 px up, inside the button
// (focusPrimaryRule: a solid ::after, no gradient, no ring).

import { CORE } from './corePalette';
import { focusCssText, focusPrimaryRule, focusShortLayers, focusTileRule, primaryRestRule } from './coreFocus';

// The panels Armory opens with showModal are not inside #sgdb-wrap, so the scope lists them too. :is() takes the id's
// weight for every match, and the two id-weight no-ops let these rules win over Core's generic Steam button rules.
export const PAGE_SCOPE = ':is(#sgdb-wrap,.pa-details,.pa-editor,.pa-filters,.pa-logo-modal):not(#pa-core-a):not(#pa-core-b)';
const S = PAGE_SCOPE;
const HOVER = ':is(:focus,.gpfocus,:hover)';

const ROW = focusCssText('row', { important: true });
const ROW_CHOSEN = focusCssText('row', { fill: CORE.gunmetalRaised, important: true });
const SHORT = focusCssText('short', { important: true });
const UNDER = focusCssText('under', { important: true });
const bang = (values: Record<string, string>) => Object.entries(values).map(([key, value]) => `${key}:${value}!important`).join(';');
const OPEN_TAB = bang({ 'background-color': 'transparent', ...focusShortLayers(CORE.crimson), color: CORE.white });
const BUTTON = `background:transparent!important;background-image:none!important;color:${CORE.platinum}!important;border:0!important;border-radius:9px!important;box-shadow:none!important;outline:none!important;filter:none!important;transform:none!important`;

const BUTTONS = [
  '.pa-action', '.pa-slot-actions button', '.pa-editor-row button', '.pa-editor-wide', '.pa-check', '.pa-choice-pill',
  '.pa-filter-game-value', '.pa-filter-game-clear', '.pa-filters-footer button', '.pa-details-apply',
];
const SHORT_FORM = [
  '.pa-action', '.pa-slot-actions button', '.pa-editor-row button', '.pa-editor-wide', '.pa-check', '.pa-choice-pill',
  '.pa-filter-game-clear', '.pa-filters-footer button',
];
const CHOSEN_FORM = ['.pa-action.pa-toggle.active', '.pa-editor-row button.active', '.pa-editor-wide.active', '.pa-choice-pill.on'];
const PRIMARY_FORM = ['.pa-details-apply', '.pa-filters-footer .pa-filters-apply'];
const all = (list: string[], suffix = '') => list.map((selector) => `${S} ${selector}${suffix}`).join(',');

export const ARMORY_PAGE_CSS = [
  // Buttons: no plate at rest (platinum label on the starfield), Core's 9 px corners for the focus plate.
  `${all(BUTTONS)}{${BUTTON}}`,
  `${all(BUTTONS, ':disabled')}{opacity:.45!important}`,
  `${all(SHORT_FORM, HOVER)}{${SHORT}}`,
  // The game picker is a field: a hint-grey rule along its bottom at rest, the full line on focus.
  `${S} .pa-filter-game-value{box-shadow:inset 0 -1px 0 ${CORE.hint}!important}`,
  `${S} .pa-filter-game-value${HOVER}{${UNDER}}`,
  `${all(CHOSEN_FORM)}{${OPEN_TAB}}`,
  `${all(CHOSEN_FORM, HOVER)}{${SHORT}}`,
  // Primary actions: the button look above at rest; crimson and the white short line only on focus.
  primaryRestRule(PRIMARY_FORM.map((selector) => `${S} ${selector}`), { important: true }),
  focusPrimaryRule(PRIMARY_FORM.map((selector) => `${S} ${selector}${HOVER}`), { important: true }),
  // Tabs: no box at rest, 12 px uppercase labels; one short marker inside the box (see above).
  `${S} .pa-ws-tabs button{background:transparent!important;background-image:none!important;color:${CORE.platinum}!important;border:0!important;border-radius:9px!important;box-shadow:none!important;outline:none!important;filter:none!important;transform:none!important}`,
  `${S} .pa-ws-tabs button.active{${OPEN_TAB}}`,
  `${S} .pa-ws-tabs:focus-within button.active:not(:focus):not(.gpfocus){background-image:none!important}`,
  `${S} .pa-ws-tabs button${HOVER}{${SHORT}}`,
  // The Manage tab's artwork cards: wide rows on the starfield. Focused: the row form; chosen (its buttons open): the
  // raised grey with the bar, so it still reads as the one being managed while the focus is on its buttons.
  `${S} .pa-slot:is(.is-focused,:hover){${ROW}}`,
  `${S} .pa-slot.is-active{${ROW_CHOSEN}}`,
  // Art: the short line inside the tile, never a ring or an outline.
  focusTileRule([`${S} .image-wrap.gpfocus`, `${S} .image-wrap:focus`, `${S} .image-wrap:hover`], { important: true }),
  focusTileRule([`${S} .pa-logo-frame:focus`, `${S} .pa-logo-frame.gpfocus`], { important: true }),
].join('');
