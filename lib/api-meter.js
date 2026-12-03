'use strict';
/**
 * Batch 453: counts every call this tool makes to Zoho (Desk, CRM, Analytics, SalesIQ), by API, route and the part of
 * the tool that made it, so API credit use can be seen and cut where it is high (Settings > Storage shows it, and
 * /api/admin/api-meter returns it). Installed once at start-up around fetch; it never changes a request.
 * Counts are kept per day in memory and written to the database every 10 minutes (table api_meter, 14 days kept).
 */
let _db = null;
const { AsyncLocalStorage } = require('async_hooks');
const _als = new AsyncLocalStorage(); // Batch 454: the caller, noted when a shared helper is entered (before its awaits)
const counts = new Map(); // key day|api|route|caller -> n
const run = (sql, p = []) => new Promise((res, rej) => _db.run(sql, p, (e) => e ? rej(e) : res()));
const all = (sql, p = []) => new Promise((res, rej) => _db.all(sql, p, (e, r) => e ? rej(e) : res(r || [])));
const ctDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });

function apiOf(url) {
  const u = String(url || '');
  if (/desk\.zoho\.|\/desk\/v\d|deskapi/i.test(u)) return 'desk';
  if (/zohoapis\.[a-z.]+\/crm|\/crm\/v\d/i.test(u)) return 'crm';
  if (/analyticsapi\.zoho|analytics\.zoho/i.test(u)) return 'analytics';
  if (/salesiq\.zoho/i.test(u)) return 'salesiq';
  if (/accounts\.zoho\.[a-z.]+\/oauth/i.test(u)) return 'oauth';
  return null;
}
function routeOf(url) {
  let p = String(url || '').replace(/^https?:\/\/[^/]+/, '').split('?')[0];
  p = p.replace(/\/api\/v\d+/, '').replace(/\/crm\/v\d+/, '').replace(/\/\d{5,}/g, '/:id').replace(/\/[0-9a-f]{20,}/gi, '/:id');
  return p.slice(0, 80) || '/';
}
const SKIP = /api-meter|desk-service|analytics-service|crm-qa|node:|node_modules|internal\//;
function callerOf() {
  const lines = String(new Error().stack || '').split('\n').slice(2);
  for (const l of lines) {
    const m = l.match(/\(?([^()\s]+\.js):(\d+):\d+\)?\s*$/);
    if (!m || SKIP.test(m[1])) continue;
    const f = m[1].replace(/^.*\/(lib\/)?/, (x, lib) => lib ? 'lib/' : '');
    return f === 'server.js' ? 'server.js:' + m[2] : f;
  }
  // a shared helper made the call: name the helper
  const h = lines.map((l) => (l.match(/(desk-service|analytics-service|crm-qa)\.js/) || [])[1]).find(Boolean);
  return h ? 'lib/' + h + '.js' : 'unknown';
}
function record(url) {
  const api = apiOf(url); if (!api) return;
  const k = [ctDay(), api, routeOf(url), _als.getStore() || callerOf()].join('|');
  counts.set(k, (counts.get(k) || 0) + 1);
}
let _installed = false;
function install() {
  if (_installed || typeof globalThis.fetch !== 'function') return;
  const orig = globalThis.fetch;
  globalThis.fetch = function (input, init) { try { record(typeof input === 'string' ? input : (input && input.url) || ''); } catch (e) { /* never block a call */ } return orig.call(this, input, init); };
  _installed = true;
}
async function initSchema(db) {
  _db = db;
  await run(`CREATE TABLE IF NOT EXISTS api_meter (day TEXT, api TEXT, route TEXT, caller TEXT, n INTEGER, PRIMARY KEY (day, api, route, caller))`);
}
async function flush() {
  if (!_db || !counts.size) return 0;
  const rows = [...counts.entries()]; counts.clear();
  for (const [k, n] of rows) {
    const [day, api, route, caller] = k.split('|');
    await run(`INSERT INTO api_meter (day, api, route, caller, n) VALUES (?,?,?,?,?) ON CONFLICT(day, api, route, caller) DO UPDATE SET n = n + excluded.n`, [day, api, route, caller, n]).catch(() => counts.set(k, (counts.get(k) || 0) + n));
  }
  await run(`DELETE FROM api_meter WHERE day < ?`, [new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10)]).catch(() => {});
  return rows.length;
}
/** Totals for a day (default today, CT): by API, by caller and the top routes. */
async function report({ day } = {}) {
  await flush().catch(() => {});
  const d = day || ctDay();
  const rows = _db ? await all(`SELECT api, route, caller, n FROM api_meter WHERE day = ? ORDER BY n DESC`, [d]) : [];
  const sum = (key) => { const m = {}; for (const r of rows) m[r[key]] = (m[r[key]] || 0) + r.n; return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ [key]: k, n })); };
  const byCaller = {}; for (const r of rows) { const k = r.api + ' | ' + r.caller; byCaller[k] = (byCaller[k] || 0) + r.n; }
  return { day: d, total: rows.reduce((s, r) => s + r.n, 0), byApi: sum('api'), byCaller: Object.entries(byCaller).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, n]) => ({ caller: k, n })), topRoutes: rows.slice(0, 30) };
}
/** Shared helpers (desk-service) wrap their work in this, so a call is put down to the code that asked for it. */
function withCaller(fn) { if (_als.getStore()) return fn(); let c = 'unknown'; try { c = callerOf(); } catch (e) { /* unknown */ } return _als.run(c, fn); }
module.exports = { withCaller, install, initSchema, flush, report, _apiOf: apiOf, _routeOf: routeOf, _record: record, _counts: counts };
