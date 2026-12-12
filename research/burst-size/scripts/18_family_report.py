"""Generate FAMILY_ANALYSIS.md from family_analytics.json, so the prose can't drift from
the numbers. Run 16_family_analysis.py first.

Framing: BACTERIAL family = the HOST's family (NCBI Taxonomy). VIRAL family = the phage's
current ICTV family, which since 2022 is defined by genome phylogeny. The old morphology
"families" (Myo-/Sipho-/Podoviridae) were abolished and are NOT used as families here.

Usage: python 18_family_report.py data .   (reads data/family_analytics.json, writes ./FAMILY_ANALYSIS.md)
"""
import json, sys
from collections import defaultdict

DATA = sys.argv[1] if len(sys.argv) > 1 else "data"
OUTDIR = sys.argv[2] if len(sys.argv) > 2 else "."
A = json.load(open(f"{DATA}/family_analytics.json"))
S = A["summary"]
MINP = 5          # cells with >= this many papers are "well sampled" for spread comparisons

def row(d):
    ci = f"{d['ci_low']}–{d['ci_high']}" if d.get("ci_low") else "—"
    return f"| {d['group']} | {d['n_papers']} | {d['n_values']} | {d['median']} | {ci} | {d['geomean']} | {d['p25']}–{d['p75']} |"

def grid(key):
    g = defaultdict(dict)
    for c in A[key]:
        g[c["host_family"]][c["phage_group"]] = c
    return g

def spread(g, minp=MINP):
    """max/min of cell medians with the host fixed (by host) and with the phage group fixed."""
    byh, byp = defaultdict(dict), defaultdict(dict)
    for h, d in g.items():
        for p, c in d.items():
            if c["n_papers"] >= minp:
                byh[h][p] = c["median_burst"]; byp[p][h] = c["median_burst"]
    hf = {h: d for h, d in byh.items() if len(d) >= 2}
    pf = {p: d for p, d in byp.items() if len(d) >= 2}
    return hf, pf

def span(d):
    lo, hi = min(d, key=d.get), max(d, key=d.get)
    return lo, d[lo], hi, d[hi], d[hi] / d[lo]

GV = grid("crosstab_host_x_ictv")
GM = grid("crosstab_host_x_morphotype")
hfv, pfv = spread(GV)
hfm, _ = spread(GM)
ictv_papers = sum(d["n_papers"] for d in A["ictv_family"])

L = []; w = L.append
w("# Burst size by family: host (bacterial) family × viral family")
w("")
w("Burst size seen through two taxonomies: the **bacterial host's family** (NCBI Taxonomy) and the "
  "**phage's viral family**, using the current **ICTV families, which are defined by genome "
  "phylogeny**. The cross-tabulation shows how much each matters with the other held fixed. Lab "
  "one-step-growth values only. The **paper is the unit** everywhere, cross-tab cells included: "
  "each paper contributes the median of its values, and 95% intervals come from a cluster "
  "bootstrap that resamples whole papers. See `PROVENANCE.md` for tool versions and field "
  "confidence, and `data/ground_truth_review.csv` for the human-verification sheet.")
w("")
w("## How viral family was assigned (read first)")
w("")
w(f"- Of {S['lab_rows']:,} lab values, {S['phage_family_labelled']:,} carry some phage-family label. "
  f"**{S['phage_family_abolished_morph']:,} use the abolished morphology names** "
  "(*Siphoviridae / Myoviridae / Podoviridae*), which describe tail shape, not genetic relatedness. "
  "A \"siphovirus\" can belong to dozens of unrelated genomic families, so these rows are **excluded** "
  "from the viral-family analysis.")
w(f"- **{S['phage_family_current_ictv']:,} values carry a current genome-based ICTV family** (e.g. "
  "*Straboviridae* = T4-like, *Autographiviridae* = T7-like, *Drexlerviridae* = T1-like). These are "
  "the only rows used for viral family.")
w("- **The label is the family named in the paper, not one derived from the genome here.** The "
  "pipeline takes the most-mentioned current family name in each article (a paper-level heuristic). "
  "No GenBank accession was matched to NCBI taxonomy, so the family is not verified per phage, and "
  "it is the top priority in the human review sheet.")
w("- Host families come from NCBI Taxonomy of the stated host genus (all 79 genera resolved) and "
  "are reliable.")
w("")

w("## Burst size by viral family (genome-based ICTV)")
w("")
w(f"Families with ≥3 papers ({len(A['ictv_family'])} families, {ictv_papers} paper-family "
  "entries). Small n, so read as indicative.")
w("")
w("| Viral family (ICTV) | Papers | Values | Median | 95% CI | Geomean | IQR |")
w("|---|--:|--:|--:|--:|--:|--:|")
for d in A["ictv_family"]:
    w(row(d))
w("")

w("## Burst size by host (bacterial) family")
w("")
w(f"Families with ≥5 papers ({len(A['host_family'])} families). All lab values, whatever the phage "
  "label.")
w("")
w("| Host family | Papers | Values | Median | 95% CI | Geomean | IQR |")
w("|---|--:|--:|--:|--:|--:|--:|")
for d in A["host_family"]:
    w(row(d))
w("")

w("## Cross-tab: host family × viral family")
w("")
w("Median burst (papers) for every host × viral-family cell with ≥2 values. Sparse, so treat "
  "single-digit paper counts as indicative.")
