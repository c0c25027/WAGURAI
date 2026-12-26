import * as THREE from 'three';
import { Film, Flight, clamp, ease, mix, out } from './Film.js';
import { CosmosView, Hoop } from './CosmosView.js';
import { STAGES } from '../sim/stages.js';
import { ACTS } from '../sim/TrueArts.js';

/** 0を中心に散らばる乱数です。@param {number} w 幅 @returns {number} */
const coil = film => {
    const trunk = film.call('trunk', {body:0x433875,fin:0xc08359,glow:[0.38,0.32,0.85],dark:0.2}, 14, 650);
    trunk.on = false;
    trunk.sway = 0.075;
    trunk.v.fin = 0.32;
    trunk.way = film.way([
      [128, -44, -92], [115, 1, -129], [53, 10, -135],
      [-8, 12, -101], [-28, 7, -34], [-18, 6, 52],
      [10, 14, 96], [53, 16, 95], [78, 9, 44],
      [74, 7, -28], [52, 11, -67], [30, 15, -49],
      [34, 16, 0], [30, 15, 46], [24, 0, 65], [28, -58, 69]
    ]);
    trunk.len = trunk.way.len;
    trunk.s = trunk.len;
    for (const part of trunk.v.group.children) part.visible = part === trunk.v.body || part === trunk.v.fins;
    return trunk;
};
const rnd = (w) => (Math.random() - 0.5) * w;

/**
 * 界の龍が現れる前ぶれです。龍ごとに、その力にちなんだ光や粒を出します。
 * 引数は、ムービー・始まってからの秒数・経過秒・中心の場所です。
 * @type {Record<string,(f:Film,t:number,dt:number,o:THREE.Vector3)=>void>}
 */
const SIGN = {
  /** 百燈ノ龍: 鬼火の灯籠が、いくつも空へ昇ります。 */
  hyakuto(f, t, dt, o) {
    const g = f.g;
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * 6.283,
        r = (6 + Math.random() * 46) * g;
      f.view.fx.p(o.x + Math.cos(a) * r, 1 * g, o.z + Math.sin(a) * r, [rnd(3) * g, (9 + Math.random() * 12) * g, rnd(3) * g], Math.random() < 0.3 ? f.glow : [1.7, 0.75, 0.2], 2.6, (0.9 + Math.random() * 1.3) * g);
    }
  },
  /** 鉄軌ノ龍: 空から、続けざまに雷が落ちます。 */
  tekki(f, t, dt, o) {
    const g = f.g;
    f.zapT = (f.zapT || 0) - dt;
    if (f.zapT > 0 || t > 2.2) return;
    f.zapT = 0.13;
    const a = Math.random() * 6.283,
      r = (8 + Math.random() * 40) * g;
    f.view.fx.zap(o.x + Math.cos(a) * r + rnd(30) * g, o.z + Math.sin(a) * r, o.x + Math.cos(a) * r, o.z + Math.sin(a) * r, g, 80 * g, [0.85, 0.95, 1.6]);
    f.flash(0.9);
    f.shake(0.4);
    f.cue('sfx', 'arthit_ikazuchi', 0.5, 0.9 + Math.random() * 0.3);
  },
  /** 海鳴ノ龍: 水柱が輪になって上がり、しぶきが落ちます。 */
  uminari(f, t, dt, o) {
    const g = f.g;
    if (t > 1.3) return;
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.283,
        r = (5 + t * 16 + Math.random() * 5) * g;
      f.view.fx.p(o.x + Math.cos(a) * r, 0.5 * g, o.z + Math.sin(a) * r, [Math.cos(a) * 9 * g, (34 + Math.random() * 26) * g, Math.sin(a) * 9 * g], [0.45, 0.95, 1.25], 1.7, 1.1 * g, 46 * g);
    }
  },
  /** 星屑ノ龍: 砕けた星が、中心へ集まります。 */
  hoshikuzu(f, t, dt, o) {
    const g = f.g;
    if (t > 1.5) return;
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * 6.283,
        r = (36 + Math.random() * 40) * g,
        y = Math.random() * 50 * g;
      f.view.fx.p(o.x + Math.cos(a) * r, y, o.z + Math.sin(a) * r, [-Math.cos(a) * r * 0.9, (24 * g - y) * 0.9, -Math.sin(a) * r * 0.9], [1.1, 1.05, 1.5], 1.1, (0.4 + Math.random() * 0.7) * g);
    }
  },
  /** 紅蓮ノ龍: 炎の柱が、うずを巻いて立ち上がります。 */
  guren(f, t, dt, o) {
    const g = f.g;
    if (t > 1.9) return;
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.283,
        r = (3 + Math.random() * 9) * g;
      f.view.fx.p(o.x + Math.cos(a) * r, Math.random() * 8 * g, o.z + Math.sin(a) * r, [-Math.sin(a) * 22 * g, (30 + Math.random() * 34) * g, Math.cos(a) * 22 * g], [1.7, 0.42 + Math.random() * 0.35, 0.08], 1.1, 2.4 * g);
    }
  },
  /** 常闇ノ龍: 光が吸い込まれ、あたりが暗くなります。 */
  tokoyami(f, t, dt, o) {
    const g = f.g;
    f.dark = 0.5 * ease(t / 0.8) * (1 - ease((t - 1.5) / 0.6));
    if (t > 1.6) return;
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * 6.283 + t,
        r = (30 + Math.random() * 60) * g;
      f.view.fx.p(o.x + Math.cos(a) * r, (4 + Math.random() * 40) * g, o.z + Math.sin(a) * r, [-Math.cos(a) * r - Math.sin(a) * r * 0.6, 0, -Math.sin(a) * r + Math.cos(a) * r * 0.6], [0.9, 0.35, 1.5], 0.9, 0.9 * g);
    }
  },
};
/** 前ぶれの音です。[音, 大きさ, 高さ] */
const SOUND = { hyakuto: ['art_okuribi', 1, 0.8], tekki: ['art_ikazuchi', 0.8, 0.8], uminari: ['art_oshio', 1, 0.8], hoshikuzu: ['art_seiza', 1, 0.85], guren: ['art_koen', 1, 0.8], tokoyami: ['art_shoku', 1, 0.8] };
/** 空の光の色です。書いていない龍は、自分の光の色です。体と空が同じ色に沈まないように変えます。 */
const AIR = { hoshikuzu: [0.16, 0.4, 1.3], guren: [0.95, 0.4, 0.07] };
/** 空から舞い降りる龍です。ほかの龍は、地の底から飛び出します。 */
const FALL = new Set(['tekki', 'hoshikuzu', 'tokoyami']);

