# Burst size by family: host (bacterial) family × viral family

Burst size seen through two taxonomies: the **bacterial host's family** (NCBI Taxonomy) and the **phage's viral family**, using the current **ICTV families, which are defined by genome phylogeny**. The cross-tabulation shows how much each matters with the other held fixed. Lab one-step-growth values only. The **paper is the unit** everywhere, cross-tab cells included: each paper contributes the median of its values, and 95% intervals come from a cluster bootstrap that resamples whole papers. See `PROVENANCE.md` for tool versions and field confidence, and `data/ground_truth_review.csv` for the human-verification sheet.

## How viral family was assigned (read first)

- Of 1,683 lab values, 1,199 carry some phage-family label. **767 use the abolished morphology names** (*Siphoviridae / Myoviridae / Podoviridae*), which describe tail shape, not genetic relatedness. A "siphovirus" can belong to dozens of unrelated genomic families, so these rows are **excluded** from the viral-family analysis.
- **432 values carry a current genome-based ICTV family** (e.g. *Straboviridae* = T4-like, *Autographiviridae* = T7-like, *Drexlerviridae* = T1-like). These are the only rows used for viral family.
- **The label is the family named in the paper, not one derived from the genome here.** The pipeline takes the most-mentioned current family name in each article (a paper-level heuristic). No GenBank accession was matched to NCBI taxonomy, so the family is not verified per phage, and it is the top priority in the human review sheet.
- Host families come from NCBI Taxonomy of the stated host genus (all 79 genera resolved) and are reliable.

## Burst size by viral family (genome-based ICTV)

Families with ≥3 papers (16 families, 265 paper-family entries). Small n, so read as indicative.

| Viral family (ICTV) | Papers | Values | Median | 95% CI | Geomean | IQR |
|---|--:|--:|--:|--:|--:|--:|
| Drexlerviridae | 30 | 42 | 118.7 | 78.5–196.2 | 122.0 | 69.4–258.2 |
| Straboviridae | 44 | 64 | 117.5 | 81.0–165.0 | 127.6 | 57.8–269.0 |
| Casjensviridae | 9 | 20 | 110.5 | 26.0–286.0 | 94.3 | 32.5–234.0 |
| Microviridae | 4 | 12 | 109.5 | — | 84.8 | 32.0–302.2 |
| Schitoviridae | 14 | 19 | 107.5 | 83.2–215.0 | 127.9 | 81.8–207.0 |
| Demerecviridae | 16 | 21 | 104.5 | 52.0–189.0 | 90.0 | 49.5–170.5 |
| Autographiviridae | 75 | 123 | 100.0 | 76.8–134.5 | 94.1 | 49.5–175.8 |
| Mesyanzhinovviridae | 8 | 8 | 99.5 | 17.2–173.0 | 85.3 | 36.7–153.5 |
| Rountreeviridae | 7 | 9 | 91.0 | 23.0–167.0 | 61.5 | 26.7–145.0 |
| Herelleviridae | 24 | 36 | 82.5 | 50.0–138.5 | 76.1 | 39.6–158.0 |
| Ackermannviridae | 15 | 21 | 73.0 | 40.0–143.0 | 68.6 | 48.5–140.0 |
| Zobellviridae | 3 | 3 | 64.0 | — | 66.0 | 54.5–82.0 |
| Inoviridae | 4 | 11 | 60.2 | — | 56.3 | 42.6–120.2 |
| Cystoviridae | 3 | 3 | 60.0 | — | 55.1 | 51.5–62.5 |
| Chaseviridae | 6 | 19 | 55.5 | 30.6–165.0 | 61.4 | 46.2–89.5 |
| Tectiviridae | 3 | 3 | 23.0 | — | 30.6 | 14.5–115.0 |

## Burst size by host (bacterial) family

Families with ≥5 papers (25 families). All lab values, whatever the phage label.

