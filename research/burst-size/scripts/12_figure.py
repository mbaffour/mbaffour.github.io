"""Figures for the expanded compilation.

A: distribution of lab burst sizes (one value per paper), with median / geometric mean / mean
   and the in-situ reference band.
B: median burst size by host family (lab), families with >= 8 papers, 95% intervals.
C: lab vs natural (in situ) burst sizes, as box-style summaries.

Usage: python 12_figure.py OUTDIR   (reads master_burst_sizes.csv, analytics.json)
"""
import csv, json, sys, pathlib, statistics as st
from collections import defaultdict
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker as mt

out = pathlib.Path(sys.argv[1])
rows = list(csv.DictReader(open(out / "master_burst_sizes.csv")))
A = json.loads((out / "analytics.json").read_text())
for r in rows:
    r["value"] = float(r["value"])
lab = [r for r in rows if r["source"] == "lab"]
nat = [r for r in rows if r["source"] == "natural"]
paper_med = lambda rs: [st.median([r["value"] for r in g]) for g in _bypaper(rs).values()]


def _bypaper(rs):
    d = defaultdict(list)
    for r in rs:
        d[r["pmcid"]].append(r)
    return d


plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10})
fig = plt.figure(figsize=(13, 5.6))
gs = fig.add_gridspec(1, 3, width_ratios=[1.25, 1.05, 0.7], wspace=0.33)
a = fig.add_subplot(gs[0]); b = fig.add_subplot(gs[1]); c = fig.add_subplot(gs[2])

med = paper_med(lab)
import math
pp = A["by_source"]["lab"]
# all three metrics on the SAME one-value-per-paper array, so the overview matches figures/01
pm_median = round(st.median(med), 1)
pm_geomean = round(math.exp(sum(math.log(v) for v in med) / len(med)), 1)
pm_mean = round(sum(med) / len(med), 1)
bins = [10 ** (i / 10) for i in range(0, 46)]
a.hist(med, bins=bins, color="#9bb7d4", edgecolor="#4a6f96", linewidth=0.6)
a.set_xscale("log"); a.set_xlim(1, 30000)
for name, x, col, ls in [(f"median {pm_median:g}", pm_median, "#c8553d", "-"),
                         (f"geometric mean {pm_geomean:g}", pm_geomean, "#4f8a4e", "--"),
                         (f"mean {pm_mean:g}", pm_mean, "#333333", ":")]:
    a.axvline(x, color=col, ls=ls, lw=1.6, label=name)
a.axvspan(24, 34, color="#8a6db3", alpha=0.13, label="in situ TEM means (lit.): 24-34")
a.set_xlabel("Burst size (progeny per infected cell, log scale)")
a.set_ylabel("Papers")
a.set_title(f"A  Lab one-step growth: {pp['n_papers']:,} papers", loc="left", fontsize=10.5)
a.legend(loc="upper center", bbox_to_anchor=(0.5, -0.16), ncol=2, frameon=False, fontsize=8.3)
a.spines[["top", "right"]].set_visible(False)

fam = [(g, d) for g, d in A["lab_by_family"].items() if d["n_papers"] >= 8]
fam.sort(key=lambda kv: kv[1]["median_per_paper"])
for i, (g, d) in enumerate(fam):
    lo, hi = d["median_ci95"]
    if lo != "":
        b.plot([lo, hi], [i, i], color="#4a6f96", lw=2)
    b.plot(d["median_per_paper"], i, "o", color="#c8553d", ms=6, zorder=3)
b.axvline(pp["median_per_paper"], color="#c8553d", lw=1, ls="-", alpha=0.4)
b.set_yticks(range(len(fam)))
b.set_yticklabels([f"{g} ({d['n_papers']})" for g, d in fam], fontsize=8.5)
b.set_xscale("log"); b.set_xlim(20, 400)
b.xaxis.set_major_formatter(mt.FuncFormatter(lambda x, _: f"{x:g}"))
b.xaxis.set_minor_formatter(mt.NullFormatter())
b.set_xticks([20, 50, 100, 200, 400])
b.set_xlabel("Median burst size, 95% interval")
b.set_title("B  By host family (lab, >=8 papers)", loc="left", fontsize=10.5)
b.spines[["top", "right"]].set_visible(False)

data, labels = [], []
for rs, lab_name in [(lab, f"lab\n(n={len(lab)})"), (nat, f"natural\n(n={len(nat)})")]:
    if rs:
        data.append([r["value"] for r in rs]); labels.append(lab_name)
bp = c.boxplot(data, tick_labels=labels, showfliers=False, patch_artist=True, widths=0.6, whis=(5, 95))
for patch, col in zip(bp["boxes"], ["#9bb7d4", "#b7d4b9"]):
    patch.set_facecolor(col); patch.set_edgecolor("#444")
for med_line in bp["medians"]:
    med_line.set_color("#c8553d"); med_line.set_linewidth(2)
c.set_yscale("log"); c.set_ylabel("Burst size (log scale)")
c.set_title("C  Lab vs natural", loc="left", fontsize=10.5)
c.yaxis.set_major_formatter(mt.FuncFormatter(lambda x, _: f"{x:g}"))
c.spines[["top", "right"]].set_visible(False)
c.annotate("box = IQR, whiskers 5-95%,\nred = median", (0.5, -0.17), xycoords="axes fraction",
           ha="center", fontsize=7.6, color="#555")

fig.tight_layout()
fig.savefig(out / "burst_size_figure.png", dpi=200, bbox_inches="tight")
print("saved", out / "burst_size_figure.png")
