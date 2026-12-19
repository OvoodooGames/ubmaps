import * as THREE from 'three';
import { META } from './meta.js';
import './style.css';

// ============================================================
// Тохиргоо
// ============================================================
const TILE_SIZE = 2000;
const GER_RADIUS = 3.05;
const GER_HEIGHT = 3.0;
const FENCE_HEIGHT = 1.8;

const GROUND_Y = -0.1;
const WATER_Y = 0;
const ROAD_Y = 0.1;

const ROAD_WIDTHS = {
  motorway: 24, motorway_link: 10,
  trunk: 20, trunk_link: 10,
  primary: 14, primary_link: 8,
  secondary: 11, secondary_link: 7,
  tertiary: 9, tertiary_link: 6,
  residential: 7, unclassified: 6,
  living_street: 5, service: 4,
  track: 3, footway: 2, path: 1.5,
  cycleway: 1.5, pedestrian: 3,
};

const WATERWAY_WIDTHS = {
  river: 20, stream: 5, canal: 15, ditch: 3, drain: 3,
};

const LOD_NEAR = 1500;
const LOD_MID = 4500;
const LOD_NEAR2 = LOD_NEAR * LOD_NEAR;
const LOD_MID2 = LOD_MID * LOD_MID;

// ============================================================
// Scene
// ============================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfe7ee);
scene.fog = new THREE.Fog(0xdfe7ee, 4000, 12000);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  logarithmicDepthBuffer: true,
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 10, 300000);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8ba7b8, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.1);
sun.position.set(1500, 2500, 1200);
scene.add(sun);

// const info = document.createElement('div');
// info.id = 'info';
// document.body.appendChild(info);
// const fpsEl = document.createElement('div');
// fpsEl.id = 'fps';
// document.body.appendChild(fpsEl);

// ============================================================
// META
// ============================================================
const groundM = [
  META.ground[0] / 100, META.ground[1] / 100,
  META.ground[2] / 100, META.ground[3] / 100,
];

console.log('META:', META);
console.log(`Bounds: ${((groundM[2] - groundM[0]) / 1000).toFixed(1)} km × ${((groundM[3] - groundM[1]) / 1000).toFixed(1)} km`);

// Камерыг талбайд тохируулах
{
  const [minX, minY, maxX, maxY] = groundM, diag = Math.hypot(maxX - minX, maxY - minY), fovR = THREE.MathUtils.degToRad(camera.fov);
  let cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, dist = (diag / 2) / Math.tan(fovR / 2) * 0.7;

  [cx, dist, cy] = [56000, 2900, 36900];
  camera.position.set(cx, dist, -cy);
  camera.lookAt(cx, 0, -cy);

  scene.fog.near = diag * 0.7;
  scene.fog.far = diag * 2.0;
  camera.far = diag * 2.5;

  console.log(`Camera height: ${(dist / 1000).toFixed(1)} km`);
}

// ============================================================
// Суурь ground plane
// ============================================================
const raycastTargets = [];
{
  const [minX, minY, maxX, maxY] = groundM;
  const w = maxX - minX, h = maxY - minY;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const g = new THREE.PlaneGeometry(w, h);
  g.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(
    g, new THREE.MeshLambertMaterial({ color: 0xd0c9bd })
  );
  ground.position.set(cx, GROUND_Y, -cy);
  scene.add(ground);
  raycastTargets.push(ground);
}

// ============================================================
// Материал
// ============================================================
const buildMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
const gerMat = new THREE.MeshLambertMaterial({ color: 0xf4f0e8 });
const fenceMat = new THREE.MeshLambertMaterial({ color: 'sienna', side: THREE.DoubleSide });
const roadMat = new THREE.MeshLambertMaterial({ color: 'dimgray', side: THREE.FrontSide });
const waterMat = new THREE.MeshLambertMaterial({ color: 0x7da8d0, side: THREE.FrontSide });

