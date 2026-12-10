// Renders report.html and report.md from the result of aggregate.js.
// Run by the agent: node render.mjs <result.json> <output-folder>
// Both files come from the same numbers; the warning rules live here, so they do not depend on wording.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";

const [, , inFile, outDir] = process.argv;
if (!inFile || !outDir) { console.error("usage: node render.mjs <result.json> <output-folder>"); process.exit(2); }
const R = JSON.parse(readFileSync(inFile, "utf8"));
const assets = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");

const num = (s) => parseInt(String(s ?? "0").trim(), 10) || 0;
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const n0 = (x) => (x === null || x === undefined ? "–" : Math.round(x).toLocaleString("en-US"));
const dur = (s) => {
  if (s === null || s === undefined) return "–";
  s = Math.round(s);
  if (s < 60) return s + " s";
  if (s < 3600) return Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") + " s";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return (h >= 24 ? Math.floor(h / 24) + " d " + (h % 24) : h) + " h " + String(m).padStart(2, "0") + " min";
};
const at = (t) => {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(String(t || "").trim());
  return !m || m[1] === "0000" ? "not yet" : `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
};
const epoch = (e) => (e === null || e === undefined ? "–" : new Date(e * 1000).toISOString().slice(0, 16).replace("T", " "));
const PRAGUE = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const cetParts = (e) => {
  const m0 = Math.floor(e / 60) * 60, p = Object.fromEntries(PRAGUE.formatToParts(new Date(m0 * 1000)).filter((x) => x.type !== "literal").map((x) => [x.type, x.value]));
  const off = (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) / 1000 - m0) / 3600;
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, label: off === 2 ? "CEST" : "CET" };
};
// UTC and Prague local time (CET in winter, CEST in summer) side by side
const tt = (e) => { if (e === null || e === undefined) return "–"; const u = epoch(e), c = cetParts(e); return `${u} UTC (${c.date === u.slice(0, 10) ? "" : c.date + " "}${c.hm} ${c.label})`; };
// Table cell: UTC on the first line, Prague time on the second (one line in the markdown)
const ttc = (e) => { if (e === null || e === undefined) return "–"; const u = epoch(e), c = cetParts(e); return `<span class="t">${u} UTC<br>(${c.date === u.slice(0, 10) ? "" : c.date + " "}${c.hm} ${c.label})</span>`; };
const hdrEpoch = (x) => { const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(String(x || "").trim()); return m && m[1] !== "0000" ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 : null; };
const atT = (x) => (hdrEpoch(x) === null ? "not yet" : ttc(hdrEpoch(x)));
const pct = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, "") + " %";

const C = R.chosen, steps = R.steps, T = R.timing, K = R.comparison;
const parseTsEarly = (x) => { const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(String(x || "")); return m && m[1] !== "0000" ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 : null; };
const volume = K.volume;
const completedSteps = steps.filter((s) => s.status === "COMPLETED").length;
const allStatus = {};
for (const s of steps) for (const [k, v] of Object.entries(s.substeps.status)) allStatus[k] = (allStatus[k] || 0) + v;
const completedSub = allStatus.COMPLETED || 0;
const retried = steps.reduce((n, s) => n + s.substeps.retried, 0);
const queued = steps.filter((s) => s.queues);

// ---- warnings
const W = [];
const errs = [C.ERROR_MESSAGE, ...steps.map((s) => s.error)].map((x) => (x || "").trim()).filter(Boolean);
if (errs.length) W.push({ bad: true, text: "Error message found: " + errs[0] });
if (allStatus.FAILED) W.push({ bad: true, text: `${n0(allStatus.FAILED)} substeps are FAILED.` });
const serialRunning = steps.find((x) => x.status === "RUNNING" && !x.substeps.total);
if (T.running && serialRunning) {
  const h = (K.stepHistory || {})[serialRunning.type] || [], st = parseTsEarly(serialRunning.started);
  W.push({ text: `Step ${serialRunning.step} (${serialRunning.type}) has been running for ${st ? dur(Date.parse(T.analysedAtUtc) / 1000 - st) : "an unknown time"} and has no substeps, so its progress is not in the process rows.${R.phase3 ? " It is measured from the items it creates (section 3)." : ""}` + (h.length ? ` Earlier instances of this run took ${h.length > 1 ? dur(Math.min(...h)) + " to " + dur(Math.max(...h)) : dur(h[0])} for it.` : "") });
}
if (T.running && !serialRunning && T.secondsSinceLastActivity > 900) {
  const pend = steps.find((s) => s.status === "PENDING" && s.substeps.total > 0);
  W.push({ bad: true, text: `No progress for ${dur(T.secondsSinceLastActivity)}.` + (pend ? ` Step ${pend.step} (${pend.type}) is still PENDING with ${n0(pend.substeps.total)} substeps` +
    (Object.keys(pend.substeps.status).join() === "PENDING" ? ", all PENDING" : "") : "") +
    ". Possible reasons, none confirmed: the substeps are still being dispatched to the queues, the run is paused, or it is stuck." });
}
const stale = [];
if (num(C.COMPLETED_STEPS) !== completedSteps) stale.push(`header shows ${num(C.COMPLETED_STEPS)} of ${num(C.TOTAL_STEPS)} steps completed, rows show ${completedSteps}`);
if (num(C.TOTAL_SUBSTEPS) !== volume) stale.push(`header shows ${n0(num(C.TOTAL_SUBSTEPS))} substeps, rows show ${n0(volume)}`);
if (num(C.COMPLETED_SUBSTEPS) !== completedSub) stale.push(`header shows ${n0(num(C.COMPLETED_SUBSTEPS))} completed substeps, rows show ${n0(completedSub)}`);
if (stale.length) W.push({ text: "The header is stale: " + stale.join("; ") + "." });
const estTotal = num(C.EST_TOTAL_SECONDS);
const actual = T.running ? T.elapsedSeconds : num(C.TOTAL_DURATION);
if (actual > 0 && Math.abs(estTotal - actual) / actual > 0.5 && (!T.running || actual > estTotal * 2))
  W.push({ text: `The framework estimate is far off: ${dur(estTotal)} total against ${dur(actual)} ${T.running ? "elapsed" : "actual"}.` });
for (const s of queued) {
  const p = s.queues.perQueue;
  if (p.min > 0 && p.max / p.min > 1.2) W.push({ text: `Queues of step ${s.step} are unbalanced: ${n0(p.min)} to ${n0(p.max)} substeps per queue.` });
}
const stepEnd = (x) => { const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(String(x.ended || "")); return m && m[1] !== "0000" ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 : null; };
steps.forEach((x, i) => {
  const prev = steps[i - 1], pe = prev ? stepEnd(prev) : null;
  if (x.substeps.firstStart && pe && x.substeps.firstStart - pe > 600 && x.substeps.firstStart > pe)
    W.push({ text: `Step ${x.step} (${x.type}) waited ${dur(x.substeps.firstStart - pe)} between the end of step ${prev.step} and its first substep start (dispatch or another wait).` });
});
if (retried) W.push({ text: `${n0(retried)} substeps ran more than once (RETRY_COUNT above 1).` });
if (T.reusedEarlierWork) W.push({ text: `Rows of this instance date from ${T.earliestActivityUtc.slice(0, 10)}, before its start: a restart reused finished work. The header duration covers only the last resume.` });
const newer = R.instances.filter((i) => i.INSTANCE_ID !== C.INSTANCE_ID && at(i.STARTED_AT) > at(C.STARTED_AT));
if (newer.length) W.push({ text: `A newer instance exists: …${newer[newer.length - 1].INSTANCE_ID.slice(-8)} (${newer[newer.length - 1].STATUS}). This report analyzes the older instance …${C.INSTANCE_ID.slice(-8)}.` });
if (K.capped) W.push({ text: "The list of comparison candidates was cut at 2,000 rows." });

// ---- sections: every builder returns { html, md }
const tbl = (head, rows, numCols = []) => ({
  html: `<div class="scroll"><table>\n<tr>${head.map((h, i) => `<th${numCols.includes(i) ? ' class="n"' : ""}>${esc(h)}</th>`).join("")}</tr>\n` +
    rows.map((r) => `<tr>${r.map((c, i) => `<td${numCols.includes(i) ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`).join("\n") + "\n</table></div>",
  md: `| ${head.join(" | ")} |\n|${head.map(() => "---").join("|")}|\n` + rows.map((r) => `| ${r.map((c) => String(c).replace(/<br>/g, " ").replace(/<[^>]+>/g, "").replace(/&hellip;/g, "…").replace(/\|/g, "/")).join(" | ")} |`).join("\n"),
});
const para = (t) => ({ html: `<p>${t}</p>`, md: t });
const joinParts = (...x) => { x = x.filter(Boolean); return { html: x.map((y) => y.html).join("\n"), md: x.map((y) => y.md).join("\n\n") }; };
const COLORS = ["#3b6ea5", "#e0a100", "#2e7d32", "#c62828", "#7b5ea7", "#8a9099"];
const pie = (items) => {
  const total = items.reduce((n, i) => n + i.value, 0);
  if (!total) return { html: "", md: "" };
  let start = 0;
  if (items.length === 1) return { html: `<div class="pie"><svg viewBox="0 0 32 32"><circle r="16" cx="16" cy="16" fill="${COLORS[0]}"/></svg><ul><li><i style="background:${COLORS[0]}"></i>${esc(items[0].label)}: ${esc(items[0].text)} (100 %)</li></ul></div>`, md: "" };
  const slices = items.map((i, k) => {
    const p = i.value / total * 100, c = `<circle r="8" cx="16" cy="16" pathLength="100" fill="none" stroke="${COLORS[k % 6]}" stroke-width="16" stroke-dasharray="${p.toFixed(3)} 100" stroke-dashoffset="-${start.toFixed(3)}"/>`;
    start += p; return c;
  }).join("");
  const legend = items.map((i, k) => `<li><i style="background:${COLORS[k % 6]}"></i>${esc(i.label)}: ${esc(i.text)} (${pct(i.value / total * 100)})</li>`).join("");
  return { html: `<div class="pie"><svg viewBox="0 0 32 32">${slices}</svg><ul>${legend}</ul></div>`, md: "" };
};
const bar = (p) => `<div class="bar"><span style="width:${Math.max(1, Math.min(100, p))}%"></span></div>`;

