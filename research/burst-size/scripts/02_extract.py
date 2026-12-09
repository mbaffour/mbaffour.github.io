"""Extract burst-size values, with the exact source sentence, from Europe PMC full-text XML.

Every value keeps the sentence (or table cell) it came from, so each row can be checked
against the paper. Values come from three places:
  * sentences that mention a burst size ("burst size", "burst sizes") or a yield
    "per infected cell", in the abstract, results, figure/table captions;
  * table columns whose header mentions "burst";
Sentences that cite other work (a bibliography cross-reference), state an assumed or
model parameter, or talk about multiplicity of infection are kept but flagged, and are
excluded from the primary analysis.

Usage: python 02_extract.py WORK_DIR   (reads WORK_DIR/papers.json and WORK_DIR/xml/)
Writes WORK_DIR/values_raw.json
"""
import json, re, sys, pathlib
import xml.etree.ElementTree as ET

NUM = r"(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)"
PM = r"\s*(?:±|\+\s*/\s*[-−]|\+-)\s*" + NUM
UNIT = (r"(?:pfu|plaque[- ]forming units?|phages?|phage particles|virions?|viral particles|virus(?:es)?"
        r"|virus[- ]like particles|vlps?|particles|progeny(?: phages?| virions?)?|infectious particles"
        r"|new phages?|phage progeny)")
PER = r"(?:\s*(?:/|per)\s*(?:an?\s+)?(?:infected\s+|lysed\s+|bacterial\s+|host\s+)?(?:cells?|bacteri(?:um|a)|host)|\s*(?:cell|bacterium)\s*[-−]\s*1)"
APPROX = r"(?:approximately|approx\.?|about|around|roughly|nearly|almost|ca\.?|circa|~|≈|∼|an average of|average of|a mean of|mean of|of)\s*"

# value patterns, tried in order; each yields (value, sd, lo, hi)
RANGE = re.compile(r"(?:from|between)?\s*[~≈∼]?\s*(?<![\w.])" + NUM + r"\s*(?:to|and|-|–|—)\s*[~≈∼]?\s*" + NUM + r"\s*" + UNIT + r"?" + r"(?:" + PER + r")?", re.I)
# a number that is not part of a name such as "vB_EfKS5" or "CP68"
SINGLE = re.compile(r"(?<![\w.])" + NUM + r"(?![A-Za-z_\d])(?:" + PM + r")?(?:\s*" + UNIT + r")?(?:" + PER + r")?", re.I)

BURST = re.compile(r"burst\s*sizes?", re.I)
# a bare number (no unit) counts only right after a linking word, e.g. "burst size was 120"
NEAR = re.compile(r"(?:\bof|\bwas|\bwere|\bis|\bare|=|:|≈|~|∼|\bapproximately|\babout|\baround|\baverag\w*|\bmean"
                  r"|\bestimated|\bcalculated|\breached|\byield\w*|\bbe)\s*(?:approximately|about|around|ca\.?|~|≈|∼)?\s*$", re.I)
YIELD = re.compile(NUM + r"(?:" + PM + r")?\s*" + UNIT + PER, re.I)
FLAG_MODEL = re.compile(r"\bassum|\bset to\b|\bparameteri[sz]|\bsimulat|\bmodel(?:led|ed|ing|ling)?\b|\bfitted\b|\bwe used a burst"
                        r"|would (?:be )?(?:required|need)|\bspecialist|\bgeneralist", re.I)
# the sentence reports another phage's value for comparison
FLAG_COMPARE = re.compile(r"previously (?:reported|described|isolated|characteri[sz]ed)|\breported (?:for|in|by)\b|than (?:that|those) (?:of|for|reported)"
                          r"|similar to (?:that|those)|\bdiffers? (?:to|from)|other (?:reported )?phages|\bet al\b", re.I)
FLAG_MOI = re.compile(r"\bMOI\b|multiplicit", re.I)
ABBREV = re.compile(r"\b(?:approx|ca|e\.g|i\.e|et al|Fig|Figs|Tab|vs|ref|refs|no|sp|spp|var|cf|Ref)\.$", re.I)


def text(el):
    # keep exponents readable: 10<sup>3</sup> -> 10^3 (otherwise it flattens to "103")
    for sup in el.iter("sup"):
        if sup.text and re.fullmatch(r"\s*[-−]?\d+\s*", sup.text):
            sup.text = "^" + sup.text.strip().replace("−", "-")
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip()