/** 地の底から飛び出し、カメラの上を越えていく道すじです。[奥, 高さ, 右] */
const RISE = [
  [2, -90, -4],
  [2, -34, -2],
  [3, 6, 2],
  [0, 38, 10],
  [-16, 54, 10],
  [-36, 47, 0],
  [-58, 28, -8],
  [-84, 16, -14],
];
/** 空の高い所から、うずを巻いて舞い降り、カメラの脇を抜ける道すじです。 */
const DIVE = [
  [90, 150, 70],
  [60, 104, 40],
  [34, 74, -16],
  [8, 52, -24],
  [-2, 34, 4],
  [-14, 22, 22],
  [-34, 17, 16],
  [-60, 16, 6],
  [-90, 22, 2],
];
/** 正面で首をもたげて、にらむ姿の道すじです。体は、うしろでとぐろを巻きます。 */
const FACE = [
  [70, -30, 70],
  [58, 6, 44],
  [44, 26, 6],
  [40, 18, -36],
  [18, 6, -48],
  [2, 4, -24],
  [6, 8, 8],
  [12, 17, 22],
  [6, 25, 14],
  [-3, 29, 3],
  [-14, 27.5, -0.5],
  [-30, 26, -1],
];

/**
 * 界の龍が現れるムービーです。
 * 1回目は、飛び出す・並んで飛ぶ・正面で吠えて名乗る、の3場面です。2回目からは、名乗りだけの短い形にします。
 */
export class LordFilm extends Film {
  /** @param {import('./View.js').View} view 描画 @param {object} def 龍の定義 @param {Function} cue 音と文字の頼み先 @param {boolean} brief 短い形なら真 */
  constructor(view, def, cue, brief) {
    super(view, def, cue);
    this.scaleShot='lord';
    const m = STAGES.findIndex((s) => s.dragon.id === def.id) % 2 ? -1 : 1,
      fall = FALL.has(def.id),
      sign = SIGN[def.id],
      hub = this.pt(2, 0, 0);
    this.lord = this.call('lord', def.look, 1.5 + .055*this.game.stageIndex, def.len * (1.55+.07*this.game.stageIndex));
    this.sky.u.uTint.value.setRGB(...(AIR[def.id] || this.glow));
    const air = def.id === 'guren' ? 0.5 : 1,
      eye = this.pt(-58, 0, m * 15);
    // カメラのすぐ前にある物は隠します
    this.clear = (o) => Math.hypot(o.x - eye.x, o.z - eye.z) < 24 * this.g;
    const L = this.lord,
      face = this.way(FACE, m);
    const meet = {
      d: brief ? 1.9 : 2.75,
      enter: () => {
        L.way = face;
        L.roared = false;
        this.dark = 0;
        this.sky.u.uGlow.value = air;
        this.cue('name', def);
      },
      play: (k, t, dt) => {
        L.s = face.len - 17 * this.g + out(k) * 5 * this.g;
        const p = L.v.C;
        // 顔は画面の中央より少し左に置き、右に名前を出します
        this.v.set(p[0], p[1], p[2]);
        const z = mix(34, 27, ease(k));
        // 斜め前から寄り、顔の彫りと、開いた口の中を見せます
        this.look(this.pt(-17 - z, 20 + k * 2, -m * mix(15, 9, k)), this.v.add(this.w.set(3.5 * this.g, 0.2 * this.g, 0)), 40, m * 0.03 * (1 - k));
        this.roar(L, t - (brief ? 0.2 : 0.42), dt, brief ? 0.75 : 1.15);
        if (sign && dt > 0 && Math.random() < 0.6) sign === SIGN.tokoyami || sign === SIGN.tekki || sign(this, 0.4, dt, hub);
      },
    };
    if (brief) {
      this.back = 0.55;
      this.cuts = [meet];
      return;
    }
    const first = this.way(fall ? DIVE : RISE, m),
      side = this.way(
        [
          [30, 34, -170],
          [22, 24, -110],
          [6, 30, -60],
          [2, 22, -16],
          [8, 30, 26],
          [0, 24, 70],
          [6, 30, 130],
        ],
        m,
      );
    this.cuts = [
      {
        d: 1.75,
        enter: () => {
          L.way = first;
          this.cue('sfx', ...(SOUND[def.id] || ['boss', 0.8, 0.8]));
          this.cue('sfx', 'boss', 0.7, 0.6);
          this.sky.u.uGlow.value = 0.7 * air;
          view.fx.light(hub.x, hub.z, 60 * this.g, this.glow, 2);
        },
        play: (k, t, dt) => {
          sign?.(this, t, dt, hub);
          L.s = mix(fall ? 0.2 : 0.18, fall ? 0.94 : 0.97, Math.pow(k, 1.25)) * first.len;
          if (!fall && !this.burst && k > 0.13) {
            this.burst = true;
            this.shake(1);
            this.flash(0.6);
            this.cue('sfx', 'stomp', 1, 0.7);
            this.cue('sfx', 'huge', 0.8, 0.7);
            view.fx.burst(hub.x, 1 * this.g, hub.z, 150, this.glow.map((v) => v * 1.3), 42 * this.g, 1.3, 1.3 * this.g);
          }
          const h = L.v.C;
          this.v.set(h[0], Math.max(h[1], 5 * this.g), h[2]);
          this.w.lerpVectors(this.pt(4, 16, 0), this.v, ease(k * 1.5) * (fall ? 0.66 : 0.85));
          this.look(this.pt(-60 + k * 4, 6, m * 15), this.w, 50, m * -0.05 * k);
        },
      },
      {
        d: 1.05,
        enter: () => {
          L.way = side;
          this.dark = 0;
          this.cue('sfx', 'roar', 0.4, 0.8);
        },
        play: (k) => {
          L.s = (0.52 + 0.3 * k) * side.len;
          const h = L.v.C;
          // 頭の少し先を並んで飛び、うろこの流れを見せます
          this.v.set(h[0], h[1], h[2]);
          this.look(this.w.set(h[0] + m * mix(14, 2, k) * this.g, h[1] + mix(-3, 5, k) * this.g, h[2] + mix(17, 24, k) * this.g), this.v.add(new THREE.Vector3(m * -5 * this.g, 0, 0)), 46, m * 0.07);
          this.blur = 0.012;
        },
      },
      meet,
    ];
  }
}

