# Burst size by family: host (bacterial) family × viral family

Burst size seen through two taxonomies: the **bacterial host's family** (NCBI Taxonomy) and the **phage's viral family**, using the current **ICTV families, which are defined by genome phylogeny**, checked against each phage's own GenBank genome where the paper gives one. The cross-tabulation shows how much each matters with the other held fixed. Lab one-step-growth values only. The **paper is the unit** everywhere, cross-tab cells included: each paper contributes the median of its values, and 95% intervals come from a cluster bootstrap that resamples whole papers. See `PROVENANCE.md` for tool versions and field confidence, and `data/ground_truth_review.csv` for the human-verification sheet.

## How viral family was assigned (read first)

- **From the genome (preferred).** For each paper, every GenBank/ENA/DDBJ accession in the full text was looked up in NCBI (nuccore → taxonomy lineage, which follows ICTV release MSL41). The paper's *own* genome was told apart from reference genomes by its sentence ("deposited in GenBank under accession …" vs "closest to …", BLAST, phylogeny) and matched to the row by phage name, or, failing that, by being the only genome the paper deposited. **919 rows (671 papers) link to their own viral genome; 463 (341 papers) get an ICTV family from it.** The other 456 linked genomes are not yet placed in a family by ICTV/NCBI (mostly class *Caudoviricetes*, family unassigned).
- **From the authors' label (fallback).** Where no genome family was found, the family the paper itself names is used if it is still a current ICTV family (194 rows, 118 papers). Post-2022 families are defined by genome comparison, so these labels are genome-based too, but not checked per phage here. *Autographiviridae* (now the order *Autographivirales*) and *Microviridae* (now class *Microviricetes*) are no longer families, so those labels are used only when a genome gives the family.
- **In total 657 lab values from 454 papers have a viral family, 463 of them genome-verified.** 767 values carry only an abolished morphology name (*Siphoviridae / Myoviridae / Podoviridae*: tail shape, not relatedness). **246 of those now get a real family from their genome.**
- Host families come from NCBI Taxonomy of the stated host genus (all 79 genera resolved) and are reliable.

## Do the papers' family labels match the genomes?

