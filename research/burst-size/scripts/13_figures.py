"""Figure set: burst size by group, with every summary metric.

Usage: python 13_figures.py OUT FIGDIR
  OUT    directory holding master_burst_sizes.csv and literature_anchors.csv
  FIGDIR where the PNGs are written

Conventions used in every figure
  * Lab values only unless the figure says otherwise.
  * The PAPER is the unit: each paper contributes the median of the values it reports, because values
    from one paper (several phages or conditions) are not independent.
  * Group medians carry 95% intervals from a bootstrap that resamples papers (2,000 draws, fixed seed).
  * Burst size is plotted on a log axis (the distribution is right-skewed over four orders of magnitude).
"""
import csv, sys, math, pathlib, statistics as st
from collections import defaultdict
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FixedLocator, FuncFormatter, NullLocator

# ---- style: reference palette (validated categorical order), recessive chrome -------------------------
BLUE, ORANGE, AQUA = "#257de0", "#f47230", "#00b894"
INK, INK2, GRID, SURF = "#191919", "#666666", "#e6e6e6", "#ffffff"
DOT = "#9dc8f7"  # sequential blue step 200: individual papers recede behind the summary marks
SEQ = ["#cce3fd", "#b6d5f8", "#9dc8f7", "#84b9f3", "#6aabf1", "#519ced", "#338ced", "#257de0",
       "#2370cd", "#1b64be", "#1757ac", "#0f4a96", "#0e3d7e"]
plt.rcParams.update({
    "font.family": "Inter", "font.size": 9, "axes.edgecolor": INK2, "axes.labelcolor": INK,
    "xtick.color": INK2, "ytick.color": INK2, "axes.spines.top": False, "axes.spines.right": False,
    "axes.titlesize": 11, "axes.titleweight": "semibold", "axes.titlelocation": "left",
    "axes.titlecolor": INK, "figure.facecolor": SURF, "axes.facecolor": SURF, "savefig.dpi": 200,
    "axes.grid": False, "legend.frameon": False,
})
RNG = np.random.default_rng(20261210)
TICKS = [1, 3, 10, 30, 100, 300, 1000, 3000, 10000]
NOTE = "Lab one-step growth values. Dots: one per paper (median of its values). Bar: 95% interval, papers resampled."


def logaxis(ax, axis="x", lo=1, hi=20000):
    set_lim, getax = (ax.set_xlim, ax.xaxis) if axis == "x" else (ax.set_ylim, ax.yaxis)
    getattr(ax, f"set_{axis}scale")("log")
    set_lim(lo, hi)
    getax.set_major_locator(FixedLocator([t for t in TICKS if lo <= t <= hi]))
    getax.set_major_formatter(FuncFormatter(lambda v, _: f"{v:,.0f}"))
    getax.set_minor_locator(NullLocator())
    (ax.xaxis if axis == "x" else ax.yaxis).grid(True, color=GRID, lw=0.6, zorder=0)
    ax.set_axisbelow(True)


def footnote(fig, text, width=None):
    import textwrap
    w = width or int(fig.get_figwidth() * 17)
    fig.text(0.01, 0.005, textwrap.fill(text, w), fontsize=7.5, color=INK2, ha="left", va="bottom")


def per_paper(rows, key):
    """{group: [paper medians]} using the paper as unit."""
    vals = defaultdict(lambda: defaultdict(list))
    for r in rows:
        g = key(r)
        if g:
            vals[g][r["pmcid"]].append(float(r["value"]))
    return {g: [st.median(v) for v in papers.values()] for g, papers in vals.items()}


def boot_ci(x, n=2000):
    x = np.asarray(x)
    if len(x) < 5:
        return (math.nan, math.nan)
    meds = np.median(RNG.choice(x, size=(n, len(x)), replace=True), axis=1)
    return tuple(np.percentile(meds, [2.5, 97.5]))