/** 番人が現れる、ごく短い割り込みです。カメラが寄り、番人が空から落ちてきます。 */
export class WardenFilm extends Film {
  /** @param {import('./View.js').View} view 描画 @param {object} def 番人の定義 @param {Function} cue 音と文字の頼み先 @param {boolean} brief 短い形なら真 */
  constructor(view, def, cue, brief) {
    super(view, def, cue);
    this.scaleShot='warden';
    const b = this.game.boss,
      g = this.g,
      R = b.r * 1.12;
    // 背の高い番人は、頭まで入るように、その分だけ離れて、高い所を写します
    const far = Math.max(1, (view.bossG?.tall ?? 0) / 2.05);
    this.o = { x: b.x, z: b.z };
    this.focus.set(b.x, 0, b.z);
    // 番人が白く飛ばないように、登場の明かりは消します。自分の龍が画面をふさがないように、隠します
    view.fx.lights = [];
    this.back = 0.5;
    this.sky.u.uTint.value.setRGB(1, 0.35, 0.5);
    // カメラと番人の間にある物は、この場面だけ隠します
    const A = b.dir + 0.38,
      ax = Math.cos(A),
      az = Math.sin(A);
    this.clear = (o) => {
      const x = o.x - b.x,
        z = o.z - b.z,
        f = x * ax + z * az;
      return f > -R * 0.6 && f < R * 6 * far && Math.abs(x * az - z * ax) < R * (1.35 - 0.12 * (f / R / far)) + (o.r || 0);
    };
    this.cuts = [
      {
        d: brief ? 1.05 : 1.7,
        enter: () => {
          this.sky.u.uGlow.value = 0.8;
          this.cue('name', def, true);
          this.cue('sfx', 'boss', 0.7, 1.2);
        },
        play: (k, t) => {
          const fall = 1 - clamp(t / 0.34);
          /** 番人の高さです。描画(View)が読みます。 */
          this.high = fall * fall * 90 * g;
          if (!this.landed && t >= 0.34) {
            this.landed = true;
            this.shake(0.9);
            this.cue('sfx', 'stomp', 1, 0.8);
            view.fx.burst(b.x, 1 * g, b.z, 110, [1.5, 0.6, 0.5], 34 * g, 1, 1.1 * g);
          }
          // 番人の正面から、少しずらして写します
          const a = b.dir + 0.5 - 0.25 * k,
            q = R * far * mix(5.4, 4.5, out(k));
          this.look(new THREE.Vector3(b.x + Math.cos(a) * q, R * 1.15 * far, b.z + Math.sin(a) * q), new THREE.Vector3(b.x + Math.sin(a) * R * 0.3, R * 1.05 * far + this.high * 0.15, b.z - Math.cos(a) * R * 0.3), 42, -0.03);
        },
      },
    ];
  }
}

/** ムービーの間だけ、世界を囲む虚空ノ龍の体が、遊びのときより高く昇る度合いです。 */
const TOWER = 1.75;

/**
 * 虚空ノ龍が現れるムービーの、共通の土台です。3つの姿とも、地の底から巨大な体がせり上がって世界を囲み、尾は最後まで見せません。
 * 大きさが伝わるように、自分の龍を手前に小さく写します。
 */
class VoidRise extends Film {
  /** @param {import('./View.js').View} view 描画 @param {object} def 定義 @param {Function} cue 音と文字の頼み先 */
  constructor(view, def, cue) {
    super(view, def, cue);
    // 舞台は、世界の中央に置きます
    this.o = { x: 0, z: 0 };
    this.focus.set(0, 0, 0);
    this.wall = 0;
    this.back = 0.9;
    /** 自分の龍を、道すじに沿って飛ばすための状態です。描画(View)が読みます。 */
    this.me = null;
  }
  /** 自分の龍を、龍を見上げる場所に、小さく泳がせます。@param {number[][]} pts 通る点(奥・高さ・右) */
  _small(pts) {
    this.self = true;
    this.me = { way: this.way(pts), s: 0, len: 34 * this.g };
  }
  /** 地面が割れ、光の粒と土けむりが噴き上がります。@param {number} x 場所X @param {number} z 場所Z @param {number} r 広がり @param {number} n 粒の数 @param {number} [up] 噴き上がる勢い */
  _burst(x, z, r, n, up = 60) {
    const g = this.g;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        q = r * (0.6 + 0.5 * Math.random());
      this.view.fx.p(x + Math.cos(a) * q, 0, z + Math.sin(a) * q, [Math.cos(a) * 14 * g, up * (0.4 + Math.random()) * g, Math.sin(a) * 14 * g], this.glow, 1.7, (0.8 + Math.random() * 1.6) * g, 30 * g);
    }
  }
  /** 世界を囲む体を、せり上がらせる場面です。端のそばの低い所から、壁のように昇る体を見上げます。@param {number} d 秒数 @param {string} word 短い文字 @returns {object} 場面 */
  _wall(d, word) {
    const g = this.g,
      rim = this.game.rim.r;
    return {
      d,
      enter: () => {
        this.sky.u.uGlow.value = 0.5;
        this.cue('sfx', 'boss', 0.9, 0.45);
        this.cue('sfx', 'shadow', 1, 0.4);
        this.cue('word', word);
      },
      play: (k, t, dt) => {
        const a = -1.9 + k * 0.1,
          r = rim - 40 * g,
          at = (q, R, y) => new THREE.Vector3(Math.cos(q) * R, y * g, Math.sin(q) * R);
        this.wall = TOWER * ease((t - 0.3) / (d - 0.5));
        this.focus.copy(at(a, r, 0));
        this.look(at(a, r, mix(5, 8, k)), at(a + 0.16, rim + 30, mix(3, 26, ease(k * 1.1))), 64, -0.05);
        this.shake(0.25 + 0.4 * Math.sin(Math.PI * k));
        // 昇る体のふもとから、粒が噴き上がります
        if (dt > 0 && t > 0.2)
          for (let i = 0; i < 9; i++) {
            const p = at(a + (Math.random() - 0.35) * 0.9, rim - 2, 0);
            this._burst(p.x, p.z, 3 * g, 1, 26);
          }
      },
    };
  }
}

