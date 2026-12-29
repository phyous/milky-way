"""Bake the Solar-neighborhood HYG sample into public/local.bin. See LOCAL.md."""

import csv
import hashlib
import math
import struct
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (
    "https://raw.githubusercontent.com/astronexus/HYG-Database/"
    "c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/hygdata_v41.csv"
)
CHECKSUM = "d9f69fd86bbf90a4e4d52b4c5c53eacfa6dfc0bfdef85bfd94f095e0bebe4ebd"
PC_TO_KLY = 0.003261563777167433
RECORD = struct.Struct("<5f")
# Standard ICRS-to-Galactic rotation, rows in scene order +Ygal, +Zgal, -Xgal.
FRAME = (
    (0.4941094278755837, -0.4448296299600112, 0.7469822444972189),
    (-0.8676661490190047, -0.1980763734312015, 0.4559837761750669),
    (0.0548755604162154, 0.8734370902348850, 0.4838350155487132),
)
LANDMARKS = ("Proxima Centauri", "Rigil Kentaurus", "Sirius", "Vega", "Polaris",
             "Betelgeuse", "Antares", "Rigel", "Deneb", "Alnilam", "Aldebaran")


def source_file():
    path = ROOT / "work/local/hygdata_v41.csv"
    if not path.exists():
        path.parent.mkdir(exist_ok=True, parents=True)
        with urllib.request.urlopen(SOURCE, timeout=90) as response:
            raw = response.read()
        if hashlib.sha256(raw).hexdigest() != CHECKSUM:
            raise ValueError("Source differs from HYG 4.1")
        path.write_bytes(raw)
    elif hashlib.sha256(path.read_bytes()).hexdigest() != CHECKSUM:
        raise ValueError(f"Unrecognized source, check {path}")
    return path


def project(ra, dec, parsecs):
    c = math.cos(dec)
    direction = (c * math.cos(ra), c * math.sin(ra), math.sin(dec))
    return tuple(parsecs * PC_TO_KLY * sum(a*b for a, b in zip(row, direction))
                 for row in FRAME)


def stars(path):
    keys = ("dist", "mag", "absmag", "ci", "rarad", "decrad")
    with path.open(encoding="utf-8", newline="") as source:
        for row in csv.DictReader(source):
            if not all(row[k] for k in keys):
                continue
            values = tuple(float(row[k]) for k in keys)
            if not all(map(math.isfinite, values)):
                continue
            pc, apparent, absolute, bv, ra, dec = values
            # Exclude Sol, unknown distances (HYG uses 100000 pc), and the
            # much noisier distant sample except where bright on Earth's sky.
            if not (0 < pc <= 1000 and (pc <= 250 or apparent <= 6.5)):
                continue
            xyz = project(ra, dec, pc)
            yield apparent, int(row["id"]), row["proper"], (*xyz, absolute, bv)


def main():
    sample = sorted(stars(source_file()))
    if len(sample) != 68559:
        raise ValueError(f"Unexpected star count {len(sample)}")
    binary = bytearray()
    for index, (apparent, ident, name, values) in enumerate(sample):
        record = RECORD.pack(*values)
        binary.extend(record)
        if name in LANDMARKS:
            x, y, z, m, bv = RECORD.unpack(record)
            print(f"| {name} | {index} | {ident} | {x:.9f} | {y:.9f} | {z:.9f} | {m:.3f} | {bv:.3f} |")
    target = ROOT / "public/local.bin"
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(binary)
    print(f"{len(sample)} records, {len(binary)} bytes")
    print(f"SHA-256 {hashlib.sha256(binary).hexdigest()}")


if __name__ == "__main__":
    main()
