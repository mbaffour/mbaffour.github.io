"""Find sequence accessions in each paper's full text and resolve them through NCBI.

Stage 1 (offline): scan the JATS full text of every paper with lab values for nucleotide
accessions: INSDC (GenBank/ENA/DDBJ: 1 letter + 5 digits, 2 letters + 6 or 8 digits) and
RefSeq genomes (NC_). Protein IDs (YP_, WP_, NP_ ...) are ignored. The reference list is
removed first, so citations of other papers' genomes in the bibliography don't count. Each
mention keeps its sentence, so the matching step (22) can tell a paper's OWN deposited genome
("deposited in GenBank under accession ...") from reference genomes it merely compares against.

Stage 2 (network, cached): NCBI E-utilities
  esummary db=nuccore  -> organism, taxid, sequence length, title, accession.version
  efetch   db=taxonomy -> full lineage, giving ICTV family/order/class/genus as adopted by NCBI
Raw responses are cached under CACHE, so a rerun is offline and gives identical output.
Requests identify as tool=burst-size-compilation and carry no personal contact details.

Stage 3 (network, cached): map every phage-family label the papers use to its CURRENT ICTV
taxon via the ICTV ontology on EBI's Ontology Lookup Service (ICTV's official programmatic
access; release MSL41 as of 2026-12-12). This catches renamed or promoted taxa, e.g.
Autographiviridae -> order Autographivirales, Microviridae -> class Microviricetes,
Leviviridae -> Fiersviridae; abolished Myo-/Sipho-/Podoviridae return nothing.

Usage: python 21_genbank_accessions.py XML_DIR CACHE_DIR
  reads  data/master_burst_sizes.csv, XML_DIR/<PMCID>.xml
  writes data/genbank_mentions.csv  (one row per paper x accession, with context flags)
         data/genbank_records.csv   (one row per accession: NCBI organism, length, lineage)
         data/ictv_label_map.csv    (paper label -> current ICTV taxon, release, ICTV id)
"""
import csv, html, json, os, re, sys, time, urllib.parse, urllib.request
from collections import defaultdict

XML, CACHE = sys.argv[1], sys.argv[2]
os.makedirs(CACHE, exist_ok=True)
EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
TOOL = "burst-size-compilation"

# 1 letter + 5 digits | 2 letters + 6 or 8 digits | RefSeq NC_ genome; optional .version
ACC = re.compile(r"(?<![A-Za-z0-9_\-/])((?:NC_\d{6,9})|(?:[A-Z]{2}\d{8})|(?:[A-Z]{2}\d{6})|(?:[A-Z]\d{5}))"
                 r"(?:\.\d{1,2})?(?![A-Za-z0-9_\-/])")
# sentence cues: the paper deposited THIS sequence ...
DEPOSIT = re.compile(r"deposit|submitted to|been submitted|available (?:in|at|under|from|through|via)|"
                     r"under (?:the )?accession|accession (?:number|no\.?|numbers|nos?\.?|code|ID)|"
                     r"was assigned|were assigned|data availability|GenBank (?:under|with|as)|"
                     r"(?:are|is) available|can be (?:found|accessed) (?:in|at|under|from|via|through|with)|"
                     r"has been (?:released|uploaded)", re.I)
# ... versus comparing against someone else's sequence
COMPARE = re.compile(r"similar|identit|closest|closely related|related to|compar|homolog|"
                     r"BLAST|reference|resembl|share[sd]?|alignment|phylogen|best hit|top hit|"
                     r"previously (?:reported|described|isolated)|belongs? to", re.I)
# sentence ends, block ends (paragraph/cell/title, marked BLK by text_of), and numbered
# section headings ("2.10.3 Phylogenetic ...") all end a context window
BLK = "\u2016"
# (not after abbreviations that end in a period: "accession no. MK...", "Fig. 2", "et al. 2019")
SENT = re.compile(r"(?<![Nn]o\.)(?<![Nn]os\.)(?<!Fig\.)(?<!\bal\.)(?<!e\.g\.)(?<!i\.e\.)(?<!\bvs\.)(?<=[.!?])\s+(?=[A-Z(])|\s*\u2016\s*|\s+(?=\d+(?:\.\d+)+\.?\s+[A-Z])")

def get(url, data=None, tries=6):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, data=data, timeout=90) as r:
                return r.read()
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(2 * (i + 1))