/** 虚空ノ龍の第1の姿が現れるムービーです。地の底から昇った体が世界を囲み、巨大な頭が見下ろします。 */
export class VoidFilm extends VoidRise {
  /** @param {import('./View.js').View} view 描画 @param {object} def 定義 @param {Function} cue 音と文字の頼み先 */
  constructor(view, def, cue) {
    super(view, def, cue);
    this.scaleShot='void';
    const g = this.g,
      L = this.call('void', def.look, 11, 900),
      eye = this.way([
        [90, -40, 60],
        [80, 10, 20],
        [60, 30, -10],
        [36, 30, -4],
        [16, 26, 0],
        [-10, 25, 1],
      ]),
      // 尾は、いつも地の底にあります。体は、まっすぐ昇ってから、手前へ頭を垂れます
      rise = this.way([
        [150, -420, 40],
        [150, -120, 40],
        [150, 20, 40],
        [146, 110, 34],
        [120, 158, 12],
        [82, 160, -14],
        [44, 130, -22],
        [16, 100, -14],
        [-12, 82, -4],
      ]);
    this.wide = 1.6;
    L.sway = 0.7;
    this.cuts = [
      this._wall(2.7, '地の底から、壁が昇る'),
      {
        // 暗がりの中で、巨大な眼が開きます
        d: 2,
        enter: () => {
          L.way = eye;
          // 眼の前を横切るひげは、この場面だけ隠します
          L.v.whisk.visible = false;
          this.focus.set(0, 0, 0);
          this.cue('word', '眼を、開く');
          this.cue('sfx', 'shadow', 1, 0.4);
        },
        play: (k, t) => {
          L.s = eye.len - 30 * g + k * 6 * g;
          this.dark = mix(0.93, 0.3, ease((t - 0.35) / 0.9));
          this.sky.u.uGlow.value = 0.6;
          const h = L.v.head.position,
            q = L.size;
          this.v.set(h.x, h.y, h.z);
          this.look(this.w.set(h.x - 3.4 * q, h.y + 0.6 * q, h.z + mix(4.6, 5.6, k) * q), this.v.add(new THREE.Vector3(0.4 * q, 0.6 * q, 0)), 34, 0.05);
        },
      },
      {
        // 地面を割って、見上げるほどの体が立ち上がります
        d: 3.6,
        enter: () => {
          L.way = rise;
          L.v.whisk.visible = true;
          this.dark = 0;
          this._small([
            [-60, 12, -80],
            [-30, 15, -70],
            [0, 13, -58],
            [30, 17, -40],
          ]);
          this.shake(1);
          this.cue('sfx', 'bigbang', 0.6, 0.7);
          this.sky.u.uAt.value.set(0, 0.45, -1).normalize();
          const p = this.pt(150, 0, 40);
          this._burst(p.x, p.z, 22 * g, 160, 90);
        },
        play: (k, t, dt) => {
          L.s = mix(0.5, 0.985, out(k * 0.95)) * rise.len;
          this.me.s = mix(0.35, 0.8, k) * this.me.way.len;
          this.sky.u.uGlow.value = 1.3;
          this.look(this.pt(mix(-128, -116, ease(k)), mix(6, 9, k), mix(-34, -26, k)), this.pt(40, mix(34, 74, out(k * 1.5)), 6), 62, mix(0.06, 0, k));
          if (dt > 0) {
            const p = this.pt(150, 0, 40);
            this._burst(p.x, p.z, 20 * g, 4, 50);
          }
          this.shake(0.3 * (1 - k));
          if (!this.told && t > 1.5) {
            this.told = true;
            this.cue('name', def);
          }
          this.roar(L, t - 2.15, dt, 1.1);
        },
      },
    ];
  }
}

/** 外壁になっていた体の太さと、ムービーで動き出す体の太さの比です。 */
const WALL_SIZE = 78;

/**
 * 虚空ノ龍が、第2の姿になるムービーです。世界を囲んでいた体が、外壁からほどけて泳ぎ出し、自分の龍も大きくなって、向かい合います。
 * 自分の龍は、このムービーの前に、広い舞台へ置き直されています。
 */
