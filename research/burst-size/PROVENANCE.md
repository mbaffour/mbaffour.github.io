# Provenance & reproducibility

Everything needed to reproduce and audit the burst-size compilation: exact tool
versions, data sources, random seeds, the script pipeline, and the current
ground-truth status of each field. Companion to `README.md` (findings) and
`FAMILY_ANALYSIS.md` (the families-vs-families analysis).

## Tool / environment versions (as run 2026-12-12)

| Component | Version |
|---|---|
| Python | 3.13.18 |
| numpy | 2.5.3 |
| matplotlib | 3.11.2 |
| openpyxl | 3.1.5 |
| Platform | Linux-6.18.44 x86_64, glibc 2.39 |

No SciPy is used; correlations, bootstraps and rank statistics are implemented
directly (see `scripts/14_insights.py`, `scripts/16_family_analysis.py`) so results
do not depend on a SciPy version. Fonts: Inter / Space Grotesk (figures and dashboard).

## Data sources

| Source | Used for | Access |
|---|---|---|
| Europe PMC (REST) + PMC Open Access | paper discovery and full-text JATS XML | public API |
| PMC Open Access subset (AWS S3) | supplementary files | public bucket |
| NCBI E-utilities (esearch/efetch, Taxonomy) | host genus → family/order/class/phylum, Gram | public API; genus lookups restricted to the Bacteria (txid2) and Archaea (txid2157) subtrees to avoid animal-genus homonyms |
| Crossref | DOI verification for reference values | public API |
| LPSN | manual fill for a few genera NCBI returned no family for | manual |

- **Literature search cutoff:** 2026-12-09. A re-run will also pick up papers published after that date.
- **Corpus:** 2,790 papers screened (`data/papers_screened.csv.gz`); 1,151 papers contributed ≥1 included value; 1,853 values total (1,683 lab, 14 natural, 156 unclear).

## Random seeds

| Script | Seed | Use |
|---|---|---|
| `13_figures.py` | 20261210 | per-paper bootstrap CIs (numpy default_rng), jitter |
| `14_insights.py` | 20261210 | bootstrap CIs, permutation p-values, jitter |
| `16_family_analysis.py` | 20261212 | cluster bootstrap (4,000 draws) for family CIs |
| `17_review_sheet.py` | 20261212 | stratified sampling of the review sheet |

Bootstraps resample **whole papers** (cluster bootstrap), because values from one paper
are not independent.

## Pipeline (run scripts in order against a working directory)

| # | Script | Does |
|---|---|---|
| 01 | `harvest.py` | find open-access papers reporting a burst size (Europe PMC) |
| 02 | `extract.py` | pull burst-size values + exact source sentence from full-text XML |
| 03 | `select.py` | merge main-text + supplement values; apply inclusion rules |
| 04 | `summarise.py` | first-pass summary |
| 05 | `figure.py` | first-pass distribution figure |
| 06 | `supplements_download.py` | fetch supplementary files from PMC OA on S3 |
| 07 | `supp_extract.py` | extract values from supplement tables/spreadsheets |
| 08 | `metadata.py` | paper-level metadata: phage family, morphotype, lifestyle, latent period, genome, MOI, etc. |
| 09 | `taxonomy.py` | host genus → NCBI lineage + Gram (Bacteria/Archaea subtrees) |
| 10 | `master.py` | build `master_burst_sizes.csv`, `analytics.json`, `analytics_by_group.csv` |
| 11 | `workbook.py` | assemble the 10-sheet Excel workbook |
| 12 | `figure.py` | 3-panel overview figure |
| 13 | `figures.py` | 13-figure breakdown set |
| 14 | `insights.py` | correlations, effect sizes, production-rate figures |
| 15 | `cleanup_species.py` | blank 27 host_species parse artifacts (keeps genus; no statistic changes) |
| 16 | `family_analysis.py` | families-vs-families tables + cross-tabs (`family_*.csv`, `crosstab_*.csv`, `family_analytics.json`) |
| 17 | `review_sheet.py` | human ground-truth review sheet (`ground_truth_review.csv`) |

## Ground-truth status of each field (what a human should trust vs check)

| Field | How assigned | Confidence | Verification |
|---|---|---|---|
| `value` (burst size) | regex over the exact sentence / table cell | **High** | value appears verbatim in its own source text for **1,680/1,683 = 99.8%** of lab rows (3 "misses" are rounding, e.g. 370.70 vs 370.7); a 104-value hand sample scored precision ≈ 0.98 |
| `host_genus` → `host_family`/order/class/phylum/`gram` | NCBI Taxonomy of the stated host genus | **High** | all 79 genera well-formed; 0 rows missing a family |
| `host_species` | binomial regex on text | Medium | 27 parse artifacts blanked (script 15); some remain (display only) |
| `latent_period_min` | regex near "latent period" | Medium–High | 14/14 hand-checked correct in earlier pass |
| `phage_family` | **most-frequent ICTV family name in the whole article text** (08_metadata.py) — paper-level, not per-phage | **Low–Medium — priority to review** | the family name appears in the captured burst-size sentence for only ~1–6% of rows (it is stated elsewhere in the paper). It can misfire when a paper names another family more often, or studies several phages of different families under one label. Also, 767 rows carry ICTV-**abolished** morphology labels (sipho/myo/podoviridae), which are morphotypes, not families |
| `morphotype` | most-frequent morphotype word in the article | Medium | same paper-level heuristic; the myo/sipho/podo split is usually clear in the text |
| `lifestyle`, `genome_kb`, `moi`, `temperature_c`, `medium` | heuristic regex | Low (filter-only) | not used for headline statistics; genome/MOI/temperature are not plotted |

**Bottom line for human review:** the *numbers* and the *host* taxonomy are solid; the
*phage-family* labels are the weak link and are the focus of `ground_truth_review.csv`.
