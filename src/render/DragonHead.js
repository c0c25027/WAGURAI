import * as THREE from 'three';
import { Builder } from './Models.js';

/** 頭の断面です。[x, 幅の半分, 上の高さ, 下の高さ] を、首から鼻先へ並べます。 */
const SKULL = [
  [-1.7, 0.7, 0.62, -0.62],
  [-1.0, 0.92, 0.88, -0.66],
  [-0.3, 0.98, 0.98, -0.56],
  [0.35, 0.9, 0.9, -0.42],
  [0.9, 0.66, 0.6, -0.34],
  [1.45, 0.5, 0.42, -0.3],
  [2.0, 0.46, 0.38, -0.3],
  [2.42, 0.54, 0.5, -0.28],
  [2.72, 0.46, 0.44, -0.2],
  [2.92, 0.16, 0.16, -0.06],
];
/** 下あごの断面です。 */
const JAW = [
  [-0.7, 0.72, -0.4, -0.86],
  [0.1, 0.62, -0.56, -0.98],
  [0.9, 0.44, -0.72, -1.0],
  [1.7, 0.36, -0.84, -1.08],
  [2.2, 0.32, -0.88, -1.12],
  [2.46, 0.1, -0.94, -1.04],
];
/** 角や飾りに使う、金の色です。 */
const GILT = 0xffc865;
/** 金工の質感になる印です。SerpentView の頭のシェーダーが、0.1〜0.16 の値を金工として描きます。 */
const METAL = 0.13;
/** 口の中の、つやのない質感になる印です。 */
const FLESH = 0.08;

/** 断面の列の、途中の値をなめらかに求めます。@param {number[][]} S 断面の列 @param {number} u 0〜1 @returns {number[]} 断面 */
function at(S, u) {
  const f = u * (S.length - 1),
    i = Math.min(S.length - 2, Math.floor(f)),
    t = f - i,
    q = (k) => S[Math.max(0, Math.min(S.length - 1, k))];
  return S[0].map((_, k) => {
    const [a, b, c, d] = [q(i - 1)[k], q(i)[k], q(i + 1)[k], q(i + 2)[k]];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  });
}
/** 山の形の値です。@param {number} x 位置 @param {number} m 中心 @param {number} s 広がり @returns {number} 0〜1 */
const hill = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));

/**
 * 断面をつないで、彫りのある1つの面を作ります。
 * @param {number[][]} S 断面の列 @param {number} n 輪の数 @param {number} m 1周の点の数 @param {(x:number,a:number,s:number)=>number} carve 彫り(外向きの足し引き)を返す関数。a は上が0の角度、s は左右の符号です @returns {THREE.BufferGeometry}
 */