def expand_powers(t):
    """'7.4 × 10^3' -> '7400', '10^3' -> '1000' (only for positive exponents)."""
    t = re.sub(r"(\d+(?:\.\d+)?)\s*[×xX*⋅·✕∙]\s*10\s*\^(\d+)", lambda m: f"{float(m.group(1)) * 10 ** int(m.group(2)):.0f}", t)
    return re.sub(r"(?<![\d.])10\^(\d+)", lambda m: str(10 ** int(m.group(1))), t)


def sentences(p):
    """Split a paragraph element into sentences, remembering whether each cites references."""
    # mark bibliographic cross-references so they survive flattening
    for x in p.iter("xref"):
        if x.get("ref-type") == "bibr":
            x.text = "⟦" + (x.text or "") + "⟧"
            for c in list(x):
                x.remove(c)
            x.tail = x.tail or ""
    t = text(p)
    out, buf = [], ""
    for piece in re.split(r"(?<=[.!?])\s+(?=[A-Z(\[⟦])", t):
        buf = (buf + " " + piece).strip() if buf else piece
        if ABBREV.search(buf):
            continue
        out.append(buf); buf = ""
    if buf:
        out.append(buf)
    return [(s.replace("⟦", "[").replace("⟧", "]"), "⟦" in s) for s in out]


def section_kind(title):
    t = (title or "").lower()
    for k in ("abstract", "result", "discussion", "method", "material", "introduction", "conclusion"):
        if k in t:
            return k
    return "other"


def walk(root):
    """Yield (kind, element) for paragraphs/captions/tables with their section kind."""
    front = root.find("front")
    if front is not None:
        for ab in front.iter("abstract"):
            for p in ab.iter("p"):
                yield "abstract", "p", p
    body = root.find("body")
    if body is None:
        return

    def rec(el, kind):
        for c in el:
            if c.tag == "sec":
                t = c.find("title")
                k = section_kind(text(t)) if t is not None else "other"
                yield from rec(c, k if k != "other" else kind)
            elif c.tag == "p":
                yield kind, "p", c
                yield from rec(c, kind)  # tables/figs nested in paragraphs
            elif c.tag in ("fig", "table-wrap"):
                cap = c.find("caption")
                if cap is not None:
                    for p in cap.iter("p"):
                        yield kind, "caption", p
                    t = cap.find("title")
                    if t is not None:
                        yield kind, "caption", t
                if c.tag == "table-wrap":
                    yield kind, "table", c
            else:
                yield from rec(c, kind)
    yield from rec(body, "other")


def num(s):
    return float(s.replace(",", ""))