// ============================================================
// Геометрүүд
// ============================================================
function openBoxGeometry() {
  const pos = [], nor = [], uv = [];
  const face = (a, b, c, d, n) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) nor.push(...n);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  };
  const x0 = -0.5, x1 = 0.5, z0 = -0.5, z1 = 0.5, y0 = 0, y1 = 1;
  const v = (x, y, z) => [x, y, z];
  face(v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1), [0, 0, 1]);
  face(v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0), [0, 0, -1]);
  face(v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0), [-1, 0, 0]);
  face(v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), [1, 0, 0]);
  face(v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), v(x0, y1, z0), [0, 1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const BOX_GEOM = openBoxGeometry();

const CYL_GEOM = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
CYL_GEOM.translate(0, 0.5, 0);

const PLANE_GEOM = new THREE.PlaneGeometry(1, 1);
PLANE_GEOM.translate(0, 0.5, 0);

// ============================================================
// Ear clipping
// ============================================================
function triangulate(pts) {
  const n = pts.length;
  if (n < 3) return [];
  if (n === 3) return [[0, 1, 2]];

  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const ccw = area > 0;

  const idx = []; for (let i = 0; i < n; i++) idx.push(i);
  const out = [];

  const EPS = 1e-9;
  const isConvex = (a, b, c) => {
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return ccw ? cr > -EPS : cr < EPS;
  };
  const inTri = (p, a, b, c) => {
    const d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
    const d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1]);
    const d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1]);
    const nn = d1 < -EPS || d2 < -EPS || d3 < -EPS;
    const pp = d1 > EPS || d2 > EPS || d3 > EPS;
    return !(nn && pp);
  };

  let guard = n * n * 4;
  while (idx.length > 3 && guard-- > 0) {
    let found = false;
    for (let i = 0; i < idx.length; i++) {
      const ip = (idx.length + i - 1) % idx.length;
      const inx = (i + 1) % idx.length;
      const a = pts[idx[ip]], b = pts[idx[i]], c = pts[idx[inx]];
      if (!isConvex(a, b, c)) continue;

      let inside = false;
      for (let j = 0; j < idx.length; j++) {
        if (j === ip || j === i || j === inx) continue;
        if (inTri(pts[idx[j]], a, b, c)) { inside = true; break; }
      }
      if (inside) continue;

      out.push([idx[ip], idx[i], idx[inx]]);
      idx.splice(i, 1);
      found = true; break;
    }
    if (!found) break;
  }

  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  if (idx.length > 3) {
    for (let i = 1; i < idx.length - 1; i++) {
      out.push([idx[0], idx[i], idx[i + 1]]);
    }
  }
  return out;
}

// ============================================================
// Tile system — lazy
// ============================================================
const tileMap = new Map();  // key → raw data
const sceneGroups = new Map(); // key → THREE.Group
const lodTiles = new Map();  // key → { cx, cy, meshes... }

function tileKey(x, y) {
  return `${Math.floor(x / TILE_SIZE)}_${Math.floor(y / TILE_SIZE)}`;
}

function getTile(x, y) {
  const k = tileKey(x, y);
  let t = tileMap.get(k);
  if (!t) {
    t = {
      rects: [], circs: [], polys: [], roads: [], fences: [],
      parkings: [], grounds: [], waterways: [],
      // Мешүүд
      waterMesh: null, rectsMesh: null, circsMesh: null,
      polysMesh: null, roadsMesh: null, fencesMesh: null,
    };
    tileMap.set(k, t);
  }
  return t;
}

function ensureSceneGroup(key) {
  let g = sceneGroups.get(key);
  if (!g) {
    g = new THREE.Group();
    scene.add(g);
    sceneGroups.set(key, g);
  }
  return g;
}

function getLodTile(key) {
  let t = lodTiles.get(key);
  if (!t) {
    const parts = key.split('_');
    const cx = Number(parts[0]) * TILE_SIZE + TILE_SIZE / 2;
    const cy = Number(parts[1]) * TILE_SIZE + TILE_SIZE / 2;
    t = { cx, cy };
    lodTiles.set(key, t);
  }
  return t;
}

