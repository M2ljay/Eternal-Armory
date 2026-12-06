// Armory 1.3.5 (Core's 3.4.15 queue, item 34, with items 3, 12, 18, 23 and 27): the whole plugin in Core's look.
// Black backgrounds with Core's drifting starfield, no large gunmetal boxes (only the focused item has the grey plate),
// Core's focus standard with the short line for compact things and art (no rings), Steam's own toggles, Core's type
// scale, no Playhub colours and no "Playhub" in text the user reads.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ts = require('../tools/typescript.cjs');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'src', file), 'utf8');
const compile = file => ts.transpileModule(read(file),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
const load = (file, modules = {}) => {
  const exports = {};
  vm.runInNewContext(compile(file), { exports, require: name => modules[name] });
  return exports;
};
const focus = load('utils/coreFocus.ts');
const palette = load('utils/corePalette.ts');
const page = load('utils/armoryPageCss.ts', { './corePalette': palette, './coreFocus': focus });
const qam = read('components/qam-contents/QuickAccessSettings.tsx');
const qamCss = qam.slice(qam.indexOf('export const ARMORY_QAM_CSS'), qam.indexOf('const QuickAccessSettings'));

const sources = () => {
  const out = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(tsx?|scss)$/.test(entry.name)) out.push(full);
    }
  };
  walk(path.join(root, 'src'));
  return out;
};

