import * as THREE from 'three';

/** 部品を足して1つの形にまとめる道具です。色と発光の強さを頂点に持たせます。 */
export class Builder {
  /** 空の形を用意します。部品は add などで足します。 */
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.em = [];
    this.seed = 1;
  }
  /** 0〜1 の、再現できる乱数です。 */
  r() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  /**
   * 形を1つ加えます。
   * @param {THREE.BufferGeometry} geo 形 @param {number} color 色 @param {number} em 発光(負の値は窓明かり) @param {object} [o] 位置・回転・拡大
   * @returns {Builder} 自分自身
   */
  add(geo, color, em = 0, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, jit = 0, dark = 0.55 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(sx, sy, sz),
    );
    g.applyMatrix4(m);
    if (jit) {
      const p = g.attributes.position;
      const h = (a, b, c) => {
        const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5;
        return (s - Math.floor(s) - 0.5) * jit;
      };
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i),
          b = p.getY(i),
          c = p.getZ(i),
          q = (v) => Math.round(v * 50) / 50;
        p.setXYZ(i, a + h(q(a), q(b), q(c)), b + h(q(b), q(c), q(a)), c + h(q(c), q(a), q(b)));
      }
      g.computeVertexNormals();
    }
    const c = new THREE.Color(color),
      p = g.attributes.position,
      n = g.attributes.normal;
    let lo = 1e9,
      hi = -1e9;
    for (let i = 0; i < p.count; i++) {
      lo = Math.min(lo, p.getY(i));
      hi = Math.max(hi, p.getY(i));
    }
    for (let i = 0; i < p.count; i++) {
      const k = em > 0 ? 1 : dark + (1 - dark) * ((p.getY(i) - lo) / (hi - lo || 1));
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c.r * k, c.g * k, c.b * k);
      this.em.push(em);
    }
    return this;
  }
  /** 箱を加えます(yは底面の高さ)。 */ box(w, h, d, x, y, z, c, e = 0, o = {}) {
    return this.add(new THREE.BoxGeometry(w, h, d), c, e, { x, y: y + h / 2, z, ...o });
  }
  /** 円柱を加えます(yは底面の高さ)。 */ cyl(r0, r1, h, x, y, z, c, e = 0, n = 8, o = {}) {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, n), c, e, { x, y: y + h / 2, z, ...o });
  }
  /** 小さな光の粒を加えます(8面で軽くします)。 */ dot(r, x, y, z, c, e) {
    return this.add(new THREE.OctahedronGeometry(r, 0), c, e, { x, y, z });
  }
  /** 球を加えます。 */ ball(r, x, y, z, c, e = 0, d = 1, o = {}) {
    return this.add(new THREE.IcosahedronGeometry(r, d), c, e, { x, y, z, ...o });
  }
  /** 輪を加えます。 */ ring(r, t, x, y, z, c, e = 0, o = {}) {
    return this.add(new THREE.TorusGeometry(r, t, 5, 20), c, e, { x, y, z, rx: Math.PI / 2, ...o });
  }
  /** 反りのある屋根を加えます。 */
  roof(w, h, d, x, y, z, c, o = {}) {
    const P = [];
    const ov = 0.16,
      W = w / 2 + ov * w * 0.5,
      D = d / 2 + ov * d * 0.5,
      rw = w * 0.28;
    const q = (...a) => P.push(...a);
    const lift = h * 0.22;
    const A = [-W, lift, -D],
      B = [W, lift, -D],
      C = [W, lift, D],
      E = [-W, lift, D],
      F = [-rw, h, 0],
      G = [rw, h, 0],
      a = [-W * 0.62, h * 0.2, -D * 0.62],
      b = [W * 0.62, h * 0.2, -D * 0.62],
      cc = [W * 0.62, h * 0.2, D * 0.62],
      e = [-W * 0.62, h * 0.2, D * 0.62];
    const t = (p1, p2, p3) => q(...p1, ...p2, ...p3);
    const M = (p1, p2) => [(p1[0] + p2[0]) / 2, 0, ((p1[2] + p2[2]) / 2) * 1.0];
    for (const [p1, p2, i1, i2, t1, t2] of [
      [E, C, e, cc, F, G],
      [B, A, b, a, G, F],
      [C, B, cc, b, G, G],
      [A, E, a, e, F, F],
    ]) {
      const m = M(p1, p2);
      t(p1, m, i1);
      t(m, i2, i1);
      t(m, p2, i2);
      t(i1, i2, t2);
      if (t1 !== t2) t(i1, t2, t1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    this.add(g, c, -0.25, { x, y, z, dark: 0.7, ...o });
    return this.box(rw * 2.3, h * 0.13, d * 0.09, x, y + h * 0.96, z, 0xb8893c, 0.12);
  }
  /** 1つの形にして返します。@returns {THREE.BufferGeometry} */
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aE', new THREE.Float32BufferAttribute(this.em, 1));
    return g;
  }
}

const WARM = 0xffa63d,
  WALL = 0x4a322a,
  TILE = 0x3c3f50,
  WOOD = 0x33201c,
  VERM = 0xd8371f,
  HOT = 0xff2f7d;
/** 町家の窓を並べます。 */
function windows(b, w, d, y, n, h = 0.5) {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * w - w / 2;
    if (b.r() < 0.86) b.box((w / n) * 0.55, h, 0.06, x, y, d / 2 + 0.02, WARM, 1.5);
    if (b.r() < 0.7) b.box((w / n) * 0.55, h, 0.06, x, y, -d / 2 - 0.02, WARM, 1.2);
  }
  for (const s of [-1, 1]) if (b.r() < 0.8) b.box(0.06, h, d * 0.3, s * (w / 2 + 0.02), y, 0, WARM, 1.3);
}
/** 木の葉のかたまりを加えます。 */
function foliage(b, c, r, y, n = 4) {
  b.cyl(0.16, 0.1, y, 0, 0, 0, 0x2a1a18, 0, 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + 0.4,
      d = i ? r * 0.55 : 0;
    b.ball(r * (i ? 0.62 : 0.8), Math.cos(a) * d, y + (i ? 0 : r * 0.45), Math.sin(a) * d, c, 0, 0, { jit: 0.18, dark: 0.35 });
  }
}

