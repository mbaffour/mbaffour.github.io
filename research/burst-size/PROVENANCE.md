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
| NCBI E-utilities (esummary db=nuccore, efetch db=taxonomy) | each GenBank/ENA/DDBJ/RefSeq accession found in a paper → organism, length, taxid → full lineage incl. ICTV realm/class/order/family/genus | public API, retrieved **2026-12-12**; requests send `tool=burst-size-compilation` and no contact details; raw responses cached so reruns are offline and byte-identical |
| ICTV ontology on EBI OLS4 (`ontology=ictv`) | map each family label used in the papers to its current ICTV taxon | public API, retrieved 2026-12-12; ICTV release **MSL41** |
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
| 18 | `family_report.py` | generate `FAMILY_ANALYSIS.md` from `family_analytics.json` |
| 19 | `family_figure.py` | host family × genome-based viral family heatmap (`figures/17_host_x_viral_family.png`) |
| 20 | `dashboard_tables.py` | fill the data-driven tables in `dashboard.html` (family tables, labels-vs-genomes, audit reconciliation, robustness, review-sheet summary) from the data; idempotent |
| 21 | `genbank_accessions.py XML_DIR CACHE_DIR` | find every nucleotide accession in each paper's JATS full text (reference list removed), flag its sentence as *deposit* vs *comparison*, resolve through NCBI nuccore + taxonomy, map paper labels to current ICTV taxa via OLS (`genbank_mentions.csv`, `genbank_records.csv`, `ictv_label_map.csv`) |
| 22 | `genomic_family.py` | link each lab row to the paper's own genome and score the old label against it (`genomic_family_by_row.csv`, `genomic_family_summary.json`); writes a join table keyed by master row number, so the audit-pinned `master_burst_sizes.csv` is untouched |

Run order for the family work: 21 → 22 → 16 → 13 (figure 07 only changes) → 17 → 18 → 19 → 20.
Scripts 16, 17, 18, 13 (figure 07), 19 and 20 all read the genome join table.

## Ground-truth status of each field (what a human should trust vs check)

| Field | How assigned | Confidence | Verification |
|---|---|---|---|
| `value` (burst size) | regex over the exact sentence / table cell | **High** | value appears verbatim in its own source text for **1,680/1,683 = 99.8%** of lab rows (3 "misses" are rounding, e.g. 370.70 vs 370.7); a 104-value hand sample scored precision ≈ 0.98 |
| `host_genus` → `host_family`/order/class/phylum/`gram` | NCBI Taxonomy of the stated host genus | **High** | all 79 genera well-formed; 0 rows missing a family |
| `host_species` | binomial regex on text | Medium | 27 parse artifacts blanked (script 15); some remain (display only) |
| `latent_period_min` | regex near "latent period" | Medium–High | 14/14 hand-checked correct in earlier pass |
| `phage_family` (master column, unchanged) | **most-frequent ICTV family name in the whole article text** (08_metadata.py) — paper-level, not per-phage | Low–Medium | superseded for analysis by the genome-based viral family below. Where it can be compared with a classified genome (144 rows) it agrees 134/144 times; 767 rows carry ICTV-**abolished** morphology labels (sipho/myo/podoviridae), which are morphotypes, not families |
| viral family (`genomic_family_by_row.csv` + rule in 16) | the ICTV family of the paper's **own GenBank genome** in NCBI Taxonomy; else the authors' label if still a current ICTV family | **High** where genome-linked (463 rows / 341 papers); Medium for label-only (194 rows / 118 papers) | link rules and audit below; every row carries its accession, NCBI organism and the paper's own sentence naming the accession |
| `morphotype` | most-frequent morphotype word in the article | Medium | same paper-level heuristic; the myo/sipho/podo split is usually clear in the text |
| `lifestyle`, `genome_kb`, `moi`, `temperature_c`, `medium` | heuristic regex | Low (filter-only) | not used for headline statistics; genome/MOI/temperature are not plotted |

**Bottom line for human review:** the *numbers* and the *host* taxonomy are solid. Viral
family is genome-verified for about two-thirds of the values that have one; the label-only
remainder and the label-vs-genome conflicts are the focus of `ground_truth_review.csv`.

## Independent audit reconciliation

A separate, independently written audit lives in
[`../burst-size-independent-audit/`](../burst-size-independent-audit/) (standard-library
Python only, its own code, its own seed). It reads this compilation's CSVs without
changing them and refuses to run unless the inputs match pinned SHA-256 hashes.

**Pinned inputs** (snapshot commit `4c210cc00930af33ad234d3ffe41a1525dd3e950`):

