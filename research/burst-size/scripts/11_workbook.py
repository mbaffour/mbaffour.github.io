"""Assemble the master Excel workbook from the compiled data.

Sheets:
  Read me            what each sheet and column means, and the caveats
  Summary            headline statistics overall and for lab vs natural
  Burst sizes        one row per included value, with full metadata and host taxonomy (master sheet)
  Papers             one row per contributing paper, with its values summarised and its metadata
  By host taxon      median / range / etc. by phylum, class, order, family, genus, species (lab)
  By phage           by phage family, morphotype and lifestyle (lab)
  Lab vs natural     the two data sources side by side, with the highest and lowest value in each
  Literature anchors classic reference values, read from the sources
  Validation         the hand-checked random sample
  Excluded summary   how many values were excluded and why (full list in burst_sizes_all.csv.gz)

Usage: python 11_workbook.py OUTDIR   (reads the CSV/JSON that 10_master.py and friends wrote)
Writes OUTDIR/burst_size_master.xlsx
"""
import csv, json, sys, pathlib
from collections import defaultdict, Counter
import statistics as st
import openpyxl
from openpyxl.styles import Font, Alignment, PatternFill
from openpyxl.utils import get_column_letter

HEAD = Font(bold=True, color="FFFFFF")
HFILL = PatternFill("solid", fgColor="4A6F96")
TITLE = Font(bold=True, size=13)


def sheet(wb, name, rows, cols=None, widths=None, wrap_last=False):
    ws = wb.create_sheet(name[:31])
    if not rows:
        ws["A1"] = "(no rows)"
        return ws
    cols = cols or list(rows[0].keys())
    for j, c in enumerate(cols, 1):
        cell = ws.cell(1, j, c)
        cell.font = HEAD
        cell.fill = HFILL
    for i, r in enumerate(rows, 2):
        for j, c in enumerate(cols, 1):
            v = r.get(c, "")
            if isinstance(v, (list, dict)):
                v = json.dumps(v)
            ws.cell(i, j, v)
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(cols))}{len(rows) + 1}"
    for j, c in enumerate(cols, 1):
        w = widths.get(c, None) if widths else None
        if not w:
            vals = [len(str(r.get(c, ""))) for r in rows[:400]] + [len(c)]
            w = min(60, max(9, max(vals) + 2))
        ws.column_dimensions[get_column_letter(j)].width = w
    if wrap_last:
        last = get_column_letter(len(cols))
        for i in range(2, len(rows) + 2):
            ws[f"{last}{i}"].alignment = Alignment(wrap_text=False)
    return ws


def textsheet(wb, name, lines):
    ws = wb.create_sheet(name[:31])
    for i, (style, t) in enumerate(lines, 1):
        c = ws.cell(i, 1, t)
        if style == "h":
            c.font = TITLE
        elif style == "b":
            c.font = Font(bold=True)
    ws.column_dimensions["A"].width = 118
    for i in range(1, len(lines) + 1):
        ws.cell(i, 1).alignment = Alignment(wrap_text=True, vertical="top")
    return ws


def g(d, *path, default=""):
    for p in path:
        d = d.get(p, {}) if isinstance(d, dict) else {}
    return d if d != {} else default


