"""Paper-level metadata for the compiled burst sizes.

Everything here is pattern-based reading of the paper text, so each field is a best effort and
accuracy is checked by hand on a random sample (see README). One record per paper.

Fields (from the full-text XML, else the Europe PMC record):
  host_genus / host_species  most frequent bacterial name in title+abstract (abbreviations such
                             as "E. coli" resolved against genera seen in full);
  phage_family, morphotype   ICTV family names, and myo/sipho/podovirus words, most frequent;
  lifestyle                  lytic/virulent vs temperate/lysogenic wording;
  genome_kb, gc_percent      first genome length and GC% stated;
  n_accessions               count of GenBank/accession-like IDs;
  moi, temperature_c, medium growth conditions named near the one-step method;
  country                    country of the first author affiliation;
  source                     'lab' if the paper does a one-step growth experiment,
                             'natural' if it measures burst size in situ (TEM / visibly infected
                             cells / viral production), 'both', or 'unclear';
  environment                for natural studies: marine / freshwater / soil / sediment / host-associated.

Usage: python 08_metadata.py WORK   (reads WORK/xml/, WORK/papers.json)
Writes WORK/paper_meta.json
"""
import json, re, sys, pathlib, collections, concurrent.futures as cf
import xml.etree.ElementTree as ET

GENERA = """Acinetobacter Aeromonas Agrobacterium Alteromonas Bacillus Bacteroides Bdellovibrio Bifidobacterium Bordetella
Brucella Burkholderia Campylobacter Caulobacter Citrobacter Clostridioides Clostridium Corynebacterium Cronobacter
Cutibacterium Propionibacterium Dickeya Edwardsiella Enterobacter Enterococcus Erwinia Escherichia Flavobacterium
Gordonia Haemophilus Hafnia Helicobacter Klebsiella Lactobacillus Lactiplantibacillus Lacticaseibacillus Limosilactobacillus
Lactococcus Legionella Leuconostoc Listeria Microbacterium Moraxella Morganella Mycobacterium Mycolicibacterium Neisseria
Paenibacillus Pantoea Pasteurella Pectobacterium Photobacterium Prochlorococcus Proteus Providencia Pseudoalteromonas
Pseudomonas Ralstonia Rhizobium Rhodobacter Rhodococcus Ruegeria Salmonella Serratia Shewanella Shigella Sinorhizobium
Staphylococcus Stenotrophomonas Streptococcus Streptomyces Synechococcus Synechocystis Anabaena Nostoc Microcystis Tenacibaculum
Vibrio Xanthomonas Xylella Yersinia Achromobacter Aliivibrio Arthrobacter Azotobacter Cellulophaga Chryseobacterium Cupriavidus
Delftia Elizabethkingia Fusobacterium Geobacillus Gluconobacter Kosakonia Leclercia Lelliottia Mannheimia
Methylobacterium Myxococcus Nocardia Oenococcus Pediococcus Phaeobacter Pluralibacter Porphyromonas Raoultella Riemerella
Roseobacter Sphingomonas Sulfitobacter Thermus Tetragenococcus Weissella Yokenella Ochrobactrum Brevibacillus
Pelagibacter Polaribacter Psychrobacter Marinomonas Halomonas Glaciecola Colwellia Paracoccus Gardnerella
Faecalibacterium Akkermansia Prevotella Parabacteroides Ruminococcus Veillonella Kluyvera Leptospira
Xenorhabdus Photorhabdus Plesiomonas Francisella Coxiella Chlamydia Treponema Borrelia Mycoplasma Vagococcus Kocuria
Exiguobacterium Microbulbifer Marinobacter Idiomarina Rheinheimera Novosphingobium Sphingobium Comamonas Variovorax""".split()
GENERA = sorted(set(GENERA))
BINOMIAL = re.compile(r"\b(" + "|".join(GENERA) + r")\s+([a-z][a-z\-]{2,})\b")
ABBR = re.compile(r"\b([A-Z])\.\s?([a-z][a-z\-]{2,})\b")
NOT_EPITHET = {"spp", "species", "strain", "strains", "phage", "phages", "bacteriophage", "bacteriophages", "isolates",
               "isolate", "infection", "infections", "host", "hosts", "cells", "cell", "sequence", "genome", "genus", "were",
               "was", "is", "are", "in", "of", "with", "from", "biofilm", "biofilms", "clinical", "lysis", "virus", "viruses",
               "and", "the", "that", "this", "which", "such", "spp.", "sp", "coli."}

