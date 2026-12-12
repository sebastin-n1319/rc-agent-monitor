const RC = require('@ringcentral/sdk').SDK;
const { EventEmitter } = require('events');
const { insertPresenceEvent, replaceCallLogsRange, getMonitoredAgents: dbMonitoredAgents, updateAgentRcId, countCallLogsForAgentSince } = require('./database');
const WSX = require('./lib/ws-context'); // Batch 360: T1 CS / Adit Pay workspace of the request
// Batch 360: RingCentral polling, presence snapshots and webhooks always cover every agent of both workspaces, even when
// a page request starts them; only the T1 queue summary below narrows to T1 agents on purpose.
const getMonitoredAgents = () => WSX.unscoped(() => dbMonitoredAgents());
const t1Agents = async () => (await getMonitoredAgents()).filter((a) => String(a.workspace || 't1') !== 'aditpay');
require('dotenv').config();

const rcsdk = new RC({
  server: process.env.RC_SERVER_URL,
  clientId: process.env.RC_CLIENT_ID,
  clientSecret: process.env.RC_CLIENT_SECRET
});
const platform = rcsdk.platform();
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Global RC API rate-limit gate ─────────────────────────────────────────────
// RC Heavy tier: 40 req/min shared budget across ALL endpoints.
// When ANY call gets a 429/CMN-301, we set a global pause so presence sync,
// call-log sync, and the missed-call poll stop competing and let the budget recover.
let _rcRateLimitedUntil = 0;     // epoch ms, wall clock time to resume API calls
const RC_GLOBAL_PAUSE_MS = 65000; // 65 s → budget fully replenishes in 60 s; +5 s buffer
// ─────────────────────────────────────────────────────────────────────────────

const LIVE_STATUS_TTL_MS = Number(process.env.LIVE_STATUS_TTL_MS || 60000);
const QUEUE_STATUS_TTL_MS = Number(process.env.QUEUE_STATUS_TTL_MS || 5000);
const FALLBACK_SYNC_MS = Number(process.env.FALLBACK_SYNC_MS || 120000); // 2-min default; webhooks handle real-time updates
const SUBSCRIPTION_RENEW_BEFORE_MS = 5 * 60 * 1000;
const WEBHOOK_RETRY_MS = Number(process.env.WEBHOOK_RETRY_MS || 30000);
const DASHBOARD_SUMMARY_TTL_MS = Number(process.env.DASHBOARD_SUMMARY_TTL_MS || 90000);
const CALL_LOG_SYNC_MIN_INTERVAL_MS = Number(process.env.CALL_LOG_SYNC_MIN_INTERVAL_MS || 600000);

let customerServiceQueueId = null;
let customerServiceQueueName = 'Customer Service';
let lastQueueStatuses = {};
let lastQueueStatusAt = 0;
let lastLiveStatusSnapshot = {};
let lastLiveStatusAt = 0;
let presenceSyncPromise = null;
let subscriptionInfo = null;
let subscriptionRenewTimer = null;
let subscriptionRetryTimer = null;
let lastQueueDashboardSummary = null;
let lastQueueDashboardAt = 0;
let callLogSyncPromise = null;
let lastCallLogSyncAt = 0;
let lastSuccessfulCallLogSyncAt = 0;

// PERF-2: Prune stale in-memory maps every 6 hours to prevent unbounded growth
// lastLiveStatusSnapshot and lastQueueStatuses are keyed by agent rc_id / queue id
// and grow with the agent roster; prune entries older than 4 hours.
const SNAPSHOT_TTL_MS = 4 * 60 * 60 * 1000;
setInterval(() => {
  const cutoff = Date.now() - SNAPSHOT_TTL_MS;
  // lastLiveStatusSnapshot entries have a .at timestamp
  for (const [k, v] of Object.entries(lastLiveStatusSnapshot)) {
    if (v && v.at && v.at < cutoff) delete lastLiveStatusSnapshot[k];
  }
  // lastQueueStatuses, reset if queue data is stale (covered by QUEUE_STATUS_TTL_MS already)
  if (lastQueueStatusAt && Date.now() - lastQueueStatusAt > SNAPSHOT_TTL_MS) {
    lastQueueStatuses = {};
    lastQueueStatusAt = 0;
  }
  console.log(`🧹 Memory pruned: ${Object.keys(lastLiveStatusSnapshot).length} snapshot entries`);
}, 6 * 60 * 60 * 1000);

const liveEvents = new EventEmitter();
liveEvents.setMaxListeners(50);

const ACTIVE_TELEPHONY_STATES = new Set([
  'callconnected',
  'oncall',
  'talking',
  'ringing',
  'hold',
  'onhold',
  'callhold'
]);

function isActiveTelephonyState(telephonyStatus) {
  return ACTIVE_TELEPHONY_STATES.has(String(telephonyStatus || '').toLowerCase());
}

function normalizeLiveDirection(direction, fallback = null) {
  const d = String(direction || '').trim().toLowerCase();
  if (d.startsWith('in')) return 'Inbound';
  if (d.startsWith('out')) return 'Outbound';
  return fallback;
}

function normalizeLiveIdentityValue(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim().toLowerCase();
  return text || null;
}

function collectLivePartyCandidates(party = null) {
  if (!party) return [];
  const values = [
    party.extensionId,
    party.id,
    party.extensionNumber,
    party.phoneNumber,
    party.name,
    party.email,
    party.extension && party.extension.id,
    party.extension && party.extension.extensionNumber,
    party.extension && party.extension.name
  ];
  return values.map(normalizeLiveIdentityValue).filter(Boolean);
}

function collectAgentLiveCandidates(agent = null) {
  if (!agent) return new Set();
  return new Set([
    agent.rc_id,
    agent.extension,
    agent.name,
    agent.email
  ].map(normalizeLiveIdentityValue).filter(Boolean));
}

function callPartyMatchesAgent(party, agentCandidates) {
  if (!agentCandidates || !agentCandidates.size) return false;
  return collectLivePartyCandidates(party).some(value => agentCandidates.has(value));
}

function callOwnerMatchesAgent(call, agentCandidates) {
  if (!call || !agentCandidates || !agentCandidates.size) return false;
  const ownerCandidates = [
    call.extensionId,
    call.extensionNumber,
    call.extensionName,
    call.extension && call.extension.id,
    call.extension && call.extension.extensionNumber,
    call.extension && call.extension.name
  ].map(normalizeLiveIdentityValue).filter(Boolean);
  return ownerCandidates.some(value => agentCandidates.has(value));
}

function callHasDistinctParty(party, agentCandidates) {
  if (!party || !agentCandidates || !agentCandidates.size) return false;
  return collectLivePartyCandidates(party).some(value => !agentCandidates.has(value));
}

function normalizeRecordedDirection(direction, fallback = null) {
  const explicit = normalizeLiveDirection(direction, null);
  if (explicit) return explicit;
  return fallback;
}

function inferAgentScopedDirection(agent, call, fallback = null, prevEntry = null) {
  const agentCandidates = collectAgentLiveCandidates(agent);
  const fromMatches = callPartyMatchesAgent(call && call.from, agentCandidates);
  const toMatches = callPartyMatchesAgent(call && call.to, agentCandidates);
  const ownerMatches = callOwnerMatchesAgent(call, agentCandidates);
  const hasDistinctFrom = callHasDistinctParty(call && call.from, agentCandidates);
  const hasDistinctTo = callHasDistinctParty(call && call.to, agentCandidates);

  // Party matching is the most reliable signal for agent-relative direction,
  // especially on internal extension-to-extension calls where top-level direction
  // can be account-relative rather than agent-relative.
  if (fromMatches && !toMatches) return 'Outbound';
  if (toMatches && !fromMatches) return 'Inbound';

  // Some live presence payloads identify the current agent only on the owning leg
  // while the remote participant appears on just one side. In that shape, a remote
  // "to" party means the agent initiated the call; a remote "from" party means the
  // call came to the agent.
  if (ownerMatches) {
    if (hasDistinctTo && !toMatches) return 'Outbound';
    if (hasDistinctFrom && !fromMatches) return 'Inbound';
  }

  const explicit = normalizeRecordedDirection(
    call && call.direction,
    normalizeRecordedDirection(call && call.partyDirection, null)
  );
  if (explicit) return explicit;

  const currentKey = getCallSessionKey(call);
  if (currentKey && prevEntry && prevEntry.isOnCall) {
    const previousCalls = Array.isArray(prevEntry.activeCalls) ? prevEntry.activeCalls : [];
    const matchedPrevCall = previousCalls.find(prevCall => getCallSessionKey(prevCall) === currentKey);
    if (matchedPrevCall) {
      const previousDirection = normalizeRecordedDirection(
        matchedPrevCall.direction,
        normalizeRecordedDirection(prevEntry.direction, null)
      );
      if (previousDirection) return previousDirection;
    }
  }

  return fallback;
}

function inferDirectionFromActiveCall(agent, call, prevEntry = null) {
  return inferAgentScopedDirection(agent, call, null, prevEntry);
}

function resolveLiveDirection(agent, data, prevEntry = null) {
  const activeCalls = Array.isArray(data?.activeCalls) ? data.activeCalls : [];

  const sortedCalls = activeCalls.slice().sort((a, b) => parseStartTimeMs(a && a.startTime) - parseStartTimeMs(b && b.startTime));
  for (const call of sortedCalls) {
    const inferred = inferDirectionFromActiveCall(agent, call, prevEntry);
    if (inferred) return inferred;
  }

  const topLevelDirection = normalizeLiveDirection(data && data.direction, null);
  if (topLevelDirection) return topLevelDirection;

  if (prevEntry && prevEntry.isOnCall) {
    const currentKeys = new Set(activeCalls.map(getCallSessionKey).filter(Boolean));
    const previousCalls = Array.isArray(prevEntry.activeCalls) ? prevEntry.activeCalls : [];
    const previousKeys = new Set(previousCalls.map(getCallSessionKey).filter(Boolean));
    if (!currentKeys.size || [...currentKeys].some(key => previousKeys.has(key))) {
      return normalizeLiveDirection(prevEntry.direction, null);
    }
  }
  return null;
}

function normalizeStatus(presenceStatus, telephonyStatus, userStatus, dndStatus) {
  const t = (telephonyStatus || '').toLowerCase();

  // 1. Active call state takes highest priority
  if (t === 'ringing') return 'Ringing';
  if (isActiveTelephonyState(t)) return 'On Call';

  return normalizePresenceOnly(presenceStatus, userStatus, dndStatus);
}

function normalizePresenceOnly(presenceStatus, userStatus, dndStatus) {
  const p = (presenceStatus || '').toLowerCase();
  const u = (userStatus || '').toLowerCase();
  const d = (dndStatus || '').toLowerCase();

  // 2. DND always = Unavailable
  if (d === 'donotdisturb') return 'Unavailable';

  // 3. In RC, agents manually set status to Busy when they go Unavailable
  // presenceStatus reflects what the agent manually set in the RC app
  // 'Busy' = agent clicked Unavailable in RC app
  // 'Available' = agent is available for calls
  if (p === 'available') return 'Available';
  if (p === 'busy' || p === 'unavailable' || p === 'dnd' || p === 'away') return 'Unavailable';
  if (p === 'offline') return 'Offline';

  // 4. Fallback to userStatus
  if (u === 'available') return 'Available';
  if (u === 'busy' || u === 'unavailable' || u === 'away') return 'Unavailable';

  return presenceStatus || 'Unknown';
}

// Extract ring time, hold time, transfer, voicemail from call legs
function parseCallDetails(call) {
  let ringDuration = 0, holdDuration = 0, transferred = false, isVoicemail = false;
  const legs = call.legs || [];
  for (const leg of legs) {
    ringDuration += leg.ringDuration || 0;
    holdDuration += leg.holdDuration || 0;
    if (leg.action === 'VoicemailScreening' || leg.action === 'VoiceMailDepositing' ||
        (call.result && call.result.toLowerCase().includes('voicemail'))) {
      isVoicemail = true;
    }
    if (leg.action === 'Transfer' || leg.action === 'BlindTransfer' || leg.action === 'WarmTransfer') {
      transferred = true;
    }
  }
  // Also check result for voicemail
  if (call.result && call.result.toLowerCase().includes('voicemail')) isVoicemail = true;
  return { ringDuration, holdDuration, transferred, isVoicemail };
}

function normalizeCallResult(result) {
  return String(result || '').trim().toLowerCase();
}

function isVoicemailResult(result) {
  const normalized = normalizeCallResult(result);
  return normalized.includes('voicemail');
}

function isAbandonedStyleResult(result) {
  const normalized = normalizeCallResult(result);
  return normalized === 'missed' || normalized === 'abandoned';
}

function isCustomerServiceLabel(value) {
  const normalized = String(value || '').toLowerCase();
  return normalized.includes(String(customerServiceQueueName || '').toLowerCase()) ||
    normalized.includes('customer service') ||
    normalized.includes('t1 cs') ||
    normalized.includes('cs stars');
}

function getTimeZoneOffsetMinutes(date,timeZone){
  const parts = new Intl.DateTimeFormat('en-US',{
    timeZone,
    timeZoneName:'shortOffset',
    hour:'2-digit',
    minute:'2-digit',
    second:'2-digit',
    hour12:false
  }).formatToParts(date);
  const raw = parts.find(p=>p.type==='timeZoneName')?.value || 'GMT+0';
  const match = raw.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
  if(!match) return 0;
  const sign = match[1] === '-' ? -1 : 1;
  const hours = Number(match[2] || 0);
  const minutes = Number(match[3] || 0);
  return sign * (hours * 60 + minutes);
}

