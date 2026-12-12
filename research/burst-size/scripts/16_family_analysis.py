"""Families-vs-families analytics: burst size by host (bacterial) family, by genome-based
viral family, by phage morphotype, and the cross-tabulations.

Viral family (genome-based): for each row, in order of preference
  1. genome   the family of the paper's own GenBank genome in NCBI Taxonomy (which follows
              ICTV, MSL41), from data/genomic_family_by_row.csv (scripts 21-22);
  2. label    otherwise the family the authors assigned in the paper, renamed to the current
              ICTV taxon (data/ictv_label_map.csv), but only if that taxon is still a FAMILY:
              post-2022 phage families are defined by genome comparison, so such a label is
              itself genome-based. Autographiviridae (now an order) and Microviridae (now a
              class) are no longer families and are left out unless a genome gives one.
A genome-only table (rule 1 alone) is written as a sensitivity check.

Taxonomy note (important): the master `phage_family` column mixes two schemes. The
labels siphoviridae / myoviridae / podoviridae are morphology groups that the ICTV
ABOLISHED in 2022 -- they are morphotypes, not families, and a phage so labelled could
belong to any of dozens of current families. We therefore:
  * treat those three labels as UNKNOWN current family (excluded from the ICTV table),
  * use the `morphotype` column for the morphology axis,
  * use the genome-based viral family above for the family axis.
Host families come from NCBI Taxonomy (09_taxonomy.py) and are used as-is.

Unit of analysis: the PAPER. Each paper contributes the median of the values it reports
for the group, so several phages/conditions in one study are not counted as independent.
95% intervals resample whole papers (cluster bootstrap, 4000 draws, fixed seed).

Usage: python 16_family_analysis.py data OUTDIR
  reads  data/master_burst_sizes.csv
         data/genomic_family_by_row.csv, data/ictv_label_map.csv
  writes OUTDIR/family_host.csv, family_viral.csv, family_viral_genome_only.csv,
         family_morphotype.csv, crosstab_host_x_morphotype.csv, crosstab_host_x_viral.csv,
         family_analytics.json
"""
import csv, sys, json, math, random
from collections import defaultdict
random.seed(20261212)

DATA = sys.argv[1] if len(sys.argv) > 1 else "data"
OUT = sys.argv[2] if len(sys.argv) > 2 else "data"
ABOLISHED = {"siphoviridae", "myoviridae", "podoviridae"}   # ICTV-abolished morphology groups

rows = list(csv.DictReader(open(f"{DATA}/master_burst_sizes.csv")))
for i, r in enumerate(rows):
    r["_i"] = i                                        # master row number = join key
LAB = [r for r in rows if r["source"] == "lab"]
GEN = {int(g["row_index"]): g for g in csv.DictReader(open(f"{DATA}/genomic_family_by_row.csv"))}
LMAP = {m["paper_label"].lower(): m["current_ictv_taxon"]
        for m in csv.DictReader(open(f"{DATA}/ictv_label_map.csv"))}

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

def genome_family(r):
    """family of the paper's own genome in NCBI Taxonomy, or None"""
    f = GEN.get(r["_i"], {}).get("genomic_family", "")
    return f if f and f != "unclassified" else None

def label_family(r):
    """the authors' family label under its current ICTV name, if that is still a family"""
    f = r["phage_family"].strip().lower()
    if not f or f in ABOLISHED:
        return None
    cur = LMAP.get(f, "")
    return cur if cur.endswith("viridae") else None

def viral_family(r):
    return genome_family(r) or label_family(r)

def viral_source(r):
    return "genome" if genome_family(r) else "label" if label_family(r) else None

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
viral = table(viral_family, LAB, min_papers=3)
for d in viral:                                       # how much of each family is genome-verified
    rs = [r for r in LAB if viral_family(r) == d["group"] and val(r) is not None]
    d["n_values_genome"] = sum(1 for r in rs if viral_source(r) == "genome")
    d["n_papers_genome"] = len({r["pmcid"] for r in rs if viral_source(r) == "genome"})
viral_g = table(genome_family, LAB, min_papers=3)
morph = table(lambda r: r["morphotype"].strip() or None, LAB, min_papers=3)

COLS = ["group", "n_papers", "n_values", "median", "geomean", "p25", "p75", "ci_low", "ci_high"]
write_csv(f"{OUT}/family_host.csv", host, COLS)
write_csv(f"{OUT}/family_viral.csv", viral, COLS + ["n_values_genome", "n_papers_genome"])
write_csv(f"{OUT}/family_viral_genome_only.csv", viral_g, COLS)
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
cx_viral = crosstab(lambda r: r["host_family"].strip() or None, viral_family, LAB, min_cell=2)

write_csv(f"{OUT}/crosstab_host_x_morphotype.csv", cx_morph,
          ["host_family", "phage_group", "n_values", "n_papers", "median_burst"])
write_csv(f"{OUT}/crosstab_host_x_viral.csv", cx_viral,
          ["host_family", "phage_group", "n_values", "n_papers", "median_burst"])

# ---- coverage / provenance counts -----------------------------------------------------
n_abol = sum(1 for r in LAB if r["phage_family"].strip().lower() in ABOLISHED)
n_pf = sum(1 for r in LAB if r["phage_family"].strip())
VV = [r for r in LAB if val(r) is not None]
src = lambda s: [r for r in VV if viral_source(r) == s]
summary = {
    "lab_rows": len(LAB),
    "phage_family_labelled": n_pf,
    "phage_family_abolished_morph": n_abol,
    "viral_family_rows": len(src("genome")) + len(src("label")),
    "viral_family_papers": len({r["pmcid"] for r in src("genome") + src("label")}),
    "viral_family_from_genome_rows": len(src("genome")),
    "viral_family_from_genome_papers": len({r["pmcid"] for r in src("genome")}),
    "viral_family_from_label_rows": len(src("label")),
    "viral_family_from_label_papers": len({r["pmcid"] for r in src("label")}),
    "host_family_tables": len(host), "viral_family_tables": len(viral),
    "viral_family_genome_only_tables": len(viral_g),
    "morphotype_tables": len(morph),
    "host_x_morph_cells": len(cx_morph), "host_x_viral_cells": len(cx_viral),
}
json.dump({"summary": summary, "host_family": host, "viral_family": viral,
           "viral_family_genome_only": viral_g,
           "morphotype": morph, "crosstab_host_x_morphotype": cx_morph,
           "crosstab_host_x_viral": cx_viral},
          open(f"{OUT}/family_analytics.json", "w"), indent=2)

print(json.dumps(summary, indent=2))
print("\nHOST FAMILY (top 10):")
for d in host[:10]:
    print(f"  {d['group']:<22} papers={d['n_papers']:>3} median={d['median']:>6} "
          f"CI {d['ci_low']}-{d['ci_high']} geomean={d['geomean']}")
print("\nVIRAL FAMILY (genome, else authors' current-ICTV family label):")
for d in viral:
    print(f"  {d['group']:<22} papers={d['n_papers']:>3} (genome {d['n_papers_genome']:>3}) "
          f"median={d['median']:>6} geomean={d['geomean']}")
print("\nVIRAL FAMILY, GENOME ONLY:")
for d in viral_g:
    print(f"  {d['group']:<22} papers={d['n_papers']:>3} median={d['median']:>6} geomean={d['geomean']}")
print("\nMORPHOTYPE:")
for d in morph:
    print(f"  {d['group']:<22} papers={d['n_papers']:>3} median={d['median']:>6} geomean={d['geomean']}")
