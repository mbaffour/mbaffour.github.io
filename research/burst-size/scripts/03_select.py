"""Apply the inclusion rules to the extracted values and write the citable table.

Rules (fixed before any summary statistic was computed):
  paper   research article / brief report / report (no reviews, corrections);
          'phage' in its title or abstract (drops algal and animal viruses).
  context sentence is in the abstract, results, a figure/table caption, a table, or an
          unlabelled section - not the introduction, methods or discussion, where values are
          usually quoted from other work; no bibliography cross-reference in the sentence;
          no modelling / assumed-parameter wording; no wording that compares with other
          published phages ("previously reported", "than that of", "et al").
  value   a single number (ranges and '>'/'<' bounds are kept in the table but not used);
          1 <= value <= 20,000 (larger values are listed as implausible, see README);
          a bare four-digit 1900-2030 with no unit is treated as a year.
  dedupe  the same number repeated in one paper (abstract and results) counts once.
Assay type: 'one-step' if the paper describes a one-step (single-step) growth experiment,
'in situ' if it describes counting viruses in visibly infected cells and no one-step
experiment, otherwise 'unclear'.

Usage: python 03_select.py WORK_DIR OUT_DIR
Writes OUT_DIR/burst_sizes_all.csv (every extracted value, with include flag and reason).
"""
import csv, json, sys, pathlib

KEEP_TYPES = {"research-article", "brief-report", "report", "case-report", "rapid-communication", "article"}
BAD_SECTIONS = {"discussion", "introduction", "method", "material", "conclusion"}


def reason(r):
    if r["article_type"] not in KEEP_TYPES:
        return f"article type {r['article_type']}"
    if not r["phage_in_title_abstract"]:
        return "no 'phage' in title or abstract"
    if r["section"] in BAD_SECTIONS:
        return f"in {r['section']} section"
    if r["cites"]:
        return "sentence cites other work"
    if r["model"]:
        return "modelling or assumed value"
    if r["compare"]:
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


def main(work, out):
    meta = {p["pmcid"]: p for p in json.loads((work / "papers.json").read_text())["papers"]}
    vals = json.loads((work / "values_raw.json").read_text())
    rows, seen = [], set()
    for r in vals:
        why = reason(r)
        key = (r["pmcid"], r["value"])
        if not why and key in seen:
            why = "repeat of the same value in the same paper"
        if not why:
            seen.add(key)
        p = meta[r["pmcid"]]
        assay = "one-step" if r["one_step"] else ("in situ" if r["in_situ"] else "unclear")
        rows.append({
            "include": int(not why), "exclusion_reason": why, "assay": assay,
            "value": r["value"], "sd": r["sd"], "range_low": r["lo"], "range_high": r["hi"],
            "matched_text": r["match"], "section": r["section"], "where": r["where"],
            "sentence": r["sentence"], "pmcid": r["pmcid"], "pmid": p.get("pmid"), "doi": p.get("doi"),
            "year": p.get("pubYear"), "journal": p.get("journal"), "title": p.get("title"),
            "authors": p.get("authorString"), "extraction": r["how"],
        })
    out.mkdir(parents=True, exist_ok=True)
    with open(out / "burst_sizes_all.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    inc = [r for r in rows if r["include"]]
    print(len(rows), "rows;", len(inc), "included from", len({r["pmcid"] for r in inc}), "papers")
    from collections import Counter
    print(Counter(r["exclusion_reason"] for r in rows).most_common())
    print(Counter(r["assay"] for r in inc))


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
