/**
 * Exports three high-detail, reference-matched procedural PBR 3D vehicle models
 * directly to client/public/models/*.glb using Three.js GLTFExporter.
 *
 * Orientation: +X = front of vehicle, +Y = up, +Z = right/passenger side (viewed from front 3/4).
 * Run from client directory: node scripts/exportVehicleGlbs.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// Polyfill FileReader for Three.js GLTFExporter binary mode in Node.js
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    constructor() {
      this.result = null;
      this.onload = null;
      this.onloadend = null;
      this.onerror = null;
    }
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (this.onload) this.onload({ target: this });
          if (this.onloadend) this.onloadend({ target: this });
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
          if (this.onload) this.onload({ target: this });
          if (this.onloadend) this.onloadend({ target: this });
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/models');

// ==========================================
// SHARED PBR MATERIAL FACTORIES (Exact Studio Reference Palette)
// ==========================================

function makeMaterials() {
  return {
    boleroPaint: new THREE.MeshStandardMaterial({
      name: 'bolero_charcoal_bronze_paint',
      color: 0x3f434a,
      metalness: 0.72,
      roughness: 0.30,
    }),
    boleroDarkTrim: new THREE.MeshStandardMaterial({
      name: 'bolero_dark_trim',
      color: 0x20242b,
      metalness: 0.32,
      roughness: 0.62,
    }),
    eicherPaint: new THREE.MeshStandardMaterial({
      name: 'eicher_satin_gunmetal_paint',
      color: 0x3b4047,
      metalness: 0.66,
      roughness: 0.34,
    }),
    containerPaint: new THREE.MeshStandardMaterial({
      name: 'eicher_container_steel',
      color: 0x2c3036,
      metalness: 0.56,
      roughness: 0.44,
    }),
    lorryPaint: new THREE.MeshStandardMaterial({
      name: 'lorry_charcoal_paint',
      color: 0x31363d,
      metalness: 0.62,
      roughness: 0.38,
    }),
    lorryDumpPaint: new THREE.MeshStandardMaterial({
      name: 'lorry_dump_steel',
      color: 0x2c3037,
      metalness: 0.52,
      roughness: 0.48,
    }),
    chassisSteel: new THREE.MeshStandardMaterial({
      name: 'chassis_matte_steel',
      color: 0x1e2228,
      metalness: 0.48,
      roughness: 0.64,
    }),
    rubber: new THREE.MeshStandardMaterial({
      name: 'tyre_rubber',
      color: 0x17191d,
      metalness: 0.04,
      roughness: 0.88,
    }),
    treadDark: new THREE.MeshStandardMaterial({
      name: 'tyre_tread',
      color: 0x121418,
      metalness: 0.03,
      roughness: 0.92,
    }),
    alloyGunmetal: new THREE.MeshStandardMaterial({
      name: 'alloy_gunmetal',
      color: 0x454c57,
      metalness: 0.82,
      roughness: 0.28,
    }),
    steelRim: new THREE.MeshStandardMaterial({
      name: 'heavy_steel_rim',
      color: 0x363d47,
      metalness: 0.78,
      roughness: 0.34,
    }),
    chrome: new THREE.MeshStandardMaterial({
      name: 'polished_chrome',
      color: 0xd8dee6,
      metalness: 0.96,
      roughness: 0.14,
    }),
    brushedTank: new THREE.MeshStandardMaterial({
      name: 'brushed_aluminum_tank',
      color: 0x9aa3ae,
      metalness: 0.84,
      roughness: 0.28,
    }),
    copperLug: new THREE.MeshStandardMaterial({
      name: 'copper_orange_lug',
      color: 0xd46a2c,
      metalness: 0.76,
      roughness: 0.30,
    }),
    orangeAccent: new THREE.MeshStandardMaterial({
      name: 'metallic_orange_accent',
      color: 0xdd6424,
      metalness: 0.54,
      roughness: 0.30,
    }),
    glass: new THREE.MeshStandardMaterial({
      name: 'tinted_cab_glass',
      color: 0x1d2a38,
      metalness: 0.18,
      roughness: 0.08,
      transparent: true,
      opacity: 0.72,
    }),
    headlampLens: new THREE.MeshStandardMaterial({
      name: 'headlamp_clear_lens',
      color: 0xdbe5f2,
      emissive: 0xffe4bc,
      emissiveIntensity: 0.35,
      metalness: 0.65,
      roughness: 0.14,
    }),
    drlGlow: new THREE.MeshStandardMaterial({
      name: 'led_drl_white',
      color: 0xffffff,
      emissive: 0xe8f2ff,
      emissiveIntensity: 1.45,
      roughness: 0.15,
    }),
    amberGlow: new THREE.MeshStandardMaterial({
      name: 'amber_marker_light',
      color: 0xffaa44,
      emissive: 0xff7b1c,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
    tailRed: new THREE.MeshStandardMaterial({
      name: 'taillight_red',
      color: 0xb9221d,
      emissive: 0x9e1814,
      emissiveIntensity: 0.6,
      roughness: 0.25,
    }),
    plateWhite: new THREE.MeshStandardMaterial({
      name: 'license_plate',
      color: 0xc8cdd4,
      metalness: 0.25,
      roughness: 0.5,
    }),
    interiorBrown: new THREE.MeshStandardMaterial({
      name: 'cab_seat_leather',
      color: 0x5c4232,
      metalness: 0.05,
      roughness: 0.78,
    }),
    dashDark: new THREE.MeshStandardMaterial({
      name: 'cab_dashboard',
      color: 0x1b1e23,
      metalness: 0.1,
      roughness: 0.75,
    }),
  };
}

// Geometry caches so repeated ribs, lugs, tyres & rims share GPU buffers in GLB (10x smaller files!)
const rboxCache = new Map();
const cylCache = new Map();
const boxCache = new Map();

function getRBoxGeo(w, h, d, r, seg) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${r.toFixed(3)}|${seg}`;
  if (!rboxCache.has(key)) {
    rboxCache.set(key, new RoundedBoxGeometry(w, h, d, seg, r));
  }
  return rboxCache.get(key);
}

function getCylGeo(rt, rb, h, seg) {
  const key = `${rt.toFixed(3)}|${rb.toFixed(3)}|${h.toFixed(3)}|${seg}`;
  if (!cylCache.has(key)) {
    cylCache.set(key, new THREE.CylinderGeometry(rt, rb, h, seg));
  }
  return cylCache.get(key);
}

function getBoxGeo(w, h, d) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
  if (!boxCache.has(key)) {
    boxCache.set(key, new THREE.BoxGeometry(w, h, d));
  }
  return boxCache.get(key);
}

// Helper constructors
function addRBox(parent, w, h, d, r, x, y, z, mat, rx = 0, ry = 0, rz = 0, seg = 2) {
  const usePlain = Math.max(w, h, d) < 0.16 && seg <= 2;
  const geo = usePlain ? getBoxGeo(w, h, d) : getRBoxGeo(w, h, d, r, seg);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function addCyl(parent, rt, rb, h, x, y, z, mat, seg = 16, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(getCylGeo(rt, rb, h, seg), mat);
  mesh.position.set(x, y, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function addFenderArch(parent, x, y, z, innerR, outerR, depth, mat) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0.08, Math.PI - 0.08, false);
  shape.absarc(0, 0, innerR, Math.PI - 0.08, 0.08, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y + outerR * 0.44, z);
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a contoured LatheGeometry commercial tyre + detailed wheel rim to separate
 * tyresGroup and wheelsGroup (so both are cleanly selectable by name in GLB).
 */
