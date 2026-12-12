"""Heatmap: host (bacterial) family × viral family (current, genome-based ICTV families).
Cell = median of per-paper medians; annotated with n papers. Reads data/family_analytics.json
(from 16_family_analysis.py). Viral family = ICTV family of the phage's own GenBank genome,
else the current ICTV family the authors name. Abolished morphology "families" are not a
viral-family axis and are excluded upstream.

Usage: python 19_family_figure.py data figures   -> figures/17_host_x_viral_family.png
"""
import json, sys, math
from collections import defaultdict
import numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LogNorm

DATA, FIG = (sys.argv[1] if len(sys.argv) > 1 else "data"), (sys.argv[2] if len(sys.argv) > 2 else "figures")
A = json.load(open(f"{DATA}/family_analytics.json"))
INK, INK2, SURF = "#191919", "#666666", "#ffffff"
plt.rcParams.update({"font.family": "Inter", "font.size": 9, "figure.facecolor": SURF,
                     "axes.facecolor": SURF, "savefig.dpi": 200})
MIN_PAPERS_CELL = 2     # show a cell only if >= 2 papers contribute (paper is the unit)
MINP = 5                # "well sampled" threshold for the spread comparison in the footnote

cell = defaultdict(dict)
for c in A["crosstab_host_x_viral"]:
    if c["n_papers"] >= MIN_PAPERS_CELL:
        cell[c["host_family"]][c["phage_group"]] = c
fam_overall = {d["group"]: d for d in A["viral_family"]}
S = A["summary"]
host_overall = {d["group"]: d for d in A["host_family"]}

# columns: viral families present, ordered by overall family median (desc)
fams = sorted({f for h in cell for f in cell[h]},
              key=lambda f: -(fam_overall[f]["median"] if f in fam_overall else 0))
# rows: host families ordered by overall host median (desc), matching the host-family figure
hosts = sorted(cell, key=lambda h: -(host_overall[h]["median"] if h in host_overall else 0))

M = np.full((len(hosts), len(fams)), np.nan)
for i, h in enumerate(hosts):
    for j, f in enumerate(fams):
        if f in cell[h]:
            M[i, j] = cell[h][f]["median_burst"]

fig, ax = plt.subplots(figsize=(0.62 * len(fams) + 2.6, 0.46 * len(hosts) + 2.4))
im = ax.imshow(M, cmap=matplotlib.colormaps["YlGnBu"], norm=LogNorm(vmin=12, vmax=300), aspect="auto")
for i, h in enumerate(hosts):
    for j, f in enumerate(fams):
        if f in cell[h]:
            c = cell[h][f]; v = c["median_burst"]
            ax.text(j, i, f"{v:.0f}\n(n={c['n_papers']})", ha="center", va="center", fontsize=6.9,
                    color="white" if v > 120 else INK, linespacing=0.95,
                    fontweight="semibold" if c["n_papers"] >= MINP else "normal")

def flab(f):
    d = fam_overall.get(f)
    return f"{f}\n{d['median']:.0f} · {d['n_papers']}p" if d else f"{f}\n<3 papers"
def hlab(h):
    d = host_overall.get(h)
    return f"{h}  {d['median']:.0f} · {d['n_papers']}p" if d else h

ax.set_xticks(range(len(fams))); ax.set_xticklabels([flab(f) for f in fams], rotation=40, ha="right",
                                                     rotation_mode="anchor", fontsize=7.6, style="italic")
ax.set_yticks(range(len(hosts))); ax.set_yticklabels([hlab(h) for h in hosts], fontsize=8.2)
ax.set_xticks(np.arange(-.5, len(fams), 1), minor=True)
ax.set_yticks(np.arange(-.5, len(hosts), 1), minor=True)
ax.grid(which="minor", color=SURF, linewidth=2); ax.tick_params(which="minor", length=0)
ax.set_title("Median burst size: host family × viral family (from phage genomes)", fontsize=11,
             fontweight="semibold", loc="left", color=INK, pad=10)
ax.set_ylabel("Host bacterial family (overall median · papers)", fontsize=8, color=INK2)

cb = fig.colorbar(im, ax=ax, fraction=0.035, pad=0.02, extend="both")
cb.set_label("median burst (log)", fontsize=8, color=INK2)
cb.set_ticks([12, 20, 30, 50, 100, 200, 300])
cb.set_ticklabels(["12", "20", "30", "50", "100", "200", "300"])
cb.ax.minorticks_off(); cb.ax.tick_params(labelsize=7.5)

# spread with host fixed vs viral family fixed, using well-sampled cells only
byh, byf = defaultdict(list), defaultdict(list)
for h in hosts:
    for f in fams:
        c = cell[h].get(f)
        if c and c["n_papers"] >= MINP:
            byh[h].append(c["median_burst"]); byf[f].append(c["median_burst"])
rr = sorted(max(v) / min(v) for v in byh.values() if len(v) >= 2)
cr = sorted(max(v) / min(v) for v in byf.values() if len(v) >= 2)
fig.text(0.01, -0.02, (
    "Columns: viral family (overall median · papers). Lab values, paper as unit: cell = median of "
    f"per-paper medians, n = papers; blank = fewer than {MIN_PAPERS_CELL} papers. Bold = ≥{MINP} papers.\n"
    f"Viral family = ICTV family of the phage's own GenBank genome (NCBI Taxonomy, ICTV MSL41) for "
    f"{S['viral_family_from_genome_rows']} of {S['viral_family_rows']} values; otherwise the current ICTV "
    "family named by the authors. Abolished Myo-/Sipho-/Podoviridae labels are not used.\n"
    f"Well-sampled cells (≥{MINP} papers): host fixed, viral family shifts the median "
    f"{rr[0]:.1f}–{rr[-1]:.1f}×; viral family fixed, host shifts it {cr[0]:.1f}–{cr[-1]:.1f}×."),
    fontsize=6.9, color=INK2, linespacing=1.4, va="top")
fig.savefig(f"{FIG}/17_host_x_viral_family.png", bbox_inches="tight")
print(f"wrote {FIG}/17_host_x_viral_family.png  ({len(hosts)} host families × {len(fams)} viral families)")
print(f"host-fixed spreads {[round(r, 2) for r in rr]}; family-fixed spreads {[round(r, 2) for r in cr]}")
