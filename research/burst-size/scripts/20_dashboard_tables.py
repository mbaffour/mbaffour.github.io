"""Fill the data-driven regions of dashboard.html so its tables can't drift from the data.

Each region is delimited in the HTML by  <!--BEGIN:name--> ... <!--END:name-->  and is
replaced wholesale on every run (idempotent). Everything else in the page is left alone.

Reads : data/family_analytics.json      (16_family_analysis.py)
        data/genomic_family_summary.json, data/genomic_family_by_row.csv  (22_genomic_family.py)
        data/master_burst_sizes.csv     (headline recomputation, host Gram stain)
        data/validation_sample.csv      (hand-validation verdicts)
        data/ground_truth_review.csv    (17_review_sheet.py)
        ../burst-size-independent-audit/results.json  (independent audit)
Writes: dashboard.html (in place)

Usage (from research/burst-size):  python 20_dashboard_tables.py dashboard.html
"""
import csv, json, math, re, sys
from collections import Counter, defaultdict
import numpy as np

PAGE = sys.argv[1] if len(sys.argv) > 1 else "dashboard.html"
A = json.load(open("data/family_analytics.json"))
G = json.load(open("data/genomic_family_summary.json"))
GR = list(csv.DictReader(open("data/genomic_family_by_row.csv")))
AUD = json.load(open("../burst-size-independent-audit/results.json"))
MINP = 5

def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

def f0(x):
    """display number as a whole number, formatted exactly like the heatmap labels (19_family_figure.py
    uses .0f), so every table value matches its figure cell. Unrounded values are in the CSVs."""
    return f"{x:,.0f}"

# ---------------------------------------------------------------- headline, recomputed
rows = list(csv.DictReader(open("data/master_burst_sizes.csv")))
lab = [r for r in rows if r["source"] == "lab"]
byp = defaultdict(list)
for r in lab:
    byp[r["pmcid"]].append(float(r["value"]))
pm = np.array([np.median(v) for v in byp.values()])
rng = np.random.default_rng(20261210)                       # same method as 13_figures.boot_ci
boot = np.median(rng.choice(pm, size=(2000, len(pm)), replace=True), axis=1)
ci = np.percentile(boot, [2.5, 97.5])
ours = {
    "papers": len(pm), "rows": len(lab), "median": float(np.median(pm)),
    "ci": (float(ci[0]), float(ci[1])), "iqr": tuple(np.percentile(pm, [25, 75])),
    "geomean": math.exp(np.log(pm).mean()), "mean": float(pm.mean()),
    "rowmed": float(np.median([float(r["value"]) for r in lab])),
}
val = Counter(r["verdict"] for r in csv.DictReader(open("data/validation_sample.csv")))
gram = defaultdict(Counter)
for r in lab:
    if r["host_family"] and r["gram_stain"]:
        gram[r["host_family"]][r["gram_stain"]] += 1

# ---------------------------------------------------------------- family helpers
def grid(key):
    g = defaultdict(dict)
    for c in A[key]:
        g[c["host_family"]][c["phage_group"]] = c
    return g

def spread(g, minp=MINP):
    byh, byf = defaultdict(dict), defaultdict(dict)
    for h, d in g.items():
        for p, c in d.items():
            if c["n_papers"] >= minp:
                byh[h][p] = c["median_burst"]; byf[p][h] = c["median_burst"]
    return ({h: d for h, d in byh.items() if len(d) >= 2},
            {p: d for p, d in byf.items() if len(d) >= 2})

def span(d):
    lo, hi = min(d, key=d.get), max(d, key=d.get)
    return lo, d[lo], hi, d[hi], d[hi] / d[lo]

GV, GM = grid("crosstab_host_x_viral"), grid("crosstab_host_x_morphotype")
hfv, pfv = spread(GV)
hfm, _ = spread(GM)
S = A["summary"]
rev = list(csv.DictReader(open("data/ground_truth_review.csv")))
comp, ok = G["label_comparable_rows"], G["label_exact_or_consistent"]
LA = G["label_agreement"]

B = {}

