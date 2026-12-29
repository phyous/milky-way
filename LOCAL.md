# Local star field

[Local stars](public/local.bin) is an adaptation of the [HYG Database v4.1](https://github.com/astronexus/HYG-Database/tree/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg) by David Nash / Astronexus. The [source license](https://github.com/astronexus/HYG-Database/blob/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/LICENSE) and the [adapted catalogue](public/LOCAL.txt) use [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Retain the credit and license with the data and release any adaptations of this catalogue under the same license.

## Selection and limits

The sample contains 68,559 catalogue entries with finite positions, positive distance, absolute visual magnitude and B−V color index. It includes 67,074 entries within 250 parsecs and 1,485 additional entries out to 1,000 parsecs with apparent V ≤ 6.5. This keeps the nearby distribution and the bright stars visible from Earth. The Sun and HYG’s 100,000 pc placeholder for dubious or unavailable parallax are excluded.

HYG combines the Hipparcos, Yale Bright Star and Gliese catalogues. The census favors luminous stars. It omits many faint objects and can include multiple components of a single system. HYG does not give parallax uncertainties in this file. In particular, distant giants can have large distance errors, and some nominal distances have changed since this release. The density drop at 250 pc is a selection effect.

## Coordinates and photometry

Each record occupies 20 bytes with no header. It contains five little-endian 32-bit floats in the order x, y, z, absolute V magnitude and B−V. The records are sorted by increasing HYG apparent V magnitude, with HYG ID as the tie-breaker. The brightest entry is Sirius. The last two fields preserve HYG values. The catalogued color range spans −0.400 to 3.332, including very red stars.

The origin is the Sun. Positions use kilolight-years and J2000 directions. The baker rotates equatorial unit vectors into the conventional Galactic frame, reorders the axes and scales by catalogue distance. For Galactic longitude ℓ, latitude b and distance d in kly, the scene uses

```
x =  d cos(b) sin(ℓ)     +x toward longitude 90°
y =  d sin(b)            +y toward Galactic north
z = −d cos(b) cos(ℓ)     +z toward the anticenter
```

The Galactic center lies along −z from the Sun. Add the scene’s Sun position to translate these offsets into galaxy-wide coordinates. For a viewer at distance r in kly from a star, the nominal apparent magnitude is Mᵥ + 5 log₁₀(r / 0.03261563777). This omits changes in extinction. One faint record (HYG 119616) has a catalogue distance modulus discrepancy of 0.29 mag. All others agree to within 0.004 mag.

## Landmarks

Record indices are zero-based. Values below are rounded from the stored floats. The extra digits help reproduce the display position and do not indicate measurement precision.

| Star | Index | HYG ID | x (kly) | y (kly) | z (kly) | Mᵥ | B−V |
|---|---:|---:|---:|---:|---:|---:|---:|
| Sirius | 0 | 32263 | -0.006238098 | -0.001329226 | 0.005770416 | 1.454 | 0.009 |
| Rigil Kentaurus | 3 | 71456 | -0.003015512 | -0.000051393 | -0.003094252 | 4.379 | 0.710 |
| Vega | 4 | 90979 | 0.021837976 | 0.008251742 | -0.009068740 | 0.604 | -0.001 |
| Rigel | 6 | 24378 | -0.381233245 | -0.368000507 | 0.680986762 | -6.933 | -0.030 |
| Betelgeuse | 9 | 27919 | -0.166513368 | -0.077541023 | 0.462832272 | -5.469 | 1.500 |
| Aldebaran | 13 | 21368 | -0.001060564 | -0.023064841 | 0.062516682 | -0.682 | 1.538 |
| Antares | 15 | 80519 | -0.074906655 | 0.143920377 | -0.529443622 | -5.089 | 1.865 |
| Deneb | 19 | 101767 | 1.404059887 | 0.049215309 | -0.140521795 | -6.932 | 0.092 |
| Alnilam | 29 | 26246 | -0.804178894 | -0.585902870 | 1.708033323 | -7.223 | -0.184 |
| Polaris | 46 | 11734 | 0.323739171 | 0.192749768 | 0.212498680 | -3.643 | 0.636 |
| Proxima Centauri | 66348 | 70666 | -0.003041524 | -0.000142272 | -0.002931475 | 15.447 | 1.807 |

## Rebuild

Run `python3 bake/local.py` from the project root. Only the Python standard library is required. The first run downloads the [pinned CSV](https://raw.githubusercontent.com/astronexus/HYG-Database/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/hygdata_v41.csv) to `work/local/` and checks its SHA-256. Subsequent runs reuse the verified input. The public viewer reads the bundled file directly.

The reference output is 1,371,180 bytes with SHA-256 `e2fab8d88d546bc7d100bbc286410058217bebeadea031aa4df3be860003fb1e`.
