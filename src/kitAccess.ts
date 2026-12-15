// Eternal's plugin kit (Core 3.5.1+, Core's docs/eternal/PLUGIN-KIT.md): window.__eternalKit (version 1) and
// window.__eternalKit2 (version 2, Core 3.5.5: the same members plus the message bus), published by Core's Big Picture
// plugin. Armory draws its Quick Access rows, toggles, plates, headings and hints with it and sends its toasts through
// Core's toaster when Core publishes it, and keeps its own look, drawn to the same design, when it does not (Armory
// without Core, an older Core, a kit that failed to load). Only version 1 members are used, each behind kit.has(), and
// nothing here throws.
//
// Self-contained (no imports) so node tests can compile it alone (tests/eternalKit140.test.cjs).

export type KitFocusKind = 'row' | 'under' | 'tile';

export type EternalKit = {
  version: 1 | 2;
  colors: { crimson: string; focusPlate: string; text: string; secondary: string; hint: string; background: string };
  css: string;
  focusCss: (kind: KitFocusKind) => string;
  toast: (options: { title?: string; body: string; kind?: 'core' | 'info' | 'attention'; durationMs?: number }, sender?: string) => boolean;
  has: (feature: string) => boolean;
  components: Record<string, any>;
};

export const KIT_SENDER = 'Armory';

/** Core's design values (the kit's `colors`), for Armory's own look when the kit is absent. */
export const CORE_LOOK = {
  crimson: '#E0314A',
  crimsonText: '#EA5A68',
  focusPlate: '#4B545D',
  primaryRest: '#2A2F36',
  text: '#FFFFFF',
  secondary: '#D6DCE4',
  hint: '#9AA4AE',
  ok: '#6FA37F',
} as const;

const usable = (kit: any, version: number): boolean =>
  Boolean(kit) && kit.version === version && typeof kit.has === 'function';

/** Core's kit on *win* (the plugin's window by default): version 2 when published, else version 1, else null. */
export function eternalKit(win: unknown = typeof window !== 'undefined' ? window : undefined): EternalKit | null {
  try {
    const host = win as { __eternalKit2?: unknown; __eternalKit?: unknown } | undefined;
    const kit2 = host?.__eternalKit2;
    if (usable(kit2, 2)) return kit2 as EternalKit;
    const kit1 = host?.__eternalKit;
    if (usable(kit1, 1)) return kit1 as EternalKit;
    return null;
  } catch {
    return null;
  }
}

/** Whether *kit* offers *feature* and, when named, the component that draws it. */
export function kitOffers(kit: EternalKit | null, feature: string, component?: string): boolean {
  try {
    if (!kit || kit.has(feature) !== true) return false;
    return !component || typeof kit.components?.[component] === 'function';
  } catch {
    return false;
  }
}

/** The kit's stylesheet, or "" when there is none or it carries something a stylesheet must not. */
export function kitCss(kit: EternalKit | null): string {
  try {
    const css = kit && typeof kit.css === 'string' ? kit.css : '';
    return /<\/style|:has\(|\[class\*=/i.test(css) ? '' : css;
  } catch {
    return '';
  }
}

// Armory's own copy of Core's focus (coreFocus.ts in Core): the #4B545D plate with a 3 px crimson bar in its own
// gutter for wide rows, the plate with a short crimson line underneath for compact items, no ring and no fill on art.
const CLEARED = 'outline:none;outline-offset:0;filter:none;animation:none;transform:none;text-shadow:none';
function edgeLayers(color: string): string {
  const cap = (at: string) => `radial-gradient(circle at 7.5px ${at}, ${color} 1.5px, transparent 1.6px)`;
  return `background-image:${cap('9.5px')}, ${cap('calc(100% - 9.5px)')}, linear-gradient(${color}, ${color});`
    + 'background-size:100% 100%, 100% 100%, 3px calc(100% - 19px);background-position:0 0, 0 0, 6px 50%;'
    + 'background-repeat:no-repeat;box-shadow:none';
}
function lineLayers(color: string): string {
  const cap = (at: string) => `radial-gradient(circle at ${at} calc(100% - 5.5px), ${color} 1.5px, transparent 1.6px)`;
  return `background-image:${cap('calc(50% - 12.5px)')}, ${cap('calc(50% + 12.5px)')}, linear-gradient(${color}, ${color});`
    + 'background-size:100% 100%, 100% 100%, 25px 3px;background-position:0 0, 0 0, 50% calc(100% - 4px);'
    + 'background-repeat:no-repeat;box-shadow:none';
}

/** Core's focus declarations for *kind* without the kit (Armory's fallback), each `!important`. */
export function ownFocusCss(kind: KitFocusKind, fill: string = CORE_LOOK.focusPlate, bar: string = CORE_LOOK.crimson): string {
  const body = kind === 'tile'
    ? 'outline:none;outline-offset:0;filter:none;animation:none;box-shadow:none'
    : `background-color:${fill};${kind === 'row' ? edgeLayers(bar) : lineLayers(bar)};color:${CORE_LOOK.text};${CLEARED}`;
  return body.split(';').filter(Boolean).map((declaration) => `${declaration}!important`).join(';');
}

/** The kit's focus declarations for *kind*, or "" when the kit is absent or answers something unusable. */
export function kitFocusCss(kind: KitFocusKind, kit: EternalKit | null = eternalKit()): string {
  try {
    const declarations = kit && typeof kit.focusCss === 'function' ? String(kit.focusCss(kind) ?? '').trim() : '';
    return !declarations || /[{}<]/.test(declarations) ? '' : declarations;
  } catch {
    return '';
  }
}

/**
 * One CSS rule giving *selectors* (each already naming its focused state, e.g. `.pa-x.gpfocus`) Core's focus: the kit's
 * declarations when Core publishes the kit, else Armory's own copy of them. The tile kind adds the short line as the
 * tile's ::after (the kit hands over declarations only).
 */
export function focusRule(selectors: string[], kind: KitFocusKind, kit: EternalKit | null = eternalKit()): string {
  try {
    const list = selectors.filter(Boolean);
    if (!list.length) return '';
    const declarations = kitFocusCss(kind, kit) || ownFocusCss(kind);
    const own = `${list.join(',')}{${declarations}}`;
    if (kind !== 'tile') return own;
    const mark = 'content:"";display:block;position:absolute;left:50%;bottom:4px;width:28px;height:3px;margin-left:-14px;'
      + `border-radius:999px;background:${CORE_LOOK.crimson};box-shadow:0 0 0 1px rgba(0,0,0,.55);pointer-events:none;z-index:50`;
    return own + `${list.map((sel) => `${sel}::after`).join(',')}{${mark}}`;
  } catch {
    return '';
  }
}

export type ToastOptions = { title?: string; body: string; attention?: boolean; durationMs?: number };

/** A toast through Core's toaster (Core's mark on it) when the kit offers toasts; false otherwise. */
export function kitToast(options: ToastOptions, kit: EternalKit | null = eternalKit()): boolean {
  try {
    if (!kitOffers(kit, 'toast') || typeof kit!.toast !== 'function') return false;
    const request: { title?: string; body: string; kind: 'core' | 'attention'; durationMs?: number } = {
      title: options.title, body: options.body, kind: options.attention ? 'attention' : 'core',
    };
    if (typeof options.durationMs === 'number') request.durationMs = options.durationMs;
    return kit!.toast(request, KIT_SENDER) === true;
  } catch {
    return false;
  }
}