function zonedMidnightUtc(dateStr,timeZone){
  const guess = new Date(`${dateStr}T00:00:00Z`);
  const firstPass = new Date(guess.getTime() - getTimeZoneOffsetMinutes(guess,timeZone) * 60000);
  return new Date(guess.getTime() - getTimeZoneOffsetMinutes(firstPass,timeZone) * 60000);
}

function getDateWindow(dateStr, timeZone = 'America/Chicago') {
  const [y,m,d] = String(dateStr).split('-').map(Number);
  const nextDate = new Date(Date.UTC(y,m-1,d+1,12,0,0)).toISOString().slice(0,10);
  return {
    start: zonedMidnightUtc(dateStr, timeZone),
    end: zonedMidnightUtc(nextDate, timeZone)
  };
}

function callTouchesCustomerServiceQueue(call) {
  const queueId = customerServiceQueueId ? String(customerServiceQueueId) : null;
  const idCandidates = [
    call.extension && call.extension.id,
    call.extensionId,
    call.to && call.to.extensionId,
    call.from && call.from.extensionId
  ].filter(Boolean).map(v => String(v));

  for (const leg of (call.legs || [])) {
    if (leg.extension && leg.extension.id) idCandidates.push(String(leg.extension.id));
  }

  if (queueId && idCandidates.includes(queueId)) return true;

  const labelCandidates = [
    call.extension && call.extension.name,
    call.extensionName,
    call.to && call.to.name,
    call.from && call.from.name
  ].filter(Boolean).map(v => String(v));

  for (const leg of (call.legs || [])) {
    if (leg.extension && leg.extension.name) labelCandidates.push(String(leg.extension.name));
  }

  if (labelCandidates.some(isCustomerServiceLabel)) return true;

  // Fallback: RingCentral queue metadata can appear on different fields depending on leg shape.
  const raw = JSON.stringify(call || {}).toLowerCase();
  if (queueId && raw.includes(queueId.toLowerCase())) return true;
  return isCustomerServiceLabel(raw);
}

function getCallSessionKey(call) {
  const raw =
    call?.sessionId ??
    call?.session_id ??
    call?.telephonySessionId ??
    call?.telephonySession_id ??
    call?.telephonySession?.id ??
    call?.id ??
    null;
  if (raw === null || raw === undefined || raw === '') return null;
  return String(raw);
}

function parseStartTimeMs(value) {
  const ms = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(ms) ? ms : Infinity;
}

function buildSessionSummary(sessionCalls, lookups) {
  const ordered = sessionCalls.slice().sort((a, b) => parseStartTimeMs(a.startTime) - parseStartTimeMs(b.startTime));
  const first = ordered[0] || {};
  let primaryDirection = null;

  let owner = null;
  let queueTouched = false;
  let transferred = false;
  let voicemailResult = false;
  let abandonedResult = false;
  let connected = false;
  let answered = false;
  const resultsSeen = [];
  let inboundSeen = false;
  let outboundSeen = false;
  let ringDuration = 0;
  let holdDuration = 0;
  let duration = 0;
  let startTime = first.startTime || null;
  let result = first.result || '';
  let callId = first.id || null;

  for (const call of ordered) {
    owner = owner || resolveCallOwner(call, lookups);
    queueTouched = queueTouched || callTouchesCustomerServiceQueue(call);

    const parsed = parseCallDetails(call);
    ringDuration = Math.max(ringDuration, parsed.ringDuration || call.ringDuration || call.duration || 0);
    holdDuration = Math.max(holdDuration, parsed.holdDuration || call.holdDuration || 0);
    duration = Math.max(duration, call.duration || 0);
    transferred = transferred || parsed.transferred;
    voicemailResult = voicemailResult || parsed.isVoicemail || isVoicemailResult(call.result);
    abandonedResult = abandonedResult || isAbandonedStyleResult(call.result);
    const resultNorm = normalizeCallResult(call.result);
    if (resultNorm) resultsSeen.push(resultNorm);
    // Batch 163: answered means someone picked up, not just that the line was open (a caller hearing the
    // queue greeting has a duration too).
    answered = answered || ['accepted', 'call connected', 'connected', 'completed'].includes(resultNorm);
    connected = connected ||
      resultNorm === 'call connected' ||
      resultNorm === 'connected' ||
      resultNorm === 'accepted' ||
      resultNorm === 'completed' ||
      (Number(call.duration || 0) > 0);

    if (!startTime || parseStartTimeMs(call.startTime) < parseStartTimeMs(startTime)) startTime = call.startTime;
    if (!callId && call.id) callId = call.id;
    if (!result && call.result) result = call.result;
  }

  for (const call of ordered) {
    const normalizedDirection = normalizeCallResult(
      owner
        ? inferAgentScopedDirection(
            owner,
            call,
            normalizeRecordedDirection(call.direction, normalizeRecordedDirection(call.partyDirection, null))
          )
        : normalizeRecordedDirection(call.direction, normalizeRecordedDirection(call.partyDirection, null))
    );
    if (!primaryDirection && normalizedDirection) primaryDirection = normalizedDirection;
    if (normalizedDirection === 'inbound') inboundSeen = true;
    if (normalizedDirection === 'outbound') outboundSeen = true;
  }

  // Queue-touched sessions are ideal, but RC call log often doesn't surface the queue
  // extension ID in individual leg records. Broaden: also count any inbound call that
  // landed on a monitored agent (owner) whose *first* leg direction was inbound.
  // Using primaryDirection (first leg) rather than !outboundSeen avoids incorrectly
  // dropping transferred calls, a transfer creates an outbound leg in the same session
  // even though the original call came from a customer through the queue.
  const relevantInbound = queueTouched || (!!owner && inboundSeen && primaryDirection !== 'outbound');
  const relevantOutbound = !!owner && !relevantInbound && (primaryDirection === 'outbound' || outboundSeen);

  return {
    owner,
    queueTouched,
    relevantInbound,
    relevantOutbound,
    voicemailResult,
    abandonedResult,
    connected,
    answered,
    resultsSeen,
    transferred,
    ringDuration,
    holdDuration,
    duration,
    startTime,
    result,
    callId
  };
}

async function listAccountCallLogRecords(params) {
  const records = [];
  let page = 1;

  while (page <= 10) {
    const data = await rcGet('/restapi/v1.0/account/~/call-log', { ...params, page });
    records.push(...(data.records || []));
    if (!data.navigation || !data.navigation.nextPage || !(data.records || []).length) break;
    page++;
    await sleep(400);
  }

  return records;
}

async function listExtensionCallLogRecords(extensionId, params) {
  const records = [];
  let page = 1;

  while (page <= 10) {
    const data = await rcGet(`/restapi/v1.0/account/~/extension/${extensionId}/call-log`, { ...params, page });
    records.push(...(data.records || []));
    if (!data.navigation || !data.navigation.nextPage || !(data.records || []).length) break;
    page++;
    await sleep(500);
  }

  return records;
}

function buildAgentLookups(agents) {
  const byId = {};
  const byExt = {};
  const byName = {};

  for (const agent of agents) {
    if (agent.rc_id) byId[String(agent.rc_id)] = agent;
    if (agent.extension) byExt[String(agent.extension)] = agent;
    if (agent.name) byName[String(agent.name).toLowerCase()] = agent;
  }

  return { byId, byExt, byName };
}

function resolveCallOwner(call, lookups) {
  const { byId, byExt, byName } = lookups;
  const idCandidates = [
    call.extension && call.extension.id,
    call.extensionId,
    call.to && call.to.extensionId,
    call.from && call.from.extensionId
  ].filter(Boolean).map(v => String(v));

  for (const leg of (call.legs || [])) {
    if (leg.extension && leg.extension.id) idCandidates.push(String(leg.extension.id));
  }

  for (const candidate of idCandidates) {
    if (byId[candidate]) return byId[candidate];
  }

  const extCandidates = [
    call.extension && call.extension.extensionNumber,
    call.extensionNumber,
    call.to && call.to.extensionNumber,
    call.from && call.from.extensionNumber
  ].filter(Boolean).map(v => String(v));

  for (const leg of (call.legs || [])) {
    if (leg.extension && leg.extension.extensionNumber) extCandidates.push(String(leg.extension.extensionNumber));
  }

  for (const candidate of extCandidates) {
    if (byExt[candidate]) return byExt[candidate];
  }

  const nameCandidates = [
    call.extension && call.extension.name,
    call.extensionName,
    call.to && call.to.name,
    call.from && call.from.name
  ].filter(Boolean).map(v => String(v).toLowerCase());

  for (const leg of (call.legs || [])) {
    if (leg.extension && leg.extension.name) nameCandidates.push(String(leg.extension.name).toLowerCase());
  }

  for (const candidate of nameCandidates) {
    if (byName[candidate]) return byName[candidate];
  }

  return null;
}

async function fetchAccountQueueAbandonCalls(istMidnight, agents) {
  const lookups = buildAgentLookups(agents);
  const d = await rcGet('/restapi/v1.0/account/~/call-log', {
    dateFrom: istMidnight.toISOString(),
    perPage: 200,
    view: 'Detailed',
    direction: 'Inbound'
  });
  const logs = [];

  for (const call of (d.records || [])) {
    if (!isAbandonedStyleResult(call.result)) continue;

    const resolvedOwner = resolveCallOwner(call, lookups);
    if (resolvedOwner) continue;
    const owner =
      isCustomerServiceLabel(call.to && call.to.name) ||
      isCustomerServiceLabel(call.from && call.from.name) ||
      isCustomerServiceLabel(call.extension && call.extension.name) ||
      isCustomerServiceLabel(call.extensionName) ||
      callTouchesCustomerServiceQueue(call)
        ? {
            rc_id: `queue:${customerServiceQueueId || 'customer-service'}`,
            name: (call.to && call.to.name) || (call.extension && call.extension.name) || call.extensionName || 'Customer Service Queue'
          }
        : null;

    if (!owner) continue;

    const { ringDuration, holdDuration, transferred, isVoicemail } = parseCallDetails(call);
    const voicemailResult = isVoicemail || isVoicemailResult(call.result);
    logs.push({
      agentId: owner.rc_id,
      agentName: owner.name,
      callId: call.id,
      direction: call.direction,
      result: call.result,
      duration: call.duration || 0,
      ringDuration: ringDuration || call.ringDuration || call.duration || 0,
      holdDuration: holdDuration || call.holdDuration || 0,
      transferred,
      isVoicemail: voicemailResult,
      fromNumber: call.from?.phoneNumber || call.from?.extensionNumber || null,
      toNumber: call.to?.phoneNumber || call.to?.extensionNumber || null,
      queueName: call.to?.name || owner.name || null,
      startTime: call.startTime
    });
  }

  console.log(`✅ Account call log abandon sync: ${logs.length} relevant inbound calls`);
  return logs;
}

// Session 45: the dashboard awaited this on every 30s refresh. When the
// cache had expired and RingCentral was slow or rate-limiting, the request
// hung for a minute or more and the whole dashboard sat on "Refreshing".
// Now: one fetch at a time per day/timezone, and callers that pass
// maxWaitMs get the last good summary (marked stale) if the fresh one takes
// longer than that; the fetch keeps running and refills the cache.
// Batch 360: the Adit Pay workspace reads its own queue (Adit Pay, ext 9018). Its call log gives inbound, answered,
// voicemail and abandoned calls; outbound comes from the Adit Pay agents' own call log rows.
const PAY_QUEUE_ID = () => String(process.env.ADITPAY_QUEUE_ID || '63673493004');
const PAY_QUEUE_NAME = () => String(process.env.ADITPAY_QUEUE_NAME || 'Adit Pay');
const _payQ = new Map();
async function fetchPayQueueSummary(dateStr, timeZone = 'America/Chicago') {
  const k = dateStr + '|' + timeZone, hit = _payQ.get(k);
  if (hit && Date.now() - hit.at < 60000) return hit.v;
  const { start, end } = getDateWindow(dateStr, timeZone);
  const qcalls = await listExtensionCallLogRecords(PAY_QUEUE_ID(), { dateFrom: start.toISOString(), dateTo: end.toISOString(), type: 'Voice', view: 'Simple', perPage: 250 });
  const seen = new Set(), byResult = {}, abandonedCalls = [];
  let inbound = 0, vm = 0, ab = 0, talk = 0, talkN = 0, longest = 0;
  for (const c of qcalls) {
    if (normalizeCallResult(c.direction) !== 'inbound') continue;
    const key = c.sessionId || c.telephonySessionId || c.id; if (seen.has(key)) continue; seen.add(key);
    const r = normalizeCallResult(c.result); byResult[r || 'none'] = (byResult[r || 'none'] || 0) + 1;
    inbound++;
    if (r.includes('voicemail')) { vm++; continue; }
    if (['accepted', 'call connected', 'connected', 'completed'].includes(r)) { if (c.duration > 0) { talk += c.duration; talkN++; } continue; }
    ab++; longest = Math.max(longest, c.duration || 0);
    abandonedCalls.push({ agentId: 'queue:' + PAY_QUEUE_ID(), agentName: PAY_QUEUE_NAME(), extension: null, callId: c.id, result: c.result, ringDuration: c.duration || 0, holdDuration: 0, startTime: c.startTime });
  }
  let outbound = 0;
  try { const dbm = require('./database'); const ids = (await getMonitoredAgents()).filter((a) => String(a.workspace || 't1') === 'aditpay').map((a) => a.rc_id).filter(Boolean);
    if (ids.length) { const row = await new Promise((rs) => dbm.db.get(`SELECT COUNT(*) AS n FROM call_logs WHERE direction='Outbound' AND start_time >= ? AND start_time < ? AND agent_id IN (${ids.map(() => '?').join(',')})`, [start.toISOString(), end.toISOString(), ...ids], (e, r) => rs(e ? null : r))); outbound = row ? row.n : 0; } } catch (e) { /* outbound stays 0 */ }
  abandonedCalls.sort((a, b) => (b.ringDuration || 0) - (a.ringDuration || 0));
  const v = { date: dateStr, timeZone, source: 'queue-call-log', inboundCount: inbound, outboundCount: outbound, voicemailCount: vm, abandonedCount: ab, transferCount: 0,
    ahtInbound: talkN ? Math.round(talk / talkN) : 0, ahtOutbound: 0, avgRingTime: 0, avgHoldTime: 0, totalHoldTime: 0, longestRing: longest, matchedCalls: inbound + outbound, abandonedCalls,
    queueSource: { queue: PAY_QUEUE_NAME(), inbound, voicemail: vm, abandoned: ab, byResult } };
  _payQ.set(k, { at: Date.now(), v });
  return v;
}