// ============================================================
// Прогресс
// ============================================================
const TOTAL_PARTS = 8;
let loadedCount = 0;
const counts = {
  rects: 0, circs: 0, polys: 0, roads: 0,
  fences: 0, parkings: 0, grounds: 0, waterways: 0
};

function onPartLoaded(name) {
  loadedCount++;
  const c = counts[name];
  console.log(`✓ ${name}: ${c.toLocaleString()}  (${loadedCount}/${TOTAL_PARTS})`);

  // info.textContent =
  //   `${loadedCount}/${TOTAL_PARTS} | ` +
  //   `rects ${counts.rects.toLocaleString()} | ` +
  //   `circs ${counts.circs.toLocaleString()} | ` +
  //   `polys ${counts.polys.toLocaleString()} | ` +
  //   `roads ${counts.roads.toLocaleString()} | ` +
  //   `fences ${counts.fences.toLocaleString()} | ` +
  //   `parkings ${counts.parkings.toLocaleString()} | ` +
  //   `grounds ${counts.grounds.toLocaleString()} | ` +
  //   `waterways ${counts.waterways.toLocaleString()}`;
}

// ============================================================
// ★ Water mesh — grounds + waterways нэгтгэсэн (rebuild)
// ============================================================
function rebuildWaterMesh(tile, key) {
  if (!tile.grounds.length && !tile.waterways.length) return;

  // Хуучин mesh устгах
  if (tile.waterMesh) {
    const grp = sceneGroups.get(key);
    if (grp) grp.remove(tile.waterMesh);
    tile.waterMesh.geometry.dispose();
    tile.waterMesh = null;
  }

  const positions = [], normals = [];

  // Grounds (полигон)
  for (const [typeId, pts] of tile.grounds) {
    const tris = triangulate(pts);
    for (const [i0, i1, i2] of tris) {
      const a = pts[i0], b = pts[i1], c = pts[i2];
      positions.push(
        a[0], WATER_Y, -a[1],
        b[0], WATER_Y, -b[1],
        c[0], WATER_Y, -c[1]
      );
      for (let k = 0; k < 3; k++) normals.push(0, 1, 0);
    }
  }

  // Waterways (ribbon)
  for (const [wtype, pts] of tile.waterways) {
    const width = WATERWAY_WIDTHS[wtype] || 5;
    addRibbon(positions, normals, pts, width, WATER_Y);
  }

  if (positions.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.computeBoundingSphere();
    tile.waterMesh = new THREE.Mesh(g, waterMat);
    ensureSceneGroup(key).add(tile.waterMesh);
  }
}

// ============================================================
// Animation loop — эхлээд ажиллуулна
// ============================================================
let frames = 0, lastFpsT = performance.now();

(function loop() {
  requestAnimationFrame(loop);
  renderer.render(scene, camera);
  frames++;
  const now = performance.now();
  if (now - lastFpsT > 500) {
    // fpsEl.textContent =
    //   `${(frames * 1000 / (now - lastFpsT)).toFixed(0)} fps | ` +
    //   `calls ${renderer.info.render.calls}`;
    frames = 0; lastFpsT = now;
  }
})();

// ============================================================
// ★ PROGRESSIVE LOADERS — await хийхгүй
// ============================================================