/** 物の形の一覧です。どれも、足元が y=0、大きさは tier の半径にほぼ合わせています。 */
export const MODELS = {
  lantern: (b) => {
    b.cyl(0.05, 0.05, 1.5, 0, 0, 0, WOOD, 0, 4);
    b.box(0.7, 0.07, 0.07, 0.25, 1.45, 0, WOOD);
    b.ball(0.38, 0.5, 1.02, 0, 0xff5a24, 2.0, 1, { sy: 1.25 });
    b.cyl(0.16, 0.16, 0.08, 0.5, 1.46, 0, 0x1a1010);
  },
  pine: (b) => {
    b.cyl(0.14, 0.08, 1, 0, 0, 0, 0x2a1a18, 0, 5);
    for (let i = 0; i < 3; i++) b.cyl(1 - i * 0.24, 0.02, 0.9, 0, 0.6 + i * 0.55, 0, 0x1d3a3c, 0, 6, { jit: 0.12 });
  },
  maple: (b) => foliage(b, 0xa62c3a, 1.05, 1.15),
  tree: (b) => foliage(b, 0x24504a, 1, 1.1),
  cart: (b) => {
    b.box(1.3, 0.5, 0.8, 0, 0.35, 0, 0x54301f);
    b.box(1.1, 0.35, 0.6, 0, 0.85, 0, 0xb9862f, 0.12);
    for (const s of [-1, 1]) b.cyl(0.35, 0.35, 0.1, 0, 0.3, s * 0.48, 0x1a1210, 0, 10, { y: 0.35, rx: Math.PI / 2 });
  },
  stall: (b) => {
    b.box(1.5, 0.7, 0.9, 0, 0, 0, 0x5a2a22);
    b.box(1.4, 0.3, 0.8, 0, 0.72, 0, WARM, 1.1);
    for (const s of [-0.7, 0.7]) b.box(0.07, 1.5, 0.07, s, 0, 0.42, WOOD);
    for (let i = 0; i < 4; i++) b.box(0.44, 0.08, 1.3, -0.66 + i * 0.44, 1.5, 0.05, i % 2 ? 0xd9c9a8 : VERM, 0.1, { rx: 0.22 });
  },
  house: (b) => {
    b.box(2.9, 1.35, 2.3, 0, 0, 0, WALL);
    windows(b, 2.9, 2.3, 0.45, 4);
    b.roof(3.1, 1.25, 2.6, 0, 1.3, 0, TILE);
    b.box(0.9, 0.5, 0.5, 0, 0.35, 1.3, 0x8f2c26, 0.25);
  },
  machiya: (b) => {
    b.box(4.4, 1.7, 3.3, 0, 0, 0, WALL);
    windows(b, 4.4, 3.3, 0.6, 5, 0.65);
    b.roof(4.8, 0.9, 3.8, 0, 1.65, 0, TILE);
    b.box(3.4, 1.3, 2.5, 0, 2.3, 0, 0x46302c);
    windows(b, 3.4, 2.5, 2.65, 4, 0.55);
    b.roof(3.8, 1.5, 3, 0, 3.55, 0, TILE);
    for (const s of [-1.7, 0, 1.7]) b.ball(0.22, s, 1.5, 1.9, 0xff5a24, 2, 0);
  },
  torii: (b) => {
    for (const s of [-1, 1]) {
      b.cyl(0.2, 0.16, 3, s * 1.35, 0, 0, VERM, 0.18, 8);
      b.cyl(0.26, 0.26, 0.3, s * 1.35, 0, 0, 0x15100f, 0, 8);
    }
    b.box(3.9, 0.28, 0.4, 0, 3, 0, VERM, 0.2);
    b.box(4.3, 0.16, 0.5, 0, 3.28, 0, 0x1b1416);
    b.box(3.2, 0.2, 0.24, 0, 2.3, 0, VERM, 0.18);
    b.box(0.4, 0.5, 0.12, 0, 2.5, 0, 0xc99b3f, 0.6);
  },
  pagoda: (b) => {
    let y = 0.6;
    b.box(7, 0.6, 7, 0, 0, 0, 0x4a4450);
    for (let i = 0; i < 5; i++) {
      const w = 5 - i * 0.7;
      b.box(w, 1.5, w, 0, y, 0, 0x6e2620, 0.05);
      windows(b, w, w, y + 0.45, 4, 0.7);
      b.roof(w * 1.35, 1.3, w * 1.35, 0, y + 1.45, 0, TILE);
      y += 2.35;
    }
    b.cyl(0.12, 0.05, 3.4, 0, y, 0, 0xe0aa45, 0.8, 6);
    for (let i = 0; i < 5; i++) b.ring(0.38 - i * 0.04, 0.05, 0, y + 0.8 + i * 0.4, 0, 0xe0aa45, 0.8);
  },
  castle: (b) => {
    b.box(12, 3, 11, 0, 0, 0, 0x4c4a5a, 0, { dark: 0.5 });
    b.box(9, 2.6, 8, 0, 3, 0, 0xb9b2a8, 0.03);
    windows(b, 9, 8, 3.8, 8, 0.8);
    b.roof(10.4, 1.7, 9.4, 0, 5.5, 0, 0x27405a);
    b.box(6.8, 2.2, 6, 0, 6.6, 0, 0xb9b2a8, 0.03);
    windows(b, 6.8, 6, 7.2, 6, 0.8);
    b.roof(8, 1.6, 7, 0, 8.7, 0, 0x27405a);
    b.box(4.6, 2, 4, 0, 9.9, 0, 0xb9b2a8, 0.03);
    windows(b, 4.6, 4, 10.4, 4, 0.8);
    b.roof(5.8, 2.1, 5, 0, 11.8, 0, 0x27405a);
    for (const s of [-1, 1]) b.cyl(0.25, 0.05, 1.1, s * 1.5, 13.8, 0, 0xffc04d, 1.4, 5);
  },
  car: (b) => {
    b.box(1.3, 0.36, 0.66, 0, 0.12, 0, [0x7a2a2a, 0x2a4a7a, 0x8a8a92, 0xc9992f][1]);
    b.box(0.7, 0.28, 0.58, -0.05, 0.46, 0, 0x101622);
    for (const s of [-0.2, 0.2]) {
      b.box(0.08, 0.12, 0.14, 0.66, 0.26, s, 0xfff1c9, 3);
      b.box(0.08, 0.1, 0.14, -0.66, 0.28, s, 0xff2a18, 2.4);
    }
  },
  shop: (b) => {
    b.box(1.6, 1, 1.4, 0, 0, 0, 0x39415c);
    b.box(1.5, 0.45, 0.08, 0, 0.15, 0.7, 0xffc46b, 1.8);
    b.box(1.5, 0.22, 0.12, 0, 0.75, 0.72, 0x36d6ff, 1.6);
    b.box(0.5, 0.3, 0.5, 0.3, 1, 0, 0x2a3044);
  },
  lowrise: (b) => {
    b.box(2.8, 2.6, 2.6, 0, 0, 0, 0x3d4666, -1);
    b.box(2.9, 0.12, 2.7, 0, 2.6, 0, 0x59618a);
    b.box(0.8, 0.5, 0.8, 0.5, 2.7, 0.3, 0x2b3048);
    b.box(0.1, 1.2, 0.5, 1.45, 1, 0.9, 0xff4f8a, 1.8);
  },
  midrise: (b) => {
    b.box(4, 6, 3.8, 0, 0, 0, 0x36405f, -1);
    b.box(3.2, 1.6, 3, 0, 6, 0, 0x2f3856, -1);
    b.box(0.12, 3.4, 0.9, 2.06, 1.8, 0.9, 0x39d5ff, 1.7);
    b.cyl(0.05, 0.03, 1.8, 0.8, 7.6, 0.4, 0x9aa, 0, 4);
    b.ball(0.12, 0.8, 9.4, 0.4, 0xff2b20, 4, 0);
  },
  skyscraper: (b) => {
    b.box(6, 11, 5.6, 0, 0, 0, 0x2d3a5e, -1);
    b.box(4.8, 6, 4.4, 0, 11, 0, 0x33426a, -1);
    b.box(3.4, 3.5, 3, 0, 17, 0, 0x3b4c78, -1);
    b.box(6.1, 0.18, 5.7, 0, 11, 0, 0xffcf7a, 1.4);
    b.box(4.9, 0.18, 4.5, 0, 17, 0, 0xffcf7a, 1.4);
    b.cyl(0.14, 0.03, 4.5, 0, 20.5, 0, 0xaab, 0, 5);
    b.ball(0.2, 0, 25, 0, 0xff2b20, 4, 0);
  },
  train: (b) => {
    for (let i = -1; i < 2; i++) {
      b.box(1.7, 0.8, 0.8, i * 1.85, 0.5, 0, 0xd5dbe6, 0.05);
      b.box(1.6, 0.26, 0.86, i * 1.85, 0.85, 0, 0xffe2a4, 1.8);
      b.box(1.72, 0.1, 0.84, i * 1.85, 0.65, 0, 0x2fae6a, 0.6);
    }
    b.box(6, 0.14, 1.2, 0, 0.3, 0, 0x30354a);
    for (const s of [-2, 0, 2]) b.box(0.25, 0.32, 0.6, s, 0, 0, 0x3d435a);
  },
  wheel: (b) => {
    for (const s of [-1, 1])
      for (const t of [-1, 1]) b.box(0.22, 6.4, 0.22, s * 1.4, 0, t * 0.8, 0x8a93b5, 0, { rz: s * 0.26, x: s * 1.5 });
    const c = [0xff4f8a, 0xffc04d, 0x39d5ff, 0x6dff9a];
    b.ring(4.6, 0.13, 0, 6, 0, 0xff4f8a, 1.5, { rx: 0 });
    b.ring(3.9, 0.07, 0, 6, 0, 0x39d5ff, 1.3, { rx: 0 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      b.box(0.07, 4.6, 0.07, 0, 0, 0, 0x9fb0ff, 0.6, { x: Math.cos(a) * 2.3, y: 6 + Math.sin(a) * 2.3, rz: a - 1.57 });
      b.ball(0.45, Math.cos(a) * 4.7, 6 + Math.sin(a) * 4.7, 0, c[i % 4], 1.6, 0);
    }
  },
  tower: (b) => {
    for (let k = 0; k < 7; k++) {
      const w = 5.6 * Math.pow(0.66, k),
        h = 3.1;
      for (const [s, t] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ])
        b.box(0.42 - k * 0.03, h * 1.02, 0.42 - k * 0.03, s * w * 0.41, k * h, t * w * 0.41, k % 2 ? 0xf3e9e0 : 0xff4a24, 0.35, {
          rx: t * w * 0.028,
          rz: -s * w * 0.028,
        });
      b.box(w * 0.74, 0.22, w * 0.74, 0, (k + 1) * h - 0.1, 0, 0xffb060, 0.9);
    }
    b.box(2.7, 1.1, 2.7, 0, 9.3, 0, 0xfff0d0, 1.3);
    b.cyl(0.18, 0.04, 6, 0, 21.6, 0, 0xffe3b0, 1.2, 5);
  },
  boat: (b) => {
    b.box(1.5, 0.3, 0.55, 0, 0, 0, 0x6a3a24);
    b.box(0.5, 0.35, 0.4, -0.3, 0.3, 0, 0xffc46b, 1.2);
    b.cyl(0.04, 0.03, 1.5, 0.2, 0.3, 0, WOOD, 0, 4);
    b.box(0.05, 0.9, 0.8, 0.26, 0.65, 0, 0xe8dcc4, 0.12);
  },
  cloud: (b) => {
    for (const [x, z, r] of [
      [0, 0, 0.8],
      [0.8, 0.1, 0.55],
      [-0.8, 0, 0.6],
      [0.2, 0.5, 0.5],
    ])
      b.ball(r, x, 3 + r * 0.2, z, 0xaeb6d8, 0.08, 1, { sy: 0.6, dark: 0.55 });
  },
  village: (b) => {
    for (const [x, z, s] of [
      [0, 0, 1],
      [0.8, 0.5, 0.7],
      [-0.7, 0.4, 0.8],
      [0.2, -0.7, 0.7],
    ]) {
      b.box(0.6 * s, 0.4 * s, 0.5 * s, x, 0.1, z, WALL);
      b.cyl(0.52 * s, 0.02, 0.36 * s, x, 0.1 + 0.4 * s, z, TILE, 0, 4, { ry: 0.78 });
      b.box(0.3 * s, 0.18 * s, 0.05, x, 0.18, z + 0.26 * s, WARM, 2);
    }
  },
  forest: (b) => {
    for (const [x, z, s] of [
      [0, 0, 1],
      [0.7, 0.3, 0.8],
      [-0.6, 0.4, 0.75],
      [0.1, -0.7, 0.85],
      [-0.6, -0.4, 0.6],
    ])
      b.cyl(0.45 * s, 0.02, 1.3 * s, x, 0, z, 0x1f4a42, 0, 5, { jit: 0.1 });
  },
  hill: (b) => {
    b.add(new THREE.ConeGeometry(2, 1.7, 9, 3), 0x2d5a48, 0, { y: 0.85, jit: 0.4, dark: 0.4 });
    b.box(0.3, 0.3, 0.3, 0.7, 0.8, 0.6, WARM, 1.5);
  },
  port: (b) => {
    b.box(3, 0.2, 1.6, 0, 0, 0, 0x4a4550);
    for (let i = 0; i < 4; i++) {
      b.box(0.6, 0.6, 0.8, -1.1 + i * 0.75, 0.2, -0.3, [0x8f2c26, 0x2f5a8a, 0xb9862f, 0x3f7a5a][i]);
      b.box(0.12, 0.12, 0.12, -1.1 + i * 0.75, 0.5, 0.7, WARM, 3);
    }
    b.box(0.12, 1.9, 0.12, 1.2, 0.2, 0.4, VERM, 0.2);
    b.box(1.5, 0.12, 0.12, 0.8, 2, 0.4, VERM, 0.2);
  },
  mountain: (b) => {
    b.add(new THREE.ConeGeometry(3.5, 4.2, 9, 5), 0x3a4a5e, 0, { y: 2.1, jit: 0.8, dark: 0.35 });
    b.add(new THREE.ConeGeometry(1.25, 1.5, 9, 2), 0xe3ecff, 0.08, { y: 3.6, jit: 0.24 });
  },
  volcano: (b) => {
    b.add(new THREE.CylinderGeometry(1.3, 5.9, 5.4, 12, 5), 0x3a2a30, 0, { y: 2.7, jit: 0.9, dark: 0.4 });
    b.cyl(1.15, 1.15, 0.2, 0, 5.25, 0, 0xff6a1a, 3.2, 10);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + 0.3;
      b.box(0.34, 3.4, 0.2, Math.cos(a) * 3.1, 1.9, Math.sin(a) * 3.1, 0xff4a12, 2.2, { rx: Math.sin(a) * 0.7, rz: -Math.cos(a) * 0.7 });
    }
  },
  fuji: (b) => {
    b.add(new THREE.CylinderGeometry(1.2, 9, 7.6, 18, 7), 0x33476e, 0, { y: 3.8, jit: 0.45, dark: 0.35 });
    b.add(new THREE.CylinderGeometry(1.24, 3.6, 2.5, 18, 3), 0xf4f7ff, 0.14, { y: 6.5, jit: 0.4 });
  },
  debris: (b) => {
    b.add(new THREE.TetrahedronGeometry(0.62, 0), 0x8791ab, 0.04, { y: 1.4, jit: 0.3 });
    b.box(0.5, 0.05, 0.4, 0.4, 1.6, 0.2, 0xb9862f, 0.4, { rz: 0.5 });
  },
  satellite: (b) => {
    b.box(0.5, 0.5, 0.6, 0, 1.2, 0, 0xd0a040, 0.35);
    for (const s of [-1, 1]) {
      b.box(1, 0.04, 0.55, s * 0.85, 1.42, 0, 0x2a55c8, 0.6);
      b.box(0.98, 0.05, 0.04, s * 0.85, 1.43, 0, 0xbfd0ff, 0.6);
    }
    b.cyl(0.05, 0.36, 0.25, 0, 1.75, 0, 0xe8ecf8, 0.1, 8);
  },
  rocket: (b) => {
    b.cyl(0.3, 0.26, 1.5, 0, 0.9, 0, 0xe9edf5, 0.05, 8);
    b.cyl(0.26, 0.01, 0.6, 0, 2.4, 0, VERM, 0.2, 8);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09;
      b.box(0.3, 0.5, 0.06, Math.cos(a) * 0.35, 0.8, Math.sin(a) * 0.35, VERM, 0.2, { ry: -a });
    }
    b.cyl(0.05, 0.24, 0.8, 0, 0.15, 0, 0xffb040, 3.4, 6);
  },
  asteroid: (b) => b.ball(1.75, 0, 1.8, 0, 0x5a5262, 0, 1, { jit: 0.95, sy: 0.8, dark: 0.35 }),
  rock: (b) => b.ball(0.85, 0, 1.2, 0, 0x6a5348, 0, 0, { jit: 0.55, dark: 0.35 }),
  ice: (b) => b.add(new THREE.OctahedronGeometry(0.85, 0), 0x9fd8ff, 0.4, { y: 1.3, jit: 0.3 }),
  station: (b) => {
    b.cyl(0.7, 0.7, 4.6, 0, 0, 0, 0xc4cbdc, 0, 10, { rz: Math.PI / 2, y: 2 });
    b.box(1.5, 0.3, 0.2, 0, 2.5, 0.6, 0xffd98a, 2);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        b.box(0.9, 0.06, 2.4, s * 1.6, 2, t * 2, 0x2a55c8, 0.55);
        b.box(0.06, 0.09, 2.4, s * 1.6, 2.02, t * 2, 0xbfd0ff, 0.7);
      }
    b.ring(1.7, 0.2, 0, 2, 0, 0xe6e9f2, 0.05, { rx: 0, ry: Math.PI / 2 });
  },
  colony: (b) => {
    b.ring(4.4, 0.62, 0, 2.6, 0, 0xc2c9dd, 0.03);
    b.ring(4.4, 0.4, 0, 3, 0, 0x5fd8a0, 0.8);
    b.cyl(0.8, 0.8, 3, 0, 1.1, 0, 0xdfe5f2, 0.05, 10);
    for (let i = 0; i < 4; i++) b.box(8, 0.2, 0.3, 0, 2.5, 0, 0x98a4c4, 0, { ry: i * 0.785 });
    for (let i = 0; i < 14; i++) {
      const a = i * 0.449;
      b.ball(0.2, Math.cos(a) * 5, 2.6, Math.sin(a) * 5, 0xffc46b, 3, 0);
    }
  },
  gate: (b) => {
    b.ring(7.4, 0.75, 0, 7, 0, 0x39405c, 0.02, { rx: 0 });
    b.ring(6.6, 0.16, 0, 7, 0, 0x55e0ff, 2.4, { rx: 0 });
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      b.box(1.3, 1.3, 1.6, 0, 0, 0, 0xc99b3f, 0.4, { x: Math.cos(a) * 7.4, y: 7 + Math.sin(a) * 7.4, rz: a });
    }
  },
  comet: (b) => {
    b.ball(0.9, 0, 1.6, 0, 0xc9f2ff, 1.6, 1);
    for (let i = 0; i < 5; i++)
      b.add(new THREE.ConeGeometry(0.5 - i * 0.05, 3.2 + i * 0.4, 5), 0x5fb8ff, 0.8, {
        x: -1.9 - i * 0.12,
        y: 1.6 + (i - 2) * 0.18,
        z: ((i % 3) - 1) * 0.3,
        rz: Math.PI / 2,
      });
  },
  moonlet: (b) => b.ball(1.7, 0, 2, 0, 0x9a93a0, 0, 2, { jit: 0.24, dark: 0.3 }),
  planet: (b) => {
    b.ball(3.1, 0, 3.4, 0, 0x3f74b8, 0.04, 3, { dark: 0.3 });
    b.ball(3.02, 0, 3.4, 0, 0x4f9a5a, 0.04, 2, { jit: 0.42, dark: 0.3 });
  },
  giant: (b) => {
    const c = [0xd9a066, 0xc07a48, 0xe8c796, 0xa86238, 0xe0b078, 0xb87848];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.SphereGeometry(5.3, 28, 3, 0, 6.2832, (i / 9) * Math.PI, Math.PI / 9);
      b.add(g, c[i % 6], 0.06, { y: 5.4, dark: 0.75, rz: 0.2 });
    }
  },
  ringed: (b) => {
    const c = [0xe8cf9a, 0xd2ac6e, 0xf2e2b8, 0xc09858];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.SphereGeometry(5.6, 28, 3, 0, 6.2832, (i / 8) * Math.PI, Math.PI / 8);
      b.add(g, c[i % 4], 0.07, { y: 6.4, dark: 0.75, rz: 0.38 });
    }
    for (const [r0, r1, q] of [
      [6.8, 8.2, 0xcfae76],
      [8.4, 9.6, 0xf0dcae],
      [9.8, 10.8, 0x9a7a4a],
    ]) {
      for (const s of [1, -1]) {
        const g = new THREE.RingGeometry(r0, r1, 56);
        g.rotateX((-s * Math.PI) / 2);
        b.add(g, q, 0.28, { y: 6.4, rz: 0.38, dark: 1 });
      }
    }
  },
  star: (b) => {
    b.ball(0.42, 0, 1.3, 0, 0xffd98a, 1.9, 1);
    b.add(new THREE.OctahedronGeometry(0.95, 0), 0xffb84d, 1.1, { y: 1.3, sx: 0.22, sz: 0.22 });
    b.add(new THREE.OctahedronGeometry(0.95, 0), 0xffb84d, 1.1, { y: 1.3, sy: 0.18, sz: 0.18 });
  },
  bluestar: (b) => {
    b.ball(0.46, 0, 1.3, 0, 0xa8d4ff, 2.1, 1);
    b.add(new THREE.OctahedronGeometry(1.1, 0), 0x5fa8ff, 1.2, { y: 1.3, sx: 0.2, sz: 0.2 });
    b.add(new THREE.OctahedronGeometry(1.1, 0), 0x5fa8ff, 1.2, { y: 1.3, sy: 0.17, sz: 0.17 });
  },
  cluster: (b) => {
    for (let i = 0; i < 16; i++) {
      const a = b.r() * 6.28,
        d = Math.pow(b.r(), 0.8) * 1.8;
      b.dot(0.14 + b.r() * 0.22, Math.cos(a) * d, 1.6 + (b.r() - 0.5) * 1.6, Math.sin(a) * d, i % 3 ? 0xffe2ae : 0x9fd0ff, 3);
    }
  },
  redgiant: (b) => {
    b.ball(2.7, 0, 3.2, 0, 0xff4a1e, 1.1, 4, {});
    b.ring(3.5, 0.06, 0, 3.2, 0, 0xffa040, 1.6);
    b.ball(1.9, 0, 4.15, 0.5, 0xff9038, 1.35, 3);
  },
  nebula: (b) => {
    const c = [0x8a4fff, 0xff4fa0, 0x4f8aff, 0xffb060];
    for (let i = 0; i < 11; i++) {
      const a = b.r() * 6.28,
        d = b.r() * 2.6;
      b.ball(0.7 + b.r() * 1.1, Math.cos(a) * d, 1.6 + b.r() * 1.6, Math.sin(a) * d, c[i % 4], 0.5, 1, { jit: 0.5 });
    }
  },
  pulsar: (b) => {
    b.ball(1.3, 0, 4.4, 0, 0xcfe6ff, 3, 2);
    for (const s of [0, Math.PI])
      b.add(new THREE.ConeGeometry(0.9, 5.4, 10, 1, true), 0x6fb4ff, 1.4, {
        y: 4.4 + (s ? 3.6 : -3.6) * 0.96,
        x: s ? -0.9 : 0.9,
        rz: s ? 0.25 : Math.PI + 0.25,
      });
    b.ring(3.1, 0.1, 0, 4.4, 0, 0x9f7aff, 1.8);
    b.ring(4.4, 0.07, 0, 4.4, 0, 0x6fb4ff, 1.5, { rx: 1.2 });
  },
  hole: (b) => {
    b.ball(3, 0, 4, 0, 0x000000, 0.001, 3);
    for (let i = 0; i < 5; i++)
      b.ring(3.7 + i * 0.95, 0.4 - i * 0.05, 0, 4, 0, [0xfff0c0, 0xffb040, 0xff7a24, 0xd83a1a, 0x7a1a3a][i], 2.4 - i * 0.38, { sz: 0.35 });
  },
  dwarfgal: (b) => spiral(b, 0.95, 1.3, 2, 5, 0xffd9a0, 0x7f9fe8, 0.42),
  spiralgal: (b) => spiral(b, 2.1, 1.8, 2, 14, 0xffe0b0, 0x6f9cf5, 0.75),
  ellipgal: (b) => {
    b.ball(0.62, 0, 1.8, 0, 0xffc98a, 1.25, 1, { sy: 0.75 });
    for (let i = 0; i < 28; i++) {
      const a = b.r() * 6.28,
        d = 0.6 + b.r() * 1.5;
      b.dot(0.12, Math.cos(a) * d, 1.8, Math.sin(a) * d * 0.7, 0xffc080, 1.2);
    }
  },
  quasar: (b) => {
    b.ball(0.9, 0, 4, 0, 0xffffff, 4, 2);
    for (let i = 0; i < 4; i++) b.ring(1.5 + i * 0.6, 0.2, 0, 4, 0, [0xfff0c0, 0xffa040, 0xff5a3a, 0x9a2a6a][i], 2 - i * 0.3, { sz: 0.4 });
    for (const s of [1, -1]) b.add(new THREE.ConeGeometry(0.5, 4.2, 8, 1, true), 0x9fd0ff, 2, { y: 4 + s * 2.3, rz: s > 0 ? Math.PI : 0 });
  },
  supercluster: (b) => {
    for (let i = 0; i < 26; i++) {
      const a = b.r() * 6.28,
        d = Math.pow(b.r(), 0.7) * 5.4,
        y = 3 + (b.r() - 0.5) * 3.4;
      b.ball(0.24 + b.r() * 0.4, Math.cos(a) * d, y, Math.sin(a) * d, [0xffe2ae, 0x9fd0ff, 0xffa0c8][i % 3], 2.6, 0);
      if (i % 2)
        b.box(0.07, 0.07, d, Math.cos(a) * d * 0.5, y, Math.sin(a) * d * 0.5, 0xa878ff, 0.9, {
          ry: 1.5708 - a,
          x: (Math.cos(a) * d) / 2,
          z: (Math.sin(a) * d) / 2,
        });
    }
  },
  attractor: (b) => {
    b.ball(2.4, 0, 6, 0, 0xffd98a, 2.6, 3);
    for (let i = 0; i < 6; i++) b.ring(3.4 + i * 1, 0.13, 0, 6, 0, i % 2 ? 0xffb84d : 0xa878ff, 1.7, { rx: 0.5 + i * 0.42, ry: i * 0.7 });
  },
};
/** 渦巻銀河を、小さな粒の列で作ります。 */
function spiral(b, R, y, arms, n, c0, c1, e = 1) {
  b.ball(R * 0.24, 0, y, 0, c0, 3.4 * e, 1, { sy: 0.7 });
  for (let k = 0; k < arms; k++)
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n,
        a = k * (6.283 / arms) + u * 3.6;
      b.dot(
        R * (0.15 - u * 0.06),
        Math.cos(a) * R * (0.2 + u * 0.8),
        y,
        Math.sin(a) * R * (0.2 + u * 0.8),
        u < 0.4 ? c0 : c1,
        (2.3 - u) * e,
      );
    }
}

