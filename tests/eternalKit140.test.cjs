// Armory 1.4.0: Core's plugin kit (Core docs/eternal/PLUGIN-KIT.md). Real kitAccess, KitParts and notify sources,
// a synthetic kit and a synthetic loader.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../tools/typescript.cjs');

const root = path.resolve(__dirname, '..');
const h = (type, props, ...children) => ({ type, props: { ...(props || {}), children } });

function load(file, mocks = {}, globals = {}) {
  const module = { exports: {} };
  const js = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, jsxFactory: 'h', esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(js, {
    module, exports: module.exports, h, ...globals,
    require: (id) => {
      if (!(id in mocks)) throw Error('Unmocked ' + id);
      const out = mocks[id];
      return out && typeof out === 'object' && 'default' in out ? { __esModule: true, ...out } : out;
    },
  });
  return module.exports;
}

const components = { Row: () => null, Toggle: () => null, Plate: () => null, Section: () => null, Hint: () => null };
const fakeKit = (version, extra = {}) => ({
  version,
  has: (feature) => ['row', 'toggle', 'plate', 'section', 'hint', 'page', 'toast'].includes(feature),
  components,
  css: '.eternal-kit{}',
  focusCss: (kind) => (kind === 'row' ? 'background-color:#4B545D!important' : 'color:#fff!important'),
  toast: () => true,
  ...extra,
});

const kitAccess = (win) => load('src/kitAccess.ts', {}, { window: win });

test('version 2 is preferred, version 1 is the fallback, anything else is no kit and never a throw', () => {
  const { eternalKit } = kitAccess({});
  const v1 = fakeKit(1), v2 = fakeKit(2);
  assert.equal(eternalKit({ __eternalKit: v1, __eternalKit2: v2 }), v2);
  assert.equal(eternalKit({ __eternalKit: v1 }), v1);
  assert.equal(eternalKit({ __eternalKit: { ...v1, version: 2 } }), null, 'version 2 only under its own global');
  assert.equal(eternalKit({ __eternalKit2: { ...v2, version: 1 }, __eternalKit: v1 }), v1);
  assert.equal(eternalKit({ __eternalKit: { version: 1 } }), null);
  assert.equal(eternalKit({}), null);
  assert.equal(eternalKit(undefined), null);
  assert.equal(eternalKit({ get __eternalKit2() { throw new Error('no'); } }), null);
});

test('a feature counts only with its component; the stylesheet only when it is safe', () => {
  const { kitOffers, kitCss } = kitAccess({});
  assert.equal(kitOffers(fakeKit(1), 'toggle', 'Toggle'), true);
  assert.equal(kitOffers(fakeKit(1, { components: {} }), 'row', 'Row'), false);
  assert.equal(kitOffers(fakeKit(1), 'bus'), false);
  assert.equal(kitOffers(null, 'row'), false);
  assert.equal(kitOffers(fakeKit(1, { has: () => { throw new Error('no'); } }), 'row'), false);
  assert.equal(kitCss(fakeKit(1)), '.eternal-kit{}');
  assert.equal(kitCss(fakeKit(1, { css: 'a:has(b){}' })), '');
  assert.equal(kitCss(fakeKit(1, { css: '[class*="x"]{}' })), '');
  assert.equal(kitCss(fakeKit(1, { css: '</style><script>' })), '');
  assert.equal(kitCss(null), '');
});

