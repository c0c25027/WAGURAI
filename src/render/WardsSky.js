import * as THREE from 'three';
import { around } from './shapes.js';

const oct = (r) => new THREE.OctahedronGeometry(r, 0);
const cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
const dome = (r, n = 12) => new THREE.SphereGeometry(r, n, 6, 0, 6.283, 0, 1.571);

/**
 * 点と線で星座の形を描きます。
 * @param {import('./Models.js').Builder} b 部品を足す道具 @param {number[][]} pts 点の一覧[x,y,z] @param {number[][]} lines つなぐ点の番号の組
 * @param {number} c 星の色 @param {number} l 線の色 @param {number} r 星の大きさ @returns {import('./Models.js').Builder}
 */
const stars = (b, pts, lines, c, l, r) => {
  const up = new THREE.Vector3(0, 1, 0);
  for (const [i, j] of lines) {
    const p = new THREE.Vector3(...pts[i]),
      d = new THREE.Vector3(...pts[j]).sub(p),
      e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()));
    p.addScaledVector(d, 0.5);
    b.add(new THREE.CylinderGeometry(r * 0.2, r * 0.2, d.length(), 4), l, 0.9, { x: p.x, y: p.y, z: p.z, rx: e.x, ry: e.y, rz: e.z });
  }
  pts.forEach((p, i) => b.dot(r * (i % 3 ? 0.8 : 1.25), ...p, c, 1.8));
  return b;
};

/**
 * 地区にしかない物の形です(天蓋・日輪・銀漢・果て)。使い方は Models.js の MODELS と同じです。
 * @type {Record<string,(b:import('./Models.js').Builder)=>object>}
 */
