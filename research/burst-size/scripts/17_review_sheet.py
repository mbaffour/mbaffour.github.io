"""Build a ground-truth review sheet for HUMAN verification, focused on the
families-vs-families angle, plus a short verification report.

Sampling (stratified, deduplicated; the paper is cited so a human can open it):
  * up to 4 values per host family (>=5 papers), spread across the family's papers
  * up to 3 values per viral family (genome-based: the phage's own GenBank genome family,
    else the authors' current-ICTV label; see 16_family_analysis.py)
  * every row whose old text label CONFLICTS with its genome family (22_genomic_family.py)
  * the 15 highest and 8 lowest values (extremes)
  * all classic literature anchors

Each row carries the burst sentence, resolvable links, the phage-family status
(current-ICTV / abolished-morph / none), whether the family name actually appears in
the captured sentence, the GenBank evidence for the viral family (accession, NCBI organism,
the paper's own sentence naming the accession, NCBI link), and EMPTY columns for a human
verdict. Host family comes from NCBI taxonomy (reliable). Viral family is checked against
the genome where one was linked; label-only families are the priority to check.

Usage: python 17_review_sheet.py data OUTDIR
"""
import csv, sys, random, math
from collections import defaultdict
random.seed(20261212)

DATA = sys.argv[1] if len(sys.argv) > 1 else "data"
OUT = sys.argv[2] if len(sys.argv) > 2 else "data"
ABOL = {"siphoviridae", "myoviridae", "podoviridae"}

R = list(csv.DictReader(open(f"{DATA}/master_burst_sizes.csv")))
for i, r in enumerate(R):
    r["_i"] = i
LAB = [r for r in R if r["source"] == "lab"]
GEN = {int(g["row_index"]): g for g in csv.DictReader(open(f"{DATA}/genomic_family_by_row.csv"))}
LMAP = {m["paper_label"].lower(): m["current_ictv_taxon"]
        for m in csv.DictReader(open(f"{DATA}/ictv_label_map.csv"))}

def gen(r):
    return GEN.get(r.get("_i", -1), {})

def viral_family(r):
    """same rule as 16_family_analysis.py: genome family, else current-ICTV family label"""
    g = gen(r).get("genomic_family", "")
    if g and g != "unclassified":
        return g, "genome"
    f = r["phage_family"].strip().lower()
    cur = LMAP.get(f, "") if f not in ABOL else ""
    return (cur, "paper label") if cur.endswith("viridae") else ("", "")

def fv(r):
    try: return float(r["value"])
    except: return None

def pf_status(r):
    f = r["phage_family"].strip().lower()
    if not f: return "none"
    if f in ABOL: return "abolished-morph"
    if f.endswith("viridae"): return "current-ICTV"
    return "other"

def fam_in_sentence(r):
    f = r["phage_family"].strip().lower()
    if not f: return ""
    stem = f.replace("viridae", "")
    hay = ((r["sentence"] or "") + " " + (r["matched_text"] or "")).lower()
    return "yes" if (f in hay or (len(stem) > 3 and stem in hay)) else "no"

_JUNK = set("had has have was were the and that this phage virus burst size cell control controls "
            "sample type family revealed showed demonstrated levels reflected counts with".split())
def clean_name(nm):
    nm = (nm or "").strip()
    if not nm: return ""
    low = nm.lower()
    if low in _JUNK: return ""
    if len(nm) == 1 and nm.isalpha(): return ""
    if nm.isalpha() and nm.islower(): return ""   # stray lowercase word, not a phage code
    return nm

picked = {}   # key -> (category, row)
def add(cat, r):
    key = (r["pmcid"], r["value"], r["phage_name"], r["host_species"])
    if key not in picked:
        picked[key] = (cat, r)

# 1) host-family stratified sample
byfam = defaultdict(lambda: defaultdict(list))
for r in LAB:
    hf = r["host_family"].strip()
    if hf and fv(r) is not None:
        byfam[hf][r["pmcid"]].append(r)
for hf, papers in byfam.items():
    if len(papers) < 5: continue
    paper_ids = list(papers)
    random.shuffle(paper_ids)
    for pid in paper_ids[:4]:
        add("host_family:" + hf, random.choice(papers[pid]))

# 2a) every old label that the genome contradicts -- a human should rule on each
for r in LAB:
    if gen(r).get("label_agreement") == "conflict":
        add("label_conflict", r)

# 2) viral-family stratified sample (genome-based family)
byvf = defaultdict(list)
for r in LAB:
    vf, _ = viral_family(r)
    if vf and fv(r) is not None:
        byvf[vf].append(r)