// ---------- Rects ----------
fetch('/map_split/rects.json').then(r => r.json()).then(rects => {
  const dummy = new THREE.Object3D();

  for (let i = 0; i < rects.length; i += 6) {
    const cx = rects[i] / 100;
    const cy = rects[i + 1] / 100;
    const a = rects[i + 2] * Math.PI / 180;
    const w = rects[i + 3] / 100;
    const d = rects[i + 4] / 100;
    const h = rects[i + 5];
    getTile(cx, cy).rects.push([cx, cy, a, w, d, h]);
  }

  for (const [key, tile] of tileMap) {
    const N = tile.rects.length;
    if (!N || tile.rectsMesh) continue;

    const inst = new THREE.InstancedMesh(BOX_GEOM, buildMat, N);
    for (let i = 0; i < N; i++) {
      const [cx, cy, a, w, d, h] = tile.rects[i];
      dummy.position.set(cx, 0, -cy);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    tile.rectsMesh = inst;
    ensureSceneGroup(key).add(inst);
  }

  counts.rects = rects.length / 6;
  onPartLoaded('rects');
}).catch(e => console.error('rects:', e));

// ---------- Circs ----------
fetch('/map_split/circs.json').then(r => r.json()).then(circs => {
  const dummy = new THREE.Object3D();

  for (let i = 0; i < circs.length; i += 2) {
    const x = circs[i] / 100;
    const y = circs[i + 1] / 100;
    getTile(x, y).circs.push([x, y]);
  }

  for (const [key, tile] of tileMap) {
    const N = tile.circs.length;
    if (!N || tile.circsMesh) continue;

    const inst = new THREE.InstancedMesh(CYL_GEOM, gerMat, N);
    for (let i = 0; i < N; i++) {
      const [x, y] = tile.circs[i];
      dummy.position.set(x, 0, -y);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(GER_RADIUS, GER_HEIGHT, GER_RADIUS);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    tile.circsMesh = inst;
    ensureSceneGroup(key).add(inst);

    // LOD
    const lt = getLodTile(key);
    lt.circsMesh = inst;
  }

  counts.circs = circs.length / 2;
  onPartLoaded('circs');
}).catch(e => console.error('circs:', e));

// ---------- Polys ----------
fetch('/map_split/polys.json').then(r => r.json()).then(polys => {
  for (const row of polys) {
    const h = row[0];
    const pts = [];
    for (let i = 1; i < row.length; i += 2) {
      pts.push([row[i] / 100, row[i + 1] / 100]);
    }
    if (pts.length < 3) continue;
    let sx = 0, sy = 0;
    for (const p of pts) { sx += p[0]; sy += p[1]; }
    getTile(sx / pts.length, sy / pts.length).polys.push([h, pts]);
  }

  for (const [key, tile] of tileMap) {
    if (!tile.polys.length || tile.polysMesh) continue;

    const positions = [], normals = [];
    const tri = (a, b, c, n) => {
      positions.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) normals.push(...n);
    };

    for (const [h, pts] of tile.polys) {
      const n = pts.length;
      if (n < 3) continue;

      const tris = triangulate(pts);
      for (const [i0, i1, i2] of tris) {
        const a = pts[i0], b = pts[i1], c = pts[i2];
        tri([a[0], h, -a[1]], [b[0], h, -b[1]], [c[0], h, -c[1]], [0, 1, 0]);
      }

      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        const ax = a[0], ay = a[1], bx = b[0], by = b[1];
        const ex = bx - ax, ey = by - ay;
        const len = Math.hypot(ex, ey) + 1e-9;
        const nx = ey / len, nz = ex / len;
        tri([ax, 0, -ay], [bx, 0, -by], [bx, h, -by], [nx, 0, nz]);
        tri([ax, 0, -ay], [bx, h, -by], [ax, h, -ay], [nx, 0, nz]);
      }
    }

    if (positions.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.computeBoundingSphere();
      tile.polysMesh = new THREE.Mesh(g, buildMat);
      ensureSceneGroup(key).add(tile.polysMesh);
    }
  }

  counts.polys = polys.length;
  onPartLoaded('polys');
}).catch(e => console.error('polys:', e));

// ---------- Roads ----------
fetch('/map_split/roads.json').then(r => r.json()).then(roads => {
  for (const row of roads) {
    const rtype = META.road_types[row[0]];
    const pts = [];
    for (let i = 1; i < row.length; i += 2) {
      pts.push([row[i] / 100, row[i + 1] / 100]);
    }
    if (pts.length >= 2) getTile(pts[0][0], pts[0][1]).roads.push([rtype, pts]);
  }

  for (const [key, tile] of tileMap) {
    if (!tile.roads.length || tile.roadsMesh) continue;

    const positions = [], normals = [];
    for (const [rtype, pts] of tile.roads) {
      const width = ROAD_WIDTHS[rtype] || 6;
      addRibbon(positions, normals, pts, width, ROAD_Y);
    }

    if (positions.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.computeBoundingSphere();
      tile.roadsMesh = new THREE.Mesh(g, roadMat);
      ensureSceneGroup(key).add(tile.roadsMesh);

      const lt = getLodTile(key);
      lt.roadsMesh = tile.roadsMesh;
    }
  }

  counts.roads = roads.length;
  onPartLoaded('roads');
}).catch(e => console.error('roads:', e));