def main(outdir):
    out = pathlib.Path(outdir)
    master = list(csv.DictReader(open(out / "master_burst_sizes.csv")))
    analytics = json.loads((out / "analytics.json").read_text())
    groups = list(csv.DictReader(open(out / "analytics_by_group.csv")))
    pm = {m["pmcid"]: m for m in json.loads((out / "paper_meta.json").read_text())} if (out / "paper_meta.json").exists() else {}
    anchors = list(csv.DictReader(open(out / "literature_anchors.csv"))) if (out / "literature_anchors.csv").exists() else []
    valid = list(csv.DictReader(open(out / "validation_sample.csv"))) if (out / "validation_sample.csv").exists() else []
    excl = Counter()
    import gzip
    with gzip.open(out / "burst_sizes_all.csv.gz", "rt") as f:
        for r in csv.DictReader(f):
            if r["include"] != "1":
                excl[r["exclusion_reason"]] += 1

    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    ov, lab, nat = analytics["overall"], g(analytics, "by_source", "lab"), g(analytics, "by_source", "natural")
    readme = [
        ("h", "Bacteriophage burst sizes — master compilation"),
        ("n", "Burst size = number of phage progeny released per infected cell. Compiled from open-access papers "
              "in Europe PMC (main text and supplementary files) plus a second search for in situ / environmental "
              "studies. One row per reported value; every value keeps the exact sentence or table cell it came from, "
              "with the paper's DOI, so any number can be traced to its source."),
        ("b", f"Headline (lab one-step growth): median {g(lab,'median_per_paper') or ov.get('median')} progeny per "
              f"infected cell, geometric mean {lab.get('geometric_mean','')}, range {lab.get('min','')}–{lab.get('max','')}."),
        ("b", f"Natural / in situ: median {nat.get('median','')} (these are counts in visibly infected cells; "
              f"they are 3–4x lower than lab values and are summarised separately, never pooled with lab values)."),
        ("n", ""),
        ("b", "Sheets"),
        ("n", "Summary — key statistics overall and for lab vs natural."),
        ("n", "Burst sizes — the master sheet: one row per included value with full metadata and host taxonomy."),
        ("n", "Papers — one row per contributing paper: its values summarised plus host, taxonomy, phage family, conditions, country."),
        ("n", "By host taxon — median, geometric mean, min, max, percentiles and a 95% interval by phylum/class/order/family/genus/species (lab values)."),
        ("n", "By phage — the same, grouped by phage family, morphotype and lifestyle (lab values)."),
        ("n", "Lab vs natural — the two sources side by side with the single highest and lowest value in each."),
        ("n", "Literature anchors — classic reference values read directly from the sources (De Paepe & Taddei 2006; Wommack & Colwell 2000; Parada et al. 2006)."),
        ("n", "Validation — a random sample of extracted values checked by hand against the papers."),
        ("n", "Excluded summary — how many candidate values were excluded and why."),
        ("n", ""),
        ("b", "How to read a burst size for one bacterial family/genus"),
        ("n", "Use the 'By host taxon' sheet: filter the 'dimension' column to lab_by_family (or lab_by_genus/species) and read the row for your taxon. "
              "'median_per_paper' with 'median_ci95_low/high' is the best single figure; 'geometric_mean' is a robust average; 'min'/'max' are the extremes."),
        ("n", ""),
        ("b", "Caveats"),
        ("n", "Lab one-step growth values use fast-growing hosts in rich medium and run higher than burst sizes in nature. "
              "Methods differ between labs. Values are as published, including a few implausibly large ones (listed, not used). "
              "Host genus is read from the paper; phage name and latent period per value are best-effort text extraction. "
              "Extraction precision was checked (see Validation); recall (values missed) was not measured. "
              "Open-access papers only. Compiled from Europe PMC; see the repository README for the exact queries and date."),
    ]
    textsheet(wb, "Read me", readme)

    def line(label, d):
        return {"group": label, "n values": d.get("n_values"), "n papers": d.get("n_papers"),
                "median (per paper)": d.get("median_per_paper", d.get("median")), "median 95% CI": d.get("median_ci95"),
                "geometric mean": d.get("geometric_mean"), "mean": d.get("mean"),
                "min": d.get("min"), "p5": d.get("p5"), "p25": d.get("p25"), "p75": d.get("p75"), "p95": d.get("p95"),
                "max": d.get("max")}
    summ = [line("All included values", ov)]
    for k in ("lab", "natural", "unclear"):
        if k in analytics["by_source"]:
            summ.append(line(f"source: {k}", analytics["by_source"][k]))
    sheet(wb, "Summary", summ)

    mcols = ["value", "sd", "source", "phage_name", "host_genus", "host_species", "host_family", "host_order",
             "host_class", "host_phylum", "gram_stain", "latent_period_min", "phage_family", "morphotype",
             "lifestyle", "environment", "genome_kb", "moi", "temperature_c", "medium", "country",
             "origin", "where", "source_file", "matched_text", "pmcid", "pmid", "doi",
             "pmc_url", "doi_url", "year", "journal", "title"]
    sheet(wb, "Burst sizes", master, mcols, widths={"title": 55, "matched_text": 24, "source_file": 26, "journal": 28, "pmc_url": 42, "doi_url": 30})

    # Papers sheet
    bypaper = defaultdict(list)
    for r in master:
        bypaper[r["pmcid"]].append(float(r["value"]))
    prows = []
    for pid, vals in bypaper.items():
        m = pm.get(pid, {})
        r0 = next(r for r in master if r["pmcid"] == pid)
        prows.append({"pmcid": pid, "doi": r0["doi"], "year": r0["year"], "journal": r0["journal"],
                      "n_values": len(vals), "median": round(st.median(vals), 1), "min": min(vals), "max": max(vals),
                      "source": r0["source"], "host_genus": r0["host_genus"], "host_species": r0["host_species"],
                      "host_family": r0["host_family"], "host_phylum": r0["host_phylum"], "gram_stain": r0["gram_stain"],
                      "phage_family": m.get("phage_family", ""), "morphotype": m.get("morphotype", ""),
                      "lifestyle": m.get("lifestyle", ""), "environment": m.get("environment", ""),
                      "genome_kb": m.get("genome_kb", ""), "country": m.get("country", ""), "title": r0["title"]})
    prows.sort(key=lambda r: (-r["n_values"], r["pmcid"]))
    sheet(wb, "Papers", prows, widths={"title": 60, "journal": 28})

    taxdims = {"lab_by_phylum", "lab_by_class", "lab_by_order", "lab_by_family", "lab_by_genus", "lab_by_species",
               "lab_by_gram", "natural_by_phylum"}
    gcols = ["dimension", "group", "n_values", "n_papers", "median_per_paper", "median_ci95_low", "median_ci95_high",
             "geometric_mean", "mean", "min", "p5", "p25", "p75", "p95", "max",
             "highest_value", "highest_phage", "highest_doi", "lowest_value", "lowest_phage", "lowest_doi"]
    sheet(wb, "By host taxon", [r for r in groups if r["dimension"] in taxdims], gcols)
    sheet(wb, "By phage", [r for r in groups if r["dimension"] in ("lab_by_phage_family", "lab_by_morphotype", "lab_by_lifestyle")], gcols)

    lvn = []
    for k in ("lab", "natural", "unclear"):
        d = analytics["by_source"].get(k)
        if d:
            lvn.append({"source": k, **{c: d.get(c) for c in ("n_values", "n_papers", "median_per_paper", "geometric_mean", "mean", "min", "max", "p5", "p95")},
                        "median_ci95": d.get("median_ci95"),
                        "highest": f"{d['highest']['value']} ({d['highest']['phage']}, {d['highest']['doi']})",
                        "lowest": f"{d['lowest']['value']} ({d['lowest']['phage']}, {d['lowest']['doi']})"})
    for row in [r for r in groups if r["dimension"] == "natural_by_environment"]:
        lvn.append({"source": "natural: " + row["group"], "n_values": row["n_values"], "n_papers": row["n_papers"],
                    "median_per_paper": row["median_per_paper"], "geometric_mean": row["geometric_mean"],
                    "min": row["min"], "max": row["max"]})
    sheet(wb, "Lab vs natural", lvn)

    if anchors:
        sheet(wb, "Literature anchors", anchors, widths={"source": 48, "note": 46})
    if valid:
        sheet(wb, "Validation", valid, widths={"sentence": 70, "note": 40})
    sheet(wb, "Excluded summary", [{"exclusion_reason": k, "n_values": v} for k, v in excl.most_common()])

    wb.save(out / "burst_size_master.xlsx")
    print("wrote", out / "burst_size_master.xlsx", "sheets:", wb.sheetnames)


if __name__ == "__main__":
    main(sys.argv[1])
