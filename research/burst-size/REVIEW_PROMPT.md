# Burst-size project — review handoff & ChatGPT prompt

A self-contained package for having ChatGPT (or any external reviewer) critique this work.

## Where everything is

- **GitHub repo:** `mbaffour/mbaffour.github.io`
- **Branch:** `claude/determined-edison-3aqvpm`
- **Folder:** `research/burst-size/`
- **Browse on GitHub:** https://github.com/mbaffour/mbaffour.github.io/tree/claude/determined-edison-3aqvpm/research/burst-size
- **Raw file URL pattern** (public repo → a browsing-enabled reviewer can fetch these):
  `https://raw.githubusercontent.com/mbaffour/mbaffour.github.io/claude/determined-edison-3aqvpm/research/burst-size/<file>`
- **Live dashboard:** a private Claude artifact (visible only to the repo owner) — external reviewers cannot open it.

| Thing | Path (under `research/burst-size/`) |
|---|---|
| Full method, numbers, caveats | `README.md` |
| Primary-source map for each claim | `SOURCES.md` |
| Dashboard page | `dashboard.html` |
| Master data (1,853 values, 1 per row) | `data/master_burst_sizes.csv` |
| Workbook (10 sheets) | `data/burst_size_master.xlsx` |
| Grouped statistics | `data/analytics_by_group.csv`, `data/analytics.json` |
| Leaderboard (1,428 phages ranked) | `data/burst_size_leaderboard.csv` |
| All extracted incl. excluded + reasons | `data/burst_sizes_all.csv.gz` |
| Host taxonomy + Gram | `data/taxonomy.json` |
| Classic reference values | `data/literature_anchors.csv` |
| Validation sample (precision check) | `data/validation_sample.csv` |
| Papers screened | `data/papers_screened.csv.gz` |
| Figures (16) | `figures/01…16_*.png`, `burst_size_figure.png` |
| Pipeline scripts | `scripts/01…15_*.py` |

## Headline findings (what to scrutinize)

- Median published burst size = **100** progeny/cell (95% CI 96–109, one value per paper; n = 1,064 papers / 1,683 values); geometric mean 92; arithmetic mean 219 (right-skewed); IQR 49–180.
- Host dominates: Gram-negative ≈ 1.4× Gram-positive (108 vs 75); phylum gradient Pseudomonadota 110 ≫ Bacillota 76 > Actinomycetota 59 > Cyanobacteriota 50 > Bacteroidota 42.
- No continuous variable predicts burst strongly: latent period ρ = −0.17, genome size ρ = −0.08 (weak, negative); MOI ρ = −0.01, year ρ = +0.01 (flat). None explains > ~3% of rank variance.
- Latent period does **not** increase burst (negative overall and within every well-sampled species; ~even within-paper).
- Highest value ~16,931 (unnamed *Salmonella* phage, abstract/low-MOI calc); highest cleanly measured = *Hafnia* phage Ca (~11,800).
- These are lab one-step-growth values; in-situ bursts are several times smaller.

## Method in one paragraph

Open-access papers were harvested from Europe PMC/PMC, supplements downloaded, and burst-size values extracted with each value tied to its source sentence. Inclusion rules were fixed before computing statistics; values cited from other papers were excluded, keeping only measured one-step-growth values. Hosts were mapped to full NCBI taxonomy (restricted to Bacteria/Archaea subtrees to avoid animal-genus homonyms) plus Gram stain. Statistics use the paper as the unit (each paper contributes the median of its values) with a cluster bootstrap that resamples whole papers; the median and geometric mean are preferred over the arithmetic mean because the distribution is right-skewed over four orders of magnitude. A random 104-value sample was hand-validated (precision ≈ 0.98).

---

## Prompt to paste into ChatGPT

> You are a skeptical microbiology + biostatistics peer reviewer. I compiled published bacteriophage "burst size" (progeny released per infected cell) from open-access literature to produce a citable average. The work lives in the GitHub repo **`mbaffour/mbaffour.github.io`**, branch **`claude/determined-edison-3aqvpm`**, folder **`research/burst-size/`** (browse: https://github.com/mbaffour/mbaffour.github.io/tree/claude/determined-edison-3aqvpm/research/burst-size ; raw files: `https://raw.githubusercontent.com/mbaffour/mbaffour.github.io/claude/determined-edison-3aqvpm/research/burst-size/<file>`). Key files: `README.md` (full method + numbers + caveats), `SOURCES.md` (primary-source map), `data/master_burst_sizes.csv` (1,853 values), `data/analytics_by_group.csv` (grouped stats), `data/burst_size_leaderboard.csv` (1,428 phages ranked), `figures/01…16_*.png`. I'm pasting the README below (and, if you have browsing, you may fetch the data/figures from the raw URLs). Review it rigorously and tell me where it's wrong, weak, or overclaimed. Do NOT just summarize — critique.
>
> Assess, point by point:
>
> **1. Methodology**
> - Is "one value per paper = the paper's median," with a cluster bootstrap resampling whole papers, the right way to avoid pseudoreplication? Any flaw?
> - Median + geometric mean vs arithmetic mean for this right-skewed, 4-orders-of-magnitude distribution — appropriate? Anything else to report?
> - Inclusion rules: I excluded values cited from other papers (e.g. phage N4 ~3,000) and kept only measured one-step-growth values. Right call? Does it bias the estimate?
> - Screening bias: only OPEN-ACCESS papers, mostly 2010–2026, heavily phage-therapy. How much could that skew a "representative" burst size, and in which direction?
>
> **2. Statistics & claims**
> - Headline: median 100 (CI 96–109), geomean 92, mean 219, IQR 49–180, n = 1,064 papers. Sound?
> - "Host dominates; Gram-negative ~1.4× Gram-positive; no continuous variable explains > ~3% of rank variance." Are Spearman ρ + permutation p-values + probability-of-superiority the right tools? Is calling ρ = −0.08 and ρ = −0.17 "significant but weak" honest given the n?
> - Latent period: I claim burst size does NOT increase with latent period (ρ = −0.17 overall; negative within every well-sampled species; ~even within-paper). The textbook expectation is a within-single-phage latency/yield tradeoff. Is my "cross-study data can't test the within-phage curve" caveat correct, or am I misrepresenting the biology?
> - Confounders I failed to control (host growth rate, cell size, assay method, MOI, how "infected cells" are counted)?
>
> **3. Data quality & honesty**
> - I found parse errors confined to display columns (some host_species and phage names) but verified genus/family/Gram/phylum are clean. Is "the stats are unaffected" a safe claim, or should I be more cautious?
> - Extremes up to ~16,931 (abstract/low-MOI calculations) are included but flagged. Right approach, or exclude outright?
> - What's the single biggest threat to the validity of "median published burst size = 100," and what one analysis would most strengthen or falsify it?
>
> **4.** Give me a prioritized list of concrete fixes, and rewrite any sentence from the README that overstates the evidence.
>
> [PASTE README.md HERE]
