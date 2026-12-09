"""Harvest open-access papers that report a phage burst size.

The list of papers comes from a Europe PMC search (QUERY below); the full texts come from
NCBI PMC (E-utilities efetch, 50 articles per request), which is faster and more reliable
than fetching them one by one from Europe PMC.
Writes papers.json (metadata) and one full-text JATS XML per paper into OUT_DIR/xml/.
Usage: python 01_harvest.py OUT_DIR [--skip-search]
"""
import json, re, sys, time, pathlib
import urllib.request, urllib.parse

API = "https://www.ebi.ac.uk/europepmc/webservices/rest"
QUERY = ('"burst size" AND (phage OR bacteriophage OR bacteriophages OR phages) '
         'AND OPEN_ACCESS:y AND IN_EPMC:y')


def get(url, tries=6):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return r.read()
        except Exception as e:  # network flakiness: back off and retry
            err = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url}: {err}")


def search():
    rows, cursor = [], "*"
    while True:
        q = urllib.parse.urlencode({"query": QUERY, "format": "json", "pageSize": 1000,
                                    "resultType": "core", "cursorMark": cursor})
        d = json.loads(get(f"{API}/search?{q}"))
        for r in d["resultList"]["result"]:
            if not r.get("pmcid"):
                continue
            rows.append({k: r.get(k) for k in ("pmcid", "pmid", "doi", "title", "pubYear",
                                               "authorString", "pubType")}
                        | {"journal": (r.get("journalInfo") or {}).get("journal", {}).get("title")})
        nxt = d.get("nextCursorMark")
        print(len(rows), "of", d["hitCount"], flush=True)
        if not nxt or nxt == cursor or not d["resultList"]["result"]:
            return rows, d["hitCount"]
        cursor = nxt


EFETCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"


def fetch_batch(out, ids):
    """Fetch up to 50 PMC articles in one request and split them into one file each."""
    q = urllib.parse.urlencode({"db": "pmc", "id": ",".join(i[3:] for i in ids), "tool": "burst-size-compilation"})
    xml = get(f"{EFETCH}?{q}").decode("utf-8")
    got = 0
    for art in re.findall(r"<article\b.*?</article>", xml, flags=re.S):
        m = re.search(r'<article-id pub-id-type="pmc(?:id)?">(?:PMC)?(\d+)</article-id>', art)
        if m:
            (out / f"PMC{m.group(1)}.xml").write_text(art)
            got += 1
    return got


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1]); xml = out / "xml"; xml.mkdir(parents=True, exist_ok=True)
    if "--skip-search" in sys.argv:
        rows = json.loads((out / "papers.json").read_text())["papers"]
    else:
        rows, hits = search()
        (out / "papers.json").write_text(json.dumps({"query": QUERY, "hitCount": hits,
                                                     "date": time.strftime("%Y-%m-%d"), "papers": rows}))
    todo = [p["pmcid"] for p in rows if not (xml / f"{p['pmcid']}.xml").exists()]
    for i in range(0, len(todo), 50):
        fetch_batch(xml, todo[i:i + 50])
        time.sleep(0.4)  # NCBI asks for at most 3 requests per second without an API key
        print("batch", i // 50 + 1, "of", (len(todo) + 49) // 50, flush=True)
    have = {f.stem for f in xml.glob("*.xml")}
    bad = [p["pmcid"] for p in rows if p["pmcid"] not in have]
    print("downloaded", len(rows) - len(bad), "failed", len(bad), bad[:20])
