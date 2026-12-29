# Planetary systems

[The bundled catalogue](public/systems.js) contains 37 planets around nine stellar hosts. The viewer can read it offline. Each list runs from the shortest orbital period to the longest. The colors and surface patterns are illustrations. The visual category `kind` makes no claim about a planet’s composition, atmosphere or oceans.

## Planet data

For the Solar System, [JPL’s planetary physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html) supply mean radii and sidereal periods. We divide radii by Earth’s mean radius of 6,371.0084 km and multiply periods by 365.25 days per Julian year. Semimajor axes come from [JPL’s approximate elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html), Table 1 at J2000, with the Earth–Moon barycenter rounded to 1 AU. [NASA’s planet guides](https://science.nasa.gov/solar-system/planets/) give background on the eight worlds.

The other 29 planets come from the [NASA Exoplanet Archive’s Planetary Systems Composite Parameters table](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html). The archive combines published measurements from different studies, so the numbers for one planet can come from separate orbital fits. The archive is operated by the California Institute of Technology under contract with NASA through the Exoplanet Exploration Program.

To check the values and underlying papers, run this query through the [archive’s TAP service](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html). The live catalogue can change.

```sql
SELECT hostname, pl_name, ra, dec, sy_dist, glon, glat, st_spectype,
       pl_orbper, pl_orbsmax, pl_rade, pl_bmasse, pl_bmassprov,
       pl_controv_flag, pl_orbper_reflink, pl_orbsmax_reflink, pl_rade_reflink
FROM pscomppars
WHERE hostname IN ('TRAPPIST-1','KOI-351','Proxima Cen','55 Cnc',
                   'HR 8799','SWEEPS-11','WASP-17','Kepler-16')
ORDER BY hostname, pl_orbper
```

- `days` is the orbital period in Earth days. `au` is the semimajor axis in astronomical units. Values are rounded for display. The scene illustrates the arrangement of orbits. It does not predict the planets’ current positions.
- `radius` is in Earth radii. A value of `null` means the archive only offers a [calculated mass–radius estimate](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_calc.html). This affects Proxima Centauri b and d and 55 Cancri b, c, f and d. The radii for the directly imaged HR 8799 planets depend on atmospheric models, and their century-scale orbital periods are estimates.
- The archive calls Kepler-90 **KOI-351**. The display uses Kepler-90 consistently, preserving the letter of each planet. Proxima Centauri b and d both appear in the archive’s confirmed table with the controversy flag clear. Their radial velocities constrain minimum masses.
- The archive places SWEEPS-11 at 8,500 pc in the Galactic bulge, an approximate survey distance without a quoted uncertainty. Its sky direction is better known than its depth. Its Galactic longitude of 1.27° and latitude of −2.66° place it about 3° from the Galactic center as seen from the Sun.

## Map positions

The archive gives host coordinates in equatorial degrees and distance in parsecs. `distance` holds the distance from the Sun in light-years, rounded after multiplying by 3.261563777. To reproduce the absolute scene coordinates, apply [the same rotation used for local stars](bake/local.py) to the unrounded values, then apply the renderer’s x-axis reversal and add the Sun’s position.

```python
from math import radians
from bake.local import project

x, y, z = project(radians(ra), radians(dec), sy_dist)
pos = [-x, 0.02 + y, 26.6 + z]  # kilolight-years
```

Extra coordinate digits keep nearby markers stable. They do not indicate measurement accuracy. A marker can differ slightly from a point in the [HYG star field](LOCAL.md) because the catalogues use different astrometry and distances.

## Further reading

- [Webb measured the dayside of TRAPPIST-1 b](https://science.nasa.gov/missions/webb/nasas-webb-measures-the-temperature-of-a-rocky-exoplanet/). ESO describes the [seven planets](https://www.eso.org/public/news/eso1706/) and the [discovery of Proxima Centauri b](https://www.eso.org/public/news/eso1629/). Being in a habitable zone leaves the presence of surface water an open question.
- [Shallue and Vanderburg](https://arxiv.org/abs/1712.05044) describe the neural network that found Kepler-90 i. NASA describes [Kepler-16 b’s orbit around two stars](https://science.nasa.gov/exoplanet-catalog/kepler-16b/).
- [Webb observations of 55 Cancri e](https://science.nasa.gov/missions/webb/nasas-webb-hints-at-possible-atmosphere-surrounding-rocky-exoplanet/) and [GRAVITY observations of HR 8799 e](https://www.eso.org/public/news/eso1905/) probe these planets’ atmospheres.
- [Hubble’s Sagittarius survey](https://science.nasa.gov/missions/hubble/hubble-finds-extrasolar-planets-far-across-galaxy/) explains how SWEEPS found distant transits. [Triaud et al.](https://ui.adsabs.harvard.edu/abs/2010A%26A...524A..25T/abstract) measured the projected tilt of WASP-17 b’s retrograde orbit.