def values_in(sent):
    """Values attached to a burst-size mention or a 'per infected cell' yield in one sentence."""
    found = []
    for m in BURST.finditer(sent):
        window = expand_powers(sent[m.end(): m.end() + 160])
        # stop the window at the next burst-size mention
        nb = BURST.search(window)
        if nb:
            window = window[: nb.start()]
        r = RANGE.search(window)
        if r and re.search(UNIT + "|" + PER, r.group(0), re.I) \
                and not re.search(r"\b(?:min|h|hr|hours?|minutes?|%|°C|nm|kb|bp)\b", r.group(0), re.I):
            lo, hi = num(r.group(1)), num(r.group(2))
            if lo < hi and (r.start() < 40 or NEAR.search(window[: r.start()]) or re.search(r"\(\s*$", window[: r.start()])):
                found.append({"value": None, "lo": lo, "hi": hi, "sd": None, "match": r.group(0).strip(),
                              "how": "range"})
                continue
        last_end = None
        for s in SINGLE.finditer(window):
            g = s.group(0)
            after = window[s.end(): s.end() + 12]
            if re.match(r"\s*(?:min|minutes?|h\b|hr|hours?|%|°C|nm|kb|bp|kDa|mM|ml|µl|μl|rpm|×|x\s*10|fold|times"
                        r"|CFU|colony|/\s*m[lL]|per\s*m[lL]|m[lL]\b|copies)", after, re.I):
                continue
            if re.match(r"\s*[-–]\s*\d", after):
                continue
            if re.search(r"(?:\d|\^-?|\^−)\s*$", window[: s.start()]):
                continue  # part of a longer number or an exponent
            if re.match(r"\s*(?:/\s*h\b|per\s+h(?:our)?\b|/\s*min|per\s+min|/\s*mL|/\s*ml)", window[s.end():], re.I):
                continue  # a rate or a concentration, not a burst size
            if re.search(r"\bby\s*(?:approximately|about|~|≈|∼)?\s*$", window[: s.start()], re.I):
                continue  # a change ("increased the burst size by 9.9"), not a burst size
            if re.match(r"\s*log\b", after, re.I):
                continue  # "~1 log lower", an order of magnitude, not a count
            pre = window[: s.start()]
            if re.search(r"(?:\b[A-Za-z]{1,3}|\u03c7\^?2?|\u00b2|\u03b2|\u03b5|\u03b7)\s*[=:]\s*(?:approximately|about|~|\u2248|\u223c)?\s*$", pre):
                continue  # a statistic or parameter (F =, n =, p =, chi2 =), not a burst size
            if re.search(r"(?:MOI|multiplicit\w+ of infection)\s*(?:of|=|:|was|is|,)?\s*(?:approximately|about|~|≈|∼)?\s*$", pre, re.I):
                continue  # the multiplicity of infection, not the burst size
            if after[:1] == ")" and pre.count("(") <= pre.count(")"):
                continue  # a list marker "1)" or a ratio "x:1)", not a value
            has_unit = bool(re.search(UNIT + "|" + PER, g, re.I))
            near = NEAR.search(pre)
            if near and near.group(0).strip()[:1] in ":=" and near.start() > 0 and pre[near.start() - 1].isalnum():
                near = None  # "phi18:1" or "F=12.3": a name or label, not "burst size = N"
            if last_end is not None:
                gap = window[last_end: s.start()]
                # later numbers count only as items of the same list ("98 and 121", "15, 50 and 80")
                if not re.fullmatch(r"[\s,;~≈∼()]*(?:and|or|,)?[\s~≈∼(]*", gap, re.I):
                    break
            elif not (has_unit or (near and s.start() < 60)):
                continue  # a bare number must sit close to the mention
            v = num(s.group(1))
            sd = num(s.group(2)) if s.group(2) else None
            bound = bool(re.search(r"(?:>|≥|more than|greater than|over|exceed\w*|above|at least|up to|<|≤|less than|below)\s*(?:approximately|about|~|≈|∼)?\s*$", pre, re.I))
            found.append({"value": v, "lo": None, "hi": None, "sd": sd, "match": g.strip(),
                          "how": "unit" if has_unit else "verb", "bound": bound})
            last_end = s.end()
    if not found:
        es = expand_powers(sent)
        for y in YIELD.finditer(es):
            if re.search(r"\d\s*[-–]\s*$", es[: y.start()]):
                continue  # upper end of a range such as "678–882 PFU per infected cell"
            if re.search(r"infected|lysed", y.group(0), re.I):
                found.append({"value": num(y.group(1)), "lo": None, "hi": None,
                              "sd": num(y.group(2)) if y.group(2) else None,
                              "match": y.group(0), "how": "per-infected-cell"})
    return found


def table_values(tw):
    """Values from a table column whose header mentions burst size."""
    tab = tw.find(".//table")
    if tab is None:
        return []
    rows = [[text(c) for c in tr if c.tag in ("td", "th")] for tr in tab.iter("tr")]
    return rows_values(rows)


# a real burst-size column header, not a modelling / per-cell dump column
BURSTCOL = re.compile(r"burst\s*[_-]?\s*size", re.I)
BADCOL = re.compile(r"/\s*h(?:our)?\b|per\s+h(?:our)?\b|rate|/\s*m[lL]|time\b|period|min\b|bootstrap|lookup|\bML[_ ]|derived|"
                    r"conf(?:idence|\.|_|%)|failure|index|variable|simulat|model|\bdist\b|frequency|per[_ ]hour|_CI\b|%conf|"
                    r"%|percent|decrease|increase|\bchange\b|reduction|\bratio\b|lysed|adjusted|p[- ]?value|anova|\bfold\b|=|differen", re.I)
SKIPPED_TABLES = []  # columns skipped for exceeding the per-column cap (likely data dumps)


