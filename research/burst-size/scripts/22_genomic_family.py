"""Assign each lab burst-size row a GENOME-VERIFIED viral family, and score the old labels.

Inputs (from 21_genbank_accessions.py): data/genbank_mentions.csv, data/genbank_records.csv,
data/ictv_label_map.csv, plus data/master_burst_sizes.csv (read only: the master is pinned by
SHA-256 in the independent audit, so results go to a separate join table keyed by row number).

Linking a row to a genome (strongest first; a row gets the first rule that applies):
  name           the row's phage name is a whole token of the GenBank record's title/organism
                 (phi/φ/ϕ unified; names shorter than 3 characters are not used; a vB_XxxY_
                 prefix may be dropped, so vB_AbaM-SHI matches "Acinetobacter phage SHI")
  paper-single   the row has no usable name match, and the paper deposited exactly ONE viral
                 genome: a deposit sentence that is not a comparison sentence, a GenBank/ENA/
                 DDBJ accession (RefSeq NC_ copies are what papers cite for OTHER people's
                 genomes, so they count only through a name match), and the organism's host
                 is the paper's host genus or at least the same host family. A deposit-style
                 sentence that also lists a RefSeq NC_ genome is a list of reference genomes
                 ("accession numbers were as follows: T5 (NC_005859), Bf23 (OR083247) ..."), so
                 its non-RefSeq accessions don't count either
  paper-unanimous  as above but the paper deposited several genomes that all share one family
  -              otherwise unassigned (ambiguous or no own genome found). Never guessed.
A row whose name matches a genome of a DIFFERENT phage named in the same paper is not given that
genome by the paper-level rules.

Family = NCBI Taxonomy family of the record's taxid (NCBI follows ICTV; current release MSL41).
A viral genome with no family in NCBI is recorded as "unclassified" with its class.

Old-label agreement (row's text-derived `phage_family` vs the genome):
  exact        same family
  consistent   the label's CURRENT ICTV taxon (ictv_label_map.csv) is in the genome's lineage,
               e.g. "Autographiviridae" -> order Autographivirales -> genome in Autotranscriptaviridae
  conflict     a current taxon that is not in the genome's lineage
  morphology   label was Myo-/Sipho-/Podoviridae (not a taxon; nothing to compare)
  no label / genome unclassified   nothing to compare

Usage: python 22_genomic_family.py
Writes data/genomic_family_by_row.csv and data/genomic_family_summary.json
"""
import csv, json, re
from collections import Counter, defaultdict

rows = list(csv.DictReader(open("data/master_burst_sizes.csv")))
ment = list(csv.DictReader(open("data/genbank_mentions.csv")))
recs = {r["accession"]: r for r in csv.DictReader(open("data/genbank_records.csv"))}
lmap = {r["paper_label"].lower(): r for r in csv.DictReader(open("data/ictv_label_map.csv"))}
ABOL = {"myoviridae", "siphoviridae", "podoviridae"}
GENERIC = {"phage", "phages", "type", "compilation", "community", "control", "sample", "strain", "isolate"}
ENTERO = {"Escherichia", "Salmonella", "Shigella", "Klebsiella", "Enterobacter", "Citrobacter", "Cronobacter"}

def norm(s):
    s = s.lower().replace("φ", "phi").replace("ϕ", "phi").replace("Φ".lower(), "phi")
    return re.sub(r"[^a-z0-9]", "", s)

def tokens(s):
    """normalized tokens of a title/organism, plus joined neighbours (catches 'phage T 4'-style splits)."""
    raw = [norm(t) for t in re.split(r"[\s,;:()\[\]]+", s) if t]
    raw = [t for t in raw if t]
    return set(raw) | {a + b for a, b in zip(raw, raw[1:])}

def usable_name(n):
    k = norm(n)
    return len(k) >= 3 and k not in GENERIC and not k.isdigit()

GENUS_FAM = {}
for r in rows:
    if r["host_genus"] and r["host_family"]:
        GENUS_FAM.setdefault(r["host_genus"], r["host_family"])

def core(n):
    """phage name without a vB_XxxY_ prefix (Kropinski naming), e.g. vB_AbaM-SHI -> SHI."""
    c = re.sub(r"^vB[_\- ]?[A-Za-z]{2,5}[_\- ]", "", n.strip())
    return c if c != n.strip() and usable_name(c) else ""

def host_ok(organism, genera, families):
    """True: organism named after the paper's host genus; 'family': another genus of the same
    host family; None: no host in the name; False: a host from another family."""
    first = (organism or "").split(" ")[0]
    if first in genera:
        return True
    if first == "Enterobacteria" and ("Enterobacteriaceae" in families or genera & ENTERO):
        return True
    if first in ("Bacteriophage", "Caudoviricetes", "Uncultured", "uncultured", ""):
        return None
    return "family" if GENUS_FAM.get(first) in families else False

def fam_of(r):
    if r.get("family"):
        return r["family"]
    return "unclassified" if r.get("is_virus") == "1" else ""

# ---- viral accessions per paper, with ownership evidence
by_paper = defaultdict(list)
for m in ment:
    r = recs.get(m["accession"])
    if r and r.get("ncbi_found") == "1" and r.get("is_virus") == "1":
        by_paper[m["pmcid"]].append({**m, **r, "tok": tokens(r["title"] + " " + r["organism"])})

lab_idx = [(i, r) for i, r in enumerate(rows) if r["source"] == "lab"]
paper_rows = defaultdict(list)
for i, r in lab_idx:
    paper_rows[r["pmcid"]].append((i, r))

