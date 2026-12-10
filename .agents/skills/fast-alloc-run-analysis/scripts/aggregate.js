// Allocation run aggregation for fast-alloc-run-analysis. Paste into `execute` (Code Mode).
// Read-only: only SAPRead TABLE_QUERY on ZFI_PROC_INST and ZFI_PROC_STEP.
// Set the four constants, run once, and use the returned object for every KPI.

const SID = "F4P";
const COMPANY = "1000", YEAR = "2025", PERIOD = "012", ALLOC = "1";
const INSTANCE = ""; // empty = latest instance of the run
const KNOWN_O_ROWS = {}; // optional: run -> "O" item count of a finished period, copied from an earlier result.json (phase3.references); saves about 100 queries per run

const arc = tools["ARC1-" + SID];
if (!arc) throw new Error("MCP server ARC1-" + SID + " is not available");

const read = (name, columns, where, maxRows) =>
  arc.SAPRead({ type: "TABLE_QUERY", name, columns, where, maxRows });

// "20261209141102.6054980 " -> seconds since epoch (UTC); zero or empty -> null
const ts = (s) => {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\.\d+)?/.exec((s || "").trim());
  if (!m || m[1] === "0000") return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 + (m[7] ? +m[7] : 0);
};
const num = (s) => parseInt((s || "0").trim(), 10);

// 1. All instances of the run
const inst = (await read("ZFI_PROC_INST",
  ["INSTANCE_ID", "STATUS", "CREATED_BY", "STARTED_BY", "STARTED_AT", "ENDED_AT", "ERROR_MESSAGE",
   "TOTAL_STEPS", "COMPLETED_STEPS", "TOTAL_SUBSTEPS", "COMPLETED_SUBSTEPS", "PROCESS_PROGRESS",
   "TOTAL_DURATION", "EST_TOTAL_SECONDS", "EST_REMAIN_SECONDS", "CURRENT_STEP"],
  [{ field: "PARAM_VAL_1", op: "=", value: COMPANY }, { field: "PARAM_VAL_2", op: "=", value: YEAR },
   { field: "PARAM_VAL_3", op: "=", value: PERIOD }, { field: "PARAM_VAL_4", op: "=", value: ALLOC }],
  200)).rows;
inst.sort((a, b) => (ts(a.STARTED_AT) || 0) - (ts(b.STARTED_AT) || 0));
if (!inst.length) throw new Error("No instance found for " + [COMPANY, YEAR, PERIOD, ALLOC].join("/") + " in " + SID);
const chosen = INSTANCE ? inst.find((i) => i.INSTANCE_ID === INSTANCE) : inst[inst.length - 1];
if (!chosen) throw new Error("Instance " + INSTANCE + " does not belong to this run");
const ID = chosen.INSTANCE_ID;

// 2. Step headers (substep number 0): the step list
const stepHdr = (await read("ZFI_PROC_STEP",
  ["STEP_NUMBER", "STEP_TYPE", "DESCRIPTION", "STATUS", "STARTED_AT", "ENDED_AT", "ERROR_MESSAGE", "RETRY_COUNT"],
  [{ field: "INSTANCE_ID", op: "=", value: ID }, { field: "SUBSTEP_NUMBER", op: "=", value: "000000000000" }],
  200)).rows.sort((a, b) => a.STEP_NUMBER.localeCompare(b.STEP_NUMBER));

// 3. Substeps per step. Windows of substep numbers are split in half when the response is
// capped or too large, so the totals stay complete whatever the numbering looks like.
const COLS = ["STATUS", "STARTED_AT", "ENDED_AT", "RETRY_COUNT", "QUEUE_ID"];
const pad = (n) => String(n).padStart(12, "0");
let calls = 0;