const history = tbl(["Instance (end of ID)", "Status", "Created by", "Started by", "Started", "Ended", "Substeps"],
  R.instances.map((i) => {
    const me = i.INSTANCE_ID === C.INSTANCE_ID;
    const id = "…" + i.INSTANCE_ID.slice(-8) + (me ? " (analyzed)" : "");
    return [me ? `<b>${id}</b>` : id, i.STATUS, i.CREATED_BY, i.STARTED_BY, atT(i.STARTED_AT), atT(i.ENDED_AT), n0(num(i.TOTAL_SUBSTEPS)) + (me && num(i.TOTAL_SUBSTEPS) !== volume ? ` (header: ${n0(num(i.TOTAL_SUBSTEPS))}; rows: ${n0(volume)})` : "")];
  }), [6]);

const timingNote = `${T.running ? `Elapsed since start: ${dur(T.elapsedSeconds)}. ` : ""}Steps with substeps show their substep window and busy time, because their header times only the dispatch.`;
const timing = joinParts(para(timingNote), tbl(["Step", "Type", "Status", "Header start", "Header time", "Substep window", "Busy time", "Effective time"],
  steps.map((s) => [s.step, s.type, s.status, atT(s.started), dur(s.seconds),
    s.substeps.total ? `${ttc(s.substeps.firstStart)} to<br>${ttc(s.substeps.lastEnd)}` : "–",
    s.substeps.total ? dur(s.substeps.busySeconds) : "–", dur(s.effectiveSeconds)], ), [4, 6, 7]));

