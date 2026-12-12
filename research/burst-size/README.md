# Average bacteriophage burst size: a compilation of published values

Compiled 2026-12-09. The **burst size** is the number of phage progeny released per infected cell.

This is the expanded compilation: it now reads **supplementary files as well as main text**, carries a
**full metadata and taxonomy sheet** for every value, and separates **laboratory** from **in-situ (natural)**
measurements. The earlier main-text-only version is superseded.

## Answer in one paragraph

Across **1,064 open-access papers that report a one-step growth experiment** (1,683 reported values), the
**median published burst size is 100 progeny per infected cell** (95% interval 96–109, one value per paper).
With one value per paper, the geometric mean is 92, the interquartile range 49–180, and 95% of papers report
under ~530. The distribution is strongly right-skewed — the arithmetic mean is 219, pulled up by a handful of papers
reporting several thousand — so **use the median or geometric mean, not the arithmetic mean.** These are
laboratory values. Burst sizes counted directly in naturally infected cells are several times smaller: in this
compilation the in-situ set is small (14 values, 7 papers; median ~72) and is best anchored to the classic
field literature — about **24 in marine and 34 in freshwater** systems (Parada et al. 2006) and **24** across
bacterioplankton (Wommack & Colwell 2000).

![Distribution of published burst sizes](burst_size_figure.png)

