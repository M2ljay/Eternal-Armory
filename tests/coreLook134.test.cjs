// Armory 1.3.4 (Core's 3.4.11 tour 50): no header card repeating the panel title, Get key / Save icons on the words'
// line, and Core's colours and one focus standard (src/utils/coreFocus.ts, a copy of Core's) on the Quick Access page.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ts = require('../tools/typescript.cjs');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'src', file), 'utf8');
const compile = file => ts.transpileModule(read(file),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
const focus = {}; vm.runInNewContext(compile('utils/coreFocus.ts'), { exports: focus });
const qam = read('components/qam-contents/QuickAccessSettings.tsx');

test('the page starts with its first section: no Armory header card under the Armory title', () => {
  assert.doesNotMatch(qam, /pa-intro|data-core-header|PA_TAGLINE/);
  const body = qam.slice(qam.indexOf('<div className="pa-qam">'));
  assert.ok(body.indexOf('<div className="pa-heading">SteamGridDB</div>') < body.indexOf('<div className="pa-key">'));
  assert.ok(body.indexOf('<div className="pa-heading">SteamGridDB</div>') - body.indexOf('<div className="pa-qam">') < 80, 'SteamGridDB comes first');
});

test('Get key and Save: the icon and the word share one centred line', () => {
  assert.match(qam, /<span className="pa-button-label"><FaExternalLinkAlt aria-hidden="true" \/><span>\{t\('PA_GET_KEY'/);
  assert.match(qam, /<span className="pa-button-label"><FaKey aria-hidden="true" \/><span>\{savingApiKey/);
  assert.match(qam, /'\.pa-button-label\{display:inline-flex;align-items:center;justify-content:center;gap:8px;line-height:1\.2\}'/);
  assert.match(qam, /'\.pa-button-label>svg\{flex:none;display:block;width:1em;height:1em;/);
});

test("Core's focus standard: rows the bar, buttons and fields the line, crimson buttons a white line", () => {
  assert.equal(focus.CORE_FOCUS.fill, '#4B545D');
  assert.equal(focus.CORE_FOCUS.bar, '#E0314A');
  const row = focus.focusCssText('row'), under = focus.focusCssText('under');
  assert.match(row, /background-color:#4B545D/); assert.match(row, /background-size:100% 100%, 100% 100%, 3px calc\(100% - 19px\)/);
  assert.match(under, /background-size:100% 100%, 100% 100%, calc\(100% - 23px\) 3px/);
  for (const selector of ['.pa-card', '.pa-source-name', '.pa-glow']) assert.ok(qam.includes(`\${QAM} ${selector}\${FOCUSED}{\${ROW}}`), `${selector}: row`);
  for (const selector of ['.pa-secret-focus', '.pa-key-actions button', '.pa-source-move', '.pa-panel-actions button']) assert.ok(qam.includes(`\${QAM} ${selector}\${FOCUSED}{\${UNDER}}`), `${selector}: line`);
  assert.match(qam, /\.pa-danger\$\{FOCUSED\}\{\$\{PRIMARY\}\}/);
  assert.match(qam, /const PRIMARY = focusCssText\('under', \{ fill: C\.crimson, bar: C\.white, important: true \}\);/);
});

test('Core colours only: no amber, no pink, no white focus outline; cards 10 px, buttons 9 px; text at least 12 px', () => {
  const css = qam.slice(qam.indexOf('export const ARMORY_QAM_CSS'), qam.indexOf('const QuickAccessSettings'));
  assert.doesNotMatch(qam, /#f2b526|#f6b928|#ff9a9a|#c62828|#FF567D/i);
  assert.doesNotMatch(css, /inset 0 0 0 2px/);
  assert.match(css, /border-radius:9px!important/);
  assert.match(css, /\.pa-panel\{[^`]*border-radius:10px/);
  for (const [, size] of css.matchAll(/font-size:(\d+)px/g)) assert.ok(Number(size) >= 12, `font-size ${size}px`);
});