export class UnboundFilm extends VoidRise {
  /** @param {import('./View.js').View} view 描画 @param {object} def 定義 @param {Function} cue 音と文字の頼み先 */
  constructor(view, def, cue) {
    super(view, def, cue);
    this.scaleShot='unbound';
    const g = this.g,
      R = this.game.rim.at,
      A = -1.9,
      own = this.game.look.glow,
      L = this.call('void', def.look, WALL_SIZE / g, 1500),
      at = (a, r, y) => new THREE.Vector3(Math.cos(a) * r, y * g, Math.sin(a) * r),
      // 外壁の輪に沿って流れ、内側の空へ離れていく道すじです。尾は、外壁の続きに見えるように、見せません
      peel = new Flight([
        ...Array.from({ length: 18 }, (_, i) => at(A - 2.2 + i * 0.13, R, 9)),
        at(A + 0.16, R - 4 * g, 16),
        at(A + 0.27, R - 26 * g, 36),
        at(A + 0.36, R - 66 * g, 60),
        at(A + 0.42, R - 120 * g, 84),
        at(A + 0.44, R - 190 * g, 100),
      ]),
      // 頭の上を越えていく道すじです
      over = this.way([
        [-900, 120, 220],
        [-420, 116, 130],
        [-180, 96, 40],
        [-60, 78, -6],
        [40, 72, -14],
        [150, 84, 6],
        [300, 110, 60],
        [560, 150, 90],
      ]),
      // 奥から回りこみ、首をもたげて、にらみます
      face = this.way([
        [440, -260, 460],
        [420, -20, 400],
        [360, 60, 260],
        [270, 58, 90],
        [190, 74, -40],
        [120, 96, -52],
        [70, 88, -24],
        [34, 66, -4],
        [4, 50, 2],
      ]);
    this.wide = 1.7;
    this.wall = 1;
    L.sway = 0.5;
    L.v.wake(1);
    this.cuts = [
      {
        // 外壁の体が、ほどけて泳ぎ出します
        d: 3,
        enter: () => {
          L.way = peel;
          this.cue('word', '外壁が、ほどける');
          this.cue('sfx', 'boss', 1, 0.45);
          this.cue('sfx', 'crack', 1, 0.4);
          this.sky.u.uGlow.value = 0.7;
          this.shake(0.9);
        },
        play: (k, t, dt) => {
          // 動き出した体が、外壁のあった場所を満たし、外壁は地の底へ沈みます
          this.wall = 1 - ease((t - 0.25) / 0.5);
          L.on = t > 0.3;
          L.s = mix(0.7, 0.99, ease(t / 3.1)) * peel.len;
          const eye = A + 0.01 + 0.02 * k,
            r = R - mix(110, 150, ease(k)) * g;
          this.focus.copy(at(eye, r, 0));
          this.look(at(eye, r, mix(7, 12, k)), at(A + mix(0.12, 0.24, ease(k)), R - mix(4, 60, ease(k)) * g, mix(16, 58, ease(k))), 60, mix(-0.06, 0.05, k));
          this.shake(0.3 + 0.3 * Math.sin(Math.PI * k));
          if (dt > 0)
            for (let i = 0; i < 10; i++) {
              const p = at(A + Math.random() * 0.5 - 0.1, R - 14 * g, 0);
              this._burst(p.x, p.z, 4 * g, 1, 40);
            }
        },
      },
      {
        // 巨体が空を渡り、その下で、自分の龍も大きくなります
        d: 2.6,
        enter: () => {
          L.on = true;
          L.way = over;
          L.size = 9 * g;
          L.len = 900 * g;
          this.focus.set(0, 0, 0);
          // 体の形が分かるように、画面を横切らせます
          this._small([
            [-30, 10, -120],
            [-36, 13, -66],
            [-28, 11, -24],
            [-34, 16, 12],
            [-26, 22, 50],
            [-10, 30, 100],
          ]);
          this.me.len = 58 * g;
          this.cue('word', '互いの体が、さらに大きくなる');
          this.cue('sfx', 'huge', 1, 0.5);
        },
        play: (k, t, dt) => {
          L.s = mix(0.42, 0.8, k) * over.len;
          this.me.s = mix(0.48, 0.74, k) * this.me.way.len;
          this.me.size = mix(0.34, 0.8, ease((t - 0.5) / 1.4));
          if (!this.grown && t > 0.7) {
            this.grown = true;
            this.cue('sfx', 'evolve', 1, 0.7);
            this.flash(0.8);
          }
          if (dt > 0 && t > 0.5) {
            const C = view.dragon.C;
            for (let i = 0; i < 8; i++) {
              const j = Math.floor(Math.random() * view.dragon.n) * 3;
              view.fx.p(C[j] + rnd(4) * g, C[j + 1] + rnd(4) * g, C[j + 2] + rnd(4) * g, [rnd(18) * g, rnd(18) * g, rnd(18) * g], own.map((v) => v * 1.4), 0.9, (0.5 + Math.random()) * g);
            }
          }
          this.sky.u.uGlow.value = 1;
          this.look(this.pt(mix(-104, -92, k), mix(9, 13, k), mix(30, 18, k)), this.pt(30, mix(34, 42, k), -4), 60, mix(0.05, -0.03, k));
          this.shake(0.25);
        },
      },
      {
        // 向かい合い、吠えて名乗ります
        d: 3,
        enter: () => {
          L.way = face;
          L.size = 9.5 * g;
          // 体を道すじより長くし、尾を地の底に隠します
          L.len = 2600 * g;
          L.roared = false;
          this._small([
            [-52, 10, -130],
            [-58, 14, -86],
            [-46, 12, -56],
            [-40, 18, -34],
            [-22, 26, -20],
          ]);
          this.me.len = 58 * g;
          this.me.size = 0.7;
          this.shake(0.8);
          this.sky.u.uAt.value.set(0, 0.4, -1).normalize();
        },
        play: (k, t, dt) => {
          L.s = mix(0.8, 0.985, out(k * 1.1)) * face.len;
          this.me.s = mix(0.66, 0.92, k) * this.me.way.len;
          this.sky.u.uGlow.value = 1.3;
          this.look(this.pt(mix(-132, -122, ease(k)), mix(10, 13, k), mix(-34, -28, k)), this.pt(20, mix(56, 46, out(k * 1.4)), 0), 58, mix(0.05, 0, k));
          if (!this.told && t > 0.8) {
            this.told = true;
            this.cue('name', def);
          }
          this.roar(L, t - 1.3, dt, 1.1);
        },
      },
    ];
  }
}

/**
 * 夢幻大蛇のムービーです。地の底から、12体の龍の光が扇の形に浮かび、いちど沈みます。
 * 続いて、同じ場所から、12の首が次々に地面を破って立ち上がり、いっせいに吠えます。尾は、最後まで見せません。
 */