function loft(S, n, m, carve) {
  const P = [],
    I = [];
  for (let i = 0; i <= n; i++) {
    const [x, w, top, bot] = at(S, i / n),
      cy = (top + bot) / 2,
      h = (top - bot) / 2;
    for (let j = 0; j < m; j++) {
      const a = (j / m) * 6.28318,
        c = Math.cos(a),
        s = Math.sin(a),
        k = 1 + carve(x, Math.min(a, 6.28318 - a), s) / Math.max(0.3, w);
      // 角を少し立てて、岩のような骨ばりを出します
      const e = 0.82,
        yy = Math.sign(c) * Math.pow(Math.abs(c), e),
        zz = Math.sign(s) * Math.pow(Math.abs(s), e);
      P.push(x, cy + yy * h * k, zz * w * k);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * m + j,
        b = i * m + ((j + 1) % m);
      I.push(a, b, a + m, b, b + m, a + m);
    }
  // 先の口をふさぎます。正面から見たときに、中が見えないようにするためです
  const [ex, , et, eb] = at(S, 1),
    tip = P.length / 3;
  P.push(ex + 0.05, (et + eb) / 2, 0);
  for (let j = 0; j < m; j++) I.push(n * m + j, n * m + ((j + 1) % m), tip);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/**
 * 先のとがった、反りのある房を作ります。たてがみ・ひげ・頬の棘に使います。根元が原点で、-X へ伸びます。
 * @param {number} len 長さ @param {number} w 幅 @param {number} curl 反り(正で上へ) @param {number} [thick] 厚み @returns {THREE.BufferGeometry}
 */
function lock(len, w, curl, thick = 0.35) {
  const n = 6,
    P = [],
    I = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = curl * t,
      x = -len * (curl ? Math.sin(a) / curl : t),
      y = len * (curl ? (1 - Math.cos(a)) / curl : 0),
      r = w * Math.pow(1 - t, 0.72) * (0.72 + 0.55 * Math.sin(Math.min(1, t * 1.8) * 2.4)) + 0.004;
    for (const [c, s] of [
      [0, 1],
      [thick, 0],
      [0, -1],
      [-thick, 0],
    ])
      P.push(x + c * r * Math.sin(a), y + c * r * Math.cos(a), s * r);
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 4; j++) {
      const a = i * 4 + j,
        b = i * 4 + ((j + 1) % 4);
      I.push(a, b, a + 4, b, b + 4, a + 4);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  const q = g.toNonIndexed();
  q.computeVertexNormals();
  return q;
}

/** 龍の頭を組み立てるクラスです。前は +X、上は +Y です。 */
export class DragonHead {
  /** @param {number} body 体の色 @param {number} fin 鰭の色 */
  constructor(body, fin) {
    const c = new THREE.Color(body);
    this.body = body;
    this.fin = fin;
    this.dark = c.clone().multiplyScalar(0.5).getHex();
    /** 角と房の先に使う、体の色を金に寄せた明るい色です。 */
    this.pale = c.clone().lerp(new THREE.Color(0xffe2a0), 0.5).getHex();
    this.b = new Builder();
  }
  /** すべての部品を組み立てます。下あごの頂点には、開け閉めできるように印(aJ)を付けます。@returns {THREE.BufferGeometry} */
  build() {
    this._skull();
    for (const s of [-1, 1]) {
      this._eye(s);
      this._horn(s);
      this._cheek(s);
    }
    this._teeth(false);
    this._crest();
    const n = this.b.em.length;
    this._jaw();
    this._teeth(true);
    this._beard();
    const g = this.b.done(),
      J = new Float32Array(g.attributes.position.count);
    J.fill(1, n);
    return g.setAttribute('aJ', new THREE.BufferAttribute(J, 1));
  }
  /** 下あごと、口の中・舌です。 */
  _jaw() {
    this.b.add(loft(JAW, 20, 18, (x, a) => 0.05 * hill(a, 1.2, 0.3) + 0.02 * Math.sin(x * 16)), this.body, 0, { dark: 0.4 });
    // 口の中は、うろこの光り方をしない、つやのない赤です。舌は、先が持ち上がります
    this.b.ball(1, 0.85, -0.63, 0, 0x5a0d0c, FLESH, 3, { sx: 1.5, sy: 0.13, sz: 0.36, rz: -0.15 });
    this.b.add(lock(2.15, 0.27, 0.75, 0.32), 0xd23a2c, FLESH, { x: 0.05, y: -0.52, z: 0, ry: Math.PI, rz: 0.12 });
  }
  /** 頭蓋と鼻です。 */
  _skull() {
    const b = this.b;
    b.add(
      loft(SKULL, 44, 30, (x, a) => {
        const brow = 0.26 * hill(x, 0.72, 0.42) * hill(a, 0.85, 0.3),
          socket = -0.2 * hill(x, 0.95, 0.3) * hill(a, 1.32, 0.26),
          nose = 0.2 * hill(x, 2.42, 0.2) * hill(a, 0.8, 0.36),
          ridge = 0.1 * hill(a, 0, 0.2) * hill(x, 1.4, 0.9),
          wrinkle = 0.035 * Math.sin(x * 21) * hill(x, 1.75, 0.45) * hill(a, 0.7, 0.55),
          cheek = 0.16 * hill(x, -0.35, 0.45) * hill(a, 1.75, 0.4),
          lip = 0.09 * hill(a, 2.05, 0.2) * hill(x, 1.6, 1.1);
        return brow + socket + nose + ridge + wrinkle + cheek + lip;
      }),
      this.body,
      0,
      { dark: 0.42 },
    );
    // 上あごの内側と、のどの奥です
    b.ball(1, 1.05, -0.3, 0, 0x4a0a0a, FLESH, 3, { sx: 1.55, sy: 0.12, sz: 0.4 }).ball(1, -0.35, -0.5, 0, 0x240404, FLESH, 2, { sx: 0.5, sy: 0.34, sz: 0.5 });
    // 鼻先と口の縁の、金の線です
    for (const s of [-1, 1]) {
      b.add(new THREE.TorusGeometry(0.13, 0.045, 5, 12), GILT, METAL, { x: 2.6, y: 0.36, z: s * 0.36, ry: 0.9 * s, rx: -0.5 * s });
      b.ball(0.09, 2.63, 0.35, s * 0.37, 0x160505, 0, 1);
      b.add(new THREE.CapsuleGeometry(0.035, 2.1, 2, 6), GILT, METAL, { x: 1.35, y: -0.23, z: s * 0.56, rz: 1.5708, ry: s * 0.09 });
    }
  }
  /** 目と、眉の飾りです。@param {number} s 左右 */
  _eye(s) {
    const b = this.b;
    b.ball(0.2, 1.0, 0.36, s * 0.6, 0xffb428, 1.7, 2, { sx: 1.45, sy: 0.72, sz: 0.62, ry: -s * 0.25 });
    b.ball(0.1, 1.08, 0.38, s * 0.7, 0x140404, 0, 1, { sx: 0.5, sy: 1.25, sz: 0.5 });
    b.add(new THREE.TorusGeometry(0.27, 0.045, 5, 14, 3.5), GILT, METAL, { x: 1.0, y: 0.38, z: s * 0.64, rz: -0.15, rx: s * 0.25, sx: 1.15, sy: 0.8 });
    // 眉は、後ろへ流れる長い房です
    for (let i = 0; i < 4; i++) b.add(lock(1.15 + i * 0.35, 0.13, 0.5, 0.5), i % 2 ? this.pale : GILT, METAL, { x: 1.05 - i * 0.2, y: 0.62 + i * 0.07, z: s * (0.5 + i * 0.05), ry: s * (0.35 + i * 0.05), rz: -0.42 });
  }
  /** 枝分かれした角です。節ごとに金の輪が付きます。@param {number} s 左右 */
  _horn(s) {
    const b = this.b;
    let x = -0.3,
      y = 0.8,
      z = s * 0.4,
      a = 2.62;
    for (let i = 0; i < 9; i++) {
      const h = 0.56,
        r = 0.2 - i * 0.019;
      b.add(new THREE.CylinderGeometry(r * 0.88, r * (i % 2 ? 1.02 : 1.1), h, 9), this.pale, METAL, { x: x + (Math.cos(a) * h) / 2, y: y + (Math.sin(a) * h) / 2, z: z + s * 0.06, rz: a - 1.5708, rx: s * 0.2 });
      if (i < 3) b.add(new THREE.TorusGeometry(r * 1.12, 0.035, 5, 12), GILT, METAL, { x, y, z, rx: 1.5708 + s * 0.2, ry: a - 1.5708 });
      x += Math.cos(a) * h * 0.94;
      y += Math.sin(a) * h * 0.94;
      z += s * 0.11;
      if (i === 2 || i === 5) b.add(lock(1.05 - i * 0.07, 0.11, 0.7, 0.9), this.pale, METAL, { x, y: y + 0.04, z, rz: -1.15, ry: s * 0.4 });
      a += i < 4 ? 0.1 : -0.13;
    }
    b.add(new THREE.ConeGeometry(0.045, 0.4, 6), this.pale, METAL, { x: x + Math.cos(a) * 0.16, y: y + Math.sin(a) * 0.16, z, rz: a - 1.5708 });
  }
  /** 耳と、頬から後ろへ広がる棘のひれです。@param {number} s 左右 */
  _cheek(s) {
    const b = this.b;
    b.add(lock(1.3, 0.26, 0.35, 0.3), this.pale, 0, { x: -0.55, y: 0.5, z: s * 0.85, ry: s * 0.75, rz: -0.35 });
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      b.add(lock(1.7 + 0.9 * Math.sin(t * 3.1) + (i % 2) * 0.35, 0.2, i % 2 ? 0.5 : 0.25, 0.3), i % 3 === 1 ? this.pale : i % 3 ? this.fin : this.dark, i % 3 === 1 ? METAL : 0, {
        x: -0.75 - 0.35 * Math.sin(t * 3.1),
        y: 0.42 - t * 1.15,
        z: s * (0.84 - 0.1 * t),
        ry: s * (0.62 - 0.12 * (i % 2)),
        rz: -0.3 + t * 0.75,
      });
    }
  }
  /** 牙と歯です。@param {boolean} low 下あごの歯なら真 */
  _teeth(low) {
    const b = this.b;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const big = i === 7 ? 2.1 : i === 5 ? 1.35 : 1,
          x = 0.55 + i * 0.245;
        if (!low) b.add(new THREE.ConeGeometry(0.055 * Math.sqrt(big), 0.21 * big, 6), 0xfff4da, METAL, { x, y: -0.33 - 0.1 * big, z: s * (0.5 - i * 0.012), rz: Math.PI });
        else if (i % 2 === 0) b.add(new THREE.ConeGeometry(0.05, 0.24, 6), 0xfff4da, METAL, { x: x - 0.1, y: -0.62 - x * 0.09, z: s * (0.42 - i * 0.02) });
      }
    }
  }
  /** 鼻筋から後頭部の飾りと、額の宝珠です。 */
  _crest() {
    const b = this.b;
    b.ball(0.19, 0.55, 0.98, 0, this.fin, 1, 2).add(new THREE.TorusGeometry(0.22, 0.055, 6, 16), GILT, METAL, { x: 0.55, y: 0.93, z: 0, rx: 1.35 });
    for (let i = 0; i < 6; i++) b.add(lock(0.5 + i * 0.14, 0.12, 0.8, 0.8), GILT, METAL, { x: 2.1 - i * 0.24, y: 0.4 + i * 0.05, z: 0, rz: -0.75 });
    // 後頭部から広がる、長い房です。金と鰭の色を重ねます
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 11 - k * 2; i++) {
        const u = i / (10 - k * 2) - 0.5,
          a = u * 2.9;
        b.add(lock(2.2 + k * 0.75 + ((i * 7) % 5) * 0.2, 0.24, 0.3 - k * 0.12, 0.3), [this.fin, this.pale, this.fin][k], [0, METAL, 0][k], {
          x: -0.75 - k * 0.3,
          y: 0.25 + Math.cos(a) * (0.62 - k * 0.1),
          z: Math.sin(a) * (0.88 - k * 0.12),
          ry: Math.sin(a) * (0.62 - k * 0.12),
          rz: -Math.cos(a) * (0.55 - k * 0.16),
        });
      }
  }
  /** あごひげです。 */
  _beard() {
    for (let i = 0; i < 9; i++) {
      const u = i / 8 - 0.5;
      this.b.add(lock(1 + 0.55 * Math.cos(u * 3), 0.13, -0.6, 0.5), i % 2 ? this.pale : this.fin, i % 2 ? METAL : 0, { x: 1.5 - Math.abs(u) * 2.2, y: -0.95, z: u * 0.9, rz: 0.75, ry: u * 0.9 });
    }
  }
}
