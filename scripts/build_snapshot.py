"""Reproduce the 2026-09-24 atlas from the paper's final AS mapping. Trusted local inputs only."""
import argparse
import base64
import gzip
import json
from pathlib import Path
import pickle
import subprocess

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DEFAULT = ROOT.parent / "transit2/analysis/as_only_inets_20261112T003450"
DATE = "2026-09-24"
SITES = {"local": "CN", "vp1": "FR", "vp2": "US"}
PROTOCOLS = ["icmp", "tcp22", "udp161"]
FRAGMENTS = {"afrag": "AFrag", "frag": "First", "fraglast": "Last"}


def write_json(path, data):
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    path.write_text(text + "\n", encoding="utf-8")
    print(path.name, f"{path.stat().st_size/1024:.1f} KiB")


def variants(meta):
    return [dict(id=m["config_id"], family=FRAGMENTS.get(m["module"], m["family"]),
                 size=m["nominal_size"], control=bool(m["control_module"]))
            for m in meta if m["module_kind"] == "eh"]


def read_targets(folder):
    parts = []
    for vp, site in SITES.items():
        for protocol in PROTOCOLS:
            prefix = folder / f"{vp}_{protocol}"
            with prefix.with_suffix(".pkl").open("rb") as f:
                cache = pickle.load(f)
            frame = cache["targets"][["addr", "dst_as"]].copy()
            assert frame.notna().all().all() and frame["addr"].is_unique and (frame.dst_as > 0).all()
            parts.append((vp, site, protocol, frame, cache["metadata"], prefix.with_suffix(".npz")))
    return parts


def counts(matrix, meta, codes, ngroups, expected, pairs):
    """One row per country+AS. n, ordinary, then triples (EH, control, both)."""
    assert matrix.shape == (len(codes), len(meta))
    arrived = (matrix >= 1) & (matrix <= 5)
    modules = {m["module"]: i for i, m in enumerate(meta)}
    standard = next(i for i, m in enumerate(meta) if m["module_kind"] == "standard")
    def group(mask):
        return np.bincount(codes, weights=mask, minlength=ngroups).astype(np.int64)
    totals = [np.bincount(codes, minlength=ngroups), group(arrived[:, standard])]
    for i, m in enumerate(meta):
        if m["module_kind"] != "eh":
            continue
        key = m["config_id"]
        eh = arrived[:, i]
        ref = expected.loc[key]
        assert len(eh) == ref.n and eh.sum() == ref.arrived, key
        totals.append(group(eh))
        if not m["control_module"]:
            totals.extend([np.zeros(ngroups, dtype=np.int64)] * 2)
            continue
        ctl = arrived[:, modules[m["control_module"]]]
        both = eh & ctl
        pair = pairs.loc[key]
        assert (both.sum(), eh.sum() - both.sum(), ctl.sum() - both.sum(),
                np.count_nonzero(~(eh | ctl))) == (
                    pair.both_arrived, pair.only_eh_arrived, pair.only_control_arrived, pair.neither_arrived), key
        totals.extend([group(ctl), group(both)])
    return np.column_stack(totals)


def build(folder, geo, out):
    parts = read_targets(folder / "survey_cache")
    items = variants(parts[0][4])
    assert len(items) == 47 and all(items == variants(p[4]) for p in parts)
    targets = pd.concat([p[3] for p in parts], ignore_index=True)
    ids, ips = pd.factorize(targets["addr"])
    asns = targets["dst_as"].to_numpy(dtype=np.int64)
    assert (len(targets), len(ips), len(np.unique(asns))) == (1270202, 678865, 18296)
    print(f"{len(ips):,} unique addresses. Looking up IP countries offline.", flush=True)
    locations = json.loads(subprocess.check_output(
        ["node", str(ROOT / "scripts/geocode.cjs"), str(geo)], input="\n".join(ips).encode()))
    addresses = locations.pop("codes")
    assert len(addresses) == len(ips)
    countries = sorted(set(addresses))
    lookup = {cc: i for i, cc in enumerate(countries)}
    geo_ids = np.array([lookup[c] for c in addresses], dtype=np.int64)[ids]
    names = locations["names"]
    networks = json.loads((geo / "peeringdb_2026_09_05.json").read_text())["net"]["data"]
    for row in networks:
        if row.get("name"):
            names[str(row["asn"])] = row["name"].strip()
    labels = {str(n): names[str(n)] for n in np.unique(asns) if str(n) in names}
    print(len(countries), "country codes,", len(labels), "AS names. GeoLite builds:", locations["dates"], flush=True)
    data = dict(date=DATE, transit=4091, countries=countries, variants=items, samples=[], coverage={},
                geoDates=locations["dates"], protocols=PROTOCOLS, sites=list(SITES.values()))
    chunks = []
    def table(name):
        df = pd.read_csv(folder / "aggregates" / f"rq1_{name}_z1.tsv", sep="\t")
        return df[df.module_kind == "eh"].set_index(["vp", "proto", "config_id"]).sort_index()
    expected, pairs = table("outcomes"), table("pairs")
    slices = []
    offset = 0
    for vp, site, proto, frame, meta, file in parts:
        sl = slice(offset, offset + len(frame))
        offset = sl.stop
        slices.append((site, proto, sl))
        encoded = (geo_ids[sl] << 32) + asns[sl]
        groups, inverse = np.unique(encoded, return_inverse=True)
        cc = groups >> 32
        with np.load(file) as raw:
            rows = counts(raw["outcome"], meta, inverse, len(groups), expected.loc[vp, proto], pairs.loc[vp, proto])
        by_country = np.zeros((len(countries), rows.shape[1]), dtype=np.int64)
        np.add.at(by_country, cc, rows)
        regional = {countries[i]: row.tolist() for i, row in enumerate(by_country) if row[0]}
        regional["*"] = rows.sum(axis=0).tolist()
        data["samples"].append(dict(site=site, proto=proto, rows=regional))
        # Country index, destination ASN, then the same fields as a summary row.
        packed = np.column_stack((cc, groups & 0xffffffff, rows)).astype("<u4")
        chunks.append(base64.b64encode(gzip.compress(packed.tobytes(), compresslevel=6, mtime=0)).decode())
        print(site, proto, f"{len(frame):,} cases in {len(groups):,} groups, checked against both paper tables", flush=True)

    # Count distinct targets and ASes over the union of selected strata, without double counting.
    for site in ["*", *SITES.values()]:
        for proto in ["*", *PROTOCOLS]:
            selected = [sl for s, p, sl in slices if site in ("*", s) and proto in ("*", p)]
            def combine(arr):
                return np.concatenate([arr[sl] for sl in selected])
            t, a, g = map(combine, [ids, asns, geo_ids])
            regional = {}
            def distinct(values):
                return np.bincount(np.unique((g << 32) + values) >> 32, minlength=len(countries))
            for i, (n, m) in enumerate(zip(distinct(t), distinct(a))):
                if n:
                    regional[countries[i]] = [int(n), int(m)]
            regional["*"] = [len(np.unique(t)), len(np.unique(a))]
            data["coverage"][site + "/" + proto] = regional
    out.mkdir(parents=True, exist_ok=True)
    write_json(out / "summary.json", data)
    write_json(out / "networks.json", dict(names=labels, chunks=chunks))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--analysis", type=Path, default=DEFAULT)
    parser.add_argument("--geo", type=Path, default=ROOT.parent / "geo")
    parser.add_argument("--out", type=Path, default=ROOT / "snapshots" / DATE)
    args = parser.parse_args()
    build(args.analysis, args.geo, args.out)