// ---------- Fences ----------
fetch('/map_split/fences.json').then(r => r.json()).then(fences => {
  for (const row of fences) {
    const pts = [];
    for (let i = 0; i < row.length; i += 2) {
      pts.push([row[i] / 100, row[i + 1] / 100]);
    }
    if (pts.length >= 2) getTile(pts[0][0], pts[0][1]).fences.push(pts);
  }

  const dummy = new THREE.Object3D();

  for (const [key, tile] of tileMap) {
    if (!tile.fences.length || tile.fencesMesh) continue;

    let total = 0;
    for (const pts of tile.fences) total += pts.length - 1;
    if (!total) continue;

    const inst = new THREE.InstancedMesh(PLANE_GEOM, fenceMat, total);
    let idx = 0;
    for (const pts of tile.fences) {
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i], p2 = pts[i + 1];
        const mx = (p1[0] + p2[0]) / 2;
        const my = (p1[1] + p2[1]) / 2;
        const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
        const a = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
        dummy.position.set(mx, 0, -my);
        dummy.rotation.set(0, a, 0);
        dummy.scale.set(L, FENCE_HEIGHT, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    tile.fencesMesh = inst;
    ensureSceneGroup(key).add(inst);

    const lt = getLodTile(key);
    lt.fencesMesh = inst;
  }

  counts.fences = fences.length;
  onPartLoaded('fences');
}).catch(e => console.error('fences:', e));

// ---------- Parkings ----------
fetch('/map_split/parkings.json').then(r => r.json()).then(parkings => {
  for (const row of parkings) {
    const pts = [];
    for (let i = 0; i < row.length; i += 2) {
      pts.push([row[i] / 100, row[i + 1] / 100]);
    }
    if (pts.length < 3) continue;
    let sx = 0, sy = 0;
    for (const p of pts) { sx += p[0]; sy += p[1]; }
    getTile(sx / pts.length, sy / pts.length).parkings.push(pts);
  }

  // Parkings нь roads-той ижил материал (нэгэн төрлийн гадаргуу)
  // Tile-ийн roads mesh-д нэмэх боломжгүй (аль хэдийн үүссэн бол),
  // тусад нь mesh үүсгэнэ
  for (const [key, tile] of tileMap) {
    if (!tile.parkings.length) continue;

    const positions = [], normals = [];
    for (const pts of tile.parkings) {
      const tris = triangulate(pts);
      for (const [i0, i1, i2] of tris) {
        const a = pts[i0], b = pts[i1], c = pts[i2];
        positions.push(a[0], ROAD_Y, -a[1], b[0], ROAD_Y, -b[1], c[0], ROAD_Y, -c[1]);
        for (let k = 0; k < 3; k++) normals.push(0, 1, 0);
      }
    }

    if (positions.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, roadMat);
      ensureSceneGroup(key).add(m);
    }
  }

  counts.parkings = parkings.length;
  onPartLoaded('parkings');
}).catch(e => console.error('parkings:', e));

// ---------- Grounds ----------
fetch('/map_split/grounds.json').then(r => r.json()).then(grounds => {
  const touched = new Set();

  for (const row of grounds) {
    const typeId = row[0];
    const pts = [];
    for (let i = 1; i < row.length; i += 2) {
      pts.push([row[i] / 100, row[i + 1] / 100]);
    }
    if (pts.length < 3) continue;
    let sx = 0, sy = 0;
    for (const p of pts) { sx += p[0]; sy += p[1]; }
    const k = tileKey(sx / pts.length, sy / pts.length);
    getTile(sx / pts.length, sy / pts.length).grounds.push([typeId, pts]);
    touched.add(k);
  }

  for (const key of touched) {
    rebuildWaterMesh(tileMap.get(key), key);
  }

  counts.grounds = grounds.length;
  onPartLoaded('grounds');
}).catch(e => console.error('grounds:', e));