export class HydraFilm extends VoidRise {
  /** @param {import('./View.js').View} view 描画 @param {object} def 定義 @param {Function} cue 音と文字の頼み先 */
  constructor(view, def, cue) {
    super(view, def, cue);
    this.scaleShot='hydra';
    const g = this.g,
      H = view.game.boss.heads,
      necks = H.map((h, i) => {
        // 遊びのときと同じく、2列の扇形に並べます
        const back = i % 2,
          a = (i - (H.length - 1) / 2) * 0.23,
          f = Math.cos(a) * (back ? 92 : 50) - 14,
          r = Math.sin(a) * (back ? 118 : 86),
          y = (back ? 104 : 62) + (i % 3) * 9;
        return {
          f,
          r,
          c: h.act.rgb,
          L: this.call(`neck${i}`, h.def.look, 5.2, 250),
          way: this.way([
            [34, -330, r * 0.39],
            [34, -54, r * 0.39],
            [34, 14, r * 0.39],
            [f + 10, y * 0.59, r * 0.85],
            [f + 6, y * 0.95, r * 1.03],
            [f - 12, y * 1.06, r * 0.95],
            [f - 32, y * 0.9, r * 0.86],
          ]),
        };
      });
    
    // 十二の首が合流する肩から、手前を一周して水面へ沈む一本の胴。
    // 首のない専用の役。Film.dispose でほかの役と一緒に解放する。
    const trunk = coil(this);
    const emerge = seconds => {
      const rise = Math.min(1, seconds / 1.65);
      trunk.on = true;
      trunk.v.group.position.y = this.g * (-47 * (1-rise)**3 + 1.45 * Math.sin(2.3 * seconds));
      trunk.v.group.rotation.y = 0.028 * Math.sin(seconds * 1.35);
    };
    this.wide = 1.6;
    /** 首の根元の光に、尾を引かせます。@param {number} y 高さ @param {number} n 出ている数 @param {number} dt 秒 */
    const glow = (y, n, dt) => {
      if (dt <= 0) return;
      for (const [i, q] of necks.slice(0, n).entries()) {
        const p = this.pt(q.f, y + 2 * Math.sin(view.time * 2 + i), q.r);
        for (let k = 0; k < 3; k++) view.fx.p(p.x + rnd(1.8) * g, p.y + rnd(1.8) * g, p.z + rnd(1.8) * g, [rnd(3) * g, rnd(4) * g, rnd(3) * g], q.c.map((v) => v * 1.5), 0.75, (1.8 + Math.random() * 1.6) * g);
        if (Math.random() < 0.25) view.fx.light(p.x, p.z, 20 * g, q.c, 0.5);
      }
    };
    let lit = 0,
      up = 0;
    this.cuts = [
      {
        // 地面から、光が1つずつ浮かびます
        d: 3.3,
        enter: () => {
          this.cue('word', '世界の底に、十二の光');
          this.cue('sfx', 'shadow', 1, 0.45);
        },
        play: (k, t, dt) => {
          const n = Math.min(12, Math.floor(t / 0.21) + 1);
          if (n > lit) {
            lit = n;
            this.cue('sfx', 'chime', 0.6, 0.5 + n * 0.07);
            const q = necks[n - 1],
              p = this.pt(q.f, 1, q.r);
            view.fx.burst(p.x, p.y, p.z, 26, q.c, 14 * g, 0.9, 0.9 * g);
          }
          glow(6 + 6 * k, n, dt);
          this.sky.u.uGlow.value = 0.25 * k;
          this.look(this.pt(mix(-104, -92, k), mix(8, 20, ease(k)), mix(-30, 8, k)), this.pt(40, mix(6, 12, k), 0), 54, 0.05 * (1 - k));
        },
      },
      {
        // 光が、いっせいに地の底へ沈みます
        d: 1.7,
        enter: () => {
          this.cue('word', '喰われた龍たちが、夢を見る');
          this.cue('sfx', 'levelup', 0.9, 0.6);
        },
        play: (k, t, dt) => {
          glow(mix(12, -8, k * k), 12, dt);
          this.sky.u.uGlow.value = 0.25 * (1 - k);
          this.shake(0.35 * k);
          this.look(this.pt(mix(-92, -84, k), mix(20, 7, ease(k)), 8), this.pt(40, 12, 0), mix(54, 48, k));
        },
      },
      {
        // 12の首が、次々に地面を破って立ち上がります
        d: 4.6,
        enter: () => {
          this._small([
            [-56, 10, -70],
            [-36, 13, -50],
            [-22, 11, -26],
            [-14, 14, 0],
          ]);
          this.cue('sfx', 'bigbang', 0.8, 0.8);
          this.sky.u.uAt.value.set(0, 0.35, -1).normalize();
        },
        play: (k, t, dt) => {
          emerge(t);
          const n = Math.min(12, Math.floor(t / 0.13) + 1);
          while (up < n) {
            // 真ん中の首から、外へ広がるように出します
            const i = 6 + (up % 2 ? -1 - (up >> 1) : up >> 1),
              q = necks[i],
              p = this.pt(34, 12, q.r * 0.39);
            q.t = t;
            q.L.way = q.way;
            this.shake(up % 4 === 0 ? 0.60 : 0.19);
            this._burst(p.x, p.z, 9 * g, 34, 70);
            view.fx.burst(p.x, 4 * g, p.z, 40, q.c.map((v) => v * 1.4), 44 * g, 1.4, 1.5 * g, 0);
            if (up % 3 === 0) this.cue('sfx', 'stomp', 0.78, 0.62 + 0.035 * up);
            up++;
          }
          necks.forEach((q, i) => {
            if (q.t === undefined) return;
            q.L.s = mix(0.6, 0.985, out((t - q.t) / 1.7)) * q.way.len;
            const w = t - 2.75 - (i % 4) * 0.05;
            if (i === 6) this.roar(q.L, w, dt, 1.2);
            else q.L.jaw = 0.62 * out(w / 0.14) * (1 - ease((w - 1.2) / 0.35)) + 0.08;
          });
          this.me.s = mix(0.35, 0.8, k) * this.me.way.len;
          this.sky.u.uGlow.value = 0.76 * ease(t / 1.2);
          // 空の色が、龍たちの色に移り変わります
          this.sky.u.uTint.value.lerp(this.tone.setRGB(...necks[Math.floor(t * 3.4) % 12].c), 1 - Math.exp(-dt * 5));
          this.look(this.pt(mix(-159, -218, ease(k)), mix(15, 63, ease(k)), mix(-38, 16, ease(k))), this.pt(40, mix(34, 63, out(k * 1.4)), 0), 64, mix(-0.06, 0, k));
          if (this.told || t < 1.9) return;
          this.told = true;
          this.cue('name', def);
        },
      },
    ];
  }
  /** 空の色を移すときに使う、作業用の色です。 */
  tone = new THREE.Color();
}