const progress = tbl(["Measure", "Header says", "Rows say"], [
  ["Steps completed", `${num(C.COMPLETED_STEPS)} of ${num(C.TOTAL_STEPS)}`, `${completedSteps} of ${steps.length}`],
  ["Substeps completed", `${n0(num(C.COMPLETED_SUBSTEPS))} of ${n0(num(C.TOTAL_SUBSTEPS))}`, `${n0(completedSub)} of ${n0(volume)}`],
  ["Process progress", `${num(C.PROCESS_PROGRESS)} %`, "–"]], [1, 2]);

const health = { html: "<ul>" + [
  errs.length ? `Error message: ${esc(errs[0])}` : "No error messages.",
  allStatus.FAILED ? `${n0(allStatus.FAILED)} FAILED substeps.` : "No failed substeps.",
  retried ? `${n0(retried)} retried substeps.` : "No retried substeps.",
  stale.length ? "Header counters disagree with the rows (see the warnings)." : "Header counters agree with the rows.",
  T.running ? `Time since last activity: ${dur(T.secondsSinceLastActivity)}.` : null,
].filter(Boolean).map((x) => `<li>${x}</li>`).join("") + "</ul>", md: "" };
health.md = health.html.replace(/<\/?ul>/g, "").replace(/<li>(.*?)<\/li>/g, "- $1\n").trim();

const ranked = [...steps].filter((s) => s.effectiveSeconds > 0).sort((a, b) => b.sharePct - a.sharePct);
const top = ranked[0];
const bottleneck = joinParts(para(top ? `Bottleneck: step ${top.step} (${top.type}) with ${pct(top.sharePct)} of the effective time. Queued steps count busy time divided by the number of queues, because the queues run in parallel; other steps count their header time.` : "No step has time to compare yet."),
  tbl(["Step", "Effective time", "Share"], ranked.map((s) => [`${s.step} ${s.type}`, dur(s.effectiveSeconds), pct(s.sharePct) + "<br>" + bar(s.sharePct)]), [1, 2]));
const pieSteps = pie(ranked.map((s) => ({ label: `${s.step} ${s.type}`, value: s.effectiveSeconds, text: dur(s.effectiveSeconds) })));

const est = [];
for (const i of R.instances) {
  const me = i.INSTANCE_ID === C.INSTANCE_ID, run = i.STATUS.trim() === "RUNNING", a = run ? (me ? T.elapsedSeconds : null) : num(i.TOTAL_DURATION), e = num(i.EST_TOTAL_SECONDS);
  est.push(["…" + i.INSTANCE_ID.slice(-8) + (me ? " (analyzed)" : ""), `${dur(e)}${run ? ` (remaining: ${dur(num(i.EST_REMAIN_SECONDS))})` : ""}`,
    run ? (me ? dur(a) + " elapsed" : "still running") : dur(a), run || a <= 0 ? "not meaningful" : (e - a) / a * 100 >= 0 ? "+" + pct((e - a) / a * 100) : "−" + pct(Math.abs((e - a) / a * 100))]);
}
let ownEta = T.running ? "Own estimate: not possible. No substep has completed and no reference run has a throughput." : "";
if (T.running && completedSub > 0) {
  const w = steps.filter((s) => s.substeps.total && s.substeps.firstStart);
  const span = Math.max(...w.map((s) => s.substeps.lastEnd || 0)) - Math.min(...w.map((s) => s.substeps.firstStart));
  if (span > 0) ownEta = `Own estimate (from real throughput, marked as an estimate): ${n0((volume - completedSub) / (completedSub / span))} s, about ${dur((volume - completedSub) / (completedSub / span))} remaining.`;
} else if (T.running && K.expectedTotalSeconds) {
  ownEta = `Own estimate (rough, from the median throughput of the reference runs, ${n0(K.medianThroughputPerHour)} substeps per hour): about ${dur(K.expectedTotalSeconds)} in total for ${n0(volume)} substeps.`;
}
const estimations = joinParts(...[tbl(["Instance", "Framework estimate total", "Actual / elapsed", "Error"], est, [1, 2, 3]), ownEta ? para(ownEta) : null].filter(Boolean));