def rows_values(rows, max_header_row=3, cap=400, tag=""):
    """Values from a table (list of rows of cell strings) whose header has a 'burst size' column.

    Each value keeps its row label (first cell) and the whole row as header -> cell pairs, so
    other columns in the same row (latent period, host, phage) can be read later. A burst-size
    column yielding more than `cap` numeric values is treated as a data dump (single-cell or
    modelling source data), skipped, and recorded in SKIPPED_TABLES."""
    rows = [[str(c).strip() if c is not None else "" for c in r] for r in rows]
    rows = [r for r in rows if any(r)]
    if len(rows) < 2:
        return []
    out = []
    for hi, head in enumerate(rows[:max_header_row]):
        cols = [i for i, h in enumerate(head) if BURSTCOL.search(h) and not BADCOL.search(h)]
        if not cols:
            continue
        for c in cols:
            colvals = []
            for r in rows[hi + 1:]:
                if len(r) != len(head):
                    continue
                cell = expand_powers(r[c])
                m = re.match(r"^\s*[~≈∼]?\s*" + NUM + r"(?:" + PM + r")?\s*(?:\(.*\))?\s*[a-z*†‡§]?\s*$", cell)
                rng = re.match(r"^\s*" + NUM + r"\s*[-–]\s*" + NUM + r"\s*$", cell)
                label = next((x for x in r if x), "")
                cells = {(head[i] or f"col{i + 1}"): r[i] for i in range(len(head)) if r[i]}
                dec = (m or rng) and re.search(r"\.(\d+)", (m or rng).group(1))
                if m and dec and len(dec.group(1)) > 3:
                    continue  # absurd precision: a computed or plotted value, not a reported burst size
                if m:
                    colvals.append({"value": num(m.group(1)), "lo": None, "hi": None,
                                    "sd": num(m.group(2)) if m.group(2) else None,
                                    "match": cell, "how": "table", "label": label, "header": head[c], "row_cells": cells})
                elif rng:
                    colvals.append({"value": None, "lo": num(rng.group(1)), "hi": num(rng.group(2)), "sd": None,
                                    "match": cell, "how": "table-range", "label": label, "header": head[c], "row_cells": cells})
            if len(colvals) > cap:
                SKIPPED_TABLES.append({"tag": tag, "header": head[c], "n_values": len(colvals)})
                continue
            out.extend(colvals)
        break
    return out


def paper_flags(root):
    t = text(root).lower()
    return {
        "one_step": bool(re.search(r"one[-‐‑– ]?step (?:growth|curve|assay|kinetic|experiment)|single[-‐‑– ]?step growth|\bosgc\b|\b1[-‐‑– ]step growth", t)),
        "in_situ": bool(re.search(r"visibly infected|frequency of infected cells|\bfic\b|\bfvic\b|virus-like particles inside|transmission electron microscopy of (?:bacterio|prokaryo)", t)),
        "phage_words": len(re.findall(r"phage", t)),
        "article_type": root.get("article-type"),
        "phage_in_title_abstract": bool(re.search(r"phage", " ".join(
            text(e) for e in [*root.iter("article-title")][:1] + [*root.iter("abstract")]), re.I)),
    }


def main(work):
    meta = json.loads((work / "papers.json").read_text())
    out = []
    for p in meta["papers"]:
        f = work / "xml" / f"{p['pmcid']}.xml"
        if not f.exists() or f.stat().st_size == 0:
            continue
        try:
            root = ET.parse(f).getroot()
        except ET.ParseError:
            continue
        flags = paper_flags(root)
        seen = set()
        for kind, what, el in walk(root):
            if what == "table":
                for v in table_values(el):
                    out.append({**v, "pmcid": p["pmcid"], "section": kind, "where": "table", "source_file": "",
                                "sentence": f"[table row '{v.pop('label')}', column '{v.pop('header')}'] {v['match']}",
                                "cites": False, "model": False, "compare": False, "moi": False, **flags})
                continue
            for s, cites in sentences(el):
                if not (BURST.search(s) or YIELD.search(s)):
                    continue
                if s in seen:
                    continue
                seen.add(s)
                for v in values_in(s):
                    out.append({**v, "pmcid": p["pmcid"], "section": kind, "where": what, "source_file": "", "sentence": s,
                                "cites": cites, "model": bool(FLAG_MODEL.search(s)), "compare": bool(FLAG_COMPARE.search(s)),
                                "moi": bool(FLAG_MOI.search(s)) and not BURST.search(s), **flags})
    (work / "values_raw.json").write_text(json.dumps(out))
    print(len(out), "values from", len({v["pmcid"] for v in out}), "papers")


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
