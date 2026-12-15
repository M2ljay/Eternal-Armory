import { eternalKit, focusRule, kitFocusCss, type EternalKit } from '../kitAccess';

// The artwork page's focusable pieces, by the focus form Core gives them (styles/style.scss draws the same with
// Armory's own copy of Core's focus). Compact items take the short line underneath, the artwork slots the row bar,
// artwork tiles the short line inside the art.
const state = (selectors: string[]) => selectors.flatMap((sel) => [`${sel}.gpfocus`, `${sel}:focus`]);

export const UNDER_SELECTORS = state([
  '.pa-ws-tabs button', '.pa-ws-actions .pa-action', '.pa-slot .pa-slot-actions button',
  '.pa-editor-row button', '.pa-editor-wide', '.pa-check', '.pa-choice-pill', '.pa-filters-footer button',
]);
export const ROW_SELECTORS = ['.pa-slot.is-focused', '.pa-slot.is-active'];
export const TILE_SELECTORS = ['.asset-box-wrap .image-wrap.gpfocus'];

/**
 * The page's focus from Core's plugin kit, added after the page's own sheet so the kit's declarations win while Core
 * publishes the kit; the tile mark is drawn either way (art never takes a ring). Nothing else without the kit.
 */
export function pageFocusCss(kit: EternalKit | null = eternalKit()): string {
  const tiles = focusRule(TILE_SELECTORS, 'tile', kit);
  if (!kitFocusCss('row', kit)) return tiles;
  return [focusRule(UNDER_SELECTORS, 'under', kit), focusRule(ROW_SELECTORS, 'row', kit), tiles].filter(Boolean).join('\n');
}