const sec = (x) => (x === null || x === undefined ? "–" : x < 1 ? `${Math.round(x * 1000)} ms` : x < 60 ? `${x.toFixed(2)} s` : dur(x));
// Bars of the average number of substeps running at the same time, per time bucket; the dashed line is the number of queues
const parallelChart = (c) => {
  const W0 = 600, H0 = 150, L = 34, B = 22, top = Math.max(c.queues || 0, c.peak, 1), n = c.profile.length, bw = (W0 - L - 8) / n;
  const y = (v) => H0 - B - v / top * (H0 - B - 10);
  const bars = c.profile.map((v, k) => `<rect x="${(L + k * bw + 0.5).toFixed(1)}" y="${y(v).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${(H0 - B - y(v)).toFixed(1)}" fill="#3b6ea5"/>`).join("");
  const line = c.queues ? `<line x1="${L}" x2="${W0 - 8}" y1="${y(c.queues)}" y2="${y(c.queues)}" stroke="#c62828" stroke-dasharray="4 3"/><text x="${L - 3}" y="${y(c.queues) + 3}" font-size="9" text-anchor="end" fill="#c62828">${c.queues}</text>` : "";
  const axis = `<text x="${L - 3}" y="${y(0) + 3}" font-size="9" text-anchor="end" fill="#5b6776">0</text><text x="${L}" y="${H0 - 6}" font-size="9" fill="#5b6776">${epoch(c.startEpoch)} UTC</text><text x="${W0 - 8}" y="${H0 - 6}" font-size="9" text-anchor="end" fill="#5b6776">${epoch(c.startEpoch + c.windowSeconds)} UTC</text>`;
  return { html: `<p class="sub">Substeps running at the same time (average per ${dur(c.bucketSeconds)}); dashed line: number of queues.</p><svg viewBox="0 0 ${W0} ${H0}" style="width:100%;max-width:${W0}px">${bars}${line}${axis}</svg>`, md: "" };
};
const queueParts = queued.map((s) => {
  const q = s.queues, p = q.perQueue, d = s.durations, c = s.concurrency;
  const extra = [];
  if (d && c) {
    extra.push(tbl(["Substep duration", "Value"], [["Mean", sec(d.mean)], ["Median", sec(d.median)], ["95th percentile", sec(d.p95)], ["99th percentile", sec(d.p99)], ["Longest", sec(d.max)]], [1]));
    extra.push(tbl(["Parallelism", "Value"], [["Queues", n0(c.queues)], ["Substeps running at the same time, average", c.queues ? `${c.average.toFixed(1)} of ${c.queues}` : c.average.toFixed(1)], ["Substeps running at the same time, highest", n0(c.peak)], ["Queue utilisation", c.utilisationPct === null ? "–" : pct(c.utilisationPct)], ["Throughput", n0(c.throughputPerHour) + " substeps per hour"]], [1]));
    const lo = Math.min(...c.profile), hi = Math.max(...c.profile);
    extra.push(para(`Per ${dur(c.bucketSeconds)} the average number of running substeps ranged from ${lo.toFixed(1)} to ${hi.toFixed(1)}.` +
      (c.utilisationPct !== null && c.utilisationPct < 80 ? ` The queues were busy ${pct(c.utilisationPct)} of the window. The rest is waiting between substeps (for example bgRFC scheduling or free work processes; the reason is not confirmed), so more queues would not speed it up by themselves.` : "") +
      (d.median > 0 && d.max > 20 * d.median ? ` The longest substep took ${sec(d.max)}, ${n0(d.max / d.median)} times the median.` : "")));
    extra.push(parallelChart(c));
  }
  return joinParts(para(`Step ${s.step} (${s.type}): ${q.count} queues, generation ${q.generations.join(", ")}; substeps per queue ${n0(p.min)} / ${n0(p.max)} / ${n0(Math.round(p.avg))} (min / max / average).`),
    tbl(["Status", "Substeps"], Object.entries(s.substeps.status).map(([k, v]) => [k, n0(v)]), [1]),
    ...extra,
    q.slowest5.length ? tbl(["Slowest queues", "Substeps", "Span", "Busy time"], q.slowest5.map((x) => [x.name, n0(x.substeps), dur(x.spanSeconds), dur(x.busySeconds)]), [1, 2, 3]) : para("Slowest queues: none; no substep has finished."));
});
const queues = queueParts.length ? joinParts(...queueParts) : para("No step has substeps.");
const pieStatus = pie(Object.entries(allStatus).map(([k, v]) => ({ label: k, value: v, text: n0(v) })));