/** 敵の形です。[世界の組][種類] で選びます。敵は、必ず紅紫の光を持ちます。 */
export const FOES = {
  town: {
    chaser: (b) => {
      b.ball(1, 0, 1.6, 0, 0xc9b8a0, 0.2, 1, { sy: 1.25 });
      for (const y of [0.9, 1.6, 2.3]) b.ring(0.98, 0.07, 0, y, 0, 0x3a1a1a);
      b.ball(0.42, 0.85, 1.9, 0, 0xfff4e0, 1.6, 1);
      b.ball(0.2, 1.2, 1.95, 0, HOT, 4, 1);
      b.box(0.7, 0.16, 0.5, 1, 1.05, 0, HOT, 2.4, { rz: -0.5 });
      b.cyl(0.5, 0.5, 0.2, 0, 2.8, 0, 0x1a1010);
    },
    swarm: (b) => crane(b, 0xf2e6ea),
  },
  machine: {
    chaser: (b) => {
      b.box(1.3, 0.5, 1.1, 0, 1.4, 0, 0x2a3048);
      b.box(0.3, 0.2, 0.8, 0.7, 1.55, 0, HOT, 3.4);
      for (const [s, t] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        b.box(0.7, 0.08, 0.08, s * 0.8, 1.7, t * 0.75, 0x58618a, 0, { ry: -s * t * 0.7 });
        b.cyl(0.42, 0.42, 0.06, s * 1.1, 1.85, t, 0x9aa6cc, 0.25, 10);
      }
    },
    shooter: (b) => {
      b.box(2.4, 0.7, 1.7, 0, 0.3, 0, 0x3a4660);
      b.box(1.2, 0.55, 1.1, -0.1, 1, 0, 0x4a5878);
      b.box(1.7, 0.2, 0.2, 1.2, 1.2, 0, 0x222a3c);
      b.ball(0.2, 2.1, 1.3, 0, HOT, 4, 0);
      for (const s of [-0.95, 0.95]) {
        b.box(2.6, 0.5, 0.35, 0, 0, s, 0x1a1f2e);
        b.box(1.6, 0.08, 0.06, 0, 0.75, s * 0.9, HOT, 2.4);
      }
    },
    charger: (b) => {
      b.add(new THREE.ConeGeometry(0.55, 3.4, 6), 0xaab4d0, 0.04, { y: 1.8, rz: -Math.PI / 2 });
      b.box(1.2, 0.1, 3, -0.5, 1.75, 0, 0x6a78a0);
      b.box(0.5, 0.9, 0.1, -1.4, 1.9, 0, HOT, 1.4);
      b.ball(0.34, -1.8, 1.8, 0, HOT, 4, 1);
    },
    swarm: (b) => {
      b.add(new THREE.OctahedronGeometry(0.6, 0), 0x5a6488, 0.1, { y: 1.5, sx: 1.4 });
      b.ball(0.24, 0.5, 1.6, 0, HOT, 3.6, 0);
      b.box(0.1, 0.05, 1.7, 0, 1.6, 0, 0xaab4d0, 0.2);
    },
    mine: (b) => {
      b.ball(1.2, 0, 1.8, 0, 0x2a3048, 0, 1);
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785;
        b.add(new THREE.ConeGeometry(0.22, 0.9, 5), HOT, 2.4, {
          x: Math.cos(a) * 1.5,
          y: 1.8,
          z: Math.sin(a) * 1.5,
          rz: -Math.PI / 2,
          ry: 0,
        });
      }
      b.ring(1.25, 0.12, 0, 1.8, 0, HOT, 2.6);
    },
  },
  cosmic: {
    chaser: (b) => {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257;
        b.add(new THREE.OctahedronGeometry(0.75, 0), 0x2a1238, 0.1, {
          x: Math.cos(a) * 0.7,
          y: 1.6 + (i % 2) * 0.4,
          z: Math.sin(a) * 0.7,
          sy: 1.6,
          rx: a,
          jit: 0.2,
        });
      }
      b.ball(0.5, 0, 1.9, 0, HOT, 3.4, 1);
    },
    shooter: (b) => {
      b.ball(1.3, 0, 1.9, 0, 0x1c0d2c, 0.05, 2);
      b.ball(0.7, 0.8, 2.2, 0, 0xffe4f0, 1.8, 2);
      b.ball(0.36, 1.35, 2.35, 0, HOT, 4.4, 1);
      b.ring(1.9, 0.12, 0, 1.9, 0, HOT, 2);
      b.ring(2.2, 0.07, 0, 1.9, 0, 0x9f5aff, 2, { rx: 1 });
    },
    charger: (b) => {
      b.add(new THREE.ConeGeometry(0.75, 3, 7), 0xffe0ea, 1.6, { y: 1.8, rz: -Math.PI / 2, x: 0.6 });
      b.ball(0.9, -0.6, 1.8, 0, HOT, 2.6, 1, { jit: 0.3 });
      for (let i = 0; i < 3; i++)
        b.add(new THREE.ConeGeometry(0.4, 2.4, 5), 0xb02a8a, 1.4, { x: -2, y: 1.8 + (i - 1) * 0.35, z: (i - 1) * 0.5, rz: Math.PI / 2 });
    },
    swarm: (b) => crane(b, 0xff9ac8),
    mine: (b) => {
      b.ball(1, 0, 1.8, 0, 0x14081f, 0.05, 2);
      for (let i = 0; i < 3; i++) b.ring(1.4 + i * 0.35, 0.1, 0, 1.8, 0, i % 2 ? 0x9f5aff : HOT, 2.6, { rx: 0.6 + i, ry: i * 1.1 });
    },
  },
  /** 行列の灯です。笠と台のある、小さな行灯の形にします。 */
  lamp: (b) => {
    b.ball(0.62, 0, 1.7, 0, 0xffd98a, 1.9, 1, { sy: 1.2 });
    b.add(new THREE.ConeGeometry(0.95, 0.5, 6), 0xc2371d, 0.5, { y: 2.65 });
    b.add(new THREE.CylinderGeometry(0.6, 0.5, 0.18, 6), 0xc2371d, 0.4, { y: 0.85 });
    b.ring(0.92, 0.06, 0, 1.7, 0, 0xffe9a8, 2.2);
  },
  gold: (b) => {
    b.ball(0.8, 0, 1.9, 0, 0xffc84a, 1.5, 1);
    b.ring(1.2, 0.14, 0, 1.9, 0, 0xffe9a8, 2.4);
    b.ring(1.2, 0.1, 0, 1.9, 0, 0xffe9a8, 2.4, { rx: 0 });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      b.add(new THREE.ConeGeometry(0.2, 0.9, 4), 0xffe9a8, 2, { x: Math.cos(a) * 0.55, y: 3, z: Math.sin(a) * 0.55 });
    }
  },
};
/** 折り鶴を作ります。 */
function crane(b, c) {
  b.add(new THREE.OctahedronGeometry(0.5, 0), c, 0.35, { y: 1.6, sx: 1.7, sz: 0.5 });
  for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(0.5, 1.5, 3), c, 0.45, { y: 1.95, z: s * 0.75, rx: s * 1.1, sx: 0.8, sz: 0.2 });
  b.add(new THREE.ConeGeometry(0.16, 1, 4), HOT, 1.8, { x: 0.95, y: 2.05, rz: -0.7 });
}

