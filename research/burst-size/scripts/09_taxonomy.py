"""Map each host genus to its NCBI Taxonomy lineage (family, order, class, phylum) and Gram stain.

Genera are looked up in NCBI Taxonomy (E-utilities), restricted to the Bacteria and Archaea subtrees:
many bacterial genus names are also animal genera (Bacillus = a stick insect, Serratia = a firefly,
Proteus = a salamander), and an unrestricted search can return the animal. Gram stain is assigned from the phylum
(with a short override list for known exceptions) because NCBI does not carry a Gram field.

Usage: python 09_taxonomy.py WORK   (reads WORK/paper_meta.json)
Writes WORK/taxonomy.json : {genus: {rank fields..., gram, taxid}}
"""
import json, re, sys, time, pathlib, urllib.request, urllib.parse
import xml.etree.ElementTree as ET

EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
# phylum -> Gram stain (current and older phylum names). Exceptions handled per-genus below.
GRAM_BY_PHYLUM = {
    "Bacillota": "positive", "Firmicutes": "positive",
    "Actinomycetota": "positive", "Actinobacteria": "positive",
    "Pseudomonadota": "negative", "Proteobacteria": "negative",
    "Bacteroidota": "negative", "Bacteroidetes": "negative",
    "Cyanobacteriota": "negative", "Cyanobacteria": "negative",
    "Campylobacterota": "negative", "Fusobacteriota": "negative", "Fusobacteria": "negative",
    "Spirochaetota": "negative", "Spirochaetes": "negative",
    "Chlamydiota": "negative", "Chlamydiae": "negative",
    "Deinococcota": "positive", "Thermodesulfobacteriota": "negative",
    "Verrucomicrobiota": "negative", "Bdellovibrionota": "negative", "Myxococcota": "negative", "Mycoplasmatota": "none (no cell wall)", "Tenericutes": "none (no cell wall)",
}
GRAM_OVERRIDE = {"Mycobacterium": "positive (acid-fast)", "Mycolicibacterium": "positive (acid-fast)",
                 "Gardnerella": "variable", "Deinococcus": "positive (stains, Gram-negative wall)",
                 "Thermus": "negative"}
PROKARYOTE = {"Bacteria", "Archaea"}
# Genera NCBI returns no usable record for (lookup empty, or no family rank); filled by hand from LPSN.
MANUAL = {
    "Pelagibacter": {"domain": "Bacteria", "phylum": "Pseudomonadota", "class": "Alphaproteobacteria",
                     "order": "Pelagibacterales", "family": "Pelagibacteraceae"},
    "Raoultella": {"domain": "Bacteria", "phylum": "Pseudomonadota", "class": "Gammaproteobacteria",
                   "order": "Enterobacterales", "family": "Enterobacteriaceae"},
    "Rhodobacter": {"domain": "Bacteria", "phylum": "Pseudomonadota", "class": "Alphaproteobacteria",
                    "order": "Rhodobacterales", "family": "Rhodobacteraceae"},
}


def get(url, tries=6):
    err = None
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return r.read().decode()
        except Exception as e:
            err = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"{url}: {err}")


def taxid(genus):
    q = urllib.parse.urlencode({"db": "taxonomy", "term": f"{genus}[Scientific Name] AND (txid2[Subtree] OR txid2157[Subtree])", "retmode": "json"})
    d = json.loads(get(f"{EUTILS}/esearch.fcgi?{q}"))
    ids = d.get("esearchresult", {}).get("idlist", [])
    return ids[0] if ids else None


def lineage(tid):
    q = urllib.parse.urlencode({"db": "taxonomy", "id": tid})
    root = ET.fromstring(get(f"{EUTILS}/efetch.fcgi?{q}"))
    tax = root.find("Taxon")
    if tax is None:
        return {}
    out = {"taxid": tid, "scientific_name": tax.findtext("ScientificName", "")}
    for t in tax.iter("Taxon"):
        rank = t.findtext("Rank", "")
        if rank in ("superkingdom", "domain", "phylum", "class", "order", "family", "genus"):
            out["domain" if rank == "superkingdom" else rank] = t.findtext("ScientificName", "")
    if out.get("domain") not in PROKARYOTE:  # guard against animal/plant homonyms
        return {"error": f"lineage outside Bacteria/Archaea: {out.get('domain')}"}
    return out


def gram(rec, genus):
    if genus in GRAM_OVERRIDE:
        return GRAM_OVERRIDE[genus]
    return GRAM_BY_PHYLUM.get(rec.get("phylum", ""), "")


def main(work):
    meta = json.loads((work / "paper_meta.json").read_text())
    genera = sorted({m["host_genus"] for m in meta if m.get("host_genus")})
    out = {}
    for i, g in enumerate(genera):
        try:
            tid = taxid(g)
            rec = lineage(tid) if tid else {}
        except Exception as e:
            rec = {"error": str(e)}
        if not rec.get("family") and g in MANUAL:
            rec = {**rec, **MANUAL[g], "genus": g, "note": "filled manually (NCBI record empty or lacks family)"}
            rec.pop("error", None)
        rec["gram"] = gram(rec, g)
        out[g] = rec
        time.sleep(0.34)  # <=3 requests/s without an API key
        if i % 20 == 0:
            print(i, "of", len(genera), g, rec.get("family", ""), rec.get("phylum", ""), rec["gram"], flush=True)
    (work / "taxonomy.json").write_text(json.dumps(out, indent=1))
    miss = [g for g, r in out.items() if not r.get("family")]
    print("mapped", len(out), "genera; no family for", len(miss), miss[:20])


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