const me = K.thisInstance;
const rows = [["<b>this instance</b>", "…" + C.INSTANCE_ID.slice(-8), C.STATUS, n0(volume), "–", dur(me.durationSeconds), me.throughputPerHour === null ? "–" : n0(me.throughputPerHour) + (me.comparable ? "" : " (not comparable)")]];
const refRow = (r, tag) => [tag + r.run, "…" + r.instance.slice(-8), r.status, n0(r.substeps), (r.substeps / volume - 1 >= 0 ? "+" : "−") + pct(Math.abs(r.substeps / volume - 1) * 100), dur(r.durationSeconds), n0(r.throughputPerHour)];
for (const r of K.own) rows.push(refRow(r, "own: "));
for (const r of K.nearest) rows.push(refRow(r, ""));
const maxRate = Math.max(1, ...rows.map((r) => num(String(r[6]).replace(/,/g, ""))));
const far = K.nearest.length ? Math.max(...K.nearest.map((r) => Math.abs(r.substeps / volume - 1))) : 0;
const compTable = tbl(["Run", "Instance", "Status", "Substeps", "Volume vs this", "Duration", "Substeps per hour"], rows, [3, 4, 5, 6]);
compTable.html = compTable.html.replace(/<tr>(.*?)<\/tr>/g, (m, inner, off, all) => m);
const barsHtml = `<table>\n` + rows.map((r) => { const v = num(String(r[6]).replace(/,/g, "")); return `<tr><td>${r[0]} ${r[1]}</td><td style="width:50%">${bar(v / maxRate * 100)}</td><td class="n">${n0(v)}</td></tr>`; }).join("\n") + "\n</table>";
const comparison = joinParts(
  para(`Rough comparison: header durations include pauses and restarts. ${K.nearest.length && far > 0.2 ? `The nearest other volumes differ from this run by up to ${pct(far * 100)}.` : ""} ${me.comparable ? "" : "The throughput of this instance is not comparable: " + (T.running ? "it is still running." : "it reused earlier work, so its header duration is short.")} Median throughput of the reference runs: ${n0(K.medianThroughputPerHour)} substeps per hour.`),
  compTable, { html: barsHtml, md: "" });