// ---------- Waterways ----------
fetch('/map_split/waterways.json').then(r => r.json()).then(waterways => {
  const touched = new Set();

  for (const row of waterways) {
    const wtype = META.waterway_types[row[0]];
    const pts = [];
    for (let i = 1; i < row.length; i += 2) {
      pts.push([row[i] / 100, row[i + 1] / 100]);
    }
    if (pts.length < 2) continue;
    const k = tileKey(pts[0][0], pts[0][1]);
    getTile(pts[0][0], pts[0][1]).waterways.push([wtype, pts]);
    touched.add(k);
  }

  for (const key of touched) {
    rebuildWaterMesh(tileMap.get(key), key);
  }

  counts.waterways = waterways.length;
  onPartLoaded('waterways');
}).catch(e => console.error('waterways:', e));

// ============================================================
// addRibbon
// ============================================================
function addRibbon(positions, normals, pts, width, y) {
  const n = pts.length;
  if (n < 2) return;
  const halfW = width / 2;

  const perps = [];
  for (let i = 0; i < n; i++) {
    let dx, dy;
    if (i === 0) {
      dx = pts[1][0] - pts[0][0];
      dy = pts[1][1] - pts[0][1];
    } else if (i === n - 1) {
      dx = pts[i][0] - pts[i - 1][0];
      dy = pts[i][1] - pts[i - 1][1];
    } else {
      const dx1 = pts[i][0] - pts[i - 1][0];
      const dy1 = pts[i][1] - pts[i - 1][1];
      const dx2 = pts[i + 1][0] - pts[i][0];
      const dy2 = pts[i + 1][1] - pts[i][1];
      const l1 = Math.hypot(dx1, dy1) || 1;
      const l2 = Math.hypot(dx2, dy2) || 1;
      dx = dx1 / l1 + dx2 / l2;
      dy = dy1 / l1 + dy2 / l2;
    }
    const len = Math.hypot(dx, dy) || 1;
    perps.push([-dy / len, dx / len]);
  }

  for (let i = 0; i < n - 1; i++) {
    const [nx1, ny1] = perps[i];
    const [nx2, ny2] = perps[i + 1];
    const p1l = [pts[i][0] + nx1 * halfW, pts[i][1] + ny1 * halfW];
    const p1r = [pts[i][0] - nx1 * halfW, pts[i][1] - ny1 * halfW];
    const p2l = [pts[i + 1][0] + nx2 * halfW, pts[i + 1][1] + ny2 * halfW];
    const p2r = [pts[i + 1][0] - nx2 * halfW, pts[i + 1][1] - ny2 * halfW];

    positions.push(
      p1l[0], y, -p1l[1],
      p1r[0], y, -p1r[1],
      p2r[0], y, -p2r[1],
      p1l[0], y, -p1l[1],
      p2r[0], y, -p2r[1],
      p2l[0], y, -p2l[1],
    );
    for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
  }
}

// ============================================================
// LOD — динамик (lodTiles Map)
// ============================================================
function updateLOD() {
  const camX = camera.position.x;
  const camZ = camera.position.z;

  for (const t of lodTiles.values()) {
    const dx = t.cx - camX;
    const dz = -t.cy - camZ;
    const d2 = dx * dx + dz * dz;

    if (d2 < LOD_NEAR2) {
      if (t.circsMesh) t.circsMesh.visible = true;
      // if (t.roadsMesh) t.roadsMesh.visible = true;
      if (t.fencesMesh) t.fencesMesh.visible = true;
    } else if (d2 < LOD_MID2) {
      if (t.circsMesh) t.circsMesh.visible = false;
      // if (t.roadsMesh) t.roadsMesh.visible = true;
      if (t.fencesMesh) t.fencesMesh.visible = false;
    } else {
      if (t.circsMesh) t.circsMesh.visible = false;
      // if (t.roadsMesh) t.roadsMesh.visible = false;
      if (t.fencesMesh) t.fencesMesh.visible = false;
    }
  }
}

