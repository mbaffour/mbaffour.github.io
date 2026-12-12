"""Families-vs-families analytics: burst size by host bacterial family, by current
ICTV phage family, by phage morphotype, and the two cross-tabulations.

Taxonomy note (important): the master `phage_family` column mixes two schemes. The
labels siphoviridae / myoviridae / podoviridae are morphology groups that the ICTV
ABOLISHED in 2022 -- they are morphotypes, not families, and a phage so labelled could
belong to any of dozens of current families. We therefore:
  * treat those three labels as UNKNOWN current family (excluded from the ICTV table),
  * use the `morphotype` column for the morphology axis,
  * use only genuine current ICTV families (every other *-viridae label) for the
    family axis.
Host families come from NCBI Taxonomy (09_taxonomy.py) and are used as-is.

Unit of analysis: the PAPER. Each paper contributes the median of the values it reports
for the group, so several phages/conditions in one study are not counted as independent.
95% intervals resample whole papers (cluster bootstrap, 4000 draws, fixed seed).

Usage: python 16_family_analysis.py data OUTDIR
  reads  data/master_burst_sizes.csv
  writes OUTDIR/family_host.csv, family_ictv.csv, family_morphotype.csv,
         crosstab_host_x_morphotype.csv, crosstab_host_x_ictv.csv, family_analytics.json
"""
import csv, sys, json, math, random
from collections import defaultdict
random.seed(20261212)

DATA = sys.argv[1] if len(sys.argv) > 1 else "data"
OUT = sys.argv[2] if len(sys.argv) > 2 else "data"
ABOLISHED = {"siphoviridae", "myoviridae", "podoviridae"}   # ICTV-abolished morphology groups

rows = list(csv.DictReader(open(f"{DATA}/master_burst_sizes.csv")))
LAB = [r for r in rows if r["source"] == "lab"]

def val(r):
    try:
        v = float(r["value"]); return v if v > 0 else None
    except Exception:
        return None

def gmean(xs):
    xs = [x for x in xs if x and x > 0]
    return math.exp(sum(math.log(x) for x in xs) / len(xs)) if xs else None

