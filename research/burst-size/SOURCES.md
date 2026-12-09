# Primary sources for every claim

Every burst-size value in this compilation links to its primary source. Open
[`data/master_burst_sizes.csv`](data/master_burst_sizes.csv) (or the **Burst sizes** sheet of
[`data/burst_size_master.xlsx`](data/burst_size_master.xlsx)): each of the 1,853 rows carries three
resolvable links to the paper it came from, plus the exact sentence or table cell:

| Column | Example | Resolves to |
|---|---|---|
| `pmc_url` | `https://www.ncbi.nlm.nih.gov/pmc/articles/PMC355274/` | the open-access full text (present for **100%** of values) |
| `doi_url` | `https://doi.org/10.1371/journal.pbio.0040193` | the publisher's page (99%) |
| `pubmed_url` | `https://pubmed.ncbi.nlm.nih.gov/4129839/` | the PubMed record (99%) |

So "the primary source for a value" is never more than one column away. This page maps the **summary claims**
in the README to the evidence behind each.

## Headline statistics (computed, not cited)

These are **not** single-paper claims — they are computed over the compiled values, and their "primary source"
is the full set of individually-linked papers:

| Claim | Where every contributing value is linked |
|---|---|
| Lab median **100**/paper (95% CI 96–109), geometric mean **85**, IQR 42–180 — 1,064 papers | all `source=lab` rows of [`master_burst_sizes.csv`](data/master_burst_sizes.csv) |
| Gram-negative **101** vs Gram-positive **70** | filter the same file by `gram_stain` |
| By-family medians (Moraxellaceae 148 … Lysobacteraceae 47) | filter by `host_family`; per-group numbers in [`data/analytics_by_group.csv`](data/analytics_by_group.csv) |
| Highest included value 16,931; lowest 1 | sort the file by `value`; each row has its own `pmc_url`/`doi_url` |

The `analytics.json` / `analytics_by_group.csv` grouped tables also record, for each group, the `highest_doi`
and `lowest_doi` so the extreme of any taxon is one click away.

## Externally cited numbers (direct primary links)

These numbers are quoted in the README from outside the compiled set. Each is a direct link:

| Claim | Primary source | Link |
|---|---|---|
| Classic *E. coli* phages (λ 115, T4 150, T7 260, R17 3,570, median 200) | De Paepe & Taddei 2006, *PLoS Biol* 4:e193, Table 1 | https://doi.org/10.1371/journal.pbio.0040193 |
| In-situ bacterioplankton average **24** | Wommack & Colwell 2000, *Microbiol Mol Biol Rev* 64:69–114 | https://doi.org/10.1128/mmbr.64.1.69-114.2000 |
| In-situ marine **24** / freshwater **34** | Parada, Herndl & Weinbauer 2006, *J Mar Biol Assoc UK* 86:613–621 *(abstract only; full text paywalled)* | https://doi.org/10.1017/S002531540601352X |
| Marine isolates average **185** | Børsheim 1993, *FEMS Microbiol Ecol* 102:141–159 — **read secondhand** via Wommack & Colwell 2000; the original was not located directly, so cite it only after reading it | https://doi.org/10.1128/mmbr.64.1.69-114.2000 (the Wommack & Colwell page where it is quoted) |
| Phage **N4** ~**3,000**/cell (lysis-inhibited) | Schito 1974, *J Virol* 13:186–196 — the single primary measurement every later paper cites | https://www.ncbi.nlm.nih.gov/pmc/articles/PMC355274/ · https://doi.org/10.1128/jvi.13.1.186-196.1974 |

All classic anchors live in [`data/literature_anchors.csv`](data/literature_anchors.csv), which now carries a
`url` column and a `how_checked` note stating whether each was read in full, in abstract only, or secondhand.

## What a link does and does not guarantee

* **Open access.** Every `pmc_url` is an open-access full text in Europe PMC / PMC — all 2,790 harvested papers
  were open access, so no link is paywalled. The three externally-cited references above are the exception:
  Parada 2006 was read in abstract only and Børsheim 1993 was not read directly (both flagged in the anchors file).
* **The link is to the paper, not a guarantee of the paper's method.** The value is the paper's own claim. The
  `sentence`, `where`, `matched_text`, `moi`, `temperature_c` and `medium` columns let you judge each one; a few
  high values (>3,000) are high-titre/low-MOI calculations and are flagged in the README caveats.
* **One value, one row, one set of links.** Where a paper reports several phages or conditions, each value is a
  separate row with the same paper links but its own sentence.
