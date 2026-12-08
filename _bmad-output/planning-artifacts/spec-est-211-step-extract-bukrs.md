# Tech Spec: Update ZCL_FI_ALLOC_STEP_EXTRACT with BUKRS

**Issue:** [EST-211](https://linear.app/smolikzd/issue/EST-211) (Follow-up to EST-210)  
**Target Repository:** `cz.imcg.fast.ovysledovka`  
**Author:** Barry (Quick Flow Solo Dev)

## 1. Problem
`ZCL_FI_ALLOC_STEP_EXTRACT` is the process step that triggers the Keboola extractor. Following EST-210, the extractor now supports an optional `IV_BUKRS` parameter to filter by company code. The step implementation needs to be updated to extract this parameter from the process context and pass it to the extractor.

## 2. Approach
1.  **Attribute:** Add `mv_bukrs TYPE bukrs` to the private section.
2.  **`init` method:** Update JSON parsing to extract `bukrs` (or `companycode` depending on context structure) from `is_context-parameter_data`.
3.  **`execute` method:** Pass `mv_bukrs` to the constructor of `ZCL_FI_OV_KEBOOLA_EXTRACTOR`.

## 3. Constitution Compliance
*   **Principle I (DDIC-First):** Use `BUKRS` data element.
*   **Principle II (Standards):** Maintain 120-char line limit. Update ABAP-Doc if needed.
*   **Principle V (Error Handling):** Use `ZCX_FI_PROCESS_ERROR` for parsing failures.

## 4. Proposed Changes

### `ZCL_FI_ALLOC_STEP_EXTRACT`
- Add `mv_bukrs` to private attributes.
- In `init`:
  ```abap
  /ui2/cl_json=>deserialize(
    EXPORTING json = is_context-parameter_data
    CHANGING  data = ls_params ).
  mv_bukrs = ls_params-bukrs. " Assuming bukrs field in structure
  ```
- In `execute`:
  ```abap
  DATA(lo_extractor) = NEW zcl_fi_ov_keboola_extractor(
    iv_gjahr = mv_gjahr
    iv_poper = mv_poper
    iv_bukrs = mv_bukrs ).
  ```

## 5. Verification Plan
1.  **Manual Test:** Run allocation process for a specific company code.
2.  **Log Check:** Verify extractor logs reflect the BUKRS filter.
3.  **Filename Check:** Verify output files in AL11 contain the BUKRS token.