def lum(c):
    """WCAG relative luminance of an RGB triple in 0-1."""
    f = lambda u: u / 12.92 if u <= 0.03928 else ((u + 0.055) / 1.055) ** 2.4
    r, g, b = (f(u) for u in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def best_ink(c):
    """Text colour (white or ink) with the higher WCAG contrast against background c."""
    L = lum(c)
    on_white = 1.05 / (L + 0.05)
    on_ink = (L + 0.05) / (lum(matplotlib.colors.to_rgb(INK)) + 0.05)
    return SURF if on_white > on_ink else INK


def gmean(x):
    return float(np.exp(np.mean(np.log(x))))


def spearman(x, y):
    rx = np.argsort(np.argsort(x)); ry = np.argsort(np.argsort(y))
    return float(np.corrcoef(rx, ry)[0, 1])


def strip_panel(ax, groups, min_papers, title, ref=None, label_fmt=None, max_groups=None, legend_room=True):
    """Horizontal strip: dots = paper medians, big dot = group median, bar = 95% CI. Sorted by median."""
    items = [(g, v) for g, v in groups.items() if len(v) >= min_papers]
    items.sort(key=lambda kv: np.median(kv[1]))
    if max_groups:
        items = items[-max_groups:]
    for i, (g, v) in enumerate(items):
        jit = RNG.uniform(-0.28, 0.28, len(v))
        ax.scatter(v, i + jit, s=7, color=DOT, alpha=0.55, lw=0, zorder=2)
        lo, hi = boot_ci(v)
        if not math.isnan(lo):
            ax.plot([lo, hi], [i, i], color=INK, lw=2, solid_capstyle="round", zorder=3)
        ax.scatter([np.median(v)], [i], s=42, color=ORANGE, edgecolor=SURF, lw=1.2, zorder=4)
    ax.set_yticks(range(len(items)))
    ax.set_yticklabels([(label_fmt(g) if label_fmt else g) + f"  ({len(v)})" for g, v in items])
    ax.tick_params(axis="y", length=0, labelcolor=INK)
    ax.spines["left"].set_visible(False)
    ax.set_ylim(-0.7, len(items) - 0.3)
    logaxis(ax, "x")
    if ref:
        ax.axvline(ref, color=INK2, lw=0.9, ls=(0, (3, 3)), zorder=1)
    ax.set_xlabel("Burst size (progeny per infected cell, log scale)")
    ax.set_title(title, pad=34 if legend_room else 6)
    return items


def legend_keys(ax, ref=None):
    from matplotlib.lines import Line2D
    h = [Line2D([], [], marker="o", ls="", color=DOT, ms=4, label="one paper (its median value)"),
         Line2D([], [], marker="o", ls="", color=ORANGE, mec=SURF, ms=7, label="group median"),
         Line2D([], [], color=INK, lw=2, label="95% interval (papers resampled; none if < 5 papers)")]
    if ref:
        h.append(Line2D([], [], color=INK2, lw=0.9, ls=(0, (3, 3)), label=f"median of all lab papers ({ref:.0f})"))
    ax.legend(handles=h, loc="lower left", bbox_to_anchor=(0, 1.0), ncol=2, fontsize=7.5,
              handletextpad=0.4, columnspacing=1.6, borderaxespad=0.3)


# ---- figures -----------------------------------------------------------------------------------------
def fig_metrics(lab, figdir):
    pm = list(per_paper(lab, lambda r: "all").values())[0]
    x = np.array(pm)
    m = {"5th pct": np.percentile(x, 5), "25th pct": np.percentile(x, 25), "median": np.median(x),
         "geometric mean": gmean(x), "75th pct": np.percentile(x, 75), "mean": x.mean(),
         "95th pct": np.percentile(x, 95)}
    lo, hi = boot_ci(x)
    fig, (ax, tx) = plt.subplots(1, 2, figsize=(9, 4.6), gridspec_kw={"width_ratios": [3.3, 1]})
    bins = np.logspace(0, math.log10(20000), 49)
    ax.hist(x, bins=bins, color=BLUE, edgecolor=SURF, lw=0.6, zorder=2)
    logaxis(ax, "x")
    ax.yaxis.grid(True, color=GRID, lw=0.6); ax.xaxis.grid(False)
    styles = {"median": (ORANGE, "-", 2), "geometric mean": (AQUA, "-", 2), "mean": (INK, (0, (3, 2)), 1.4)}
    for k, v in m.items():
        c, ls, lw = styles.get(k, (INK2, (0, (1, 2)), 1))
        ax.axvline(v, color=c, ls=ls, lw=lw, zorder=3)
    ax.set_xlabel("Burst size (progeny per infected cell, log scale), one value per paper")
    ax.set_ylabel("Papers")
    ax.set_title(f"Burst size across {len(x):,} lab papers: distribution and summary metrics")
    # side table of every metric, keyed to the line styles
    tx.axis("off")
    rows_ = [("papers", f"{len(x):,}", None), ("minimum", f"{x.min():g}", None)]
    rows_ += [(k, f"{v:,.0f}" if v >= 10 else f"{v:.1f}", k) for k, v in sorted(m.items(), key=lambda kv: kv[1])]
    rows_ += [("maximum", f"{x.max():,.0f}", None), ("95% CI of median", f"{lo:.0f}-{hi:.0f}", None)]
    y = 0.96
    for name, val, key in rows_:
        if key:
            c, ls, lw = styles.get(key, (INK2, (0, (1, 2)), 1))
            tx.plot([0.0, 0.12], [y, y], color=c, ls=ls, lw=lw + 0.4, transform=tx.transAxes, clip_on=False)
        bold = key in ("median", "geometric mean")
        tx.text(0.17, y, name, transform=tx.transAxes, va="center", fontsize=8.5, color=INK,
                fontweight="semibold" if bold else "normal")
        tx.text(1.0, y, val, transform=tx.transAxes, va="center", ha="right", fontsize=8.5, color=INK,
                fontweight="semibold" if bold else "normal")
        y -= 0.083
    footnote(fig, "The mean sits well right of the median because a few papers report thousands, so cite the median "
                  "or geometric mean. Interval: 2,000 bootstrap draws resampling papers.")
    fig.tight_layout(rect=(0, 0.05, 1, 1))
    fig.savefig(figdir / "01_metrics_distribution.png"); plt.close(fig)
    return {k: round(float(v), 1) for k, v in m.items()} | {"ci": (round(lo), round(hi)), "n": len(x)}


def fig_strip(lab, figdir, fname, key, title, min_papers, ref, height=None, label_fmt=None, max_groups=None, note=NOTE):
    groups = per_paper(lab, key)
    k = sum(1 for v in groups.values() if len(v) >= min_papers)
    k = min(k, max_groups or k)
    fig, ax = plt.subplots(figsize=(8, height or max(2.6, 0.36 * k + 1.3)))
    items = strip_panel(ax, groups, min_papers, title, ref=ref, label_fmt=label_fmt, max_groups=max_groups)
    legend_keys(ax, ref)
    footnote(fig, note + f" Groups with >= {min_papers} papers; (n) = papers.")
    fig.tight_layout(rect=(0, 0.035, 1, 1))
    fig.savefig(figdir / fname); plt.close(fig)
    return [(g, len(v), round(float(np.median(v)), 1)) for g, v in items]


def fig_two_strips(lab, figdir, fname, spec, ref, note=NOTE):
    groups = [per_paper(lab, s["key"]) for s in spec]
    ks = [sum(1 for v in g.values() if len(v) >= s["min"]) for g, s in zip(groups, spec)]
    fig, axes = plt.subplots(len(spec), 1, figsize=(8, 0.36 * sum(ks) + 1.4 * len(spec) + 0.6),
                             gridspec_kw={"height_ratios": [max(k, 2) for k in ks]})
    out = []
    for ax, g, s in zip(axes, groups, spec):
        items = strip_panel(ax, g, s["min"], s["title"], ref=ref, label_fmt=s.get("fmt"), legend_room=ax is axes[0])
        out.append([(a, len(b), round(float(np.median(b)), 1)) for a, b in items])
    legend_keys(axes[0], ref)
    footnote(fig, note + " (n) = papers.")
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    fig.savefig(figdir / fname); plt.close(fig)
    return out


def fig_heatmap(lab, figdir, key, title, fname, min_papers=8):
    groups = {g: np.array(v) for g, v in per_paper(lab, key).items() if len(v) >= min_papers}
    order = sorted(groups, key=lambda g: np.median(groups[g]), reverse=True)
    cols = ["5th pct", "25th pct", "median", "geo. mean", "mean", "75th pct", "95th pct", "max"]
    fns = [lambda x: np.percentile(x, 5), lambda x: np.percentile(x, 25), np.median, gmean, np.mean,
           lambda x: np.percentile(x, 75), lambda x: np.percentile(x, 95), np.max]
    M = np.array([[f(groups[g]) for f in fns] for g in order])
    L = np.log10(np.clip(M, 1, None))
    fig, ax = plt.subplots(figsize=(8.6, 0.32 * len(order) + 1.6))
    lo, hi = 0.0, 4.0
    idx = np.clip(((L - lo) / (hi - lo) * (len(SEQ) - 1)).round().astype(int), 0, len(SEQ) - 1)
    rgb = np.array([[matplotlib.colors.to_rgb(SEQ[i]) for i in row] for row in idx])
    ax.imshow(rgb, aspect="auto")
    for i in range(M.shape[0]):
        for j in range(M.shape[1]):
            v = M[i, j]
            ax.text(j, i, f"{v:,.0f}" if v >= 10 else f"{v:.1f}", ha="center", va="center", fontsize=7.5,
                    color=best_ink(rgb[i, j]))
    ax.set_xticks(range(len(cols))); ax.set_xticklabels(cols)
    ax.xaxis.tick_top(); ax.tick_params(length=0)
    ax.set_yticks(range(len(order))); ax.set_yticklabels([f"{g}  ({len(groups[g])})" for g in order])
    for s in ax.spines.values():
        s.set_visible(False)
    ax.set_xticks(np.arange(-0.5, len(cols)), minor=True); ax.set_yticks(np.arange(-0.5, len(order)), minor=True)
    ax.grid(which="minor", color=SURF, lw=2); ax.tick_params(which="minor", length=0)
    ax.set_title(title, pad=24)
    footnote(fig, "Lab values, one per paper (the paper's median). Shade: log burst size, light = small, dark = large. "
                  f"Rows sorted by median; groups with >= {min_papers} papers; (n) = papers.")
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    fig.savefig(figdir / fname); plt.close(fig)


def fig_lab_vs_natural(rows, anchors, figdir):
    lab = list(per_paper([r for r in rows if r["source"] == "lab"], lambda r: "x").values())[0]
    nat = [float(r["value"]) for r in rows if r["source"] == "natural"]
    classic = [float(a["burst_size"]) for a in anchors if a["source"].startswith("De Paepe")]
    insitu = [(float(a["burst_size"]), a["system"].split("(")[0].strip()) for a in anchors
              if "in situ" in a["system"]]
    fig, ax = plt.subplots(figsize=(9, 3.9))
    rowsdef = [("Lab: one-step growth\n(this compilation, papers)", lab, BLUE),
               ("Lab: 15 classic E. coli phages\n(De Paepe & Taddei 2006)", classic, BLUE),
               ("Natural / in situ\n(this compilation, values)", nat, AQUA)]
    for i, (lab_, v, c) in enumerate(rowsdef):
        y = len(rowsdef) - i
        ax.scatter(v, y + RNG.uniform(-0.2, 0.2, len(v)), s=8 if len(v) > 50 else 22, color=c,
                   alpha=0.35 if len(v) > 50 else 0.8, lw=0, zorder=2)
        ax.plot([np.percentile(v, 25), np.percentile(v, 75)], [y, y], color=INK, lw=2.5, zorder=3,
                solid_capstyle="round")
        ax.scatter([np.median(v)], [y], s=50, color=ORANGE, edgecolor=SURF, lw=1.2, zorder=4)
        ax.text(1.02, y, f"median {np.median(v):,.0f}\nn = {len(v):,}", fontsize=7.5, color=INK, va="center",
                ha="left", transform=ax.get_yaxis_transform(), clip_on=False)
    # in situ literature means: one band row
    y0 = 0
    for v, lab_ in insitu:
        ax.scatter([v], [y0], marker="D", s=34, color=AQUA, edgecolor=INK, lw=0.6, zorder=4)
    ax.text(1.02, y0, "24 marine &\nbacterioplankton;\n34 freshwater", fontsize=7.5, color=INK,
            va="center", ha="left", transform=ax.get_yaxis_transform(), clip_on=False)
    ax.set_yticks(range(0, len(rowsdef) + 1))
    ax.set_yticklabels(["Natural / in situ means\n(Parada 2006; Wommack & Colwell 2000)"]
                       + [r[0] for r in rowsdef][::-1])
    ax.tick_params(axis="y", length=0, labelcolor=INK); ax.spines["left"].set_visible(False)
    logaxis(ax, "x")
    ax.set_ylim(-0.6, len(rowsdef) + 0.6)
    ax.set_xlabel("Burst size (progeny per infected cell, log scale)")
    ax.set_title("Lab vs natural burst sizes, with the classic reference values")
    footnote(fig, "Orange dot: median; black bar: interquartile range. Natural values from this compilation are few "
                  "(most field studies report ranges), so the literature means anchor the in-situ estimate.")
    fig.tight_layout(rect=(0, 0.04, 0.86, 1))
    fig.savefig(figdir / "08_lab_vs_natural.png"); plt.close(fig)


def fig_scatter(lab, figdir, xkey, xlabel, title, fname, xlog=False, xmax=None):
    pts = [(float(r[xkey]), float(r["value"])) for r in lab if r[xkey].strip()]
    pts = [(a, b) for a, b in pts if a > 0 and (xmax is None or a <= xmax)]
    x, y = np.array(pts).T
    rho = spearman(x, y)
    # bootstrap rho by resampling values (paper ids are not attached to x here: report n honestly)
    fig, ax = plt.subplots(figsize=(7, 4.4))
    ax.scatter(x, y, s=12, color=BLUE, alpha=0.45, lw=0, zorder=2)
    logaxis(ax, "y")
    if xlog:
        ax.set_xscale("log")
    ax.xaxis.grid(True, color=GRID, lw=0.6)
    # running median in x-bins
    qs = np.unique(np.percentile(x, np.linspace(0, 100, 9)))
    mids, meds = [], []
    for a, b in zip(qs[:-1], qs[1:]):
        sel = (x >= a) & (x <= b)
        if sel.sum() >= 15:
            mids.append(np.median(x[sel])); meds.append(np.median(y[sel]))
    ax.plot(mids, meds, color=ORANGE, lw=2, marker="o", ms=6, mec=SURF, zorder=4, label="median within x-bins (octiles)")
    ax.legend(loc="upper right", fontsize=7.5)
    ax.set_xlabel(xlabel); ax.set_ylabel("Burst size (log scale)")
    ax.set_title(title)
    footnote(fig, f"Lab values whose burst-size sentence also states the latent period (n = {len(x):,} values; "
                  f"14 of 14 hand-checked correct). Spearman rank correlation "
                  f"rho = {rho:.2f}. Association only: hosts, labs and methods differ between points.")
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    fig.savefig(figdir / fname); plt.close(fig)
    return round(rho, 2), len(x)


def fig_year(lab, figdir):
    by = per_paper([r for r in lab if r["year"].isdigit() and int(r["year"]) >= 2010], lambda r: r["year"])
    yrs = sorted(by, key=int)
    fig, ax = plt.subplots(figsize=(8, 4.2))
    for y in yrs:
        v = by[y]
        ax.scatter(int(y) + RNG.uniform(-0.25, 0.25, len(v)), v, s=7, color=DOT, alpha=0.55, lw=0, zorder=2)
    med = [np.median(by[y]) for y in yrs]
    q1 = [np.percentile(by[y], 25) for y in yrs]; q3 = [np.percentile(by[y], 75) for y in yrs]
    X = [int(y) for y in yrs]
    ax.fill_between(X, q1, q3, color=BLUE, alpha=0.15, lw=0, zorder=1, label="interquartile range")
    ax.plot(X, med, color=ORANGE, lw=2, marker="o", ms=5, mec=SURF, zorder=4, label="median per year")
    logaxis(ax, "y")
    ax.set_xticks(X); ax.set_xticklabels([f"'{y[2:]}\n{len(by[y])}" for y in yrs], fontsize=7.5)
    ax.set_xlabel("Publication year ('YY) and number of papers")
    ax.set_ylabel("Burst size (log scale)")
    ax.legend(loc="upper left", fontsize=7.5)
    ax.set_title("Published burst sizes by year, 2010-2026")
    footnote(fig, "Lab values, one per paper. 2026 is a partial year (to 9 December). Six papers from before 2010 are "
                  "not shown.")
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    fig.savefig(figdir / "11_by_year.png"); plt.close(fig)


def fig_extremes(lab, figdir, k=15):
    rows = sorted(lab, key=lambda r: float(r["value"]))
    # one entry per (paper, value) so a repeated value does not fill the list
    seen, uniq = set(), []
    for r in rows:
        key = (r["pmcid"], r["value"])
        if key not in seen:
            seen.add(key); uniq.append(r)
    lows, highs = uniq[:k], uniq[-k:][::-1]

    def lab_of(r):
        ph = (r["phage_name"] or "").strip()
        host = r["host_genus"] or "host n/a"
        return f"{ph[:22] + ' ' if ph else ''}({host}) {r['pmcid']}"

    fig, axes = plt.subplots(1, 2, figsize=(10, 5.2))
    for ax, sel, ttl, col in [(axes[0], highs, f"{k} highest", ORANGE), (axes[1], lows, f"{k} lowest", BLUE)]:
        v = [float(r["value"]) for r in sel]
        ys = np.arange(len(sel))[::-1]
        ax.hlines(ys, 0, v, color=GRID, lw=1.5, zorder=1)
        ax.scatter(v, ys, s=34, color=col, edgecolor=SURF, lw=1, zorder=3)
        span = max(v)
        for y_, v_ in zip(ys, v):
            ax.text(v_ + span * 0.02, y_, f"{v_:,.0f}" if v_ >= 10 else f"{v_:.2g}", va="center", fontsize=7, color=INK)
        ax.set_xlim(0, span * 1.18)
        ax.set_yticks(ys); ax.set_yticklabels([lab_of(r) for r in sel], fontsize=7)
        ax.tick_params(axis="y", length=0, labelcolor=INK); ax.spines["left"].set_visible(False)
        ax.xaxis.set_major_formatter(FuncFormatter(lambda x_, _: f"{x_:,.0f}" if x_ >= 10 or x_ == 0 else f"{x_:g}"))
        ax.xaxis.grid(True, color=GRID, lw=0.6); ax.set_axisbelow(True)
        ax.set_title(f"{ttl} reported lab values")
        ax.set_xlabel("Burst size (linear scale)")
    footnote(fig, "The two panels have different x ranges. Each value is the paper's own claim; open the PMCID for the source sentence. Values above ~3,000 come "
                  "mostly from high-titre/low-MOI calculations; values near 1 are often per-infecting-phage ratios.")
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    fig.savefig(figdir / "12_extremes.png"); plt.close(fig)


def main(out, figdir):
    figdir.mkdir(parents=True, exist_ok=True)
    rows = list(csv.DictReader(open(out / "master_burst_sizes.csv", encoding="utf-8")))
    anchors = list(csv.DictReader(open(out / "literature_anchors.csv", encoding="utf-8")))
    lab = [r for r in rows if r["source"] == "lab"]
    ref = float(np.median(list(per_paper(lab, lambda r: "x").values())[0]))
    log = {}
    log["metrics"] = fig_metrics(lab, figdir)
    log["family"] = fig_strip(lab, figdir, "02_host_family.png", lambda r: r["host_family"],
                              "Burst size by host bacterial family", 8, ref)
    log["genus"] = fig_strip(lab, figdir, "03_host_genus.png", lambda r: r["host_genus"],
                             "Burst size by host bacterial genus", 8, ref, label_fmt=lambda g: g)
    log["species"] = fig_strip(lab, figdir, "04_host_species.png", lambda r: r["host_species"],
                               "Burst size by host species (species with >= 10 papers)", 10, ref)
    log["gram_phylum"] = fig_two_strips(lab, figdir, "05_gram_and_phylum.png", [
        {"key": lambda r: r["gram_stain"], "min": 5, "title": "Burst size by host Gram stain"},
        {"key": lambda r: r["host_phylum"], "min": 5, "title": "Burst size by host phylum"},
        {"key": lambda r: r["host_class"], "min": 5, "title": "Burst size by host class"}], ref)
    log["phage"] = fig_two_strips(lab, figdir, "06_phage_morphotype_lifestyle.png", [
        {"key": lambda r: r["morphotype"], "min": 4, "title": "Burst size by phage morphotype"},
        {"key": lambda r: r["lifestyle"], "min": 5, "title": "Burst size by phage lifestyle (as stated in the paper)"}],
        ref)
    # viral family, same rule as 16_family_analysis.py: the family of the phage's own GenBank genome
    # (data/genomic_family_by_row.csv, scripts 21-22), else the authors' label if still a current ICTV family
    abolished = {"siphoviridae", "myoviridae", "podoviridae"}
    gen = {int(g["row_index"]): g["genomic_family"]
           for g in csv.DictReader(open(out / "genomic_family_by_row.csv", encoding="utf-8"))}
    lmap = {m["paper_label"].lower(): m["current_ictv_taxon"]
            for m in csv.DictReader(open(out / "ictv_label_map.csv", encoding="utf-8"))}
    rowno = {id(r): i for i, r in enumerate(rows)}
    def viral_family(r):
        g = gen.get(rowno[id(r)], "")
        if g and g != "unclassified":
            return g
        f = r["phage_family"].strip().lower()
        cur = "" if f in abolished else lmap.get(f, "")
        return cur if cur.endswith("viridae") else ""
    log["ictv"] = fig_strip(lab, figdir, "07_phage_family_ictv.png", viral_family,
                            "Burst size by viral family (ICTV, from the phage genome)", 6, ref,
                            note=NOTE + " Family = the phage's own GenBank genome in NCBI Taxonomy, else the authors'"
                                        " current ICTV family. Abolished Sipho-/Myo-/Podoviridae are in the morphotype figure.")
    fig_lab_vs_natural(rows, anchors, figdir)
    fig_heatmap(lab, figdir, lambda r: r["host_family"], "All summary metrics by host family", "09_metrics_by_family.png")
    fig_heatmap(lab, figdir, lambda r: r["host_genus"], "All summary metrics by host genus", "10_metrics_by_genus.png")
    fig_year(lab, figdir)
    fig_extremes(lab, figdir)
    log["latent"] = fig_scatter(lab, figdir, "latent_period_min", "Latent period (min)",
                                "Burst size vs latent period", "13_latent_vs_burst.png", xmax=600)
    # No genome-size figure: genome_kb is the first genome length mentioned anywhere in a paper, and an audit
    # found 14% of values at exactly 10, 20 or 200 kb (ladders, fragment sizes), so it is not plotted.
    for k, v in log.items():
        print(k, v)


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
