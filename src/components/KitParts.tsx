// Armory's rows on Core's design brief (Option B: rows straight on the starfield, the #4B545D plate with the crimson
// bar on focus, Core's crimson switch, never Steam's blue). Each part draws with Core's plugin kit when Core publishes
// it (src/kitAccess.ts) and falls back to Armory's own copy of the same look otherwise, so Armory keeps working, and
// keeps Core's look, without Core.
import { DialogButton, Focusable } from '@decky/ui';

import { CORE_LOOK, eternalKit, kitCss, kitOffers, ownFocusCss } from '../kitAccess';

import type { ReactNode } from 'react';

// The fallback stylesheet: the kit's pieces under Armory's own class names. No relational or attribute-substring
// selector, reduced motion honoured.
export const OWN_KIT_CSS = `
.pa-kit-section{margin:16px 0 6px;padding:0 16px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${CORE_LOOK.hint}}
.pa-kit-hint{margin:2px 16px 8px;font-size:13px;line-height:1.45;color:${CORE_LOOK.hint};white-space:normal}
.pa-kit-status{margin:6px 16px;font-size:14px;line-height:1.4;color:${CORE_LOOK.secondary}}
.pa-kit-status[data-kit-tone="attention"]{color:${CORE_LOOK.crimsonText}}
.DialogButton.pa-kit-row{width:100%!important;min-width:0!important;min-height:56px!important;padding:8px 16px 8px 18px!important;display:flex!important;align-items:center;gap:14px;
  text-align:left;background:transparent!important;background-image:none!important;color:${CORE_LOOK.secondary}!important;box-shadow:none!important;border-radius:4px!important;font-size:16px!important;font-weight:500}
.DialogButton.pa-kit-row.gpfocus,.DialogButton.pa-kit-row:focus-visible,.pa-kit-plate.gpfocus,.pa-kit-plate:focus-visible{${ownFocusCss('row')}}
.DialogButton.pa-kit-row[disabled],.DialogButton.pa-kit-row[aria-disabled="true"]{opacity:.5}
.pa-kit-row-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.pa-kit-row-label{color:${CORE_LOOK.text};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pa-kit-row-desc{font-size:13px;line-height:1.4;color:${CORE_LOOK.hint};white-space:normal}
.pa-kit-row-value{flex:none;max-width:45%;font-size:14px;color:${CORE_LOOK.secondary};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pa-kit-switch{flex:none;position:relative;width:44px;height:24px;border-radius:12px;background:${CORE_LOOK.focusPlate};transition:background-color 160ms ease}
.pa-kit-switch::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:${CORE_LOOK.text};transition:transform 160ms ease}
.pa-kit-switch[data-kit-on="true"]{background:${CORE_LOOK.crimson}}
.pa-kit-switch[data-kit-on="true"]::after{transform:translateX(20px)}
.pa-kit-plate{display:block;padding:8px 16px 8px 18px;border-radius:4px;background:transparent}
@media (prefers-reduced-motion: reduce){.pa-kit-switch,.pa-kit-switch::after{transition:none}}
`;

// The switch row carries role="switch" and aria-checked, which DialogButton's own props type does not list.
const SwitchButton = DialogButton as any;

const call = (handler: ((...args: any[]) => unknown) | undefined, ...args: unknown[]) => {
  try {
    const result = handler?.(...args) as any;
    if (result && typeof result.catch === 'function') result.catch(() => undefined);
  } catch { /* A row's own action failing never breaks the panel it is drawn on. */ }
};

/** The kit's stylesheet when Core publishes the kit, else Armory's own copy; once per surface. */
export function KitStyle() {
  const css = kitCss(eternalKit());
  return <style data-armory-kit={css ? 'core' : 'own'}>{css || OWN_KIT_CSS}</style>;
}

export function KitRow(props: { label: string; description?: string; value?: string; disabled?: boolean; onActivate: () => unknown }) {
  const kit = eternalKit();
  if (kitOffers(kit, 'row', 'Row')) {
    const Row = kit!.components.Row;
    return <Row label={props.label} description={props.description} value={props.value} disabled={props.disabled} onActivate={props.onActivate} />;
  }
  return (
    <DialogButton className="pa-kit-row" disabled={props.disabled === true} aria-disabled={props.disabled === true}
      onClick={() => { if (props.disabled !== true) call(props.onActivate); }}
    >
      <span className="pa-kit-row-text">
        <span className="pa-kit-row-label">{props.label}</span>
        {props.description ? <span className="pa-kit-row-desc">{props.description}</span> : null}
      </span>
      {props.value ? <span className="pa-kit-row-value">{props.value}</span> : null}
    </DialogButton>
  );
}

export function KitToggle(props: { label: string; description?: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => unknown }) {
  const kit = eternalKit();
  if (kitOffers(kit, 'toggle', 'Toggle')) {
    const Toggle = kit!.components.Toggle;
    return <Toggle label={props.label} description={props.description} checked={props.checked} disabled={props.disabled} onChange={props.onChange} />;
  }
  const on = props.checked === true;
  return (
    <SwitchButton className="pa-kit-row" role="switch" aria-checked={on} disabled={props.disabled === true} aria-disabled={props.disabled === true}
      onClick={() => { if (props.disabled !== true) call(props.onChange, !on); }}
    >
      <span className="pa-kit-row-text">
        <span className="pa-kit-row-label">{props.label}</span>
        {props.description ? <span className="pa-kit-row-desc">{props.description}</span> : null}
      </span>
      <span className="pa-kit-switch" data-kit-on={on ? 'true' : 'false'} aria-hidden="true" />
    </SwitchButton>
  );
}

/** A focusable plate around Armory's own content (the API key field): the kit's Plate, else the same look. */
export function KitPlate({ children, onActivate }: { children: ReactNode; onActivate: () => unknown }) {
  const kit = eternalKit();
  if (kitOffers(kit, 'plate', 'Plate')) {
    const Plate = kit!.components.Plate;
    return <Plate onActivate={onActivate}>{children}</Plate>;
  }
  return <Focusable className="pa-kit-plate" focusClassName="gpfocus" noFocusRing onActivate={() => call(onActivate)}>{children}</Focusable>;
}

/** The class each plate carries, so content inside one can hand the focus back to it. */
export const PLATE_SELECTOR = '.eternal-kit-plate, .pa-kit-plate';

export function KitSection({ title }: { title: string }) {
  const kit = eternalKit();
  if (kitOffers(kit, 'section', 'Section')) {
    const Section = kit!.components.Section;
    return <Section title={title} />;
  }
  return <div className="pa-kit-section" role="heading" aria-level={3}>{title}</div>;
}

/** A line of secondary text; `attention` is a status line in Core's crimson words. */
export function KitHint({ children, tone }: { children: string; tone?: 'attention' }) {
  const kit = eternalKit();
  if (kitOffers(kit, 'hint', 'Hint')) {
    const Hint = kit!.components.Hint;
    return <Hint tone={tone}>{children}</Hint>;
  }
  return <div className={tone ? 'pa-kit-status' : 'pa-kit-hint'} data-kit-tone={tone} role={tone ? 'status' : undefined}>{children}</div>;
}
