# Burst-size compilation: independent statistical audit

**This is the independent analysis, not the original compilation.** The [original compilation](https://github.com/mbaffour/mbaffour.github.io/tree/4c210cc00930af33ad234d3ffe41a1525dd3e950/research/burst-size) remains unchanged. This audit works from its existing public records; it is not a second literature harvest or a source-by-source validation.

**Finding:** The paper-weighted median of **100** reproduces exactly. Leaving out any single paper does not move it. Excluding abstract rows lowers it to **94**, but removes **323 of 1,064 papers**. Most of that change is already present when restricting the unfiltered data to the same 741 papers (median **95**). This is evidence that the set of papers matters, not evidence that abstract values are intrinsically wrong.

## 1. Replication

Unit: one median of the retained lab-tagged records per PMCID, giving each paper equal weight. PMCID is a paper identifier, not a guarantee of an independent dataset. All estimates are conditional on what was captured and labeled by the original extraction pipeline.

| Summary | Equal weight per paper | Equal weight per extracted row |
|---|---:|---:|
| Units | 1,064 papers | 1,683 rows |
| Median | 100 | 98 |
| 25th–75th percentiles | 49–180 | 42–180 |
| 5th–95th percentiles | 12–527.1 | 9–618.1 |
| Geometric mean | 91.63 | 84.99 |
| Arithmetic mean | 218.56 | 225.43 |

Quantiles use linear interpolation; rounding and quantile definitions account for small differences from the original tables. An independently implemented, 10,000-draw percentile bootstrap of the paper summaries gives **96–109**. Leaving out each paper in turn gives **100–100**. Neither check measures reporting or screening bias. **801 of 1,064** papers have only one extracted lab row; that is not the same as saying they each performed only one measurement.

## 2. Sensitivity to source location

Each scenario recomputes the paper medians after filtering rows; papers with no remaining rows drop out. The last column recomputes the original headline using only the papers that survive the filter, **without** filtering their original rows. This separates the change in paper composition from the change in which rows each remaining paper contributes.

| Scenario | Rows | Papers | Papers dropped | Remaining papers with changed medians | New median | Unfiltered median, same papers |
|---|---:|---:|---:|---:|---:|---:|
| All lab-tagged | 1,683 | 1,064 | 0 | 0 | 100 | 100 |
| Main article only, including abstracts | 1,495 | 1,049 | 15 | 26 | 101.5 | 100 |
| Omit abstract rows | 1,301 | 741 | 323 | 35 | 94 | 95 |
| Main article only, omit abstracts | 1,113 | 719 | 345 | 46 | 95.5 | 95.5 |

The two medians can agree while individual paper summaries change. These filters are deliberately simple stress tests, **not** quality adjudication or a direct-measurement-only classification. In particular, an abstract can report a valid result, and a supplement can contain the only eligible result in a paper.

## 3. How much could missing papers matter?

Keep the observed 1,064 summaries unchanged. Add the stated number of hypothetical paper summaries. Placing all missing values below or above the observed distribution brackets the median over all possible locations of those missing values.

| Additional papers, relative to observed count | Papers added | Possible completed median |
|---|---:|---:|
| 5% | 53 | 97–107 |
| 10% | 106 | 90.5–112 |
| 25% | 266 | 72–129 |
| 50% | 532 | 49–180 |

These are **scenario bounds**, not confidence intervals, estimates of how many papers are missing, or predictions of bias direction. They do not model omitted rows or misclassification within already-included papers. The 10% example shows why a precise bootstrap interval alone is not a convincing argument for generalizability.

## 4. What can be cited now?

> In the December 2026 open-access compilation, the median of paper-level medians for 1,064 papers with lab-tagged records was 100 (IQR 49–180; paper-bootstrap 95% interval 96–109). This describes the records captured under the compilation’s search and extraction rules.

Do not substitute “all phages,” “directly measured in every paper,” or a mechanistic conclusion about the traits in the source data. The original validation file records **101 correct, 2 errors and 1 questionable** across 104 rows from 91 papers. This audit recounted those verdicts; it did not independently re-score those rows. Since the sample was of extracted values, it cannot establish recall.

**Next test that could change the conclusion:** Draw a stratified random set of papers from the screened list, including papers that contributed no retained values. Have two reviewers independently screen and extract them without the automated results, then adjudicate. On the same sampled papers, compare paper inclusion, extract recall, measurement classification and the resulting paper-weighted median. Use the known sampling fractions when pooling strata. A separate search beyond the original open-access frame would be needed to assess coverage bias outside that frame.

## Reproduce

Input snapshot: [original source commit](https://github.com/mbaffour/mbaffour.github.io/tree/4c210cc00930af33ad234d3ffe41a1525dd3e950/research/burst-size). Exact input hashes and unrounded outputs are in [results.json](results.json). The script rejects inputs that do not match those hashes. It reads the existing CSVs without changing them; no extra copy of the data is stored here.

From the repository root, on a checkout containing the unchanged source data. If those files are not in your checkout, obtain them from the pinned snapshot above first:

```sh
python3 research/burst-size-independent-audit/analyze.py \
  --master research/burst-size/data/master_burst_sizes.csv \
  --validation research/burst-size/data/validation_sample.csv > /tmp/reproduced-burst-size-audit.json
diff -u research/burst-size-independent-audit/results.json /tmp/reproduced-burst-size-audit.json
(cd research/burst-size-independent-audit && python3 -B -m unittest -v test_analyze.py)
```

Python 3.8+; standard library only. The original results are linked, not replaced.