| File | SHA-256 | Matches current repo? |
|---|---|---|
| `data/master_burst_sizes.csv` | `aa59178b4611be900fe7341c490d8c4e050c1e09644183359f4f3f66f98c4166` | yes, and also matches the copy published with the dashboard |
| `data/validation_sample.csv` | `ec3918d846426e7e23d551b9e175819d9c8693ddb0770c86378e1fba6b01ebd4` | yes (committed blob) |

**Re-run 2026-12-12:** the reproduce command in the audit README produced output
**byte-identical** to the committed `results.json`, and its 4 unit tests pass.

```sh
# from the repository root
python3 research/burst-size-independent-audit/analyze.py \
  --master research/burst-size/data/master_burst_sizes.csv \
  --validation research/burst-size/data/validation_sample.csv > /tmp/audit.json
diff -u research/burst-size-independent-audit/results.json /tmp/audit.json   # no output = reproduced
(cd research/burst-size-independent-audit && python3 -B -m unittest -v test_analyze.py)
```

> **Line-ending gotcha.** The repo's `.gitattributes` is `* text=auto`, so git stores CSVs
> with LF. A working copy written by Python's `csv.writer` (which emits CRLF) still looks
> "clean" to `git status`, but its SHA-256 differs and the audit will refuse it. If that
> happens, normalize the file to LF, or check out a fresh copy. The content is unchanged.

**Side by side** (lab-tagged values; paper = unit unless stated):

| Statistic | This compilation | Independent audit | Agree? |
|---|---|---|---|
| Papers / lab values | 1,064 / 1,683 | 1,064 / 1,683 | ✓ |
| Median of paper medians | 100 | 100.0 | ✓ |
| 95% paper-bootstrap interval | 96–109 (seed 20261210) | 96–109 (10,000 draws, seed 3471) | ✓ |
| Interquartile range | 49–180 | 49–180 | ✓ |
| Geometric mean | 91.63 | 91.63 | ✓ |
| Arithmetic mean | 218.6 | 218.56 | ✓ |
| Row-weighted median (each value counts once) | 98 | 98.0 | ✓ |
| Hand-validation sample | 101 correct / 2 error / 1 questionable of 104 | same file, recounted (not re-scored) | ✓ |

**Robustness checks the audit adds** (none of these change the headline):

- **Leave-one-paper-out:** the median stays at 100 whichever paper is dropped.
- **Source location:** keeping main-text rows only gives 101.5 (1,049 papers). Dropping
  abstract rows gives 94, but that removes 323 papers, and those same 741 papers have a median
  of 95 *before* any row is filtered. So the shift comes from *which papers* remain, not from
  abstract values being wrong.
- **Missing-paper bounds** (worst-case placement of hypothetical extra papers, *not* a
  confidence interval): +5% papers → 97–107; +10% → 90.5–112; +25% → 72–129; +50% → 49–180.

**Open items both reviews agree on** (needed before calling anything "ground truth"):

1. **Phage-family labels: now checked against genomes where possible (2026-12-12).** The audit
   noted that legacy morphotypes are not verified viral families. Viral family now comes from
   each phage's own GenBank genome for 463 lab values
   (341 papers; see "Genome-verified viral family" below).
   194 values still rest on the authors' label, and
   386 come from papers with no
   accession in the text; these, and the 10 conflicting rows, need a person.
2. **Recall is unmeasured.** The 104-row validation sampled *extracted* values, so it measures
   precision only. Estimating recall needs a stratified sample of screened papers, including
   papers that contributed no values, reviewed blind by two readers and then adjudicated.
3. **Search-flow counts don't reconcile.** The README reports 2,576 main-query and 1,357
   environmental-query hits. The `found_by` column of `papers_screened.csv.gz` (re-counted
   here 2026-12-12) records **2,540** main and **1,340** natural memberships (1,450 main-only +
   1,090 both + 250 natural-only = 2,790 unique PMCIDs). The gaps of 36 and 17 are probably hits
   that were never retrieved or parsed as full text, but no log records that yet. Reconcile them
   from the harvest logs before drawing a PRISMA-style flow diagram. Do not close the gap by
   subtraction.

**Correction made while reconciling (2026-12-12):** the dashboard's "By host bacterium" text
quoted *row-weighted* family medians (Moraxellaceae ~148, Lysobacteraceae ~47,
*Mycobacterium* ~56), while its figures and caveats use the paper as the unit. The text now
gives the paper-unit values: **~154, ~56 and ~60**. Figures and data files were already
correct; only the prose changed.