def text_of(path):
    s = open(path, encoding="utf-8", errors="replace").read()
    s = re.sub(r"<ref-list.*?</ref-list>", " ", s, flags=re.S)          # bibliography out
    tables = " ".join(re.findall(r"<table-wrap.*?</table-wrap>", s, flags=re.S))
    s = re.sub(r"</(p|title|td|th|tr|caption|sec)>", " " + BLK + " ", s)  # keep cells/paragraphs apart
    t = html.unescape(re.sub(r"<[^>]+>", " ", s))
    t = re.sub(r"\s+", " ", t)
    tt = html.unescape(re.sub(r"<[^>]+>", " ", tables))
    return t, tt

# ------------------------------------------------------------------ stage 1: mentions
rows = list(csv.DictReader(open("data/master_burst_sizes.csv")))
papers = sorted({r["pmcid"] for r in rows if r["source"] == "lab"})
mentions = []
for p in papers:
    path = f"{XML}/{p}.xml"
    if not os.path.exists(path):
        continue
    t, tables = text_of(path)
    found = defaultdict(lambda: {"n": 0, "dep": False, "cmp": False, "ctx": ""})
    for sent in SENT.split(t):
        accs = {m.group(1) for m in ACC.finditer(sent)}
        if not accs:
            continue
        own = bool(DEPOSIT.search(sent)) and not COMPARE.search(sent)
        for a in accs:
            f = found[a]
            f["n"] += 1
            f["cmp"] |= bool(COMPARE.search(sent))
            # context shown = first deposit-style sentence if any, else the first mention
            if (own and not f["dep"]) or not f["ctx"]:
                f["ctx"] = sent.strip()[:300]
            f["dep"] |= own
    for a, f in sorted(found.items()):
        mentions.append({"pmcid": p, "accession": a, "n_mentions": f["n"],
                         "deposit_context": int(f["dep"]), "compare_context": int(f["cmp"]),
                         "in_table": int(bool(re.search(rf"(?<![A-Za-z0-9_]){re.escape(a)}(?![0-9])", tables))),
                         "n_accessions_in_paper": len(found), "context": f["ctx"]})
print(f"stage 1: {len(mentions)} paper-accession mentions in {len({m['pmcid'] for m in mentions})} papers")

# ------------------------------------------------------------------ stage 2: NCBI
accs = sorted({m["accession"] for m in mentions})
summ_cache = f"{CACHE}/esummary.json"
summ = json.load(open(summ_cache)) if os.path.exists(summ_cache) else {}
todo = [a for a in accs if a not in summ]
for i in range(0, len(todo), 200):
    batch = todo[i:i + 200]
    d = urllib.parse.urlencode({"db": "nuccore", "id": ",".join(batch), "retmode": "json", "tool": TOOL}).encode()
    res = json.loads(get(f"{EUTILS}/esummary.fcgi", d)).get("result", {})
    got = {}
    for u in res.get("uids", []):
        x = res[u]
        acc = x.get("caption") or x.get("accessionversion", "").split(".")[0]
        got[acc] = {k: x.get(k) for k in ("accessionversion", "organism", "taxid", "slen", "title",
                                          "moltype", "completeness", "createdate", "biomol")}
    for a in batch:
        summ[a] = got.get(a)                      # None = NCBI does not know it (not a sequence ID)
    json.dump(summ, open(summ_cache, "w"), indent=0, sort_keys=True)
    print(f"  esummary {min(i + 200, len(todo))}/{len(todo)}")
    time.sleep(0.4)

taxids = sorted({str(v["taxid"]) for v in summ.values() if v and v.get("taxid")})
tax_cache = f"{CACHE}/taxonomy.json"
tax = json.load(open(tax_cache)) if os.path.exists(tax_cache) else {}
todo = [t for t in taxids if t not in tax]
for i in range(0, len(todo), 200):
    batch = todo[i:i + 200]
    d = urllib.parse.urlencode({"db": "taxonomy", "id": ",".join(batch), "tool": TOOL}).encode()
    x = get(f"{EUTILS}/efetch.fcgi", d).decode("utf-8", "replace")
    for block in re.findall(r"<Taxon>\s*<TaxId>.*?</LineageEx>.*?</Taxon>\s*(?=<Taxon>\s*<TaxId>|</TaxaSet>)", x, flags=re.S):
        tid = re.match(r"<Taxon>\s*<TaxId>(\d+)</TaxId>", block).group(1)
        name = re.search(r"<ScientificName>(.*?)</ScientificName>", block).group(1)
        lin = re.search(r"<Lineage>(.*?)</Lineage>", block)
        ranks = {}
        lx = re.search(r"<LineageEx>(.*?)</LineageEx>", block, flags=re.S).group(1)
        for sci, rank in re.findall(r"<ScientificName>(.*?)</ScientificName>\s*<Rank>(.*?)</Rank>", lx):
            ranks.setdefault(rank, sci)
        akas = re.findall(r"<TaxId>(\d+)</TaxId>", re.search(r"<AkaTaxIds>(.*?)</AkaTaxIds>", block, flags=re.S).group(1)) \
            if "<AkaTaxIds>" in block else []
        rec = {"name": html.unescape(name), "lineage": html.unescape(lin.group(1)) if lin else "",
               **{k: html.unescape(ranks.get(k, "")) for k in ("realm", "class", "order", "family", "subfamily", "genus")}}
        for t in [tid] + akas:
            tax[t] = rec
    for t in batch:
        tax.setdefault(t, None)
    json.dump(tax, open(tax_cache, "w"), indent=0, sort_keys=True)
    print(f"  taxonomy {min(i + 200, len(todo))}/{len(todo)}")
    time.sleep(0.4)

