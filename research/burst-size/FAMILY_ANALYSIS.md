# Burst size by family: bacterial host families vs phage families

A focused review of burst size through the two taxonomic lenses — the **host bacterium's family** and the **phage's family** — with cross-tabulation, so the host effect and the phage effect can be told apart. Lab one-step-growth values only; the **paper is the unit** (each paper contributes the median of its values); 95% intervals are a cluster bootstrap that resamples whole papers. See `PROVENANCE.md` for tool versions and field confidence, and `data/ground_truth_review.csv` for the human-verification sheet.

## The phage-family caveat (read first)

The `phage_family` field mixes two taxonomies. Of 1,199 labelled lab rows, **767 use ICTV-abolished morphology names** (*siphoviridae / myoviridae / podoviridae* — these are morphotypes, not families, retired by the ICTV in 2022) and only **432 carry a current ICTV family**. A phage labelled only "siphoviridae" could belong to any of dozens of modern families, so it cannot be placed in a family table. We therefore analyse two separate phage axes:

- **Morphotype** (myo- / sipho- / podovirus …) — well covered, from the `morphotype` field.
- **Current ICTV family** — correct but sparse (only the rows above).

Phage-family labels are assigned by a paper-level text-frequency heuristic (the most-mentioned family name in the article), **not** a per-phage verified classification, so they are the priority for human review. Host families come from NCBI Taxonomy of the stated host genus and are reliable.

## Burst size by host bacterial family

Families with ≥5 papers (25 families).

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

## Burst size by current ICTV phage family

Families with ≥3 papers (16 families). Small n — read as indicative.

| ICTV phage family | Papers | Values | Median | 95% CI | Geomean | IQR |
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

## Burst size by phage morphotype

| Morphotype | Papers | Values | Median | 95% CI | Geomean | IQR |
|---|--:|--:|--:|--:|--:|--:|
| myovirus | 323 | 483 | 110.0 | 100.0–120.0 | 94.2 | 52.0–174.0 |
| microvirus (ssDNA) | 4 | 12 | 109.5 | — | 84.8 | 32.0–302.2 |
| podovirus | 183 | 260 | 100.0 | 85.0–112.5 | 86.8 | 49.5–151.8 |
| siphovirus | 315 | 512 | 87.0 | 76.0–100.0 | 85.8 | 42.9–174.5 |
| inovirus (filamentous) | 4 | 11 | 60.2 | — | 56.3 | 42.6–120.2 |
| tectivirus | 4 | 4 | 27.0 | — | 30.7 | 18.8–75.0 |

## Cross-tab: host family × morphotype

Median burst (number of papers) for each host-family × morphotype cell with ≥3 values. Blank = too few. This is where host vs phage effects separate.

| Host family | Myovirus | Siphovirus | Podovirus |
|---|--:|--:|--:|
| Enterobacteriaceae | 105.0 (127) | 104.5 (117) | 96.5 (61) |
| Pseudomonadaceae | 70.0 (43) | 74.0 (21) | 121.8 (30) |
| Moraxellaceae | 161.0 (30) | 192.5 (9) | 116.0 (18) |
| Vibrionaceae | 118.0 (23) | 108.0 (25) | 106.0 (14) |
| Staphylococcaceae | 53.5 (19) | 35.7 (17) | 99.2 (15) |
| Enterococcaceae | 244.5 (6) | 70.0 (30) | — |
| Roseobacteraceae | — | 98.0 (6) | — |
| Aeromonadaceae | 180.0 (14) | 32.0 (4) | 80.5 (5) |
| Lysobacteraceae | 30.0 (6) | 62.0 (13) | 45.0 (5) |
| Streptococcaceae | — | 80.0 (9) | 107.0 (4) |
| Bacillaceae | 113.1 (11) | 80.0 (4) | — |
| Burkholderiaceae | 65.5 (7) | — | 177.0 (4) |
| Alcaligenaceae | 51.0 (2) | 107.0 (5) | 190.0 (3) |
| Yersiniaceae | 82.5 (3) | — | 72.0 (2) |
| Mycobacteriaceae | — | 62.0 (8) | — |
| Microcystaceae | 103.5 (2) | 57.0 (1) | — |
| Pectobacteriaceae | 102.0 (5) | — | — |
| Hafniaceae | 2069.0 (3) | — | — |
| Propionibacteriaceae | — | 64.5 (6) | — |
| Morganellaceae | — | 129.0 (4) | 29.5 (3) |
| Campylobacteraceae | 9.0 (4) | — | — |
| Erwiniaceae | 70.0 (4) | — | — |
| Listeriaceae | — | 26.6 (4) | — |
| Rhizobiaceae | — | 85.0 (2) | — |
| Oscillospiraceae | — | 38.0 (1) | — |
| Clostridiaceae | — | 39.4 (4) | — |
| Streptomycetaceae | — | 17.0 (2) | — |
| Microbacteriaceae | — | 69.0 (1) | — |
| Synechococcaceae | 30.0 (2) | — | — |
| Chromatiaceae | 162.0 (2) | — | — |
| Sphingomonadaceae | — | 30.0 (2) | — |

