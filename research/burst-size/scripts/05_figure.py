"""Figure: distribution of published burst sizes (one value per paper) and medians by host genus.

Usage: python 05_figure.py OUT_DIR   (reads burst_sizes_main.csv and summary.json)
"""
import csv, json, math, sys, pathlib, statistics as st
from collections import defaultdict
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker

out = pathlib.Path(sys.argv[1])
rows = list(csv.DictReader(open(out / "burst_sizes_main.csv")))
S = json.loads((out / "summary.json").read_text())
paper = defaultdict(list)
for r in rows:
    paper[r["pmcid"]].append(float(r["value"]))
med = [st.median(v) for v in paper.values()]

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10})
fig, (a, b) = plt.subplots(1, 2, figsize=(12, 5.4), gridspec_kw={"width_ratios": [1.35, 1]})

# panel A: histogram on a log axis
bins = [10 ** (i / 10) for i in range(0, 46)]
a.hist(med, bins=bins, color="#9bb7d4", edgecolor="#4a6f96", linewidth=0.6)
a.set_xscale("log")
a.set_xlim(1, 30000)
a.set_ylim(0, 150)
a.set_xlabel("Burst size (progeny per infected cell, log scale)")
a.set_ylabel("Papers")
pp = S["per_paper"]
marks = [("median", pp["median"], "#c8553d", "-"), ("geometric mean", pp["geometric_mean"], "#4f8a4e", "--"),
         ("mean", pp["mean"], "#333333", ":")]
for name, x, col, ls in marks:
    a.axvline(x, color=col, ls=ls, lw=1.6, label=f"{name} {x:.0f}")
for x, lab in [(24, "in situ, marine (Parada 2006): 24"), (34, "in situ, freshwater (Parada 2006): 34")]:
    a.axvline(x, color="#8a6db3", lw=1.0, alpha=0.8)
a.axvspan(24, 34, color="#8a6db3", alpha=0.12, label="in situ TEM means: marine 24, freshwater 34")
a.legend(loc="upper center", bbox_to_anchor=(0.5, -0.17), ncol=2, frameon=False, fontsize=8.5)
a.set_title(f"A  Lab one-step growth curves: {pp['n_papers']:,} papers, one value each", loc="left", fontsize=10.5)
a.spines[["top", "right"]].set_visible(False)

# panel B: per-genus medians with 95% cluster-bootstrap intervals
G = [(g, d) for g, d in S["by_host_genus_per_paper"].items() if g not in ("not named in title", "several")]
G.sort(key=lambda kv: kv[1]["median"])
for i, (g, d) in enumerate(G):
    lo, hi = d["median_ci95"]
    b.plot([lo, hi], [i, i], color="#4a6f96", lw=2)
    b.plot(d["median"], i, "o", color="#c8553d", ms=6, zorder=3)
b.axvline(pp["median"], color="#c8553d", lw=1, ls="-", alpha=0.5)
b.set_yticks(range(len(G)))
b.set_yticklabels([f"{g} ({d['n_papers']})" for g, d in G], fontsize=9)
b.set_xscale("log")
b.set_xlim(30, 300)
b.set_xticks([30, 50, 100, 200, 300])
b.set_xticklabels(["30", "50", "100", "200", "300"])
b.xaxis.set_minor_formatter(matplotlib.ticker.NullFormatter())
b.set_xlabel("Median burst size, 95% interval (papers in brackets)")
b.set_title("B  By host genus named in the paper title", loc="left", fontsize=10.5)
b.spines[["top", "right"]].set_visible(False)

fig.tight_layout()
fig.savefig(out / "burst_size_distribution.png", dpi=200)
print("saved")
