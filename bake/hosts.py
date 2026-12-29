"""Bake NASA Exoplanet Archive host systems into public/hosts.gz. See HOSTS.md."""

import argparse
import csv
import gzip
import hashlib
import io
import json
import math
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

from local import PC_TO_KLY, project

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "work/hosts/pscomppars.csv"
TARGET = ROOT / "public/hosts.gz"
FIELDS = (
    "hostname,pl_letter,ra,dec,sy_dist,st_teff,pl_orbper,pl_orbsmax,pl_rade,"
    "pl_orbperlim,pl_orbsmaxlim,pl_radelim,st_tefflim,sy_distlim,pl_controv_flag"
)
SOURCE = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?" + urllib.parse.urlencode({
    "query": f"select {FIELDS} from pscomppars", "format": "csv"
})
FEATURED = {name.casefold() for name in (
    "TRAPPIST-1", "Kepler-90", "KOI-351", "Proxima Cen", "Proxima Centauri",
    "55 Cnc", "55 Cancri", "HR 8799", "SWEEPS-11", "WASP-17", "Kepler-16",
)}


def measurement(row, field):
    """Ignore missing values and one-sided limits."""
    if not row[field] or float(row[field + "lim"] or "nan") != 0:
        return None
    value = float(row[field])
    return value if math.isfinite(value) and value > 0 else None


def catalogue(raw):
    rows = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    if rows.fieldnames != FIELDS.split(","):
        raise ValueError("Unexpected NASA TAP response")
    groups = defaultdict(list)
    for row in rows:
        name = row["hostname"].strip()
        if not name or name.casefold() in FEATURED or row["pl_controv_flag"] != "0":
            continue
        pc, period = measurement(row, "sy_dist"), measurement(row, "pl_orbper")
        if not pc or not period or not row["ra"] or not row["dec"]:
            continue
        ra, dec = float(row["ra"]), float(row["dec"])
        if not (0 <= ra < 360 and -90 <= dec <= 90):
            continue
        planet = [row["pl_letter"], period, measurement(row, "pl_orbsmax"),
                  measurement(row, "pl_rade")]
        groups[name].append((planet, measurement(row, "st_teff"), (ra, dec, pc)))

    hosts = []
    for name, entries in groups.items():
        entries.sort(key=lambda e: (e[0][1], e[0][0]))
        planets = [e[0] for e in entries]
        if len(set(p[0] for p in planets if p[0])) != len(planets):
            raise ValueError(f"Missing or duplicate planet letter for {name}")
        if len({e[2] for e in entries}) != 1:
            raise ValueError(f"Inconsistent positions for {name}")
        temperature = next((t for _, t, _ in entries if t is not None), None)
        ra, dec, pc = entries[0][2]
        x, y, z = project(math.radians(ra), math.radians(dec), pc)
        # Mirror local.bin's x and add the Sun, matching scatter() in engine.js.
        hosts.append([name, round(-x, 9), round(y + 0.02, 9), round(z + 26.6, 9),
                      round(pc * PC_TO_KLY * 1000, 6), temperature, planets])
    return sorted(hosts, key=lambda h: (h[4], h[0]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="replace cached NASA data")
    args = parser.parse_args()
    if args.refresh or not CACHE.exists():
        with urllib.request.urlopen(SOURCE, timeout=90) as response:
            raw = response.read()
    else:
        raw = CACHE.read_bytes()
    hosts = catalogue(raw)
    if len(hosts) < 4000:
        raise ValueError(f"Possibly truncated response with only {len(hosts)} hosts")
    data = json.dumps(hosts, separators=(",", ":"), allow_nan=False).encode()
    packed = gzip.compress(data, compresslevel=9, mtime=0)
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_bytes(raw)
    TARGET.write_bytes(packed)
    print(f"{len(hosts)} hosts, {sum(len(h[6]) for h in hosts)} planets, {len(packed)} bytes")
    print(f"CSV SHA-256  {hashlib.sha256(raw).hexdigest()}")
    print(f"JSON SHA-256 {hashlib.sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
