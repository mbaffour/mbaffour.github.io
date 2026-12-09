"""Merge main-text and supplement burst-size values and apply the inclusion rules.

Reads the main-text values (02_extract.py), the supplement values (07_supp_extract.py) and the
per-paper metadata (08_metadata.py). Writes one row per extracted value with an include flag,
the reason for any exclusion, the data source (lab vs natural), and the host genus, so every
data point is traceable and the statistics can be recomputed.

Inclusion rules (fixed before any summary statistic was computed):
  paper   research article / brief report / report (no reviews, corrections, editorials);
          'phage' in its title or abstract (drops algal and purely animal-virus papers).
  context abstract, results, a figure/table caption, a table, or a supplement - not the
          introduction, methods or discussion of the main text, where values are usually quoted
          from other work; no reference citation in the sentence; no modelling / assumed-value
          wording; no comparison with other published phages ("previously reported", "than that
          of", "et al").
  value   a single number (ranges and '>'/'<' bounds are kept but not counted);
          1 <= value <= 20,000 (larger values listed as implausible); a bare 1900-2030 with no
          unit is treated as a year.
  dedupe  the same number repeated in one paper (e.g. abstract, results and a supplement table)
          is counted once; the main-text instance is kept.
Source per value: the paper's data source from 08_metadata (lab = one-step growth experiment;
natural = in situ count in visibly infected cells / viral production; both -> split by the
value's own wording; unclear).

Usage: python 03_select.py WORK OUT_DIR
Writes OUT_DIR/burst_sizes_all.csv
"""
import csv, json, re, sys, pathlib
from collections import Counter

KEEP_TYPES = {"research-article", "brief-report", "report", "case-report", "rapid-communication", "article", "data-paper"}
BAD_SECTIONS = {"discussion", "introduction", "method", "material", "conclusion"}
INSITU_WORDS = re.compile(r"visibly infected|frequency of (?:visibly )?infected|\bfvic\b|\bfic\b|viral production|virus production|"
                          r"in situ|transmission electron|virus-like particles (?:per|within|inside)|mature (?:phages|viruses) (?:per|within|inside)", re.I)


def reason(r, pm):
    at = r.get("article_type") or (pm.get("article_type") if pm else None)
    pita = r.get("phage_in_title_abstract")
    if pita is None and pm is not None:
        pita = pm.get("phage_in_title_abstract")
    if at not in KEEP_TYPES:
        return f"article type {at}"
    if not pita:
        return "no 'phage' in title or abstract"
    if r["section"] in BAD_SECTIONS:
        return f"in {r['section']} section"
    if r.get("cites"):
        return "sentence cites other work"
    if r.get("model"):
        return "modelling or assumed value"
    if r.get("compare"):
        return "sentence compares with other published phages"
    if r["value"] is None:
        return "range, not a single value"
    if r.get("bound"):
        return "bound ('>' or '<'), not a value"
    v = r["value"]
    if r["how"] == "verb" and 1900 <= v <= 2030 and v == int(v):
        return "looks like a year"
    if v < 1:
        return "below 1"
    if v > 20000:
        return "above 20,000 (implausible)"
    return ""


def source_of(r, pm):
    src = pm.get("source", "unclear") if pm else "unclear"
    if src == "both":
        ctx = (r.get("sentence") or "") + " " + (r.get("supplement_label") or "")
        return "natural" if INSITU_WORDS.search(ctx) else "lab"
    return src


def main(work, out):
    papers = {p["pmcid"]: p for p in json.loads((work / "papers.json").read_text())["papers"]}
    pm = {m["pmcid"]: m for m in json.loads((work / "paper_meta.json").read_text())}
    main_vals = json.loads((work / "values_raw.json").read_text())
    supp_vals = json.loads((work / "values_supp.json").read_text()) if (work / "values_supp.json").exists() else []
    for v in main_vals:
        v["origin"] = "main text"
    for v in supp_vals:
        v["origin"] = "supplement"
    vals = main_vals + supp_vals  # main first, so a duplicated value keeps its main-text instance

    rows, seen = [], set()
    for r in vals:
        m = pm.get(r["pmcid"])
        p = papers.get(r["pmcid"], {})
        why = reason(r, m)
        key = (r["pmcid"], r["value"])
        if not why and r["value"] is not None and key in seen:
            why = "repeat of the same value in the same paper"
        if not why and r["value"] is not None:
            seen.add(key)
        src = source_of(r, m)
        rows.append({
            "include": int(not why), "exclusion_reason": why, "source": src,
            "value": r["value"], "sd": r["sd"], "range_low": r["lo"], "range_high": r["hi"],
            "origin": r["origin"], "source_file": r.get("source_file", ""), "supplement_label": r.get("supplement_label", ""),
            "matched_text": r["match"], "section": r["section"], "where": r["where"],
            "extraction": r["how"], "sentence": r["sentence"],
            "host_genus": (m or {}).get("host_genus", ""), "host_species": (m or {}).get("host_species", ""),
            "pmcid": r["pmcid"], "pmid": p.get("pmid"), "doi": p.get("doi"), "year": p.get("pubYear"),
            "journal": p.get("journal"), "title": p.get("title"), "authors": p.get("authorString"),
        })
    out.mkdir(parents=True, exist_ok=True)
    with open(out / "burst_sizes_all.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    inc = [r for r in rows if r["include"]]
    print(len(rows), "rows;", len(inc), "included from", len({r["pmcid"] for r in inc}), "papers")
    print("by origin (included):", Counter(r["origin"] for r in inc))
    print("by source (included):", Counter(r["source"] for r in inc))
    print("top exclusions:", Counter(r["exclusion_reason"] for r in rows if not r["include"]).most_common(6))


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