// ============================================================
// Resize
// ============================================================
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let lodFrame = 0;
setInterval(() => {
  if ((lodFrame++ & 1) === 0) updateLOD();
}, 33);

// ============================================================
// Camera controller
// ============================================================
const CAM_MIN_Y = 0.5;
const MIN_DIST = 5, MAX_DIST = 200000;
const MIN_PITCH = 0.05, MAX_PITCH = Math.PI / 2 - 0.05;
const YAW_SENS_M = 0.004, PITCH_SENS_M = 0.004;
const YAW_SENS_T = 1.0, PITCH_SENS_T = 0.004;
const ZOOM_STEP = 0.15;

const raycaster = new THREE.Raycaster();
const dragPlane = new THREE.Plane();
const _probe = new THREE.PerspectiveCamera();
const _ndc = new THREE.Vector2();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisX = new THREE.Vector3(1, 0, 0);
const mp = new THREE.Vector2();
const panStaPos = new THREE.Vector3();
const panCamPos = new THREE.Vector3();
const panCamQuat = new THREE.Quaternion();
const rotPivot = new THREE.Vector3();
const rotCamQuat = new THREE.Quaternion();
const rotStartOffset = new THREE.Vector3();
let mode = 0, multiTouch = false;
let rotStartPhi = 0, rotStartAngle = 0, rotStartCY = 0, rotStartPinch = 1;

function ndcFromClient(x, y, out) {
  return out.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
}
function raycastScene(ndc, out) {
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(raycastTargets, false);
  if (hits.length) { out.copy(hits[0].point); return true; }
  return false;
}
function projectOnPlane(cx, cy, camPos, camQuat, out) {
  ndcFromClient(cx, cy, _ndc);
  _probe.projectionMatrix.copy(camera.projectionMatrix);
  _probe.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  _probe.position.copy(camPos);
  _probe.quaternion.copy(camQuat);
  _probe.updateMatrixWorld(true);
  raycaster.setFromCamera(_ndc, _probe);
  return raycaster.ray.intersectPlane(dragPlane, out) ? out : null;
}
function setCamPos(v) {
  if (v.y < CAM_MIN_Y) v.y = CAM_MIN_Y;
  camera.position.copy(v);
}
function startPan(cx, cy) {
  ndcFromClient(cx, cy, _ndc);
  if (!raycastScene(_ndc, panStaPos)) return false;
  panCamPos.copy(camera.position);
  panCamQuat.copy(camera.quaternion);
  camera.getWorldDirection(_v1).negate();
  dragPlane.setFromNormalAndCoplanarPoint(_v1, panStaPos);
  return true;
}
function updatePan(cx, cy) {
  if (!projectOnPlane(cx, cy, panCamPos, panCamQuat, _v1)) return;
  _v2.subVectors(panStaPos, _v1);
  _v3.copy(panCamPos).add(_v2);
  setCamPos(_v3);
}
function startRotate(cx, cy) {
  ndcFromClient(cx, cy, _ndc);
  if (!raycastScene(_ndc, rotPivot)) return false;
  rotCamQuat.copy(camera.quaternion);
  rotStartOffset.copy(camera.position).sub(rotPivot);
  rotStartPhi = Math.acos(THREE.MathUtils.clamp(
    rotStartOffset.y / Math.max(rotStartOffset.length(), 1e-6), -1, 1));
  return true;
}
function applyOrbit(yawDelta, pitchDelta, zoomScale = 1) {
  pitchDelta = THREE.MathUtils.clamp(rotStartPhi + pitchDelta, MIN_PITCH, MAX_PITCH) - rotStartPhi;
  _q1.setFromAxisAngle(_axisY, yawDelta);
  _v1.copy(_axisX).applyQuaternion(rotCamQuat).normalize();
  _q2.setFromAxisAngle(_v1, pitchDelta);
  _q1.multiply(_q2);
  _v2.copy(rotStartOffset).applyQuaternion(_q1);
  _v2.setLength(THREE.MathUtils.clamp(_v2.length() * zoomScale, MIN_DIST, MAX_DIST));
  setCamPos(_v3.copy(rotPivot).add(_v2));
  camera.quaternion.copy(_q1).multiply(rotCamQuat);
}

