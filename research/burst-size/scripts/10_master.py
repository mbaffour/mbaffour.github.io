"""Build the master metadata sheet and the grouped analytics.

Joins every included burst-size value (03_select.py) to its paper metadata (08_metadata.py) and
host taxonomy (09_taxonomy.py), extracts a best-effort phage name and latent period for each
value, and writes:
  data/master_burst_sizes.csv   one row per included value, with full metadata and taxonomy
  data/burst_sizes_all.csv.gz   every extracted value, included or not, with the reason
  data/analytics.json           min / max / median / geometric mean / mean / percentiles and a
                                median 95% interval, overall and by source, taxonomy level
                                (phylum..species), Gram stain, phage family, morphotype,
                                environment and year
  data/analytics_by_group.csv   the same analytics flattened to one row per group
Statistics resample whole papers (cluster bootstrap), because values from one paper are not
independent. 'lab' and 'natural' values are summarised separately and never pooled.

Usage: python 10_master.py WORK OUTDIR
"""
import csv, gzip, json, math, re, sys, pathlib, random, statistics as st
from collections import defaultdict, Counter

LATENT = re.compile(r"laten(?:t|cy)(?:\s+period|\s+phase|\s+time)?[^.\d]{0,20}?(?:of|was|is|=|:|~|≈|about|approximately)?\s*"
                    r"(?:about|approximately|~|≈)?\s*(\d{1,4}(?:\.\d+)?)\s*(min|minutes?|h\b|hr|hours?)", re.I)
# a phage-like name token
PHAGE_TOKEN = re.compile(r"(?:vB_[A-Za-z0-9_]+|[ΦΦφϕΦ][A-Za-z0-9_.-]+|phi[A-Za-z0-9_.-]+|"
                         r"(?:phage|bacteriophage)\s+([A-Za-z0-9][A-Za-z0-9_.\-]{1,30}))")


def gmean(xs):
    return math.exp(sum(math.log(x) for x in xs) / len(xs)) if xs else float("nan")


def latent_min(sentence, cells):
    if cells:
        for k, v in cells.items():
            if re.search(r"laten", k, re.I):
                m = re.search(r"(\d{1,4}(?:\.\d+)?)", str(v))
                if m:
                    val = float(m.group(1))
                    return val * 60 if re.search(r"\bh(our)?\b", k, re.I) else val
    m = LATENT.search(sentence or "")
    if m:
        v = float(m.group(1))
        return round(v * 60, 1) if m.group(2).lower().startswith("h") else v
    return ""


def phage_name(row):
    """Best-effort phage name: the table row label, or a phage token near the mention."""
    if row.get("where") in ("table", "supplement table"):
        lab = re.sub(r"^\[.*?row '([^']*)'.*", r"\1", row["sentence"])
        lab = row["sentence"].split("row '", 1)[1].split("'", 1)[0] if "row '" in row["sentence"] else ""
        if lab and not re.fullmatch(r"[\d.\s±-]+", lab):
            return lab[:40]
    s = row.get("sentence") or ""
    STOP = {"titer", "titre", "particles", "progeny", "virions", "number", "yield", "cell", "cells", "each",
            "concentration", "density", "preparation", "suspension", "stock", "lysate", "sample", "infection",
            "therapy", "cocktail", "genome", "dna", "rna", "the", "this", "that", "one", "was", "is"}
    for m in PHAGE_TOKEN.finditer(s):
        name = (m.group(1) or m.group(0)).strip()
        if name.lower() not in STOP and not name.lower().startswith("phage"):
            return name[:40]
    return ""


def stats(values):
    xs = sorted(values)
    n = len(xs)
    q = lambda p: xs[min(n - 1, int(p * n))]
    return {"n_values": n, "min": xs[0], "max": xs[-1], "median": round(st.median(xs), 1),
            "geometric_mean": round(gmean(xs), 1), "mean": round(st.mean(xs), 1),
            "p5": q(0.05), "p25": q(0.25), "p75": q(0.75), "p95": q(0.95)}


