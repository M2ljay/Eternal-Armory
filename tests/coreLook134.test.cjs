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

// The focus and colour checks of 1.3.4 moved to tests/coreLook135.test.cjs: 1.3.5 follows Core's 3.4.15 rules (short
// line for compact things, no gunmetal boxes), which replace 1.3.4's line form on buttons and its gunmetal cards.
test('the focus standard copy still carries the grey fill and crimson of Core', () => {
  assert.equal(focus.CORE_FOCUS.fill, '#4B545D');
  assert.equal(focus.CORE_FOCUS.bar, '#E0314A');
  const row = focus.focusCssText('row'), under = focus.focusCssText('under');
  assert.match(row, /background-size:100% 100%, 100% 100%, 3px calc\(100% - 19px\)/);
  assert.match(under, /background-size:100% 100%, 100% 100%, calc\(100% - 23px\) 3px/);
});