const _queueDashInflight = new Map();
async function fetchQueueDashboardSummaryFast(dateStr, timeZone = 'America/Chicago', maxWaitMs = 6000) {
  if (WSX.current() === 'aditpay') return fetchPayQueueSummary(dateStr, timeZone).catch(() => (_payQ.get(dateStr + '|' + timeZone) || {}).v || null);
  const key = dateStr + '|' + timeZone;
  let p = _queueDashInflight.get(key);
  if (!p) {
    p = fetchQueueDashboardSummary(dateStr, false, timeZone).finally(() => _queueDashInflight.delete(key));
    _queueDashInflight.set(key, p);
  }
  // Session 86 (speed): when a summary for this day is already in memory, answer
  // with it almost at once (stale-while-revalidate) instead of holding the page
  // for up to 6 s while RingCentral is slow; the fetch above refills the cache.
  const haveLast = !!(lastQueueDashboardSummary && lastQueueDashboardSummary.date === dateStr && lastQueueDashboardSummary.timeZone === timeZone);
  const waitMs = haveLast ? Math.min(maxWaitMs, 400) : maxWaitMs;
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), waitMs); });
  const result = await Promise.race([p, timeout]);
  clearTimeout(timer);
  if (result) return result;
  if (lastQueueDashboardSummary && lastQueueDashboardSummary.date === dateStr && lastQueueDashboardSummary.timeZone === timeZone) {
    return { ...lastQueueDashboardSummary, stale: true };
  }
  return null;
}

async function fetchQueueDashboardSummary(dateStr, force = false, timeZone = 'America/Chicago') {
  if (WSX.current() === 'aditpay') return fetchPayQueueSummary(dateStr, timeZone);
  return fetchT1QueueDashboardSummary(dateStr, force, timeZone);
}
// The T1 queue summary counts the T1 agents only (Adit Pay agents' calls stay out of it), whoever asked for it.
async function fetchT1QueueDashboardSummary(dateStr, force = false, timeZone = 'America/Chicago') {
  const now = Date.now();
  if (
    !force &&
    lastQueueDashboardSummary &&
    lastQueueDashboardSummary.date === dateStr &&
    lastQueueDashboardSummary.timeZone === timeZone &&
    now - lastQueueDashboardAt < DASHBOARD_SUMMARY_TTL_MS
  ) {
    return lastQueueDashboardSummary;
  }

  try {
    await resolveAgentRcIds();
    const agents = (await t1Agents()).filter(a => a.rc_id);
    const lookups = buildAgentLookups(agents);
    if (!customerServiceQueueId) await findQueueId();

    const { start, end } = getDateWindow(dateStr, timeZone);
    const calls = await listAccountCallLogRecords({
      dateFrom: start.toISOString(),
      dateTo: end.toISOString(),
      perPage: 200,
      view: 'Detailed'
    });

    const summary = {
      date: dateStr,
      timeZone,
      source: 'account-call-log',
      inboundCount: 0,
      outboundCount: 0,
      voicemailCount: 0,
      abandonedCount: 0,
      transferCount: 0,
      ahtInbound: 0,
      ahtOutbound: 0,
      avgRingTime: 0,
      avgHoldTime: 0,
      totalHoldTime: 0,
      longestRing: 0,
      matchedCalls: 0,
      abandonedCalls: []
    };

    let ringTotal = 0;
    let ringCount = 0;
    let holdTotal = 0;
    let holdCount = 0;
    let inboundTalkTotal = 0;
    let inboundTalkCount = 0;
    let outboundTalkTotal = 0;
    let outboundTalkCount = 0;

    const sessions = new Map();
    for (let idx = 0; idx < calls.length; idx++) {
      const call = calls[idx];
      const key = getCallSessionKey(call) || `single:${call?.id || call?.startTime || idx}`;
      if (!sessions.has(key)) sessions.set(key, []);
      sessions.get(key).push(call);
    }

    for (const sessionCalls of sessions.values()) {
      const session = buildSessionSummary(sessionCalls, lookups);
      const { owner, relevantInbound, relevantOutbound, voicemailResult, transferred } = session;
      // Batch 163: like RingCentral Live Reports, an inbound queue call that nobody answered and that did not go to
      // voicemail is abandoned, whatever the result says ("Missed", "Hang Up", "No Answer"...).
      const abandonedResult = session.abandonedResult || (session.queueTouched && !session.answered && !voicemailResult);
      if (relevantInbound && !voicemailResult && abandonedResult) { const rk = (session.resultsSeen || []).join('>') || 'none'; summary.abandonResults = summary.abandonResults || {}; summary.abandonResults[rk] = (summary.abandonResults[rk] || 0) + 1; }
      if (!relevantInbound && !relevantOutbound) continue;

      const effectiveRing = session.ringDuration || 0;
      const effectiveHold = session.holdDuration || 0;

      summary.matchedCalls++;
      summary.longestRing = Math.max(summary.longestRing, effectiveRing);
      if (effectiveRing > 0) {
        ringTotal += effectiveRing;
        ringCount++;
      }
      if (effectiveHold > 0) {
        holdTotal += effectiveHold;
        holdCount++;
        summary.totalHoldTime += effectiveHold;
      }
      if (transferred) summary.transferCount++;

      if (relevantInbound) {
        summary.inboundCount++;
        if (!voicemailResult && !abandonedResult && session.connected && session.duration > 0) {
          inboundTalkTotal += session.duration;
          inboundTalkCount++;
        }
        if (voicemailResult) summary.voicemailCount++;
        if (!voicemailResult && abandonedResult) {
          summary.abandonedCount++;
          summary.abandonedCalls.push({
            agentId: owner ? owner.rc_id : `queue:${customerServiceQueueId || 'customer-service'}`,
            agentName: owner ? owner.name : customerServiceQueueName,
            extension: owner ? owner.extension : null,
            callId: session.callId,
            result: session.result,
            ringDuration: effectiveRing,
            holdDuration: effectiveHold,
            startTime: session.startTime
          });
        }
      }

      if (relevantOutbound) {
        summary.outboundCount++;
        if (session.connected && session.duration > 0) {
          outboundTalkTotal += session.duration;
          outboundTalkCount++;
        }
      }
    }

    // Batch 164: the queue's own call log is the source RingCentral Live Reports uses for a queue, so the
    // inbound, abandoned and voicemail totals come from it when it can be read. Every inbound call the queue
    // received counts; answered = Accepted / Call connected, voicemail = Voicemail, anything else = abandoned.
    try {
      if (customerServiceQueueId) {
        const qcalls = await listExtensionCallLogRecords(customerServiceQueueId, { dateFrom: start.toISOString(), dateTo: end.toISOString(), type: 'Voice', view: 'Simple', perPage: 250 });
        const seenQ = new Set(); const byResult = {}; let qin = 0, qvm = 0, qab = 0; const qabList = [];
        for (const c of qcalls) {
          if (normalizeCallResult(c.direction) !== 'inbound') continue;
          const key = c.sessionId || c.telephonySessionId || c.id; if (seenQ.has(key)) continue; seenQ.add(key);
          const r = normalizeCallResult(c.result); byResult[r || 'none'] = (byResult[r || 'none'] || 0) + 1;
          qin++;
          if (r.includes('voicemail')) { qvm++; continue; }
          if (['accepted', 'call connected', 'connected', 'completed'].includes(r)) continue;
          qab++;
          qabList.push({ agentId: `queue:${customerServiceQueueId}`, agentName: customerServiceQueueName, extension: null, callId: c.id, result: c.result, ringDuration: c.duration || 0, holdDuration: 0, startTime: c.startTime });
        }
        summary.queueSource = { queue: customerServiceQueueName, inbound: qin, voicemail: qvm, abandoned: qab, byResult };
        if (qin) {
          summary.inboundCount = Math.max(summary.inboundCount, qin);
          summary.voicemailCount = qvm;
          summary.abandonedCount = qab;
          summary.abandonedCalls = qabList;
        }
      }
    } catch (e) { console.warn('queue call log read failed:', e.message); }

    summary.ahtInbound = inboundTalkCount ? Math.round(inboundTalkTotal / inboundTalkCount) : 0;
    summary.ahtOutbound = outboundTalkCount ? Math.round(outboundTalkTotal / outboundTalkCount) : 0;
    summary.avgRingTime = ringCount ? Math.round(ringTotal / ringCount) : 0;
    summary.avgHoldTime = holdCount ? Math.round(holdTotal / holdCount) : 0;
    summary.abandonedCalls.sort((a, b) => (b.ringDuration || 0) - (a.ringDuration || 0) || String(b.startTime || '').localeCompare(String(a.startTime || '')));

    lastQueueDashboardSummary = summary;
    lastQueueDashboardAt = now;
    console.log(`📊 Queue dashboard summary: in ${summary.inboundCount} / out ${summary.outboundCount} / vm ${summary.voicemailCount} / abd ${summary.abandonedCount} ${JSON.stringify(summary.abandonResults || {})} queue ${JSON.stringify(summary.queueSource || null)}`);
    return summary;
  } catch (e) {
    if (lastQueueDashboardSummary && lastQueueDashboardSummary.date === dateStr && lastQueueDashboardSummary.timeZone === timeZone) {
      console.warn(`⚠️ Using cached queue dashboard summary: ${e.message}`);
      return { ...lastQueueDashboardSummary, stale: true };
    }
    throw e;
  }
}

function isRateLimitError(err, data) {
  const msg = `${err?.message || ''} ${data?.message || ''} ${data?.errorCode || ''}`.toLowerCase();
  return msg.includes('rate limit') || msg.includes('rate exceeded') || msg.includes('too many requests') || data?.errorCode === 'CMN-301';
}

// RC documents X-Rate-Limit-Window (seconds until the budget resets) and
// standard Retry-After on 429s. Prefer that over our fixed guess when present,
// see https://developers.ringcentral.com/guide/basics/rate-limits
function rateLimitWaitMsFromHeaders(headers) {
  if (!headers || typeof headers.get !== 'function') return null;
  const raw = headers.get('X-Rate-Limit-Window') || headers.get('Retry-After');
  const secs = parseInt(raw, 10);
  if (!Number.isFinite(secs) || secs <= 0) return null;
  return (secs * 1000) + 2000; // +2s buffer
}

// Mark all RC API calls globally paused for `extraMs` ms (default: RC_GLOBAL_PAUSE_MS),
// or for whatever RC's own response headers say to wait when `headers` is passed.
// Any subsystem that receives a 429 calls this to protect every other subsystem too.
function markRcRateLimited(extraMs = RC_GLOBAL_PAUSE_MS, headers = null) {
  const adaptiveMs = rateLimitWaitMsFromHeaders(headers);
  const waitMs = adaptiveMs || extraMs;
  const until = Date.now() + waitMs;
  if (until > _rcRateLimitedUntil) {
    _rcRateLimitedUntil = until;
    console.warn(`🚫 RC rate limit: GLOBAL pause until ${new Date(_rcRateLimitedUntil).toISOString()} (${Math.round(waitMs / 1000)}s${adaptiveMs ? ', per RC response header' : ', default'})`);
  }
}

// Returns the current rate-limit pause state (for debug/observability).
function getRcRateLimitState() {
  const remaining = Math.max(0, _rcRateLimitedUntil - Date.now());
  return {
    limited:     remaining > 0,
    remainingMs: remaining,
    remainingSecs: Math.ceil(remaining / 1000),
    until:       _rcRateLimitedUntil ? new Date(_rcRateLimitedUntil).toISOString() : null,
  };
}