# ---- caveat note
B["fam-caveat"] = f"""<h3>How viral family was assigned &mdash; read before using these numbers</h3>
        <ul>
          <li><b>From the phage's own genome.</b> Every GenBank/ENA/DDBJ accession in each paper's full text was looked
            up in NCBI, whose taxonomy follows the ICTV (release MSL41). The paper's own deposited genome was told
            apart from reference genomes by its sentence (&ldquo;deposited under accession&hellip;&rdquo; vs
            &ldquo;closest to&hellip;&rdquo;) and matched to the phage by name. <b>{S['viral_family_from_genome_rows']:,} lab
            values from {S['viral_family_from_genome_papers']} papers</b> get their family this way.</li>
          <li><b>Otherwise, the authors' family.</b> {S['viral_family_from_label_rows']} values from
            {S['viral_family_from_label_papers']} papers use the family the paper names, if it is still a current ICTV
            family. Those families are defined by genome comparison too, but these are not checked per phage here.</li>
          <li><b>Morphology labels are not families.</b> {S['phage_family_abolished_morph']:,} values carry only
            <em>Myo-/Sipho-/Podoviridae</em>, which the ICTV abolished in 2022 (tail shape, not relatedness).
            <b>{G['morphology_rows_gaining_family']} of them now get a real family from their genome.</b></li>
          <li><b>Not every genome has a family yet.</b> {G['rows_genome_unclassified']} linked genomes are in class
            <em>Caudoviricetes</em> with no family assigned by ICTV, so they stay out of the family tables.</li>
          <li><b>Host family is solid.</b> It comes from NCBI Taxonomy of the stated host genus (all 79 genera
            resolve).</li>
        </ul>"""

# ---- labels vs genomes
conf, seen = [], set()
for d in GR:
    if d["label_agreement"] == "conflict" and (d["pmcid"], d["accession"]) not in seen:
        seen.add((d["pmcid"], d["accession"]))
        conf.append(d)
B["fam-genome"] = (
    f"""<p class="cap" style="margin-top:0">Where a value had both a current-family label from the paper and a classified
          genome ({comp} values), they agree for <b>{ok} ({100 * ok / comp:.0f}%)</b>: {LA.get('exact', 0)} exactly and
          {LA.get('consistent (label renamed or less specific)', 0)} once ICTV renames are applied (e.g.
          <em>Autographiviridae</em>, now an order, &rarr; the genome's <em>Autotranscriptaviridae</em>). The
          {len(conf)} phages that disagree:</p>
        <div class="scroll"><table class="stat"><thead><tr><th>Paper</th><th style="text-align:left">phage (NCBI organism)</th>
          <th style="text-align:left">paper's label</th><th style="text-align:left">genome family</th><th>accession</th></tr></thead><tbody>
"""
    + "\n".join(
        f"<tr><td class='lab'><a href='https://pmc.ncbi.nlm.nih.gov/articles/{esc(d['pmcid'])}/'>{esc(d['pmcid'])}</a></td>"
        f"<td class='rd'>{esc(d['ncbi_organism'])}</td><td class='rd'><em>{esc(d['paper_label'].capitalize())}</em></td>"
        f"<td class='rd'><em>{esc(d['genomic_family'])}</em></td>"
        f"<td class='num'><a href='https://www.ncbi.nlm.nih.gov/nuccore/{esc(d['accession'])}'>{esc(d['accession'])}</a></td></tr>"
        for d in conf)
    + "\n</tbody></table></div>")
B["solid-genome"] = (f"{S['viral_family_from_genome_rows']:,} values have their family from the phage's own GenBank "
                     f"genome via NCBI Taxonomy; the papers' own labels agree with it {ok}/{comp} times.")
B["need-genome"] = (f"{S['viral_family_from_label_rows']} values rest on the family the authors name, and "
                    f"{G['unassigned_reason'].get('no viral accession in text', 0)} values come from papers with no "
                    f"genome accession in the text at all. The {len(conf)} label conflicts are flagged in the review sheet.")

# ---- findings
fl = []
if "Enterobacteriaceae" in hfv:
    lo, lv, hi, hv, r = span(hfv["Enterobacteriaceae"])
    em = [c["median_burst"] for p, c in GM.get("Enterobacteriaceae", {}).items()
          if p in ("myovirus", "siphovirus", "podovirus") and c["n_papers"] >= MINP]
    fl.append(f"<li><b>Genomic families separate what tail shape lumps together.</b> On one host, Enterobacteriaceae, "
              f"viral families range from <b>{f0(lv)}</b> (<em>{lo}</em>) to <b>{f0(hv)}</b> (<em>{hi}</em>), "
              f"{r:.1f}&times;. The three morphotypes on the same host span only {f0(min(em))}&ndash;{f0(max(em))} "
              f"({max(em) / min(em):.1f}&times;).</li>")
pairs = []
for p in ("Straboviridae", "Drexlerviridae", "Autotranscriptaviridae", "Autoscriptoviridae"):
    if p in pfv:
        lo, lv, hi, hv, r = span(pfv[p])
        pairs.append(f"<em>{p}</em> runs <b>{f0(hv)}</b> on {hi} vs <b>{f0(lv)}</b> on {lo} ({r:.1f}&times;)")
if pairs:
    fl.append("<li><b>The same viral family still shifts with the host.</b> " + "; ".join(pairs) + ".</li>")