async function window(step, lo, hi, out) {
  const cap = 5000;
  let res;
  try {
    calls++;
    res = await read("ZFI_PROC_STEP", COLS,
      [{ field: "INSTANCE_ID", op: "=", value: ID }, { field: "STEP_NUMBER", op: "=", value: step },
       { field: "SUBSTEP_NUMBER", op: ">=", value: pad(lo) }, { field: "SUBSTEP_NUMBER", op: "<=", value: pad(hi) }],
      cap + 1);
  } catch (e) {
    if (!String(e).includes("DATA_RESPONSE_TOO_LARGE") || lo === hi) throw e;
    res = null;
  }
  if (res && res.rows.length <= cap) { for (const r of res.rows) out.push(r); return; }
  const mid = Math.floor((lo + hi) / 2);
  await window(step, lo, mid, out);
  await window(step, mid + 1, hi, out);
}

const steps = [];
for (const h of stepHdr) {
  const rows = [];
  // first window covers 1..5000; later windows are probed until one comes back empty twice
  let lo = 1, empty = 0;
  while (empty < 2) {
    const part = [];
    await window(h.STEP_NUMBER, lo, lo + 4999, part);
    if (part.length === 0) empty++; else { empty = 0; for (const r of part) rows.push(r); }
    lo += 5000;
    if (lo > 999999999999) break;
  }
  steps.push({ hdr: h, rows });
}

// 4. Aggregate per step and per queue
const rx = /^ZFI_[0-9A-Fa-f]{8}_(\d{4})(\d{4})(\d)$/;
const result = steps.map(({ hdr, rows }) => {
  const status = {}, queues = {};
  let retried = 0, first = null, last = null, busy = 0;
  const starts = [], ends = [], durs = [];
  for (const r of rows) {
    const st = r.STATUS.trim();
    status[st] = (status[st] || 0) + 1;
    if (num(r.RETRY_COUNT) > 1) retried++; // RETRY_COUNT counts attempts: 1 is a normal first run
    const sa = ts(r.STARTED_AT), sb = ts(r.ENDED_AT);
    if (sa !== null) first = first === null ? sa : Math.min(first, sa);
    if (sb !== null) last = last === null ? sb : Math.max(last, sb);
    if (sa !== null && sb !== null && sb >= sa) { busy += sb - sa; starts.push(sa); ends.push(sb); durs.push(sb - sa); }
    const qn = (r.QUEUE_ID || "").trim() || "(none)";
    const q = queues[qn] || (queues[qn] = { name: qn, n: 0, status: {}, first: null, last: null, busy: 0 });
    q.n++; q.status[st] = (q.status[st] || 0) + 1;
    const a = ts(r.STARTED_AT), b = ts(r.ENDED_AT);
    if (a !== null) q.first = q.first === null ? a : Math.min(q.first, a);
    if (b !== null) q.last = q.last === null ? b : Math.max(q.last, b);
    if (a !== null && b !== null && b >= a) q.busy += b - a;
  }
  const list = Object.values(queues).map((q) => ({
    ...q, span: q.first !== null && q.last !== null ? q.last - q.first : null,
    gen: (rx.exec(q.name) || [])[3] || null,
  }));
  const real = list.filter((q) => q.name !== "(none)");
  const counts = real.map((q) => q.n);
  // Substep duration distribution and parallelism, from the substeps that have both start and end.
  let durations = null, concurrency = null;
  if (durs.length) {
    durs.sort((x, y) => x - y);
    const pick = (q) => durs[Math.min(durs.length - 1, Math.floor(q * durs.length))];
    durations = { n: durs.length, mean: busy / durs.length, median: pick(0.5), p95: pick(0.95), p99: pick(0.99), max: durs[durs.length - 1] };
    starts.sort((x, y) => x - y); ends.sort((x, y) => x - y);
    let cur = 0, peak = 0, i = 0, j = 0;
    while (i < starts.length) { if (starts[i] < ends[j]) { cur++; if (cur > peak) peak = cur; i++; } else { cur--; j++; } }
    const win = Math.max(1, last - first), qn = real.length || null;
    const size = Math.max(300, Math.ceil(win / 48 / 60) * 60), nb = Math.ceil(win / size), prof = new Array(nb).fill(0);
    for (let k = 0; k < starts.length; k++) {
      let x = starts[k]; const y = ends[k];
      while (x < y) { const b = Math.min(nb - 1, Math.floor((x - first) / size)), edge = first + (b + 1) * size, seg = Math.min(y, b === nb - 1 ? y : edge) - x; prof[b] += seg; x += seg > 0 ? seg : y - x; }
    }
    concurrency = {
      peak, average: busy / win, queues: qn, utilisationPct: qn ? Math.round(busy / win / qn * 1000) / 10 : null, throughputPerHour: Math.round(durs.length / win * 3600),
      windowSeconds: Math.round(win), bucketSeconds: size, startEpoch: first, profile: prof.map((v, k) => Math.round(v / (k === nb - 1 ? win - (nb - 1) * size : size) * 100) / 100), // the last bucket can be shorter
    };
  }
  const a = ts(hdr.STARTED_AT), b = ts(hdr.ENDED_AT);
  return {
    step: hdr.STEP_NUMBER, type: hdr.STEP_TYPE.trim(), description: hdr.DESCRIPTION.trim(),
    status: hdr.STATUS.trim(), started: hdr.STARTED_AT.trim(), ended: hdr.ENDED_AT.trim(),
    seconds: a !== null && b !== null ? b - a : null, error: hdr.ERROR_MESSAGE.trim(),
    // A queued step's header only times the dispatch; its real work is the substep window and busy time.
    substeps: { total: rows.length, status, retried, firstStart: first, lastEnd: last, busySeconds: Math.round(busy) },
    durations, concurrency,
    queues: real.length === 0 ? null : {
      count: real.length,
      generations: [...new Set(real.map((q) => q.gen))].sort(),
      perQueue: { min: Math.min(...counts), max: Math.max(...counts), avg: counts.reduce((x, y) => x + y, 0) / counts.length },
      slowest5: real.filter((q) => q.span !== null).sort((x, y) => y.span - x.span).slice(0, 5)
        .map((q) => ({ name: q.name, substeps: q.n, spanSeconds: q.span, busySeconds: q.busy, status: q.status })),
      statusTotals: real.reduce((t, q) => { for (const k in q.status) t[k] = (t[k] || 0) + q.status[k]; return t; }, {}),
    },
  };
});