// Central RC API GET helper.  All platform.get() calls route through here so that:
//   1. If a global rate-limit pause is active, we wait for it to expire first.
//   2. The response JSON is parsed once and returned directly (no double-consume).
//   3. Any 429/CMN-301, whether thrown by the SDK as an exception OR returned
//      as an errorCode in the JSON body, automatically sets the global pause.
//
// Returns the parsed JSON data object on success.
// Throws an Error (with .rcData set) on RC API errors.
async function rcGet(path, params) {
  const pause = _rcRateLimitedUntil - Date.now();
  if (pause > 0) {
    const tag = String(path).split('/').slice(-2).join('/');
    console.log(`⏳ rcGet(${tag}) waiting ${Math.ceil(pause / 1000)}s for global rate-limit pause…`);
    await sleep(pause);
  }
  // Wrap EVERYTHING, the RC SDK can throw a JS exception for HTTP 429s
  // before we ever get a chance to call r.json(), so we must catch at this level.
  try {
    const r = await platform.get(path, params);
    const data = await r.json();
    if (data.errorCode) {
      const err = new Error(data.message || data.errorCode);
      err.rcData = data;
      if (isRateLimitError(err, data)) markRcRateLimited(RC_GLOBAL_PAUSE_MS, r.headers);
      throw err;
    }
    return data;
  } catch (e) {
    // Catch SDK-level throws (HTTP 429 etc.) and mark the global pause.
    // isRateLimitError is safe with undefined rcData.
    if (isRateLimitError(e, e.rcData)) markRcRateLimited(RC_GLOBAL_PAUSE_MS, e.response && e.response.headers);
    throw e;
  }
}

// Same protection as rcGet() but for POST/PUT/DELETE, used by subscription
// (webhook) management, which previously called platform.post/put/delete
// directly and bypassed the shared rate-limit gate entirely. That gap let
// webhook create/renew/delete fire during an active RC-imposed pause and
// made an already-throttled window worse instead of backing off from it.
async function rcCall(method, path, body) {
  const pause = _rcRateLimitedUntil - Date.now();
  if (pause > 0) {
    const tag = String(path).split('/').slice(-2).join('/');
    console.log(`⏳ rcCall(${method} ${tag}) waiting ${Math.ceil(pause / 1000)}s for global rate-limit pause…`);
    await sleep(pause);
  }
  try {
    return await platform[method](path, body);
  } catch (e) {
    if (isRateLimitError(e, e.rcData)) markRcRateLimited(RC_GLOBAL_PAUSE_MS, e.response && e.response.headers);
    throw e;
  }
}

function buildLiveStatusEntry(agent, data, fetchedAt) {
  return buildQueueAwareLiveStatusEntry(agent, data, fetchedAt, null);
}

function mergeQueueInfoWithPresence(queueInfo, data) {
  const merged = queueInfo ? { ...queueInfo } : {};
  const d = (data?.dndStatus || '').toLowerCase();

  // RingCentral maps acceptQueueCalls to DnD status:
  // - TakeAllCalls => queue calls allowed
  // - DoNotAcceptDepartmentCalls / DoNotAcceptAnyCalls => queue calls blocked
  if (d === 'takeallcalls') {
    merged.acceptQueueCalls = true;
  } else if (d === 'donotacceptdepartmentcalls' || d === 'donotacceptanycalls') {
    merged.acceptQueueCalls = false;
  }

  return Object.keys(merged).length ? merged : null;
}

function deriveQueueStatus(queueInfo) {
  if (!queueInfo) return 'Unknown';
  if (queueInfo.acceptQueueCalls === false) return 'All Queues Off';
  if (queueInfo.acceptCurrentQueueCalls === false) return 'This Queue Off';
  return 'In Queue';
}

function deriveQueueAwareStatus(data, queueInfo) {
  return deriveDisplayStatus(data, queueInfo);
}

function deriveDisplayStatus(data, queueInfo) {
  const resolvedQueueInfo = mergeQueueInfoWithPresence(queueInfo, data);
  const tel = data.telephonyStatus;
  const hasActiveCall = Array.isArray(data.activeCalls) && data.activeCalls.length > 0;
  const isOnCall = isActiveTelephonyState(tel) || hasActiveCall;
  const basePresence = normalizePresenceOnly(data.presenceStatus, data.userStatus, data.dndStatus);

  if (!resolvedQueueInfo) {
    return normalizeStatus(data.presenceStatus, data.telephonyStatus, data.userStatus, data.dndStatus);
  }

  if (tel === 'Ringing') return 'Ringing';
  if (isOnCall) return 'On Call';
  if (resolvedQueueInfo.acceptQueueCalls === false || resolvedQueueInfo.acceptCurrentQueueCalls === false) return 'Unavailable';
  if (basePresence === 'Available') return 'Available';
  return 'Unavailable';
}

function deriveQueueReadyStatus(data, queueInfo) {
  const resolvedQueueInfo = mergeQueueInfoWithPresence(queueInfo, data);
  const tel = (data.telephonyStatus || '').toLowerCase();
  const hasActiveCall = Array.isArray(data.activeCalls) && data.activeCalls.length > 0;
  const basePresence = normalizePresenceOnly(data.presenceStatus, data.userStatus, data.dndStatus);
  const canTakeQueueCalls = resolvedQueueInfo &&
    resolvedQueueInfo.acceptQueueCalls !== false &&
    resolvedQueueInfo.acceptCurrentQueueCalls !== false;

  if (!canTakeQueueCalls) return 'Unavailable';
  if (basePresence !== 'Available') return 'Unavailable';
  if (isActiveTelephonyState(tel) || hasActiveCall) return 'Unavailable';
  return 'Available';
}

function buildQueueAwareLiveStatusEntry(agent, data, fetchedAt, queueInfo, prevEntry = null) {
  const resolvedQueueInfo = mergeQueueInfoWithPresence(queueInfo, data);
  const tel = data.telephonyStatus;
  const activeCalls = Array.isArray(data.activeCalls) ? data.activeCalls : [];
  const primaryCall = activeCalls.find(call => call && (call.startTime || call.direction)) || activeCalls[0] || null;
  const isOnCall = isActiveTelephonyState(tel) || activeCalls.length > 0;
  let direction = null, callDuration = 0, callStartTime = null;
  const displayStatus = deriveDisplayStatus(data, resolvedQueueInfo);
  const queueReadyStatus = deriveQueueReadyStatus(data, resolvedQueueInfo);
  direction = resolveLiveDirection(agent, data, prevEntry);
  callStartTime = (primaryCall && primaryCall.startTime) || data.callStartTime || (prevEntry && prevEntry.isOnCall ? prevEntry.callStartTime : null);
  callDuration = callStartTime ? Math.floor((Date.now() - new Date(callStartTime).getTime()) / 1000) : 0;
  return {
    agentId: agent.rc_id,
    agentName: agent.name,
    telephonyStatus: tel,
    isOnCall,
    direction,
    callDuration,
    presenceStatus: data.presenceStatus,
    displayStatus,
    queueReadyStatus,
    normalizedStatus: displayStatus,
    userStatus: data.userStatus || null,
    dndStatus: data.dndStatus || null,
    activeCalls,
    callStartTime,
    fetchedAt,
    queueStatus: deriveQueueStatus(resolvedQueueInfo),
    acceptQueueCalls: resolvedQueueInfo ? resolvedQueueInfo.acceptQueueCalls : null,
    acceptCurrentQueueCalls: resolvedQueueInfo ? resolvedQueueInfo.acceptCurrentQueueCalls : null
  };
}