/** 主(ボス)の形です。body は動かない部分、parts は動かす部分です。半径1の大きさにそろえます。 */
export const BOSSES = {
  neko: () => {
    const b = new Builder(),
      W = 0xf4ead8,
      G = 0xffc04d;
    b.ball(0.85, 0, 0.75, 0, W, 0.16, 3, { sy: 0.95, dark: 0.6 });
    b.ball(0.62, 0.12, 1.7, 0, W, 0.18, 3, { dark: 0.75 });
    for (const s of [-1, 1]) {
      b.add(new THREE.ConeGeometry(0.24, 0.42, 4), W, 0.16, { x: 0.05, y: 2.26, z: s * 0.36, ry: 0.78 });
      b.add(new THREE.ConeGeometry(0.13, 0.26, 4), VERM, 0.6, { x: 0.13, y: 2.24, z: s * 0.36, ry: 0.78 });
      b.ball(0.13, 0.62, 1.8, s * 0.25, HOT, 3.4, 1, { sy: 1.4 });
      b.ball(0.28, 0.6, 0.14, s * 0.42, W, 0.16, 2);
      for (let i = 0; i < 3; i++) b.box(0.03, 0.03, 0.55, 0.62, 1.55 + i * 0.09, s * 0.55, 0x2a1a1a, 0, { ry: s * 0.3 });
    }
    b.ball(0.09, 0.74, 1.64, 0, VERM, 1, 1);
    b.ring(0.58, 0.09, 0.05, 1.28, 0, VERM, 0.5);
    b.ball(0.2, 0.62, 1.16, 0, G, 1.4, 2);
    b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 18), G, 1.1, { x: 0.8, y: 0.72, z: 0.1, rz: Math.PI / 2, sx: 1.4 });
    b.ball(0.3, -0.35, 1.02, 0.55, 0x2a2024, 0, 2);
    b.ball(0.24, 0.05, 2.14, -0.18, 0xc8622a, 0.1, 2);
    const a = new Builder();
    a.cyl(0.2, 0.24, 0.95, 0, 0, 0, W, 0.18, 12);
    a.ball(0.29, 0, 1.02, 0, W, 0.2, 2);
    a.ball(0.12, 0.2, 1.06, 0, 0xff9a9a, 0.7, 1);
    return { body: b.done(), parts: [{ geo: a.done(), at: [0.12, 1.15, -0.72], anim: 'wave' }] };
  },
  tetto: () => {
    const b = new Builder();
    for (let k = 0; k < 5; k++) {
      const w = 1.7 * Math.pow(0.72, k),
        h = 0.62;
      for (const [s, t] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        b.box(0.13, h * 1.03, 0.13, s * w * 0.42, k * h, t * w * 0.42, k % 2 ? 0xf3e9e0 : 0xff4a24, 0.28, {
          rx: t * w * 0.09,
          rz: -s * w * 0.09,
        });
      }
      b.box(w * 0.8, 0.08, w * 0.8, 0, (k + 1) * h - 0.04, 0, 0xffb060, 0.7);
    }
    b.box(1.05, 0.62, 0.9, 0, 3, 0, 0x2c3450);
    b.box(0.12, 0.2, 0.72, 0.52, 3.25, 0, HOT, 4);
    b.cyl(0.06, 0.02, 1.3, 0, 3.6, 0, 0xffe3b0, 1.6, 5);
    for (const s of [-1, 1]) b.ball(0.3, 0, 2.7, s * 0.85, 0x3a4468, 0, 1);
    const a = new Builder();
    a.box(0.2, 1.5, 0.2, 0, -1.4, 0, 0xff4a24, 0.25);
    a.box(0.32, 0.9, 0.32, 0, -2.2, 0, 0x2c3450);
    a.ball(0.2, 0, -2.3, 0, HOT, 3.6, 1);
    return {
      body: b.done(),
      parts: [
        { geo: a.done(), at: [0, 2.75, 0.95], anim: 'arm' },
        { geo: a.done(), at: [0, 2.75, -0.95], anim: 'arm2' },
      ],
    };
  },
  reiki: () => {
    const b = new Builder();
    b.ball(1, -0.05, 0.42, 0, 0x2f5a4a, 0.02, 3, { sy: 0.5, jit: 0.1, dark: 0.45 });
    b.ring(0.98, 0.1, -0.05, 0.36, 0, 0xc99b3f, 0.5);
    b.add(new THREE.ConeGeometry(0.66, 1.15, 9, 4), 0x3a4a5e, 0, { x: -0.1, y: 1.3, jit: 0.2, dark: 0.35 });
    b.cyl(0.16, 0.12, 0.05, -0.1, 1.86, 0, 0xff6a1a, 4, 8);
    b.add(new THREE.ConeGeometry(0.34, 0.6, 8, 2), 0x35614c, 0, { x: 0.32, y: 1, z: 0.42, jit: 0.12 });
    b.add(new THREE.ConeGeometry(0.3, 0.5, 8, 2), 0x35614c, 0, { x: -0.5, y: 0.95, z: -0.42, jit: 0.12 });
    for (const [x, z] of [
      [0.5, 0.2],
      [0.1, 0.72],
      [-0.5, 0.4],
      [0.3, -0.6],
    ])
      b.box(0.08, 0.08, 0.08, x, 0.86, z, WARM, 3);
    const h = new Builder();
    h.ball(0.3, 0.42, 0.06, 0, 0x4a7a5e, 0.04, 2, { sx: 1.35 });
    h.cyl(0.17, 0.2, 0.5, 0.1, 0, 0, 0x3d6a50, 0, 8, { rz: -1.35, y: 0, x: 0.1 });
    for (const s of [-1, 1]) {
      h.ball(0.07, 0.6, 0.17, s * 0.17, HOT, 4, 1);
      h.add(new THREE.ConeGeometry(0.05, 0.34, 5), 0xe8dcc4, 0.2, { x: 0.36, y: 0.36, z: s * 0.13, rz: 0.4 });
    }
    const f = new Builder();
    f.ball(0.36, 0, 0, 0.3, 0x3d6a50, 0.02, 2, { sy: 0.32, sz: 1.5, sx: 0.8 });
    return {
      body: b.done(),
      parts: [
        { geo: h.done(), at: [0.95, 0.42, 0], anim: 'nod' },
        { geo: f.done(), at: [0.5, 0.22, 0.75], anim: 'flip' },
        { geo: f.done(), at: [-0.6, 0.22, 0.7], anim: 'flip' },
        { geo: f.done(), at: [0.5, 0.22, -0.75], anim: 'flip', ry: Math.PI },
        { geo: f.done(), at: [-0.6, 0.22, -0.7], anim: 'flip', ry: Math.PI },
      ],
    };
  },
  moon: () => {
    const b = new Builder();
    b.ball(1, 0, 1.1, 0, 0xd8d2c4, 0.14, 4, { jit: 0.035, dark: 0.5 });
    for (let i = 0; i < 26; i++) {
      const a = b.r() * 6.28,
        q = Math.acos(b.r() * 2 - 1),
        r = 0.07 + b.r() * 0.14,
        x = Math.sin(q) * Math.cos(a),
        y = Math.cos(q),
        z = Math.sin(q) * Math.sin(a);
      if (x > 0.55) continue;
      b.ball(r, x * 0.95, 1.1 + y * 0.95, z * 0.95, 0x8f897f, 0.04, 1);
    }
    const e = new Builder();
    e.ball(0.5, 0, 0, 0, 0xfff2ea, 1.1, 3, { sx: 0.5 });
    e.ball(0.27, 0.16, 0, 0, HOT, 2.6, 2, { sx: 0.5 });
    e.ball(0.12, 0.27, 0, 0, 0x140008, 0.001, 2, { sx: 0.5 });
    return { body: b.done(), parts: [{ geo: e.done(), at: [0.74, 1.32, 0], anim: 'eye' }] };
  },
  mirror: () => {
    const b = new Builder();
    b.ball(0.5, 0, 1.15, 0, 0x120822, 0.05, 3, { dark: 0.9 });
    b.ball(0.24, 0.36, 1.15, 0, HOT, 3.2, 2, { sx: 0.6 });
    b.ball(0.1, 0.48, 1.15, 0, 0x140008, 0.001, 1, { sx: 0.6 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      b.add(new THREE.ConeGeometry(0.09, 0.5, 4), i % 2 ? 0xd8c8ff : 0xffd27a, 0.9, {
        x: Math.cos(a) * 1.02,
        y: 0.22,
        z: Math.sin(a) * 1.02,
        rz: 0.2,
      });
    }
    b.ring(1.02, 0.05, 0, 0.12, 0, 0xffc04d, 1.2);
    const parts = [];
    for (const [r, c, e, an] of [
      [0.98, 0xc9b8ff, 1.1, 'gyro'],
      [0.8, 0xff7ac0, 1.3, 'gyro2'],
      [0.64, 0xffe2a0, 1.5, 'gyro3'],
    ]) {
      const q = new Builder();
      q.add(new THREE.TorusGeometry(r, 0.055, 6, 40), c, e);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283;
        q.ball(0.09, Math.cos(a) * r, Math.sin(a) * r, 0, c, e * 1.6, 1);
      }
      parts.push({ geo: q.done(), at: [0, 1.15, 0], anim: an });
    }
    return { body: b.done(), parts };
  },
};
