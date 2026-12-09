# Allocation run {{RUN}} in {{SID}}

Instance `{{INSTANCE_ID}}` · status **{{STATUS}}** · started by {{STARTED_BY}}

{{HEADLINE}}

{{SINCE}}

<!-- One line per problem found, starting with "⚠️". When there are none: "No problems found." -->
{{WARNINGS}}

## 1. Instances of this run
<!-- Table: instance ID, status, started by, started, ended, substeps. Mark the analyzed instance. -->
{{HISTORY_TABLE}}

## 2. Timing
<!-- Table per step: step, type, description, start, end, header time, substep window, busy time. -->
{{TIMING_TABLE}}

## 3. Progress
{{PROGRESS}}

## 4. Health
{{HEALTH}}

## 5. Bottleneck
{{BOTTLENECK}}

## 6. Estimations
<!-- Framework estimate total/remaining, actual duration, error in %; own ETA for a running run, marked as an estimate. -->
{{ESTIMATIONS}}

## 7. Queues
<!-- Per step with substeps: queue count, generations, substeps per queue min/max/avg, status totals, the 5 slowest queues. -->
{{QUEUES}}

## 8. Comparison with similar runs
<!-- Table: this instance first, then own earlier instances, then the 5 nearest by volume: run, instance, status, substeps, volume difference in %, duration, throughput (substeps per hour), difference to this instance. State that header durations include pauses, so the comparison is rough, and how far the nearest volumes are from this run. -->
{{COMPARISON}}

## 9. Progress over time
<!-- Earlier analyses of this run saved in the report folders: table and estimate. Filled by render.mjs. -->
{{TREND}}

---
System {{SID}} · instance {{INSTANCE_ID}} · analysed {{ANALYSED_AT}}.
Data read at this time; a running run keeps changing.
Not measured: business results (item counts, amounts) and substep-level failure details.