**Second correction, same day:** the family cross-tabs (`crosstab_host_x_ictv.csv`,
`crosstab_host_x_morphotype.csv`) took the median of *all values* in a cell, so one paper
reporting many phages could dominate it (e.g. Hafniaceae × myovirus 2,069 → 425 once each
paper counts once). `16_family_analysis.py` now uses the median of per-paper medians, like
every other table. One-way family tables and all headline numbers were unaffected. The
script's output order was also made deterministic (it iterated Python sets), so reruns are
now byte-identical, and its CSVs are written with LF line endings.

**Viral family means genome-based ICTV families.** The family comparison crosses host
(bacterial) family with the current ICTV viral families, which are defined by genome
phylogeny. The abolished morphology labels (Myo-/Sipho-/Podoviridae) are not used as a
family axis. (Superseded the same day: viral family is now taken from each phage's own
GenBank genome where possible; see "Genome-verified viral family" below.) (The family CIs here can differ by ±1 in the last digit from
`analytics_by_group.csv` because they come from separate bootstrap runs: seed 20261210
there, 20261212 here.)

## Genome-verified viral family (2026-12-12)

**Why.** `phage_family` was the most-mentioned family name in each article, which can be the
family of a *related* phage the paper compares against. Families since the 2022 ICTV
reorganisation are defined by genome phylogeny, so the reliable source is the phage's own
genome record.

**How (scripts 21–22).**

1. *Find accessions.* Regex over each paper's JATS full text with the reference list removed:
   INSDC nucleotide accessions (1 letter + 5 digits, 2 letters + 6 or 8 digits) and RefSeq
   `NC_`; protein IDs ignored. 5,686 paper–accession mentions in 919 papers; 4,806 unique
   accessions, of which NCBI knows 4,591, 3,713 are viral and 2,147 viral records have a family.
2. *Deposit vs comparison.* Each mention's sentence (sentences also end at paragraph/cell
   boundaries and numbered headings, but not after "no.", "Fig.", "et al.") is flagged
   *deposit* ("deposited in GenBank under accession…", "available under…") unless it also reads
   as comparison ("similar", "identity", "compar…", BLAST, phylogeny, "reference", "belongs to").
3. *Link to the row* (first rule that applies):
   `name`: the row's phage name is a whole token of the NCBI title/organism (φ/ϕ → phi; a
   `vB_XxxY_` prefix may be dropped); `paper-single`: the paper's only own genome (deposit
   sentence, not a RefSeq `NC_` copy, not in a sentence that also lists RefSeq reference genomes,
   organism named after the paper's host genus or another genus of the same host family);
   `paper-unanimous`: several own genomes that all share one family (family verified; the
   accession shown is one of them). A genome name-matched to a different phage in the same
   paper is never given to another row. Otherwise unassigned; nothing is guessed.
4. *Family* = NCBI Taxonomy family of the record's taxid. NCBI follows ICTV; current release
   MSL41 (checked via the ICTV ontology on OLS). Renames that matter here: *Autographiviridae*
   → order *Autographivirales* (T7 now in *Autotranscriptaviridae*; also *Autoscriptoviridae*),
   *Microviridae* → class *Microviricetes*, *Leviviridae* → *Fiersviridae*; λ is now in
   *Zimmerviridae*.

**Results.** 919 of 1,683 lab rows (671 papers) link to their own viral
genome (`name` 174, `paper-single` 511, `paper-unanimous` 234);
463 rows (341 papers) get an ICTV family, and 456 link to genomes ICTV has
not yet placed in a family. Unassigned: no viral accession in text 386; no own genome
identified 224; paper deposited genomes of different families and the row could not be
told apart 152.

**Old labels vs genomes.** Exact 93; consistent after renames 41; conflict
10 (9 phages, listed in `FAMILY_ANALYSIS.md`; genome family used); morphology-only label
437 (of which 246 gain a real family); no label 214.

**Matcher audit.** All conflicts and a random sample of 24 links were read against the
paper's own sentence. Two failure modes were found and fixed: an accession in an endolysin
comparison sentence ("By comparing the amino acid sequences of endolysins…") was counted as a
deposit because "comparing" was not a comparison cue, and a figure-legend list of reference
genomes ("accession numbers were as follows: T5 (NC_005859), Bf23 (OR083247)…") was treated
as the paper's own. The 28 links whose organism names another genus of the same host family
(e.g. a Salmonella-named phage tested on *E. coli*) were all the paper's own deposited phage.
With the cache, scripts 21 and 22 rerun byte-identically.

**Not changed.** `master_burst_sizes.csv` and `validation_sample.csv` are untouched (their
SHA-256 are pinned by the independent audit). `analytics_by_group.csv` / the workbook's
`lab_by_phage_family` dimension still group by the paper's text label; the genome-based
tables are `family_viral.csv` and `family_viral_genome_only.csv`.