rr = sorted(span(d)[4] for d in hfv.values()); cr = sorted(span(d)[4] for d in pfv.values())
fl.append(f"<li><b>Both axes matter, and the data can't rank them yet.</b> With the host fixed, viral family moves the "
          f"median {rr[0]:.1f}&ndash;{rr[-1]:.1f}&times; ({len(rr)} hosts); with the viral family fixed, the host moves it "
          f"{cr[0]:.1f}&ndash;{cr[-1]:.1f}&times; ({len(cr)} families). Only cells with &ge;{MINP} papers are compared, "
          f"and there are few of them.</li>")
B["fam-findings"] = "\n          ".join(fl)

# ---- viral family table
def ci_cell(d):
    return (f"{f0(d['ci_low'])}&ndash;{f0(d['ci_high'])}" if d.get("ci_low") is not None
            else "<span title='fewer than 5 papers'>&mdash;</span>")
B["fam-viral"] = "\n".join(
    f"<tr><td class='lab'><em>{esc(d['group'])}</em></td><td>{d['n_papers']}</td><td>{d['n_papers_genome']}</td>"
    f"<td class='num hl'>{f0(d['median'])}</td><td class='num'>{ci_cell(d)}</td>"
    f"<td class='num'>{f0(d['p25'])}&ndash;{f0(d['p75'])}</td></tr>" for d in A["viral_family"])

# ---- same viral family on different hosts (cells with >= 2 papers; families with >= 2 such hosts)
byf = defaultdict(list)
for h, d in GV.items():
    for p, c in d.items():
        if c["n_papers"] >= 2:
            byf[p].append((h, c))
fam_rows = []
for p in sorted((p for p in byf if len(byf[p]) >= 2), key=lambda p: -sum(c["n_papers"] for _, c in byf[p])):
    hs = sorted(byf[p], key=lambda hc: -hc[1]["median_burst"])
    sp = hs[0][1]["median_burst"] / hs[-1][1]["median_burst"]
    for i, (h, c) in enumerate(hs):
        first = i == 0
        fam_rows.append(
            f"<tr{' class=grp' if first and fam_rows else ''}>"
            f"<td class='lab'>{'<em>' + esc(p) + '</em>' if first else ''}</td>"
            f"<td class='rd'>{esc(h)}</td><td>{c['n_papers']}</td>"
            f"<td class='num hl'>{f0(c['median_burst'])}</td>"
            f"<td class='num'>{f'{sp:.1f}&times;' if first else ''}</td></tr>")
B["fam-pairs"] = "\n".join(fam_rows)

# ---- host family table
def gram_of(h):
    g = gram[h].most_common(1)
    return {"negative": "&minus;", "positive": "+", "positive (acid-fast)": "+ <span class='sub'>acid-fast</span>"
            }.get(g[0][0], esc(g[0][0])) if g else ""
B["fam-host"] = "\n".join(
    f"<tr><td class='lab'>{esc(d['group'])}</td><td class='rd'>{gram_of(d['group'])}</td><td>{d['n_papers']}</td>"
    f"<td class='num hl'>{f0(d['median'])}</td><td class='num'>{ci_cell(d)}</td><td class='num'>{f0(d['geomean'])}</td>"
    f"<td class='num'>{f0(d['p25'])}&ndash;{f0(d['p75'])}</td></tr>" for d in A["host_family"])

# ---- audit reconciliation
P, R = AUD["lab_paper_weighted"], AUD["lab_row_weighted"]
acI = AUD["bootstrap"]["percentile_ci95"]
vl = AUD["validation_labels"]["by_verdict"]
def agree(a, b, tol=0.5):
    return "<td class='num pos'>&check;</td>" if abs(a - b) <= tol else "<td class='num neg'>differs</td>"
audit = [
    ("Papers / lab values", f"{ours['papers']:,} / {ours['rows']:,}", f"{P['n']:,} / {R['n']:,}",
     agree(ours["papers"] + ours["rows"], P["n"] + R["n"], 0)),
    ("Median of paper medians", f0(ours["median"]), f0(P["median"]), agree(ours["median"], P["median"])),
    ("95% paper-bootstrap interval", f"{ours['ci'][0]:.0f}&ndash;{ours['ci'][1]:.0f} <span class='sub'>2,000 draws, seed 20261210</span>",
     f"{f0(acI[0])}&ndash;{f0(acI[1])} <span class='sub'>10,000 draws, seed {AUD['bootstrap']['seed']}</span>",
     agree(ours["ci"][0] + ours["ci"][1], acI[0] + acI[1], 1)),
    ("Interquartile range", f"{f0(ours['iqr'][0])}&ndash;{f0(ours['iqr'][1])}", f"{f0(P['p25'])}&ndash;{f0(P['p75'])}",
     agree(sum(ours["iqr"]), P["p25"] + P["p75"])),
    ("Geometric mean", f"{ours['geomean']:.2f}", f"{P['geometric_mean']:.2f}", agree(ours["geomean"], P["geometric_mean"], 0.01)),
    ("Arithmetic mean", f"{ours['mean']:.2f}", f"{P['arithmetic_mean']:.2f}", agree(ours["mean"], P["arithmetic_mean"], 0.01)),
    ("Row-weighted median (each value once)", f0(ours["rowmed"]), f0(R["median"]), agree(ours["rowmed"], R["median"])),
    ("Hand-validation sample (104 values)", f"{val['correct']} correct / {val['error']} error / {val['questionable']} questionable",
     f"{vl['correct']} / {vl['error']} / {vl['questionable']} <span class='sub'>recounted, not re-scored</span>",
     agree(val["correct"], vl["correct"], 0)),
]
B["audit"] = "\n".join(f"<tr><td class='lab'>{a}</td><td class='num'>{b}</td><td class='num'>{c}</td>{d}</tr>"
                       for a, b, c, d in audit)

