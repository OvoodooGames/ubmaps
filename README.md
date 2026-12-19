# ubmaps

Lightweight OpenStreetMap to high-performance 3D city viewer.

ubmaps converts OpenStreetMap building data into a compact JSON format and renders large 3D cities in the browser with [Three.js](https://threejs.org/) `InstancedMesh`.

Live demo: [https://ubmaps.mn](https://ubmaps.mn)

## Goal

- Download OSM data by bounding box.
- Convert buildings to compact JSON:
  - Rectangular buildings: centre, rotation, width, length, height. No long property names.
  - Complex polygons: height plus `x,z` coordinates in a 1D array.
- Render thousands of buildings in the browser without lag.
- Later: add recorded GPS + timestamp bus routes for Ulaanbaatar.

## Current status

This repository currently contains:

- The Three.js viewer (`src/main.js`)
- The Ulaanbaatar city extract used by the demo (`public/map_split/`)

The OSM download/conversion pipeline, reusable library packaging, format specification, and bus routes are still in progress. Bus simulation, where present, currently uses synthetic data.

## Requirements

- Node.js 18 or later
- A modern browser with WebGL

## Run locally

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite.

Production build:

```bash
npm run build
npm run preview
```

## Project layout

```
index.html          App shell
src/main.js         Scene, loaders, LOD, and camera
src/meta.js         Map bounds and feature type lists
src/style.css       Full-screen canvas styles
public/map_split/   City geometry used by the viewer
```

The viewer fetches these files from `public/map_split/`:

| File | Contents |
| --- | --- |
| `rects.json` | Oriented rectangular buildings: `cx, cy, angle, width, depth, height` |
| `circs.json` | Ger positions: `x, y` |
| `polys.json` | Polygon buildings: `[height, x, z, x, z, ...]` |
| `roads.json` | Road centre lines: `[typeIndex, x, z, x, z, ...]` |
| `fences.json` | Fence polylines |
| `parkings.json` | Parking polygons |
| `grounds.json` | Water / ground polygons |
| `waterways.json` | Waterway centre lines |

Coordinates in the extract are stored in centimetres.

## Target deliverables

- Clean open-source library
- Compact JSON format specification
- Interactive demo with real bus routes for Ulaanbaatar
- Documentation and examples so others can generate 3D cities for any place

Tech stack: JavaScript, Three.js, OpenStreetMap data, browser-based.

## Map data

Map geometry in `public/map_split/` is derived from [OpenStreetMap](https://www.openstreetmap.org/copyright). © OpenStreetMap contributors. The data is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/).

## License

The viewer source code is released under the [MIT License](LICENSE).

Three.js is MIT-licensed. Vite is MIT-licensed. OpenStreetMap data remains under ODbL.