renderer.domElement.addEventListener('mousedown', e => {
  mp.set(e.clientX, e.clientY);
  if (e.button === 0) { if (startPan(e.clientX, e.clientY)) mode = 1; }
  else if (e.button === 1 || e.button === 2) { if (startRotate(e.clientX, e.clientY)) mode = 2; }
});
window.addEventListener('mousemove', e => {
  if (mode === 1) updatePan(e.clientX, e.clientY);
  else if (mode === 2) {
    const dX = e.clientX - mp.x, dY = e.clientY - mp.y;
    if (Math.abs(dX) < 0.1 && Math.abs(dY) < 0.1) return;
    applyOrbit(-dX * YAW_SENS_M, -dY * PITCH_SENS_M, 1);
  }
});
window.addEventListener('mouseup', () => mode = 0);
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
renderer.domElement.addEventListener('wheel', e => {
  e.preventDefault();
  ndcFromClient(e.clientX, e.clientY, _ndc);
  if (!raycastScene(_ndc, _v1)) {
    camera.getWorldDirection(_v2);
    _v1.copy(camera.position).add(_v2.multiplyScalar(200));
  }
  _v2.subVectors(camera.position, _v1).normalize();
  const nd = THREE.MathUtils.clamp(
    camera.position.distanceTo(_v1) * (1 + ZOOM_STEP * Math.sign(e.deltaY)),
    MIN_DIST, MAX_DIST);
  setCamPos(_v3.copy(_v1).add(_v2.multiplyScalar(nd)));
}, { passive: false });

renderer.domElement.addEventListener('touchstart', e => {
  if (e.touches.length === 1) {
    multiTouch = false;
    const t = e.touches[0];
    mp.set(t.clientX, t.clientY);
    mode = startPan(t.clientX, t.clientY) ? 1 : 0;
  } else if (e.touches.length === 2) {
    multiTouch = true;
    const t1 = e.touches[0], t2 = e.touches[1];
    const cy = (t1.clientY + t2.clientY) / 2;
    const cx = (t1.clientX + t2.clientX) / 2;
    if (startRotate(cx, cy)) {
      mode = 2;
      rotStartAngle = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX);
      rotStartCY = cy;
      rotStartPinch = Math.max(1, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
    } else mode = 0;
  }
}, { passive: false });
renderer.domElement.addEventListener('touchmove', e => {
  e.preventDefault();
  if (mode === 1 && e.touches.length === 1) {
    const t = e.touches[0];
    updatePan(t.clientX, t.clientY);
  } else if (mode === 2 && e.touches.length === 2) {
    const t1 = e.touches[0], t2 = e.touches[1];
    let dA = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) - rotStartAngle;
    while (dA > Math.PI) dA -= Math.PI * 2;
    while (dA < -Math.PI) dA += Math.PI * 2;
    const pinch = rotStartPinch / Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    applyOrbit(dA * YAW_SENS_T,
      -((t1.clientY + t2.clientY) / 2 - rotStartCY) * PITCH_SENS_T, pinch);
  }
}, { passive: false });
renderer.domElement.addEventListener('touchend', e => {
  e.preventDefault();
  if (e.touches.length === 0) { mode = 0; multiTouch = false; }
  else if (e.touches.length === 1 && mode === 2) {
    const t = e.touches[0];
    mp.set(t.clientX, t.clientY);
    mode = startPan(t.clientX, t.clientY) ? 1 : 0;
  }
}, { passive: false });
renderer.domElement.addEventListener('touchcancel', e => {
  e.preventDefault(); mode = 0; multiTouch = false;
}, { passive: false });