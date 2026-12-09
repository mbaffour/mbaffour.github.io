"""Download the supplementary files of the screened papers from the PMC Open Access dataset on S3.

Only data-bearing file types are fetched (spreadsheets, text, Word, PDF and zip archives);
images and videos are skipped. Files are untrusted data: they are written under
WORK/supp/<PMCID>/ and only ever parsed, never opened with anything that runs code.

Usage: python 06_supplements_download.py WORK   (reads WORK/xml/*.xml)
Writes WORK/supp/<PMCID>/<file> and WORK/supp_manifest.json
"""
import json, re, sys, time, pathlib, urllib.request, urllib.parse, concurrent.futures as cf
import xml.etree.ElementTree as ET

S3 = "https://pmc-oa-opendata.s3.amazonaws.com"
XL = "{http://www.w3.org/1999/xlink}href"
KEEP = {"xlsx", "xls", "csv", "tsv", "txt", "docx", "doc", "pdf", "zip", "xlsm", "ods", "odt", "rtf", "htm", "html"}
MAX_BYTES = 60_000_000


def get(url, tries=5):
    err = None
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                raise
            err = e
        except Exception as e:
            err = e
        time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url}: {err}")


def listing(pmcid):
    """Keys stored under the paper's latest version, e.g. PMC123.2/file.xlsx -> {file.xlsx: key, ...}."""
    q = urllib.parse.urlencode({"list-type": "2", "prefix": pmcid + ".", "max-keys": "1000"})
    xml = get(f"{S3}/?{q}").decode()
    keys = re.findall(r"<Key>([^<]+)</Key>", xml)
    sizes = [int(s) for s in re.findall(r"<Size>(\d+)</Size>", xml)]
    best = {}
    for k, s in zip(keys, sizes):
        ver, name = k.split("/", 1) if "/" in k else (k, "")
        v = int(ver.split(".")[-1]) if ver.split(".")[-1].isdigit() else 0
        if name and (name not in best or v > best[name][1]):
            best[name] = (k, v, s)
    return {n: (k, s) for n, (k, v, s) in best.items()}


def supp_names(f):
    r = ET.parse(f).getroot()
    out = []
    for s in r.iter("supplementary-material"):
        label = " ".join("".join(e.itertext()) for e in s if e.tag in ("label", "caption"))[:300]
        for m in s.iter():
            h = m.get(XL)
            if h:
                out.append((h.split("/")[-1], re.sub(r"\s+", " ", label).strip()))
    return out


def one(work, f):
    pmcid = f.stem
    names = supp_names(f)
    want = [(n, lab) for n, lab in names if n.rsplit(".", 1)[-1].lower() in KEEP]
    rec = {"pmcid": pmcid, "n_supplements": len(names), "files": []}
    if not want:
        return rec
    try:
        keys = listing(pmcid)
    except Exception as e:
        rec["error"] = f"listing failed: {e}"
        return rec
    d = work / "supp" / pmcid
    for n, lab in want:
        entry = {"name": n, "label": lab}
        if n not in keys:
            entry["status"] = "not in open-access dataset"
        elif keys[n][1] > MAX_BYTES:
            entry["status"] = f"skipped, {keys[n][1]} bytes"
        else:
            safe = re.sub(r"[^\w.\-]", "_", n)
            p = d / safe
            if not p.exists():
                try:
                    data = get(f"{S3}/{urllib.parse.quote(keys[n][0])}")
                    d.mkdir(parents=True, exist_ok=True)
                    p.write_bytes(data)
                except Exception as e:
                    entry["status"] = f"download failed: {e}"
                    rec["files"].append(entry)
                    continue
            entry.update(status="ok", path=str(p.relative_to(work)), bytes=p.stat().st_size, s3_key=keys[n][0])
        rec["files"].append(entry)
    return rec


if __name__ == "__main__":
    work = pathlib.Path(sys.argv[1])
    files = sorted((work / "xml").glob("*.xml"))
    out = []
    with cf.ThreadPoolExecutor(8) as ex:
        for i, rec in enumerate(ex.map(lambda f: one(work, f), files)):
            out.append(rec)
            if i % 200 == 0:
                print(i, "of", len(files), flush=True)
    (work / "supp_manifest.json").write_text(json.dumps(out))
    ok = sum(e.get("status") == "ok" for r in out for e in r["files"])
    tot = sum(len(r["files"]) for r in out)
    print("files ok", ok, "of", tot, "wanted; papers with supplements", sum(r["n_supplements"] > 0 for r in out))
