# Additional planetary systems

[hosts.gz](public/hosts.gz) bundles **4,476 hosts and 6,018 planets** from the NASA Exoplanet Archive’s [Planetary Systems Composite Parameters table](https://doi.org/10.26133/NEA13) (`pscomppars`). The snapshot was retrieved from the [TAP service](https://exoplanetarchive.ipac.caltech.edu/TAP/sync) on 2026-12-29 UTC. The viewer reads this file locally without contacting the archive.

## Selection

The archive returned 6,488 planet rows. The baker excluded 59 flagged as controversial, then 28 without distance, 348 without orbital period and six with only a period limit. It requires valid sky coordinates, a positive distance and a positive period.

The viewer handles eight featured systems separately. Removing their 29 planet rows avoids duplicates. The baker matches whole hostnames case-insensitively, including aliases for Kepler-90 (KOI-351), Proxima Centauri (Proxima Cen) and 55 Cancri (55 Cnc). The other featured hosts are TRAPPIST-1, HR 8799, SWEEPS-11, WASP-17 and Kepler-16. Distinct components such as 55 Cnc B stay in the catalogue.

The remaining sample includes 1,038 hosts with multiple qualifying planets. Some systems have additional companions without measured periods. Discovery methods strongly favor some types of planets and sky regions. The composite table combines different publications and may include calculated values, especially planet radii. The orbits are illustrative and the data do not establish the current phase of a planet.

## File format

The gzip stream contains one UTF-8 JSON array. Each host has this layout, with a nested array of planet records.

```text
[hostname, x, y, z, distanceLy, starTemperatureK, [
  [planetLetter, periodDays, semiMajorAxisAu, radiusEarth],
  ...
]]
```

Hosts are sorted by increasing distance from the Sun, then by name. Planets are sorted by increasing period, then by letter. The archive’s `sy_dist` is converted from parsecs using 3.261563777167433 light-years per parsec. Coordinates use the renderer’s galactocentric kilolight-years. The baker projects `ra` and `dec` in degrees with the [local star rotation](bake/local.py), flips x and translates by the Sun’s position just as [the renderer](public/engine.js) does. For Galactic longitude ℓ, latitude b and heliocentric distance d in kilolight-years, the result is

```text
x =       − d cos(b) sin(ℓ)
y =  0.02 + d sin(b)
z = 26.6  − d cos(b) cos(ℓ)
```

Positions are rounded to nine decimal places and distances to six for rendering. These digits do not express measurement accuracy. The bundled directions agree with the archive’s independently queried `glon` and `glat` to within 0.05 arcseconds.

The host’s effective temperature uses the first available `st_teff` in planet order because references can differ between rows. Each planet retains `pl_letter`, `pl_orbper` in days, `pl_orbsmax` in astronomical units and `pl_rade` in Earth radii. Missing values and one-sided limits use JSON `null` for 18 temperatures, 491 semimajor axes and 42 radii.

## Rebuild

Run `python3 bake/hosts.py` from the repository root. It uses the Python standard library and caches the archive CSV under `work/hosts/`. Run `python3 bake/hosts.py --refresh` to query the live archive again. The query and field names are in [hosts.py](bake/hosts.py). Updates to the archive or its row order may change the checksums.

| Snapshot | SHA-256 |
| --- | --- |
| Source CSV | `97c8149747d97843088d7723e259fa7fcf8a42d406887a8f06c22104a7e11640` |
| Uncompressed JSON | `dc012eb1a4d55d7ce7ad8f4e8ae64a35cc05b5ed2863f9416afc659f41ff61d3` |

## Acknowledgment

This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program.