| Host family | Papers | Values | Median | 95% CI | Geomean | IQR |
|---|--:|--:|--:|--:|--:|--:|
| Moraxellaceae | 74 | 110 | 153.5 | 124.5–184.0 | 131.7 | 80.0–232.5 |
| Lactobacillaceae | 7 | 11 | 149.0 | 80.0–300.0 | 116.8 | 106.8–273.5 |
| Alcaligenaceae | 10 | 12 | 143.5 | 72.8–1742.0 | 273.4 | 91.0–1354.0 |
| Morganellaceae | 9 | 10 | 140.0 | 13.0–475.0 | 91.2 | 28.5–228.0 |
| Aeromonadaceae | 29 | 38 | 139.0 | 87.0–212.0 | 135.1 | 68.0–270.0 |
| Pectobacteriaceae | 6 | 10 | 123.5 | 33.0–476.5 | 113.3 | 56.2–191.5 |
| Burkholderiaceae | 15 | 19 | 120.0 | 75.0–177.0 | 105.7 | 74.6–168.5 |
| Enterobacteriaceae | 432 | 718 | 110.0 | 100.0–119.5 | 103.9 | 60.0–187.1 |
| Vibrionaceae | 70 | 93 | 109.5 | 93.5–132.2 | 106.8 | 51.0–224.0 |
| Microcystaceae | 6 | 14 | 103.5 | 29.5–239.5 | 62.1 | 62.8–144.2 |
| Yersiniaceae | 8 | 16 | 98.8 | 57.0–290.0 | 110.3 | 59.2–177.5 |
| Pseudomonadaceae | 116 | 207 | 97.5 | 68.0–110.0 | 76.1 | 49.8–156.4 |
| Bacillaceae | 19 | 28 | 96.5 | 53.0–130.0 | 85.3 | 49.0–141.5 |
| Roseobacteraceae | 7 | 33 | 96.0 | 89.5–120.0 | 95.4 | 92.8–110.0 |
| Erwiniaceae | 10 | 13 | 83.4 | 17.5–252.0 | 67.2 | 18.1–240.8 |
| Streptococcaceae | 15 | 32 | 81.0 | 43.0–197.0 | 77.2 | 37.0–162.8 |
| Staphylococcaceae | 65 | 91 | 76.0 | 49.0–103.0 | 69.0 | 31.0–148.5 |
| Clostridiaceae | 6 | 6 | 72.5 | 16.5–272.0 | 66.4 | 29.0–145.8 |
| Propionibacteriaceae | 6 | 8 | 71.8 | 34.9–736.2 | 98.4 | 49.0–106.0 |
| Enterococcaceae | 41 | 51 | 71.0 | 60.0–110.0 | 84.3 | 50.0–155.0 |
| Mycobacteriaceae | 14 | 19 | 59.9 | 26.4–100.0 | 43.0 | 29.5–98.9 |
| Lysobacteraceae | 28 | 36 | 55.7 | 41.8–100.0 | 68.7 | 39.5–129.8 |
| Rhizobiaceae | 6 | 9 | 53.5 | 7.3–377.8 | 43.2 | 12.8–84.9 |
| Listeriaceae | 6 | 8 | 26.6 | 8.0–106.0 | 22.7 | 16.8–37.1 |
| Synechococcaceae | 5 | 7 | 20.5 | 1.0–315.0 | 18.7 | 11.0–32.0 |

## Cross-tab: host family × viral family

Median burst (papers) for every host × viral-family cell with ≥2 values. Sparse, so treat single-digit paper counts as indicative.

| Host family | *Drexlerviridae* | *Straboviridae* | *Casjensviridae* | *Microviridae* | *Schitoviridae* | *Demerecviridae* | *Autographiviridae* | *Mesyanzhinovviridae* | *Rountreeviridae* | *Herelleviridae* | *Ackermannviridae* | *Zobellviridae* | *Inoviridae* | *Cystoviridae* | *Chaseviridae* | *Leviviridae* | *Peduoviridae* |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Enterobacteriaceae | 131.5 (28) | 105.5 (31) | 32.5 (5) |  | 144.5 (4) | 104.5 (16) | 88.2 (30) |  |  | 60 (1) | 86.5 (14) | 82 (2) |  |  | 58 (3) | 603 (1) |  |
| Pseudomonadaceae |  |  |  |  | 279 (4) |  | 83.5 (9) | 104 (7) |  |  |  |  | 67 (1) | 62.5 (2) |  |  |  |
| Staphylococcaceae |  |  |  |  |  |  |  |  | 60.7 (6) | 92.5 (14) |  |  |  |  |  |  |  |
| Moraxellaceae |  | 245.5 (4) |  |  |  |  | 164.5 (14) |  |  |  |  |  |  |  |  |  |  |
| Vibrionaceae |  | 260 (5) |  |  | 107.5 (2) |  | 114 (10) |  |  |  |  |  |  |  |  |  |  |
| Aeromonadaceae |  | 50 (3) |  |  |  |  | 35.5 (3) |  |  |  |  |  |  |  |  |  | 295.5 (2) |
| Enterococcaceae |  |  |  |  |  |  |  |  |  | 95.5 (4) |  |  |  |  |  |  |  |
| Bacillaceae |  |  |  |  |  |  |  |  |  | 78.5 (4) |  |  |  |  |  |  |  |
| Morganellaceae |  |  |  |  |  |  | 13 (3) |  |  |  |  |  |  |  |  |  |  |
| Rhizobiaceae |  |  |  | 669 (1) | 53.5 (2) |  |  |  |  |  |  |  |  |  |  |  |  |
| Hafniaceae |  |  |  |  |  |  | 9448.5 (1) |  |  |  |  |  |  |  | 53 (1) |  |  |
| Erwiniaceae |  |  |  |  |  |  | 83.4 (2) |  |  |  |  |  |  |  |  |  |  |
| Flavobacteriaceae |  |  |  | 39 (1) |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Burkholderiaceae |  |  |  |  | 215 (1) |  |  |  |  |  |  |  |  |  |  |  |  |
| Lysobacteraceae |  |  |  |  |  |  |  |  |  |  |  |  | 53.5 (1) |  |  |  |  |
| Roseobacteraceae |  |  | 89.5 (1) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Shewanellaceae |  |  |  |  | 24 (1) |  |  |  |  |  |  |  |  |  |  |  |  |
| Streptococcaceae |  |  |  |  |  |  |  |  | 282.9 (1) |  |  |  |  |  |  |  |  |