*A: one-step-growth (lab) values, log scale, with the median, geometric mean, arithmetic mean, and the
literature band for in-situ TEM means (24–34). B: median by host family (families with ≥8 papers; dots are
medians, bars are 95% intervals from resampling papers). C: lab vs natural, log scale. The full figure set by
group is in [`figures/`](figures/) — see [Figures](#figures) below.*

## Numbers to cite

| What | Median | Geometric mean | Mean | IQR | n |
|---|---|---|---|---|---|
| **Lab, one value per paper (main estimate)** | **100** (96–109) | 92 | 219 | 49–180 | 1,064 papers |
| Lab, every reported value | 98 | 85 | 225 | 42–180 | 1,683 values |
| All sources, one value per paper | 100 (91–103) | — | — | — | 1,151 papers |
| Natural / in situ (small sample) | 72 (14–115) | 51 | — | 14–119 | 7 papers |

95% intervals in brackets, from a bootstrap that resamples **whole papers** (2,000 draws; shown where ≥5
papers). Values from one paper (several phages, mutants or conditions) are not independent, so the paper is the
unit: "one value per paper" means each paper contributes the median of the values it reports.

**Highest reported burst sizes.** The single largest value in the compilation is **~16,931 PFU/cell**, an
unnamed *Salmonella enteritidis* phage — but it is an abstract figure from an unusual low-MOI (10⁻⁵)
calculation, not a clean one-step count. The highest **cleanly measured, named** phage is ***Hafnia* phage Ca**
(~10,000–11,800 PFU/cell; [PMC8861465](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8861465/), 2021, a paper
titled *"…Reveals Extraordinarily Large Burst Size"*). Almost all of the top values are lytic phages of
Gram-negative hosts. Every distinct phage ranked highest→lowest (1,428 phages) is in
[`data/burst_size_leaderboard.csv`](data/burst_size_leaderboard.csv), and the dashboard has a sortable version.

**By host Gram stain** (lab, one value per paper): Gram-negative **108** (100–113, 874 papers),
Gram-positive **75** (64–85, 172), acid-fast (*Mycobacterium*) 60 (31–98, 14). Phages of Gram-positive hosts
burst smaller.

**By host family** (lab, one value per paper; median, 95% interval, papers):

| Family | Median | 95% interval | Papers |
|---|---|---|---|
| Moraxellaceae (*Acinetobacter*) | 154 | 124–183 | 74 |
| Alcaligenaceae (*Achromobacter*, *Bordetella*) | 144 | 73–1,742 | 10 |
| Morganellaceae (*Proteus*, *Providencia*, *Morganella*) | 140 | 13–475 | 9 |
| Aeromonadaceae | 139 | 87–212 | 29 |
| Burkholderiaceae | 120 | 75–160 | 15 |
| Enterobacteriaceae (*E. coli*, *Klebsiella*, *Salmonella*, *Enterobacter*, *Shigella*) | 110 | 100–120 | 432 |
| Vibrionaceae | 110 | 95–132 | 70 |
| Yersiniaceae (*Yersinia*, *Serratia*) | 99 | 57–290 | 8 |
| Pseudomonadaceae | 98 | 68–110 | 116 |
| Bacillaceae (*Bacillus*) | 97 | 53–130 | 19 |
| Erwiniaceae | 83 | 18–252 | 10 |
| Streptococcaceae | 81 | 43–197 | 15 |
| Staphylococcaceae | 76 | 49–103 | 65 |
| Enterococcaceae | 71 | 60–110 | 41 |
| Mycobacteriaceae | 60 | 31–98 | 14 |
| Lysobacteraceae (*Xanthomonas*, *Stenotrophomonas*) | 56 | 42–100 | 28 |

Wide intervals (Alcaligenaceae, Morganellaceae, Yersiniaceae, Erwiniaceae) mean fewer than ~15 papers; treat
those medians as rough. Every family, genus and species breakdown — and the same split for natural samples — is
in `data/analytics.json` and `data/analytics_by_group.csv`, and can be recomputed for any taxon from
`data/master_burst_sizes.csv`.

**Suggested wording:** "Across 1,064 open-access studies reporting one-step growth experiments, the median
published burst size was 100 phages per infected cell (95% CI 96–109; interquartile range 49–180; geometric
mean 92; one value per study), with 95% of studies below ~530 [this compilation]. Phages of Gram-negative hosts
burst larger (median 108) than those of Gram-positive hosts (75). Burst sizes measured in situ by electron
microscopy are lower, averaging 24 in marine and 34 in freshwater systems [Parada et al. 2006]."

When you cite a specific number for a specific phage, cite the original paper: every row in
`data/master_burst_sizes.csv` carries its DOI/PMID and the exact sentence or table cell the value came from.

## Figures

All figures are in [`figures/`](figures/), drawn by `scripts/13_figures.py` (the breakdowns) and
`scripts/14_insights.py` (correlations, effect sizes, production rate) from the master sheet. They share
one convention: lab values, **one dot per paper** (the median of its values), the group median in orange, its
95% interval from resampling papers, and burst size on a log axis. An interactive gallery of all of them,
with the statistics tables, is in [`dashboard.html`](dashboard.html).

| Figure | Question it answers |
|---|---|
| [`01_metrics_distribution`](figures/01_metrics_distribution.png) | What does the whole distribution look like, and where do the 5th/25th/50th/75th/95th percentiles, geometric mean and mean fall? |
| [`02_host_family`](figures/02_host_family.png) | Does burst size differ by host bacterial family? |
| [`03_host_genus`](figures/03_host_genus.png) | … by host genus? |
| [`04_host_species`](figures/04_host_species.png) | … by host species (≥10 papers)? |
| [`05_gram_and_phylum`](figures/05_gram_and_phylum.png) | … by Gram stain, phylum and class? |
| [`06_phage_morphotype_lifestyle`](figures/06_phage_morphotype_lifestyle.png) | … by phage morphotype (myo/sipho/podo …) and lytic vs temperate? |
| [`07_phage_family_ictv`](figures/07_phage_family_ictv.png) | … by viral family (ICTV, from the phage's own GenBank genome where available)? |
| [`08_lab_vs_natural`](figures/08_lab_vs_natural.png) | How do lab values compare with in-situ values and the classic reference phages? |
| [`09_metrics_by_family`](figures/09_metrics_by_family.png) | Every summary metric (5th pct … max) for each host family, as a table |
| [`10_metrics_by_genus`](figures/10_metrics_by_genus.png) | The same for each host genus |
| [`11_by_year`](figures/11_by_year.png) | Have published burst sizes drifted over 2010–2026? (No: the yearly median stays near 100.) |
| [`12_extremes`](figures/12_extremes.png) | Which papers report the 15 highest and 15 lowest values? |
| [`13_latent_vs_burst`](figures/13_latent_vs_burst.png) | Do phages with longer latent periods have larger bursts? (Weakly the opposite: Spearman ρ = −0.17.) |
| [`14_predictors`](figures/14_predictors.png) | Which continuous variables correlate with burst size, and how strongly? (None strongly; latent period −0.17 and genome size −0.08 are the only significant ones, both weakly negative; MOI and year are flat.) |
| [`15_gram_lifestyle_effect`](figures/15_gram_lifestyle_effect.png) | How big is the Gram-stain and lifestyle effect? (Gram-negative hosts ~1.4× Gram-positive; lytic slightly above temperate.) |
| [`16_production_rate`](figures/16_production_rate.png) | What is the implied virion production rate (burst ÷ latent), and does latency predict burst? (~4 virions/min; no — binned medians are flat.) |

### What drives burst size (from `14_insights.py`)

The host bacterium is the strongest signal; phage traits and assay settings move the number much less.

* **Correlations with burst size** (Spearman ρ, lab values, permutation *p*): latent period −0.17 (*n*=549, *p*<0.001),
  assay temperature −0.16 (*n*=96, n.s.), genome size −0.08 (*n*=611, *p*=0.04, heuristic field), MOI −0.01 (*n*=1,171, n.s.),
  publication year +0.01 (*n*=1,682, n.s.). None explains more than ~3% of the rank variance.
* **Gram stain** (per paper): Gram-negative median 108 (geomean 98, *n*=874) vs Gram-positive 75 (71, *n*=172) —
  about 1.4× larger, probability-of-superiority ≈ 0.60.
* **Lifestyle**: lytic 104 (97, *n*=858) vs temperate 80 (71, *n*=183) — a smaller, heavily overlapping gap.
* **Host phylum**: Pseudomonadota 110 ≫ Bacillota 76 > Actinomycetota 59 > Cyanobacteriota 50 > Bacteroidota 42.
* **Production rate**: burst ÷ latent period ≈ 4 virions/min (IQR 1.4–10, *n*=549).

![Burst size by host family](figures/02_host_family.png)

![All summary metrics by host family](figures/09_metrics_by_family.png)

## The master sheet and workbook

`data/master_burst_sizes.csv` — **one row per included value (1,853 rows)** — is the sheet to compute from.
Each row carries the value and its SD (where reported), the data source (lab / natural / unclear), phage name,
host genus/species, the **full host lineage** (family, order, class, phylum from NCBI Taxonomy) and Gram stain,
latent period, phage family and morphotype, lifestyle, genome size, MOI, temperature, medium, country,
whether it came from the **main text or a supplement**, the exact source, and the PMCID/PMID/DOI with
**resolvable links** (`pmc_url`, `doi_url`, `pubmed_url`) — every value opens its open-access primary source in
one click. Filter it by any column to get a burst size for a specific bacterial family, genus, host Gram type,
or condition. [`SOURCES.md`](SOURCES.md) maps each headline claim to the primary links behind it.

`data/burst_size_master.xlsx` is the same thing as a 10-sheet workbook for browsing: Read me, Summary, Burst
sizes (the master), Papers, By host taxon, By phage, Lab vs natural, Literature anchors, Validation, and an
Excluded summary.

## Reference values from the classic literature

Read directly from the sources (`data/literature_anchors.csv`):

| Source | What | Burst size |
|---|---|---|
| De Paepe & Taddei 2006, *PLoS Biol* 4:e193, Table 1 | 15 classic *E. coli* phages, same lab and conditions (37 °C) | λ 115, T4 150, T2 135, T7 260, T5 290, T3 200, φX174 180, P1 400, P2 160, Mu 200, φ80 600, PRD1 50, MS2 400, R17 3,570 (median of the 15: 200) |
| Wommack & Colwell 2000, *Microbiol Mol Biol Rev* 64:69 | in situ bacterioplankton, Table 2 | average 24 |
| Wommack & Colwell 2000, citing Børsheim 1993 | marine phage isolates, one-step growth | average 185 |
| Parada, Herndl & Weinbauer 2006, *J Mar Biol Assoc UK* 86:613 | in situ, marine / freshwater | means 24 / 34 |

Two of these were not read in full. For Parada et al. 2006 only the abstract was readable (the full text is
paywalled). Børsheim 1993 is cited through Wommack & Colwell. Read both before citing them directly.

## How the compilation was made

1. **Search** (`scripts/01_harvest.py`). Europe PMC, run 2026-12-09. A main query —
   `"burst size" AND (phage OR bacteriophage OR bacteriophages OR phages) AND OPEN_ACCESS:y AND IN_EPMC:y`
   (2,576 hits) — plus an in-situ/environmental query (1,357 hits) to pull natural studies. **2,790 full texts**
   were downloaded from NCBI PMC (1,450 main-only, 1,090 in both queries, 250 natural-only). The list is
   `data/papers_screened.csv.gz`, tagged by which query found each paper.
2. **Supplements** (`scripts/06_supplements_download.py`). Every data-bearing supplementary file (spreadsheets,
   Word, PDF, delimited text, archives) was downloaded from the PMC Open Access set — **4,426 files across
   1,879 papers**. Images and videos were skipped.
3. **Extraction** (`scripts/02_extract.py`, `scripts/07_supp_extract.py`). Each value comes from a sentence
   that mentions a burst size (or a yield "per infected cell") or from a table/spreadsheet column headed "burst
   size". Exponents are preserved (10^3 is not read as 103). The extractor rejects rates and concentrations
   (PFU/mL), standard deviations, MOI values, sample sizes and statistics (`n = 5`, `F = 18.89`),
   percent-change columns, ratios, list markers, computed/plotted columns (absurd precision, per-column value
   caps), and numbers inside phage names. Every value keeps the sentence or cell it came from.
4. **Inclusion rules** (`scripts/03_select.py`, fixed before any average was computed):
   * research articles and brief reports only, with "phage" in the title or abstract;
   * value in the abstract, results, a caption, a table or a supplement — not the introduction, methods or
     discussion, where other papers' values are quoted;
   * no reference citation, no modelling/assumed-value wording, no comparison with previously reported phages;
   * a single number between 1 and 20,000 (ranges and "> x" bounds are kept in the full table but not averaged);
   * the same number repeated in one paper counts once (main text kept over supplement);
   * **lab set:** papers describing a one-step growth experiment. Each value is also classified lab / natural
     (in-situ TEM count or viral-production estimate) / unclear.
5. **Metadata and taxonomy** (`scripts/08_metadata.py`, `scripts/09_taxonomy.py`). Host, phage, method and
   condition fields per paper; host genera mapped to full NCBI lineage and Gram stain. The NCBI lookup is
   restricted to the Bacteria and Archaea subtrees, because many bacterial genus names are also animal genera
   (*Bacillus* is a stick insect, *Serratia* a firefly, *Proteus* a salamander) and an unrestricted search
   returns the animal; three genera NCBI returns no usable record for (*Pelagibacter*, *Raoultella*,
   *Rhodobacter*) are filled by hand from LPSN. Morphotype spellings (siphoviridae / siphovirus / siphophage /
   typos) are collapsed to one label per morphology.
6. **Validation.** After the rules were frozen, a **fresh stratified sample of 104 values** (main text,
   supplements, and all natural values) was hand-scored: **2 errors, precision 0.98** (95% interval ~0.93–1.0).
   Both errors were in theoretical-modelling supplement PDFs (a replication-cycle count read as a burst size,
   and a PDF line-number artifact); **all 73 main-text values were correct.** The scored sample with verdicts
   is `data/validation_sample.csv`.
7. **Analytics and figures** (`scripts/10_master.py`, `scripts/11_workbook.py`, `scripts/12_figure.py`,
   `scripts/13_figures.py`, `scripts/14_insights.py`): the master sheet, per-group statistics with paper-level
   bootstrap intervals, the workbook and the full figure set (breakdowns, correlations, effect sizes,
   production rate).
8. **Species cleanup** (`scripts/15_cleanup_species.py`): blanks a handful of `host_species` cells that captured
   a parse artifact (e.g. "Salmonella counts") while keeping the correct genus; the genus→family→Gram mapping is
   untouched, so no statistic changes.

To reproduce, run the scripts in order (`01`→`15`) against a working directory; a new search will also pick up
papers published after 2026-12-09.

## Files

| File | Contents |
|---|---|
| `SOURCES.md` | every headline claim mapped to its primary-source link |
| `data/master_burst_sizes.csv` | the 1,853 included values, one per row, with full metadata + host taxonomy + source sentence + resolvable `pmc_url`/`doi_url`/`pubmed_url` |
| `data/burst_size_master.xlsx` | the same, as a 10-sheet browsable workbook |
| `data/analytics.json` | every statistic quoted here, plus by source / phylum / class / order / family / genus / species / Gram / phage family / morphotype / lifestyle / year |
| `data/analytics_by_group.csv` | the grouped statistics as a flat table |
| `data/burst_size_leaderboard.csv` | all 1,428 distinct phages ranked by highest reported burst size, with host, morphotype, latent period, source links, the verbatim reporting sentence, and a `value_note` flagging abstract/calculated vs one-step figures |
| `data/burst_sizes_all.csv.gz` | all extracted values including excluded ones, with the reason for each exclusion |
| `data/taxonomy.json` | host genus → NCBI lineage + Gram stain |
| `data/literature_anchors.csv` | the classic reference values above, with how each was checked |
| `data/validation_sample.csv` | the 104-value precision check, with verdicts |
| `data/papers_screened.csv.gz` | all 2,790 papers searched, tagged by query |

## What this does not tell you

* **Lab values, not nature.** One-step growth curves use fast-growing hosts in rich medium. In-situ burst sizes
  are several times smaller, and rise with host growth rate and cell size. The natural set here is small (most
  field studies report ranges, not single values), so lean on the field literature for the in-situ figure.
* **Published values, as published.** Methods differ between labs (MOI, whether unadsorbed phage are removed,
  dividing by infected cells or by all cells). A few papers report implausibly large values (up to ~17,000);
  these are nearly all from high-titre/low-MOI calculations and are the papers' own claims. The median and
  geometric mean barely move without them.
* **Which phages get published.** Most papers characterise therapy candidates against clinical pathogens
  (*Klebsiella*, *Pseudomonas*, *Acinetobacter*, *Staphylococcus*, *E. coli*). Environmental, temperate and
  slow-growing systems are under-represented, and large burst sizes are often highlighted, which may bias
  published values upward.
* **Open access only, and recall is unknown.** Precision was checked (0.98); how many values were missed was
  not. The `unclear` source class (156 values) holds values that could not be confidently labelled lab vs
  modelling/natural — they are kept out of the lab headline.
* **Condition fields are heuristic.** Host taxonomy, Gram stain, latent period (hand-checked, 14/14 correct) and
  phage morphotype are reliable. But `genome_kb`, `moi`, `temperature_c` and `medium` are the first matching
  value found anywhere in the paper, which is often not the one tied to the burst-size experiment; an audit
  found 14% of `genome_kb` values sitting at exactly 10, 20 or 200 kb (ladder/fragment sizes). These columns are
  usable for filtering but are **not** plotted against burst size, and a genome-size figure was dropped for this
  reason. The latent-period figure is kept because that field passed its hand-check.