def boot_median_ci(paper_groups, n=2000, seed=1):
    if len(paper_groups) < 5:
        return ["", ""]
    rnd = random.Random(seed)
    g = list(paper_groups)
    out = []
    for _ in range(n):
        pick = [g[rnd.randrange(len(g))] for _ in g]
        xs = [st.median(v) for v in pick]
        out.append(st.median(xs))
    out.sort()
    return [round(out[int(0.025 * n)], 1), round(out[int(0.975 * n) - 1], 1)]


def summarise(rows):
    """rows: included value dicts with 'value' (float), 'pmcid'. Per-value stats + per-paper median CI + extremes."""
    xs = [r["value"] for r in rows]
    by_paper = defaultdict(list)
    for r in rows:
        by_paper[r["pmcid"]].append(r["value"])
    d = stats(xs)
    d["n_papers"] = len(by_paper)
    d["median_per_paper"] = round(st.median([st.median(v) for v in by_paper.values()]), 1)
    d["median_ci95"] = boot_median_ci(list(by_paper.values()))
    hi = max(rows, key=lambda r: r["value"])
    lo = min(rows, key=lambda r: r["value"])
    d["highest"] = {"value": hi["value"], "phage": hi.get("phage_name", ""), "doi": hi.get("doi"), "pmcid": hi["pmcid"]}
    d["lowest"] = {"value": lo["value"], "phage": lo.get("phage_name", ""), "doi": lo.get("doi"), "pmcid": lo["pmcid"]}
    return d


def grouped(rows, keyfn, min_values=5):
    g = defaultdict(list)
    for r in rows:
        k = keyfn(r)
        if k:
            g[k].append(r)
    return {k: summarise(v) for k, v in sorted(g.items()) if len(v) >= min_values}


MORPH = [("myo", "myovirus"), ("sipho", "siphovirus"), ("podo", "podovirus"), ("micro", "microvirus (ssDNA)"),
         ("levi", "levivirus (ssRNA)"), ("ino", "inovirus (filamentous)"), ("tecti", "tectivirus")]


def morph_norm(x):
    """Collapse spelling variants (siphoviridae / siphovirus / siphophage / typos) to one morphotype."""
    x = (x or "").lower()
    for key, name in MORPH:
        if key in x:
            return name
    return ""


