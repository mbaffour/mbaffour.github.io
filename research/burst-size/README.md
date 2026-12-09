# Average bacteriophage burst size: a compilation of published values

Compiled 2026-12-09. The burst size is the number of phage progeny released per infected cell.

## Answer in one paragraph

Across **1,051 open-access papers that report a one-step growth experiment** (1,508 reported values), the
**median published burst size is 100 progeny per infected cell** (95% interval 96–110). The geometric mean is
91 (85–98) and the interquartile range is 50–180. 95% of papers fall between 10 and 1,000. The distribution is
strongly right-skewed: the arithmetic mean is 210 (171–259), pulled up by a few papers reporting several
thousand. **Use the median or geometric mean, not the arithmetic mean.** These are laboratory values. Burst
sizes counted directly in naturally infected cells are about a quarter of this: about 24 in marine and 34 in
freshwater systems (Parada et al. 2006), and 24 across bacterioplankton studies (Wommack & Colwell 2000).

![Distribution of published burst sizes](burst_size_distribution.png)

*A: one value per paper (the median of the values it reports), log scale. B: median by the host genus named in
the paper title, genera with at least 15 papers; bars are 95% intervals from resampling papers.*

## Numbers to cite

| What | Median | Geometric mean | Mean | IQR | n |
|---|---|---|---|---|---|
| One value per paper (main estimate) | **100** (96–110) | 91 (85–98) | 210 (171–259) | 50–180 | 1,051 papers |
| Every reported value | 98 (91–102) | 84 (78–91) | 208 (169–252) | 43–173 | 1,508 values |
| Every value, excluding those above 2,000 | 96 (90–100) | 80 (74–86) | 145 (134–156) | 42–167 | 1,491 values |

95% intervals in brackets, from a bootstrap that resamples whole papers (4,000 draws). Values from one paper
(several phages, mutants or conditions) are not independent, so the paper is the unit.

**By host genus** (one value per paper; genus named in the title): *Acinetobacter* 154 (129–188, 69 papers),
*Escherichia* 129 (110–151, 118), *Aeromonas* 132 (83–211, 28), *Klebsiella* 110 (92–139, 124), *Salmonella* 111
(79–122, 88), *Vibrio* 110 (95–140, 67), *Pseudomonas* 100 (74–120, 102), *Enterobacter* 100 (67–151, 15),
*Bacillus* 97 (61–153, 15), *Staphylococcus* 76 (48–107, 63), *Enterococcus* 72 (61–125, 37). Phages of
Gram-positive hosts tend to sit lower, but most intervals overlap. Full numbers are in `data/summary.json`.

**Suggested wording:** "Across 1,051 open-access studies reporting one-step growth experiments, the median
published burst size was 100 phages per infected cell (95% CI 96–110; interquartile range 50–180; geometric
mean 91), with 95% of studies between 10 and 1,000 [this compilation]. Burst sizes measured in situ by
electron microscopy are lower, averaging 24 in marine and 34 in freshwater systems [Parada et al. 2006]."

When you cite a specific number for a specific phage, cite the original paper: every row in
`data/burst_sizes_main.csv` carries its DOI/PMID and the exact sentence the value came from.

## Reference values from the classic literature

These were read directly from the sources (`data/literature_anchors.csv`):

| Source | What | Burst size |
|---|---|---|
| De Paepe & Taddei 2006, *PLoS Biol* 4:e193, Table 1 | 15 classic *E. coli* phages, same lab and conditions (37 °C) | λ 115, T4 150, T2 135, T7 260, T5 290, T3 200, φX174 180, P1 400, P2 160, Mu 200, φ80 600, PRD1 50, MS2 400, R17 3,570 (median of the 15: 200) |
| Wommack & Colwell 2000, *Microbiol Mol Biol Rev* 64:69 | in situ bacterioplankton, Table 2 | average 24 |
| Wommack & Colwell 2000, citing Børsheim 1993 | marine phage isolates, one-step growth | average 185 |
| Parada, Herndl & Weinbauer 2006, *J Mar Biol Assoc UK* 86:613 | in situ, marine / freshwater | means 24 / 34 |