FAMILIES = """Myoviridae Siphoviridae Podoviridae Ackermannviridae Autographiviridae Chaseviridae Demerecviridae Drexlerviridae
Herelleviridae Straboviridae Schitoviridae Zobellviridae Peduoviridae Mesyanzhinovviridae Casjensviridae Kyanoviridae
Guelinviridae Rountreeviridae Salasmaviridae Vertoviridae Orlajensenviridae Aliceevansviridae Zierdtviridae Steitzviridae
Microviridae Inoviridae Leviviridae Fiersviridae Tectiviridae Corticoviridae Plasmaviridae Cystoviridae Sphaerolipoviridae
Ampullaviridae Rudiviridae Lipothrixviridae Fuselloviridae Bicaudaviridae Globuloviridae Pleolipoviridae""".split()
FAM = re.compile(r"\b(" + "|".join(FAMILIES) + r")\b")
MORPH = re.compile(r"\b(myovir\w*|siphovir\w*|podovir\w*|myophage|siphophage|podophage|microvir\w*|tectivir\w*|levivir\w*|inovir\w*)\b", re.I)

COUNTRIES = ["USA", "United States", "China", "India", "Japan", "South Korea", "Korea", "Germany", "France", "United Kingdom",
             "UK", "England", "Scotland", "Canada", "Australia", "Brazil", "Spain", "Italy", "Netherlands", "Belgium",
             "Switzerland", "Sweden", "Denmark", "Norway", "Finland", "Poland", "Russia", "Iran", "Egypt", "Israel", "Turkey",
             "Thailand", "Vietnam", "Malaysia", "Singapore", "Indonesia", "Philippines", "Pakistan", "Bangladesh", "Taiwan",
             "Mexico", "Argentina", "Chile", "Colombia", "South Africa", "Nigeria", "Kenya", "Ghana", "Saudi Arabia",
             "United Arab Emirates", "Qatar", "Portugal", "Greece", "Austria", "Ireland", "New Zealand", "Czech Republic",
             "Hungary", "Romania", "Ukraine", "Slovakia", "Slovenia", "Croatia", "Serbia", "Estonia", "Lithuania", "Latvia",
             "Tunisia", "Morocco", "Algeria", "Ethiopia", "Tanzania", "Uganda", "Iraq", "Jordan", "Lebanon", "Oman", "Kuwait",
             "Sri Lanka", "Nepal", "Myanmar", "Cambodia"]
CNORM = {"United States": "USA", "England": "UK", "Scotland": "UK", "United Kingdom": "UK", "Korea": "South Korea"}

ONE_STEP = re.compile(r"one[-‐‑– ]?step (?:growth|curve|assay|kinetic|experiment)|single[-‐‑– ]?step growth|\bosgc\b|\b1[-‐‑– ]step growth", re.I)
IN_SITU = re.compile(r"visibly infected|frequency of (?:visibly )?infected cells|\bfvic\b|\bfic\b|viral production|virus production|"
                     r"virus-induced mortality|viral[- ]mediated mortality|number of (?:viruses|virus-like particles|phages) (?:per|within|inside)"
                     r"|mature (?:phages|viruses|virus-like particles) (?:per|within|inside)|transmission electron microsc\w+ (?:of|to count)", re.I)
ENVIRON = [("marine", r"\bmarine\b|seawater|\bocean|coastal|estuar|\bsea\b|cyanophage|Synechococcus|Prochlorococcus"),
           ("freshwater", r"freshwater|\blake\b|\briver\b|pond|reservoir|lagoon"),
           ("sediment", r"sediment"), ("soil", r"\bsoil\b|rhizosphere"),
           ("wastewater", r"wastewater|sewage|activated sludge|effluent"),
           ("host-associated", r"\bgut\b|intestin|faec|fec(?:al|es)|clinical|sputum|wound|urine|blood|rumen|oral\b")]


def text(el):
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip() if el is not None else ""


def host(ta):
    counts = collections.Counter()
    for g, sp in BINOMIAL.findall(ta):
        if sp not in NOT_EPITHET:
            counts[(g, sp)] += 1
    full = {g for g, sp in counts}
    for ab, sp in ABBR.findall(ta):
        if sp in NOT_EPITHET:
            continue
        g = next((x for x in GENERA if x[0] == ab), None)
        if g and g in full:
            counts[(g, sp)] += 1
    if counts:
        (g, sp), _ = counts.most_common(1)[0]
        return g, f"{g} {sp}"
    gc = collections.Counter(m for m in BINOMIAL.findall(ta))
    genera = collections.Counter(g for g in GENERA if re.search(r"\b" + g, ta))
    if genera:
        return genera.most_common(1)[0][0], ""
    return "", ""


def most(rx, t, n=1):
    c = collections.Counter(m.lower() if isinstance(m, str) else m for m in rx.findall(t))
    return c.most_common(n)


def num_after(t, *keys):
    for k in keys:
        m = re.search(k, t, re.I)
        if m:
            return m.group(1)
    return ""