Where a row had a current-family label **and** a classified genome (144 rows), the label agrees with the genome in **134 (93%)**: 93 exactly, and 41 once ICTV renames are applied (e.g. *Autographiviridae* → the genome's *Autotranscriptaviridae* inside order *Autographivirales*). The 10 conflicting rows (9 phages), each read against the paper's own sentence for the genome:

| Paper | Phage | Label in paper | Genome (NCBI organism) | Genome family | Link |
|---|---|---|---|---|---|
| PMC10673249 | — | Straboviridae | Aeromonas phage AerS_266 (OR496884.1) | *Chimalliviridae* | paper-single |
| PMC10194406 | EspYZU13 | Ackermannviridae | Cronobacter phage EspYZU13 (OP819285.1) | *Autonotataviridae* | name |
| PMC12737672 | — | Zobellviridae | Klebsiella phage Adeo (OR855706.1) | *Autotranscriptaviridae* | paper-single |
| PMC11137056 | S4lw | Ackermannviridae | Salmonella phage S4lw (OQ660438.1) | *Sarkviridae* | name |
| PMC10958429 | vB_AbaM-SHI | Straboviridae | Acinetobacter phage SHI (ON480525.1) | *Hirszfeldviridae* | name |
| PMC13794172 | MC11 | Inoviridae | Pseudomonas phage MC11 (PX789324.1) | *Mesyanzhinovviridae* | name |
| PMC12390725 | — | Mesyanzhinovviridae | Pseudomonas phage Banzai (PV661111.1) | *Lindbergviridae* | paper-single |
| PMC12846349 | — | Straboviridae | Pseudomonas phage Adele (PV469300.1) | *Vandenendeviridae* | paper-single |
| PMC9966536 | — | Corticoviridae | Vibrio phage fNo16 (MH730557.1) | *Asemoviridae* | paper-single |

In each case the genome is the paper's own deposited sequence, so the **genome family is used**. Most look like a label picked up from comparison text (the family of a related phage named in the paper), the failure the genome check was added to catch. Some are close calls: NO16 was called *Corticoviridae* by its authors, and ICTV now places it in the newer sister family *Asemoviridae* (same order, *Vinavirales*).

## Burst size by viral family (genome-based ICTV)

Families with ≥3 papers (25 families). The last column is how many of the papers have the family confirmed from their own genome. Small n, so read as indicative.

| Viral family (ICTV) | Papers | Values | Median | 95% CI | Geomean | IQR | Genome-verified papers |
|---|--:|--:|--:|--:|--:|--:|--:|
| Andersonviridae | 6 | 6 | 194.0 | 65.5–393.0 | 165.1 | 94.0–296.2 | 6 |
| Hirszfeldviridae | 13 | 15 | 158.0 | 154.0–280.0 | 186.4 | 154.0–280.0 | 13 |
| Casjensviridae | 16 | 28 | 145.0 | 89.5–228.0 | 123.5 | 75.2–229.5 | 8 |
| Drexlerviridae | 51 | 71 | 134.0 | 110.0–204.5 | 136.7 | 78.5–253.0 | 38 |
| Demerecviridae | 25 | 33 | 134.0 | 70.0–161.0 | 111.1 | 68.0–232.0 | 14 |
| Autoscriptoviridae | 32 | 34 | 122.0 | 80.0–165.5 | 111.1 | 69.0–232.0 | 32 |
| Sarkviridae | 22 | 36 | 116.0 | 100.0–155.0 | 133.1 | 94.4–161.3 | 22 |
| Straboviridae | 74 | 114 | 111.0 | 90.5–140.0 | 110.9 | 60.8–202.2 | 50 |
| Schitoviridae | 27 | 37 | 109.5 | 80.0–183.0 | 121.7 | 79.8–200.0 | 18 |
| Peduoviridae | 5 | 5 | 108.0 | 56.0–483.0 | 128.5 | 100.0–120.0 | 4 |
| Rountreeviridae | 16 | 19 | 106.5 | 50.0–148.5 | 79.0 | 45.1–153.1 | 13 |
| Lindbergviridae | 13 | 16 | 104.0 | 80.0–180.0 | 109.2 | 80.0–180.0 | 13 |
| Autotranscriptaviridae | 30 | 48 | 100.0 | 73.6–116.5 | 93.1 | 58.9–148.2 | 30 |
| Ackermannviridae | 17 | 24 | 96.0 | 68.0–143.0 | 78.4 | 68.0–143.0 | 8 |
| Mesyanzhinovviridae | 9 | 9 | 95.0 | 17.2–188.0 | 87.3 | 43.2–173.0 | 4 |
| Herelleviridae | 36 | 52 | 93.5 | 56.0–138.5 | 79.0 | 39.6–168.5 | 21 |
| Autonotataviridae | 6 | 8 | 85.0 | 29.5–509.5 | 95.8 | 51.2–314.5 | 6 |
| Chimalliviridae | 7 | 12 | 75.0 | 35.0–134.0 | 69.5 | 47.0–106.5 | 7 |
| Mtkvariviridae | 3 | 3 | 68.0 | — | 40.3 | 40.0–74.0 | 3 |
| Zobellviridae | 3 | 3 | 64.0 | — | 64.9 | 54.5–79.5 | 2 |
| Cystoviridae | 3 | 3 | 60.0 | — | 55.1 | 51.5–62.5 | 0 |
| Inoviridae | 4 | 10 | 55.8 | — | 54.3 | 42.6–113.5 | 1 |
| Chaseviridae | 6 | 19 | 55.5 | 30.6–165.0 | 61.4 | 46.2–89.5 | 1 |
| Vandenendeviridae | 12 | 12 | 51.6 | 23.5–148.5 | 57.0 | 28.8–131.8 | 12 |
| Tectiviridae | 3 | 3 | 23.0 | — | 30.6 | 14.5–115.0 | 2 |

**Sensitivity: genome-verified rows only.** Same table restricted to rows whose family comes from their own genome (≥3 papers):

| Viral family (genome only) | Papers | Values | Median | 95% CI | Geomean | IQR |
|---|--:|--:|--:|--:|--:|--:|
| Andersonviridae | 6 | 6 | 194.0 | 65.5–393.0 | 165.1 | 94.0–296.2 |
| Mesyanzhinovviridae | 4 | 4 | 167.5 | — | 200.1 | 124.8–391.0 |
| Casjensviridae | 8 | 9 | 161.5 | 100.0–228.0 | 177.8 | 130.0–208.5 |
| Hirszfeldviridae | 13 | 15 | 158.0 | 154.0–280.0 | 186.4 | 154.0–280.0 |
| Drexlerviridae | 38 | 54 | 138.0 | 112.5–210.0 | 146.5 | 82.5–256.5 |
| Demerecviridae | 14 | 19 | 136.8 | 42.0–255.5 | 113.4 | 57.0–249.1 |
| Schitoviridae | 18 | 26 | 128.9 | 93.0–210.5 | 139.1 | 86.5–210.8 |
| Autoscriptoviridae | 32 | 34 | 122.0 | 80.0–168.3 | 111.1 | 69.0–232.0 |
| Sarkviridae | 22 | 36 | 116.0 | 100.0–155.0 | 133.1 | 94.4–161.3 |
| Herelleviridae | 21 | 28 | 113.6 | 40.0–153.0 | 83.6 | 31.0–185.0 |
| Rountreeviridae | 13 | 16 | 110.0 | 50.0–148.5 | 81.2 | 50.0–148.5 |
| Straboviridae | 50 | 73 | 109.5 | 87.0–141.0 | 98.6 | 65.9–170.5 |
| Peduoviridae | 4 | 4 | 104.0 | — | 92.3 | 89.0–111.0 |
| Lindbergviridae | 13 | 16 | 104.0 | 80.0–180.0 | 109.2 | 80.0–180.0 |
| Autotranscriptaviridae | 30 | 48 | 100.0 | 73.6–116.5 | 93.1 | 58.9–148.2 |
| Ackermannviridae | 8 | 11 | 96.5 | 57.1–145.0 | 85.2 | 76.5–143.5 |
| Autonotataviridae | 6 | 8 | 85.0 | 29.5–509.5 | 95.8 | 51.2–314.5 |
| Chimalliviridae | 7 | 12 | 75.0 | 35.0–134.0 | 69.5 | 47.0–106.5 |
| Mtkvariviridae | 3 | 3 | 68.0 | — | 40.3 | 40.0–74.0 |
| Vandenendeviridae | 12 | 12 | 51.6 | 23.5–148.5 | 57.0 | 28.8–131.8 |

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

| Host family | *Andersonviridae* | *Hirszfeldviridae* | *Casjensviridae* | *Drexlerviridae* | *Demerecviridae* | *Autoscriptoviridae* | *Sarkviridae* | *Straboviridae* | *Schitoviridae* | *Peduoviridae* | *Rountreeviridae* | *Lindbergviridae* | *Autotranscriptaviridae* | *Ackermannviridae* | *Mesyanzhinovviridae* | *Herelleviridae* | *Autonotataviridae* | *Chimalliviridae* | *Mtkvariviridae* | *Cystoviridae* | *Inoviridae* | *Chaseviridae* | *Vandenendeviridae* | *Aliceevansviridae* | *Autosignataviridae* | *Ehrlichviridae* | *Fiersviridae* | *Grimontviridae* | *Madridviridae* |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Enterobacteriaceae | 133 (5) |  | 71.5 (6) | 142 (49) | 128.5 (24) | 190 (6) | 120 (21) | 95.5 (56) | 115 (9) |  |  |  | 100 (19) | 100 (15) |  | 60 (1) |  | 134 (3) | 68 (3) |  |  | 58 (3) |  |  | 83.5 (1) |  | 603 (1) | 107.5 (1) |  |
| Pseudomonadaceae |  |  |  |  |  | 140.5 (4) |  |  | 154 (7) |  |  | 106.5 (12) | 101.5 (2) |  | 147 (7) |  |  |  |  | 62.5 (2) | 58 (1) |  | 51.6 (12) |  |  |  |  |  |  |
| Moraxellaceae |  | 158 (13) |  |  |  | 129 (15) | 13 (1) | 245 (5) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Staphylococcaceae |  |  |  |  |  |  |  |  |  |  | 103 (13) |  |  |  |  | 84 (20) |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Vibrionaceae |  |  |  |  |  | 114 (6) |  | 188.5 (8) | 107.5 (4) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Aeromonadaceae |  |  |  |  |  |  |  | 152.5 (4) |  | 295.5 (2) |  |  | 46 (2) |  |  |  | 374.5 (2) | 57 (2) |  |  |  |  |  |  |  |  |  |  |  |
| Bacillaceae |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 135 (8) |  |  |  |  |  |  |  |  |  | 96.5 (1) |  |  |  |
| Enterococcaceae |  |  |  |  |  |  |  |  |  |  | 80 (2) |  |  |  |  | 95.5 (6) |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Lysobacteraceae |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 50.6 (2) |  | 219.9 (2) |  |  |  | 53.5 (1) |  |  |  |  |  |  |  |  |
| Alcaligenaceae |  |  | 1542.5 (2) |  |  |  |  |  | 4595 (2) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Streptococcaceae |  |  |  |  |  |  |  |  |  |  | 282.9 (1) |  |  |  |  |  |  |  |  |  |  |  |  | 147.1 (2) |  |  |  |  | 83.5 (1) |
| Hafniaceae |  |  |  |  |  |  |  |  |  |  |  |  | 4760.8 (2) |  |  |  |  |  |  |  |  | 53 (1) |  |  |  |  |  |  |  |
| Burkholderiaceae |  |  |  |  |  |  |  |  | 215 (1) | 88 (2) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Yersiniaceae |  |  |  |  |  |  |  | 60 (1) |  |  |  |  | 78.5 (1) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Morganellaceae |  |  | 351.5 (2) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Rhizobiaceae |  |  |  |  |  |  |  |  | 53.5 (2) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Pectobacteriaceae |  |  |  |  |  |  |  |  |  |  |  |  |  | 93 (1) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Comamonadaceae |  |  |  |  |  |  |  |  | 80 (1) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Roseobacteraceae |  |  | 89.5 (1) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Shewanellaceae |  |  |  |  |  |  |  |  | 24 (1) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |

## What the cross-tab shows

- **Genomic families separate what morphotype lumps together.** Within Enterobacteriaceae (host held fixed, cells with ≥5 papers), viral families range from **71.5** (*Casjensviridae*) to **190** (*Autoscriptoviridae*), 2.7×. The three morphotypes on the same host sit at 100–119 (1.19×).
- **The same viral family still shifts with the host.** *Straboviridae* runs **245** on Moraxellaceae vs **95.5** on Enterobacteriaceae (2.6×, cells with ≥5 papers).
- **Both axes matter; the data can't rank them.** With the host fixed, viral family shifts the median 1.2–3.0× (5 hosts). With the viral family fixed, the host shifts it 1.3–2.6× (4 families). Only a handful of cells reach 5 papers, so this is a pattern to verify, not a ranking.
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
- **Viral family:** checked against the GenBank genome for 919 rows (above); 134/144 comparable labels agree. Matcher audit: all conflicts and a random sample of 24 links were read against the paper's deposit sentence; two failure modes found and fixed (an accession in an endolysin-comparison sentence; a list of reference genomes). Rows matched only at paper level (`paper-unanimous`) have a verified family but the accession shown is one of the paper's genomes.
- **Cross-tab weighting fixed (2026-12-12):** cross-tab cells were previously the median of all values in the cell, so one paper with many phages could dominate. They are now the median of per-paper medians, matching every other table. One-way tables were unaffected.

## Files from this analysis

| File | Contents |
|---|---|
| `data/family_viral.csv` | viral-family table (genome, else current-ICTV label) |
| `data/family_viral_genome_only.csv` | viral-family table, genome-verified rows only |
| `data/genomic_family_by_row.csv` | per row: GenBank accession, NCBI organism, genome family, evidence sentence, label agreement |
| `data/genbank_mentions.csv`, `data/genbank_records.csv` | every accession found per paper, and its NCBI record + lineage |
| `data/ictv_label_map.csv` | paper label → current ICTV taxon (MSL41) |
| `data/family_host.csv` | host-family table |
| `data/crosstab_host_x_viral.csv` | every host × viral-family cell |
| `data/family_morphotype.csv`, `data/crosstab_host_x_morphotype.csv` | morphotype contrast |
| `data/family_analytics.json` | all of the above as one JSON |
| `figures/17_host_x_viral_family.png` | host × viral-family heatmap |
| `data/ground_truth_review.csv` | 195-row human verification sheet |

*Generated by `scripts/18_family_report.py` from `data/family_analytics.json`.*