for fam in sorted(byvf):
    rs = byvf[fam]
    random.shuffle(rs)
    for r in rs[:3]:
        add("viral_family:" + fam, r)

# 3) extremes
with_v = sorted([r for r in R if fv(r) is not None], key=lambda r: -fv(r))
for r in with_v[:15]:
    add("extreme_high", r)
for r in with_v[-8:]:
    add("extreme_low", r)

# 4) anchors (from literature_anchors.csv) -- keep every row
try:
    for i, a in enumerate(csv.DictReader(open(f"{DATA}/literature_anchors.csv"))):
        picked[("ANCHOR", i)] = ("anchor", {
            "value": a.get("burst_size", ""), "phage_name": a.get("phage", ""),
            "host_genus": "", "host_species": a.get("system", ""), "host_family": "",
            "phage_family": "", "morphotype": "", "year": "",
            "section": a.get("how_checked", "reference"), "pmcid": "", "pmc_url": "",
            "doi_url": a.get("url", ""),
            "sentence": f"{a.get('source','')} -- {a.get('measure','')}"
                        + (f" [{a.get('note')}]" if a.get("note") else ""),
            "matched_text": a.get("burst_size", ""),
        })
except FileNotFoundError:
    pass

COLS = ["category", "burst_size", "phage_name", "host_species", "host_genus", "host_family",
        "phage_family", "phage_family_status", "family_name_in_sentence", "morphotype",
        "viral_family", "viral_family_source", "genbank_accession", "ncbi_organism",
        "genome_link_rule", "label_vs_genome", "genome_evidence_sentence", "ncbi_url",
        "year", "section", "pmc_url", "doi_url", "source_sentence",
        "VERDICT_value", "VERDICT_host_family", "VERDICT_viral_family", "NOTES"]

recs = sorted(picked.values(), key=lambda cr: (cr[0], -(fv(cr[1]) or 0)))
with open(f"{OUT}/ground_truth_review.csv", "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n"); w.writerow(COLS)
    for cat, r in recs:
        # clean stray-word names for extracted rows; keep anchor names (lambda, MS2…) as-is
        disp = r.get("phage_name", "") if cat == "anchor" else (clean_name(r.get("phage_name", "")) or "(unnamed)")
        w.writerow([
            cat, r.get("value", ""), disp, r.get("host_species", ""),
            r.get("host_genus", ""), r.get("host_family", ""), r.get("phage_family", ""),
            pf_status(r) if r.get("pmcid") else "", fam_in_sentence(r) if r.get("pmcid") else "",
            r.get("morphotype", ""),
            *(lambda g, vf: [vf[0], vf[1], g.get("accession", ""), g.get("ncbi_organism", ""),
                             g.get("match_level", ""), g.get("label_agreement", ""), g.get("evidence", ""),
                             f"https://www.ncbi.nlm.nih.gov/nuccore/{g['accession']}" if g.get("accession") else ""]
              )(gen(r), viral_family(r) if r.get("pmcid") else ("", "")),
            r.get("year", ""), r.get("section", ""),
            r.get("pmc_url", ""), r.get("doi_url", ""),
            (r.get("sentence") or r.get("matched_text") or "").strip(),
            "", "", "", "",
        ])

# verification report numbers
import re
def num_in(r):
    v = fv(r)
    if v is None: return False
    t = ((r.get("matched_text") or "") + " " + (r.get("sentence") or "")).replace(",", "")
    cands = {f"{v:g}", f"{v:.1f}", f"{v:.0f}", str(int(v)) if v == int(v) else f"{v}"}
    return any(re.search(r"(?<!\d)" + re.escape(c) + r"(?!\d)", t) for c in cands if c)
fid = sum(1 for r in LAB if num_in(r))
ictv_rows = [r for r in LAB if pf_status(r) == "current-ICTV"]
fam_trace = sum(1 for r in ictv_rows if fam_in_sentence(r) == "yes")
print(f"ground_truth_review.csv rows: {len(recs)}")
print(f"value-in-source fidelity: {fid}/{len(LAB)} = {100*fid/len(LAB):.1f}%")
print(f"ICTV family named in burst sentence: {fam_trace}/{len(ictv_rows)} = {100*fam_trace/len(ictv_rows):.0f}%")
print(f"categories: host_family + viral_family + label_conflict + extremes + anchors")
from collections import Counter
print(Counter(c.split(":")[0] for c, _ in recs))