export const WARDS_SKY = {
  // 天蓋・月の野
  moonbase: (b) => {
    b.cyl(3, 3.3, 0.5, 0, 0.8, 0, 0x8a8c98, 0, 14, { jit: 0.2 });
    for (const [x, z, r] of [
      [0, 0, 1.3],
      [1.9, 0.7, 0.8],
      [-1.4, 1.5, 0.9],
      [-1, -1.7, 0.7],
    ])
      b.add(dome(r), 0xe8ecf4, 0.05, { x, y: 1.3, z }).ring(r * 1.02, 0.08, x, 1.4, z, 0xffc060, 1.1).ball(r * 0.3, x, 1.3 + r * 0.95, z, 0xbfe8ff, 1.3, 0);
    return b.cyl(0.06, 0.06, 2, 1.2, 1.3, -1.4, 0xdfe4ee, 0, 4).add(cone(0.5, 0.3, 10), 0xf4f4f8, 0.1, { x: 1.2, y: 3.4, z: -1.4, rx: 2.4 });
  },
  rover: (b) => {
    b.box(1.1, 0.25, 0.7, 0, 0.75, 0, 0xe4d8b0, 0.1).box(0.35, 0.3, 0.4, 0.25, 1, 0, 0x7fd8ff, 0.7).cyl(0.03, 0.03, 0.6, -0.4, 1, 0, 0xffffff, 0, 3).dot(0.09, -0.4, 1.65, 0, 0xff5a4a, 2);
    for (const x of [-0.45, 0, 0.45]) for (const z of [-0.42, 0.42]) b.cyl(0.2, 0.2, 0.14, x, 0, z, 0x3c4050, 0, 8, { rx: 1.571, y: 0.65 });
    return b;
  },
  obelisk: (b) => {
    b.cyl(1.5, 1.3, 0.4, 0, 0.7, 0, 0x5a5c6a, 0, 7, { jit: 0.2 }).cyl(0.55, 0.36, 3.2, 0, 1, 0, 0x22242e, 0, 4).add(cone(0.36, 0.6, 4), 0x7fe8ff, 1.4, { y: 4.5 });
    for (let i = 0; i < 4; i++) b.box(0.72 - i * 0.08, 0.07, 0.72 - i * 0.08, 0, 1.5 + i * 0.66, 0, 0x5fd8ff, 1.5);
    return b;
  },
  // 宇宙の港
  spaceport: (b) => {
    b.cyl(1.2, 1.2, 5, 0, 0.6, 0, 0xc4ccda, -1, 12).cyl(2, 1.2, 0.8, 0, 5.4, 0, 0xe0e6f0, 0, 12).ball(0.6, 0, 6.6, 0, 0x7fe8ff, 1.6, 1);
    around(6, (a, i) => {
      b.box(3.6, 0.35, 0.8, Math.cos(a) * 2.8, 2 + (i % 2) * 1.6, Math.sin(a) * 2.8, 0x8f9ab4, 0, { ry: -a }).cyl(0.7, 0.7, 0.2, Math.cos(a) * 4.7, 2 + (i % 2) * 1.6, Math.sin(a) * 4.7, 0x4a5676, 0, 8);
      b.ball(0.42, Math.cos(a) * 4.7, 2.7 + (i % 2) * 1.6, Math.sin(a) * 4.7, [0xffffff, 0xff9a5a, 0x7ac0ff][i % 3], 0.35, 1, { sx: 1.9, sy: 0.7, ry: -a }).dot(0.16, Math.cos(a) * 5.4, 2.3 + (i % 2) * 1.6, Math.sin(a) * 5.4, 0x60ff90, 2);
    });
    return b.ring(3.6, 0.13, 0, 3, 0, 0x5fd0ff, 1.2);
  },
  freighter: (b) => {
    b.box(5, 0.4, 0.5, 0, 1.6, 0, 0x8a94a8).box(1, 1.1, 1.2, 2.6, 1.3, 0, 0xdfe5ef).box(0.1, 0.4, 0.9, 3.12, 1.8, 0, 0x7fe0ff, 1.3).cyl(0.7, 0.5, 0.8, 0, 0, 0, 0x5a6478, 0, 8, { rz: 1.571, x: -2.7, y: 1.8 }).ball(0.45, -3.2, 1.8, 0, 0x6fb8ff, 1.8, 0);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.box(0.9, 0.85, 0.8, -1.9 + i * 1.05, 1.4, s * 0.62, [0xe0702c, 0x3a90c8, 0xe8c040, 0x58a868][(i + (s > 0 ? 2 : 0)) % 4]);
    return b;
  },
  beacon: (b) => b.add(oct(0.42), 0x35405c, 0, { y: 1.2, sy: 1.5 }).ring(0.55, 0.05, 0, 1.2, 0, 0x5fffb0, 1.7).dot(0.2, 0, 1.95, 0, 0xffffff, 2.2).dot(0.13, 0, 0.5, 0, 0xff6a5a, 2),
  // 昇降機の塔
  elevator: (b) => {
    b.cyl(5.4, 4.2, 1.2, 0, 0, 0, 0x9a8468, -1, 16).cyl(2.4, 1.4, 2.4, 0, 1.2, 0, 0xd8c8a8, -1, 12).cyl(0.55, 0.55, 17, 0, 3, 0, 0xffe0a0, 0.5, 8);
    for (let i = 0; i < 5; i++) b.ring(2.2 - i * 0.28, 0.16, 0, 5.4 + i * 3, 0, 0xffb850, 1.2).ball(0.55, i % 2 ? 0.85 : -0.85, 6.6 + i * 2.8, 0, 0xffffff, 0.8, 1, { sy: 1.5 });
    around(8, (a) => b.box(0.4, 3, 1.1, Math.cos(a) * 5, 0.4, Math.sin(a) * 5, 0xc0a880, 0, { ry: -a }).dot(0.25, Math.cos(a) * 5, 3.7, Math.sin(a) * 5, 0xffd070, 2));
    return b.cyl(3, 2.2, 0.7, 0, 19.6, 0, 0xf0e4c8, -1, 14).ball(0.9, 0, 21, 0, 0xfff0b0, 1.6, 1);
  },
  podcar: (b) => b.ball(0.5, 0, 1.1, 0, 0xf4e8d0, 0.1, 1, { sx: 1.5 }).box(0.8, 0.2, 0.96, 0, 1.06, 0, 0xffb84a, 1.2).box(1.8, 0.06, 0.1, 0, 0.55, 0, 0xffe0a0, 0.7),
  relay: (b) => {
    b.cyl(0.2, 0.2, 2.4, 0, 0.6, 0, 0xd0c4ac, 0, 6);
    around(3, (a) => b.add(cone(0.8, 0.45, 12), 0xf6efe0, 0.1, { x: Math.cos(a) * 1.05, y: 2, z: Math.sin(a) * 1.05, rz: Math.cos(a) * 1.4, rx: -Math.sin(a) * 1.4 }).dot(0.16, Math.cos(a) * 1.7, 2.1, Math.sin(a) * 1.7, 0xffc050, 2));
    return b.ring(1.05, 0.05, 0, 2, 0, 0xffd080, 0.8).dot(0.2, 0, 3.2, 0, 0xff5a4a, 2.2);
  },
  // 採掘の帯
  orestation: (b) => {
    b.ball(1.9, 0, 1.9, 0, 0x6a5248, 0, 1, { jit: 0.8 });
    for (let i = 0; i < 7; i++) b.add(oct(0.42), 0xff7a3a, 1.3, { x: Math.cos(i * 2.4) * 1.7, y: 1.4 + b.r() * 1.6, z: Math.sin(i * 2.4) * 1.7, sy: 1.8, rz: b.r() * 2 });
    b.box(5.8, 0.3, 0.5, 0, 3.6, 0, 0xe0a030).box(0.4, 2, 0.4, 0, 3.4, 0, 0xc08828).cyl(0.7, 0.7, 0.4, -2.6, 0, 0, 0x8a8c9a, 0, 8, { rx: 1.571, y: 3 });
    return b.box(1, 0.8, 1, 2.6, 2.6, 0, 0x5a6478).dot(0.2, 2.6, 3.9, 0, 0xffe04a, 2.2);
  },
  orerock: (b) => {
    b.ball(0.7, 0, 1.1, 0, 0x5c4a46, 0, 0, { jit: 0.45 });
    for (let i = 0; i < 3; i++) b.add(oct(0.22), 0xff8a40, 1.4, { x: Math.cos(i * 2.1) * 0.55, y: 1.2 + i * 0.16, z: Math.sin(i * 2.1) * 0.55, sy: 1.7 });
    return b;
  },
  drill: (b) => {
    b.box(1.5, 0.8, 1.1, -0.5, 1, 0, 0xf0b030).box(0.5, 0.4, 0.8, -0.2, 1.8, 0, 0x7fe0ff, 0.9).add(cone(0.65, 1.9, 8), 0xb8c0cc, 0, { x: 1.3, y: 1.4, rz: -1.571 });
    for (let i = 0; i < 4; i++) b.ring(0.56 - i * 0.12, 0.06, 0.65 + i * 0.4, 1.4, 0, 0xff8a3a, 1.2, { rx: 0, ry: 1.571 });
    for (const s of [-1, 1]) b.box(1.7, 0.4, 0.28, -0.5, 0.7, s * 0.65, 0x3a3c48);
    return b;
  },
  // 空の庭園
  habitat: (b) => {
    b.cyl(4.4, 3, 1.6, 0, 1, 0, 0x6a7a80, -1, 18).cyl(4.5, 4.5, 0.4, 0, 2.6, 0, 0x5faa58, 0, 18).ring(4.6, 0.17, 0, 2.8, 0, 0xbffff0, 1.1);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        r = 1.2 + b.r() * 2.7;
      b.add(cone(0.5, 1.2 + b.r(), 6), [0x3f9a58, 0x6ac06a, 0xff9ac0][i % 3], 0.05, { x: Math.cos(a) * r, y: 3.7, z: Math.sin(a) * r });
    }
    b.cyl(0.9, 0.5, 3, 0, 3, 0, 0xf0f8f4, -1, 8).ball(0.6, 0, 6.4, 0, 0xc8fff0, 1.5, 1);
    around(4, (a) => b.add(new THREE.TorusGeometry(4.4, 0.08, 4, 18, 1.571), 0xe0fffa, 0.5, { y: 2.8, ry: a }));
    return b;
  },
  greendome: (b) => {
    b.cyl(1.4, 0.7, 0.7, 0, 0.8, 0, 0x7a8a90, 0, 12).add(dome(1.4), 0x6fd89a, 0.45, { y: 1.5 }).ring(1.45, 0.08, 0, 1.5, 0, 0xdffff0, 1);
    return around(3, (a) => b.add(new THREE.TorusGeometry(1.43, 0.045, 4, 12, 3.142), 0xf0fffa, 0.5, { y: 1.5, ry: a / 2 })) || b;
  },
  solarflower: (b) => {
    around(6, (a) => b.box(0.62, 0.05, 0.36, Math.cos(a) * 0.62, 1.2, Math.sin(a) * 0.62, 0x3a7ae0, 0.35, { ry: -a, rz: 0.35 }));
    return b.cyl(0.06, 0.06, 0.9, 0, 0.3, 0, 0x6ac080, 0.1, 4).ball(0.22, 0, 1.2, 0, 0xffe880, 1.7, 0);
  },
  // 日輪・炎の巣
  firebird: (b) => {
    b.ball(1.1, 0, 3, 0, 0xff8a20, 0.7, 1, { sx: 1.8 }).ball(0.6, 2.3, 4, 0, 0xffb040, 0.8, 1).cyl(0.4, 0.4, 1.4, 0, 0, 0, 0xff8a20, 0.7, 6, { x: 1.7, y: 3.6, rz: -0.8 }).add(cone(0.2, 0.7, 4), 0xfff4c0, 1.6, { x: 3.1, y: 4, rz: -1.57 });
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) b.add(cone(0.42, 3.4 - i * 0.18, 4), [0xe03210, 0xff6a18, 0xffb030][i % 3], 0.65, { x: 0.8 - i * 0.42, y: 3.4 + i * 0.16, z: s * (2 + i * 0.12), rx: s * 1.35, rz: 0.12 * i, sx: 0.8, sz: 0.4 });
    for (let i = -3; i < 4; i++) b.add(cone(0.24, 4, 4), i % 2 ? 0xe03a14 : 0xff9a28, 0.7, { x: -3.2, y: 2.6 - Math.abs(i) * 0.2, z: i * 0.55, rz: 1.45, ry: i * 0.13 }).dot(0.24, -5.2, 2.4, i * 0.86, 0xfff0a0, 2);
    return b;
  },
  flare: (b) => {
    for (let i = 0; i < 3; i++) b.add(cone(0.4 - i * 0.1, 1.3 - i * 0.2, 5), [0xff4a14, 0xff9a28, 0xfff0a0][i], 1 + i * 0.4, { y: 1.1 + i * 0.12, x: i * 0.05 });
    return b;
  },
  emberegg: (b) => {
    b.ball(1.15, 0, 1.7, 0, 0x3a1a18, 0, 2, { sy: 1.3 }).ball(1.09, 0, 1.7, 0, 0xff6a20, 1.4, 1, { sy: 1.32, jit: 0.22 });
    return around(9, (a) => b.add(cone(0.2, 1, 4), 0xff8a30, 1, { x: Math.cos(a) * 1.35, y: 0.7, z: Math.sin(a) * 1.35, rz: -Math.cos(a) * 0.9, rx: Math.sin(a) * 0.9 })) || b;
  },
  // 氷の星々
  iceplanet: (b) => {
    b.ball(1.9, 0, 2.3, 0, 0xa8e0ff, 0.14, 2, { jit: 0.12 }).ring(2.8, 0.13, 0, 2.3, 0, 0xe8faff, 0.8, { rx: 1.25 }).ring(3.2, 0.06, 0, 2.3, 0, 0x7fc8ff, 0.8, { rx: 1.25 });
    return around(8, (a, i) => b.add(cone(0.28, 1.1, 5), 0xf0fcff, 0.4, { x: Math.cos(a) * 1.9 * Math.cos(i), y: 2.3 + Math.sin(i) * 2.1, z: Math.sin(a) * 1.9 * Math.cos(i), rz: -Math.cos(a) * 1.3, rx: Math.sin(a) * 1.3 })) || b;
  },
  icering: (b) => around(14, (a, i) => b.add(oct(0.32 + (i % 3) * 0.08), i % 2 ? 0xd8f6ff : 0x8fd4ff, 0.6, { x: Math.cos(a) * 1.5, y: 1.6 + Math.sin(a) * 0.4, z: Math.sin(a) * 1.5, sy: 1.6, rz: a })) || b.ball(0.45, 0, 1.6, 0, 0xffffff, 1.3, 1),
  snowstar: (b) => {
    for (let i = 0; i < 3; i++) b.box(1.5, 0.07, 0.11, 0, 1.2, 0, 0xe8f8ff, 0.9, { ry: i * 1.047 });
    return around(6, (a) => b.add(oct(0.13), 0x9fdcff, 1.3, { x: Math.cos(a) * 0.72, y: 1.24, z: Math.sin(a) * 0.72 }).box(0.36, 0.05, 0.06, Math.cos(a) * 0.45, 1.22, Math.sin(a) * 0.45, 0xbfeaff, 1, { ry: -a + 1.571 })) || b;
  },
  // 日の宮
  suntemple: (b) => {
    for (let i = 0; i < 5; i++) b.box(7.6 - i * 1.35, 0.75, 7.6 - i * 1.35, 0, 0.8 + i * 0.75, 0, i % 2 ? 0xe8b850 : 0xc88a30, 0.08);
    b.box(1.3, 3.2, 0.8, 0, 0.9, 3, 0xffe0a0, 0.5, { rx: -0.72, y: 2.4, z: 2.7 });
    around(4, (a) => b.cyl(0.18, 0.18, 1.3, Math.cos(a + 0.785) * 0.8, 4.5, Math.sin(a + 0.785) * 0.8, 0xfff0c8, 0.3, 6));
    b.box(1.8, 0.3, 1.8, 0, 5.8, 0, 0xe8b850, 0.2).ball(0.85, 0, 7.2, 0, 0xffe070, 1.8, 1);
    return around(12, (a) => b.add(cone(0.16, 0.8, 4), 0xffb030, 1.5, { x: Math.cos(a) * 1.5, y: 7.2 + Math.sin(a) * 1.5, rz: a - 1.571 })) || b;
  },
  chariot: (b) => {
    b.cyl(0.6, 0.8, 0.7, -0.6, 1, 0, 0xffc040, 0.4, 10).ball(0.4, -0.6, 2, 0, 0xfff0a0, 1.8, 1);
    for (const s of [-1, 1]) {
      b.ring(0.6, 0.09, -0.6, 1, s * 0.85, 0xffe080, 1, { rx: 0 }).ball(0.32, 1.1, 1.2, s * 0.4, 0xfff4dc, 0.3, 1, { sx: 1.9 }).ball(0.2, 1.75, 1.65, s * 0.4, 0xfff4dc, 0.3, 1, { sx: 1.4 }).add(cone(0.14, 0.7, 4), 0xff8a30, 1.2, { x: 1.35, y: 1.75, z: s * 0.4, rz: 0.9 });
      for (const x of [0.75, 1.5]) b.cyl(0.05, 0.07, 0.6, x, 0.5, s * 0.4, 0xfff4dc, 0.2, 4);
    }
    return b;
  },
  sunflower: (b) => {
    around(10, (a) => b.add(cone(0.16, 0.55, 4), 0xffc830, 1, { x: Math.cos(a) * 0.55, y: 1.2, z: Math.sin(a) * 0.55, rz: -Math.cos(a) * 1.5, rx: Math.sin(a) * 1.5 }));
    return b.ball(0.35, 0, 1.2, 0, 0x8a4a20, 0.1, 1, { sy: 0.6 }).dot(0.14, 0, 1.45, 0, 0xffe890, 1.8);
  },
  // 方舟の船団
  ark: (b) => {
    b.ball(1.9, 0, 2, 0, 0xc8b48c, 0, 2, { sx: 3, sy: 0.7 }).box(9.4, 0.35, 2.8, 0, 2.2, 0, 0xe8dcc0).box(9, 0.3, 0.1, 0, 1.75, 1.55, 0xffd080, 1.2).box(9, 0.3, 0.1, 0, 1.75, -1.55, 0xffd080, 1.2);
    for (let i = 0; i < 6; i++) b.box(0.9, 1 + (i % 3) * 0.7, 1.4, -3.2 + i * 1.2, 2.5, 0, 0xd4ccd8, -1);
    b.add(dome(1), 0x7fe0b0, 0.6, { x: 0.2, y: 4.2 }).add(cone(1.3, 2.4, 8), 0xd8c498, 0, { x: 6.2, y: 2.1, rz: -1.571 });
    for (const s of [-1, 1]) b.box(5, 0.08, 2.4, -0.6, 2.2, s * 2.8, 0x4a6ac0, 0.35, { rx: -s * 0.35 }).ball(0.6, -5.4, 2, s * 0.8, 0x7fb8ff, 1.9, 1);
    return b;
  },
  escort: (b) => {
    b.add(cone(0.3, 1.5, 6), 0xe4ecff, 0.1, { y: 1.2, rz: -1.571 }).ball(0.2, -0.75, 1.2, 0, 0x6fb0ff, 2, 0);
    for (const s of [-1, 1]) b.box(0.6, 0.05, 0.7, -0.3, 1.18, s * 0.42, 0x8aa0e0, 0.1, { ry: s * 0.6 });
    return b;
  },
  lensship: (b) => {
    b.ring(1.35, 0.17, 0, 1.7, 0, 0xd0d8f0, 0.1, { rx: 0.4 }).cyl(1.25, 1.25, 0.07, 0, 0, 0, 0x6fc8ff, 0.6, 20, { y: 1.7, rx: 0.4 });
    return around(4, (a) => b.ball(0.26, Math.cos(a) * 1.5, 1.7 - Math.sin(a) * 0.58, Math.sin(a) * 1.38, 0xffe0a0, 1.5, 0)) || b;
  },
  // 小さな庭の星
  gardenplanet: (b) => {
    b.ball(1.9, 0, 2.2, 0, 0x4fae5c, 0.05, 2, { jit: 0.12 }).ball(1.86, 0.25, 2.2, 0.2, 0x3aa0dc, 0.15, 2);
    b.box(0.7, 0.55, 0.6, 0, 4.05, 0, 0xfff0d8).roof(1, 0.6, 0.9, 0, 4.6, 0, 0xe0503a).box(0.2, 0.22, 0.03, 0, 4.2, 0.32, 0xffc850, 1.6);
    return (
      around(7, (a, i) => b.cyl(0.06, 0.05, 0.5, Math.cos(a) * 1.3, 3.6, Math.sin(a) * 1.3, 0x7a5030, 0, 4, { rz: -Math.cos(a) * 0.7, rx: Math.sin(a) * 0.7 }).ball(0.36, Math.cos(a) * 1.6, 4, Math.sin(a) * 1.6, i % 2 ? 0x7ad070 : 0xff9ec4, 0.12, 0)) || b
    );
  },
  mushplanet: (b) => {
    b.ball(0.85, 0, 1.2, 0, 0xc8b088, 0, 1, { jit: 0.12 });
    for (const [x, z, h, c] of [
      [0, 0, 1.2, 0xff5a5a],
      [0.7, 0.3, 0.6, 0xffb040],
      [-0.6, 0.4, 0.7, 0xc070ff],
    ]) {
      b.cyl(0.15, 0.12, h, x, 1.7, z, 0xfff4e0, 0.1, 6).add(dome(0.35 + h * 0.4), c, 0.4, { x, y: 1.65 + h, z });
      for (let i = 0; i < 3; i++) b.dot(0.09, x + Math.cos(i * 2) * 0.3 * h, 1.65 + h + (0.35 + h * 0.4) * 0.85, z + Math.sin(i * 2) * 0.3 * h, 0xffffff, 1.6);
    }
    return b;
  },
  moonrabbit: (b) => {
    b.ball(0.55, 0, 0.75, 0, 0xffe48a, 0.6, 1).ball(0.26, -0.08, 1.45, 0, 0xffffff, 0.3, 1).ball(0.19, 0.16, 1.75, 0, 0xffffff, 0.3, 1).ball(0.09, -0.34, 1.42, 0, 0xffffff, 0.5, 0);
    for (const s of [-1, 1]) b.ball(0.07, 0.1, 2.08, s * 0.09, 0xffd8e4, 0.4, 0, { sy: 3.2 });
    return b;
  },
  // 銀漢・星座の獣
  starlion: (b) => {
    const P = [[4.4, 5.6, 0], [3.4, 6.8, 0.8], [2.2, 6.4, -0.8], [2.4, 4.8, 0], [3.6, 4.4, 0], [-2.4, 4.6, 0], [2.6, 1, 0.9], [1.4, 1, -0.9], [-2, 1, 0.9], [-3, 1, -0.9], [-4.4, 5.6, 0], [-5, 7, 0]]; // prettier-ignore
    stars(b, P, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [3, 5], [3, 6], [3, 7], [5, 8], [5, 9], [5, 10], [10, 11]], 0xffffff, 0x7fb0ff, 0.42); // prettier-ignore
    b.ball(1.3, 0, 4.6, 0, 0x4f78e0, 0.35, 1, { sx: 2.1, sz: 0.7 });
    return around(14, (a) => b.add(cone(0.24, 1.2, 4), 0xffd080, 0.9, { x: 2.8 + Math.cos(a) * 1.7, y: 5.5 + Math.sin(a) * 1.7, rz: a - 1.571 })) || b.ball(1, 2.8, 5.5, 0, 0x6f98f0, 0.5, 1);
  },
  starswan: (b) => {
    const P = [[3.2, 3.6, 0], [1.8, 2.6, 0], [0.4, 2.2, 0], [-1.6, 2.4, 0], [-3, 3, 0], [0.2, 3, 1.7], [-0.6, 3.6, 3], [0.2, 3, -1.7], [-0.6, 3.6, -3]]; // prettier-ignore
    stars(b, P, [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [2, 7], [7, 8]], 0xffffff, 0xa8c8ff, 0.32); // prettier-ignore
    for (const s of [-1, 1]) b.add(cone(0.9, 3, 3), 0x8fb0ff, 0.4, { x: -0.3, y: 2.9, z: s * 1.5, rx: s * 1.3, sx: 1, sz: 0.2 });
    return b.ball(0.7, -0.4, 2.3, 0, 0xc8dcff, 0.6, 1, { sx: 2 });
  },
  starfish: (b) => {
    b.ball(0.7, 0.2, 1.6, 0, 0x6fa8ff, 0.6, 1, { sx: 1.8, sz: 0.6 }).add(cone(0.7, 1.1, 4), 0x9fc8ff, 0.8, { x: -1.5, y: 1.6, rz: -1.571, sz: 0.25 }).add(cone(0.35, 0.8, 4), 0x9fc8ff, 0.8, { x: 0.1, y: 2.5, sz: 0.3 });
    return b.dot(0.17, 1.1, 1.8, 0.35, 0xffffff, 2.2).dot(0.17, 1.1, 1.8, -0.35, 0xffffff, 2.2).dot(0.2, -0.5, 1.6, 0.45, 0xffe0a0, 1.8).dot(0.2, 0.2, 1.5, 0.5, 0xffe0a0, 1.8);
  },
  // 天の川の渡し
  starbridge: (b) => {
    for (let i = -8; i < 9; i++) {
      const y = 1.6 + 2.6 * Math.cos(i * 0.19);
      b.box(0.66, 0.24, 2.3, i * 0.62, y, 0, i % 2 ? 0x9fd8ff : 0xe0f4ff, 0.55, { rz: -Math.sin(i * 0.19) * 0.75 });
      if (i % 2 === 0) for (const s of [-1, 1]) b.cyl(0.08, 0.08, 1, i * 0.62, y, s * 1.1, 0xffffff, 0.6, 4).dot(0.24, i * 0.62, y + 1.2, s * 1.1, 0xffe490, 2);
    }
    for (const x of [-5.2, 5.2]) b.box(0.5, 3, 0.5, x, 1, 1.3, 0xff8ab0, 0.7).box(0.5, 3, 0.5, x, 1, -1.3, 0xff8ab0, 0.7).box(0.6, 0.35, 3.6, x, 4, 0, 0xffa8c8, 0.9);
    return b;
  },
  starboat: (b) => {
    b.ball(0.8, 0, 1.1, 0, 0x8a6ae0, 0.2, 1, { sx: 2.2, sy: 0.55 }).box(3, 0.09, 1.1, 0, 1.25, 0, 0xffe0a0, 0.5).cyl(0.05, 0.05, 2.1, 0, 1.2, 0, 0xffffff, 0.5, 4).add(cone(0.9, 1.7, 3), 0xe8f0ff, 0.6, { x: -0.2, y: 2.3, sz: 0.12 });
    return b.dot(0.24, 1.6, 1.7, 0, 0xffd060, 2.2).dot(0.18, 0, 3.4, 0, 0xffffff, 2);
  },
  wishslip: (b) => {
    b.cyl(0.04, 0.03, 1.8, 0, 0.3, 0, 0x8ae0a0, 0.5, 4, { rz: 0.2 });
    const c = [0xff7a9a, 0xffe07a, 0x7ac8ff, 0xb48aff, 0x8affb0];
    for (let i = 0; i < 5; i++) b.box(0.16, 0.5, 0.03, Math.cos(i * 2.4) * 0.45, 0.7 + i * 0.2, Math.sin(i * 2.4) * 0.45, c[i], 1, { ry: i, rz: 0.15 });
    return b.dot(0.15, -0.2, 2.2, 0, 0xffffff, 2);
  },
  // 水晶の洞
  geode: (b) => {
    b.add(new THREE.SphereGeometry(2.2, 12, 7, 0, 6.283, 1.2, 1.94), 0x3c3450, 0, { y: 2.6, jit: 0.25 });
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 17) * 1.75;
      b.add(oct(0.42), [0x5ff0e0, 0x8a7aff, 0xd0fff8][i % 3], 1, { x: Math.cos(a) * r, y: 2.5 + (1.8 - r) * 0.6, z: Math.sin(a) * r, sy: 2.6 - r * 0.6, rz: -Math.cos(a) * r * 0.35, rx: Math.sin(a) * r * 0.35 });
    }
    return b;
  },
  prism: (b) => b.add(oct(0.45), 0x6ff4e4, 0.9, { y: 1.3, sy: 1.8, rz: 0.2 }).add(oct(0.26), 0xb49aff, 1.1, { x: 0.5, y: 0.95, sy: 1.6, rz: -0.4 }).add(oct(0.2), 0xffffff, 1.4, { x: -0.42, y: 1, z: 0.2, sy: 1.6 }),
  crystaltree: (b) => {
    b.cyl(0.24, 0.12, 1.6, 0, 0.4, 0, 0x7a6ab8, 0.2, 5);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        r = 1.25 - i * 0.09;
      b.add(oct(0.4), i % 2 ? 0x5fe8d8 : 0xc0b0ff, 0.9, { x: Math.cos(a) * r, y: 1.7 + i * 0.17, z: Math.sin(a) * r, sy: 1.8, rz: -Math.cos(a) * 0.8, rx: Math.sin(a) * 0.8 });
    }
    return b.add(oct(0.32), 0xffffff, 1.7, { y: 3.8, sy: 1.8 });
  },
  // 花火の野
  firework: (b) => {
    const c = [0xff5a4a, 0xffd04a, 0x5ac8ff, 0xff8ad8];
    for (let i = 0; i < 54; i++) {
      const y = 1 - (i / 53) * 2,
        q = Math.sqrt(1 - y * y),
        a = i * 2.4,
        k = i % 2 ? 2.7 : 1.7;
      b.add(cone(0.08, 0.9, 3), c[i % 4], 1.3, { x: Math.cos(a) * q * k, y: 3 + y * k, z: Math.sin(a) * q * k, rz: -Math.cos(a) * (1.571 - Math.asin(y)), rx: Math.sin(a) * (1.571 - Math.asin(y)) }).dot(0.13, Math.cos(a) * q * (k + 0.5), 3 + y * (k + 0.5), Math.sin(a) * q * (k + 0.5), 0xffffff, 1.8);
    }
    return b.ball(0.4, 0, 3, 0, 0xffffff, 2, 0);
  },
  sparkler: (b) => {
    b.cyl(0.03, 0.03, 0.8, 0, 0.3, 0, 0xd8a868, 0.3, 3);
    return around(9, (a, i) => b.box(0.7, 0.03, 0.03, Math.cos(a) * 0.35, 1.25 + Math.sin(i * 2) * 0.22, Math.sin(a) * 0.35, i % 2 ? 0xffc04a : 0xff7a3a, 1.6, { ry: -a, rz: Math.sin(i * 2) * 0.6 })) || b.dot(0.22, 0, 1.25, 0, 0xffffff, 2.4);
  },
  shellball: (b) => {
    b.ball(1, 0, 1.6, 0, 0xd83a30, 0.15, 2).ring(1.02, 0.12, 0, 1.6, 0, 0xffd050, 1).ring(1.02, 0.12, 0, 1.6, 0, 0xffd050, 1, { rx: 0 }).cyl(0.05, 0.05, 0.6, 0, 2.5, 0, 0xffe8b0, 0.4, 4).dot(0.24, 0, 3.25, 0, 0xfff0a0, 2.4);
    return around(5, (a) => b.dot(0.1, Math.cos(a) * 0.35, 3.3 + Math.sin(a) * 0.3, Math.sin(a) * 0.3, 0xffa040, 2)) || b;
  },
  // 蓮の雲
  lotus: (b) => {
    for (const [n, r, y, t, c] of [
      [10, 1.9, 1.6, 1.15, 0xff7ab4],
      [8, 1.3, 2, 0.75, 0xffa8d0],
      [6, 0.7, 2.3, 0.35, 0xffdcec],
    ])
      around(n, (a) => b.add(oct(0.62), c, 0.5, { x: Math.cos(a) * r, y, z: Math.sin(a) * r, sy: 2, sx: 0.8, sz: 0.55, rz: -Math.cos(a) * t, rx: Math.sin(a) * t }));
    return b.ball(0.5, 0, 2.3, 0, 0xffe88a, 1.7, 1);
  },
  lotusbud: (b) => b.add(oct(0.42), 0xff8abc, 0.7, { y: 1.35, sy: 1.6 }).cyl(0.04, 0.04, 0.8, 0, 0.2, 0, 0x7ae0a0, 0.3, 3).dot(0.12, 0, 2.05, 0, 0xffffff, 1.8),
  lotusleaf: (b) => {
    b.add(new THREE.CylinderGeometry(1.4, 1.1, 0.14, 18, 1, false, 0.3, 5.7), 0x4fc88a, 0.25, { y: 1 }).add(new THREE.CylinderGeometry(0.8, 0.7, 0.14, 14, 1, false, 1.4, 5.7), 0x7ae0a8, 0.3, { x: 1.1, y: 1.25, z: 0.9 });
    return b.ball(0.2, 0.2, 1.2, 0, 0xe0faff, 1.4, 1).dot(0.12, -0.5, 1.15, 0.4, 0xe0faff, 1.4);
  },
  // 果て・星の墓場: 燃え尽きた星の殻と、白い矮星、燃えがら
  deadstar: (b) => {
    b.ball(2.3, 0, 3, 0, 0x2a1c22, 0.05, 1).ball(1.75, 0.25, 3.35, 0.3, 0xff5a1e, 1.5, 1);
    around(9, (a, i) => b.add(oct(0.95), i % 2 ? 0x3a2a30 : 0x4a3434, 0.08, { x: Math.cos(a) * (2.5 + (i % 3) * 0.4), y: 3 + Math.sin(i * 2.3) * 1.5, z: Math.sin(a) * (2.5 + (i % 3) * 0.4), sx: 1.3, sy: 0.6, ry: a, rz: b.r() * 2 }));
    around(7, (a) => b.dot(0.18, Math.cos(a + 0.4) * 2.35, 3.3 + Math.sin(a * 3) * 0.9, Math.sin(a + 0.4) * 2.35, 0xffa040, 1.8));
    return b.ring(3.9, 0.1, 0, 2.6, 0, 0xb0584a, 0.5, { rx: 1.4 }).ring(4.3, 0.06, 0, 2.6, 0, 0xe0907a, 0.6, { rx: 1.75 });
  },
  whitedwarf: (b) => {
    for (const [r, c, x] of [
      [1.15, 0x7fb8ff, 1.571],
      [1.35, 0xff9ab8, 0.75],
      [1.35, 0x9af0e0, 2.4],
    ])
      b.ring(r, 0.09, 0, 1.6, 0, c, 0.9, { rx: x });
    return b.ball(0.52, 0, 1.6, 0, 0xf4fbff, 2.1, 1);
  },
  cinder: (b) => b.add(oct(0.5), 0x3c2c30, 0.1, { y: 1.1, sx: 1.2, rz: b.r() * 2 }).add(oct(0.26), 0xff6a2a, 1.6, { x: 0.12, y: 1.35, z: 0.16 }).dot(0.1, -0.5, 1.4, 0.2, 0xffb060, 1.8),
  // 始まりの火: 生まれたばかりの宇宙の、火の玉と光の粒
  genesis: (b) => {
    b.ball(0.95, 0, 2.6, 0, 0xfffbe6, 2.3, 1);
    for (const [r, c, x] of [
      [1.6, 0xffd060, 1.571],
      [2.2, 0xff7a38, 1.2],
      [2.7, 0xe04a8a, 1.9],
    ])
      b.ring(r, 0.1, 0, 2.6, 0, c, 1.1, { rx: x });
    around(12, (a, i) => b.add(cone(0.2, 1.5, 4), i % 2 ? 0xffb040 : 0xff6a4a, 1.3, { x: Math.cos(a) * 1.65, y: 2.6 + (i % 3) * 0.25 - 0.25, z: Math.sin(a) * 1.65, rz: -Math.cos(a) * 1.571, rx: Math.sin(a) * 1.571 }));
    return b;
  },
  firstlight: (b) => {
    for (const [x, y, z, r, c] of [
      [0, 1.5, 0, 0.62, 0xfff0b8],
      [0.8, 1.2, 0.3, 0.4, 0xffb048],
      [-0.6, 1.1, 0.5, 0.42, 0xff7a3a],
      [-0.1, 1.2, -0.75, 0.36, 0xff5a7a],
    ])
      b.ball(r, x, y, z, c, 1.7, 1).add(cone(r * 0.62, r * 2.2, 5), c, 1.2, { x, y: y + r * 1.4, z });
    return b;
  },
  quark: (b) => {
    const c = [0xff5a5a, 0x5affa0, 0x6a9aff];
    return around(3, (a, i) => b.dot(0.22, Math.cos(a) * 0.45, 1.2, Math.sin(a) * 0.45, c[i], 1.6)) || b.ring(0.45, 0.05, 0, 1.2, 0, 0xfff0d0, 1.2);
  },
  // 泡の宇宙
  bubble: (b) => {
    b.ball(0.7, 0, 2.5, 0, 0xffe0ff, 1.7, 1).ring(2.1, 0.09, 0, 2.5, 0, 0x8fe0ff, 1.1).ring(2.1, 0.09, 0, 2.5, 0, 0xc0a8ff, 1.1, { rx: 0 }).ring(2.1, 0.09, 0, 2.5, 0, 0x9ff8e8, 1.1, { rx: 0, ry: 1.571 }).ring(2.12, 0.05, 0, 2.5, 0, 0xffffff, 0.9, { rx: 0.8 }).ring(2.12, 0.05, 0, 2.5, 0, 0xffffff, 0.9, { rx: -0.8 });
    return around(10, (a, i) => b.dot(0.13, Math.cos(a) * 1.3, 2.5 + Math.sin(i * 2) * 0.8, Math.sin(a) * 1.3, 0xffffff, 1.7)) || b;
  },
  foam: (b) => {
    for (const [x, y, z, r] of [
      [0, 1.2, 0, 0.48],
      [0.6, 1, 0.2, 0.3],
      [-0.4, 0.85, 0.4, 0.24],
    ])
      b.add(new THREE.TorusGeometry(r, 0.05, 3, 12), 0x9fe4ff, 1.2, { x, y, z, rx: 1.4 }).add(new THREE.TorusGeometry(r, 0.05, 3, 12), 0xd0b8ff, 1.2, { x, y, z, rx: 0.3 }).dot(r * 0.35, x, y, z, 0xffffff, 1.8);
    return b;
  },
  twinbubble: (b) => {
    for (const [x, r, c] of [
      [-0.7, 1.05, 0x7fd8ff],
      [0.85, 0.75, 0xffa8e8],
    ])
      b.ring(r, 0.07, x, 1.7, 0, c, 1.1).ring(r, 0.07, x, 1.7, 0, c, 1.1, { rx: 0 }).ring(r, 0.07, x, 1.7, 0, c, 1.1, { rx: 0.8 }).ball(r * 0.4, x, 1.7, 0, 0xffffff, 1.5, 1);
    return b;
  },
  // 光の糸: 銀河と銀河をつなぐ、大きな網の結び目
  webnode: (b) => {
    b.ball(0.7, 0, 2.6, 0, 0xfff0ff, 2, 1);
    around(11, (a, i) => {
      const u = ((i * 0.618) % 1) * 1.6 - 0.8,
        q = Math.sqrt(1 - u * u),
        L = 1.9 + (i % 3) * 0.5,
        n = [Math.cos(a * 3) * q, u, Math.sin(a * 3) * q],
        c = [0xc79aff, 0x8ab8ff, 0xffa0e0][i % 3];
      for (let k = 1; k <= 5; k++) b.dot(0.25 - k * 0.018, n[0] * L * (k / 5), 2.6 + n[1] * L * (k / 5), n[2] * L * (k / 5), c, 1.3);
      b.dot(0.27, n[0] * L * 1.12, 2.6 + n[1] * L * 1.12, n[2] * L * 1.12, i % 2 ? 0xffd0ff : 0xd0e0ff, 1.5);
    });
    return b;
  },
  webknot: (b) => {
    const P = [0, 1, 2, 3, 4].map((i) => [Math.cos(i * 1.257) * 1.1, 1.6 + (i % 2 ? 0.55 : -0.45), Math.sin(i * 1.257) * 1.1]);
    P.forEach((p, i) => {
      const q = P[(i + 2) % 5];
      b.dot(0.26, ...p, 0xf0e0ff, 1.7);
      for (let k = 1; k < 6; k++) b.dot(0.13, p[0] + ((q[0] - p[0]) * k) / 6, p[1] + ((q[1] - p[1]) * k) / 6, p[2] + ((q[2] - p[2]) * k) / 6, i % 2 ? 0xb48aff : 0x8ac8ff, 1.3);
    });
    return b;
  },
  photon: (b) => {
    for (let i = 0; i < 6; i++) b.dot(0.2 - i * 0.024, 0.6 - i * 0.24, 1.2 + Math.sin(i * 1.4) * 0.24, 0, i ? 0xc0a0ff : 0xffffff, 1.7);
    return b;
  },
  // 事象の地平: 光を曲げる黒い球と、時空の抜け穴
  horizon: (b) => {
    b.ball(1.25, 0, 2.6, 0, 0x020204, 0, 2).ring(1.45, 0.09, 0, 2.6, 0, 0xeafffa, 1.9, { rx: 0.35 });
    for (const [r, w, c] of [
      [1.9, 0.16, 0xaafff0],
      [2.35, 0.14, 0x4ae0d0],
      [2.8, 0.1, 0x2a90c0],
    ])
      b.ring(r, w, 0, 2.6, 0, c, 1.2, { rx: 1.42 });
    return b;
  },
  wormhole: (b) => {
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) / 4;
      b.ring(0.36 + u * u * 1.05, 0.06, 0, 1.75 + u * 1.25, 0, i < 4 ? 0x6affd8 : i > 4 ? 0x9a8aff : 0xffffff, 1.2);
    }
    return b.dot(0.2, 0, 1.75, 0, 0xffffff, 2);
  },
  lensarc: (b) => {
    for (const [r, s] of [
      [0.62, 0],
      [0.62, 3.1416],
      [0.42, 1.2],
    ])
      b.add(new THREE.TorusGeometry(r, 0.06, 4, 10, 1.9), 0x8affe8, 1.4, { y: 1.2, rx: 1.571, rz: s });
    return b.dot(0.17, 0, 1.2, 0, 0xffffff, 1.9);
  },
};
