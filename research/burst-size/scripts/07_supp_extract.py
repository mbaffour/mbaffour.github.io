"""Extract burst-size values from supplementary files.

Spreadsheets (xlsx, xls, ods, csv, tsv): every sheet is scanned for a column (or, transposed,
a row) headed 'burst'. Word files (docx; doc/rtf/odt after conversion to docx by LibreOffice
in headless mode, macros off) and PDFs: tables with a 'burst' header and sentences that
mention a burst size. Zip archives are opened in memory and their data files handled the same
way. The same sentence and table rules as for the main text (02_extract.py) are used, so the
same inclusion rules apply later (03_select.py).

Supplementary files are untrusted data; they are only parsed.
Usage: python 07_supp_extract.py WORK   (reads WORK/supp_manifest.json, WORK/supp/)
Writes WORK/values_supp.json
"""
import io, json, re, sys, zipfile, pathlib, subprocess, tempfile, importlib, concurrent.futures as cf, warnings
sys.path.insert(0, str(pathlib.Path(__file__).parent))
X = importlib.import_module("02_extract")
warnings.filterwarnings("ignore")
import logging
for _n in ("pdfminer", "pdfplumber", "openpyxl"):
    logging.getLogger(_n).setLevel(logging.ERROR)
SUPP_CAP = 250  # max burst values from one table column in a supplement; above this it is a data dump

class _Tag:
    v = ""
    def set(self, x): _Tag.v = x
    def get(self): return _Tag.v
TAG = _Tag()

CITE = re.compile(r"\bet al\b|\[\d+(?:\s*[,–-]\s*\d+)*\]|\(\w+ (?:and \w+ )?\d{4}\)")
MAX_MEMBER = 60_000_000


def split_sentences(t):
    t = re.sub(r"\s+", " ", t)
    out, buf = [], ""
    for piece in re.split(r"(?<=[.!?])\s+(?=[A-Z(\[])", t):
        buf = (buf + " " + piece).strip() if buf else piece
        if X.ABBREV.search(buf):
            continue
        out.append(buf); buf = ""
    if buf:
        out.append(buf)
    return out


def from_text(t):
    out = []
    for s in split_sentences(t):
        if not (X.BURST.search(s) or X.YIELD.search(s)) or len(s) > 1500:
            continue
        for v in X.values_in(s):
            out.append({**v, "where": "supplement text", "sentence": s, "cites": bool(CITE.search(s)),
                        "model": bool(X.FLAG_MODEL.search(s)), "compare": bool(X.FLAG_COMPARE.search(s)), "moi": False})
    return out


def from_rows(rows, where, sheet="", tag=""):
    vals = X.rows_values(rows, max_header_row=12, cap=SUPP_CAP, tag=tag + "|" + sheet)
    if not vals and rows:
        width = max((len(r) for r in rows), default=0)
        t = [[(r[i] if i < len(r) else "") for r in rows] for i in range(width)]  # transposed table
        vals = X.rows_values(t, max_header_row=3, cap=SUPP_CAP, tag=tag + "|" + sheet + "|T")
    out = []
    for v in vals:
        label, head = v.pop("label"), v.pop("header")
        out.append({**v, "where": where, "sentence": f"[{('sheet ' + repr(sheet) + ', ') if sheet else ''}row '{label}', column '{head}'] {v['match']}",
                    "cites": False, "model": False, "compare": False, "moi": False})
    return out


def cellstr(x):
    if x is None:
        return ""
    if isinstance(x, float) and x == int(x) and abs(x) < 1e15:
        return str(int(x))
    return str(x)


def spreadsheet(data, ext):
    import pandas as pd
    out = []
    if ext in ("csv", "tsv", "txt"):
        txt = data.decode("utf-8", "replace")
        sep = "\t" if ext == "tsv" or txt.count("\t") > txt.count(",") else ","
        rows = [l.split(sep) for l in txt.splitlines()]
        return from_rows(rows, "supplement table", tag=TAG.get()) + (from_text(txt) if ext == "txt" else [])
    engine = {"xls": "xlrd", "ods": "odf"}.get(ext, "openpyxl")
    try:
        sheets = pd.read_excel(io.BytesIO(data), sheet_name=None, header=None, engine=engine)
    except Exception:
        return []
    for name, df in sheets.items():
        rows = [[cellstr(x) if not (isinstance(x, float) and x != x) else "" for x in r] for r in df.itertuples(index=False)]
        if not any("burst" in c.lower() for r in rows for c in r):
            continue
        out += from_rows(rows, "supplement table", name, tag=TAG.get())
        # free text inside cells (e.g. notes) that states a burst size
        for r in rows:
            for c in r:
                if len(c) > 40 and X.BURST.search(c):
                    out += from_text(c)
    return out