function addWheelAssembly(tyresGroup, wheelsGroup, mats, opts) {
  const {
    x,
    y,
    z,
    radius,
    width,
    dual = false,
    spokes = 6,
    heavyStuds = false,
    copperLugs = false,
  } = opts;
  const sideSign = z >= 0 ? 1 : -1;
  const offsets = dual ? [-width * 0.56, width * 0.56] : [0];
  const seg = 24;

  const hw = width * 0.49;
  const inner = radius * 0.56;
  const pts = [
    new THREE.Vector2(inner, -hw * 0.88),
    new THREE.Vector2(radius * 0.72, -hw),
    new THREE.Vector2(radius * 0.90, -hw * 0.96),
    new THREE.Vector2(radius * 0.985, -hw * 0.76),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.985, hw * 0.76),
    new THREE.Vector2(radius * 0.90, hw * 0.96),
    new THREE.Vector2(radius * 0.72, hw),
    new THREE.Vector2(inner, hw * 0.88),
  ];
  const tyreGeo = new THREE.LatheGeometry(pts, seg);
  tyreGeo.rotateX(Math.PI / 2);
  const treadLugGeo = getBoxGeo(0.032, radius * 0.07, width * 0.74);
  const rimLipGeo = new THREE.TorusGeometry(radius * 0.56, 0.022, 8, seg);
  const spokeGeo = getRBoxGeo(radius * 0.14, radius * 0.42, 0.06, 0.012, 2);

  for (const off of offsets) {
    const wz = z + off * sideSign;

    // Tyre rubber carcass
    const tyre = new THREE.Mesh(tyreGeo, mats.rubber);
    tyre.position.set(x, y, wz);
    tyresGroup.add(tyre);

    // Subtle circumferential tread lugs around outer crown
    const treadCount = heavyStuds ? 24 : 20;
    for (let i = 0; i < treadCount; i++) {
      const ang = (i / treadCount) * Math.PI * 2;
      const tx = x + Math.cos(ang) * (radius - 0.008);
      const ty = y + Math.sin(ang) * (radius - 0.008);
      const lug = new THREE.Mesh(treadLugGeo, mats.treadDark);
      lug.position.set(tx, ty, wz);
      lug.rotation.z = ang;
      tyresGroup.add(lug);
    }

    // Rim lip torus
    const lip = new THREE.Mesh(
      rimLipGeo,
      heavyStuds ? mats.steelRim : mats.chrome
    );
    lip.position.set(x, y, wz + sideSign * (width * 0.41));
    wheelsGroup.add(lip);

    // Rim barrel
    addCyl(
      wheelsGroup,
      radius * 0.56,
      radius * 0.56,
      width * 0.84,
      x,
      y,
      wz,
      mats.chassisSteel,
      seg,
      Math.PI / 2
    );

    // Brake drum inside rim
    addCyl(
      wheelsGroup,
      radius * 0.40,
      radius * 0.40,
      0.08,
      x,
      y,
      wz + sideSign * (width * 0.22),
      mats.steelRim,
      20,
      Math.PI / 2
    );

    if (heavyStuds) {
      // Recessed heavy commercial disc wheel
      addCyl(
        wheelsGroup,
        radius * 0.47,
        radius * 0.51,
        0.13,
        x,
        y,
        wz + sideSign * (width * 0.30),
        mats.steelRim,
        24,
        Math.PI / 2
      );
      // Center planetary hub cap
      addCyl(
        wheelsGroup,
        radius * 0.21,
        radius * 0.23,
        0.16,
        x,
        y,
        wz + sideSign * (width * 0.37),
        mats.chassisSteel,
        18,
        Math.PI / 2
      );
      // 10 lug nuts (copper/orange accent for heavy lorry!)
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        addCyl(
          wheelsGroup,
          0.025,
          0.025,
          0.05,
          x + Math.cos(a) * radius * 0.31,
          y + Math.sin(a) * radius * 0.31,
          wz + sideSign * (width * 0.42),
          copperLugs ? mats.copperLug : mats.chrome,
          6,
          Math.PI / 2
        );
      }
      // Ventilation hand-holes visual dark discs
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.26;
        addCyl(
          wheelsGroup,
          radius * 0.055,
          radius * 0.055,
          0.02,
          x + Math.cos(a) * radius * 0.43,
          y + Math.sin(a) * radius * 0.43,
          wz + sideSign * (width * 0.375),
          mats.rubber,
          12,
          Math.PI / 2
        );
      }
    } else {
      // Bolero 6-spoke gunmetal alloy wheel
      const hub = addCyl(
        wheelsGroup,
        radius * 0.19,
        radius * 0.21,
        0.11,
        x,
        y,
        wz + sideSign * (width * 0.38),
        mats.alloyGunmetal,
        18,
        Math.PI / 2
      );
      void hub;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const spoke = new THREE.Mesh(spokeGeo, mats.alloyGunmetal);
        spoke.position.set(
          x + Math.cos(a) * radius * 0.33,
          y + Math.sin(a) * radius * 0.33,
          wz + sideSign * (width * 0.36)
        );
        spoke.rotation.z = a - Math.PI / 2;
        wheelsGroup.add(spoke);
      }
      // 6 lug nuts
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addCyl(
          wheelsGroup,
          0.016,
          0.016,
          0.04,
          x + Math.cos(a) * radius * 0.14,
          y + Math.sin(a) * radius * 0.14,
          wz + sideSign * (width * 0.43),
          mats.copperLug,
          6,
          Math.PI / 2
        );
      }
    }
  }
}