## What the cross-tab shows

- **Genomic families separate what morphotype lumps together.** Within Enterobacteriaceae (host held fixed, cells with ≥5 papers), viral families range from **32.5** (*Casjensviridae*) to **131.5** (*Drexlerviridae*), 4.0×. The three morphotypes on the same host sit at 100–119 (1.19×).
- **The same viral family still shifts with the host.** *Straboviridae* runs **260** on Vibrionaceae vs **105.5** on Enterobacteriaceae (2.5×, cells with ≥5 papers).
- **The same viral family still shifts with the host.** *Autographiviridae* runs **164.5** on Moraxellaceae vs **83.5** on Pseudomonadaceae (2.0×, cells with ≥5 papers).
- **Both axes matter; the data can't rank them.** With the host fixed, viral family shifts the median 1.2–4.0× (4 hosts). With the viral family fixed, the host shifts it 2.0–2.5× (2 families). Only a handful of cells reach 5 papers, so this is a pattern to verify, not a ranking.
- **The Gram-negative advantage is visible on the host axis**: the high host families (Moraxellaceae, Aeromonadaceae, Vibrionaceae, Enterobacteriaceae) are Gram-negative, and the low ones (Staphylococcaceae, Enterococcaceae, Mycobacteriaceae, Listeriaceae) are Gram-positive or acid-fast.

## Contrast: morphotype (tail shape, not a family)

Shown only to make the point above concrete. Morphotype is well covered but is not a taxonomic family, so it is not used as the viral-family axis.

| Morphotype | Papers | Values | Median | 95% CI | Geomean | IQR |
|---|--:|--:|--:|--:|--:|--:|
| myovirus | 323 | 483 | 110.0 | 100.0–120.0 | 94.2 | 52.0–174.0 |
| microvirus (ssDNA) | 4 | 12 | 109.5 | — | 84.8 | 32.0–302.2 |
| podovirus | 183 | 260 | 100.0 | 85.0–112.5 | 86.8 | 49.5–151.8 |
| siphovirus | 315 | 512 | 87.0 | 76.0–100.0 | 85.8 | 42.9–174.5 |
| inovirus (filamentous) | 4 | 11 | 60.2 | — | 56.3 | 42.6–120.2 |
| tectivirus | 4 | 4 | 27.0 | — | 30.7 | 18.8–75.0 |

Host held fixed, morphotype shifts the median 1.2–3.5× across 8 host families (cells with ≥5 papers). Every cell is in `data/crosstab_host_x_morphotype.csv`.

## Verification (this pass)

- **Value fidelity:** the reported value appears verbatim in its own source sentence or table cell for **1,680 / 1,683 (99.8%)** lab rows. The 3 exceptions are rounding (e.g. 370.70 → 370.7).
- **Host family:** all 79 genera resolve to a family via NCBI Taxonomy; 0 rows lack a family.
- **Viral family:** the family name appears in the captured burst-size sentence for only **3 of the 145** family-labelled rows in the review sheet. It is stated elsewhere in the paper and assigned by frequency, so these labels need human confirmation.
- **Cross-tab weighting fixed (2026-12-12):** cross-tab cells were previously the median of all values in the cell, so one paper with many phages could dominate. They are now the median of per-paper medians, matching every other table. One-way tables were unaffected.

## Files from this analysis

| File | Contents |
|---|---|
| `data/family_ictv.csv` | viral-family (ICTV) table |
| `data/family_host.csv` | host-family table |
| `data/crosstab_host_x_ictv.csv` | every host × viral-family cell |
| `data/family_morphotype.csv`, `data/crosstab_host_x_morphotype.csv` | morphotype contrast |
| `data/family_analytics.json` | all of the above as one JSON |
| `figures/17_host_x_viral_family.png` | host × viral-family heatmap |
| `data/ground_truth_review.csv` | 195-row human verification sheet |

*Generated by `scripts/18_family_report.py` from `data/family_analytics.json`.*
