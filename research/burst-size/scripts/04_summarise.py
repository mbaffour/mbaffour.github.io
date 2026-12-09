"""Summarise the compiled burst sizes.

Main set: values that pass the inclusion rules (03_select.py) in papers that describe a
one-step growth experiment. Papers are the resampling unit: values from one paper (several
phages, mutants or conditions) are not independent, so every interval is a cluster
bootstrap over papers (4,000 draws, percentile intervals).

Two views:
  per value  every distinct reported value counts once;
  per paper  each paper contributes the median of its values (so a paper reporting 20
             mutants does not outweigh one reporting a single phage).

Usage: python 04_summarise.py OUT_DIR    (reads OUT_DIR/burst_sizes_all.csv)
Writes OUT_DIR/summary.json, OUT_DIR/burst_sizes_main.csv, OUT_DIR/burst_size_distribution.png
"""
import csv, json, re, sys, pathlib, random, math, statistics as st
from collections import defaultdict

GENERA = ["Escherichia", "Klebsiella", "Pseudomonas", "Salmonella", "Staphylococcus", "Acinetobacter",
          "Vibrio", "Enterococcus", "Bacillus", "Streptococcus", "Shigella", "Yersinia", "Aeromonas",
          "Listeria", "Campylobacter", "Enterobacter", "Proteus", "Citrobacter", "Serratia", "Burkholderia",
          "Xanthomonas", "Pectobacterium", "Mycobacterium", "Clostridioides", "Clostridium", "Lactococcus",
          "Cronobacter", "Stenotrophomonas", "Edwardsiella", "Ralstonia", "Erwinia", "Dickeya", "Streptomyces",
          "Lactobacillus", "Bacteroides", "Morganella", "Providencia", "Synechococcus", "Prochlorococcus"]
ABBR = {"E. coli": "Escherichia", "K. pneumoniae": "Klebsiella", "P. aeruginosa": "Pseudomonas",
        "S. aureus": "Staphylococcus", "A. baumannii": "Acinetobacter", "V. parahaemolyticus": "Vibrio",
        "E. faecalis": "Enterococcus", "E. faecium": "Enterococcus", "S. enterica": "Salmonella",
        "MRSA": "Staphylococcus", "STEC": "Escherichia", "CRKP": "Klebsiella", "CRAB": "Acinetobacter",
        "coliphage": "Escherichia"}


def host_genus(title):
    t = title or ""
    hits = {g for g in GENERA if re.search(r"\b" + g, t, re.I)}
    hits |= {g for a, g in ABBR.items() if a.lower() in t.lower()}
    if "Clostridioides" in hits:
        hits.discard("Clostridium")
    return hits.pop() if len(hits) == 1 else ("several" if hits else "not named in title")


def gmean(xs):
    return math.exp(sum(math.log(x) for x in xs) / len(xs))


STATS = {"mean": st.mean, "median": st.median, "geometric_mean": gmean}


def boot(groups, per_paper, n=4000, seed=1):
    """Cluster bootstrap over papers; groups = list of value lists."""
    rnd = random.Random(seed)
    out = {k: [] for k in STATS}
    for _ in range(n):
        pick = [groups[rnd.randrange(len(groups))] for _ in groups]
        xs = [st.median(g) for g in pick] if per_paper else [x for g in pick for x in g]
        for k, f in STATS.items():
            out[k].append(f(xs))
    ci = {}
    for k, v in out.items():
        v.sort()
        ci[k] = [round(v[int(0.025 * n)], 1), round(v[int(0.975 * n) - 1], 1)]
    return ci


def describe(groups, per_paper):
    xs = [st.median(g) for g in groups] if per_paper else [x for g in groups for x in g]
    xs_sorted = sorted(xs)
    q = lambda p: xs_sorted[min(len(xs) - 1, int(p * len(xs)))]
    d = {"n_values": len(xs), "n_papers": len(groups)}
    d.update({k: round(f(xs), 1) for k, f in STATS.items()})
    d.update({"p5": q(0.05), "p25": q(0.25), "p75": q(0.75), "p95": q(0.95), "min": xs_sorted[0], "max": xs_sorted[-1],
              "share_10_to_1000": round(sum(10 <= x <= 1000 for x in xs) / len(xs), 3)})
    d["ci95"] = boot(groups, per_paper)
    return d


def main(out):
    rows = [r for r in csv.DictReader(open(out / "burst_sizes_all.csv")) if r["include"] == "1"]
    for r in rows:
        r["value"] = float(r["value"])
        r["host_genus_from_title"] = host_genus(r["title"])
    main_rows = [r for r in rows if r["assay"] == "one-step"]
    by_paper = defaultdict(list)
    for r in main_rows:
        by_paper[r["pmcid"]].append(r["value"])
    groups = list(by_paper.values())

    summary = {"main_set": "one-step growth papers, rules in 03_select.py",
               "per_value": describe(groups, False), "per_paper": describe(groups, True)}

    # sensitivity: drop values above 2,000 (very large bursts are often from RNA phages or errors)
    g2 = [[x for x in g if x <= 2000] for g in groups]
    summary["per_value_excluding_above_2000"] = describe([g for g in g2 if g], False)

    # by host genus (per paper medians), genera with at least 15 papers
    genus_papers = defaultdict(dict)
    for r in main_rows:
        genus_papers[r["host_genus_from_title"]].setdefault(r["pmcid"], []).append(r["value"])
    summary["by_host_genus_per_paper"] = {
        g: {"n_papers": len(p), "median": round(st.median([st.median(v) for v in p.values()]), 1),
            "geometric_mean": round(gmean([st.median(v) for v in p.values()]), 1),
            "median_ci95": boot(list(p.values()), True, n=2000)["median"]}
        for g, p in sorted(genus_papers.items(), key=lambda kv: -len(kv[1])) if len(p) >= 15}

    # by publication year
    yr = defaultdict(dict)
    for r in main_rows:
        y = int(r["year"]) if r["year"] else 0
        b = "before 2015" if y < 2015 else ("2015-2019" if y < 2020 else ("2020-2022" if y < 2023 else "2023 onward"))
        yr[b].setdefault(r["pmcid"], []).append(r["value"])
    summary["by_year_per_paper"] = {b: {"n_papers": len(p), "median": round(st.median([st.median(v) for v in p.values()]), 1)}
                                    for b, p in yr.items()}
    (out / "summary.json").write_text(json.dumps(summary, indent=1))

    cols = ["value", "sd", "pmcid", "pmid", "doi", "year", "journal", "title", "authors", "host_genus_from_title",
            "section", "where", "matched_text", "sentence"]
    with open(out / "burst_sizes_main.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(sorted(main_rows, key=lambda r: (r["year"], r["pmcid"], r["value"])))
    print(json.dumps({k: summary[k] for k in ("per_value", "per_paper", "per_value_excluding_above_2000")}, indent=1))
    print(json.dumps(summary["by_host_genus_per_paper"], indent=0))
    print(summary["by_year_per_paper"])


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