// ---- progress over time: earlier analyses of the same SID and run, read from their result.json
const toSnap = (J) => {
  const st = J.steps || [], all = {};
  for (const x of st) for (const [k, v] of Object.entries(x.substeps.status)) all[k] = (all[k] || 0) + v;
  const t = Date.parse(J.timing.analysedAtUtc) / 1000;
  return {
    t, inst: J.chosen.INSTANCE_ID, status: J.chosen.STATUS, running: J.timing.running,
    stepsDone: st.filter((x) => x.status === "COMPLETED").length, stepsTotal: st.length,
    done: all.COMPLETED || 0, pending: Object.entries(all).filter(([k]) => k !== "COMPLETED" && k !== "FAILED").reduce((n, [, v]) => n + v, 0), total: J.comparison ? J.comparison.volume : st.reduce((n, x) => n + x.substeps.total, 0),
    lastAct: J.timing.running && J.timing.secondsSinceLastActivity != null ? t - J.timing.secondsSinceLastActivity : null,
    step: (st.find((x) => x.status === "RUNNING") || st.find((x) => x.status === "PENDING") || {}).step || "–",
    p3: J.phase3 ? J.phase3.current : null,
  };
};
const snaps = [];
const parent = dirname(resolve(outDir)), prefix = `${R.sid}_${R.run.replace(/\//g, "-")}_`;
if (existsSync(parent)) for (const d of readdirSync(parent)) {
  const f = join(parent, d, "result.json");
  if (!d.startsWith(prefix) || resolve(parent, d) === resolve(outDir) || !existsSync(f)) continue;
  try { const J = JSON.parse(readFileSync(f, "utf8")); if (J.sid === R.sid && J.run === R.run && J.timing && J.chosen) snaps.push(toSnap(J)); } catch { /* unreadable snapshot: skip */ }
}
snaps.push(toSnap(R));
snaps.sort((a, b) => a.t - b.t);
const cutoff = toSnap(R).t;
snaps.splice(0, snaps.length, ...snaps.filter((x) => x.t <= cutoff)); // a re-rendered older report shows its own state
const rate = (a, b) => (b.t > a.t ? (b.done - a.done) / ((b.t - a.t) / 3600) : null);
const instances = [...new Set(snaps.map((x) => x.inst))];
const rowsT = snaps.map((x, i) => {
  const prev = snaps.slice(0, i).reverse().find((y) => y.inst === x.inst);
  const r = prev ? rate(prev, x) : null;
  return [ttc(x.t), "…" + x.inst.slice(-8), x.status, `${x.stepsDone} of ${x.stepsTotal}`, n0(x.done), n0(x.pending), x.total ? pct(x.done / x.total * 100) : "–",
    ...(snaps.some((y) => y.p3 !== null && y.p3 !== undefined) ? [x.p3 === null || x.p3 === undefined ? "–" : n0(x.p3)] : []),
    prev ? (x.done - prev.done >= 0 ? "+" : "−") + n0(Math.abs(x.done - prev.done)) + ` in ${dur(x.t - prev.t)}` : "first analysis of this instance", r === null ? "–" : n0(r)];
});
const cur = snaps[snaps.length - 1], prevSame = snaps.slice(0, -1).reverse().find((y) => y.inst === cur.inst);
const first = snaps.find((y) => y.inst === cur.inst);
let sinceText = "First analysis of this instance saved with result.json; the next analyses will show the change.", trendNote = "";
if (prevSame) {
  const r = rate(prevSame, cur), rAll = rate(first, cur), gain = cur.done - prevSame.done;
  sinceText = `Since the previous analysis (${dur(cur.t - prevSame.t)} ago): ${gain >= 0 ? "+" : "−"}${n0(Math.abs(gain))} completed substeps` + (r !== null ? `, ${n0(r)} substeps per hour` : "") + ".";
  if (cur.total > 0 && cur.done === cur.total && prevSame.done === prevSame.total) sinceText = `All substeps were already done at the previous analysis (${dur(cur.t - prevSame.t)} ago)` + (R.phase3 && R.phase3.status === "RUNNING" ? `; step ${R.phase3.step} (PHASE3) is still running, see section 3.` : ".");
  if (cur.running && cur.total > cur.done) {
    const left = cur.total - cur.done, eta = (x) => (x && x > 0 ? "about " + dur(left / x * 3600) : "not possible (no progress)");
    trendNote = `Time left, an estimate: at the throughput of the latest interval ${eta(r)}; at the average throughput since the first analysis ${eta(rAll)}.`;
  }
  if (cur.running && !serialRunning && gain === 0 && prevSame.running && cur.lastAct !== null && prevSame.lastAct !== null && Math.abs(cur.lastAct - prevSame.lastAct) < 60 && cur.t - prevSame.t > 300)
    W.push({ bad: true, text: `No progress between analyses: ${dur(cur.t - prevSame.t)} passed, no substep completed and no new activity.` });
}
const others = instances.filter((i) => i !== cur.inst);
const chart = (() => {
  if (snaps.length < 2) return "";
  const t0 = snaps[0].t, t1 = Math.max(snaps[snaps.length - 1].t, t0 + 1), W0 = 600, H0 = 200, L = 40, B = 25;
  const x = (t) => L + (t - t0) / (t1 - t0) * (W0 - L - 10), y = (p) => H0 - B - p / 100 * (H0 - B - 10);
  let g = [0, 50, 100].map((p) => `<line x1="${L}" x2="${W0 - 10}" y1="${y(p)}" y2="${y(p)}" stroke="#e6eaef"/><text x="${L - 4}" y="${y(p) + 3}" font-size="9" text-anchor="end" fill="#5b6776">${p} %</text>`).join("");
  instances.forEach((ins, k) => {
    const pts = snaps.filter((q) => q.inst === ins).map((q) => [x(q.t), y(q.total ? q.done / q.total * 100 : 0)]);
    const c = COLORS[k % 6];
    if (k > 0) g += `<line x1="${pts[0][0]}" x2="${pts[0][0]}" y1="10" y2="${H0 - B}" stroke="${c}" stroke-dasharray="3 3"/>`;
    g += `<polyline fill="none" stroke="${c}" stroke-width="2" points="${pts.map((q) => q.join(",")).join(" ")}"/>` + pts.map((q) => `<circle cx="${q[0]}" cy="${q[1]}" r="3" fill="${c}"/>`).join("");
  });
  g += `<text x="${L}" y="${H0 - 8}" font-size="9" fill="#5b6776">${epoch(t0)}</text><text x="${W0 - 10}" y="${H0 - 8}" font-size="9" text-anchor="end" fill="#5b6776">${epoch(t1)}</text>`;
  const legend = instances.map((ins, k) => `<li><i style="background:${COLORS[k % 6]}"></i>instance …${ins.slice(-8)}${k > 0 ? " (dashed line: first analysis of this instance)" : ""}</li>`).join("");
  return `<div class="pie"><svg viewBox="0 0 ${W0} ${H0}" style="width:600px;height:200px;transform:none">${g}</svg><ul>${legend}</ul></div>`;
})();
const trend = joinParts(
  para(`Analyses of run ${esc(R.run)} in ${esc(R.sid)} that saved a result.json: ${snaps.length}, covering ${instances.length} instance${instances.length > 1 ? "s" : ""}. Percent done is completed substeps of the substep total.` + (others.length ? ` Earlier instances (restarts) are part of the table and the chart; the change and the estimates use the instance analyzed now.` : "")),
  { html: chart, md: "" },
  tbl(["Analysed", "Instance", "Status", "Steps done", "Substeps completed", "Not completed yet", "Done", ...(snaps.some((y) => y.p3 !== null && y.p3 !== undefined) ? ["PHASE3 O items"] : []), "Change since previous analysis (same instance)", "Substeps per hour"], rowsT, [4, 5, 6, 8]),
  trendNote ? para(trendNote) : null,
);
trend.html = trend.html.replace(/\n{2,}/g, "\n"); 