// Times are UTC. Take "now" from here so folder name and footer agree.
// Reference runs: header rows only. Volume is the substep rows of the analyzed instance, because the
// header counter can be stale. Own = other instances of this run; nearest = 5 closest by volume.
const volume = result.reduce((n, s) => n + s.substeps.total, 0);
const REFCOLS = ["INSTANCE_ID", "STATUS", "STARTED_AT", "ENDED_AT", "TOTAL_SUBSTEPS", "TOTAL_DURATION",
  "EST_TOTAL_SECONDS", "PARAM_VAL_1", "PARAM_VAL_2", "PARAM_VAL_3", "PARAM_VAL_4"];
const type = (await read("ZFI_PROC_INST", ["PROCESS_TYPE"], [{ field: "INSTANCE_ID", op: "=", value: ID }], 1)).rows[0].PROCESS_TYPE;
const refRes = await read("ZFI_PROC_INST", REFCOLS,
  [{ field: "PROCESS_TYPE", op: "=", value: type }, { field: "STATUS", op: "IN", value: "COMPLETED,SUPERSEDED" }], 2000);
const refs = refRes.rows.filter((r) => r.INSTANCE_ID !== ID).map((r) => {
  const sub = num(r.TOTAL_SUBSTEPS), dur = num(r.TOTAL_DURATION);
  const a = ts(r.STARTED_AT), b = ts(r.ENDED_AT);
  return {
    instance: r.INSTANCE_ID, status: r.STATUS.trim(), run: [r.PARAM_VAL_1, r.PARAM_VAL_2, r.PARAM_VAL_3, r.PARAM_VAL_4].join("/"),
    substeps: sub, durationSeconds: dur, wallSeconds: a !== null && b !== null ? Math.round(b - a) : null,
    estTotalSeconds: num(r.EST_TOTAL_SECONDS), throughputPerHour: sub > 0 && dur > 0 ? Math.round(sub / dur * 3600) : null,
  };
}).filter((r) => r.substeps > 0);
const runKey = [COMPANY, YEAR, PERIOD, ALLOC].join("/");
const own = refs.filter((r) => r.run === runKey);
const nearest = refs.filter((r) => r.run !== runKey && r.throughputPerHour !== null)
  .sort((x, y) => Math.abs(Math.log(x.substeps / volume)) - Math.abs(Math.log(y.substeps / volume))).slice(0, 5);
