'use strict';
/**
 * Batch 419: the T1 roster Google Sheet is the one place T1 agents are managed (the T1 Desk automations read it too).
 * Expert reads it, read only, to decide whose tickets get Desk drafts.
 *
 * Tab "Roster", rows 2 to 80: A agent name, B Desk agent ID, N Status (Active / Inactive), O Role, P General tickets (Yes / No), U Share weight (optional),
 * R Expert drafts (Yes / No), S Adit email.
 *  - group(): who gets Expert drafts = Status Active and Expert drafts Yes, matched on the Desk agent ID.
 *  - Cached 10 minutes. If the sheet cannot be read, or no row is Active, callers fall back to the old pilot list
 *    (Settings > Desk drafts, else EXPERT_PILOT_OWNERS), and the fallback is logged.
 *  - Reads are read-only. The one write is setWeight (Batch 474): a single Share weight cell, from the Next agent panel.
 */
const SHEET_ID = () => process.env.T1_ROSTER_SHEET_ID || '1kuXMa3xs8HShjKlodxeqjyeCS8hI27zT6F-D31EeUA0';
const RANGE = () => process.env.T1_ROSTER_RANGE || "'Roster'!A2:U80"; // Batch 469: P General tickets and U Share weight are read too (read only)
const TTL = 10 * 60 * 1000;
let _cache = null, _loading = null, _deps = {}, _lastLog = '';
function setDeps(d) { _deps = Object.assign({}, _deps, d || {}); _cache = null; }
function serviceEmail() { try { return JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY || '{}').client_email || null; } catch (e) { return null; } }

async function readValues() {
  if (_deps.readValues) return _deps.readValues();
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_KEY) throw new Error('GOOGLE_SERVICE_ACCOUNT_KEY is not set');
  const { google } = require('googleapis');
  const auth = new google.auth.GoogleAuth({ credentials: JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY), scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const r = await google.sheets({ version: 'v4', auth }).spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGE(), valueRenderOption: 'FORMATTED_VALUE' });
  return (r && r.data && r.data.values) || [];
}

const cell = (row, i) => String((row && row[i]) == null ? '' : row[i]).trim();
/** rows of cells (A..S) -> [{ name, deskId, active, role, expert, email }] (rows without a Desk agent ID are left out) */
function parse(values) {
  const out = [];
  for (const row of values || []) {
    const deskId = cell(row, 1).replace(/\D/g, '');
    if (!deskId) continue;
    out.push({ name: cell(row, 0), deskId, active: /^active$/i.test(cell(row, 13)), role: cell(row, 14),
      expert: /^y(es)?$/i.test(cell(row, 17)), email: cell(row, 18).toLowerCase(),
      general: !/^n(o)?$/i.test(cell(row, 15)), // column P General tickets: only an explicit No takes the agent out of the round robin
      weight: (() => { const w = parseFloat(cell(row, 20)); return Number.isFinite(w) && w >= 0 ? w : 1; })() }); // column U Share weight, blank means 1
  }
  return out;
}

function logOnce(msg) { if (msg !== _lastLog) { _lastLog = msg; console.log('👥 T1 roster:', msg); } }

/** The roster, cached 10 minutes: { ok, at, rows, error } */
async function load({ force = false } = {}) {
  if (!force && _cache && Date.now() - _cache.t < TTL) return _cache.v;
  if (_loading) return _loading;
  _loading = (async () => {
    let v;
    try { const rows = parse(await readValues()); v = { ok: true, at: new Date().toISOString(), rows, error: null }; }
    catch (e) { v = { ok: false, at: new Date().toISOString(), rows: [], error: String(e.message || e).slice(0, 200) }; }
    _cache = { t: Date.now(), v };
    return v;
  })().finally(() => { _loading = null; });
  return _loading;
}

/**
 * Who gets Expert drafts.
 * { source: 'sheet', ids: Set (Active + Yes), onSheet: Set (every Desk ID on the sheet), active: Set, names: Map id -> name }
 * or, when the sheet cannot be used, { source: 'fallback', reason, ids: Set(fallback list), onSheet: null, names }.
 */