function resolveWebhookBaseUrl() {
  const explicit = process.env.APP_BASE_URL || process.env.WEBHOOK_PUBLIC_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  if (process.env.RAILWAY_PUBLIC_DOMAIN) return `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  return null;
}

function getWebhookAddress() {
  const base = resolveWebhookBaseUrl();
  return base ? `${base}/api/rc-webhook` : null;
}

function getSubscriptionFilters() {
  if (!customerServiceQueueId) return ['/restapi/v1.0/account/~/presence'];
  return [
    '/restapi/v1.0/account/~/presence',
    `/restapi/v1.0/account/~/call-queues/${customerServiceQueueId}/presence`
  ];
}

function snapshotsEqual(a, b) {
  if (!a || !b) return false;
  return a.normalizedStatus === b.normalizedStatus &&
    a.queueStatus === b.queueStatus &&
    a.telephonyStatus === b.telephonyStatus &&
    a.presenceStatus === b.presenceStatus &&
    a.userStatus === b.userStatus &&
    a.dndStatus === b.dndStatus &&
    a.direction === b.direction &&
    a.callStartTime === b.callStartTime;
}

async function getAgentMap() {
  await resolveAgentRcIds();
  const agents = (await getMonitoredAgents()).filter(a => a.rc_id);
  const byId = {};
  for (const agent of agents) byId[String(agent.rc_id)] = agent;
  return byId;
}

function emitLiveUpdate(reason, agentId) {
  liveEvents.emit('update', { reason, agentId, at: new Date().toISOString() });
}

async function upsertSnapshotEntry(agent, data, queueInfo, fetchedAt, reason = 'sync') {
  const prevEntry = lastLiveStatusSnapshot[agent.rc_id];
  const nextEntry = buildQueueAwareLiveStatusEntry(agent, data, fetchedAt, queueInfo, prevEntry);
  const displayChanged = !prevEntry || prevEntry.displayStatus !== nextEntry.displayStatus;
  const queueReadyChanged = !prevEntry ||
    prevEntry.queueReadyStatus !== nextEntry.queueReadyStatus ||
    prevEntry.queueStatus !== nextEntry.queueStatus;

  nextEntry.stateSince = displayChanged
    ? (nextEntry.callStartTime || fetchedAt)
    : (prevEntry && prevEntry.stateSince) || (nextEntry.callStartTime || fetchedAt);

  lastLiveStatusSnapshot[agent.rc_id] = nextEntry;
  lastLiveStatusAt = Date.now();

  // Store an event whenever the displayed status OR queue readiness changes.
  // We store displayStatus (e.g. "On Call", "Ringing", "Available", "Unavailable")
  // so historical timelines and event logs reflect what the agent was actually doing,
  // not just a binary Available/Unavailable queue-readiness flag.
  if (displayChanged || queueReadyChanged) {
    await insertPresenceEvent(agent.rc_id, agent.name, nextEntry.displayStatus, nextEntry.queueStatus, fetchedAt);
  }

  if (displayChanged || queueReadyChanged) {
    emitLiveUpdate(reason, agent.rc_id);
  }

  return { changed: displayChanged || queueReadyChanged, nextEntry, prevEntry, displayChanged, queueReadyChanged };
}

async function renewSubscription(subscription) {
  try {
    const resp = await rcCall('put', `/restapi/v1.0/subscription/${subscription.id}`, {
      eventFilters: subscription.eventFilters,
      deliveryMode: subscription.deliveryMode,
      expiresIn: 7 * 24 * 60 * 60
    });
    const data = await resp.json();
    subscriptionInfo = data;
    scheduleSubscriptionRenewal();
    console.log(`🔄 Subscription renewed: ${data.id}`);
  } catch (e) {
    console.error('❌ renewSubscription:', e.message);
  }
}

function scheduleSubscriptionRenewal() {
  if (subscriptionRenewTimer) clearTimeout(subscriptionRenewTimer);
  if (!subscriptionInfo || !subscriptionInfo.expirationTime) return;
  const renewAt = new Date(subscriptionInfo.expirationTime).getTime() - SUBSCRIPTION_RENEW_BEFORE_MS;
  const delay = Math.max(30000, renewAt - Date.now());
  subscriptionRenewTimer = setTimeout(() => { void renewSubscription(subscriptionInfo); }, delay);
}

async function ensureRealtimeSubscription() {
  const address = getWebhookAddress();
  if (!address) {
    console.warn('⚠️ Webhook base URL not configured; using fallback polling only');
    return;
  }
  if (subscriptionInfo && subscriptionInfo.id) return;
  const eventFilters = getSubscriptionFilters();
  try {
    // ── Step 1: Check existing RC subscriptions before creating a new one ────
    // RingCentral enforces a hard cap on concurrent subscriptions per account.
    // Always list first: reuse an active matching subscription, or purge stale
    // ones to free up a slot. This prevents the "Subscriptions limit exceeded"
    // error that occurs when previous deployments leave orphaned subscriptions.
    try {
      const listResp = await rcCall('get', '/restapi/v1.0/subscription');
      const listData = await listResp.json();
      const existing = listData.records || [];
      if (existing.length > 0) {
        // Look for an active subscription already pointing at our webhook URL
        const live = existing.find(s =>
          s.deliveryMode?.address === address && s.status === 'Active'
        );
        if (live) {
          console.log(`♻️ Reusing existing RC subscription: ${live.id}`);
          subscriptionInfo = live;
          if (subscriptionRetryTimer) { clearTimeout(subscriptionRetryTimer); subscriptionRetryTimer = null; }
          scheduleSubscriptionRenewal();
          return;
        }
        // No usable match, delete all stale/orphaned subscriptions to free slots
        console.log(`🗑️ Purging ${existing.length} stale RC subscription(s) before registering fresh one...`);
        for (const s of existing) {
          try {
            await rcCall('delete', `/restapi/v1.0/subscription/${s.id}`);
            console.log(`   ✓ Deleted stale subscription ${s.id}`);
          } catch (err) {
            console.warn(`   ⚠️ Could not delete ${s.id}: ${err.message}`);
          }
          await sleep(300); // stagger deletes, don't burst the limit we may have just tripped
        }
      }
    } catch (listErr) {
      // Non-fatal, if listing fails we still try to create (may still hit the limit)
      console.warn('⚠️ Could not list existing subscriptions:', listErr.message);
    }

    // ── Step 2: Register fresh webhook subscription ───────────────────────────
    console.log(`🔗 Registering realtime subscription at ${address}`);
    const resp = await rcCall('post', '/restapi/v1.0/subscription', {
      eventFilters,
      deliveryMode: Object.assign({ transportType: 'WebHook', address }, require('./lib/rc-webhook-auth').deliveryExtra()),
      expiresIn: 7 * 24 * 60 * 60
    });
    const data = await resp.json();
    subscriptionInfo = data;
    if (subscriptionRetryTimer) {
      clearTimeout(subscriptionRetryTimer);
      subscriptionRetryTimer = null;
    }
    scheduleSubscriptionRenewal();
    console.log(`✅ Realtime subscription ready: ${data.id}`);
  } catch (e) {
    console.error('❌ ensureRealtimeSubscription:', e.message);
    if (!subscriptionRetryTimer) {
      subscriptionRetryTimer = setTimeout(async () => {
        subscriptionRetryTimer = null;
        await ensureRealtimeSubscription();
      }, WEBHOOK_RETRY_MS);
      console.log(`⏳ Retrying realtime subscription in ${WEBHOOK_RETRY_MS}ms`);
    }
  }
}

async function authenticate() {
  try {
    await platform.login({ jwt: process.env.RC_JWT });
    console.log('✅ Authenticated with RingCentral');
    // Find Customer Service queue ID
    await findQueueId();
  } catch(e) { console.error('❌ Auth failed:', e.message); }
}

async function findQueueId() {
  try {
    const data = await rcGet('/restapi/v1.0/account/~/call-queues', { perPage: 100 });
    const queues = data.records || [];
    // Look for Customer Service queue
    const csQueue = queues.find(q =>
      q.name && (
        q.name.toLowerCase().includes('customer service') ||
        q.name.toLowerCase().includes('t1 cs') ||
        q.name.toLowerCase().includes('cs stars')
      )
    );
    if (csQueue) {
      customerServiceQueueId = csQueue.id;
      customerServiceQueueName = csQueue.name || customerServiceQueueName;
      console.log(`✅ Found queue: "${csQueue.name}" (ID: ${csQueue.id})`);
    } else {
      // Use first queue as fallback
      if (queues.length > 0) {
        customerServiceQueueId = queues[0].id;
        customerServiceQueueName = queues[0].name || customerServiceQueueName;
        console.log(`⚠️ Using first queue: "${queues[0].name}" (ID: ${queues[0].id})`);
      }
      console.log('All queues:', queues.map(q => q.name).join(', '));
    }
  } catch(e) { console.error('❌ findQueueId:', e.message); }
}

async function fetchQueueStatuses() {
  const now = Date.now();
  if (now - lastQueueStatusAt < QUEUE_STATUS_TTL_MS && Object.keys(lastQueueStatuses).length) {
    return lastQueueStatuses;
  }
  if (!customerServiceQueueId) {
    await findQueueId();
    if (!customerServiceQueueId) return {};
  }
  try {
    const data = await rcGet(`/restapi/v1.0/account/~/call-queues/${customerServiceQueueId}/presence`);
    const statusMap = {};
    for (const rec of (data.records || [])) {
      if (rec.member && rec.member.id) {
        statusMap[String(rec.member.id)] = {
          acceptQueueCalls: rec.acceptQueueCalls === true,
          acceptCurrentQueueCalls: rec.acceptCurrentQueueCalls === true
        };
      }
    }
    lastQueueStatuses = statusMap;
    lastQueueStatusAt = now;
    console.log(`📋 Queue statuses fetched: ${Object.keys(statusMap).length} members`);
    return statusMap;
  } catch(e) {
    console.error('❌ fetchQueueStatuses:', e.message);
    return lastQueueStatuses;
  }
}

// Session 51: callers waiting in the Customer Service queue right now.
// The queue extension's own presence (detailedTelephonyState) lists every
// call currently sitting in the queue; a call an agent has already
// answered also shows on that agent's own presence, so those are removed.
// Cached ~20s and skipped while RingCentral has us rate limited.
let lastQueueWaiting = { at: 0, calls: [], rawCount: 0, error: null, sample: [] };
async function fetchQueueWaiting(maxAgeMs = 20000) {
  const now = Date.now();
  if (now - lastQueueWaiting.at < maxAgeMs) return lastQueueWaiting;
  if (now < _rcRateLimitedUntil) return lastQueueWaiting;
  if (!customerServiceQueueId) await findQueueId();
  if (!customerServiceQueueId) return { ...lastQueueWaiting, error: 'queue not found' };
  try {
    const data = await rcGet(`/restapi/v1.0/account/~/extension/${customerServiceQueueId}/presence`, { detailedTelephonyState: true });
    const answered = new Set();
    for (const e of Object.values(lastLiveStatusSnapshot)) {
      for (const c of (e && e.activeCalls) || []) {
        if (c && c.telephonySessionId && /connected|hold/i.test(String(c.telephonyStatus || ''))) answered.add(c.telephonySessionId);
      }
    }
    const active = Array.isArray(data.activeCalls) ? data.activeCalls : [];
    const calls = active
      .filter(c => c && String(c.direction || 'Inbound') !== 'Outbound' && !answered.has(c.telephonySessionId))
      .map(c => ({
        id: c.telephonySessionId || c.id || c.sessionId,
        status: c.telephonyStatus || null,
        startTime: c.startTime || null,
        waitSec: c.startTime ? Math.max(0, Math.round((now - Date.parse(c.startTime)) / 1000)) : null,
        fromName: c.fromName || null,
      }));
    lastQueueWaiting = { at: now, calls, rawCount: active.length, error: null, queueName: customerServiceQueueName,
      sample: active.slice(0, 5).map(c => ({ status: c.telephonyStatus, direction: c.direction, startTime: c.startTime, answeredByAgent: answered.has(c.telephonySessionId) })) };
  } catch (e) {
    lastQueueWaiting = { ...lastQueueWaiting, at: now, error: e.message };
  }
  return lastQueueWaiting;
}

async function fetchAccountPresenceMap() {
  const data = await rcGet('/restapi/v1.0/account/~/presence', { detailedTelephonyState: true });
  const presenceMap = {};
  for (const rec of (data.records || [])) {
    const extId = String(
      (rec.extension && rec.extension.id) ||
      rec.extensionId ||
      rec.id ||
      ''
    );
    if (extId) presenceMap[extId] = rec;
  }
  return presenceMap;
}

// Wraps fetchAccountPresenceMap with retry on rate-limit errors.
// rcGet() already sets a 65 s global pause when it hits a 429, so subsequent
// calls (including retries here) will automatically wait.  We just retry.
async function fetchAccountPresenceMapWithRetry(maxRetries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fetchAccountPresenceMap();
    } catch (e) {
      lastErr = e;
      if (!isRateLimitError(e, e.rcData)) throw e; // Non-rate-limit → bail immediately
      // rcGet already set _rcRateLimitedUntil; next fetchAccountPresenceMap call
      // will auto-wait for the global pause before hitting RC again.
      console.warn(`⏳ Presence fetch rate-limited (attempt ${attempt}/${maxRetries}), will retry after global pause clears…`);
    }
  }
  throw lastErr;
}

// Batch 465: the whole RC directory is cached for 10 minutes (one in-flight load shared), so a search is instant after the first.
let _rcDir = { at: 0, rows: null, p: null };
async function loadRCDirectory() {
  if (_rcDir.rows && Date.now() - _rcDir.at < 10 * 60 * 1000) return _rcDir.rows;
  if (_rcDir.p) return _rcDir.p;
  _rcDir.p = (async () => {
    let all = [], page = 1;
    while (true) {
      const d = await rcGet('/restapi/v1.0/account/~/extension', { status: 'Enabled', type: 'User', perPage: 200, page });
      all = all.concat(d.records || []);
      if (!d.navigation || !d.navigation.nextPage) break;
      page++;
      await sleep(300);
    }
    _rcDir.rows = all.map(r => ({ id: String(r.id), name: r.name || '', extension: r.extensionNumber || '', email: (r.contact && r.contact.email) || '' }));
    _rcDir.at = Date.now();
    return _rcDir.rows;
  })().finally(() => { _rcDir.p = null; });
  return _rcDir.p;
}
async function searchRCUsers(query) {
  try {
    const rows = await loadRCDirectory();
    const q = String(query || '').toLowerCase();
    return rows.filter(r => r.name.toLowerCase().includes(q) || r.extension.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)).slice(0, 15);
  } catch(e) { console.error('❌ searchRCUsers:', e.message); return _rcDir.rows ? _rcDir.rows.filter(r => r.name.toLowerCase().includes(String(query || '').toLowerCase())).slice(0, 15) : []; }
}

async function resolveAgentRcIds() {
  const agents = await getMonitoredAgents();
  for (const agent of agents.filter(a => !a.rc_id)) {
    try {
      const d = await rcGet('/restapi/v1.0/account/~/extension', {
        extensionNumber: agent.extension, status: 'Enabled'
      });
      if (d.records && d.records.length > 0) {
        await updateAgentRcId(agent.extension, String(d.records[0].id));
        console.log(`✅ Resolved ${agent.name} → ${d.records[0].id}`);
      }
      await sleep(1500);
    } catch(e) { console.error(`❌ Resolve ext ${agent.extension}:`, e.message); }
  }
}

async function fetchPresenceForAll(force = false) {
  if (presenceSyncPromise && !force) {
    console.log('⏭️ Presence sync already running, reusing current run');
    return presenceSyncPromise;
  }

  presenceSyncPromise = (async () => {
    await resolveAgentRcIds();
    const agents = (await getMonitoredAgents()).filter(a => a.rc_id);
    if (!agents.length) return;
    console.log(`📡 Presence fetch: ${agents.length} agents via account presence snapshot`);
    const fetchedAt = new Date().toISOString();
    const queueStatuses = await fetchQueueStatuses().catch(() => lastQueueStatuses || {});
    const presenceMap = await fetchAccountPresenceMapWithRetry();
    const snapshot = { ...lastLiveStatusSnapshot };

    for (const agent of agents) {
      try {
        const data = presenceMap[agent.rc_id];
        if (!data) {
          console.warn(`⚠️ Presence missing for ${agent.name} (${agent.rc_id})`);
          continue;
        }
        const queueInfo = mergeQueueInfoWithPresence(
          queueStatuses[agent.rc_id] || lastQueueStatuses[agent.rc_id] || null,
          data
        );
        if (queueInfo) lastQueueStatuses[agent.rc_id] = queueInfo;
        const status = deriveDisplayStatus(data, queueInfo);
        const prevEntry = snapshot[agent.rc_id];
        const { changed, nextEntry } = await upsertSnapshotEntry(agent, data, queueInfo, fetchedAt, 'poll');
        snapshot[agent.rc_id] = nextEntry;
        if (changed) {
          console.log(`✅ ${agent.name}: ${prevEntry ? prevEntry.displayStatus : '--'} → ${status} (${nextEntry.queueStatus})`);
        }
      } catch(e) {
        console.error(`❌ Presence ${agent.name}:`, e.message);
        if (snapshot[agent.rc_id]) {
          snapshot[agent.rc_id] = {
            ...snapshot[agent.rc_id],
            stale: true,
            staleReason: isRateLimitError(e) ? 'rate_limited' : 'fetch_failed'
          };
        }
      }
    }
    lastLiveStatusSnapshot = snapshot;
    lastLiveStatusAt = Date.now();
    console.log('✅ Presence snapshot saved');
  })().catch(e => {
    console.error('❌ fetchPresenceForAll:', e.message);
  }).finally(() => {
    presenceSyncPromise = null;
  });

  return presenceSyncPromise;
}

async function fetchCallLogs(force = false) {
  if (callLogSyncPromise) {
    console.log('⏭️ Call log sync already running, reusing current run');
    return callLogSyncPromise;
  }

  if (!force && lastCallLogSyncAt && Date.now() - lastCallLogSyncAt < CALL_LOG_SYNC_MIN_INTERVAL_MS) {
    console.log('⏭️ Call log sync skipped; last snapshot is still fresh');
    return { skipped: true };
  }

  callLogSyncPromise = (async () => {
    const agents = (await getMonitoredAgents()).filter(a => a.rc_id);
    if (!agents.length) return;
    // Use IST midnight as start of shift day
    const istMidnight = new Date(new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}) + 'T00:00:00+05:30');
    const istNextMidnight = new Date(istMidnight.getTime() + 86400000);
    // Session 42: always re-read YESTERDAY (IST) too. IST midnight falls at
    // ~13:30 US Central -- mid-shift -- and this sync used to only ever
    // look at "today (IST)", so any call that landed in RingCentral's log
    // after the last tick before midnight (or during a missed/failed tick)
    // was never picked up again. Verified against RC's own call log for
    // Sep 21-27: e.g. 8 of Henry's 82 calls were missing, 3 of them in the
    // last 10 min before IST midnight. The insert below is INSERT OR IGNORE,
    // so re-reading yesterday only ever adds what was missed.
    const syncFrom = new Date(istMidnight.getTime() - 86400000);
    console.log(`📞 Fetching calls from ${syncFrom.toISOString()} (yesterday+today IST)`);
    const pendingLogs = [];
    const failedAgents = [];
    try {
      pendingLogs.push(...await fetchAccountQueueAbandonCalls(istMidnight, agents));
    } catch (e) {
      console.error('❌ Account call log abandon sync:', e.message);
    }
    let imported = 0;
    let successfulAgents = 0;
    for (const agent of agents) {
      let attempts = 0;
      while (attempts < 2) {
        attempts++;
        try {
          await sleep(2500);
          const calls = await listExtensionCallLogRecords(agent.rc_id, {
            dateFrom: syncFrom.toISOString(),
            dateTo: istNextMidnight.toISOString(),
            perPage: 250,
            view: 'Detailed',
            type: 'Voice' // Session 42: faxes ("Received"/"Sent") were being counted as calls
          });
          for (const call of calls) {
            const { ringDuration, holdDuration, transferred, isVoicemail } = parseCallDetails(call);
            pendingLogs.push({
              agentId: agent.rc_id,
              agentName: agent.name,
              callId: call.id,
              direction: inferAgentScopedDirection(agent, call, normalizeRecordedDirection(call.direction, null)),
              result: call.result,
              duration: call.duration || 0,
              ringDuration,
              holdDuration,
              transferred,
              isVoicemail,
              fromNumber: call.from?.phoneNumber || call.from?.extensionNumber || null,
              toNumber: call.to?.phoneNumber || call.to?.extensionNumber || null,
              queueName: call.to?.name || null,
              startTime: call.startTime
            });
            imported++;
          }
          successfulAgents++;
          console.log(`✅ ${agent.name}: ${calls.length} calls today`);
          break;
        } catch (e) {
          if (attempts < 2 && isRateLimitError(e, e.rcData)) {
            console.warn(`⏳ Call log retry for ${agent.name} after rate limit`);
            await sleep(8000);
            continue;
          }
          console.error(`❌ Call log ${agent.name}:`, e.message);
          failedAgents.push(agent.name);
          break;
        }
      }
    }
    const hadGoodSnapshot = lastSuccessfulCallLogSyncAt > 0;
    const shouldPreserveExisting = hadGoodSnapshot && failedAgents.length > 0;

    if (pendingLogs.length === 0) {
      console.warn('⚠️ No call logs gathered; keeping existing snapshot');
      lastCallLogSyncAt = Date.now();
      return { imported: 0, preserved: true };
    }

    if (shouldPreserveExisting) {
      console.warn(`⚠️ Preserving previous call log snapshot; partial sync hit ${failedAgents.length} failed agents`);
      lastCallLogSyncAt = Date.now();
      return { imported, preserved: true, failedAgents };
    }

    await replaceCallLogsRange(syncFrom.toISOString(), istNextMidnight.toISOString(), pendingLogs);
    lastCallLogSyncAt = Date.now();
    lastSuccessfulCallLogSyncAt = lastCallLogSyncAt;
    console.log(`✅ Call logs synced: ${imported} agent-scoped calls`);
    return { imported, preserved: false, failedAgents, successfulAgents };
  })().catch(e => {
    console.error('❌ fetchCallLogs:', e.message);
    return { imported: 0, preserved: true, error: e.message };
  }).finally(() => {
    callLogSyncPromise = null;
  });

  return callLogSyncPromise;
}

/**
 * Session 42: one-time (re-runnable) repair of call_logs from RingCentral's
 * own call log for the last `days` days, per monitored agent. Fills every
 * gap the old today-only sync left behind (see fetchCallLogs above), and
 * AditKB's RingCentral mirror can't be used for this -- it stopped
 * updating on 2026-09-08. INSERT OR IGNORE, so it never duplicates or
 * overwrites. One paginated request per agent (perPage 1000), paced for
 * RC's rate limits.
 */
async function repairCallLogs(days = 45) {
  const agents = (await getMonitoredAgents()).filter(a => a.rc_id);
  const dateFrom = new Date(Date.now() - days * 86400000);
  const dateTo = new Date();
  let added = 0, fetched = 0;
  const failed = [];
  for (const agent of agents) {
    try {
      await sleep(6000);
      const params = {
        dateFrom: dateFrom.toISOString(), dateTo: dateTo.toISOString(),
        perPage: 1000, view: 'Detailed', type: 'Voice',
      };
      let calls;
      try { calls = await listExtensionCallLogRecords(agent.rc_id, params); }
      catch (e) {
        if (!isRateLimitError(e, e.rcData)) throw e;
        console.warn(`⏳ Call repair ${agent.name}: rate limited, retrying in 65s`);
        await sleep(65000);
        calls = await listExtensionCallLogRecords(agent.rc_id, params);
      }
      fetched += calls.length;
      const logs = calls.map(call => {
        const { ringDuration, holdDuration, transferred, isVoicemail } = parseCallDetails(call);
        return {
          agentId: agent.rc_id, agentName: agent.name, callId: call.id,
          direction: inferAgentScopedDirection(agent, call, normalizeRecordedDirection(call.direction, null)),
          result: call.result, duration: call.duration || 0,
          ringDuration, holdDuration, transferred, isVoicemail,
          fromNumber: call.from?.phoneNumber || call.from?.extensionNumber || null,
          toNumber: call.to?.phoneNumber || call.to?.extensionNumber || null,
          queueName: call.to?.name || null, startTime: call.startTime,
        };
      });
      const before = await countCallLogsForAgentSince(agent.rc_id, dateFrom.toISOString());
      await replaceCallLogsRange(dateFrom.toISOString(), dateTo.toISOString(), logs);
      const after = await countCallLogsForAgentSince(agent.rc_id, dateFrom.toISOString());
      added += Math.max(0, after - before);
      console.log(`🔧 Call repair ${agent.name}: RC ${calls.length}, added ${after - before}`);
    } catch (e) {
      failed.push(agent.name);
      console.error(`❌ Call repair ${agent.name}: ${e.message}`);
    }
  }
  return { days, fetched, added, failed };
}

// Batch 166b: one agent's inbound / outbound call counts for a window, read straight from RingCentral (used by the bonus
// for months the tool's own call copy no longer holds). Same direction rules as the call log sync.
async function agentCallCountsFromRC(agent, fromIso, toIso) {
  const params = { dateFrom: fromIso, dateTo: toIso, perPage: 1000, view: 'Detailed', type: 'Voice' };
  let calls;
  try { calls = await listExtensionCallLogRecords(agent.rc_id, params); }
  catch (e) {
    if (!isRateLimitError(e, e.rcData)) throw e;
    await sleep(65000);
    calls = await listExtensionCallLogRecords(agent.rc_id, params);
  }
  let inbound = 0, answered = 0, outbound = 0, missed = 0;
  for (const call of calls) {
    const dir = inferAgentScopedDirection(agent, call, normalizeRecordedDirection(call.direction, null));
    const { isVoicemail } = parseCallDetails(call);
    const r = String(call.result || '').trim().toLowerCase();
    const miss = r === 'missed' || r === 'abandoned';
    // Batch 172: 'Answered Elsewhere' is a queue ring another agent picked up, not a call this agent took.
    if (dir === 'Inbound') { inbound++; if (miss) missed++; else if (!isVoicemail && r !== 'voicemail' && r !== 'answered elsewhere') answered++; }
    else if (dir === 'Outbound') outbound++;
  }
  return { inbound, answered, missed, outbound, records: calls.length };
}

async function fetchLiveCallStatus() {
  try {
    const hasSnapshot = Object.keys(lastLiveStatusSnapshot).length > 0;

    // Important: /api/live-status must be read-only.
    // Browser refreshes should not trigger new RingCentral presence pulls,
    // otherwise the UI itself causes rate limiting and stale data.
    if (!hasSnapshot && !presenceSyncPromise) {
      void fetchPresenceForAll();
    }
    return lastLiveStatusSnapshot;
  } catch(e) { return lastLiveStatusSnapshot || {}; }
}

async function handleWebhookNotification(payload) {
  try {
    const agentMap = await getAgentMap();
    const event = payload.event || '';
    const body = payload.body || {};
    const fetchedAt = payload.timestamp || new Date().toISOString();

    if (event.includes('/call-queues/') && Array.isArray(body.records)) {
      console.log(`📨 Queue webhook: ${body.records.length} record(s)`);
      for (const rec of body.records) {
        const agentId = String(rec.member && rec.member.id || '');
        if (!agentId || !agentMap[agentId]) continue;
        lastQueueStatuses[agentId] = {
          ...(lastQueueStatuses[agentId] || {}),
          acceptQueueCalls: rec.acceptQueueCalls === true,
          acceptCurrentQueueCalls: rec.acceptCurrentQueueCalls === true
        };
        lastQueueStatusAt = Date.now();
        const existing = lastLiveStatusSnapshot[agentId];
        if (!existing) continue;
        const agent = agentMap[agentId];
        await upsertSnapshotEntry(agent, existing, lastQueueStatuses[agentId], fetchedAt, 'queue-webhook');
      }
      return;
    }

    const accountPresence = body.extensionId || body.presenceStatus || body.telephonyStatus;
    if (event.includes('/account/~/presence') || accountPresence) {
      console.log(`📨 Presence webhook: ${body.extensionId || body.id || 'unknown'}`);
      const agentId = String(body.extensionId || body.id || '');
      if (!agentId || !agentMap[agentId]) return;
      const agent = agentMap[agentId];
      const existing = lastLiveStatusSnapshot[agentId] || {};
      const merged = {
        ...existing,
        ...body,
        presenceStatus: body.presenceStatus ?? existing.presenceStatus,
        telephonyStatus: body.telephonyStatus ?? existing.telephonyStatus,
        userStatus: body.userStatus ?? existing.userStatus,
        dndStatus: body.dndStatus ?? existing.dndStatus,
        activeCalls: body.activeCalls ?? existing.activeCalls ?? []
      };
      const queueInfo = mergeQueueInfoWithPresence(lastQueueStatuses[agentId] || null, merged);
      if (queueInfo) {
        lastQueueStatuses[agentId] = queueInfo;
        lastQueueStatusAt = Date.now();
      }
      await upsertSnapshotEntry(agent, merged, queueInfo, fetchedAt, 'presence-webhook');
    }
  } catch (e) {
    console.error('❌ handleWebhookNotification:', e.message);
  }
}

function getFallbackSyncMs() {
  return FALLBACK_SYNC_MS;
}

function getCallSyncStatus() {
  return {
    lastSyncAt: lastCallLogSyncAt || null,
    lastSuccessAt: lastSuccessfulCallLogSyncAt || null,
    syncIntervalMs: CALL_LOG_SYNC_MIN_INTERVAL_MS,
    isSyncing: !!callLogSyncPromise
  };
}

// ── Missed Call Polling ───────────────────────────────────────────────────
/**
 * Try to fetch a voicemail transcript from RC message store for a given call.
 * RC populates vmTranscription when AI transcription is available.
 */
async function fetchVoicemailTranscript(callerNumber, startTimeIso, extensionId = '~') {
  try {
    const dateFrom = new Date(new Date(startTimeIso).getTime() - 30000).toISOString();
    const dateTo   = new Date(new Date(startTimeIso).getTime() + 5 * 60 * 1000).toISOString();
    const data = await rcGet(`/restapi/v1.0/account/~/extension/${extensionId}/message-store`, {
      messageType: 'VoiceMail',
      dateFrom,
      dateTo,
      perPage: 20,
    });
    const messages = data.records || [];
    const stripped = (callerNumber || '').replace(/\D/g, '');
    const match = messages.find(m => (m.from?.phoneNumber || '').replace(/\D/g, '') === stripped)
               || messages[0];
    return match?.vmTranscription || null;
  } catch (e) {
    console.warn('⚠ fetchVoicemailTranscript:', e.message);
    return null;
  }
}

/**
 * Fetch voice calls that ended as Missed or Voicemail in the last N minutes,
 * optionally filtered to a specific queue extension number (e.g. '1025').
 * Uses view=Detailed to get legs, which lets us determine:
 *   - whether the call went through a queue (queue-abandoned)
 *   - which agents rang and for how long (with real agent names)
 *   - whether voicemail was left + transcript
 */
// In-memory cache of the last raw records returned by fetchRecentMissedCalls.
// Updated every poll; read by getLastRawRecords() so the debug UI doesn't
// need an extra RC API call just to display the raw log.
let _lastRawRecordsCache = [];
let _lastRawRecordsFetchedAt = null;
function getLastRawRecords() {
  return { records: _lastRawRecordsCache, fetchedAt: _lastRawRecordsFetchedAt };
}

async function fetchRecentMissedCalls(minutesBack = 3, queueExtFilter = null, knownDidDigits = '', agentExtensions = []) {
  const dateFrom = new Date(Date.now() - minutesBack * 60 * 1000);
  // Strategy: use the EXTENSION-LEVEL call log for the CS queue extension.
  // The account-level call log (/account/~/call-log) ignores the `result` filter
  // and returns ALL call types (outbound connected calls, etc.), so the client-side
  // `result=missed/voicemail` check never finds anything.
  // The extension-level log (/extension/{id}/call-log) scopes to just that queue's
  // calls and the `result=Missed,Voicemail` filter works correctly there.
  //
  // Fallback: if the queue extension ID isn't resolved yet, fall back to the
  // account-level log (which was the prior behavior, still broken, but won't error).
  //
  // rcGet() automatically waits for any active global rate-limit pause and marks
  // a 65s pause on 429, so retries here just re-invoke after the pause clears.
  let records;
  {
    const params = { dateFrom: dateFrom.toISOString(), type: 'Voice', result: 'Missed,Voicemail', view: 'Detailed', perPage: 100 };

    // Ensure queue ID is resolved before attempting extension-level fetch
    if (!customerServiceQueueId) {
      try { await findQueueId(); } catch(e) { /* non-fatal, will use account-level below */ }
    }

    const fetchFn = customerServiceQueueId
      ? () => listExtensionCallLogRecords(customerServiceQueueId, params)
      : () => listAccountCallLogRecords(params);

    const fetchLabel = customerServiceQueueId
      ? `ext/${customerServiceQueueId}` : 'account';

    let attempt = 0;
    while (true) {
      try {
        records = await fetchFn();
        console.log(`📞 [missed-poll] Fetched from ${fetchLabel}: ${records.length} records`);
        break;
      } catch(e) {
        attempt++;
        if (isRateLimitError(e, e.rcData) && attempt <= 2) {
          console.warn(`⏳ Missed-call poll rate limited (attempt ${attempt}/2), retrying after global pause clears…`);
          await sleep(500);
        } else {
          throw e;
        }
      }
    }
  }

  // Build extension → agent name lookup from monitored agents
  let extToAgent = {};
  try {
    const agents = (await getMonitoredAgents()).filter(a => a.extension);
    for (const a of agents) extToAgent[String(a.extension)] = a;
  } catch(e) { /* non-fatal */ }

  // Cache raw records for the debug panel (no extra RC API call needed)
  _lastRawRecordsCache = records.map(call => ({
    id:        call.id,
    result:    call.result,
    direction: call.direction,
    startTime: call.startTime,
    duration:  call.duration,
    ageSeconds: Math.round((Date.now() - new Date(call.startTime).getTime()) / 1000),
    from: { name: call.from?.name, phoneNumber: call.from?.phoneNumber, extensionNumber: call.from?.extensionNumber },
    to:   { name: call.to?.name,   phoneNumber: call.to?.phoneNumber,   extensionNumber: call.to?.extensionNumber },
    legCount: (call.legs || []).length,
    legs: (call.legs || []).slice(0, 6).map(l => ({
      action: l.action, type: l.type, duration: l.duration,
      extName: l.extension?.name, extNumber: l.extension?.extensionNumber, extType: l.extension?.type,
      toExtNumber: l.to?.extensionNumber,
    })),
  }));
  _lastRawRecordsFetchedAt = new Date().toISOString();

  // Debug: log first few records so we can verify filter results in Railway logs
  for (const call of records.slice(0, 8)) {
    console.log(`  · id=${call.id} from.ext=${call.from?.extensionNumber||'-'} from.ph=${call.from?.phoneNumber||'-'} to.ext=${call.to?.extensionNumber || '-'} to.name="${call.to?.name || ''}" legs=${(call.legs||[]).length} result=${call.result} age=${Math.round((Date.now()-new Date(call.startTime).getTime())/1000)}s`);
  }

  // ── Secondary leg fetch ──────────────────────────────────────────────────────
  // The queue extension call log is missing real agent routing legs for two cases:
  //   1. Internal-extension callers (ext-to-queue): RC returns 0 legs entirely.
  //   2. Some queue calls: RC returns legs but ALL legs reference only the queue
  //      extension itself (e.g. both legs show ext=1025 instead of the ringing agents).
  //      Confirmed from logs: id=AMZ14zwNvXHTis1A, legs(2) both "ext=1025", [agent-legs-none].
  // Fix: for ANY missed call with >8s ring time where no agent leg is identifiable,
  // fetch the account-level call log by sessionId/time-window which has full routing legs.
  const _queueExtForFilter = queueExtFilter ? String(queueExtFilter) : null;
  const noLegMissed = records.filter(c => {
    const legs = c.legs || [];
    if ((c.duration || 0) <= 8) return false;
    if (legs.length === 0) return true; // case 1: no legs at all
    // case 2: has legs but all legs only reference the queue extension (no agent ext)
    const hasAgentLeg = legs.some(l => {
      const extNum = String(l.extension?.extensionNumber || l.to?.extensionNumber || '');
      return extNum && (!_queueExtForFilter || extNum !== _queueExtForFilter);
    });
    return !hasAgentLeg;
  });
  if (noLegMissed.length > 0) {
    console.log(`📞 [secondary-fetch] ${noLegMissed.length} record(s) needing account-level leg fetch (0 legs OR all legs are queue-ext only)`);
    for (const call of noLegMissed) {
      try {
        const callStart = new Date(call.startTime);
        const windowFrom = new Date(callStart.getTime() - 10 * 1000).toISOString(); // 10s before
        const windowTo   = new Date(callStart.getTime() + 5 * 60 * 1000).toISOString(); // 5min after

        // Fetch account-level call log for the narrow time window around the missed call.
        // The account-level log includes full routing legs even for internal-extension callers.
        const acctData = await rcGet('/restapi/v1.0/account/~/call-log', {
          dateFrom: windowFrom,
          dateTo:   windowTo,
          type:     'Voice',
          view:     'Detailed',
          direction: 'Inbound',
          perPage:  50,
        });
        const acctRecords = acctData?.records || [];

        // Match by sessionId (most reliable), then by call.id, then by caller+time proximity.
        // Prefer a match whose legs contain at least one non-queue agent extension.
        const _hasAgentLeg = (r) => (r.legs || []).some(l => {
          const extNum = String(l.extension?.extensionNumber || l.to?.extensionNumber || '');
          return extNum && (!_queueExtForFilter || extNum !== _queueExtForFilter);
        });

        let match = acctRecords.find(r =>
          (call.sessionId && r.sessionId === call.sessionId) && _hasAgentLeg(r)
        );
        if (!match) {
          match = acctRecords.find(r =>
            (call.sessionId && r.sessionId === call.sessionId) ||
            r.id === call.id
          );
        }
        // Last resort: match by caller extension + overlapping time window
        if (!match && call.from?.extensionNumber) {
          const callerExt = String(call.from.extensionNumber);
          const callStartMs = new Date(call.startTime).getTime();
          match = acctRecords.find(r =>
            String(r.from?.extensionNumber || '') === callerExt &&
            Math.abs(new Date(r.startTime).getTime() - callStartMs) < 30000 &&
            _hasAgentLeg(r)
          );
        }

        const legCount = (match?.legs || []).length;
        const agentLegsInMatch = match ? (match.legs || []).filter(l => {
          const extNum = String(l.extension?.extensionNumber || l.to?.extensionNumber || '');
          return extNum && (!_queueExtForFilter || extNum !== _queueExtForFilter);
        }).length : 0;
        console.log(`📞 [secondary-fetch] id=${call.id} session=${call.sessionId||'?'} acctRecords=${acctRecords.length} match=${!!match} matchLegs=${legCount} agentLegs=${agentLegsInMatch} from.ext=${call.from?.extensionNumber||'?'}`);

        if (match && legCount > 0) {
          call.legs = match.legs; // replace queue-only legs with full routing data
        }
      } catch(e) {
        console.warn(`📞 [secondary-fetch] id=${call.id} failed: ${e.message}`);
      }
    }
  } else {
    const legSummary = records.slice(0, 4).map(c => `id=${c.id} legs=${(c.legs||[]).length}`).join(', ');
    if (legSummary) console.log(`📞 [legs-check] ${legSummary}`);
  }

  const queueExtStr  = queueExtFilter ? String(queueExtFilter) : null;
  const agentExtSet  = new Set((agentExtensions || []).map(String).filter(Boolean));

  // Classify each record as a queue call, a direct agent call, or neither.
  // Returns null for non-matching records.
  const classify = (call) => {
    const toExt        = String(call.to?.extensionNumber || '');
    const legs         = call.legs || [];
    const toName       = call.to?.name || '';
    const toPhoneDigits = (call.to?.phoneNumber || '').replace(/\D/g, '');

    // ── Queue match ──────────────────────────────────────────────────────────
    if (queueExtStr) {
      // 1. Call placed directly to the queue extension number
      if (toExt === queueExtStr) return 'queue';
      // 2. Any routing leg passed through the queue extension
      if (legs.some(l =>
        String(l.to?.extensionNumber   || '') === queueExtStr ||
        String(l.extension?.extensionNumber || '') === queueExtStr
      )) return 'queue';
      // 3. RC name on call.to.name matches the CS queue (name-based fallback)
      if (toName && isCustomerServiceLabel(toName)) {
        console.log(`📞 [queue-match] name fallback: id=${call.id} to.name="${toName}"`);
        return 'queue';
      }
      // 4. DID phone number matches MISSED_CALL_DID (most reliable DID fallback)
      if (knownDidDigits && toPhoneDigits && toPhoneDigits === knownDidDigits) {
        console.log(`📞 [queue-match] DID phone fallback: id=${call.id} to.phone=${call.to?.phoneNumber}`);
        return 'queue';
      }
    }

    // ── Direct agent match ───────────────────────────────────────────────────
    // Call went straight to a monitored agent's personal extension (bypassed queue).
    if (agentExtSet.size > 0 && toExt && agentExtSet.has(toExt)) return 'direct';

    return null;
  };

  // Filter and tag records
  const filtered = records
    .map(call => ({ call, matchType: classify(call) }))
    .filter(({ matchType }) => matchType !== null);

  // Hard-filter: only process calls that have definitively ended as Missed or Voicemail.
  // The RC API `result=Missed,Voicemail` filter can return in-progress calls when
  // individual legs were missed even though the overall call is still routing.
  const MIN_CALL_AGE_MS = 30 * 1000; // wait 30s after call start, ensures routing is complete
  const now = Date.now();
  const completed = filtered.filter(({ call }) => {
    const result   = (call.result || '').toLowerCase();
    const callAge  = now - new Date(call.startTime).getTime();
    const duration = call.duration ?? -1;
    if (result !== 'missed' && result !== 'voicemail') return false;
    if (callAge < MIN_CALL_AGE_MS) return false;
    if (duration === 0 && callAge < 3 * 60 * 1000) return false;
    return true;
  });

  const results = [];
  for (const { call, matchType } of completed) {
    const isDirect = matchType === 'direct';
    const legs = call.legs || [];

    // Queue detection, check action, type, extension name, AND extension type.
    // RC legs for queue routing often have action='Phone Call' with an extension
    // whose name contains "Queue" (e.g. "Customer Service + VoIP Queue").
    // Also consider a direct call to the monitored queue ext as "in queue".
    const wasInQueueFromLegs = legs.some(l => {
      const a       = (l.action            || '').toLowerCase();
      const t       = (l.type              || '').toLowerCase();
      const eName   = (l.extension?.name   || '').toLowerCase();
      const eType   = (l.extension?.type   || '').toLowerCase();
      const extNum  = String(l.extension?.extensionNumber || '');
      return a.includes('queue') ||
             t.includes('queue') ||
             a === 'holdabandon' ||
             a === 'hold abandon' ||
             eName.includes('queue') ||
             eType === 'queue' ||
             eType === 'departmentextension' ||
             // If the leg destination IS the monitored queue ext, it's in-queue by definition
             (queueExtStr && extNum === queueExtStr);
    });
    // DID fallback: no legs (caller bailed before routing) but name or DID matched.
    const toPhoneDigits = (call.to?.phoneNumber || '').replace(/\D/g, '');
    const wasInQueueFromName = !wasInQueueFromLegs && !isDirect && legs.length === 0 && (
      isCustomerServiceLabel(call.to?.name || '') ||
      (knownDidDigits && toPhoneDigits && toPhoneDigits === knownDidDigits)
    );
    // Direct agent calls never count as "in queue" even if they somehow matched a leg
    const wasInQueue = !isDirect && (wasInQueueFromLegs || wasInQueueFromName);

    // Agent ring legs: legs that rang a specific extension (not the queue ext itself).
    // For external callers RC puts the agent extension in l.extension.extensionNumber.
    // For INTERNAL callers (ext-to-queue) RC puts it in l.to.extensionNumber instead,
    // so we fall back to l.to when l.extension is absent or has no extensionNumber.
    const _excludedActions = new Set(['voicemail', 'vmgreeting', 'holdabandon', 'hold abandon', 'faxreceive']);
    const _agentExtFromLeg = (l) => {
      const extNum = String(l.extension?.extensionNumber || l.to?.extensionNumber || '');
      const isQueueExt = queueExtStr && extNum === queueExtStr;
      return extNum && !isQueueExt ? extNum : '';
    };

    // Primary: legs with action explicitly indicating ringing/calling
    let agentRingLegs = legs.filter(l => {
      const a = (l.action || '').toLowerCase();
      return (a === 'phone call' || a === 'ring') && _agentExtFromLeg(l);
    });

    // Fallback: if primary yields nothing, accept any leg with a non-queue extension
    // (excluding voicemail/hold legs). This handles calls where RC uses unexpected action types.
    if (agentRingLegs.length === 0 && legs.length > 0) {
      agentRingLegs = legs.filter(l => {
        const a = (l.action || '').toLowerCase();
        return _agentExtFromLeg(l) && !_excludedActions.has(a);
      });
      if (agentRingLegs.length > 0) {
        const legSummary = legs.map(l => `action="${l.action}" ext=${l.extension?.extensionNumber||l.to?.extensionNumber||'?'}`).join(' | ');
        console.log(`📞 [agent-legs-fallback] id=${call.id} strict filter found 0, fallback found ${agentRingLegs.length}. Legs: ${legSummary}`);
      }
    }

    // Debug: always log legs when agent detection yields nothing (helps diagnose new edge cases)
    if (agentRingLegs.length === 0 && legs.length > 0) {
      const legSummary = legs.map(l => `action="${l.action}" ext=${l.extension?.extensionNumber||l.to?.extensionNumber||'?'} dur=${l.duration||0}s`).join(' | ');
      console.log(`📞 [agent-legs-none] id=${call.id} duration=${call.duration}s legs(${legs.length}): ${legSummary}`);
    }

    // Voicemail: call.result or any leg action indicates VM
    const isVoicemail = call.result === 'Voicemail' ||
      legs.some(l => (l.action || '').toLowerCase().includes('voicemail') ||
                     (l.action || '').toLowerCase() === 'vmgreeting');

    // Ring times
    const totalSecs     = call.duration || 0;
    const agentRingSecs = agentRingLegs.reduce((s, l) => s + (l.duration || 0), 0);

    // Rich agent details: deduplicated by extension number.
    // Prefer l.extension for the ext/name/id, fall back to l.to for internal calls.
    const agentDetails = [...new Map(
      agentRingLegs
        .map(l => {
          const extNum = String(l.extension?.extensionNumber || l.to?.extensionNumber || '');
          if (!extNum) return null;
          const agent  = extToAgent[extNum];
          const name   = agent?.name || l.extension?.name || l.to?.name || `Ext ${extNum}`;
          return [extNum, {
            extNumber: extNum,
            name,
            rcId:      String(l.extension?.id || agent?.rc_id || ''),
            chatId:    agent?.chat_id || '',   // Google Chat user ID for @mentions
            duration:  l.duration || 0,
          }];
        })
        .filter(Boolean)
    ).values()];

    // Try to get voicemail transcript (only if VM, non-blocking)
    let vmTranscript = null;
    if (isVoicemail) {
      vmTranscript = await fetchVoicemailTranscript(call.from?.phoneNumber, call.startTime);
    }

    // For direct calls the destination IS the agent, surface them clearly
    const destExt  = String(call.to?.extensionNumber || '');
    const destAgent = isDirect && destExt ? (extToAgent[destExt] || null) : null;

    results.push({
      id:            call.id,
      sessionId:     call.sessionId,
      startTime:     call.startTime,
      totalSecs,
      agentRingSecs,
      isVoicemail,
      wasInQueue,
      isDirect,
      vmTranscript,
      result:        call.result,
      // For queue calls: the queue ext/name. For direct calls: the agent's ext/name.
      queueExt:      isDirect ? '' : destExt,
      queueName:     isDirect ? '' : (call.to?.name || ''),
      // For direct calls, surface the destination agent separately
      directAgent: isDirect ? {
        extNumber: destExt,
        name:      destAgent?.name || call.to?.name || `Ext ${destExt}`,
        rcId:      String(destAgent?.rc_id || ''),
      } : null,
      from: {
        name:   call.from?.name                || '',
        number: call.from?.phoneNumber         || '',
        // For internal callers (ext-to-queue) phoneNumber is blank, capture the ext instead
        extNumber: call.from?.extensionNumber  || '',
      },
      to: {
        name:   call.to?.name               || '',
        number: call.to?.phoneNumber        || '',
        ext:    call.to?.extensionNumber    || '',
      },
      agentDetails,
      agentNames: agentDetails.map(a => a.name),
    });
  }
  // Attach raw fetch count so callers can distinguish "API returned 0" from "filter matched 0"
  results._fetchedRaw = records.length;
  return results;
}

/**
 * Raw debug helper, returns the exact fields RC sends for recent Missed/VM calls,
 * with NO queue filtering applied. Use the /api/admin/debug-missed-raw endpoint
 * to call this and see what to.extensionNumber / to.name / to.phoneNumber look like
 * for DID calls so the filter can be tuned.
 */
async function fetchRawRecentMissedLog(minutesBack = 15) {
  const dateFrom = new Date(Date.now() - minutesBack * 60 * 1000).toISOString();
  const params = { dateFrom, type: 'Voice', result: 'Missed,Voicemail', view: 'Detailed', perPage: 50 };
  // Use extension-level log for the CS queue so the result filter actually works.
  // Account-level log ignores the `result` param and returns all call types.
  if (!customerServiceQueueId) {
    try { await findQueueId(); } catch(e) { /* fall through to account-level */ }
  }
  const records = customerServiceQueueId
    ? await listExtensionCallLogRecords(customerServiceQueueId, params)
    : await listAccountCallLogRecords(params);
  return records.map(call => ({
    id:          call.id,
    result:      call.result,
    direction:   call.direction,
    startTime:   call.startTime,
    duration:    call.duration,
    ageSeconds:  Math.round((Date.now() - new Date(call.startTime).getTime()) / 1000),
    from: {
      name:            call.from?.name,
      phoneNumber:     call.from?.phoneNumber,
      extensionNumber: call.from?.extensionNumber,
    },
    to: {
      name:            call.to?.name,
      phoneNumber:     call.to?.phoneNumber,
      extensionNumber: call.to?.extensionNumber,
    },
    legCount: (call.legs || []).length,
    legs: (call.legs || []).slice(0, 5).map(l => ({
      action:          l.action,
      type:            l.type,
      duration:        l.duration,
      extName:         l.extension?.name,
      extNumber:       l.extension?.extensionNumber,
      extType:         l.extension?.type,
      toExtNumber:     l.to?.extensionNumber,
    })),
  }));
}

// Backfill historical call data DIRECTLY into call_monthly_summary (never touches call_logs).
// Aggregates in-memory per agent per month, then upserts ~1 row per agent-month into the DB.
// fromMonth / toMonth are "YYYY-MM" strings, e.g. "2026-04" to "2026-06".
// Helper: fetch with a hard timeout so RC rate-limit 65s waits can't block forever
function fetchWithTimeout(promise, ms = 20000) {
  return Promise.race([
    promise,
    new Promise((_, rj) => setTimeout(() => rj(new Error(`timeout after ${ms}ms`)), ms))
  ]);
}

async function backfillCallHistory(fromMonth, toMonth, onSummary) {
  const agents = (await getMonitoredAgents()).filter(a => a.rc_id);
  if (!agents.length) return { agents: 0, calls: 0, months: 0, monthsList: [], summaries: [] };

  // Build ordered month list
  const months = [];
  let [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  while (fy < ty || (fy === ty && fm <= tm)) {
    months.push(`${fy}-${String(fm).padStart(2,'0')}`);
    fm++; if (fm > 12) { fm = 1; fy++; }
  }

  let totalCalls = 0;
  const summaries = [];

  for (const month of months) {
    const [y, mo] = month.split('-').map(Number);
    const dateFrom = new Date(`${month}-01T00:00:00+05:30`).toISOString();
    const nextY = mo === 12 ? y + 1 : y;
    const nextMo = mo === 12 ? 1 : mo + 1;
    const dateTo = new Date(`${nextY}-${String(nextMo).padStart(2,'0')}-01T00:00:00+05:30`).toISOString();

    for (const agent of agents) {
      try {
        await sleep(500); // shorter sleep, timeout handles rate limit hangs

        // If RC is rate-limited with >8s remaining, wait it out (max 70s) before calling
        const rlRemaining = Math.max(0, _rcRateLimitedUntil - Date.now());
        if (rlRemaining > 0) {
          const waitMs = Math.min(rlRemaining + 500, 70000);
          console.log(`⏳ Backfill waiting ${Math.ceil(waitMs/1000)}s for RC rate-limit to clear (${agent.name} ${month})…`);
          await sleep(waitMs);
        }

        // Fetch only first 2 pages (500 calls max per agent/month) with 20s timeout
        const calls = await fetchWithTimeout(
          (async () => {
            const recs = [];
            for (let page = 1; page <= 2; page++) {
              const data = await rcGet(
                `/restapi/v1.0/account/~/extension/${agent.rc_id}/call-log`,
                { dateFrom, dateTo, perPage: 250, view: 'Detailed', page }
              );
              recs.push(...(data.records || []));
              if (!data.navigation?.nextPage || !(data.records||[]).length) break;
            }
            return recs;
          })(),
          20000
        );

        // Aggregate in memory
        const m = { inbound:0, outbound:0, total:0, missed:0, inboundMissed:0, answeredInbound:0,
          inboundTalkTime:0, outboundTalkTime:0, totalTalkTime:0,
          transfers:0, holdTime:0, voicemails:0, ahtSum:0, ahtCount:0, ringSum:0, ringCount:0 };

        for (const call of calls) {
          const { ringDuration, holdDuration, transferred, isVoicemail } = parseCallDetails(call);
          const dir = inferAgentScopedDirection(agent, call, normalizeRecordedDirection(call.direction, null));
          const result = (call.result || '').toLowerCase();
          const dur = call.duration || 0;
          const isMissed = ['missed','abandoned'].includes(result);
          const isVm = isVoicemail || result === 'voicemail';
          const isAnswered = !isMissed && !isVm && dur > 0;

          m.total++;
          if (dir === 'Inbound')  m.inbound++;
          if (dir === 'Outbound') m.outbound++;
          if (isMissed) m.missed++;
          if (isMissed && dir === 'Inbound') m.inboundMissed++;
          if (isVm) m.voicemails++;
          if (transferred) m.transfers++;
          m.holdTime += holdDuration || 0;
          if (isAnswered) {
            if (dir === 'Inbound')  { m.inboundTalkTime += dur; m.answeredInbound++; }
            if (dir === 'Outbound')  m.outboundTalkTime += dur;
            m.totalTalkTime += dur; m.ahtSum += dur; m.ahtCount++;
          }
          if ((ringDuration||0) > 0) { m.ringSum += ringDuration; m.ringCount++; }
          totalCalls++;
        }

        const aht = m.ahtCount > 0 ? Math.round(m.ahtSum / m.ahtCount) : 0;
        const avgRing = m.ringCount > 0 ? Math.round(m.ringSum / m.ringCount) : 0;
        const row = { agentId: agent.rc_id, agentName: agent.name, month,
          inbound: m.inbound, outbound: m.outbound, total: m.total,
          missed: m.missed, inboundMissed: m.inboundMissed, answeredInbound: m.answeredInbound,
          inboundTalkTime: m.inboundTalkTime, outboundTalkTime: m.outboundTalkTime,
          totalTalkTime: m.totalTalkTime, ahtSeconds: aht,
          transfers: m.transfers, holdTime: m.holdTime, voicemails: m.voicemails, avgRingTime: avgRing };
        summaries.push(row);
        // Immediately persist each row as it's computed (don't wait until the end)
        if (typeof onSummary === 'function') await onSummary(row).catch(e => console.warn('⚠️ onSummary:', e.message));
        console.log(`📞 Backfill ${month} ${agent.name}: ${calls.length} calls → written to DB`);
      } catch(e) {
        console.error(`❌ Backfill ${month} ${agent.name}: ${e.message}, skipped`);
      }
    }
  }
  return { agents: agents.length, calls: totalCalls, months: months.length, monthsList: months, summaries };
}

// Audit Trail search (needs the "Read Audit Trail" permission on the RC app).
// Returns every record for the window, paging until the account runs out. Throws RC errors so callers can fall back.
async function fetchAuditTrail(fromIso, toIso, maxPages = 40) {
  const records = [];
  for (let page = 1; page <= maxPages; page++) {
    const resp = await rcCall('post', '/restapi/v1.0/account/~/audit-trail/search', {
      eventTimeFrom: fromIso, eventTimeTo: toIso, page, perPage: 250, includeAdmins: true, includeHidden: true,
    });
    const data = await resp.json();
    if (data && data.errorCode) { const err = new Error(data.message || data.errorCode); err.rcData = data; throw err; }
    const recs = (data && (data.records || data.data)) || [];
    records.push(...recs);
    const totalPages = data && data.paging && Number(data.paging.totalPages);
    if (!recs.length || (totalPages && page >= totalPages) || (!totalPages && recs.length < 250)) break;
  }
  return records;
}

// Batch 265: Call QA. A T1 agent's recorded calls for a window, and one recording's audio.
async function listRecordedCalls(extensionId, dateFrom, dateTo) {
  return listExtensionCallLogRecords(extensionId, { dateFrom, dateTo, withRecording: true, type: 'Voice', view: 'Simple', perPage: 250 });
}
async function fetchRecording(contentUri) {
  const r = await rcCall('get', contentUri);
  const buf = Buffer.from(await r.arrayBuffer());
  let mime = 'audio/mpeg'; try { mime = (r.headers && r.headers.get && r.headers.get('content-type')) || mime; } catch (e) { /* keep mp3 */ }
  return { buf, mime };
}

module.exports = {
  listRecordedCalls, fetchRecording, // Batch 265
  agentCallCountsFromRC, // Batch 166b
  fetchAuditTrail,
  rcGet, // Batch 187: 1025 Call Flow reads the company call log with legs
  fetchQueueWaiting, // Session 51
  repairCallLogs, // Session 42
  authenticate,
  ensureRealtimeSubscription,
  fetchPresenceForAll,
  fetchCallLogs,
  fetchQueueDashboardSummary,
  fetchQueueDashboardSummaryFast,
  searchRCUsers,
  fetchLiveCallStatus,
  handleWebhookNotification,
  liveEvents,
  getFallbackSyncMs,
  getCallSyncStatus,
  fetchRecentMissedCalls,
  fetchRawRecentMissedLog,
  getRcRateLimitState,
  getLastRawRecords,
  backfillCallHistory,
  // Session 23 -- exposed so server.js's AditKB-sourced historical call
  // sync can reuse the exact same call-shape parsing / agent-scoped
  // direction inference the live poller (fetchCallLogs) already uses,
  // instead of re-deriving it against a second copy of the logic.
  parseCallDetails,
  inferAgentScopedDirection,
  normalizeRecordedDirection,
};