const rates = [...own, ...nearest].map((r) => r.throughputPerHour).filter((x) => x !== null).sort((x, y) => x - y);
const median = rates.length ? rates[Math.floor(rates.length / 2)] : null;
// Header durations per step type from the finished earlier instances of this run: the basis for steps that have not started yet.
const stepHistory = {};
for (const o of own.filter((r) => r.status === "COMPLETED" || r.status === "SUPERSEDED")) {
  const rows = (await read("ZFI_PROC_STEP", ["STEP_TYPE", "STARTED_AT", "ENDED_AT"],
    [{ field: "INSTANCE_ID", op: "=", value: o.instance }, { field: "SUBSTEP_NUMBER", op: "=", value: "000000000000" }], 50)).rows;
  for (const r of rows) {
    const a = ts(r.STARTED_AT), b = ts(r.ENDED_AT), k = r.STEP_TYPE.trim();
    if (a !== null && b !== null && b > a) (stepHistory[k] = stepHistory[k] || []).push(Math.round(b - a));
  }
}


// 5. Progress of a serial step from its target table. PHASE3 inserts one "O" item per processed line into ZFI_ALLOC_ITEMS and
// writes nothing to the process tables while it runs. The total is not readable (it comes from a view with parameters), so the
// finished periods with the closest volume give a proxy: their "O" count scaled by the PHASE2 volume.
async function countItems(cc, fy, fp, alloc) {
  const base = [{ field: "COMPANY_CODE", op: "=", value: cc }, { field: "FISCAL_YEAR", op: "=", value: fy }, { field: "FISCAL_PERIOD", op: "=", value: fp },
    { field: "ALLOCATION_ID", op: "=", value: alloc }, { field: "LINE_TYPE", op: "=", value: "O" }];
  let total = 0, n = 0;
  const doc = (v) => String(v).padStart(10, "0");
  async function win(lo, hi) {
    n++;
    const r = await read("ZFI_ALLOC_ITEMS", ["ACCOUNTING_DOCUMENT"],
      [...base, { field: "ACCOUNTING_DOCUMENT", op: ">=", value: doc(lo) }, { field: "ACCOUNTING_DOCUMENT", op: "<=", value: doc(hi) }], 10000);
    if (r.rows.length < 10000 || lo === hi) { total += r.rows.length; return; } // exactly 10,000 rows means the answer was cut
    const mid = Math.floor((lo + hi) / 2);
    await win(lo, mid); await win(mid + 1, hi);
  }
  await win(0, 9999999999);
  return { rows: total, queries: n };
}
let phase3 = null;
const p3 = result.find((s) => s.type === "PHASE3" && (s.status === "RUNNING" || s.status === "COMPLETED"));
if (p3) {
  const runKey0 = [COMPANY, YEAR, PERIOD, ALLOC].join("/");
  const seen = new Set(), picks = [];
  for (const r of refs.filter((x) => x.run !== runKey0 && x.status === "COMPLETED")
    .sort((x, y) => Math.abs(Math.log(x.substeps / volume)) - Math.abs(Math.log(y.substeps / volume)))) {
    if (!seen.has(r.run) && picks.length < 2) { seen.add(r.run); picks.push(r); }
  }
  const jobs = [countItems(COMPANY, YEAR, PERIOD, ALLOC), ...picks.map((r) => {
    const [c, y, p, a] = r.run.split("/");
    return KNOWN_O_ROWS[r.run] !== undefined ? Promise.resolve({ rows: KNOWN_O_ROWS[r.run], queries: 0, known: true }) : countItems(c, y, p, a);
  })];
  const done = await Promise.all(jobs);
  const references = picks.map((r, i) => ({ run: r.run, oRows: done[i + 1].rows, phase2Substeps: r.substeps, scaledTotal: Math.round(done[i + 1].rows * volume / r.substeps), fromKnown: !!done[i + 1].known }));
  const totals = references.map((x) => x.scaledTotal);
  phase3 = {
    step: p3.step, status: p3.status, counter: "O items in ZFI_ALLOC_ITEMS", current: done[0].rows, countedAtUtc: new Date().toISOString(),
    startedEpoch: ts(p3.started), references, totalLow: totals.length ? Math.min(...totals) : null, totalHigh: totals.length ? Math.max(...totals) : null,
    queries: done.reduce((n, x) => n + x.queries, 0),
  };
}