def median(xs):
    xs = sorted(xs); n = len(xs)
    if not n: return None
    return xs[n // 2] if n % 2 else (xs[n // 2 - 1] + xs[n // 2]) / 2

def pct(xs, p):
    xs = sorted(xs)
    if not xs: return None
    k = (len(xs) - 1) * p / 100.0
    f, c = math.floor(k), math.ceil(k)
    return xs[int(k)] if f == c else xs[f] * (c - k) + xs[c] * (k - f)

def per_paper(subset):
    """subset: list of rows -> list of per-paper medians."""
    byp = defaultdict(list)
    for r in subset:
        v = val(r)
        if v is not None: byp[r["pmcid"]].append(v)
    return [median(v) for v in byp.values()], byp

def cluster_ci(byp, n=4000):
    clusters = list(byp.values())
    if len(clusters) < 5: return (None, None)
    meds = []
    for _ in range(n):
        pool = []
        for _ in range(len(clusters)):
            pool.append(median(clusters[random.randrange(len(clusters))]))
        meds.append(median(pool))
    return (pct(meds, 2.5), pct(meds, 97.5))

def ictv_family(r):
    f = r["phage_family"].strip().lower()
    if not f or f in ABOLISHED or not f.endswith("viridae"):
        return None
    return f[:1].upper() + f[1:]                # Capitalize for display

def table(group_fn, subset, min_papers=5):
    buckets = defaultdict(list)
    for r in subset:
        g = group_fn(r)
        if g: buckets[g].append(r)
    out = []
    for g, rs in buckets.items():
        pp, byp = per_paper(rs)
        if len(pp) < min_papers: continue
        lo, hi = cluster_ci(byp)
        out.append({
            "group": g, "n_papers": len(pp), "n_values": sum(len(v) for v in byp.values()),
            "median": round(median(pp), 1), "geomean": round(gmean(pp), 1),
            "p25": round(pct(pp, 25), 1), "p75": round(pct(pp, 75), 1),
            "ci_low": round(lo, 1) if lo else None, "ci_high": round(hi, 1) if hi else None,
        })
    out.sort(key=lambda d: -d["median"])
    return out

def write_csv(path, recs, cols):
    with open(path, "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n"); w.writerow(cols)   # LF, matching git's normalization
        for d in recs: w.writerow([d.get(c, "") for c in cols])

# ---- one-dimension tables -------------------------------------------------------------
host = table(lambda r: r["host_family"].strip() or None, LAB, min_papers=5)
ictv = table(ictv_family, LAB, min_papers=3)
morph = table(lambda r: r["morphotype"].strip() or None, LAB, min_papers=3)

COLS = ["group", "n_papers", "n_values", "median", "geomean", "p25", "p75", "ci_low", "ci_high"]
write_csv(f"{OUT}/family_host.csv", host, COLS)
write_csv(f"{OUT}/family_ictv.csv", ictv, COLS)
write_csv(f"{OUT}/family_morphotype.csv", morph, COLS)

# ---- cross-tabs -----------------------------------------------------------------------
def crosstab(row_fn, col_fn, subset, min_cell=1):
    """Cell value = median of PER-PAPER medians (same unit as the one-way tables), so a paper
    reporting many phages in one cell counts once. min_cell is a minimum number of VALUES.
    Output order is fully determined (sorted keys + tie-breakers) so reruns are byte-identical."""
    cells = defaultdict(lambda: defaultdict(list))    # (row,col) -> pmcid -> values
    for r in subset:
        a, b = row_fn(r), col_fn(r)
        v = val(r)
        if a and b and v is not None:
            cells[(a, b)][r["pmcid"]].append(v)
    recs = []
    for (a, b) in sorted(cells):
        byp = cells[(a, b)]
        n_values = sum(len(v) for v in byp.values())
        if n_values < min_cell: continue
        recs.append({"host_family": a, "phage_group": b, "n_values": n_values,
                     "n_papers": len(byp),
                     "median_burst": round(median([median(v) for v in byp.values()]), 1)})
    recs.sort(key=lambda d: (-d["n_values"], d["host_family"], d["phage_group"]))
    return recs

cx_morph = crosstab(lambda r: r["host_family"].strip() or None,
                    lambda r: r["morphotype"].strip() or None, LAB, min_cell=3)
cx_ictv = crosstab(lambda r: r["host_family"].strip() or None, ictv_family, LAB, min_cell=2)

write_csv(f"{OUT}/crosstab_host_x_morphotype.csv", cx_morph,
          ["host_family", "phage_group", "n_values", "n_papers", "median_burst"])
write_csv(f"{OUT}/crosstab_host_x_ictv.csv", cx_ictv,
          ["host_family", "phage_group", "n_values", "n_papers", "median_burst"])

# ---- coverage / provenance counts -----------------------------------------------------
n_abol = sum(1 for r in LAB if r["phage_family"].strip().lower() in ABOLISHED)
n_ictv = sum(1 for r in LAB if ictv_family(r))
n_pf = sum(1 for r in LAB if r["phage_family"].strip())
summary = {
    "lab_rows": len(LAB),
    "phage_family_labelled": n_pf,
    "phage_family_abolished_morph": n_abol,
    "phage_family_current_ictv": n_ictv,
    "host_family_tables": len(host), "ictv_family_tables": len(ictv),
    "morphotype_tables": len(morph),
    "host_x_morph_cells": len(cx_morph), "host_x_ictv_cells": len(cx_ictv),
}
json.dump({"summary": summary, "host_family": host, "ictv_family": ictv,
           "morphotype": morph, "crosstab_host_x_morphotype": cx_morph,
           "crosstab_host_x_ictv": cx_ictv},
          open(f"{OUT}/family_analytics.json", "w"), indent=2)

print(json.dumps(summary, indent=2))
print("\nHOST FAMILY (top 10):")
for d in host[:10]:
    print(f"  {d['group']:<22} papers={d['n_papers']:>3} median={d['median']:>6} "
          f"CI {d['ci_low']}-{d['ci_high']} geomean={d['geomean']}")
print("\nCURRENT ICTV PHAGE FAMILY:")
for d in ictv:
    print(f"  {d['group']:<22} papers={d['n_papers']:>3} median={d['median']:>6} geomean={d['geomean']}")
print("\nMORPHOTYPE:")
for d in morph:
    print(f"  {d['group']:<22} papers={d['n_papers']:>3} median={d['median']:>6} geomean={d['geomean']}")
