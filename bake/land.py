"""Run python3 bake/land.py to rebuild the 1024 × 512 globe mask using only Python's standard library."""

# Made with Natural Earth. Public-domain 1:50m physical vectors, land 4.1.0
# and lakes 5.0.0, by Tom Patterson, Nathaniel Vaughn Kelso and contributors.
# https://www.naturalearthdata.com/downloads/50m-physical-vectors/
# https://www.naturalearthdata.com/about/terms-of-use/

import gzip
import hashlib
import math
import struct
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://naturalearth.s3.amazonaws.com/50m_physical/"
HASHES = {
    "land": "0b8e670cf80dce9cbebe2a193bc44ba5602758c22e1fa603980553646d7ff162",
    "lakes": "f28d42c286d96b57a17aac2cbeb432f8c65532c20063495711fbc64e24666df3",
}
W, H, S = 1024, 512, 8


def polygons(layer):
    """Read ESRI Polygon records from a verified Natural Earth shapefile."""
    cache = ROOT / "work/earth-vectors" / (layer + ".zip")
    stem = "ne_50m_" + layer
    if not cache.exists():
        cache.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(BASE + stem + ".zip", timeout=60) as response:
            cache.write_bytes(response.read())
    if hashlib.sha256(cache.read_bytes()).hexdigest() != HASHES[layer]:
        raise ValueError(f"Unexpected Natural Earth archive: {cache}")
    with zipfile.ZipFile(cache) as z:
        shp = z.read(stem + ".shp")
    pos = 100
    while pos < len(shp):
        words = struct.unpack_from(">I", shp, pos + 4)[0]
        pos += 8
        if struct.unpack_from("<I", shp, pos)[0] != 5:
            raise ValueError("Expected a polygon")
        parts, count = struct.unpack_from("<II", shp, pos + 36)
        starts = struct.unpack_from(f"<{parts}I", shp, pos + 44) + (count,)
        coords = memoryview(shp)[pos + 44 + 4 * parts:pos + 2 * words]
        points = [((lon + 180) * W * S / 360, (90 - lat) * H * S / 180)
                  for lon, lat in struct.iter_unpack("<dd", coords)]
        yield [points[a:b] for a, b in zip(starts, starts[1:])]
        pos += 2 * words


def rasterize(grid, layer, value):
    # Even-odd scan conversion preserves holes. Evaluate at subpixel centers.
    for polygon in polygons(layer):
        crossings = defaultdict(list)
        for ring in polygon:
            for (x, y), (u, v) in zip(ring, ring[1:]):
                start = max(0, math.ceil(min(y, v) - .5))
                stop = min(H * S, math.ceil(max(y, v) - .5))
                for row in range(start, stop):
                    a = x + (row + .5 - y) * (u - x) / (v - y)
                    crossings[row].append(max(0, min(W * S, math.ceil(a - .5))))
        for row, xs in crossings.items():
            xs.sort()
            if len(xs) % 2:
                raise ValueError("Unpaired crossing")
            for a, b in zip(xs[::2], xs[1::2]):
                grid[row][a:b] = value * (b - a)


def main():
    grid = [bytearray(W * S) for _ in range(H * S)]
    rasterize(grid, "land", b"\x01")
    rasterize(grid, "lakes", b"\x00")
    # Row-major, north first, west to east from -180 degrees. One byte per
    # texel, 0 = water and 255 = land, with area coverage at the coasts.
    raw = bytearray()
    for y in range(0, H * S, S):
        line = list(map(sum, zip(*grid[y:y+S])))
        raw.extend((sum(line[x:x+S]) * 255 + S*S//2) // (S*S) for x in range(0, W*S, S))
    output = ROOT / "public/land.gz"
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("wb") as f, gzip.GzipFile(filename="", mode="wb", fileobj=f, mtime=0) as gz:
        gz.write(raw)
    print(f"{len(raw)} bytes, {output.stat().st_size} after gzip")
    print(f"Raw SHA-256 {hashlib.sha256(raw).hexdigest()}")


if __name__ == "__main__":
    main()