async function group({ fallback = [] } = {}) {
  const r = await load();
  const names = new Map(r.rows.map((x) => [x.deskId, x.name]));
  const active = r.rows.filter((x) => x.active);
  if (!r.ok || !active.length) {
    const reason = !r.ok ? 'sheet could not be read (' + r.error + ')' : 'no Active row on the sheet';
    logOnce('using EXPERT_PILOT_OWNERS / Settings pilot list, because the ' + reason);
    return { source: 'fallback', reason, ids: new Set((fallback || []).map(String)), onSheet: null, active: null, names, at: r.at };
  }
  logOnce('using the sheet: ' + active.filter((x) => x.expert).length + ' with Expert drafts, ' + active.length + ' Active');
  return { source: 'sheet', ids: new Set(active.filter((x) => x.expert).map((x) => x.deskId)), onSheet: new Set(r.rows.map((x) => x.deskId)),
    active: new Set(active.map((x) => x.deskId)), names, at: r.at };
}

/** Active T1 agents from the sheet as [{id, name}], or null when the sheet is not usable. */
async function activeAgents() {
  const r = await load();
  const a = r.rows.filter((x) => x.active);
  return r.ok && a.length ? a.map((x) => ({ id: x.deskId, name: x.name })) : null;
}
async function nameOf(deskId) { const r = await load(); const x = r.rows.find((y) => y.deskId === String(deskId)); return x ? x.name : null; }

// ── TechOB tickets are not T1 ─────────────────────────────────────────────
const TECHOB_TEAM = /tech\s*ob\s*pod/i;
/** Why a ticket is TechOB work and must not be drafted, or '' when it is fine. techob-to-support sends it back to T1. */
function techobReason({ tags = [], teamName = '' } = {}) {
  const t = (tags || []).map((x) => String((x && x.name) || x || '').trim().toLowerCase()).filter(Boolean);
  if (t.includes('techob-to-support')) return '';
  const hit = t.find((x) => x.startsWith('techob-'));
  if (hit) return 'TechOB ticket (tag ' + hit + ')';
  if (TECHOB_TEAM.test(String(teamName || ''))) return 'TechOB ticket (team ' + teamName + ')';
  return '';
}

// Batch 474: the Next agent panel sets an agent's Share weight (column U) in the sheet. Only that one cell is written.
// Reads keep the read-only scope; this uses its own client. The sheet must be shared with the service account as Editor.
const WEIGHT_COL = 'U';
async function setWeight(deskId, weight) {
  const id = String(deskId || '').replace(/\D/g, '');
  const w = weight === '' || weight == null ? null : Number(weight);
  if (!id) throw Object.assign(new Error('No agent given'), { status: 400 });
  if (w !== null && !(Number.isFinite(w) && w >= 0.05 && w <= 3)) throw Object.assign(new Error('The share must be between 5% and 300%'), { status: 400 });
  if (_deps.writeCell) return _deps.writeCell(id, w);
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_KEY) throw Object.assign(new Error('GOOGLE_SERVICE_ACCOUNT_KEY is not set'), { status: 503 });
  const { google } = require('googleapis');
  const auth = new google.auth.GoogleAuth({ credentials: JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY), scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const sheets = google.sheets({ version: 'v4', auth });
  const tab = (RANGE().match(/^'?([^'!]+)'?!/) || [])[1] || 'Roster', first = Number((RANGE().match(/!\D*(\d+)/) || [])[1]) || 2;
  const ids = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: `'${tab}'!B${first}:B200`, valueRenderOption: 'FORMATTED_VALUE' })).data.values || [];
  const idx = ids.findIndex((r) => String((r && r[0]) || '').replace(/\D/g, '') === id);
  if (idx < 0) throw Object.assign(new Error('That agent is not on the roster sheet'), { status: 404 });
  const row = first + idx;
  try {
    await sheets.spreadsheets.values.update({ spreadsheetId: SHEET_ID(), range: `'${tab}'!${WEIGHT_COL}${row}`, valueInputOption: 'RAW', requestBody: { values: [[w === null ? '' : w]] } });
  } catch (e) {
    const code = e && (e.code || (e.response && e.response.status));
    if (code === 403) throw Object.assign(new Error('The roster sheet is not shared with ' + (serviceEmail() || 'the service account') + ' as Editor'), { status: 403 });
    throw e;
  }
  _cache = null;
  return { row, weight: w === null ? 1 : w };
}

async function status() {
  const r = await load();
  return { sheetId: SHEET_ID(), range: RANGE(), serviceAccount: serviceEmail(), ok: r.ok, at: r.at, error: r.error,
    rows: r.rows.length, active: r.rows.filter((x) => x.active).length,
    expert: r.rows.filter((x) => x.active && x.expert).map((x) => ({ id: x.deskId, name: x.name })) };
}

module.exports = { setWeight, load, group, activeAgents, nameOf, techobReason, status, setDeps, _parse: parse, serviceEmail };
