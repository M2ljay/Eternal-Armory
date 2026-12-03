// Armory 1.3.1: a SteamGridDB answer that is not JSON (an outage page, Cloudflare, a 5xx) is one plain sentence with
// what to do, never a parse error (src/utils/sgdbResponse.ts, used by useSGDB.tsx and the automatic artwork batch).
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ts = require('../tools/typescript.cjs');
const root = path.join(__dirname, '..');
const compile = file => ts.transpileModule(fs.readFileSync(path.join(root, 'src', file), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
const sgdb = {}; vm.runInNewContext(compile('utils/sgdbResponse.ts'), { exports: sgdb });

const headers = map => ({ get: name => map[name.toLowerCase()] ?? null });
const html = '<!DOCTYPE html><html><head><title>502 Bad Gateway</title></head><body>cloudflare</body></html>';
const answer = (status, type, body) => ({
  status, ok: status < 400, headers: type === undefined ? undefined : headers({ 'content-type': type }),
  json: async () => JSON.parse(body), text: async () => body,
});
const RAW = /could not be read|Unexpected token|JSON|SyntaxError|<!DOCTYPE|cloudflare|\b\d{3}\b/i;

test('the status is read before the body: a rejected key, a busy server, a failing server', async () => {
  for (const [status, problem] of [[401, 'PA_ERROR_SGDB_KEY_REJECTED'], [403, 'PA_ERROR_SGDB_KEY_REJECTED'], [429, 'PA_ERROR_SGDB_BUSY'], [500, 'PA_ERROR_SGDB_NO_ANSWER'], [502, 'PA_ERROR_SGDB_NO_ANSWER'], [503, 'PA_ERROR_SGDB_NO_ANSWER']]) {
    let parsed = false;
    const res = { ...answer(status, 'text/html', html), json: async () => { parsed = true; return JSON.parse(html); } };
    const read = await sgdb.readSgdbBody(res);
    assert.equal(read.ok, false); assert.equal(read.problem, problem, String(status));
    assert.equal(parsed, false, `${status}: the body is not parsed`);
  }
  assert.equal(sgdb.sgdbStatusProblem(404), undefined, "404 stays the callers' 'game not found'");
  assert.equal(sgdb.sgdbStatusProblem(200), undefined);
});

test('a body that is not JSON is "SteamGridDB didn\'t answer", whatever the status', async () => {
  const byType = await sgdb.readSgdbBody(answer(200, 'text/html; charset=utf-8', html));
  assert.deepEqual([byType.ok, byType.problem], [false, 'PA_ERROR_SGDB_NO_ANSWER']);
  // A JSON content type with an HTML body, and no content type at all: the parse failure is caught, never thrown.
  for (const res of [answer(200, 'application/json', html), answer(200, undefined, html), { status: 200, text: async () => html }, { status: 200, body: html }]) {
    const read = await sgdb.readSgdbBody(res);
    assert.deepEqual([read.ok, read.problem], [false, 'PA_ERROR_SGDB_NO_ANSWER']);
    assert.match(read.detail, /status 200/, 'the detail is for the log');
  }
  const none = await sgdb.readSgdbBody(undefined);
  assert.deepEqual([none.ok, none.problem], [false, 'PA_ERROR_SGDB_NO_ANSWER']);
});

test('a JSON answer is read as before (Headers objects, plain header objects, no headers, +json)', async () => {
  const body = JSON.stringify({ success: true, data: [1, 2] });
  for (const res of [answer(200, 'application/json', body), answer(200, 'application/vnd.api+json', body), answer(200, undefined, body),
    { status: 200, headers: { 'Content-Type': 'application/json' }, text: async () => body }, { status: 200, data: { success: true, data: [1, 2] } }]) {
    const read = await sgdb.readSgdbBody(res);
    assert.equal(read.ok, true); assert.equal(JSON.stringify(read.body.data), '[1,2]');
  }
  const notFound = await sgdb.readSgdbBody(answer(404, 'application/json', JSON.stringify({ success: false, errors: ['Game not found'] })));
  assert.equal(notFound.ok, true, 'a JSON 404 still reaches the caller');
  assert.equal(sgdb.sgdbHeader({ headers: { 'CONTENT-TYPE': 'text/html' } }, 'content-type'), 'text/html');
  assert.equal(sgdb.sgdbHeader({ headers: { get() { throw Error('x'); } } }, 'content-type'), '');
});

test('the sentences are plain, say what to do, and are translated in every language', () => {
  const text = sgdb.SGDB_PROBLEM_TEXT;
  assert.equal(text.PA_ERROR_SGDB_NO_ANSWER, "SteamGridDB didn't answer. Check your key in Armory's settings, or try again later.");
  assert.match(text.PA_ERROR_SGDB_KEY_REJECTED, /Armory's settings\.$/);
  assert.match(text.PA_ERROR_SGDB_BUSY, /Try again in a minute\.$/);
  for (const value of Object.values(text)) assert.doesNotMatch(value, RAW);
  const dir = path.join(root, 'src/i18n');
  for (const file of fs.readdirSync(dir).filter(name => name.endsWith('.json'))) {
    const table = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const key of Object.keys(text)) {
      assert.equal(typeof table[key], 'string', `${file}: ${key}`);
      assert.match(table[key], /SteamGridDB/, `${file}: ${key} names SteamGridDB`);
      assert.doesNotMatch(table[key], RAW, `${file}: ${key}`);
    }
    assert.equal(table.PA_ERROR_SGDB_UNREADABLE, undefined, `${file}: the old raw sentence is gone`);
  }
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'strings.json'), 'utf8')).PA_ERROR_SGDB_NO_ANSWER, text.PA_ERROR_SGDB_NO_ANSWER);
  const i18n = fs.readFileSync(path.join(root, 'src/utils/i18n.ts'), 'utf8');
  for (const [key, value] of Object.entries(text)) assert.ok(i18n.includes(`${key}: ${JSON.stringify(value).replace(/^"(.*)"$/, value.includes("'") ? '"$1"' : "'$1'")}`), `i18n.ts fallback for ${key}`);
});

test('both SteamGridDB callers go through the reader; neither parses a body itself', () => {
  const hook = fs.readFileSync(path.join(root, 'src/hooks/useSGDB.tsx'), 'utf8');
  const request = hook.slice(hook.indexOf('const apiRequest = useCallback'), hook.indexOf('const getImageAsB64'));
  assert.match(request, /const read = await readSgdbBody\(res\);/);
  assert.match(request, /new Error\(t\(read\.problem, SGDB_PROBLEM_TEXT\[read\.problem\]\)\)/);
  assert.doesNotMatch(request, /await res\.json\(|JSON\.parse\(|PA_ERROR_SGDB_UNREADABLE/);
  const batch = fs.readFileSync(path.join(root, 'src/utils/zazamastroBatch.ts'), 'utf8');
  const api = batch.slice(batch.indexOf('const apiRequest = async'), batch.indexOf('const getApiParams'));
  assert.match(api, /readSgdbBody\(response\)/); assert.match(api, /throw new Error\(read\.problem\)/);
  assert.doesNotMatch(api, /response\.json\(/);
});
