import * as THREE from 'three';
import { around } from './shapes.js';

/**
 * 世界の作り込みを細かくするための、物の形です。使い方は Models.js の MODELS と同じです。
 * 大きさは、stages.js の段階(t)の目安に合わせます。
 * @type {Record<string,(b:import('./Models.js').Builder)=>object>}
 */
export const MORE = {
  // 宵町
  bamboo: (b) => {
    for (let i = 0; i < 6; i++) {
      const x = (b.r() - 0.5) * 1.2,
        z = (b.r() - 0.5) * 1.2,
        h = 2.2 + b.r() * 1.5;
      b.cyl(0.07, 0.05, h, x, 0, z, 0x6f9a4a, 0, 5);
      b.ball(0.38, x + 0.1, h, z, 0x4f8f45, 0, 0, { sy: 0.55, jit: 0.2 });
    }
    return b;
  },
  well: (b) => {
    b.cyl(0.75, 0.75, 0.7, 0, 0, 0, 0x6d6a72, 0, 10).cyl(0.55, 0.55, 0.04, 0, 0.69, 0, 0x16384c, 0.15, 10);
    for (const x of [-0.7, 0.7]) b.box(0.12, 1.9, 0.12, x, 0, 0, 0x4a2f24);
    b.roof(1.5, 0.6, 1.2, 0, 1.75, 0, 0x4a4152);
    return b.cyl(0.13, 0.11, 0.25, 0, 1.05, 0, 0x7a5236, 0, 6);
  },
  shrine: (b) => {
    b.box(4.4, 0.5, 3.8, 0, 0, 0, 0x77717c).box(3, 1.7, 2.4, 0, 0.5, 0, 0xc43a24);
    b.box(2.2, 1.1, 0.06, 0, 0.6, 1.22, 0xffb04a, 0.9);
    around(6, (a, i) => b.box(0.16, 2, 0.16, (i % 3) * 1.7 - 1.7, 0.5, i < 3 ? 1.6 : -1.6, 0xe04a2c));
    b.roof(4.2, 1.7, 3.6, 0, 2.3, 0, 0x2f4a4a);
    for (const x of [-0.8, 0.8]) b.box(0.1, 1.1, 0.1, x, 3.7, 0, 0xd8a540, 0.2, { rz: x > 0 ? -0.6 : 0.6 });
    for (const x of [-1.8, 1.8]) b.cyl(0.18, 0.22, 0.8, x, 0, 2.6, 0x8a8590, 0, 6).box(0.36, 0.3, 0.36, x, 0.8, 2.6, 0xffc060, 1.2);
    return b;
  },
  yagura: (b) => {
    for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) b.box(0.3, 7.4, 0.3, x * 0.85, 0, z * 0.85, 0x4a2c20, 0, { rz: x * 0.04, rx: -z * 0.04 });
    for (const y of [1.8, 3.8, 5.8]) b.box(3, 0.16, 3, 0, y, 0, 0x5a3626);
    b.box(3.6, 0.3, 3.6, 0, 7.2, 0, 0x6a4230).box(2.5, 1.5, 2.5, 0, 7.5, 0, 0x33201c).box(2.6, 0.5, 2.6, 0, 8, 0, 0xffa63d, 1);
    b.roof(3.6, 1.6, 3.6, 0, 9, 0, 0x3c3f50);
    return b.cyl(0.42, 0.3, 0.7, 0, 6.3, 0, 0xc79a4c, 0.3, 8);
  },
  // 摩天都
  bus: (b) => {
    b.box(1.9, 0.7, 0.75, 0, 0.15, 0, 0xd8432f).box(1.8, 0.35, 0.78, 0, 0.55, 0, 0xffe2a8, 0.7).box(1.86, 0.1, 0.74, 0, 0.9, 0, 0xf4f0ea);
    return b.box(0.06, 0.16, 0.6, 0.96, 0.25, 0, 0xfff4c8, 1.6).box(0.06, 0.16, 0.6, -0.96, 0.25, 0, 0xff2a2a, 1.4);
  },
  billboard: (b) => {
    b.box(1.6, 2.2, 1.6, 0, 0, 0, 0x3a4258, -1);
    for (const x of [-0.9, 0.9]) b.box(0.1, 1.2, 0.1, x, 2.2, 0, 0x7a8294);
    b.box(2.6, 1.5, 0.12, 0, 2.7, 0, 0x141a2c).box(2.4, 0.4, 0.16, 0, 3.6, 0, 0xff3f8f, 1.5).box(1.5, 0.3, 0.16, -0.4, 3.1, 0, 0x3fe0ff, 1.5);
    return b.ball(0.2, 0.85, 3.2, 0.1, 0xffe45c, 1.6, 0);
  },
  crane: (b) => {
    for (let i = 0; i < 9; i++) b.box(0.5, 0.12, 0.5, 0, i * 0.85, 0, 0xf2b01e, 0, { ry: i * 0.4 });
    for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22]) b.box(0.09, 7.4, 0.09, x, 0, z, 0xf2b01e);
    b.box(6.6, 0.26, 0.3, 1.5, 7.5, 0, 0xf2b01e).box(0.9, 0.7, 0.7, -1.5, 7, 0, 0x5a6070).box(0.7, 0.7, 0.6, 0.3, 6.8, 0, 0xffe2a8, 0.5);
    b.box(0.05, 3, 0.05, 3.6, 4.5, 0, 0xc0c4cc).box(1, 0.4, 0.5, 3.6, 4.1, 0, 0x8a4a34);
    b.box(3.6, 2.4, 3, 1, 0, 1.8, 0x565e72, -1).dot(0.16, 4.8, 7.9, 0, 0xff3030, 2.2);
    return b.dot(0.16, 0, 8.1, 0, 0xff3030, 2.2);
  },
  stadium: (b) => {
    b.add(new THREE.CylinderGeometry(8.2, 6.8, 3.4, 28, 1, true), 0xb9c4d8, 0, { y: 1.7, sz: 0.8 });
    b.add(new THREE.CylinderGeometry(7.8, 4.6, 2.8, 28, 1, true), 0x46608f, 0.12, { y: 1.8, sz: 0.8 });
    b.cyl(4.7, 4.7, 0.12, 0, 0.35, 0, 0x2f9a4a, 0.25, 24, { sz: 0.8 }).box(0.12, 0.05, 6.4, 0, 0.48, 0, 0xffffff, 0.6);
    b.ring(1.2, 0.07, 0, 0.5, 0, 0xffffff, 0.6).ring(8.2, 0.16, 0, 3.45, 0, 0x8fd8ff, 1.3, { sy: 0.8 });
    around(6, (a) => {
      const x = Math.cos(a + 0.5) * 8,
        z = Math.sin(a + 0.5) * 6.4;
      b.box(0.2, 6, 0.2, x, 0, z, 0x8a92a4).box(1.3, 0.7, 0.3, x, 5.8, z, 0xfff6d8, 1.9, { ry: -a });
    });
    return b;
  },
  // 群島
  palm: (b) => {
    b.cyl(0.13, 0.08, 1.9, 0, 0, 0, 0x7a5a3c, 0, 5, { rz: 0.14 });
    around(7, (a) => b.box(1.1, 0.05, 0.24, -0.15 + Math.cos(a) * 0.5, 1.75, Math.sin(a) * 0.5, 0x3f9a55, 0, { ry: -a, rz: -0.35 }));
    return b.ball(0.13, -0.05, 1.7, 0.15, 0x9a5a2c, 0, 0);
  },
  sailship: (b) => {
    b.box(3, 0.6, 0.95, 0, 0.1, 0, 0x6a3f28).box(0.8, 0.5, 0.85, -1.2, 0.7, 0, 0x7f4d30).box(0.05, 0.3, 0.6, -1.62, 0.8, 0, 0xffc46a, 1.2);
    for (const [x, h] of [
      [-0.7, 2.5],
      [0.35, 3],
    ])
      b.box(0.09, h, 0.09, x, 0.6, 0, 0x4a2f22)
        .box(0.08, h * 0.42, 1.7, x + 0.12, 0.95, 0, 0xf6ecd6, 0.15, { rz: 0.1 })
        .box(0.08, h * 0.28, 1.3, x + 0.1, 0.95 + h * 0.48, 0, 0xe05a3c, 0.2, { rz: 0.1 });
    return b.add(new THREE.ConeGeometry(0.34, 1.2, 4), 0x6a3f28, 0, { x: 1.9, y: 0.55, rz: -1.35 });
  },
  lighthouse: (b) => {
    b.ball(1.9, 0, 0.1, 0, 0x6a6460, 0, 1, { sy: 0.45, jit: 0.4 });
    for (let i = 0; i < 5; i++) b.cyl(1 - i * 0.12, 0.88 - i * 0.12, 1.05, 0, 0.6 + i * 1.05, 0, i % 2 ? 0xe2402c : 0xf5efe4, 0, 10);
    b.cyl(0.75, 0.75, 0.16, 0, 5.85, 0, 0x4a4f5c, 0, 10).cyl(0.4, 0.4, 0.8, 0, 6, 0, 0xfff0b0, 2.4, 8);
    b.add(new THREE.ConeGeometry(0.62, 0.7, 10), 0xc63a28, 0, { y: 7.15 });
    return b.box(1.3, 0.8, 1, 1.4, 0.5, 0.4, 0xeae2d2).roof(1.3, 0.5, 1.1, 1.4, 1.3, 0.4, 0xb0452f);
  },
  // 天蓋
  panel: (b) => {
    b.box(1.5, 0.05, 0.8, 0, 1.3, 0, 0x2f55c8, 0.35, { rx: 0.5, rz: 0.3 });
    return b.box(1.56, 0.03, 0.06, 0, 1.34, 0, 0xe4ecff, 0.4, { rx: 0.5, rz: 0.3 }).box(0.3, 0.14, 0.2, 0.7, 1.45, 0.1, 0xc9a24a, 0, { rz: 0.8 });
  },
  shuttle: (b) => {
    b.cyl(0.45, 0.38, 2.5, 0, 0.9, 0, 0xf2f4f8, 0, 10, { rz: 1.571, y: 1.6 }).ball(0.4, 1.35, 1.6, 0, 0x1c222e, 0, 1, { sx: 1.5 });
    b.box(1.5, 0.08, 2.4, -0.6, 1.35, 0, 0xdfe4ee).box(0.75, 0.9, 0.08, -1.05, 1.85, 0, 0xe9edf5, 0, { rz: 0.35 }).box(1.4, 0.05, 0.5, 0, 2.02, 0, 0x2f3a52);
    for (const z of [-0.22, 0.22]) b.ball(0.22, -1.4, 1.6, z, 0x6fd8ff, 2, 0);
    return b;
  },
  telescope: (b) => {
    around(7, (a, i) => b.cyl(0.72, 0.72, 0.12, i ? Math.cos(a) * 1.35 : 0, 2.6, i ? Math.sin(a) * 1.35 : 0, 0xffc64a, 0.55, 6));
    b.box(4.4, 0.1, 2.6, 0, 1.4, 0, 0xb68ae0, 0.2).box(4, 0.08, 2.2, 0, 1.15, 0, 0x8a6ab8, 0.1);
    around(3, (a) => b.box(0.07, 2.4, 0.07, Math.cos(a) * 0.8, 2.7, Math.sin(a) * 0.8, 0x2c3040, 0, { rz: Math.cos(a) * 0.33, rx: -Math.sin(a) * 0.33 }));
    return b.cyl(0.3, 0.2, 0.18, 0, 4.9, 0, 0xffd880, 0.8, 6);
  },
  // 日輪
  probe: (b) => {
    b.cyl(0.55, 0.1, 0.25, 0, 1.45, 0, 0xf4efe6, 0.1, 12).box(0.35, 0.35, 0.35, 0, 1.1, 0, 0xc99a3a, 0.15);
    return b.box(1.9, 0.05, 0.08, 0, 1.2, 0, 0x9aa2b4).dot(0.1, 0, 1.85, 0, 0xff6a4a, 1.8);
  },
  crystal: (b) => {
    around(7, (a, i) => b.add(new THREE.OctahedronGeometry(0.5, 0), i % 2 ? 0xffb45c : 0xff7a9a, 0.7, { x: Math.cos(a) * 0.7, y: 1.6 + Math.sin(i * 2) * 0.4, z: Math.sin(a) * 0.7, sy: 2.6, rx: Math.sin(a) * 0.7, rz: -Math.cos(a) * 0.7 }));
    return b.add(new THREE.OctahedronGeometry(0.6, 0), 0xffe2b0, 1.1, { y: 1.9, sy: 2.4 });
  },
  lavaball: (b) => {
    b.ball(2.35, 0, 2.7, 0, 0x2c1414, 0, 2, { jit: 0.3, dark: 0.5 }).ball(2.26, 0, 2.7, 0, 0xff5a1c, 1.25, 2);
    around(3, (a) => b.dot(0.24, Math.cos(a) * 3.3, 2.7 + Math.sin(a * 2) * 0.6, Math.sin(a) * 3.3, 0xffa040, 1.4));
    return b;
  },
  // 銀漢
  binary: (b) => {
    b.ball(0.75, -0.95, 1.8, 0, 0xffa04a, 1.35, 2).ball(0.55, 1.1, 1.8, 0, 0x7fc0ff, 1.6, 2);
    return b.ring(1.55, 0.045, 0, 1.8, 0, 0xffe0b0, 0.8, { rx: 1.35 }).ring(1.9, 0.03, 0, 1.8, 0, 0x9fc8ff, 0.6, { rx: 1.75 });
  },
  remnant: (b) => {
    for (let i = 0; i < 46; i++) {
      const y = 1 - (i / 45) * 2,
        q = Math.sqrt(1 - y * y),
        a = i * 2.4,
        r = 2.4 + b.r() * 0.6;
      b.add(new THREE.OctahedronGeometry(0.2 + b.r() * 0.22, 0), [0x4fe8d0, 0xff5f8a, 0xffc86a][i % 3], 0.9, { x: Math.cos(a) * q * r, y: 2.7 + y * r * 0.85, z: Math.sin(a) * q * r, sx: 1.7, ry: a });
    }
    return b.ball(0.4, 0, 2.7, 0, 0xeaf6ff, 2.2, 1);
  },
  jet: (b) => {
    b.add(new THREE.CylinderGeometry(4.4, 4.4, 0.14, 26), 0xff9a4a, 0.6, { y: 3 }).add(new THREE.CylinderGeometry(2.6, 2.6, 0.2, 22), 0xffe0a0, 1.2, { y: 3 });
    b.ball(1.1, 0, 3, 0, 0x04030a, 0, 2);
    for (const s of [-1, 1])
      b.add(new THREE.ConeGeometry(0.7, 4.6, 10, 1, true), 0x8fa8ff, 1.1, { y: 3 + s * 3, rx: s > 0 ? Math.PI : 0 }).add(new THREE.CylinderGeometry(0.12, 0.12, 5.4, 6), 0xffffff, 2.2, { y: 3 + s * 2.8 });
    return b;
  },
  // 果て
  ringgal: (b) => {
    b.ball(0.5, 0, 1.7, 0, 0xffe0a8, 1.5, 1);
    around(22, (a, i) => b.dot(0.17 + (i % 3) * 0.05, Math.cos(a) * 1.75, 1.7 + Math.sin(a) * 0.5, Math.sin(a) * 1.65, i % 4 ? 0x6fb0ff : 0xff8fd0, 1.2));
    return b.ring(1.75, 0.06, 0, 1.7, 0, 0x8fc0ff, 0.7, { rx: 1.27 });
  },
  barredgal: (b) => {
    b.ball(0.5, 0, 1.7, 0, 0xffe6b8, 1.4, 1, { sx: 2.6, sy: 0.7 });
    for (const s of [0, 3.1416])
      for (let i = 0; i < 12; i++) {
        const a = s + i * 0.21,
          r = 1.25 + i * 0.075;
        b.dot(0.22 - i * 0.012, Math.cos(a) * r, 1.7, Math.sin(a) * r, i % 3 ? 0x8fb0ff : 0xffb0d8, 1);
      }
    return b;
  },
  knot: (b) => {
    b.add(new THREE.TorusKnotGeometry(1.7, 0.13, 72, 5, 2, 3), 0xb48aff, 0.85, { y: 2.7 });
    around(9, (a, i) => b.dot(0.26, Math.cos(a) * 2.3, 2.7 + Math.sin(a * 3) * 0.9, Math.sin(a) * 2.3, i % 2 ? 0xffe0a0 : 0xff9ae0, 1.6));
    return b;
  },
};
