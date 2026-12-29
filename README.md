# Milky Way

[Explore the Milky Way](https://phyous.github.io/milky-way/) · [Fly to Saturn](https://phyous.github.io/milky-way/#system/sun/saturn) · [Visit TRAPPIST-1](https://phyous.github.io/milky-way/#system/trappist-1)

Start beside the Sun. Watch stars condense around you and the dark center of the Milky Way emerge. Stay there and turn through 360°, or rise out of the disk to see the whole spiral.

![A flight from the Sun, above the galactic disk and back](media/orbit.gif)

## Explore

- **Inside** puts the observer at the Sun in the Orion Arm. Select it again to watch the stars form without flying away. On supported phones, tap the phone icon and allow motion access to look around by turning the device.
- **Galaxy** shows the full disk. Drag to orbit around the center. Tap the Sun marker to enter our Solar System.
- **Systems** opens a searchable catalogue of 4,485 systems with 6,055 planets, including the eight in our Solar System. Choose a destination or tap a cyan star marker. In orbit, tap a planet for a close-up, use the arrows to switch planets and choose **All orbits** to pull back. **Esc** backs out one view at a time. Share the address to send someone to the same destination.
- **Core** takes you to a view along a dust lane into the central bulge.
- Pinch, scroll, use the side scale or press **+ / −** to move toward or away from the center. Drag to look around inside. Tap the sky to hide or restore the controls.
- Use **W A S D** to fly, **Q E** to descend or rise and **Shift** to speed up. Arrow keys turn the camera. **1 2 3** pick viewpoints, **Space** pauses or resumes motion, **R** replays the opening and **H** hides the interface.
- **Build your own** prepares a copyable brief for another destination. The download menu offers the [1080 px](public/milky-way-1080.mp4) and [2160 px](public/milky-way.mp4) square films. Both are silent 24-second H.264 loops at 60 fps.

## Run the viewer

From a checkout with Python 3 installed, run the following command and open [localhost on port 8862](http://127.0.0.1:8862/).

```sh
python3 serve.py
```

Everything the browser needs lives in [public](public/). Any static HTTP server can serve that directory from the root or from a subdirectory. The viewer needs WebGL 2 and gzip decompression in the browser. Devices without these features get the rendered film. Reduced motion starts with a still view. The optional motion sensor requires a secure context and only runs after a tap. No tracking, remote scripts or runtime astronomy APIs are used.

The included server binds to loopback, serves byte ranges and sends MP4s as attachments when requested with `?download=1`. Static hosting uses the link’s download attribute. For GitHub Pages on a public copy, enable GitHub Actions as the Pages source and run **Publish viewer**. The workflow deploys only `public/` and skips private repositories.

## What the model represents

We live inside the Milky Way, so a view from outside is a reconstruction. The model places the Sun about 26,600 light-years from the center and shows a disk over 100,000 light-years across. Several loose spiral tracks, a local spur, a warped outer disk, an elongated bar, dark dust and a warm bulge give it structure. The central black hole is far below the resolution of this view.

A WebGL fragment shader integrates emission and absorption along rays through a volume. The precomputed source map contains young stars, dust, ionized regions and older stars. Depth-dependent noise, scale heights and a central bulge give these fields thickness. Separate 3D point populations add parallax. A wave spreading from the observer controls the initial appearance of the light and stars. The camera physically moves through the scene, and the quality budget changes with measured frame time.

Only a local sample of 68,559 stars uses catalogue positions, magnitudes and color indices. The larger star field, distant arms, light, dust, colors and formation sequence are artistic. See [astronomy references](REFERENCES.md) and [catalogue selection and coordinates](LOCAL.md).

## Planet data and scale

The [featured systems](SYSTEMS.md) and [additional catalogue](HOSTS.md) use data from JPL and the NASA Exoplanet Archive. Host positions and periods are based on observations. The selection excludes many stars and some planets without sufficient orbital data. Only a subset of hosts is marked in the sky to keep the view legible.

At the change from galactic to planetary scale, orbital spacing and time are compressed, planet sizes are exaggerated and initial orbital phases are chosen for visibility. These are illustrative circular paths. Exoplanet surfaces are imagined. The Earth shader uses a [Natural Earth](https://www.naturalearthdata.com/) land mask. The downloadable films follow the original galaxy flight.

## Tests and optional rebuilds

The checked-in files are ready to serve. For development, install Node.js, Google Chrome and the test dependencies with `npm ci` and `npx playwright install webkit`. With the server running, `npm test` checks camera geometry, zoom, controls, downloads, the fallback film and narrow screens. Set `VIEWER_URL` to check a deployment.

- `python3 bake/hosts.py` rebuilds the supplementary host catalogue, and `python3 bake/land.py` converts Natural Earth vector data to the globe mask.
- `python3 bake/local.py` rebuilds the nearby stars from a pinned HYG catalogue.
- `bash bake/disk.sh` rebuilds the four disk channels. It requires C++17, OpenMP and gzip. On macOS set `CXX` to the installed GNU compiler name.
- `node bake/film.cjs --test` renders a short test in `work/`. Run `node bake/film.cjs` for both full films and the README preview. Use `node bake/film.cjs --poster .47` for the fallback image. Capture needs Chrome with H.264 WebCodecs, FFmpeg, ffprobe and cwebp. Gifsicle is optional.

## Credits

Local stars adapted from the [HYG Database v4.1 by David Nash / Astronexus](https://github.com/astronexus/HYG-Database) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The [adaptation notes and terms](public/LOCAL.txt) accompany the binary. Space Grotesk by Florian Karsten is bundled under the [SIL Open Font License](public/OFL.txt).