const now = Date.now() / 1000;
const stamps = [ts(chosen.STARTED_AT), ts(chosen.ENDED_AT)];
for (const s of result) stamps.push(ts(s.started), ts(s.ended), s.substeps.firstStart, s.substeps.lastEnd);
const known = stamps.filter((x) => x !== null);
const lastActivity = Math.max(...known);
const earliestActivity = Math.min(...known);
const startedAt = ts(chosen.STARTED_AT);
const running = ts(chosen.ENDED_AT) === null;
const iso = new Date(now * 1000).toISOString();
// A restart reuses finished work, so rows can predate the instance start; its header duration covers only the last resume.
const reusedEarlierWork = startedAt !== null && earliestActivity < startedAt - 60;
const timing = {
  analysedAtUtc: iso, folderStamp: iso.slice(0, 10).replace(/-/g, "") + "-" + iso.slice(11, 16).replace(":", ""),
  running, elapsedSeconds: running && startedAt !== null ? Math.round(now - startedAt) : null,
  secondsSinceLastActivity: running ? Math.round(now - lastActivity) : null,
  reusedEarlierWork, earliestActivityUtc: new Date(earliestActivity * 1000).toISOString(),
};

// Time share per step on one basis: queued steps count busy time divided by the number of parallel queues,
// other steps count their header time. Adding raw busy time of parallel queues would overstate the queued step.
for (const s of result) s.effectiveSeconds = Math.round(s.queues && s.queues.count ? s.substeps.busySeconds / s.queues.count : (s.seconds ?? (s.status === "RUNNING" && ts(s.started) !== null ? now - ts(s.started) : 0)));
const effectiveTotal = result.reduce((n, s) => n + s.effectiveSeconds, 0);
for (const s of result) s.sharePct = effectiveTotal > 0 ? Math.round(s.effectiveSeconds / effectiveTotal * 1000) / 10 : 0;

const thisDuration = running ? timing.elapsedSeconds : num(chosen.TOTAL_DURATION);
const comparison = {
  volume, own, nearest, stepHistory, medianThroughputPerHour: median,
  expectedTotalSeconds: median ? Math.round(volume / median * 3600) : null,
  candidatesRead: refRes.rows.length, capped: refRes.rows.length >= 2000,
  thisInstance: {
    substeps: volume, durationSeconds: thisDuration,
    throughputPerHour: volume > 0 && thisDuration > 0 ? Math.round(volume / thisDuration * 3600) : null,
    comparable: !reusedEarlierWork && !running,
  },
};

return { sid: SID, run: [COMPANY, YEAR, PERIOD, ALLOC].join("/"), queriedCalls: calls, timing, comparison, instances: inst, chosen, steps: result, phase3, effectiveTotalSeconds: effectiveTotal };