// ==========================================
// 1. MAHINDRA BOLERO PICKUP (bolero-pickup.glb)
// ==========================================

function buildBoleroPickup() {
  const mats = makeMaterials();
  const root = new THREE.Group();
  root.name = 'bolero_pickup_root';

  const body = new THREE.Group();
  body.name = 'bolero_body';
  const grille = new THREE.Group();
  grille.name = 'bolero_front_grille';
  const headlights = new THREE.Group();
  headlights.name = 'bolero_headlights';
  const bumper = new THREE.Group();
  bumper.name = 'bolero_bumper';
  const wheels = new THREE.Group();
  wheels.name = 'bolero_wheels';
  const tyres = new THREE.Group();
  tyres.name = 'bolero_tyres';
  const glass = new THREE.Group();
  glass.name = 'bolero_glass';
  const cargo = new THREE.Group();
  cargo.name = 'bolero_cargo_bed';
  const mirrors = new THREE.Group();
  mirrors.name = 'bolero_mirrors';

  root.add(body, grille, headlights, bumper, wheels, tyres, glass, cargo, mirrors);

  // Chassis ladder frame underneath
  addRBox(body, 4.35, 0.16, 0.14, 0.02, -0.05, 0.46, 0.42, mats.chassisSteel);
  addRBox(body, 4.35, 0.16, 0.14, 0.02, -0.05, 0.46, -0.42, mats.chassisSteel);
  addCyl(body, 0.07, 0.07, 1.62, 1.40, 0.44, 0, mats.chassisSteel, 14, Math.PI / 2);
  addCyl(body, 0.08, 0.08, 1.62, -1.25, 0.44, 0, mats.chassisSteel, 14, Math.PI / 2);
  // Differential housing
  addCyl(body, 0.17, 0.17, 0.24, -1.25, 0.44, 0, mats.chassisSteel, 16, Math.PI / 2);

  // Cabin lower body & boxy upright doors
  addRBox(body, 1.56, 0.72, 1.72, 0.06, 0.36, 0.96, 0, mats.boleroPaint);
  // Signature metallic orange lower rocker pinstripe (both sides)
  addRBox(body, 1.48, 0.055, 0.025, 0.01, 0.36, 0.69, 0.865, mats.orangeAccent);
  addRBox(body, 1.48, 0.055, 0.025, 0.01, 0.36, 0.69, -0.865, mats.orangeAccent);
  // Upper cabin pillars & roof shell (slightly tapered upright Bolero profile)
  addRBox(body, 1.38, 0.68, 1.60, 0.05, 0.22, 1.60, 0, mats.boleroPaint);
  addRBox(body, 1.44, 0.10, 1.62, 0.04, 0.20, 1.94, 0, mats.boleroPaint);
  // Side door hinges & handles (both sides)
  for (const s of [1, -1]) {
    addRBox(body, 0.10, 0.045, 0.04, 0.01, 0.78, 1.18, s * 0.87, mats.boleroDarkTrim);
    addRBox(body, 0.10, 0.045, 0.04, 0.01, 0.78, 0.84, s * 0.87, mats.boleroDarkTrim);
    addRBox(body, 0.15, 0.04, 0.04, 0.01, 0.02, 1.16, s * 0.87, mats.boleroDarkTrim);
    // B-pillar louver vent
    addRBox(body, 0.09, 0.24, 0.025, 0.008, -0.34, 1.56, s * 0.81, mats.boleroDarkTrim);
    // Side indicator marker
    addRBox(body, 0.08, 0.04, 0.025, 0.008, 1.02, 1.06, s * 0.875, mats.amberGlow);
    // Running-board side step between axles
    addRBox(body, 0.90, 0.05, 0.22, 0.015, 0.36, 0.45, s * 0.92, mats.boleroDarkTrim);
    // Wheel arches (front & rear)
    addFenderArch(body, 1.42, 0.50, s * 0.86, 0.47, 0.58, 0.18, mats.boleroPaint);
    addFenderArch(body, -1.24, 0.50, s * 0.86, 0.47, 0.58, 0.18, mats.boleroPaint);
  }

  // Sculpted flat-top bonnet & front nose fascia
  addRBox(body, 1.18, 0.54, 1.66, 0.055, 1.56, 1.01, 0, mats.boleroPaint);
  // Subtle raised bonnet center power dome
  addRBox(body, 1.02, 0.06, 1.12, 0.03, 1.52, 1.29, 0, mats.boleroPaint);
  // Lower nose skirt
  addRBox(body, 0.16, 0.32, 1.64, 0.03, 2.13, 0.84, 0, mats.boleroPaint);

  // Windshield, side windows, rear cab glass & wipers
  addRBox(glass, 0.05, 0.60, 1.44, 0.015, 0.93, 1.58, 0, mats.glass, 0, 0, 0.22);
  addRBox(glass, 0.78, 0.50, 0.04, 0.015, 0.28, 1.58, 0.80, mats.glass);
  addRBox(glass, 0.78, 0.50, 0.04, 0.015, 0.28, 1.58, -0.80, mats.glass);
  addRBox(glass, 0.04, 0.44, 1.32, 0.015, -0.47, 1.58, 0, mats.glass);
  // Twin windshield wipers
  addRBox(glass, 0.03, 0.03, 0.52, 0.008, 1.02, 1.34, 0.26, mats.boleroDarkTrim, 0.12, 0.12, 0);
  addRBox(glass, 0.03, 0.03, 0.52, 0.008, 1.02, 1.34, -0.26, mats.boleroDarkTrim, 0.12, 0.12, 0);
  // Interior seats & steering wheel visible behind tinted glass
  addRBox(glass, 0.32, 0.48, 0.46, 0.04, 0.12, 1.24, 0.36, mats.interiorBrown);
  addRBox(glass, 0.32, 0.48, 0.46, 0.04, 0.12, 1.24, -0.36, mats.interiorBrown);
  addRBox(glass, 0.34, 0.26, 1.44, 0.04, 0.72, 1.24, 0, mats.dashDark);

  // Side wing mirrors (mounted on front doors)
  for (const s of [1, -1]) {
    addRBox(mirrors, 0.08, 0.05, 0.22, 0.01, 0.68, 1.42, s * 0.90, mats.boleroDarkTrim);
    addRBox(mirrors, 0.11, 0.26, 0.16, 0.025, 0.68, 1.48, s * 1.02, mats.boleroDarkTrim);
  }

  // Front chrome-framed 4-bar horizontal grille
  addRBox(grille, 0.08, 0.36, 0.96, 0.03, 2.15, 1.04, 0, mats.chrome);
  addRBox(grille, 0.06, 0.29, 0.88, 0.02, 2.165, 1.04, 0, mats.boleroDarkTrim);
  for (let b = 0; b < 3; b++) {
    addRBox(grille, 0.05, 0.028, 0.84, 0.008, 2.195, 0.95 + b * 0.09, 0, mats.chrome);
  }
  addRBox(grille, 0.04, 0.28, 0.024, 0.006, 2.19, 1.04, 0, mats.chrome);

  // Rectangular crystal headlamps with dark inner reflector bowls & DRL bar (both sides)
  for (const s of [1, -1]) {
    addRBox(headlights, 0.12, 0.25, 0.32, 0.03, 2.12, 1.06, s * 0.64, mats.boleroDarkTrim);
    addRBox(headlights, 0.06, 0.19, 0.26, 0.02, 2.16, 1.06, s * 0.64, mats.chassisSteel);
    // Twin internal round projector lenses
    addCyl(headlights, 0.062, 0.062, 0.04, 2.19, 1.06, s * 0.60, mats.headlampLens, 16, 0, 0, Math.PI / 2);
    addCyl(headlights, 0.042, 0.042, 0.04, 2.19, 1.06, s * 0.70, mats.chrome, 14, 0, 0, Math.PI / 2);
    // Amber outer corner indicator
    addRBox(headlights, 0.045, 0.14, 0.055, 0.012, 2.165, 1.06, s * 0.77, mats.amberGlow);
    // Subtle DRL bottom strip
    addRBox(headlights, 0.04, 0.02, 0.24, 0.006, 2.19, 0.96, s * 0.64, mats.drlGlow);
  }

  // Rugged sculpted front bumper + number plate + twin tow D-ring shackles
  addRBox(bumper, 0.34, 0.26, 1.78, 0.05, 2.16, 0.66, 0, mats.boleroDarkTrim);
  addRBox(bumper, 0.14, 0.12, 0.50, 0.015, 2.31, 0.66, 0, mats.plateWhite);
  for (const s of [1, -1]) {
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.016, 8, 16),
      mats.steelRim
    );
    shackle.position.set(2.33, 0.64, s * 0.44);
    shackle.rotation.y = Math.PI / 2;
    bumper.add(shackle);
    // Lower bumper fog recess
    addRBox(bumper, 0.06, 0.09, 0.18, 0.015, 2.30, 0.66, s * 0.68, mats.chassisSteel);
  }

  // Ribbed steel rear cargo bed + perimeter rails + rear tubular roll bar
  addRBox(cargo, 2.18, 0.14, 1.76, 0.025, -1.56, 0.78, 0, mats.boleroPaint);
  // Side walls with 3 horizontal stamped ribs
  for (const s of [1, -1]) {
    addRBox(cargo, 2.18, 0.48, 0.07, 0.015, -1.56, 1.07, s * 0.85, mats.boleroPaint);
    for (let r = 0; r < 3; r++) {
      addRBox(cargo, 2.12, 0.045, 0.035, 0.01, -1.56, 0.94 + r * 0.13, s * 0.89, mats.boleroDarkTrim);
    }
    // Cargo bed tie-down latches
    for (const lx of [-2.3, -1.56, -0.82]) {
      addRBox(cargo, 0.06, 0.08, 0.03, 0.008, lx, 0.81, s * 0.895, mats.chrome);
    }
    // Raised tubular cargo side rail
    addCyl(cargo, 0.022, 0.022, 2.10, -1.56, 1.44, s * 0.84, mats.boleroDarkTrim, 12, 0, 0, Math.PI / 2);
    for (const px of [-2.54, -1.56, -0.58]) {
      addCyl(cargo, 0.022, 0.022, 0.16, px, 1.36, s * 0.84, mats.boleroDarkTrim, 10);
    }
  }
  // Tailgate & taillights
  addRBox(cargo, 0.08, 0.50, 1.74, 0.015, -2.62, 1.07, 0, mats.boleroPaint);
  for (const s of [1, -1]) {
    addRBox(cargo, 0.06, 0.22, 0.10, 0.012, -2.67, 0.88, s * 0.72, mats.tailRed);
  }
  // Rear tubular roll bar behind cabin
  addCyl(cargo, 0.038, 0.038, 1.18, -0.53, 1.36, 0.82, mats.boleroDarkTrim, 12);
  addCyl(cargo, 0.038, 0.038, 1.18, -0.53, 1.36, -0.82, mats.boleroDarkTrim, 12);
  addCyl(cargo, 0.038, 0.038, 1.66, -0.53, 1.94, 0, mats.boleroDarkTrim, 12, Math.PI / 2);

  // Rear bumper bar
  addRBox(bumper, 0.14, 0.16, 1.72, 0.025, -2.64, 0.62, 0, mats.boleroDarkTrim);

  // 4 x 6-spoke gunmetal alloy wheels + A/T tyres (rest cleanly on y = 0!)
  const wheelR = 0.44;
  for (const x of [1.42, -1.24]) {
    for (const s of [1, -1]) {
      addWheelAssembly(tyres, wheels, mats, {
        x,
        y: wheelR,
        z: s * 0.82,
        radius: wheelR,
        width: 0.29,
        spokes: 6,
      });
    }
  }

  return root;
}