// ---- progress of a serial step (PHASE3) from the items it creates
const P3 = R.phase3;
let p3calc = null, progressFull = progress;
if (P3) {
  const nowP = Date.parse(T.analysedAtUtc) / 1000, el = P3.startedEpoch ? nowP - P3.startedEpoch : null;
  const avgRate = el > 0 ? P3.current / el * 3600 : null;
  const prevP3 = snaps.slice(0, -1).reverse().find((y) => y.inst === cur.inst && y.p3 !== null && y.p3 !== undefined && cur.t - y.t >= 3600); // PHASE3 commits every 100,000 inserts: shorter intervals only show the commit rhythm
  const lastRate = prevP3 ? (P3.current - prevP3.p3) / ((cur.t - prevP3.t) / 3600) : null;
  const rate3 = lastRate > 0 ? lastRate : avgRate, rateSrc = lastRate > 0 ? "the speed between the last two analyses" : "the average speed since the step started";
  const lo = P3.totalLow, hi = P3.totalHigh, mid3 = lo !== null && hi !== null ? (lo + hi) / 2 : null;
  const left = (t) => (t !== null && rate3 > 0 ? Math.max(0, t - P3.current) / rate3 * 3600 : null);
  p3calc = { running: P3.status === "RUNNING", rate: rate3, rateSrc, lo, hi, mid: mid3, leftLo: left(lo), leftMid: left(mid3), leftHi: left(hi), prevP3 };
  if (P3.status === "RUNNING" && serialRunning && prevP3 && P3.current === prevP3.p3)
    W.push({ bad: true, text: `PHASE3 created no new items in the ${dur(cur.t - prevP3.t)} since the previous analysis, so it may be stuck or waiting.` });
  const share = (t) => (t ? pct(Math.min(100, P3.current / t * 100)) : "–");
  const rows = [["O items created so far", n0(P3.current)]];
  if (lo !== null) {
    rows.push(["Estimated total (proxy, see below)", lo === hi ? n0(lo) : `${n0(lo)} to ${n0(hi)}`]);
    rows.push(["Done", lo === hi ? share(lo) : `${share(hi)} to ${share(lo)}`]);
  }
  rows.push(["Speed", `${rate3 ? n0(rate3) + " items per hour" : "–"} (${rateSrc})`]);
  if (P3.status === "RUNNING" && p3calc.leftLo !== null) rows.push(["Time left", p3calc.leftLo === p3calc.leftHi ? dur(p3calc.leftMid) : `${dur(p3calc.leftLo)} to ${dur(p3calc.leftHi)} (about ${dur(p3calc.leftMid)})`]);
  const refTbl = P3.references.length ? tbl(["Reference period", "O items", "PHASE2 substeps", "Scaled to this run"], P3.references.map((r) => [r.run + (r.fromKnown ? " (known)" : ""), n0(r.oRows), n0(r.phase2Substeps), n0(r.scaledTotal)]), [1, 2, 3]) : null;
  progressFull = joinParts(progress,
    para(`Step ${P3.step} (PHASE3) runs serially and writes nothing to the process tables. Its progress is the number of "O" items it has created in ZFI_ALLOC_ITEMS for this run, counted ${epoch(Date.parse(P3.countedAtUtc) / 1000)} UTC. Only committed rows are visible, and PHASE3 commits after every 100,000 inserts, so the count lags behind the real work and moves in steps; speed and time left are rough, and two counts a few minutes apart say little.`),
    tbl(["Step " + P3.step + " progress", "Value"], rows, [1]),
    lo !== null ? para(`The total is a proxy: the finished periods below have a similar volume, and their O items are scaled by the PHASE2 substeps (this run: ${n0(volume)}). It assumes the number of items grows with the volume, so treat it as rough (about 20 % either way).`) : para("No finished period was found to estimate the total, so only the count and the speed are shown."),
    refTbl);
}

