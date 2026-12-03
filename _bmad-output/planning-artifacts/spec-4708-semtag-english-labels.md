# Tech Spec: English Labels for Semantic Tag Measures in the Výsledovka CDS Views

**Target Repository:** `cz.imcg.fast.ovysledovka`
**Ticket:** #4708 - Změna názvů smn tagů v ZFP2
**Transport (F4D):** `F4DK917408`
**Status:** Done in code; transport not released yet.

## 1. Problem

The Czech business wants new names for the semantic tags of hierarchy ZFP2. The Excel file
"semtag" contains the planned names in the column "PnL název" (English). Three CDS views
contain hardcoded `@EndUserText.label` texts for the measures `AmountZ1_...` to `AmountZ4_...`.
These texts were Czech and did not match the planned names.

## 2. Change

Only the hardcoded labels in the three CDS views were changed. Each label now contains the
English PnL name. The original label is kept on the same line as a comment, for example:

```
@EndUserText.label: 'Gross Revenue' // original: 'Fakturace'
```

| CDS view | Labels changed |
|---|---|
| `ZFI_I_EA_OV_SA_CUBE` | 93 |
| `ZFI_I_EA_OV_BA_CUBE` | 93 |
| `ZFI_C_EA_OVYSLEDOVKA_Q2` | 40 (37 tags + 3 percentage measures) |

Percentage measures in Q2: `Z1_MARGINPERC` is "M1 margin (Net profit) %", `Z2_MARGINPERC` is
"M2 margin (Trading profit) %", `Z3_EBITDAPERC` is "EBITDA margin" (not in the Excel).

## 3. Out of Scope

- The texts in table `FINSC_SEM_TAG_N` (all languages) were **not** changed. Views that read
  the tag name from this table (for example `Z_I_GLACCOUNTHIERARCHYNODET`) still show the old text.
- The Slovak, `H`, `L`, `6`, `D` and `R` language copies of the tag texts.

## 4. Verification

- Written and activated with ARC-1 on F4D (client 300), transport `F4DK917408`.
- The active source on F4D is identical to GitHub commit `f22f4a2` (line-by-line hash check).
- Activation warnings are pre-existing (CASE without ELSE, search help inheritance).

## 5. Open Points

- Release transport `F4DK917408` (needs an explicit request from the user).
- Decide whether `FINSC_SEM_TAG_N` texts should be changed as well.