def docx(data):
    import docx as D
    try:
        doc = D.Document(io.BytesIO(data))
    except Exception:
        return []
    out = from_text("\n".join(p.text for p in doc.paragraphs))
    for t in doc.tables:
        rows = [[c.text for c in r.cells] for r in t.rows]
        out += from_rows(rows, "supplement table", tag=TAG.get())
    return out


def pdf(data):
    out = []
    with tempfile.TemporaryDirectory() as d:
        p = pathlib.Path(d) / "f.pdf"
        p.write_bytes(data)
        try:
            txt = subprocess.run(["pdftotext", "-q", str(p), "-"], capture_output=True, timeout=120).stdout.decode("utf-8", "replace")
        except Exception:
            return []
        if "burst" not in txt.lower():
            return []
        out += from_text(txt.replace("-\n", "").replace("\n", " "))
        try:
            import pdfplumber
            with pdfplumber.open(str(p)) as pdfh:
                for page in pdfh.pages[:200]:
                    pt = page.extract_text() or ""
                    if "burst" not in pt.lower():
                        continue
                    for t in page.extract_tables():
                        out += from_rows([[cellstr(c).replace("\n", " ") for c in r] for r in t], "supplement table", tag=TAG.get())
        except Exception:
            pass
    return out


def convert(data, ext):
    """doc/rtf/odt -> docx with LibreOffice (headless; macros are not run on conversion)."""
    with tempfile.TemporaryDirectory() as d:
        p = pathlib.Path(d) / f"f.{ext}"
        p.write_bytes(data)
        try:
            subprocess.run(["soffice", "--headless", "--norestore", f"-env:UserInstallation=file://{d}/lo",
                            "--convert-to", "docx", "--outdir", d, str(p)], capture_output=True, timeout=180)
            q = pathlib.Path(d) / "f.docx"
            return q.read_bytes() if q.exists() else None
        except Exception:
            return None


def handle(data, name, depth=0):
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if ext in ("xlsx", "xlsm", "xls", "ods", "csv", "tsv"):
        return spreadsheet(data, ext)
    if ext == "txt":
        return spreadsheet(data, ext)
    if ext == "docx":
        return docx(data)
    if ext in ("doc", "rtf", "odt"):
        c = convert(data, ext)
        return docx(c) if c else []
    if ext == "pdf":
        return pdf(data)
    if ext in ("htm", "html"):
        return from_text(re.sub(r"<[^>]+>", " ", data.decode("utf-8", "replace")))
    if ext == "zip" and depth == 0:
        out = []
        try:
            z = zipfile.ZipFile(io.BytesIO(data))
        except Exception:
            return []
        for m in z.infolist():
            if m.is_dir() or m.file_size > MAX_MEMBER or "__MACOSX" in m.filename:
                continue
            for v in handle(z.read(m), m.filename, depth + 1):
                v["zip_member"] = m.filename
                out.append(v)
        return out
    return []


def one(work, rec):
    out = []
    skip_start = len(X.SKIPPED_TABLES)
    for f in rec["files"]:
        if f.get("status") != "ok":
            continue
        TAG.set(rec["pmcid"] + "/" + f["name"])
        try:
            vals = handle((work / f["path"]).read_bytes(), f["name"])
        except Exception as e:
            vals = []
        for v in vals:
            v.update(pmcid=rec["pmcid"], section="supplement", source_file=f["name"] + (("::" + v.pop("zip_member")) if "zip_member" in v else ""),
                     supplement_label=f.get("label", ""))
            out.append(v)
    return out, X.SKIPPED_TABLES[skip_start:]


if __name__ == "__main__":
    work = pathlib.Path(sys.argv[1])
    man = json.loads((work / "supp_manifest.json").read_text())
    recs = [r for r in man if any(f.get("status") == "ok" for f in r["files"])]
    out, skipped = [], []
    with cf.ProcessPoolExecutor(6) as ex:
        for i, (vals, sk) in enumerate(ex.map(one, [work] * len(recs), recs, chunksize=4)):
            out += vals; skipped += sk
            if i % 200 == 0:
                print(i, "of", len(recs), len(out), flush=True)
    (work / "values_supp.json").write_text(json.dumps(out))
    (work / "supp_skipped_tables.json").write_text(json.dumps(skipped))
    print("skipped", len(skipped), "data-dump columns")
    print(len(out), "values from", len({v["pmcid"] for v in out}), "papers' supplements")