// ==========================================
// 2. EICHER CONTAINER TRUCK (eicher-container-truck.glb)
// ==========================================

function buildEicherContainerTruck() {
  const mats = makeMaterials();
  const root = new THREE.Group();
  root.name = 'eicher_container_truck_root';

  const cabin = new THREE.Group();
  cabin.name = 'eicher_cabin';
  const grille = new THREE.Group();
  grille.name = 'eicher_front_grille';
  const headlights = new THREE.Group();
  headlights.name = 'eicher_headlights';
  const container = new THREE.Group();
  container.name = 'eicher_container';
  const wheels = new THREE.Group();
  wheels.name = 'eicher_wheels';
  const tyres = new THREE.Group();
  tyres.name = 'eicher_tyres';
  const glass = new THREE.Group();
  glass.name = 'eicher_glass';
  const bumper = new THREE.Group();
  bumper.name = 'eicher_bumper';
  const chassis = new THREE.Group();
  chassis.name = 'eicher_chassis';

  root.add(cabin, grille, headlights, container, wheels, tyres, glass, bumper, chassis);

  // Heavy ladder chassis rails + side underrun bars + fuel tank
  addRBox(chassis, 6.2, 0.20, 0.14, 0.02, -0.30, 0.62, 0.48, mats.chassisSteel);
  addRBox(chassis, 6.2, 0.20, 0.14, 0.02, -0.30, 0.62, -0.48, mats.chassisSteel);
  addCyl(chassis, 0.24, 0.24, 1.05, 0.08, 0.62, 0.72, mats.chassisSteel, 20, 0, 0, Math.PI / 2);
  for (const s of [1, -1]) {
    addRBox(chassis, 2.0, 0.06, 0.04, 0.01, -0.10, 0.74, s * 1.00, mats.boleroDarkTrim);
    addRBox(chassis, 2.0, 0.06, 0.04, 0.01, -0.10, 0.48, s * 1.00, mats.boleroDarkTrim);
    for (const bx of [-0.95, 0.0, 0.75]) {
      addRBox(chassis, 0.05, 0.34, 0.04, 0.008, bx, 0.61, s * 0.99, mats.chassisSteel);
    }
    addFenderArch(chassis, 1.88, 0.50, s * 0.96, 0.48, 0.60, 0.26, mats.chassisSteel);
    addFenderArch(chassis, -1.65, 0.50, s * 0.98, 0.48, 0.60, 0.52, mats.chassisSteel);
  }

  // Cab-over flat-front cabin body
  addRBox(cabin, 1.84, 1.88, 2.04, 0.10, 1.88, 1.68, 0, mats.eicherPaint);
  // Swept aerodynamic roof wind deflector (slopes UP from cab front to container roof!)
  const defShape = new THREE.Shape();
  defShape.moveTo(0, 0);
  defShape.lineTo(1.52, 0);
  defShape.lineTo(0, 0.66);
  defShape.closePath();
  // Curve the leading face smoothly using quadratic spline
  const defCurve = new THREE.Shape();
  defCurve.moveTo(0, 0);
  defCurve.lineTo(1.56, 0);
  defCurve.quadraticCurveTo(0.86, 0.56, 0, 0.68);
  defCurve.closePath();
  const defGeo = new THREE.ExtrudeGeometry(defCurve, {
    depth: 1.92,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.03,
    bevelThickness: 0.03,
  });
  defGeo.center();
  const deflector = new THREE.Mesh(defGeo, mats.eicherPaint);
  deflector.position.set(1.76, 2.90, 0);
  cabin.add(deflector);
  // Subtle flush orange accent trim on deflector side + door hardware
  for (const s of [1, -1]) {
    addRBox(cabin, 0.78, 0.035, 0.022, 0.01, 1.38, 2.74, s * 0.985, mats.orangeAccent, 0, 0, -0.06);
    // Door handle & boarding step
    addRBox(cabin, 0.16, 0.045, 0.04, 0.01, 1.48, 1.38, s * 1.03, mats.boleroDarkTrim);
    addRBox(cabin, 0.36, 0.06, 0.18, 0.01, 1.72, 0.72, s * 0.99, mats.boleroDarkTrim);
    // Tall dual side mirrors + corner convex blind-spot mirror
    addCyl(cabin, 0.016, 0.016, 0.68, 2.52, 2.02, s * 1.18, mats.boleroDarkTrim, 8);
    addRBox(cabin, 0.10, 0.44, 0.18, 0.02, 2.52, 2.06, s * 1.24, mats.boleroDarkTrim);
    addRBox(cabin, 0.09, 0.18, 0.15, 0.02, 2.52, 1.74, s * 1.24, mats.boleroDarkTrim);
  }

  // Panoramic cab-over windshield + side windows + wipers + interior
  addRBox(glass, 0.05, 0.78, 1.84, 0.02, 2.80, 2.08, 0, mats.glass, 0, 0, 0.08);
  for (const s of [1, -1]) {
    addRBox(glass, 1.06, 0.68, 0.04, 0.02, 1.86, 2.04, s * 1.02, mats.glass);
    // Wipers
    addRBox(glass, 0.03, 0.03, 0.62, 0.008, 2.84, 1.72, s * 0.38, mats.boleroDarkTrim, s * -0.1, 0, 0);
  }
  addRBox(glass, 0.38, 0.50, 0.52, 0.04, 1.56, 1.52, 0.46, mats.interiorBrown);
  addRBox(glass, 0.38, 0.50, 0.52, 0.04, 1.56, 1.52, -0.46, mats.interiorBrown);

  // Sculpted front fascia V-grille + lower honeycomb intake
  addRBox(grille, 0.08, 0.36, 1.48, 0.03, 2.80, 1.38, 0, mats.eicherPaint);
  addRBox(grille, 0.06, 0.14, 1.42, 0.02, 2.815, 1.50, 0, mats.boleroDarkTrim);
  addRBox(grille, 0.06, 0.22, 1.06, 0.02, 2.815, 0.96, 0, mats.chassisSteel);
  for (let b = 0; b < 3; b++) {
    addRBox(grille, 0.04, 0.025, 1.00, 0.006, 2.835, 0.90 + b * 0.06, 0, mats.boleroDarkTrim);
  }

  // Swept-back projector headlights + dark reflector bowls + fog lamps
  for (const s of [1, -1]) {
    addRBox(headlights, 0.12, 0.28, 0.38, 0.03, 2.78, 1.04, s * 0.78, mats.boleroDarkTrim);
    addRBox(headlights, 0.06, 0.22, 0.32, 0.02, 2.82, 1.04, s * 0.78, mats.chassisSteel);
    addCyl(headlights, 0.068, 0.068, 0.04, 2.85, 1.04, s * 0.74, mats.headlampLens, 16, 0, 0, Math.PI / 2);
    addCyl(headlights, 0.042, 0.042, 0.04, 2.85, 1.04, s * 0.85, mats.chrome, 12, 0, 0, Math.PI / 2);
    addRBox(headlights, 0.04, 0.022, 0.30, 0.006, 2.855, 0.93, s * 0.78, mats.drlGlow);
    // Round bumper fog lamp
    addCyl(headlights, 0.065, 0.065, 0.05, 2.91, 0.60, s * 0.80, mats.headlampLens, 16, 0, 0, Math.PI / 2);
  }

  // Heavy front bumper with full-width metallic orange accent bar
  addRBox(bumper, 0.30, 0.34, 2.08, 0.04, 2.76, 0.66, 0, mats.boleroDarkTrim);
  addRBox(bumper, 0.05, 0.07, 2.04, 0.015, 2.91, 0.74, 0, mats.orangeAccent);
  addRBox(bumper, 0.18, 0.08, 1.98, 0.02, 2.80, 0.45, 0, mats.chassisSteel);

  // Large corrugated vertical-rib shipping container body
  addRBox(container, 4.42, 2.48, 2.18, 0.03, -1.32, 2.08, 0, mats.containerPaint);
  // Corner steel posts & twist-lock castings
  for (const cx of [-3.50, 0.86]) {
    for (const cz of [-1.06, 1.06]) {
      addRBox(container, 0.12, 2.52, 0.12, 0.015, cx, 2.08, cz, mats.chassisSteel);
      addRBox(container, 0.16, 0.14, 0.16, 0.015, cx, 3.30, cz, mats.steelRim);
    }
  }
  // Vertical corrugation ribs along both container sides
  for (let i = 0; i < 19; i++) {
    const rx = -3.32 + i * 0.22;
    addRBox(container, 0.085, 2.30, 0.045, 0.01, rx, 2.08, 1.11, mats.eicherPaint);
    addRBox(container, 0.085, 2.30, 0.045, 0.01, rx, 2.08, -1.11, mats.eicherPaint);
  }
  // Full-length metallic orange bottom rail stripe
  addRBox(container, 4.46, 0.065, 0.035, 0.01, -1.32, 0.90, 1.115, mats.orangeAccent);
  addRBox(container, 4.46, 0.065, 0.035, 0.01, -1.32, 0.90, -1.115, mats.orangeAccent);

  // Wheels: single front steer + dual rear drive tyres (all resting on y = 0!)
  const wheelR = 0.48;
  for (const s of [1, -1]) {
    addWheelAssembly(tyres, wheels, mats, {
      x: 1.88,
      y: wheelR,
      z: s * 0.94,
      radius: wheelR,
      width: 0.30,
      heavyStuds: true,
    });
    addWheelAssembly(tyres, wheels, mats, {
      x: -1.65,
      y: wheelR,
      z: s * 0.86,
      radius: wheelR,
      width: 0.27,
      dual: true,
      heavyStuds: true,
    });
  }

  return root;
}