out = []
for p, prs in paper_rows.items():
    V = by_paper.get(p, [])
    genera = {r["host_genus"] for _, r in prs if r["host_genus"]}
    families = {r["host_family"] for _, r in prs if r["host_family"]}
    # match key per row: full normalized name, or the vB_-stripped core when the full name
    # matches no genome of the paper
    keys = {}
    for _, r in prs:
        n = r["phage_name"]
        if not usable_name(n):
            continue
        k = norm(n)
        if not any(k in v["tok"] for v in V) and core(n):
            k = norm(core(n))
        keys[n] = k
    names = set(keys.values())
    # which phage names (in this paper) each genome matches
    for v in V:
        v["names"] = {k for k in names if k in v["tok"]}
        v["host"] = host_ok(v["organism"], genera, families)
    refseq = lambda v: v["accession"].startswith(("NC_", "AC_"))
    reflist = lambda v: bool(re.search(r"\bNC_\d{6}", v["context"].replace(v["accession"], "")))
    own = [v for v in V if (v["names"] and v["host"] is not False)
           or (v["deposit_context"] == "1" and v["host"] is not False and not refseq(v) and not reflist(v))]
    for i, r in prs:
        k = keys.get(r["phage_name"], "")
        hit, level = None, ""
        cands = [v for v in V if k and k in v["names"] and v["host"] is not False]
        if cands:
            fams = {fam_of(v) for v in cands}
            if len(fams) == 1:
                hit, level = sorted(cands, key=lambda v: -int(v["length_bp"] or 0))[0], "name"
            else:
                level = "ambiguous (name matches genomes of different families)"
        if not hit and not level:
            # don't hand this row a genome that belongs to a different named phage in the paper
            eligible = [v for v in own if not (k and v["names"] and k not in v["names"])]
            if len(eligible) == 1:
                hit, level = eligible[0], "paper-single"
            elif len(eligible) > 1:
                if len({fam_of(v) for v in eligible}) == 1:
                    hit, level = sorted(eligible, key=lambda v: -int(v["length_bp"] or 0))[0], "paper-unanimous"
                else:
                    level = "ambiguous (paper deposited genomes of different families)"
            else:
                level = "no own genome found" if V else "no viral accession in text"
        lab_l = r["phage_family"].strip().lower()
        gf = fam_of(hit) if hit else ""
        if not hit:
            agree = ""
        elif not lab_l:
            agree = "no label"
        elif lab_l in ABOL:
            agree = "morphology label"
        elif gf == "unclassified":
            agree = "genome unclassified"
        else:
            cur = (lmap.get(lab_l) or {}).get("current_ictv_taxon", "")
            lin = [x.strip() for x in hit["lineage"].split(";")]
            agree = ("exact" if cur == gf else "consistent (label renamed or less specific)" if cur and cur in lin
                     else "conflict")
        out.append({
            "row_index": i, "pmcid": p, "value": r["value"], "phage_name": r["phage_name"],
            "host_genus": r["host_genus"], "host_family": r["host_family"],
            "match_level": level if hit else "", "unassigned_reason": "" if hit else level,
            "accession": hit["accession_version"] if hit else "",
            "ncbi_organism": hit["organism"] if hit else "", "genome_length_bp": hit["length_bp"] if hit else "",
            "genomic_family": gf, "genomic_order": hit["order"] if hit else "",
            "genomic_class": hit["class"] if hit else "", "genomic_genus": hit["genus"] if hit else "",
            "host_check": "" if not hit else {True: "same host genus", "family": "same host family, other genus",
                                              None: "no host in organism name"}[hit["host"]],
            "deposit_context": hit["deposit_context"] if hit else "", "evidence": hit["context"] if hit else "",
            "paper_label": r["phage_family"], "paper_label_current_ictv": (lmap.get(lab_l) or {}).get("current_ictv_taxon", ""),
            "label_agreement": agree,
        })
out.sort(key=lambda d: d["row_index"])

cols = list(out[0].keys())
with open("data/genomic_family_by_row.csv", "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n"); w.writerow(cols)
    for d in out:
        w.writerow([d[c] for c in cols])

# ---- summary
asg = [d for d in out if d["genomic_family"]]
fam = [d for d in asg if d["genomic_family"] != "unclassified"]
comp = [d for d in asg if d["label_agreement"] in ("exact", "consistent (label renamed or less specific)", "conflict")]
summ = {
    "lab_rows": len(out), "lab_papers": len(paper_rows),
    "rows_with_genome": len(asg), "papers_with_genome": len({d["pmcid"] for d in asg}),
    "rows_with_genomic_family": len(fam), "papers_with_genomic_family": len({d["pmcid"] for d in fam}),
    "rows_genome_unclassified": len(asg) - len(fam),
    "match_level": dict(Counter(d["match_level"] for d in asg)),
    "unassigned_reason": dict(Counter(d["unassigned_reason"] for d in out if not d["genomic_family"])),
    "label_agreement": dict(Counter(d["label_agreement"] for d in asg)),
    "label_comparable_rows": len(comp),
    "label_exact_or_consistent": sum(1 for d in comp if d["label_agreement"] != "conflict"),
    "morphology_rows_gaining_family": sum(1 for d in fam if d["label_agreement"] == "morphology label"),
    "unlabelled_rows_gaining_family": sum(1 for d in fam if d["label_agreement"] == "no label"),
    "families": dict(Counter(d["genomic_family"] for d in fam).most_common()),
}
json.dump(summ, open("data/genomic_family_summary.json", "w"), indent=1)
print(json.dumps(summ, indent=1))
