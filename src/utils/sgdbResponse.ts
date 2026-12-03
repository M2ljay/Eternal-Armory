// Armory 1.3.1: reading a SteamGridDB answer before trusting it. SteamGridDB sometimes answers with a body that is
// not JSON (an HTML error page during an outage, Cloudflare, a 5xx); parsing it blindly put the parse failure in a
// toast ("The SteamGridDB response could not be read."). The status and the content type are checked first, and
// every way an answer can be unusable becomes one plain sentence with something to do. The technical detail (status,
// content type, parse message) goes to Armory's log only, never to the screen.
// Pure: no imports, so the regression tests load it on its own.

export type SgdbProblem = 'PA_ERROR_SGDB_KEY_REJECTED' | 'PA_ERROR_SGDB_BUSY' | 'PA_ERROR_SGDB_NO_ANSWER';

// English text for each problem (the translations live in src/i18n/*.json under the same keys).
export const SGDB_PROBLEM_TEXT: Record<SgdbProblem, string> = {
  PA_ERROR_SGDB_KEY_REJECTED: "SteamGridDB didn't accept your key. Check your key in Armory's settings.",
  PA_ERROR_SGDB_BUSY: 'SteamGridDB is busy right now. Try again in a minute.',
  PA_ERROR_SGDB_NO_ANSWER: "SteamGridDB didn't answer. Check your key in Armory's settings, or try again later.",
};

export type SgdbRead =
  | { ok: true; body: any }
  | { ok: false; problem: SgdbProblem; detail: string };

// A response header, whether the transport hands back a Fetch Headers object or a plain object.
export function sgdbHeader(res: any, name: string): string {
  const headers = res?.headers;
  if (!headers) return '';
  try {
    if (typeof headers.get === 'function') return String(headers.get(name) ?? '');
    const key = Object.keys(headers).find(candidate => candidate.toLowerCase() === name.toLowerCase());
    return key ? String(headers[key] ?? '') : '';
  } catch {
    return '';
  }
}

// What an HTTP status alone says, before the body is read. 404 is not a problem here: SteamGridDB answers "Game not
// found" as JSON with a 404, and callers treat a 404 as "nothing for this game".
export function sgdbStatusProblem(status: unknown): SgdbProblem | undefined {
  const code = Number(status);
  if (!Number.isFinite(code)) return undefined;
  if (code === 401 || code === 403) return 'PA_ERROR_SGDB_KEY_REJECTED';
  if (code === 429) return 'PA_ERROR_SGDB_BUSY';
  if (code >= 500 && code < 600) return 'PA_ERROR_SGDB_NO_ANSWER';
  return undefined;
}

// A content type that can hold JSON. An absent one is not held against the answer: the body is tried.
export function isJsonContentType(type: string): boolean {
  const value = type.trim().toLowerCase();
  if (!value) return true;
  const mime = value.split(';')[0].trim();
  return mime === 'application/json' || mime.endsWith('+json') || mime === 'text/json';
}

// Reads a SteamGridDB answer: the status first, then the content type, then the body as JSON. Never throws.
export async function readSgdbBody(res: any): Promise<SgdbRead> {
  if (!res) return { ok: false, problem: 'PA_ERROR_SGDB_NO_ANSWER', detail: 'no response' };
  const status = Number(res.status);
  const byStatus = sgdbStatusProblem(status);
  if (byStatus) return { ok: false, problem: byStatus, detail: `status ${status}` };
  const type = sgdbHeader(res, 'content-type');
  if (!isJsonContentType(type)) {
    return { ok: false, problem: 'PA_ERROR_SGDB_NO_ANSWER', detail: `status ${status}, content type ${type}` };
  }
  try {
    if (typeof res.json === 'function') return { ok: true, body: await res.json() };
    const body = typeof res.text === 'function' ? await res.text() : res.body ?? res.data;
    return { ok: true, body: typeof body === 'string' ? JSON.parse(body) : body };
  } catch (error: any) {
    return { ok: false, problem: 'PA_ERROR_SGDB_NO_ANSWER', detail: `status ${status}, content type ${type || 'none'}: ${String(error?.message ?? error)}` };
  }
}