/** 虚空ノ龍を倒したムービーです。体が光の粒にほどけ、自分の龍が、すべてを囲む高さへ昇ります。 */
export class EndFilm extends Film {
  /** @param {import('./View.js').View} view 描画 @param {object} def 倒した龍の定義 @param {Function} cue 音と文字の頼み先 @param {boolean} deep 夢幻大蛇なら真 */
  constructor(view, def, cue, deep) {
    super(view, def, cue);
    this.scaleShot='end';
    const g = this.g,
      d = this.game.d,
      own = this.game.look.glow,
      R = this.game.field.r;
    this.o = { x: 0, z: 0 };
    this._center();
    this.wide = 2.4;
    this.back = 0.8;
    this.self = true;
    this.sky.u.uTint.value.setRGB(...own);
    const L = this.call('void', def.look, deep ? 4.4 : 5, deep ? 470 : 340),
      fall = this.way([
        [120, 100, -150],
        [100, 130, -70],
        [90, 100, 0],
        [70, 66, 70],
        [30, 74, 90],
        [4, 92, 50],
        [6, 100, 4],
        [20, 90, -34],
        [10, 74, -56],
      ]);
    // 自分の龍は、らせんを描いて昇り、最後に、空で大きな輪を閉じます
    const pts = [],
      ring = 36;
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * 6.28318 * 2.9,
        k = clamp(i / 60 / 0.6);
      pts.push([Math.sin(a) * mix(8, ring, ease(k)), 3 + 108 * ease(k), Math.cos(a) * mix(8, ring, ease(k))]);
    }
    
