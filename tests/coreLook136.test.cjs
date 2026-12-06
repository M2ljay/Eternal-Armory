// Armory 1.3.6 (owner decision for Core's three plugins): primary buttons (Download and apply, Apply filters) are
// gunmetal at rest, the same resting look as the other buttons, with no crimson fill; focused, they turn crimson
// (#E0314A) and show the short white line (28 x 3 px, centred, 4 px up from the bottom, inside the button). No
// gradient and no outer ring. Restore Steam artwork in Quick Access takes the same focus.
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
const S = page.PAGE_SCOPE;
const HOVER = ':is(:focus,.gpfocus,:hover)';
const PRIMARIES = ['.pa-details-apply', '.pa-filters-footer .pa-filters-apply'];
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A selector list split at its top-level commas (the page scope's :is() has commas of its own).
const splitList = list => {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '(') depth++;
    else if (list[i] === ')') depth--;
    else if (list[i] === ',' && depth === 0) { out.push(list.slice(start, i)); start = i + 1; }
  }
  return [...out, list.slice(start)];
};
// Every rule in a CSS string whose selector list contains `selector` exactly.
const rulesFor = (css, selector) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
  .filter(([, selectors]) => splitList(selectors).includes(selector)).map(([, , body]) => body.replace(/ !important/g, '!important'));

test('the primary focus: flat crimson, a solid white line 28 x 3 px, centred, 4 px up; no gradient, no ring', () => {
  assert.deepEqual({ ...focus.CORE_PRIMARY.short }, { widthPx: 28, heightPx: 3, bottomPx: 4 });
  assert.equal(focus.CORE_PRIMARY.fill, palette.CORE.crimson);
  assert.equal(focus.CORE_PRIMARY.fill, '#E0314A');
  const rule = focus.focusPrimaryRule('.x');
  const [button, line] = [rulesFor(rule, '.x').join(';'), rulesFor(rule, '.x::after').join(';')];
  assert.match(button, /background-color:#E0314A/);
  assert.match(button, /background-image:none/);
  assert.match(button, /box-shadow:none/);
  assert.match(button, /outline:none/);
  assert.match(line, /content:"";position:absolute;left:50%;bottom:4px;width:28px;height:3px;margin-left:-14px;border-radius:3px;background:#FFFFFF/);
  assert.doesNotMatch(rule, /gradient/);
  assert.doesNotMatch(rule, /0 0 0 \d/);
  const rest = focus.primaryRestRule('.x');
  assert.match(rest, /^\.x\{position:relative\}\.x::after\{content:none\}$/);
});

test('the game page: Download and apply and Apply filters rest like the other buttons, crimson only on focus', () => {
  const css = page.ARMORY_PAGE_CSS;
  for (const primary of PRIMARIES) {
    const atRest = rulesFor(css, `${S} ${primary}`).join(';');
    assert.doesNotMatch(atRest, /#E0314A/i, `${primary}: no crimson at rest`);
    assert.match(atRest, /position:relative!important/, `${primary}: positioned for its line`);
    const focused = rulesFor(css, `${S} ${primary}${HOVER}`).join(';');
    assert.match(focused, /background-color:#E0314A!important/, `${primary}: crimson on focus`);
    assert.match(focused, /background-image:none!important/, `${primary}: no gradient on focus`);
    const line = rulesFor(css, `${S} ${primary}${HOVER}::after`).join(';');
    assert.match(line, /bottom:4px!important;width:28px!important;height:3px!important/, `${primary}: the short white line`);
    assert.match(line, /background:#FFFFFF!important/);
  }
  // Both are covered by the ordinary button look at rest (transparent, platinum label).
  assert.match(css, new RegExp(`${escape(`${S} .pa-details-apply`)}\\{background:transparent!important`));
  assert.ok(css.includes(`${S} .pa-filters-footer button{`) || css.includes(`${S} .pa-filters-footer button,`));
  assert.doesNotMatch(css, /\{background:#E0314A/i, 'no crimson resting fill anywhere on the page');
});

test('the sources: no crimson resting rule for a primary, and the comments say the 1.3.6 rule', () => {
  const pageSource = read('utils/armoryPageCss.ts');
  assert.doesNotMatch(pageSource, /PRIMARY_REST/);
  assert.match(pageSource, /focusPrimaryRule\(PRIMARY_FORM\.map/);
  assert.match(pageSource, /\/\/ no plate\. The two primary actions \(Download and apply, Apply filters\), 1\.3\.6: gunmetal at rest like every other\r?\n/);
  const qam = read('components/qam-contents/QuickAccessSettings.tsx');
  assert.match(qam, /primaryRestRule\(`\$\{QAM\} \.pa-danger`, \{ important: true \}\),\r?\n\s*focusPrimaryRule\(`\$\{QAM\} \.pa-danger\$\{FOCUSED\}`, \{ important: true \}\),/);
  assert.doesNotMatch(qam, /const PRIMARY = /);
});

test('the version (1.3.7) is the same everywhere it is written', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const v = pkg.version;
  assert.equal(v, '1.3.7');
  const esc = v.replace(/\./g, '\\.');
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, '.playhub-release.json'), 'utf8')).version, v);
  assert.match(read('utils/build.ts'), new RegExp(`ARTWORKS_BUILD = '${esc}'`));
  assert.match(fs.readFileSync(path.join(root, 'main.py'), 'utf8'), new RegExp(`PLUGIN_USER_AGENT = 'Eternal-Armory/${esc}'`));
  assert.match(fs.readFileSync(path.join(root, 'provider_search.py'), 'utf8'), new RegExp(` Eternal-Armory/${esc}'`));
  assert.match(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'), new RegExp(`^${esc}\\r?\\n`));
});

test("the starfield: Core's generator verbatim (body equal to Core's copy), drawn at devicePixelRatio", () => {
  const copy = read('utils/coreStarfield.ts');
  assert.match(copy, /^\/\/ Copied verbatim from Core/);
  assert.match(copy, /export function createStarfield\(count = STARFIELD_MAX_COUNT, profile: StarfieldProfile = "ui"\): Starfield \{\r?\n/);
  const core = path.join(root, '..', 'm4-identity', 'Source', 'GamingModeDeckyPlugin', 'src', 'coreStarfield.ts');
  if (fs.existsSync(core)) {
    const body = text => text.replace(/\r\n/g, '\n').slice(text.replace(/\r\n/g, '\n').indexOf('// Eternal Core'));
    assert.equal(body(copy), body(fs.readFileSync(core, 'utf8')), "Armory's copy matches Core's generator");
  }
  const stars = read('components/CoreStars.tsx');
  assert.match(stars, /const ratio = Math\.max\(1, Number\(view\.devicePixelRatio\) \|\| 1\);\r?\n/);
  assert.match(stars, /element\.width = pixelWidth;/);
  assert.match(stars, /context\.setTransform\(pixelWidth \/ width, 0, 0, pixelHeight \/ height, 0, 0\);\r?\n\s*field\.draw\(context, width, height\);/);
  assert.doesNotMatch(stars, /background-image|url\(|repeat/, 'no tiled or upscaled image');
});
