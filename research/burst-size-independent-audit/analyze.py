#!/usr/bin/env python3
"""Paper-weighted descriptive replication and selection stress test.

Reads the published compilation; does not re-extract results or classify assays.
No external packages, no network calls, no per-phage outputs.
"""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
from pathlib import Path
import json
import math
import random
import statistics as st

SNAPSHOT = '4c210cc00930af33ad234d3ffe41a1525dd3e950'
EXPECTED_INPUT_SHA256 = (
    'aa59178b4611be900fe7341c490d8c4e050c1e09644183359f4f3f66f98c4166',
    'ec3918d846426e7e23d551b9e175819d9c8693ddb0770c86378e1fba6b01ebd4',
)
DRAWS = 10_000
SEED = 3471

def rows(path, required):
    with Path(path).open(encoding='utf-8', newline='') as file:
        table = csv.DictReader(file)
        missing = set(required) - set(table.fieldnames or [])
        if missing:
            raise ValueError(f'{path}: missing fields {sorted(missing)}')
        return list(table)

def quantile(sorted_values, p):
    """Linear interpolation, position (n-1)*p."""
    a = (len(sorted_values) - 1) * p
    lo = math.floor(a)
    hi = math.ceil(a)
    return sorted_values[lo] + (a - lo) * (sorted_values[hi] - sorted_values[lo])

def paper_values(records):
    grouped = defaultdict(list)
    for row in records:
        pmcid, value = row['pmcid'].strip(), float(row['value'])
        if not pmcid or not math.isfinite(value) or value <= 0:
            raise ValueError('Expected a PMCID and a finite positive value on every row')
        grouped[pmcid].append(value)
    return {key: st.median(vals) for key, vals in sorted(grouped.items())}

def describe(vals):
    x = sorted(vals)
    return dict(n=len(x), p05=quantile(x,.05), p25=quantile(x,.25),
                median=st.median(x), p75=quantile(x,.75), p95=quantile(x,.95),
                geometric_mean=st.geometric_mean(x), arithmetic_mean=st.mean(x))

def bootstrap_interval(vals):
    x = sorted(vals)
    randomizer = random.Random(SEED)
    draws = sorted(st.median(randomizer.choices(x, k=len(x))) for _ in range(DRAWS))
    return [quantile(draws, .025), quantile(draws, .975)]

def median_bounds(x, missing):
    # Under an arbitrary missingness scenario, every unobserved paper median can
    # fall below or above the observed values. Return None if the bound depends
    # on an unobserved value, rather than assigning a stand-in numeric value.
    if not x or missing < 0:
        raise ValueError('Expected nonempty values and a nonnegative missing count')
    n = len(x)
    size = n + missing
    ix = ((size-1)//2, size//2)
    lo = [i-missing for i in ix]
    return [st.mean(x[i] for i in lo) if lo[0] >= 0 else None,
            st.mean(x[i] for i in ix) if ix[1] < n else None]

def analyze(master, validation):
    r = rows(master, ['pmcid','source','value','origin','section'])
    checks = rows(validation, ['pmcid','verdict','origin','source'])
    all_papers = paper_values(r)
    lab = [row for row in r if row['source'] == 'lab']
    papers = paper_values(lab)
    x = sorted(papers.values())
    cohorts = {
        'all_lab_tagged':lab,
        'main_text_only':[q for q in lab if q['origin']=='main text'],
        'omit_abstract_rows':[q for q in lab if q['section'].strip().lower()!='abstract'],
        'main_text_and_omit_abstract_rows':[q for q in lab if q['origin']=='main text'
                                           and q['section'].strip().lower()!='abstract'],
    }
    sensitivity = {}
    for label, cohort in cohorts.items():
        p = paper_values(cohort)
        sensitivity[label] = {'rows':len(cohort),'papers':len(p),
                              'papers_lost':len(papers.keys()-p.keys()),
                              'baseline_median_for_same_papers':st.median(papers[k] for k in p),
                              'remaining_paper_medians_changed':sum(p[k]!=papers[k] for k in p),
                              'distribution_of_paper_medians':describe(p.values())}
    single = Counter(row['pmcid'] for row in lab)
    omit_one = [st.median(x[:i]+x[i+1:]) for i in range(len(x))]
    validation_by_origin = defaultdict(Counter)
    for row in checks:
        validation_by_origin[row['origin']][row['verdict']] += 1
    return {
        'source_commit':SNAPSHOT,
        'input_sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest()
                        for p in map(Path, (master,validation))},
        'all_source_rows':len(r),'all_source_papers':len(all_papers),
        'lab_row_weighted':describe(float(q['value']) for q in lab),
        'lab_paper_weighted':describe(x),
        'lab_single_row_papers':sum(n==1 for n in single.values()),
        'bootstrap':{'draws':DRAWS,'seed':SEED,'percentile_ci95':bootstrap_interval(x)},
        'leave_one_paper_out_median_range':[min(omit_one),max(omit_one)],
        'provenance_sensitivity':sensitivity,
        'missing_paper_scenarios':[dict(missing_as_share_of_observed=f,
                  hypothetical_additional_papers=round(f*len(x)),
                  median_bounds=median_bounds(x,round(f*len(x))))
                  for f in (.05,.10,.25,.50)],
        'validation_labels':{'rows':len(checks),'papers':len({q['pmcid'] for q in checks}),
                             'by_verdict':dict(Counter(q['verdict'] for q in checks)),
                             'by_origin':dict(validation_by_origin)},
    }

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--master',type=Path,required=True)
    p.add_argument('--validation',type=Path,required=True)
    out = p.parse_args()
    paths = (out.master, out.validation)
    for path, expected in zip(paths, EXPECTED_INPUT_SHA256):
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            p.error(f'{path}: does not match the pinned inputs; use the files at {SNAPSHOT}')
    print(json.dumps(analyze(*paths), indent=2, sort_keys=True))

if __name__ == '__main__':
    main()
