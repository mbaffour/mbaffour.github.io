"""Repair a handful of host_species parse errors in the master sheet.

Some species cells captured the word that followed the genus in a sentence that
began mid-word (e.g. "...counts", "...reducers") or an informal descriptor, e.g.
"Salmonella counts", "Salmonella reducers", "Serratia culture". The GENUS in
these rows is correct (and all genus->family->Gram mapping is intact), so only
the species string is wrong. We blank the species for the clearly broken cases,
leaving the genus; those rows then drop out of the species-level figure but stay
in every genus/family/Gram/phylum statistic. "Roseobacter clade" is left as-is
because it is a legitimate informal taxon used by the source papers.

Usage: python 15_cleanup_species.py data/master_burst_sizes.csv
"""
import csv, sys

PATH = sys.argv[1] if len(sys.argv) > 1 else "data/master_burst_sizes.csv"
# species strings that are parse artifacts -> blank the species, keep the genus
BAD_SPECIES = {
    "Salmonella counts", "Salmonella reducers", "Salmonella associated",
    "Serratia culture", "Synechococcus culture", "Rhizobium microvirus",
}

rows = list(csv.DictReader(open(PATH)))
cols = rows[0].keys()
n = 0
for r in rows:
    if r["host_species"].strip() in BAD_SPECIES:
        r["host_species"] = ""        # keep genus, drop the bad species token
        n += 1

with open(PATH, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(cols))
    w.writeheader()
    w.writerows(rows)
print(f"blanked {n} parse-artifact species cells in {PATH}")