test('the short line: 28 x 3 px, centred, inside the box; tiles have no ring and draw it with ::after', () => {
  assert.deepEqual({ ...focus.CORE_FOCUS.short }, { widthPx: 28, heightPx: 3, bottomPx: 5 });
  assert.equal(focus.CORE_FOCUS.ring, undefined);
  assert.equal(focus.focusRingValue, undefined);
  const short = focus.focusCssText('short');
  assert.match(short, /background-color:#4B545D/);
  assert.match(short, /background-size:100% 100%, 100% 100%, 25px 3px/);
  assert.match(short, /background-position:0 0, 0 0, 50% calc\(100% - 5px\)/);
  const tile = focus.focusTileRule('.x');
  assert.match(tile, /^\.x\{[^}]*box-shadow:none/);
  assert.doesNotMatch(tile, /0 0 0 \dpx/);
  assert.match(tile, /\.x::after\{content:"";position:absolute;left:50%;bottom:5px;width:28px;height:3px;margin-left:-14px/);
});

test('the game page: rows take the bar, compact controls the short line, art the line inside the tile, tabs one marker', () => {
  const css = page.ARMORY_PAGE_CSS;
  const S = page.PAGE_SCOPE;
  assert.ok(S.includes('#sgdb-wrap') && S.includes('.pa-details') && S.includes('.pa-editor') && S.includes('.pa-filters'));
  for (const selector of ['.pa-action', '.pa-slot-actions button', '.pa-editor-row button', '.pa-check', '.pa-choice-pill', '.pa-filters-footer button']) {
    assert.ok(css.includes(`${S} ${selector}:is(:focus,.gpfocus,:hover)`), `${selector}: short line`);
  }
  assert.ok(css.includes(`${S} .pa-slot:is(.is-focused,:hover){${focus.focusCssText('row', { important: true })}}`));
  assert.ok(css.includes(`${S} .image-wrap.gpfocus::after`));
  assert.ok(css.includes(`${S} .pa-logo-frame.gpfocus::after`));
  assert.ok(css.includes(`${S} .pa-ws-tabs:focus-within button.active:not(:focus):not(.gpfocus){background-image:none!important}`), 'one tab marker while the row has focus');
  assert.doesNotMatch(css, /0 0 0 \dpx #000000/, 'no ring');
  // No plates at rest: buttons are transparent; only the primary actions stay crimson.
  assert.match(css, /\.pa-action[^{]*\{background:transparent!important/);
  assert.match(css, /\.pa-details-apply,[^{]*\.pa-filters-apply\{background:#E0314A!important/);
});

test('no large gunmetal boxes: page, panels and Quick Access items sit on the background', () => {
  const style = fs.readFileSync(path.join(root, 'src/styles/style.scss'), 'utf8');
  assert.match(style, /\$panel: transparent;/);
  assert.match(style, /#sgdb-wrap \{[^}]*isolation: isolate;[^}]*background: \$surface;/s);
  const editor = fs.readFileSync(path.join(root, 'src/styles/modals/_editor.scss'), 'utf8');
  assert.match(editor, /\.pa-editor-shell \{[^}]*background: transparent;/s);
  const filters = fs.readFileSync(path.join(root, 'src/styles/modals/_filters.scss'), 'utf8');
  assert.match(filters, /\.pa-filters-shell \{[^}]*background: transparent;/s);
  for (const box of ['.pa-key', '.pa-choice', '.pa-panel', '.pa-progress']) {
    const rule = qamCss.match(new RegExp(`'\\${box}\\{[^']*'`));
    assert.ok(rule, box);
    assert.doesNotMatch(rule[0], /#1A1D21|gunmetal/, `${box} has no gunmetal box`);
  }
  assert.doesNotMatch(qamCss, /C\.gunmetal/);
});

test('every black background has the starfield', () => {
  assert.match(read('utils/coreStarfield.ts'), /Copied verbatim from Core/);
  assert.match(read('components/plugin-pages/SGDBPage.tsx'), /<div id="sgdb-wrap">\s*<CoreStars \/>/);
  assert.match(read('modals/ArtworkComposerModal.tsx'), /<div className="pa-editor-backdrop"><CoreStars \/><\/div>/);
  assert.match(read('modals/FiltersModal.tsx'), /<div className="pa-editor-backdrop" onClick=\{handleClose\}><CoreStars \/><\/div>/);
  assert.match(read('modals/LogoPositionerModal.tsx'), /<CoreStars \/>\s*<div className="pa-logo-stage">/);
  for (const file of ['modals/AssetDetailsModal.tsx', 'modals/OfficialAssetsModal.tsx']) {
    assert.match(read(file), /className="pa-details-panel"[^>]*>\s*<CoreStars \/>/, file);
  }
});

test("Quick Access: rows the bar, compact buttons the short line, Steam's own toggles, Core's type scale", () => {
  for (const selector of ['.pa-card', '.pa-source-name']) assert.ok(qamCss.includes(`\${QAM} ${selector}\${FOCUSED}{\${ROW}}`), `${selector}: row`);
  for (const selector of ['.pa-key-actions button', '.pa-source-move', '.pa-panel-actions button', '.pa-choice-buttons button']) {
    assert.ok(qamCss.includes(`\${QAM} ${selector}\${FOCUSED}{\${SHORT}}`), `${selector}: short line`);
  }
  assert.ok(qamCss.includes('${QAM} .pa-secret-focus${FOCUSED}{${UNDER}}'), 'the key field keeps the line');
  assert.match(qam, /const PRIMARY = focusCssText\('short', \{ fill: C\.crimson, bar: C\.white, important: true \}\);/);
  // Rows keep their text clear of the bar's gutter (the bar ends 9 px in).
  assert.match(qamCss, /\.pa-card\{[^`]*padding:10px 12px 10px 16px/);
  assert.match(qamCss, /\.pa-source-name\{[^`]*padding:0 10px 0 16px/);
  assert.equal((qam.match(/<ToggleField/g) || []).length, 4);
  assert.doesNotMatch(qam, /t\('PA_NO', "No"\)/);
  assert.match(qamCss, /\.pa-heading\{[^`]*font-size:12px;font-weight:600;letter-spacing:\.14em;text-transform:uppercase/);
  for (const [, size] of qamCss.matchAll(/font-size:([\d.]+)px/g)) assert.ok([12, 13.6, 16].includes(Number(size)), `font-size ${size}px`);
});

test('no Playhub colours anywhere in the plugin; the palette copy equals the SCSS one', () => {
  const playhub = /#f2b526|#f6b928|#ff5d5d|#f3171e|#45c978|#101214|#171717|#05060a|#e2a256|#e5344c|#eec314|#735f9f|#8a8a8a|242,\s*181|246,\s*185/i;
  for (const file of sources()) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), playhub, path.relative(root, file));
  const scss = fs.readFileSync(path.join(root, 'src/styles/_core.scss'), 'utf8');
  const pairs = { black: 'core-black', gunmetal: 'core-gunmetal', gunmetalRaised: 'core-raised', platinum: 'core-platinum', hint: 'core-hint', white: 'core-white', crimson: 'core-crimson', crimsonText: 'core-crimson-text', ok: 'core-ok', warning: 'core-warning' };
  for (const [key, variable] of Object.entries(pairs)) assert.match(scss, new RegExp(`\\$${variable}: ${palette.CORE[key]};`), key);
});

test('user-visible text says Core, never Playhub', () => {
  for (const file of fs.readdirSync(path.join(root, 'src/i18n'))) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'src/i18n', file), 'utf8'), /Playhub/, file);
  }
  for (const [, text] of qam.matchAll(/t\('[A-Z_]+', '([^']*)'\)/g)) assert.doesNotMatch(text, /Playhub/);
  assert.match(qam, /Useful with the Core theme/);
});