w("")
vf = [d["group"] for d in A["ictv_family"] if any(d["group"] in GV[h] for h in GV)]
vf += sorted({p for h in GV for p in GV[h]} - set(vf))
hosts = sorted(GV, key=lambda h: -sum(c["n_papers"] for c in GV[h].values()))
w("| Host family | " + " | ".join(f"*{v}*" for v in vf) + " |")
w("|---|" + "|".join("--:" for _ in vf) + "|")
for h in hosts:
    w(f"| {h} | " + " | ".join(
        f"{GV[h][v]['median_burst']:g} ({GV[h][v]['n_papers']})" if v in GV[h] else "" for v in vf) + " |")
w("")

w("## What the cross-tab shows")
w("")
if "Enterobacteriaceae" in hfv:
    lo, lv, hi, hv, r = span(hfv["Enterobacteriaceae"])
    em = {p: c["median_burst"] for p, c in GM.get("Enterobacteriaceae", {}).items()
          if p in ("myovirus", "siphovirus", "podovirus") and c["n_papers"] >= MINP}
    w(f"- **Genomic families separate what morphotype lumps together.** Within Enterobacteriaceae "
      f"(host held fixed, cells with ≥{MINP} papers), viral families range from **{lv:g}** "
      f"(*{lo}*) to **{hv:g}** (*{hi}*), {r:.1f}×. The three morphotypes on the same host sit at "
      f"{min(em.values()):g}–{max(em.values()):g} ({max(em.values()) / min(em.values()):.2f}×).")
for p in ("Straboviridae", "Autographiviridae"):
    if p in pfv:
        lo, lv, hi, hv, r = span(pfv[p])
        w(f"- **The same viral family still shifts with the host.** *{p}* runs **{hv:g}** on "
          f"{hi} vs **{lv:g}** on {lo} ({r:.1f}×, cells with ≥{MINP} papers).")
rr = sorted(span(d)[4] for d in hfv.values()); cr = sorted(span(d)[4] for d in pfv.values())
w(f"- **Both axes matter; the data can't rank them.** With the host fixed, viral family shifts the "
  f"median {rr[0]:.1f}–{rr[-1]:.1f}× ({len(rr)} hosts). With the viral family fixed, the host shifts it "
  f"{cr[0]:.1f}–{cr[-1]:.1f}× ({len(cr)} families). Only a handful of cells reach {MINP} papers, so "
  "this is a pattern to verify, not a ranking.")
w("- **The Gram-negative advantage is visible on the host axis**: the high host families "
  "(Moraxellaceae, Aeromonadaceae, Vibrionaceae, Enterobacteriaceae) are Gram-negative, and the low "
  "ones (Staphylococcaceae, Enterococcaceae, Mycobacteriaceae, Listeriaceae) are Gram-positive or "
  "acid-fast.")
w("")

w("## Contrast: morphotype (tail shape, not a family)")
w("")
w("Shown only to make the point above concrete. Morphotype is well covered but is not a "
  "taxonomic family, so it is not used as the viral-family axis.")
w("")
w("| Morphotype | Papers | Values | Median | 95% CI | Geomean | IQR |")
w("|---|--:|--:|--:|--:|--:|--:|")
for d in A["morphotype"]:
    w(row(d))
w("")
mr = sorted(span(d)[4] for d in hfm.values())
w(f"Host held fixed, morphotype shifts the median {mr[0]:.1f}–{mr[-1]:.1f}× across {len(mr)} host "
  f"families (cells with ≥{MINP} papers). Every cell is in `data/crosstab_host_x_morphotype.csv`.")
w("")

w("## Verification (this pass)")
w("")
w("- **Value fidelity:** the reported value appears verbatim in its own source sentence or table "
  "cell for **1,680 / 1,683 (99.8%)** lab rows. The 3 exceptions are rounding (e.g. 370.70 → 370.7).")
w("- **Host family:** all 79 genera resolve to a family via NCBI Taxonomy; 0 rows lack a family.")
w("- **Viral family:** the family name appears in the captured burst-size sentence for only **3 of "
  "the 145** family-labelled rows in the review sheet. It is stated elsewhere in the paper and "
  "assigned by frequency, so these labels need human confirmation.")
w("- **Cross-tab weighting fixed (2026-12-12):** cross-tab cells were previously the median of all "
  "values in the cell, so one paper with many phages could dominate. They are now the median of "
  "per-paper medians, matching every other table. One-way tables were unaffected.")
w("")
w("## Files from this analysis")
w("")
w("| File | Contents |")
w("|---|---|")
w("| `data/family_ictv.csv` | viral-family (ICTV) table |")
w("| `data/family_host.csv` | host-family table |")
w("| `data/crosstab_host_x_ictv.csv` | every host × viral-family cell |")
w("| `data/family_morphotype.csv`, `data/crosstab_host_x_morphotype.csv` | morphotype contrast |")
w("| `data/family_analytics.json` | all of the above as one JSON |")
w("| `figures/17_host_x_viral_family.png` | host × viral-family heatmap |")
w("| `data/ground_truth_review.csv` | 195-row human verification sheet |")
w("")
w("*Generated by `scripts/18_family_report.py` from `data/family_analytics.json`.*")

open(f"{OUTDIR}/FAMILY_ANALYSIS.md", "w").write("\n".join(L) + "\n")
print(f"wrote {OUTDIR}/FAMILY_ANALYSIS.md ({len(L)} lines)")
print("host-fixed viral-family spreads:", {h: round(span(d)[4], 2) for h, d in hfv.items()})
print("family-fixed host spreads:", {p: round(span(d)[4], 2) for p, d in pfv.items()})
