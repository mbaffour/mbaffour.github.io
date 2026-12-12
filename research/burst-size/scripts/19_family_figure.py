"""Heatmap: host family × morphotype median burst size (the central cross-tab).
Reads data/family_analytics.json (from 16_family_analysis.py).
Usage: python 19_family_figure.py data figures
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

cols = ["myovirus", "siphovirus", "podovirus"]
cell = defaultdict(dict)
tot = defaultdict(int)
for c in A["crosstab_host_x_morphotype"]:
    cell[c["host_family"]][c["phage_group"]] = c
    tot[c["host_family"]] += c["n_values"]
# host rows: those appearing in the one-dim host table (>=5 papers), ordered by overall median
order = [d["group"] for d in A["host_family"] if d["group"] in cell]
order = sorted(order, key=lambda h: -next(d["median"] for d in A["host_family"] if d["group"] == h))

M = np.full((len(order), len(cols)), np.nan)
ann = [["" for _ in cols] for _ in order]
for i, h in enumerate(order):
    for j, m in enumerate(cols):
        c = cell[h].get(m)
        if c:
            M[i, j] = c["median_burst"]
            ann[i][j] = f"{c['median_burst']:.0f}\n(n={c['n_papers']})"

fig, ax = plt.subplots(figsize=(6.4, 0.42 * len(order) + 1.6))
cmap = matplotlib.colormaps["YlGnBu"]
im = ax.imshow(M, cmap=cmap, norm=LogNorm(vmin=20, vmax=300), aspect="auto")
ax.set_xticks(range(len(cols))); ax.set_xticklabels([c.capitalize() for c in cols])
ax.set_yticks(range(len(order))); ax.set_yticklabels(order, fontsize=8.3)
ax.set_title("Median burst size: host family × phage morphotype", fontsize=11,
             fontweight="semibold", loc="left", color=INK, pad=10)
for i in range(len(order)):
    for j in range(len(cols)):
        if not math.isnan(M[i, j]):
            v = M[i, j]
            lum = 0.3 if v > 120 else 0.0
            ax.text(j, i, ann[i][j], ha="center", va="center", fontsize=7.2,
                    color="white" if v > 120 else INK, linespacing=0.95)
ax.set_xticks(np.arange(-.5, len(cols), 1), minor=True)
ax.set_yticks(np.arange(-.5, len(order), 1), minor=True)
ax.grid(which="minor", color=SURF, linewidth=2); ax.tick_params(which="minor", length=0)
cb = fig.colorbar(im, ax=ax, fraction=0.045, pad=0.03)
cb.set_label("median burst (log)", fontsize=8, color=INK2)
cb.ax.tick_params(labelsize=7.5)
fig.text(0.01, 0.01, "Lab values, paper as unit. Cell = median burst (papers). Blank = <3 values. "
         "Across a row the morphotype barely moves it; down a column the host does.",
         fontsize=7.2, color=INK2)
fig.subplots_adjust(left=0.24, right=0.99, top=0.92, bottom=0.10 + 0.5 / len(order))
fig.savefig(f"{FIG}/17_host_x_morphotype.png", bbox_inches="tight")
print(f"wrote {FIG}/17_host_x_morphotype.png  ({len(order)} host families × {len(cols)} morphotypes)")