Two of these were not read in full. For Parada et al. 2006 only the abstract was readable (the full text is
paywalled). Børsheim 1993 is cited through Wommack & Colwell. Read both before citing them directly.
A 2025 meta-analysis of burst sizes for phages of ESKAPE and other priority pathogens (*World J Microbiol
Biotechnol*, doi:10.1007/s11274-025-04762-4) exists but was paywalled. It was not read, and its numbers are not used here.

## How the compilation was made

1. **Search** (`scripts/01_harvest.py`). Europe PMC query
   `"burst size" AND (phage OR bacteriophage OR bacteriophages OR phages) AND OPEN_ACCESS:y AND IN_EPMC:y`,
   run 2026-12-09: 2,576 hits, 2,540 with a PMC full text. All 2,540 full texts were downloaded from NCBI PMC.
   The list is `data/papers_screened.csv.gz`.
2. **Extraction** (`scripts/02_extract.py`). Each value is taken from a sentence that mentions a burst size (or
   a yield "per infected cell"), or from a table column headed "burst size". Exponents are kept (10^3 is not
   read as 103), and rates, concentrations (PFU/mL, CFU/mL), standard deviations and numbers inside phage
   names are rejected. Every value keeps the sentence or table cell it came from.
3. **Inclusion rules** (`scripts/03_select.py`, fixed before any average was computed):
   * research articles and brief reports only, with "phage" in the title or abstract;
   * sentence in the abstract, results, a caption or a table, not in the introduction, methods or
     discussion, where other papers' values are quoted;
   * no reference citation, no modelling or assumed-value wording, and no comparison with previously
     reported phages in the sentence;
   * a single number between 1 and 20,000 (ranges and "> x" bounds are kept in the full table but not used);
   * the same number repeated in one paper (for example, abstract and results) counts once;
   * main set: papers that describe a one-step (single-step) growth experiment.
4. **Validation.** The rules were developed on two random samples (60 and 80 values; 10 and 9 errors, and each
   cause was fixed). They were then frozen and scored on a **fresh random sample of 100** values from the main
   set: **99 were correct burst sizes from the paper's own experiment** (precision 0.99, 95% interval
   0.946–0.9997). The one error was a drop in titre written as "10^2 PFU per infected cell". The scored sample
   is `data/validation_sample.csv`.
5. **Summary** (`scripts/04_summarise.py`, `scripts/05_figure.py`): medians, geometric means and means, with
   paper-level bootstrap intervals.

To reproduce: `python3 scripts/01_harvest.py WORK && python3 scripts/02_extract.py WORK && python3
scripts/03_select.py WORK WORK/out && python3 scripts/04_summarise.py WORK/out && python3 scripts/05_figure.py WORK/out`.
A new search will also pick up papers published after 2026-12-09.

## Files

| File | Contents |
|---|---|
| `data/burst_sizes_main.csv` | the 1,508 values in the main set: value, SD where given, PMCID, PMID, DOI, year, journal, title, authors, host genus from title, section, and the exact source sentence |
| `data/burst_sizes_all.csv.gz` | all 3,795 extracted values, including excluded ones, with the reason for each exclusion |
| `data/summary.json` | every statistic quoted above, plus results by year |
| `data/literature_anchors.csv` | the classic reference values above, with how each was checked |
| `data/validation_sample.csv` | the 100-value precision check, with verdicts |
| `data/papers_screened.csv.gz` | all 2,540 papers searched |

## What this does not tell you

* **Lab values, not nature.** One-step growth curves use fast-growing hosts in rich medium. In situ burst
  sizes are 3–4 times smaller, and burst size rises with host growth rate and cell size.
* **Published values, as published.** Methods differ between labs (MOI, whether unadsorbed phage are removed,
  dividing by infected cells or by all cells). A few papers report implausibly large values (up to ~17,000 for
  dsDNA phages); they are the papers' own claims. The median and geometric mean barely move without them (see
  the table).
* **Which phages get published.** Most papers characterise therapy candidates against clinical pathogens
  (*Klebsiella*, *Pseudomonas*, *Acinetobacter*, *Staphylococcus*, *E. coli*). Environmental, temperate and
  slow-growing systems are under-represented. Large burst sizes are often highlighted as a selling point, which
  may bias published values upward.
* **Open access only, and recall is unknown.** Values given only in figures, supplementary files or unusual
  wording are missed. Precision was checked (99%); how many values were missed was not.
* **Host genus** is taken from the paper title only. 186 papers name none, so those papers are missing from panel B.