# ---- robustness (from the audit)
ps = AUD["provenance_sensitivity"]
lo_, hi_ = AUD["leave_one_paper_out_median_range"]
fx = lambda x: f"{x:g}"                                   # audit values exactly as published (e.g. 90.5)
rob = [("Drop any one paper", f"{fx(lo_)}&ndash;{fx(hi_)}", "the median never moves"),
       ("Main-text values only", fx(ps["main_text_only"]["distribution_of_paper_medians"]["median"]),
        f"{ps['main_text_only']['papers']:,} papers remain"),
       ("Drop abstract-only values", fx(ps["omit_abstract_rows"]["distribution_of_paper_medians"]["median"]),
        f"{ps['omit_abstract_rows']['papers_lost']} papers drop out; the same {ps['omit_abstract_rows']['papers']} "
        f"papers already had {fx(ps['omit_abstract_rows']['baseline_median_for_same_papers'])} before filtering")]
for s in AUD["missing_paper_scenarios"]:
    b = s["median_bounds"]
    rob.append((f"+{s['missing_as_share_of_observed']:.0%} hypothetical missing papers", f"{fx(b[0])}&ndash;{fx(b[1])}",
                "worst-case bounds, not a confidence interval"))
B["robust"] = "\n".join(f"<tr><td class='lab'>{a}</td><td class='num hl' style='white-space:nowrap'>{b}</td>"
                        f"<td class='rd'>{c}</td></tr>" for a, b, c in rob)

# ---- review sheet composition
cat = Counter(r["category"].split(":")[0] for r in rev)
nhost = len({r["category"] for r in rev if r["category"].startswith("host_family:")})
nvir = len({r["category"] for r in rev if r["category"].startswith("viral_family:")})
desc = {
    "anchor": ("Literature anchors", "classic phages (T4, T7, &lambda;, MS2&hellip;) and published in-situ means: does our record match the source?"),
    "extreme_high": ("Highest values", "is each a real burst size, or a titre / calculation artefact?"),
    "extreme_low": ("Lowest values", "real small bursts, or per-phage ratios and parse errors?"),
    "host_family": ("Host-family sample", f"4 random values from each of {nhost} host families: value + host correct?"),
    "viral_family": ("Viral-family sample", f"up to 3 values from each of {nvir} viral families, with the GenBank accession and NCBI link: is the family right for that phage?"),
    "label_conflict": ("Label vs genome conflicts", "the paper's family label disagrees with its own genome: confirm the genome is that phage's"),
}
B["review"] = "\n".join(f"<tr><td class='lab'>{desc[k][0]}</td><td>{cat[k]}</td><td class='rd'>{desc[k][1]}</td></tr>"
                        for k in ("anchor", "extreme_high", "extreme_low", "host_family", "viral_family", "label_conflict"))
B["review-n"] = B["review-n2"] = str(len(rev))

# ---------------------------------------------------------------- splice
html = open(PAGE, encoding="utf-8").read()
for name, frag in B.items():
    pat = re.compile(rf"(<!--BEGIN:{re.escape(name)}-->)(.*?)(<!--END:{re.escape(name)}-->)", re.S)
    if len(pat.findall(html)) != 1:
        sys.exit(f"region {name!r}: expected exactly one BEGIN/END pair in {PAGE}")
    html = pat.sub(lambda m: m.group(1) + frag + m.group(3), html)
open(PAGE, "w", encoding="utf-8").write(html)
print(f"filled {len(B)} regions in {PAGE}")
print(f"recomputed: median {ours['median']}, CI {ours['ci'][0]:.1f}-{ours['ci'][1]:.1f}, IQR {ours['iqr']}, "
      f"geomean {ours['geomean']:.2f}, mean {ours['mean']:.2f}, row median {ours['rowmed']}")
print(f"viral-family values {S['viral_family_rows']} from {S['viral_family_papers']} papers "
      f"({S['viral_family_from_genome_rows']} from genomes); labels agree {ok}/{comp}")