// ==========================================
// 3. HEAVY DUTY COMMERCIAL LORRY (heavy-lorry.glb)
// ==========================================

function buildHeavyLorry() {
  const mats = makeMaterials();
  const root = new THREE.Group();
  root.name = 'heavy_lorry_root';

  const cabin = new THREE.Group();
  cabin.name = 'lorry_cabin';
  const dumpBody = new THREE.Group();
  dumpBody.name = 'lorry_dump_body';
  const grille = new THREE.Group();
  grille.name = 'lorry_front_grille';
  const headlights = new THREE.Group();
  headlights.name = 'lorry_headlights';
  const wheels = new THREE.Group();
  wheels.name = 'lorry_wheels';
  const tyres = new THREE.Group();
  tyres.name = 'lorry_tyres';
  const exhaust = new THREE.Group();
  exhaust.name = 'lorry_exhaust';
  const chassis = new THREE.Group();
  chassis.name = 'lorry_chassis';
  const glass = new THREE.Group();
  glass.name = 'lorry_glass';

  root.add(cabin, dumpBody, grille, headlights, wheels, tyres, exhaust, chassis, glass);

  // Heavy twin-rail chassis + twin brushed-silver fuel tanks + orange underrun strip
  addRBox(chassis, 7.2, 0.24, 0.16, 0.02, -0.35, 0.68, 0.52, mats.chassisSteel);
  addRBox(chassis, 7.2, 0.24, 0.16, 0.02, -0.35, 0.68, -0.52, mats.chassisSteel);
  // Twin brushed-silver cylindrical fuel tanks between front & tandem rear axles (both sides!)
  for (const s of [1, -1]) {
    addCyl(chassis, 0.28, 0.28, 1.56, 0.20, 0.72, s * 0.88, mats.brushedTank, 24, 0, 0, Math.PI / 2);
    // Dark tank straps
    for (const sx of [-0.36, 0.20, 0.76]) {
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.288, 0.022, 8, 24),
        mats.chassisSteel
      );
      strap.position.set(sx, 0.72, s * 0.88);
      strap.rotation.y = Math.PI / 2;
      chassis.add(strap);
    }
    // Side underrun guard with orange accent bar
    addRBox(chassis, 1.88, 0.065, 0.035, 0.01, 0.20, 0.50, s * 1.15, mats.orangeAccent);
    addRBox(chassis, 1.88, 0.055, 0.035, 0.01, 0.20, 0.98, s * 1.15, mats.chassisSteel);
    // Raised front wheel arch flare (clears front tyre completely!)
    addFenderArch(chassis, 2.26, 0.56, s * 1.06, 0.56, 0.66, 0.28, mats.chassisSteel);
    // Tandem rear mudguard skirt
    addRBox(chassis, 2.75, 0.08, 0.62, 0.02, -1.92, 1.16, s * 1.00, mats.chassisSteel);
  }
  // Heavy sculpted front bumper + orange corner ticks (shifted cleanly in front of front tyres!)
  addRBox(chassis, 0.34, 0.42, 2.34, 0.05, 3.08, 0.68, 0, mats.chassisSteel);
  addRBox(chassis, 0.16, 0.10, 2.26, 0.02, 3.18, 0.40, 0, mats.boleroDarkTrim);
  for (const s of [1, -1]) {
    addRBox(chassis, 0.08, 0.07, 0.34, 0.012, 3.24, 0.42, s * 0.96, mats.orangeAccent);
    // Recessed boarding steps behind front wheel
    addRBox(chassis, 0.34, 0.06, 0.14, 0.01, 1.38, 0.78, s * 1.12, mats.boleroDarkTrim);
    addRBox(chassis, 0.34, 0.06, 0.14, 0.01, 1.38, 0.54, s * 1.12, mats.boleroDarkTrim);
  }

  // Deep charcoal heavy-duty cab + roof visor + 4 glowing amber marker lights
  addRBox(cabin, 2.02, 2.06, 2.22, 0.11, 2.18, 1.88, 0, mats.lorryPaint);
  addRBox(cabin, 1.98, 0.14, 2.14, 0.06, 2.16, 2.94, 0, mats.lorryPaint);
  // 4 signature amber roof marker lights
  for (let i = 0; i < 4; i++) {
    const mz = -0.66 + i * 0.44;
    addRBox(cabin, 0.14, 0.08, 0.11, 0.02, 2.96, 3.03, mz, mats.amberGlow);
  }
  // Glowing amber brow LED strips over sun visor
  addRBox(cabin, 0.18, 0.10, 2.22, 0.03, 3.16, 2.74, 0, mats.boleroDarkTrim);
  for (const s of [1, -1]) {
    addRBox(cabin, 0.05, 0.045, 0.24, 0.01, 3.25, 2.76, s * 0.84, mats.amberGlow);
    // Tall side wing mirrors
    addCyl(cabin, 0.018, 0.018, 0.78, 2.86, 2.22, s * 1.28, mats.boleroDarkTrim, 8);
    addRBox(cabin, 0.11, 0.52, 0.20, 0.025, 2.86, 2.24, s * 1.35, mats.boleroDarkTrim);
    // Amber side turn indicator on wheel flare
    addRBox(cabin, 0.10, 0.055, 0.03, 0.01, 1.56, 1.24, s * 1.14, mats.amberGlow);
    // Side door handle
    addRBox(cabin, 0.16, 0.05, 0.04, 0.01, 1.62, 1.54, s * 1.13, mats.boleroDarkTrim);
  }

  // Windshield + side glass + wipers + interior
  addRBox(glass, 0.05, 0.84, 1.98, 0.02, 3.19, 2.24, 0, mats.glass, 0, 0, 0.06);
  for (const s of [1, -1]) {
    addRBox(glass, 1.12, 0.72, 0.04, 0.02, 2.18, 2.22, s * 1.12, mats.glass);
    addRBox(glass, 0.03, 0.03, 0.68, 0.008, 3.23, 1.84, s * 0.42, mats.boleroDarkTrim, s * -0.1, 0, 0);
  }
  addRBox(glass, 0.42, 0.54, 0.56, 0.04, 1.82, 1.72, 0.52, mats.interiorBrown);
  addRBox(glass, 0.42, 0.54, 0.56, 0.04, 1.82, 1.72, -0.52, mats.interiorBrown);

  // 3-tier sculpted V-grille flanked by sharp metallic orange accent trims
  addRBox(grille, 0.10, 0.82, 1.46, 0.03, 3.18, 1.38, 0, mats.chassisSteel);
  for (let i = 0; i < 3; i++) {
    const w = 1.36 - i * 0.10;
    addRBox(grille, 0.06, 0.13, w, 0.02, 3.23, 1.60 - i * 0.24, 0, mats.lorryPaint);
  }
  // Sharp flanking orange V-shaped vertical accent trims (inward taper matching reference!)
  for (const s of [1, -1]) {
    addRBox(grille, 0.04, 0.76, 0.042, 0.01, 3.23, 1.38, s * 0.72, mats.orangeAccent, s * 0.11, 0, 0);
  }

  // Sleek rectangular C-shaped LED DRL headlamps with dark housings
  for (const s of [1, -1]) {
    addRBox(headlights, 0.12, 0.24, 0.44, 0.03, 3.18, 0.86, s * 0.86, mats.boleroDarkTrim);
    addRBox(headlights, 0.06, 0.18, 0.38, 0.02, 3.22, 0.86, s * 0.86, mats.chassisSteel);
    addCyl(headlights, 0.055, 0.055, 0.04, 3.245, 0.86, s * 0.82, mats.headlampLens, 14, 0, 0, Math.PI / 2);
    // Bright C-shape DRL bars
    addRBox(headlights, 0.04, 0.028, 0.38, 0.008, 3.255, 0.77, s * 0.86, mats.drlGlow);
    addRBox(headlights, 0.04, 0.16, 0.028, 0.008, 3.255, 0.86, s * 1.03, mats.drlGlow);
  }

  // Twin tall chrome vertical exhaust stacks + perforated stainless heat shields
  for (const s of [1, -1]) {
    // Vertical stack pipe
    addCyl(exhaust, 0.058, 0.058, 2.38, 1.06, 2.18, s * 1.04, mats.chrome, 16);
    // Curved turn-out tip at top
    addCyl(exhaust, 0.058, 0.058, 0.28, 0.96, 3.40, s * 1.04, mats.chrome, 16, 0, 0, 0.72);
    // Heat shield shroud wrapping lower half
    addCyl(exhaust, 0.088, 0.088, 1.24, 1.06, 1.88, s * 1.04, mats.brushedTank, 18);
    // Bottom elbow connector to chassis
    addCyl(exhaust, 0.058, 0.058, 0.34, 1.18, 1.02, s * 0.94, mats.chrome, 12, 0.4, 0, 0.9);
  }

  // Massive ribbed steel tipper/dump body + angled headboard canopy shield
  addRBox(dumpBody, 4.92, 1.50, 2.36, 0.03, -1.56, 1.98, 0, mats.lorryDumpPaint);
  // Top & mid horizontal longitudinal stiffening rails
  for (const s of [1, -1]) {
    addRBox(dumpBody, 4.96, 0.11, 0.09, 0.015, -1.56, 2.68, s * 1.20, mats.lorryPaint);
    addRBox(dumpBody, 4.96, 0.10, 0.08, 0.015, -1.56, 1.28, s * 1.20, mats.lorryPaint);
    // 10 vertical box-section external stiffener ribs (exact match to reference dump bed!)
    for (let i = 0; i < 10; i++) {
      const rx = -3.82 + i * 0.50;
      addRBox(dumpBody, 0.12, 1.38, 0.11, 0.015, rx, 1.98, s * 1.21, mats.lorryPaint);
    }
    // Lower amber side marker lights along dump frame rail
    for (const mx of [-3.4, -2.0, -0.6, 0.65]) {
      addRBox(dumpBody, 0.09, 0.05, 0.03, 0.01, mx, 1.18, s * 1.20, mats.amberGlow);
    }
  }
  // Angled headboard cab-protector canopy shield
  addRBox(dumpBody, 0.44, 0.62, 2.34, 0.03, 0.80, 2.94, 0, mats.lorryPaint, 0, 0, -0.22);
  // Rear tailgate ribs & taillights
  addRBox(dumpBody, 0.12, 1.50, 2.34, 0.02, -4.02, 1.98, 0, mats.lorryPaint);
  for (const s of [1, -1]) {
    addRBox(dumpBody, 0.08, 0.18, 0.34, 0.015, -4.06, 0.90, s * 0.90, mats.tailRed);
  }

  // Wheels: single front steer + TANDEM DUAL REAR AXLES (10-stud heavy steel + copper lug nuts!)
  const wheelR = 0.53;
  for (const s of [1, -1]) {
    // Front steer axle
    addWheelAssembly(tyres, wheels, mats, {
      x: 2.26,
      y: wheelR,
      z: s * 1.04,
      radius: wheelR,
      width: 0.32,
      heavyStuds: true,
      copperLugs: true,
    });
    // Tandem rear drive axle 1
    addWheelAssembly(tyres, wheels, mats, {
      x: -1.32,
      y: wheelR,
      z: s * 0.96,
      radius: wheelR,
      width: 0.28,
      dual: true,
      heavyStuds: true,
      copperLugs: true,
    });
    // Tandem rear drive axle 2
    addWheelAssembly(tyres, wheels, mats, {
      x: -2.56,
      y: wheelR,
      z: s * 0.96,
      radius: wheelR,
      width: 0.28,
      dual: true,
      heavyStuds: true,
      copperLugs: true,
    });
  }

  return root;
}

// ==========================================
// EXPORT HELPER & VERIFICATION
// ==========================================

async function exportGlb(object, filename) {
  const exporter = new GLTFExporter();
  const arrayBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      object,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true, embedImages: true, onlyVisible: true }
    );
  });

  const buf = Buffer.from(arrayBuffer);
  // Validate GLB magic bytes ('glTF' = 0x46546C67)
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) {
    throw new Error(`Invalid GLB header for ${filename}`);
  }

  // Count meshes & named top-level component groups
  const partNames = object.children.map((c) => c.name);
  let meshCount = 0;
  object.traverse((n) => {
    if (n.isMesh) meshCount += 1;
  });

  const outPath = path.join(OUT_DIR, filename);
  await fs.writeFile(outPath, buf);
  console.log(
    `Exported ${filename} — ${(buf.length / 1024).toFixed(1)} KB, ${meshCount} meshes, parts: [${partNames.join(', ')}]`
  );
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await exportGlb(buildBoleroPickup(), 'bolero-pickup.glb');
  await exportGlb(buildEicherContainerTruck(), 'eicher-container-truck.glb');
  await exportGlb(buildHeavyLorry(), 'heavy-lorry.glb');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