// ---- headline: when does it all end
const hist = K.stepHistory || {};
const nowE = Date.parse(T.analysedAtUtc) / 1000;
const med = (a) => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const parseTs = (x) => { const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(String(x || "")); return m && m[1] !== "0000" ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 : null; };
const endedAt = parseTs(C.ENDED_AT);
let headline;
if (endedAt !== null) {
  const ok = C.STATUS === "COMPLETED" || C.STATUS === "SUPERSEDED";
  headline = { bad: !ok, k: ok ? "Run ended" : `Run stopped (${C.STATUS})`, v: tt(endedAt), s: `Started ${atT(C.STARTED_AT)}. Header duration ${dur(num(C.TOTAL_DURATION))}.`, b: T.reusedEarlierWork ? "The header duration covers only the last resume of a restarted instance." : "" };
} else {
  const remSub = steps.reduce((n, x) => n + (x.substeps.total ? x.substeps.total - (x.substeps.status.COMPLETED || 0) - (x.substeps.status.FAILED || 0) : 0), 0);
  const withSub = steps.filter((x) => x.substeps.total && x.substeps.firstStart);
  let rateH = null, basisRate = "";
  if (prevSame) { const r = rate(prevSame, cur); if (r > 0) { rateH = r; basisRate = "the throughput between the last two analyses"; } }
  if (!rateH && completedSub > 0 && withSub.length) {
    const span = Math.max(...withSub.map((x) => x.substeps.lastEnd || 0)) - Math.min(...withSub.map((x) => x.substeps.firstStart));
    if (span > 0) { rateH = completedSub / span * 3600; basisRate = "the throughput of the substeps completed so far"; }
  }
  if (!rateH && remSub > 0 && K.medianThroughputPerHour) { rateH = K.medianThroughputPerHour; basisRate = "the median throughput of the reference runs (very rough)"; }
  const stalled = W.some((w) => w.text.startsWith("No progress"));
  const lo = [], mid = [], hi = [], missing = [], notes = [];
  for (const x of steps) {
    if (x.substeps.total || x.status === "COMPLETED") continue;
    if (p3calc && p3calc.running && x.step === P3.step && p3calc.leftMid !== null) {
      lo.push(p3calc.leftLo); mid.push(p3calc.leftMid); hi.push(p3calc.leftHi);
      notes.push(`${x.step} ${x.type}: ${n0(P3.current)} of about ${p3calc.lo === p3calc.hi ? n0(p3calc.lo) : n0(p3calc.lo) + " to " + n0(p3calc.hi)} items done at ${n0(p3calc.rate)} per hour (${p3calc.rateSrc}; the total is a proxy from finished periods)`);
      continue;
    }
    const h = hist[x.type];
    if (!h || !h.length) { missing.push(`${x.step} ${x.type}`); continue; }
    const used = x.status === "RUNNING" && parseTs(x.started) ? nowE - parseTs(x.started) : 0;
    const f = (v) => Math.max(0, v - used);
    lo.push(f(Math.min(...h))); mid.push(f(med(h))); hi.push(f(Math.max(...h)));
    notes.push(`${x.step} ${x.type} ${used > 0 ? "has been running for " + dur(used) : "has not started yet"}; it took ${h.length > 1 ? dur(Math.min(...h)) + " to " + dur(Math.max(...h)) : dur(h[0])} in earlier instances of this run`);
  }
  const sum = (a) => a.reduce((n, v) => n + v, 0);
  if (stalled || (remSub > 0 && !rateH)) {
    headline = { bad: true, k: "Expected end", v: "unknown", s: stalled ? "No progress between the analyses, so no end can be estimated." : "No substep has completed yet, so no throughput is known.", b: "" };
  } else {
    const base = nowE + (remSub > 0 ? remSub / rateH * 3600 : 0);
    const c = base + sum(mid), l = base + sum(lo), h2 = base + sum(hi);
    headline = {
      bad: false, k: "Expected end of the run (estimate)", v: tt(c),
      s: `in about ${dur(c - nowE)}.` + (h2 - l > 900 ? ` Range: ${tt(l)} to ${tt(h2)}.` : ""),
      b: "Basis: " + [remSub > 0 ? `${n0(remSub)} substeps still to do at ${n0(rateH || 0)} per hour (${basisRate})` : "all substeps are done", ...notes,
        missing.length ? `not included, no history: ${missing.join(", ")}` : null].filter(Boolean).join("; ") + ". Rough: the throughput can change, and later steps differ a lot between instances.",
    };
  }
}

// ---- fill the layouts
const hdrHtml = (t) => (t.html ?? t);
const warnHtml = W.length ? W.map((w) => `<div class="warn${w.bad ? " bad" : ""}">${esc(w.text)}</div>`).join("\n") : `<div class="ok">No problems found.</div>`;
const warnMd = W.length ? W.map((w) => "⚠️ " + w.text).join("\n") : "No problems found.";
const vars = (kind) => {
  const f = (s) => (kind === "html" ? s.html : s.md);
  return {
    RUN: R.run, SID: R.sid, INSTANCE_ID: C.INSTANCE_ID, STATUS: C.STATUS, STARTED_BY: C.STARTED_BY, ANALYSED_AT: tt(Date.parse(T.analysedAtUtc) / 1000),
    WARNINGS: kind === "html" ? warnHtml : warnMd, HISTORY_TABLE: f(history), TIMING_TABLE: f(timing), PROGRESS: f(progressFull), HEALTH: f(health),
    PIE_STEPS: f(pieSteps), BOTTLENECK: f(bottleneck), ESTIMATIONS: f(estimations), PIE_STATUS: f(pieStatus), QUEUES: f(queues), COMPARISON: f(comparison), TREND: f(trend), HEADLINE: kind === "html" ? `<div class="kpi${headline.bad ? " bad" : ""}"><div class="k">${esc(headline.k)}</div><div class="v">${esc(headline.v)}</div><div class="s">${esc(headline.s)}</div>${headline.b ? `<div class="b">${esc(headline.b)}</div>` : ""}</div>` : `> **${headline.k}: ${headline.v}**  \n> ${headline.s}${headline.b ? "  \n> " + headline.b : ""}`, SINCE: kind === "html" ? `<p class="sub">${esc(sinceText)}</p>` : sinceText,
  };
};
mkdirSync(outDir, { recursive: true });
for (const [file, kind] of [["report.html", "html"], ["report.md", "md"]]) {
  let t = readFileSync(join(assets, file), "utf8").replace(/<!--[\s\S]*?-->\n?/g, "");
  const v = vars(kind);
  t = t.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v ? v[k] : m)).replace(/\n{3,}/g, "\n\n");
  const left = t.match(/\{\{\w+\}\}/g);
  if (left) { console.error("unfilled placeholders: " + left.join(", ")); process.exit(1); }
  writeFileSync(join(outDir, file), t);
}
console.log(JSON.stringify({ outDir, warnings: W.length, topStep: top ? top.step : null, analyses: snaps.length, since: sinceText, expectedEnd: headline.v, expectedEndNote: headline.s }));