    // 同じ胴が尾からほどけ、首のあった場所から十二色の光が昇る。
    const sink = () => {
      const trunk = coil(this);
    
      trunk.on = true;
      return (k,t,dt) => {
        const u = Math.min(1,t/2.55);
        trunk.v.group.position.y = this.g * (1 - 54*u*u);
        trunk.v.group.rotation.y = -u*0.42;
        trunk.v.hurt = (1-u)*0.18;
        const count = Math.min(12, Math.floor(t/0.15)+1);
        for (let j=0;j<count;j++) {
          const a = j*2.39996, age=t-j*0.15;
          if(dt<=0 || age>1.1) continue;
          const pt=this.pt(34+Math.sin(a)*29, 12+age*age*64,Math.cos(a)*58);
          this.view.fx.p(pt.x,pt.y,pt.z,[0,9*this.g,0],this.game.look.glow.map((_,i)=>0.5+0.46*Math.cos(a+i*2.094)),0.8,1.5*this.g);
        }
        this.sky.u.uGlow.value = 0.85*(1-u);
        this.look(this.pt(-191+68*u,69+22*u,10-37*u),this.pt(28,31+u*9,0),59);
        if(t>2.5)trunk.on=false;
      };
    };
    const sinking = deep ? sink() : null;
    this.climb = this.way(pts);
    const whole = ring * 6.28318 * g;
    /** 自分の龍を、道すじに沿って飛ばすための状態です。描画(View)が読みます。 */
    this.me = null;
    this.cuts = [
      {
        // 龍の体に光の亀裂が走り、尾から粒になってほどけます
        d: 2.9,
        enter: () => {
          L.way = deep ? null : fall;
          this.self = false;
          this.sky.u.uGlow.value = 1.2;
          this.cue('sfx', 'bossdead', 1, 0.6);
          this.cue('sfx', 'crack', 1, 0.5);
          this.shake(1);
        },
        play: (k, t, dt) => {
          if (sinking) return sinking(k,t,dt);
          const full = (deep ? 470 : 340) * g,
            left = 1 - ease((t - 0.7) / 2);
          L.s = (0.86 + 0.06 * k) * fall.len;
          L.len = Math.max(8 * g, full * left);
          L.jaw = 0.55 * ease(t / 0.4) * (1 - ease((t - 1.8) / 0.8));
          // 傷の赤は、うろこの模様が残る濃さにします
          L.v.hurt = 0.1 + 0.26 * ease(t / 1.2) + 0.08 * Math.sin(t * 22);
          L.sway = 1 + 3 * k;
          this.shake(0.35);
          // ほどけていく所から、光の粒が吹き出します
          const C = L.v.C,
            n = L.v.n,
            c = deep ? null : this.glow;
          if (dt > 0)
            for (let i = 0; i < 22; i++) {
              const j = Math.floor(n * mix(0.72, 0.999, Math.random())) * 3,
                q = c || ACTS[Math.floor(Math.random() * 12)].rgb || this.glow;
              view.fx.p(C[j] + rnd(6) * g, C[j + 1] + rnd(6) * g, C[j + 2] + rnd(6) * g, [rnd(26) * g, (4 + Math.random() * 22) * g, rnd(26) * g], q.map((v) => v * 1.4), 1.5, (0.8 + Math.random() * 1.5) * g);
            }
          this.look(this.pt(mix(-110, -92, ease(k)), mix(14, 30, k), mix(24, -6, k)), this.pt(30, mix(70, 78, k), 0), 56, mix(-0.05, 0.03, k));
          if (t > 2.55) view.fade.flash = Math.max(view.fade.flash, 0.7);
        },
      },
      {
        // 自分の龍が、喰い終えた世界を下に見て昇ります
        d: 4.2,
        enter: () => {
          L.way = null;
          if (deep) this.cast.trunk.on = false;
          this.me = { way: this.climb, s: 0, len: d.path.length };
          this.self = true;
          this.cue('sfx', 'ascend', 1, 0.9);
          view.fx.burst(0, 60 * g, 0, 200, own, 80 * g, 1.8, 1.5 * g, 0);
        },
        play: (k, t, dt) => {
          const u = ease(k),
            shut = clamp((k - 0.74) / 0.08);
          this.me.s = mix(0.08, 0.985, clamp(1.22 * (0.35 * k + 0.65 * u))) * this.climb.len;
          // 体は、輪をちょうど一周する長さまで伸びます
          this.me.len = mix(Math.min(d.path.length, whole), whole * 0.97, u);
          const h = view.dragon.C;
          // はじめは龍と並んで昇り、最後は真上から、閉じた輪と、その下の世界を見おろします
          const over = ease((k - 0.42) / 0.42);
          this.v.set(h[0] * 0.35 * (1 - over), h[1] * mix(0.92, 0.8, over), h[2] * 0.35 * (1 - over));
          const a = 0.4 + 1.5 * u,
            r = mix(mix(52, 74, u), 26, over) * g;
          this.look(new THREE.Vector3(Math.sin(a) * r, h[1] + mix(-6, 92, over) * g, Math.cos(a) * r), this.v, 54, 0.06 * Math.sin(k * 3));
          if (shut > 0 && !this.shut) {
            // 輪が閉じた瞬間です
            this.shut = true;
            this.shake(0.8);
            this.cue('sfx', 'crack', 0.8, 0.4);
            view.fade.flash = Math.max(view.fade.flash, 0.45);
            for (let i = 0; i < 260; i++) {
              const q = (i / 260) * 6.28318,
                w = ring * g;
              view.fx.p(Math.sin(q) * w, 111 * g, Math.cos(q) * w, [Math.sin(q) * (rnd(16) - 14) * g, rnd(14) * g, Math.cos(q) * (rnd(16) - 14) * g], own.map((v) => v * 1.5), 1.8, (0.9 + Math.random() * 1.6) * g);
            }
          }
          if (dt > 0)
            for (let i = 0; i < 5; i++) {
              const q = Math.random() * 6.283,
                s = Math.random() * R;
              view.fx.p(Math.cos(q) * s, 0, Math.sin(q) * s, [-Math.cos(q) * s * 0.35, (40 + Math.random() * 40) * g, -Math.sin(q) * s * 0.35], own.map((v) => v * 1.2), 2.2, (0.8 + Math.random()) * g);
            }
          if (k > 0.95) view.fade.flash = Math.max(view.fade.flash, 0.8);
        },
      },
      this._feast(own),
    ];
  }
  /**
   * 自分の龍がさらに大きくなり、宇宙そのものを体で囲んで、丸ごと喰い終える場面です。
   * @param {number[]} own 自分の龍の光の色 @returns {{d:number,enter:()=>void,play:(k:number,t:number,dt:number)=>void}} 場面
   */
  _feast(own) {
    const { view, g } = this,
      o = this.pt(0, 260, 0),
      R = 92 * g,
      U = 60 * g,
      way = new Hoop(o, R, 0.42),
      cosmos = (this.cosmos = new CosmosView(view.scene, view.shared)),
      at = o.clone(),
      SHUT = 2.7,
      GULP = 4.6;
    return {
      d: 5.8,
      enter: () => {
        this.self = true;
        this.shut = false;
        view.world.group.visible = false;
        this.me = { way, s: 0, len: way.len * 0.2, size: 1 };
        this.sky.u.uGlow.value = 0.25;
        this.cue('sfx', 'ascend', 0.8, 0.6);
      },
      play: (k, t, dt) => {
        const grow = ease(t / SHUT),
          eat = ease((t - SHUT - 0.25) / (GULP - SHUT - 0.25)),
          last = clamp((t - GULP + 0.45) / 0.45),
          C = view.dragon.C;
        // 体が太く、長くなりながら宇宙を回り、頭が尾に届いて、輪が閉じます
        this.me.size = mix(1, 3.4, grow);
        this.me.len = way.len * mix(0.2, 0.97, grow);
        this.me.s = way.len * (mix(0.3, 1.45, grow) + 0.75 * eat * eat);
        way.r = R * mix(1, 0.62, eat);
        // 囲まれた宇宙は、渦を巻いて縮み、最後に、開いた口へ吸いこまれます
        at.lerpVectors(o, this.w.set(C[0], C[1], C[2]), ease(last));
        cosmos.set(at, t < GULP ? U * mix(1, 0.2, eat) * (1 - 0.8 * last) : 0, eat * 2.4, 1 + 1.8 * eat);
        if (view.dragon.u) view.dragon.u.uJaw.value = 0.62 * ease((t - SHUT - 0.9) / 0.5) * (1 - ease((t - GULP) / 0.12));
        // 宇宙の近くから引いていき、囲む体の全身が見える所で止まります
        const a = 0.5 + 0.09 * t,
          r = mix(104, 196, ease(t / 2.3)) * (1 - 0.3 * eat) * g;
        this.look(new THREE.Vector3(o.x + Math.sin(a) * r, o.y + 0.95 * r, o.z + Math.cos(a) * r), o, 50, 0.05 * Math.sin(t * 0.8));
        if (t > SHUT && !this.shut) {
          this.shut = true;
          this.shake(1);
          this.cue('sfx', 'crack', 1, 0.35);
          this.cue('sfx', 'bigbang', 0.6, 0.7);
          view.fade.flash = Math.max(view.fade.flash, 0.4);
        }
        if (t > GULP && !this.fed) {
          this.fed = true;
          this.shake(1.2);
          this.cue('sfx', 'devour', 1, 0.45);
          view.fade.flash = Math.max(view.fade.flash, 0.75);
          view.fx.burst(C[0], C[1], C[2], 240, own, 70 * g, 1.4, 2.2 * g, 0);
        }
        if (dt > 0 && eat > 0.02 && t < GULP)
          for (let i = 0; i < 12; i++) {
            const q = Math.random() * 6.283,
              w = way.r * mix(0.5, 0.95, Math.random());
            this.w.set(o.x + Math.cos(q) * w, o.y + rnd(30) * g, o.z + Math.sin(q) * w);
            view.fx.p(this.w.x, this.w.y, this.w.z, [(at.x - this.w.x) * 1.5, (at.y - this.w.y) * 1.5, (at.z - this.w.z) * 1.5], i % 3 ? [0.6, 0.8, 1.9] : [1.9, 1.4, 0.7], 0.65, (1 + Math.random() * 1.8) * g);
          }
        if (t > 5.45) view.fade.flash = Math.max(view.fade.flash, 0.85 * ease((t - 5.45) / 0.35));
      },
    };
  }
  /** ムービーで隠した物を、元に戻します。 */
  leave() {
    this.view.world.group.visible = true;
    this.cosmos.mesh.visible = false;
    // 途中で飛ばしても、開いた口を残しません
    if (this.view.dragon.u) this.view.dragon.u.uJaw.value = 0;
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.leave();
    super.dispose();
    this.cosmos.dispose();
  }
  /** 遊びに戻りはじめたら、道すじに沿って飛ばすのをやめます。 */
  stir() {
    if (this.leaving) this.me = null;
  }
}