# ------------------------------------------------------------------ write
def wcsv(path, recs, cols):
    with open(path, "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n"); w.writerow(cols)
        for r in recs:
            w.writerow([r.get(c, "") for c in cols])

wcsv("data/genbank_mentions.csv", mentions,
     ["pmcid", "accession", "n_mentions", "deposit_context", "compare_context", "in_table",
      "n_accessions_in_paper", "context"])
recs = []
for a in accs:
    s = summ.get(a)
    if not s:
        recs.append({"accession": a, "ncbi_found": 0}); continue
    t = tax.get(str(s.get("taxid"))) or {}
    recs.append({"accession": a, "ncbi_found": 1, "accession_version": s.get("accessionversion"),
                 "organism": s.get("organism"), "taxid": s.get("taxid"), "length_bp": s.get("slen"),
                 "title": s.get("title"), "moltype": s.get("moltype"),
                 "is_virus": int(t.get("lineage", "").startswith("Viruses")),
                 "realm": t.get("realm", ""), "class": t.get("class", ""), "order": t.get("order", ""),
                 "family": t.get("family", ""), "subfamily": t.get("subfamily", ""), "genus": t.get("genus", ""),
                 "lineage": t.get("lineage", "")})
wcsv("data/genbank_records.csv", recs,
     ["accession", "ncbi_found", "accession_version", "organism", "taxid", "length_bp", "title", "moltype",
      "is_virus", "realm", "class", "order", "family", "subfamily", "genus", "lineage"])
nv = sum(1 for r in recs if r.get("is_virus"))
print(f"stage 2: {len(accs)} unique accessions; NCBI knows {sum(r['ncbi_found'] for r in recs)}; "
      f"viral {nv}; viral with a family {sum(1 for r in recs if r.get('is_virus') and r.get('family'))}")

# ------------------------------------------------------------------ stage 3: ICTV label map
OLS = "https://www.ebi.ac.uk/ols4/api/search"
ols_cache = f"{CACHE}/ols.json"
ols = json.load(open(ols_cache)) if os.path.exists(ols_cache) else {}
labels = sorted({r["phage_family"].strip() for r in rows if r["source"] == "lab" and r["phage_family"].strip()})
for l in labels:
    name = l[:1].upper() + l[1:].lower()
    if name in ols:
        continue
    q = urllib.parse.urlencode({"q": name, "ontology": "ictv", "exact": "true", "rows": 5})
    d = json.loads(get(f"{OLS}?{q}"))["response"]["docs"]
    ols[name] = [{"label": x.get("label"), "iri": x.get("iri")} for x in d]
    time.sleep(0.3)
json.dump(ols, open(ols_cache, "w"), indent=1, sort_keys=True)
lm = []
for l in labels:
    name = l[:1].upper() + l[1:].lower()
    hit = (ols.get(name) or [None])[0]
    iri = (hit or {}).get("iri") or ""
    lm.append({"paper_label": name, "current_ictv_taxon": (hit or {}).get("label", ""),
               "ictv_release": iri.split("/")[-2] if hit else "", "ictv_id": iri.split("/")[-1] if hit else "",
               "status": "unchanged" if hit and hit["label"] == name else ("renamed or re-ranked" if hit else
                                                                          "not an ICTV taxon (abolished)")})
wcsv("data/ictv_label_map.csv", lm, ["paper_label", "current_ictv_taxon", "ictv_release", "ictv_id", "status"])
print(f"stage 3: {len(lm)} labels -> " + ", ".join(f"{r['paper_label']}->{r['current_ictv_taxon'] or '∅'}"
                                                   for r in lm if r["status"] != "unchanged"))