*Cell = median burst (papers). Read across a row: morphotype moves the number far less than the host does. Read down a column: the same morphotype gives very different bursts on different hosts — e.g. a myovirus runs high on Moraxellaceae/Aeromonadaceae and low on Staphylococcaceae.*

## Cross-tab: host family × current ICTV phage family

Cells with ≥2 values, highest-coverage first. Sparse, so treat as indicative; cells where `papers` ≪ `values` are dominated by one study.

| Host family | ICTV phage family | Values | Papers | Median burst |
|---|---|--:|--:|--:|
| Enterobacteriaceae | Straboviridae | 49 | 31 | 100.0 |
| Enterobacteriaceae | Autographiviridae | 44 | 30 | 83.5 |
| Enterobacteriaceae | Drexlerviridae | 40 | 28 | 134.5 |
| Moraxellaceae | Autographiviridae | 38 | 14 | 164.5 |
| Enterobacteriaceae | Demerecviridae | 21 | 16 | 82.0 |
| Enterobacteriaceae | Ackermannviridae | 20 | 14 | 97.0 |
| Staphylococcaceae | Herelleviridae | 20 | 14 | 82.5 |
| Enterobacteriaceae | Casjensviridae | 15 | 5 | 35.0 |
| Enterobacteriaceae | Chaseviridae | 15 | 3 | 55.0 |
| Pseudomonadaceae | Autographiviridae | 13 | 9 | 103.0 |
| Vibrionaceae | Autographiviridae | 11 | 10 | 115.0 |
| Enterobacteriaceae | Leviviridae | 11 | 1 | 603.0 |
| Flavobacteriaceae | Microviridae | 7 | 1 | 39.0 |
| Pseudomonadaceae | Mesyanzhinovviridae | 7 | 7 | 104.0 |
| Pseudomonadaceae | Inoviridae | 7 | 1 | 67.0 |
| Staphylococcaceae | Rountreeviridae | 7 | 6 | 30.7 |
| Enterococcaceae | Herelleviridae | 7 | 4 | 60.0 |
| Moraxellaceae | Straboviridae | 6 | 4 | 237.5 |
| Vibrionaceae | Straboviridae | 5 | 5 | 260.0 |
| Enterobacteriaceae | Schitoviridae | 5 | 4 | 106.0 |
| Bacillaceae | Herelleviridae | 5 | 4 | 40.0 |
| Hafniaceae | Autographiviridae | 4 | 1 | 9448.5 |
| Burkholderiaceae | Schitoviridae | 4 | 1 | 215.0 |
| Aeromonadaceae | Autographiviridae | 4 | 3 | 45.0 |
| Pseudomonadaceae | Schitoviridae | 4 | 4 | 279.0 |

## What the cross-tabs show

- **Host family dominates.** The same phage family lands at very different bursts depending on host: *Autographiviridae* ≈ 165 on Moraxellaceae (*Acinetobacter*) vs ≈ 84 on Enterobacteriaceae; *Straboviridae* ≈ 238 on Moraxellaceae vs ≈ 100 on Enterobacteriaceae.
- **Morphotype is a weak axis.** Within Enterobacteriaceae the myo/sipho/podo medians sit ~96–105; the spread across host families (≈ 54 Staphylococcaceae → ≈ 154 Moraxellaceae) is far larger.
- **The Gram-negative advantage is a host-family pattern**, not a phage-family one: the high families (Moraxellaceae, Aeromonadaceae, Vibrionaceae, Enterobacteriaceae) are Gram-negative; the low ones (Staphylococcaceae, Enterococcaceae, Mycobacteriaceae) are Gram-positive/acid-fast.

## Verification (this pass)

- **Value fidelity:** the reported value appears verbatim in its own source sentence/table cell for **1,680 / 1,683 (99.8%)** lab rows (the 3 exceptions are rounding, e.g. 370.70 → 370.7).
- **Host family:** all 79 genera resolve to a family via NCBI Taxonomy; 0 rows missing a family.
- **Phage ICTV family:** the family name appears in the captured burst sentence for only a few percent of rows — it is stated elsewhere in the paper and assigned by frequency, so these labels need human confirmation (see the review sheet).

## Files from this analysis

| File | Contents |
|---|---|
| `data/family_host.csv` | host-family table above |
| `data/family_ictv.csv` | ICTV-family table above |
| `data/family_morphotype.csv` | morphotype table above |
| `data/crosstab_host_x_morphotype.csv` | every host × morphotype cell |
| `data/crosstab_host_x_ictv.csv` | every host × ICTV-family cell |
| `data/family_analytics.json` | all of the above as one JSON |
| `data/ground_truth_review.csv` | 195-row human verification sheet |

*Generated by `scripts/18_family_report.py` from `data/family_analytics.json`.*
