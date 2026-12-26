import * as THREE from 'three';
import { around } from './shapes.js';

const oct = (r) => new THREE.OctahedronGeometry(r, 0);
const cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
/** 輪の一部(弧)の形です。@param {number} r 半径 @param {number} t 太さ @param {number} a 開く角度 @returns {THREE.BufferGeometry} */
const arc = (r, t, a) => new THREE.TorusGeometry(r, t, 5, 16, a);
/** 薄い羽の形です。根元から先へ広がります。@param {number} w 幅 @param {number} l 長さ @returns {THREE.BufferGeometry} */
const petal = (w, l) => new THREE.SphereGeometry(1, 10, 6).scale(l / 2, 0.16, w / 2).translate(l / 2, 0, 0);

/**
 * 星の世界に散らばる、変わった形の天体です(日輪・銀漢・果て)。真上に近い所から見ても、輪郭だけで見分けられる形にします。
 * 使い方は Models.js の MODELS と同じです。
 * @type {Record<string,(b:import('./Models.js').Builder)=>object>}
 */
export const MORE_SKY = {
  // 日輪: 割れた月。2つに裂け、間に熱い芯が見えます
  splitmoon: (b) => {
    for (const s of [1, -1]) {
      const g = new THREE.SphereGeometry(1.6, 12, 8, 0, 3.1416);
      b.add(g, 0x8f8794, 0, { x: 0, y: 2, z: s * 0.42, ry: s > 0 ? 0 : 3.1416, jit: 0.16, dark: 0.35 });
      b.add(new THREE.CircleGeometry(1.5, 14), 0xff7a2e, 1.4, { y: 2, z: s * 0.4, ry: s > 0 ? 3.1416 : 0 });
    }
    return b.dot(0.24, 1.4, 2.3, 0, 0xffb060, 1.6).dot(0.18, -1.2, 2.7, 0.1, 0xffb060, 1.6);
  },
  // 日輪: 六角の嵐を持つ、傾いた惑星
  hexplanet: (b) => {
    b.ball(2.9, 0, 3.4, 0, 0x5a8f96, 0.05, 3, { dark: 0.35 });
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.75 + i * 0.6, 0.1, 4, 6), [0xf6ecc0, 0x9fe0dc, 0xd8f4ea][i], 0.7, { y: 6.1 - i * 0.24, rx: 1.571 });
    return b.ring(4, 0.05, 0, 3.4, 0, 0xbfeee6, 0.9, { rx: 1.2 });
  },
  // 日輪: 三日月の形に喰われた星
  bitten: (b) => {
    b.add(new THREE.TorusGeometry(1.5, 0.62, 8, 18, 4.2), 0xc98a4c, 0.05, { y: 1.9, rx: 1.571, jit: 0.16, dark: 0.4 });
    b.ball(0.5, 0.2, 1.9, -0.1, 0xffd070, 1.7, 1);
    return b;
  },
  // 銀漢: 四方に長い光の針を持つ星
  needle: (b) => {
    b.ball(0.24, 0, 1.3, 0, 0xffffff, 2.4, 0);
    for (let i = 0; i < 4; i++) b.add(cone(0.12, i % 2 ? 0.85 : 1.3, 4), i % 2 ? 0xffb8e0 : 0xfff0c8, 1.3, { x: Math.cos(i * 1.571) * (i % 2 ? 0.5 : 0.72), y: 1.3, z: Math.sin(i * 1.571) * (i % 2 ? 0.5 : 0.72), rz: -1.571, ry: -i * 1.571 });
    return b;
  },
  // 銀漢: くっつき合った、ひょうたん形の小惑星
  peanut: (b) => b.ball(0.62, -0.42, 1.2, 0, 0x7a6a86, 0, 0, { jit: 0.3, dark: 0.35 }).ball(0.44, 0.48, 1.3, 0.12, 0x9a86a6, 0, 0, { jit: 0.24, dark: 0.35 }).dot(0.1, 0.1, 1.75, 0.1, 0xb48aff, 2),
  // 銀漢: 青緑の光の泡
  glowbubble: (b) => {
    b.ring(0.8, 0.05, 0, 1.3, 0, 0x5fffd8, 1.3).ring(0.78, 0.04, 0, 1.3, 0, 0x5fb8ff, 1.1, { rx: 0.4 }).ring(0.78, 0.04, 0, 1.3, 0, 0x9fffc8, 1.1, { rx: 0.4, ry: 1.571 });
    return b.dot(0.14, 0.1, 1.4, 0, 0xffffff, 2.2);
  },
  // 銀漢: 炎の弧(プロミネンス)を噴く星
  flarestar: (b) => {
    b.ball(0.95, 0, 1.9, 0, 0xffa030, 1.5, 2);
    around(5, (a, i) => b.add(arc(0.62, 0.11, 3.1416), i % 2 ? 0xff5a2a : 0xffd060, 1.6, { x: Math.cos(a) * 0.95, y: 1.9, z: Math.sin(a) * 0.95, rx: 1.571, rz: a - 1.571 }));
    return b;
  },
  // 銀漢: 5つの星が、光の糸でつながった弧
  beads: (b) => {
    b.add(arc(1.7, 0.05, 3.7), 0xffffff, 1.2, { y: 1.7, rx: 1.571 });
    for (let i = 0; i < 5; i++) b.ball(0.24 + 0.12 * Math.sin(i * 0.785), Math.cos(i * 0.925) * 1.7, 1.7, Math.sin(i * 0.925) * 1.7, [0xff8a7a, 0xffd070, 0xffffff, 0x8ad0ff, 0xb08aff][i], 2.2, 1);
    return b;
  },
  // 銀漢: 夜の側に街の灯がともる、はぐれ惑星
  rogue: (b) => {
    b.ball(1.5, 0, 2, 0, 0x1c2440, 0.05, 2, { dark: 0.5 });
    for (let i = 0; i < 16; i++) {
      const a = b.r() * 6.28,
        h = 0.15 + b.r() * 0.75,
        q = Math.sqrt(1 - h * h) * 1.5;
      b.dot(0.1, Math.cos(a) * q, 2 + h * 1.5, Math.sin(a) * q, i % 3 ? 0xffd27a : 0x8af0ff, 2.6);
    }
    return b.ring(2.1, 0.035, 0, 2, 0, 0x6a8aff, 1.1, { rx: 1.35 }).ball(0.26, 2.05, 2.3, 0, 0xcfd8e8, 0.2, 0);
  },
  // 銀漢: 長い触手を引く、くらげの形の銀河
  jellygal: (b) => {
    b.add(new THREE.SphereGeometry(1, 14, 6, 0, 6.283, 0, 1.571), 0x6a5aff, 0.8, { x: 0.9, y: 1.7, rz: -1.2, sy: 1.1 });
    b.ball(0.4, 0.8, 1.8, 0, 0xffd8ff, 2.4, 1);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) b.dot(0.16 - k * 0.018, 0.4 - k * 0.45, 1.6 + 0.12 * Math.sin(k + i), (i - 2.5) * (0.26 + k * 0.04) + 0.14 * Math.sin(k * 1.3 + i * 2), k % 2 ? 0x8affea : 0xc08aff, 1.7 - k * 0.15);
    return b;
  },
  // 銀漢: 砂時計の形に噴き出したガス
  hourglass: (b) => {
    b.ball(0.45, 0, 2.4, 0, 0xffffff, 2.6, 1);
    for (const s of [1, -1]) {
      b.add(new THREE.ConeGeometry(1.7, 3.2, 14, 1, true), 0xff6a3a, 0.75, { x: s * 1.7, y: 2.4, rz: s * 1.571 });
      b.add(new THREE.TorusGeometry(1.7, 0.16, 6, 20), 0xffc060, 1.5, { x: s * 3.2, y: 2.4, ry: 1.571 });
      b.add(new THREE.TorusGeometry(0.95, 0.09, 6, 18), 0x6affd8, 1.5, { x: s * 1.9, y: 2.4, ry: 1.571 });
    }
    return b;
  },
  // 銀漢: 4枚の羽を広げた、蝶の形のガス
  butterfly: (b) => {
    for (const [a, l, w, c, e] of [
      [0.62, 3.5, 2.1, 0xff5fae, 0.75],
      [2.52, 3.5, 2.1, 0xff5fae, 0.75],
      [-0.5, 2.5, 1.5, 0x7a8aff, 0.85],
      [-2.64, 2.5, 1.5, 0x7a8aff, 0.85],
    ]) {
      b.add(petal(w, l), c, e, { y: 2.2, ry: a });
      b.add(petal(w * 0.45, l * 0.6), 0xffe0b0, 1.3, { y: 2.42, ry: a });
    }
    return b.ball(0.34, 0, 2.5, 0, 0xffffff, 2.8, 1, { sz: 2 });
  },
  // 銀漢: 二重らせんにねじれた光の帯
  helix: (b) => {
    for (let i = 0; i < 22; i++) {
      const u = i / 21,
        a = u * 9.4,
        x = (u - 0.5) * 6;
      for (const s of [0, 3.1416]) b.dot(0.26, x, 2.4 + Math.sin(a + s) * 1.1, Math.cos(a + s) * 1.1, s ? 0xffb050 : 0x60d0ff, 1.7);
      if (i % 3 === 1) b.cyl(0.05, 0.05, 2.1, x, 1.35, 0, 0xc8b0ff, 0.9, 4, { rx: 1.571 - a });
    }
    return b;
  },
  // 銀漢: 砕けた惑星。芯が燃え、かけらが散らばります
  shattered: (b) => {
    b.ball(1.05, 0, 2.6, 0, 0xff7a2a, 1.6, 2);
    for (let i = 0; i < 13; i++) {
      const a = b.r() * 6.28,
        d = 1.5 + b.r() * 1.7,
        s = 0.35 + b.r() * 0.65;
      b.ball(s, Math.cos(a) * d, 2.6 + (b.r() - 0.5) * 1.8, Math.sin(a) * d, i % 2 ? 0x4a5a78 : 0x6a5868, 0, 0, { jit: 0.4, dark: 0.35 });
    }
    return b;
  },
  // 銀漢: 塵の円盤を抱き、上下に光を噴く、生まれたての星
  protostar: (b) => {
    b.ball(0.75, 0, 2.6, 0, 0xfff0d0, 2.4, 2);
    for (let i = 0; i < 4; i++) b.ring(1.3 + i * 0.55, 0.22, 0, 2.6, 0, [0xffa050, 0xb85a3a, 0x6a3048, 0x3a2040][i], [1.3, 0.6, 0.25, 0.1][i], { rx: 1.2, sz: 0.45 });
    for (const s of [1, -1]) b.add(cone(0.3, 2.8, 8), 0x80ffd0, 1.5, { y: 2.6 + s * 1.9, z: s * 0.75, rx: s > 0 ? 0.37 : 3.5 });
    return b;
  },
  // 銀漢: 何重もの殻を脱いだ星
  shells: (b) => {
    b.ball(0.5, 0, 2.4, 0, 0xffffff, 2.8, 1);
    for (let i = 0; i < 4; i++) b.add(arc(1 + i * 0.68, 0.12, 4.3 - i * 0.35), [0x8affff, 0x5fa0ff, 0x8a6aff, 0xe06aff][i], 1.5 - i * 0.2, { y: 2.4, rx: 1.571, rz: i * 1.7 });
    return b;
  },
  // 銀漢: 瞳のように光る、だ円のガス
  eye: (b) => {
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(1.35 + i * 0.6, 0.26 - i * 0.05, 6, 28), [0xffc060, 0xff6a4a, 0xa03a8a][i], 1.1 - i * 0.2, { y: 2.3, rx: 1.571, sx: 1.45 });
    b.ball(1.05, 0, 2.2, 0, 0x2a8aff, 1, 2, { sy: 0.4 });
    b.ball(0.45, 0, 2.6, 0, 0x02030a, 0.01, 1, { sy: 0.4 });
    return b.dot(0.18, 0.35, 2.85, -0.3, 0xffffff, 3);
  },
  // 銀漢: ガスの柱が3本そびえ、先で星が生まれる、創造の柱
  pillars: (b) => {
    for (const [x, z, h, r] of [
      [-2.2, 0.7, 7.6, 1.2],
      [0.3, -0.6, 6, 1],
      [2.4, 0.9, 4.4, 0.85],
    ]) {
      for (let i = 0; i < 5; i++) b.ball(r * (1.15 - i * 0.13), x + 0.3 * Math.sin(i * 1.9 + x), 0.9 + (i / 4) * (h - 1.4), z + 0.25 * Math.cos(i * 2.3 + z), i % 2 ? 0x7a4a38 : 0x5a3a44, 0.08, 1, { jit: 0.4, sy: 1.35 });
      b.ball(r * 0.42, x, h + 0.3, z, 0xffe0a0, 2.4, 1).dot(0.2, x + r, h - 0.6, z + 0.3, 0x80f0ff, 2.6);
    }
    return b;
  },
  // 銀漢: 恒星を骨組みで包んだ、星の檻
  dyson: (b) => {
    b.ball(1.7, 0, 5, 0, 0xffd070, 2, 3);
    for (const [rx, ry] of [
      [1.571, 0],
      [0, 0],
      [0, 1.571],
      [0.785, 0.785],
      [-0.785, 0.785],
    ])
      b.ring(3.6, 0.17, 0, 5, 0, 0x5a6484, 0.05, { rx, ry }).ring(3.6, 0.05, 0, 5, 0, 0x60f0ff, 1.8, { rx, ry, sx: 1.05, sy: 1.05 });
    around(6, (a) => b.box(1.3, 0.12, 1.3, Math.cos(a) * 3.7, 5, Math.sin(a) * 3.7, 0x2a4a9a, 0.6, { ry: -a, rz: 1.571 }));
    return b;
  },
  // 果て: 車輪の形の銀河
  cartwheel: (b) => {
    b.ball(0.4, 0, 1.8, 0, 0xffe0a0, 2.2, 1);
    around(18, (a, i) => b.dot(0.26, Math.cos(a) * 1.9, 1.8, Math.sin(a) * 1.9, i % 2 ? 0x7ab8ff : 0xb8a0ff, 1.8));
    around(6, (a) => b.dot(0.13, Math.cos(a) * 0.85, 1.8, Math.sin(a) * 0.85, 0xffc890, 1.5).dot(0.13, Math.cos(a) * 1.35, 1.8, Math.sin(a) * 1.35, 0xffc890, 1.3));
    return b;
  },
  // 果て: 長い尾を引く、おたまじゃくしの形の銀河
  tadpole: (b) => {
    b.ball(0.5, 1.2, 1.7, 0, 0xffe8c0, 2, 1, { sy: 0.6 });
    around(7, (a) => b.dot(0.2, 1.2 + Math.cos(a) * 0.8, 1.7, Math.sin(a) * 0.8, 0x8ac0ff, 1.7));
    for (let i = 0; i < 9; i++) b.dot(0.24 - i * 0.016, 0.3 - i * 0.36, 1.7, 0.4 * Math.sin(i * 0.5), i % 2 ? 0x6a9aff : 0xa8d8ff, 1.6 - i * 0.1);
    return b;
  },
  // 果て: ぶつかり合い、2本の長い角を伸ばす銀河
  antennae: (b) => {
    b.ball(0.5, -0.4, 1.8, 0, 0xffb080, 2, 1, { sy: 0.6 }).ball(0.42, 0.45, 1.8, 0.1, 0xffe0b0, 2, 1, { sy: 0.6 });
    for (const s of [1, -1])
      for (let i = 0; i < 8; i++) {
        const a = i * 0.32;
        b.dot(0.2 - i * 0.012, s * (0.6 + Math.sin(a) * 1.7), 1.8, s * (Math.cos(a) * 1.5 - 1.5) - s * 0.2, i % 2 ? 0x80b0ff : 0xffa0d0, 1.7 - i * 0.1);
      }
    return b;
  },
  // 果て: 帽子の形の、黒い帯を巻いた銀河
  sombrero: (b) => {
    b.ball(0.85, 0, 1.9, 0, 0xffd8a0, 1.3, 2, { sy: 0.75 });
    return b.ring(1.4, 0.22, 0, 1.8, 0, 0x2a1626, 0.02, { sz: 0.4 }).ring(1.85, 0.2, 0, 1.8, 0, 0xffa860, 1.1, { sz: 0.4 });
  },
  // 果て: 直角に交わる2つの輪を持つ銀河
  polarring: (b) => {
    b.ball(0.7, 0, 2.4, 0, 0xffd0a0, 1.8, 1, { sy: 0.7 });
    b.ring(1.5, 0.16, 0, 2.4, 0, 0xffa0b8, 1.2, { sz: 0.5 });
    around(20, (a) => b.dot(0.2, Math.cos(a) * 2.6, 2.4 + Math.sin(a) * 1.7, Math.sin(a) * 1.9, 0x7ae0ff, 1.7));
    return b;
  },
  // 果て: 前の銀河の光を、弧に曲げる重力の輪
  lens: (b) => {
    b.ball(0.6, 0, 2.4, 0, 0xffc070, 2.2, 1);
    for (let i = 0; i < 4; i++) b.add(arc(2.6, 0.13, 1.05), i % 2 ? 0x7ad0ff : 0xb0f0ff, 1.9, { y: 2.4, rx: 1.571, rz: i * 1.571 + 0.25 });
    return b.add(oct(0.4), 0xffffff, 2, { y: 2.4, sx: 3, sy: 0.3, sz: 0.3 });
  },
};