test("focus rules take the kit's declarations, else Armory's copy of Core's focus, and never a ring on art", () => {
  const { focusRule, ownFocusCss, kitFocusCss } = kitAccess({});
  assert.equal(focusRule(['.a.gpfocus'], 'row', fakeKit(1)), '.a.gpfocus{background-color:#4B545D!important}');
  assert.equal(kitFocusCss('row', fakeKit(1, { focusCss: () => 'x{y}' })), '', 'a rule-breaking answer is refused');
  const own = focusRule(['.a.gpfocus'], 'under', null);
  assert.match(own, /background-color:#4B545D!important/);
  assert.match(own, /#E0314A/);
  assert.match(ownFocusCss('row'), /3px calc\(100% - 19px\)!important/);
  const tile = focusRule(['.t.gpfocus'], 'tile', null);
  assert.match(tile, /box-shadow:none!important/);
  assert.match(tile, /\.t\.gpfocus::after\{content:"";/);
  assert.equal(focusRule([], 'row', null), '');
});

test("toasts go through Core's toaster as Armory, attention as attention; no kit or a throw answers false", () => {
  const { kitToast, KIT_SENDER } = kitAccess({});
  const calls = [];
  const kit = fakeKit(1, { toast: (options, sender) => { calls.push([options, sender]); return true; } });
  assert.equal(KIT_SENDER, 'Armory');
  assert.equal(kitToast({ title: 'T', body: 'B', durationMs: 5000 }, kit), true);
  assert.equal(kitToast({ body: 'Oops', attention: true }, kit), true);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    [{ title: 'T', body: 'B', kind: 'core', durationMs: 5000 }, 'Armory'],
    [{ body: 'Oops', kind: 'attention' }, 'Armory'],
  ]);
  assert.equal(kitToast({ body: 'B' }, null), false);
  assert.equal(kitToast({ body: 'B' }, fakeKit(1, { has: (f) => f !== 'toast' })), false);
  assert.equal(kitToast({ body: 'B' }, fakeKit(1, { toast: () => { throw new Error('no'); } })), false);
});

function parts(win) {
  const access = kitAccess(win);
  const DialogButton = function DialogButton() {}, Focusable = function Focusable() {};
  const mod = load('src/components/KitParts.tsx', { '@decky/ui': { DialogButton, Focusable }, '../kitAccess': access });
  return { ...mod, DialogButton, Focusable };
}

test("rows, toggles, plates, headings and hints are the kit's components while Core publishes the kit", () => {
  const p = parts({ __eternalKit2: fakeKit(2) });
  const onActivate = () => undefined;
  assert.equal(p.KitRow({ label: 'Save', onActivate }).type, components.Row);
  assert.equal(p.KitToggle({ label: 'On', checked: true, onChange: onActivate }).type, components.Toggle);
  assert.equal(p.KitPlate({ children: 'x', onActivate }).type, components.Plate);
  assert.equal(p.KitSection({ title: 'Reset' }).type, components.Section);
  assert.equal(p.KitHint({ children: 'Hint', tone: 'attention' }).props.tone, 'attention');
  const style = p.KitStyle();
  assert.equal(style.props['data-armory-kit'], 'core');
  assert.deepEqual(style.props.children, ['.eternal-kit{}']);
});

test("without the kit the same pieces draw Armory's own copy: crimson switch, plate focus, no Steam blue", () => {
  const p = parts({});
  let pressed = 0;
  const row = p.KitRow({ label: 'Save', onActivate: () => { pressed += 1; } });
  assert.equal(row.type, p.DialogButton);
  assert.equal(row.props.className, 'pa-kit-row');
  row.props.onClick();
  assert.equal(pressed, 1);
  const disabled = p.KitRow({ label: 'Save', disabled: true, onActivate: () => { pressed += 1; } });
  disabled.props.onClick();
  assert.equal(pressed, 1, 'a disabled row does nothing');
  let next;
  const toggle = p.KitToggle({ label: 'On', checked: false, onChange: (value) => { next = value; } });
  assert.equal(toggle.props.role, 'switch');
  toggle.props.onClick();
  assert.equal(next, true);
  const throwing = p.KitRow({ label: 'x', onActivate: () => { throw new Error('mine'); } });
  assert.doesNotThrow(() => throwing.props.onClick());
  assert.equal(p.KitPlate({ children: 'x', onActivate: () => undefined }).props.className, 'pa-kit-plate');
  assert.equal(p.KitStyle().props['data-armory-kit'], 'own');
  assert.match(p.OWN_KIT_CSS, /\.pa-kit-switch\[data-kit-on="true"\]\{background:#E0314A\}/);
  assert.match(p.OWN_KIT_CSS, /#4B545D/);
  assert.doesNotMatch(p.OWN_KIT_CSS, /:has\(|\[class\*=/);
  assert.match(p.PLATE_SELECTOR, /\.eternal-kit-plate/);
});

test("notify uses Core's toaster when it can, the loader's toaster with Armory's icon otherwise", () => {
  const toasts = [];
  const mocks = (kit) => ({
    '@decky/api': { toaster: { toast: (options) => toasts.push(options) } },
    '../components/Icons/MenuIcon': { default: function MenuIcon() {} },
    '../kitAccess': kitAccess({ __eternalKit: kit }),
  });
  const viaKit = [];
  load('src/utils/notify.tsx', mocks(fakeKit(1, { toast: (o, s) => { viaKit.push([o, s]); return true; } }))).default({ body: 'Saved' });
  assert.equal(viaKit.length, 1);
  assert.equal(toasts.length, 0);
  load('src/utils/notify.tsx', mocks(undefined)).default({ body: 'Failed', attention: true, durationMs: 6000 });
  assert.equal(toasts.length, 1);
  assert.equal(toasts[0].title, 'Armory');
  assert.equal(toasts[0].duration, 6000);
  assert.equal(toasts[0].icon.props.fill, '#E0314A');
});
