# Burst-size study: methods and verification log

**Status:** working document, not a new dataset or a peer-reviewed result. Started 2026-12-11. The original compilation is unchanged. This log distinguishes what the original pipeline did, what the independent audit reproduced, and what still needs source review.

## Frozen inputs and completed checks

- Original input: [2026-12-09 compilation, pinned commit](https://github.com/mbaffour/mbaffour.github.io/tree/4c210cc00930af33ad234d3ffe41a1525dd3e950/research/burst-size). The [independent audit](https://github.com/mbaffour/mbaffour.github.io/tree/097ce467768b395049666ef5083ff72b14a24f05/research/burst-size-independent-audit) records input SHA-256 hashes, code, and outputs.
- **Arithmetic reproduced:** Of the original records, 1,683 were tagged laboratory and grouped into 1,064 papers by PMCID. Using one median per paper, the median is 100, IQR 49–180, arithmetic mean 218.56, and paper-bootstrap interval 96–109 (10,000 independent-audit resamples, seed 3471). This verifies a calculation on retained records, not eligibility, measurement validity, search completeness, or a typical value for a distinct phage.
- **Search-flow counts not reconciled:** The original README reports 2,576 main-query hits and 1,357 environmental-query hits, versus 2,540 and 1,340 query memberships respectively in the stated 2,790-full-text frame. The differences (36 and 17) are not exclusion counts and may overlap. Reconcile hit counts, duplicate IDs and unavailable/unparsed full texts from the harvest logs before drawing a flow diagram. Do not silently reconcile them by subtraction.
- **Record classification checked in code:** `03_select.py` can inherit a paper's laboratory class for a row and deduplicates based on PMCID and numeric value. Neither step verifies an individual source result. Equal values can be distinct observations.
- **Output order checked in code:** `10_master.py` writes summaries; `15_cleanup_species.py` subsequently edits the master CSV. Regenerate and diff all species-level outputs after cleanup before saying those outputs are unchanged.
- **Taxonomy scope checked:** The prominent README table groups by **bacterial host family**, not **viral family**. Historical morphotypes are not verified current viral families. The existing table is not a substitute for the paper's proposed viral-family comparison.
- **Validation boundary:** The original 104-row audit records 101 correct, 2 errors and 1 questionable. It sampled extracted rows and cannot establish recall. The separate 20-paper pilot has a first-pass review, not an independently adjudicated reference set. Keep the answer key and first-pass decisions out of the second reader's materials.

## Verification workflow for the short paper

1. **Freeze the review frame.** Log each exact search string, database, date, returned ID list, duplicate rule, access/retrieval outcome and reason for excluding a paper. Keep the original frame separate from any expanded search. Track full text and supplement access independently.
2. **Review the paper before seeing the extractor.** Two readers independently log the source locator (section, figure/table, or supplement and page), whether the paper reports its own result, and whether the record is directly reported, model-derived, secondary, unclear, or ineligible. Preserve the original unit and denominator category rather than assuming comparability. Log missing evidence as unresolved, not as absent. Include papers that contributed no retained rows to check for misses.
3. **Verify identity before grouping.** Keep the as-published name distinct from the verified identity. Record the evidence for merging or splitting names, and a source and release/date for each verified family assignment. Preserve legacy labels in a separate field. Mark unresolved identity or family explicitly; never use bacterial host family as a proxy.
4. **Compare and adjudicate.** Keep both initial decisions read-only once submitted. Log disagreements, final decisions, who adjudicated and why, plus a source locator. Keep a disposition for every sampled paper and report unresolved and inaccessible cases separately. The intentionally stratified pilot is not an unweighted estimate of the whole corpus.
5. **Freeze one analysis release.** Keep the paper-weighted result as a labeled reference. Before proceeding to any phage-level summary, specify how repeated records and repeated publications of the same underlying evidence are handled. Provide paper, record, and distinct-identity counts separately. Report exclusions and unresolved mappings overall and by coverage stratum. Rebuild tables and figures from the same frozen inputs, label the unit of every statistic, and compare outputs to the previous release.

### Decision log fields

Paper ID | source locator | access status | reviewer ID | original/secondary/unclear | evidence type | unit/denominator status | identity evidence status | taxonomy evidence status | final disposition | reason | decision date

### Wording to use now

> In the frozen open-access compilation, the median of paper-level medians across 1,064 papers with laboratory-tagged records was 100 (IQR 49–180; 95% paper-bootstrap interval 96–109). This estimate describes the retained records, not a population of bacteriophages.

No new family averages or claims about search recall are established by this log.
