---
type: story
title: "Change hardcoded semantic tag labels in ZFP2 Výsledovka CDS views to English PnL names"
refined: false
risk: low
hitl: false
---

# Change hardcoded semantic tag labels in ZFP2 Výsledovka CDS views to English PnL names

## Description

Hardcoded @EndUserText.label of the AmountZx_* measures in ZFI_I_EA_OV_SA_CUBE (93), ZFI_I_EA_OV_BA_CUBE (93) and ZFI_C_EA_OVYSLEDOVKA_Q2 (40, incl. 3 percentage measures) now use the English PnL names from the Excel; original Czech labels kept as '// original:' comments. Written and activated with ARC-1 on F4D in transport F4DK917408; active SAP source verified identical to GitHub. OPEN: transport F4DK917408 not released; FINSC_SEM_TAG_N texts not changed (out of scope). Spec: spec-4708-semtag-english-labels.md

## Notes

- v6 key: `4708-semtag-english-labels`
- Initiative: initiative-alloc-process
- Target repository: cz.imcg.fast.ovysledovka
