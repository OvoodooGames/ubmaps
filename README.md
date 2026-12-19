# UB Maps 3D

A browser-based 3D viewer for Ulaanbaatar city geometry. Buildings, gers, fences, roads, parking areas, and water are loaded as compact JSON tiles and rendered with [Three.js](https://threejs.org/).

This repository is the public source for the viewer and the bundled city extract used to run it.

## Features

- Full-city 3D scene with progressive loading of map layers
- Instanced meshes for rectangular buildings, gers, and fence segments
- Polygon buildings triangulated in the browser
- Distance-based level of detail for gers and fences
- Mouse, wheel, and touch camera controls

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
| `rects.json` | Oriented rectangular buildings |
| `circs.json` | Ger positions |
| `polys.json` | Polygon buildings with height |
| `roads.json` | Road centre lines by type |
| `fences.json` | Fence polylines |
| `parkings.json` | Parking polygons |
| `grounds.json` | Water / ground polygons |
| `waterways.json` | Waterway centre lines |

Coordinates in the extract are stored in centimetres.

## Map data

The geometry in `public/map_split/` is a processed extract for Ulaanbaatar. If this extract is derived from OpenStreetMap or another third-party dataset, keep the original attribution and share-alike terms with any redistribution.

## License

The viewer source code is released under the [ISC License](LICENSE).

Three.js is MIT-licensed. Vite is MIT-licensed.