def main(work, outdir):
    out = pathlib.Path(outdir)
    (out).mkdir(parents=True, exist_ok=True)
    all_rows = list(csv.DictReader(open(work / "out" / "burst_sizes_all.csv")))
    tax = json.loads((work / "taxonomy.json").read_text())
    pm = {m["pmcid"]: m for m in json.loads((work / "paper_meta.json").read_text())}

    # all values -> gz (every data point, included or not)
    with gzip.open(out / "burst_sizes_all.csv.gz", "wt", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(all_rows[0]))
        w.writeheader(); w.writerows(all_rows)

    inc = [r for r in all_rows if r["include"] == "1"]
    for r in inc:
        r["value"] = float(r["value"])
        m = pm.get(r["pmcid"], {})
        t = tax.get(r["host_genus"], {})
        r["phage_name"] = phage_name(r)
        r["latent_period_min"] = latent_min(r["sentence"], None)
        r["host_family"] = t.get("family", "")
        r["host_order"] = t.get("order", "")
        r["host_class"] = t.get("class", "")
        r["host_phylum"] = t.get("phylum", "")
        r["gram_stain"] = t.get("gram", "")
        r["phage_family"] = m.get("phage_family", "")
        r["morphotype"] = morph_norm(m.get("morphotype", ""))
        r["lifestyle"] = m.get("lifestyle", "")
        r["environment"] = m.get("environment", "")
        r["country"] = m.get("country", "")
        r["genome_kb"] = m.get("genome_kb", "")
        r["moi"] = m.get("moi", "")
        r["temperature_c"] = m.get("temperature_c", "")
        r["medium"] = m.get("medium", "")
        # Resolvable primary-source links for every value
        r["pmc_url"] = f"https://www.ncbi.nlm.nih.gov/pmc/articles/{r['pmcid']}/" if r.get("pmcid") else ""
        r["pubmed_url"] = f"https://pubmed.ncbi.nlm.nih.gov/{r['pmid']}/" if r.get("pmid") else ""
        r["doi_url"] = f"https://doi.org/{r['doi']}" if r.get("doi") else ""

    cols = ["value", "sd", "source", "phage_name", "host_genus", "host_species", "host_family", "host_order",
            "host_class", "host_phylum", "gram_stain", "latent_period_min", "phage_family", "morphotype",
            "lifestyle", "environment", "genome_kb", "moi", "temperature_c", "medium", "country",
            "origin", "where", "source_file", "supplement_label", "matched_text", "section",
            "pmcid", "pmid", "doi", "pmc_url", "pubmed_url", "doi_url", "year", "journal", "title", "sentence"]
    with open(out / "master_burst_sizes.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(sorted(inc, key=lambda r: (r["source"], r["host_phylum"], r["host_family"], r["host_genus"], -r["value"])))

    lab = [r for r in inc if r["source"] == "lab"]
    nat = [r for r in inc if r["source"] == "natural"]
    analytics = {
        "overall": summarise(inc),
        "by_source": {k: summarise([r for r in inc if r["source"] == k]) for k in ("lab", "natural", "unclear") if any(r["source"] == k for r in inc)},
        "lab_by_phylum": grouped(lab, lambda r: r["host_phylum"]),
        "lab_by_class": grouped(lab, lambda r: r["host_class"]),
        "lab_by_order": grouped(lab, lambda r: r["host_order"]),
        "lab_by_family": grouped(lab, lambda r: r["host_family"]),
        "lab_by_genus": grouped(lab, lambda r: r["host_genus"]),
        "lab_by_species": grouped(lab, lambda r: r["host_species"]),
        "lab_by_gram": grouped(lab, lambda r: r["gram_stain"]),
        "lab_by_phage_family": grouped(lab, lambda r: r["phage_family"]),
        "lab_by_morphotype": grouped(lab, lambda r: r["morphotype"]),
        "lab_by_lifestyle": grouped(lab, lambda r: r["lifestyle"]),
        "natural_by_environment": grouped(nat, lambda r: r["environment"], min_values=3),
        "natural_by_phylum": grouped(nat, lambda r: r["host_phylum"], min_values=3),
        "lab_by_year_bin": grouped(lab, lambda r: ("before 2015" if (r["year"] or "0") < "2015" else "2015-2019" if r["year"] < "2020" else "2020-2022" if r["year"] < "2023" else "2023 onward")),
    }
    (out / "analytics.json").write_text(json.dumps(analytics, indent=1))

    # flatten to one row per group
    flat = []
    for dim, groups in analytics.items():
        if dim in ("overall", "by_source"):
            items = {dim: groups} if dim == "overall" else groups
        else:
            items = groups
        for name, d in items.items():
            flat.append({"dimension": dim, "group": name, **{k: v for k, v in d.items() if k not in ("highest", "lowest", "median_ci95")},
                         "median_ci95_low": d["median_ci95"][0], "median_ci95_high": d["median_ci95"][1],
                         "highest_value": d["highest"]["value"], "highest_phage": d["highest"]["phage"], "highest_doi": d["highest"]["doi"],
                         "lowest_value": d["lowest"]["value"], "lowest_phage": d["lowest"]["phage"], "lowest_doi": d["lowest"]["doi"]})
    with open(out / "analytics_by_group.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(flat[0]))
        w.writeheader(); w.writerows(flat)

    print("included values:", len(inc), "lab:", len(lab), "natural:", len(nat))
    print("overall:", json.dumps(analytics["overall"], default=str)[:400])
    print("lab families:", len(analytics["lab_by_family"]), "lab genera:", len(analytics["lab_by_genus"]), "lab species:", len(analytics["lab_by_species"]))


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]), sys.argv[2])