def meta_from_xml(root, rec):
    front = root.find("front")
    title = text(root.find(".//article-title"))
    abstract = " ".join(text(a) for a in root.iter("abstract"))
    ta = f"{title}. {abstract}"
    body = text(root.find("body")) if root.find("body") is not None else ""
    allt = ta + " " + body

    g, sp = host(ta if BINOMIAL.search(ta) else allt)
    rec["host_genus"], rec["host_species"] = g, sp
    fam = most(FAM, allt)
    rec["phage_family"] = fam[0][0] if fam else ""
    mo = most(MORPH, allt)
    rec["morphotype"] = mo[0][0] if mo else ""

    lytic = len(re.findall(r"\b(?:strictly )?lytic\b|virulent phage", allt, re.I))
    temp = len(re.findall(r"temperate|lysogen\w*|prophage", allt, re.I))
    rec["lifestyle"] = "temperate" if temp > lytic and temp >= 2 else ("lytic" if lytic else "")
    gkb = re.search(r"(\d{2,3}(?:[.,]\d+)?)\s*(?:kb|kbp|kilobase|kbs|kb pairs?)\b", allt, re.I) or \
        re.search(r"genome(?:\s+\w+){0,3}?\s+(?:of|was|is|:)?\s*(\d{4,7})\s*(?:bp|base pairs?)\b", allt, re.I)
    if gkb:
        v = float(gkb.group(1).replace(",", ""))
        rec["genome_kb"] = round(v / 1000, 1) if v > 2000 else v
    gc = re.search(r"(?:GC content|G\s*\+\s*C content|GC)\D{0,15}?(\d{2}(?:\.\d+)?)\s*%", allt)
    rec["gc_percent"] = float(gc.group(1)) if gc else ""
    rec["n_accessions"] = len(set(re.findall(r"\b(?:[A-Z]{1,2}\d{5,8}|[A-Z]{2}_?\d{6,9}|[A-Z]{4}\d{8,10})(?:\.\d+)?\b", allt)))

    rec["moi"] = num_after(allt, r"(?:optimal )?(?:MOI|multiplicit\w+ of infection)(?:[^.]{0,30}?)?(?:of|was|=|:)\s*([\d.]+(?:\s*[×x]\s*10[-−\d^]+)?)")
    rec["temperature_c"] = num_after(body or allt, r"one[-\s]?step[^.]{0,80}?(\d{2})\s*°?\s*C", r"(?:at|of)\s*(\d{2})\s*°C[^.]{0,40}?(?:one[-\s]?step|burst)")
    med = re.search(r"\b(LB|lysogeny broth|LB broth|TSB|tryptic soy broth|nutrient broth|BHI|brain heart infusion|M9|MRS|TSA|Luria|SM buffer|2×?YT|2xYT|LBM|marine broth|ASW|f/2|Zobell)\b", body or allt)
    rec["medium"] = med.group(1) if med else ""

    affs = [text(a) for a in front.iter("aff")] if front is not None else []
    country = ""
    for a in affs:
        for c in COUNTRIES:
            if re.search(r"\b" + re.escape(c) + r"\b", a):
                country = CNORM.get(c, c)
                break
        if country:
            break
    rec["country"] = country

    rec["article_type"] = root.get("article-type")
    rec["phage_in_title_abstract"] = bool(re.search(r"phage", ta, re.I))
    one = bool(ONE_STEP.search(allt))
    insitu = bool(IN_SITU.search(allt)) and not one or (bool(IN_SITU.search(allt)) and "natural" in rec.get("found_by", []) and not one)
    insitu_any = bool(IN_SITU.search(allt))
    rec["source"] = "lab" if one and not (insitu_any and "natural" in rec.get("found_by", []) and not one) else \
        ("both" if one and insitu_any else ("natural" if insitu_any else "unclear"))
    # environment only meaningful for natural studies, but record for all
    env = ""
    for name, rx in ENVIRON:
        if re.search(rx, allt, re.I):
            env = name
            break
    rec["environment"] = env
    rec["one_step"] = one
    rec["in_situ"] = insitu_any
    return rec


def one(args):
    work, p = args
    rec = {"pmcid": p["pmcid"], "pmid": p.get("pmid"), "doi": p.get("doi"), "year": p.get("pubYear"),
           "journal": p.get("journal"), "title": p.get("title"), "found_by": p.get("found_by", ["main"])}
    f = work / "xml" / f"{p['pmcid']}.xml"
    if f.exists() and f.stat().st_size:
        try:
            meta_from_xml(ET.parse(f).getroot(), rec)
        except ET.ParseError:
            pass
    return rec


if __name__ == "__main__":
    work = pathlib.Path(sys.argv[1])
    papers = json.loads((work / "papers.json").read_text())["papers"]
    with cf.ProcessPoolExecutor(6) as ex:
        out = list(ex.map(one, [(work, p) for p in papers], chunksize=20))
    (work / "paper_meta.json").write_text(json.dumps(out))
    import collections as C
    print(len(out), "papers")
    print("source:", C.Counter(r.get("source") for r in out))
    print("host genus set:", C.Counter(r.get("host_genus") for r in out).most_common(12))
    print("with country:", sum(bool(r.get("country")) for r in out), "with family:", sum(bool(r.get("phage_family")) for r in out))
