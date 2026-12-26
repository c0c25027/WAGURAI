import { Art, Ikazuchi, Koen, Mu, Okuribi, Oshio, Seiza, Shoku } from './DragonArts.js';
import { FORMS } from './upgrades.js';

/**
 * 夢幻大蛇と、虚空ノ龍の第2の姿が使う技です。選べる12体の龍の技を、敵の技として、はるかに大きくしたものです。
 * ここにあるのは、界の龍の技ではない4体(翠龍・白龍・剛龍・幻龍)の分と、12体の技の出し方の表です。
 * 4体の技は、夢幻大蛇の頭を倒して継ぐと、自分の技にもなります(出し方は Heirs.js)。
 */

/** 風: 長い線が光ったあと、風がその線を一直線に切り裂きます。 */
export class Kaze extends Art {
  kind = 'kaze';
  warn = this.warn || 1.3;
  burn = 0.28;
  /** 線の、長さの半分と、幅の半分です。 */
  len = this.len || 120 * this.g;
  half = this.half || 3 * this.g;
  /** その場所が、線の上かを調べます。@param {number} x 位置X @param {number} z 位置Z @param {number} [m] 余裕 @returns {boolean} */
  on(x, z, m = 0) {
    const c = Math.cos(this.a),
      s = Math.sin(this.a),
      a = x - this.x,
      b = z - this.z;
    return Math.abs(a * c + b * s) < this.len && Math.abs(-a * s + b * c) < this.half + m;
  }
  /** 時間がきたら、線の上を切り裂きます。自分の風は、弾も切り払います。 */
  move() {
    if (this.t >= this.warn && !this.lit) {
      this.lit = true;
      if (this.own) {
        this.game.sweep((x, z) => this.on(x, z, this.half));
        this.game.strike((x, z, r) => this.on(x, z, r), this.power(1.7), 'art', this.x, this.z, 0.07, this.len);
      }
      this.game.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x: this.x, z: this.z, r: 6 * this.g, a: this.a, len: this.len, soft: this.n > 0 });
    }
    this.done = this.t > this.warn + this.burn;
  }
  /** @returns {boolean} 切り裂く瞬間の、線の上なら真 */
  danger(x, z, ahead, m) {
    const t = this.t + ahead - this.warn;
    return t >= 0 && t <= this.burn && this.on(x, z, m * 0.5);
  }
}

/** 氷: 印から氷の柱が突き出し、しばらく道を塞ぎます。 */
export class Kori extends Koen {
  kind = 'kori';
  /** 柱が立っている秒数です。 */
  burn = this.own ? 1.3 : 3.4;
  /** 柱を突き出します。自分の氷は、まわりの弾も凍らせて消します。 */
  move() {
    if (this.own && !this.lit && this.t >= this.warn) this.game.sweep((x, z) => Math.hypot(x - this.x, z - this.z) < this.r * 1.5);
    super.move();
  }
  /** @returns {boolean} 柱が立っている間の、柱の中なら真 */
  danger(x, z, ahead, m) {
    const t = this.t + ahead - this.warn;
    return t > 0 && t < this.burn && Math.hypot(x - this.x, z - this.z) < this.r * 0.8 + m * 0.6;
  }
}

/** 顎: 行く手に巨大な顎が開き、まとめて噛み砕きます。 */
export class Ago extends Art {
  kind = 'ago';
  warn = this.warn || 1.45;
  /** 噛んだあとの、消えるまでの秒数です。 */
  dur = 0.4;
  /** 時間がきたら、顎を閉じます。 */
  move() {
    if (this.t >= this.warn && !this.lit) {
      this.lit = true;
      const { x, z, r } = this;
      this.game.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x, z, r });
      if (this.own) this.game.blast(x, z, r, this.power(3), 'art', 0.16);
      else this.smite((a, b) => Math.hypot(a - x, b - z) < r);
    }
    this.done = this.t > this.warn + this.dur;
  }
  /** @returns {boolean} 噛む直前の、顎の中なら真 */
  danger(x, z, ahead) {
    return ahead > 0 && !this.lit && this.t + ahead >= this.warn - 0.05 && Math.hypot(x - this.x, z - this.z) < this.r * 1.06;
  }
}

/** 影: ほかの技とは逆に、影の輪の内側だけが安全で、輪の外がまるごと影に呑まれます。自分の影には、逃げこめる輪がありません。 */
export class Kage extends Art {
  kind = 'kage';
  warn = this.warn || 2.4;
  /** 影の届く半径です。 */
  r = this.r || 82 * this.g;
  /** 逃げこめる輪です。 */
  safe = this.safe || [];
  /** その場所が、輪の外の、影の届く所かを調べます。@param {number} x 位置X @param {number} z 位置Z @param {number} [m] 輪の縁からの余裕 @returns {boolean} */
  hit(x, z, m = 0) {
    return Math.hypot(x - this.x, z - this.z) < this.r && this.safe.every((q) => Math.hypot(x - q.x, z - q.z) > q.r - m);
  }
  /** いちばん近い、逃げこめる輪です。@param {number} x 位置X @param {number} z 位置Z @returns {{x:number,z:number,r:number}} */
  refuge(x, z) {
    return this.safe.reduce((b, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(b.x - x, b.z - z) ? q : b));
  }
  /** 時間がきたら、輪の外を呑みます。 */
  move() {
    if (this.t < this.warn) return;
    this.done = true;
    const G = this.game;
    G.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x: this.x, z: this.z, r: this.r, safe: this.safe });
    if (this.own) {
      G.sweep((x, z) => this.hit(x, z));
      G.strike((x, z, r) => this.hit(x, z, r), this.power(2.2), 'art', this.x, this.z, 0.12, this.r);
    } else this.smite((x, z) => this.hit(x, z));
  }
  /** @returns {boolean} 呑まれる直前の、輪の外なら真 */
  danger(x, z, ahead, m) {
    return ahead > 0 && this.t + ahead >= this.warn - 0.05 && this.hit(x, z, m);
  }
}

/**
 * 終: 時を止めて移った直後にだけ使う、世界のすべてを喰う技です。端から端まで、光る輪の内側のほかに逃げ場はありません。
 * 頭から伸びる時計の針が1周すると、輪の外がまるごと喰われます。輪は、予告の間に必ず届く所に出します。
 */
export class Tsui extends Kage {
  kind = 'tsui';
  warn = 3.6;
  /** 加速のすり抜けは効きません。鱗が割れた直後の守りは、そのまま効きます。 */
  move() {
    const d = this.game.d;
    if (this.t >= this.warn && d.dashing && !this.game.shield) d.inv = 0;
    super.move();
  }
}

/** 龍の光の色を、技の色にします。@param {string} id 龍(FORMS の id) @returns {number[]} */
const glow = (id) => FORMS.find((f) => f.id === id).glow;
/** 相手の頭から見た、龍の頭への向きです。@param {object} b 龍 @param {object} d 自分の龍 @returns {number} */
const toward = (b, d) => Math.atan2(d.z - b.z, d.x - b.x);

/**
 * 12体の技の一覧です。上から順に使います。cast は1度分の出し方で、b は出す龍(夢幻大蛇の頭か、虚空ノ龍の第2の姿)、n は何度目かです。
 * b.put は技を場に出し、b.later は、決めた秒数のあとに続きを出します。
 */
export const ACTS = [
  {
    id: 'gold',
    k: '吼',
    move: '千里の咆哮',
    how: 'ring',
    /** 切れ目の向きが違う衝撃波を、頭から4重に広げます。 */
    cast(b) {
      const g = b.game;
      for (let i = 0; i < 4; i++)
        b.later(i * 0.75, () => {
          g.ringWave(b.x, b.z, 23 * g.d.g, 0.92);
          g.emit('stomp', { x: b.x, z: b.z });
        });
    },
  },
  {
    id: 'jade',
    k: '渡',
    move: '千の風',
    how: 'kaze',
    /** 平行な風の線で行く手を順に切り、続けて、交わる向きからも切ります。 */
    cast(b) {
      const g = b.game;
      for (let k = 0; k < 2; k++)
        b.later(k * 1.5, () => {
          const T = g.arts.ahead(0.9),
            a = g.d.dir + (k ? 1.9 : 0.75) + g.rng.range(-0.2, 0.2),
            s = 18 * g.foeG;
          for (let i = -3; i <= 3; i++) b.put(new Kaze(g, false, 1, { x: T.x - Math.sin(a) * i * s, z: T.z + Math.cos(a) * i * s, a, n: i + 3, warn: 1.25 + (i + 3) * 0.07 }));
        });
    },
  },
  {
    id: 'd_hyakuto',
    k: '灯',
    move: '万灯流し',
    how: 'okuribi',
    /** 体じゅうから、追ってくる灯を放ちます。 */
    cast(b) {
      const g = b.game;
      for (let i = 0; i < 12; i++) {
        const [x, z] = b.point((i + 1) / 13);
        b.put(new Okuribi(g, false, 1, { x, z, a: b.dir + (i % 2 ? 1.4 : -1.4) }));
      }
    },
  },
  {
    id: 'crimson',
    k: '顎',
    move: '天地砕き',
    how: 'ago',
    /** 行く手を先回りして、巨大な顎を4つ続けて閉じます。 */
    cast(b) {
      const g = b.game;
      for (let i = 0; i < 4; i++) b.later(i * 0.85, () => b.put(new Ago(g, false, 1, { ...g.arts.ahead(1.1), a: g.d.dir + 1.57, r: 14.5 * g.foeG })));
    },
  },
  {
    id: 'd_uminari',
    k: '潮',
    move: '四海の大潮',
    how: 'oshio',
    /** 三方から大波を寄せ、押し流す先に衝撃波を重ねます。 */
    cast(b) {
      const g = b.game,
        d = g.d,
        a0 = g.rng.range(0, 6.283);
      for (let i = 0; i < 3; i++)
        b.later(i * 0.9, () => {
          const a = a0 + i * 2.0944;
          b.put(new Oshio(g, false, 1, { x: d.x - Math.cos(a) * 46 * g.foeG, z: d.z - Math.sin(a) * 46 * g.foeG, a, wide: 34 * g.foeG }));
        });
      b.later(1.2, () => g.ringWave(b.x, b.z, 20 * d.g, 1));
      b.later(2.6, () => g.ringWave(b.x, b.z, 20 * d.g, 1));
    },
  },
  {
    id: 'white',
    k: '凍',
    move: '千年氷原',
    how: 'kori',
    /** まわり一面に氷の柱を立て、しばらく道を塞ぎます。頭のすぐ前だけは空けます。 */
    cast(b) {
      const g = b.game,
        s = g.foeG,
        T = g.arts.ahead(1),
        out = [];
      for (let i = 0; i < 160 && out.length < 24; i++) {
        const a = g.rng.range(0, 6.283),
          r = Math.sqrt(g.rng.next()) * 52 * s,
          x = T.x + Math.cos(a) * r,
          z = T.z + Math.sin(a) * r;
        if (Math.hypot(x - T.x, z - T.z) < 7 * s || out.some((q) => Math.hypot(q.x - x, q.z - z) < 13.5 * s)) continue;
        out.push({ x, z });
        b.put(new Kori(g, false, 1, { x, z, r: 3.6 * s, warn: 1.15 + (r / s) * 0.012, n: out.length }));
      }
    },
  },
  {
    id: 'd_hoshikuzu',
    k: '座',
    move: '満天の星図',
    how: 'seiza',
    /** 大きな星座のまわりに、5つの星座を順に結び、体の両側から棘の弾を放ちます。 */
    cast(b) {
      const g = b.game,
        s = g.foeG,
        T = g.arts.ahead(0.8),
        a = g.rng.range(0, 6.283);
      b.put(new Seiza(g, false, 1, { ...T, n: 8, R: 16 * s }));
      for (let i = 0; i < 5; i++)
        b.put(new Seiza(g, false, 1, { x: T.x + Math.cos(a + i * 1.2566) * 35 * s, z: T.z + Math.sin(a + i * 1.2566) * 35 * s, n: 5, R: 10 * s, t: -0.22 * (i + 1), sub: true }));
      b.later(1, () => b.spray(10));
    },
  },
  {
    id: 'd_tekki',
    k: '轟',
    move: '万雷',
    how: 'ikazuchi',
    /** 7方に枝分かれする雷を落とし、続けて、枝の間からもう一度落とします。 */
    cast(b) {
      const g = b.game,
        s = g.foeG,
        a0 = g.rng.range(0, 6.283);
      for (let k = 0; k < 2; k++)
        b.later(k * 1.7, () => {
          const T = g.arts.ahead(0.9);
          b.put(new Ikazuchi(g, false, 1, { ...T, r: 8 * s, warn: 1.35, n: 0 }));
          for (let j = 0; j < 7 - k * 2; j++) {
            let { x: px, z: pz } = T;
            for (let i = 1; i <= 4; i++) {
              const a = a0 + k * 0.45 + (j / (7 - k * 2)) * 6.283 + (i % 2 ? 0.16 : -0.16),
                r = (6 + i * 10) * s,
                x = T.x + Math.cos(a) * r,
                z = T.z + Math.sin(a) * r;
              b.put(new Ikazuchi(g, false, 1, { x, z, px, pz, r: 4.4 * s, warn: 1.35 + i * 0.14, n: i }));
              px = x;
              pz = z;
            }
          }
        });
    },
  },
  {
    id: 'void',
    k: '縫',
    move: '影の国',
    how: 'kage',
    /** 影の輪を3つ残して、まわりをまるごと呑みます。輪の位置を変えて、もう一度呑みます。 */
    cast(b) {
      const g = b.game,
        s = g.foeG;
      for (let k = 0; k < 2; k++)
        b.later(k * 2.7, () => {
          const d = g.d,
            a = d.dir + g.rng.range(-0.5, 0.5),
            safe = Array.from({ length: 3 }, (_, i) => ({ x: d.x + Math.cos(a + i * 2.0944) * 23 * s, z: d.z + Math.sin(a + i * 2.0944) * 23 * s, r: 10.5 * s }));
          b.put(new Kage(g, false, 1, { x: d.x, z: d.z, safe }));
        });
    },
  },
  {
    id: 'd_guren',
    k: '焔',
    move: '日輪の渦',
    how: 'koen',
    /** 頭から全方位へ、渦を巻く火柱の列を走らせます。 */
    cast(b, n) {
      const g = b.game,
        s = g.foeG,
        a0 = toward(b, g.d) + 0.39,
        turn = n % 2 ? 0.13 : -0.13;
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 9; i++) {
          const a = a0 + (j / 8) * 6.283 + i * turn,
            r = (12 + i * 8.6) * s;
          b.put(new Koen(g, false, 1, { x: b.x + Math.cos(a) * r, z: b.z + Math.sin(a) * r, warn: 1.1 + i * 0.15, n: i, r: 4.8 * s }));
        }
    },
  },
  {
    id: 'd_tokoyami',
    k: '蝕',
    move: '双つの蝕',
    how: 'shoku',
    /** 左右に黒い日を2つ置き、間を渦の弾で満たします。 */
    cast(b) {
      const g = b.game,
        d = g.d,
        s = g.foeG;
      for (const q of [1, -1]) {
        const a = d.dir + q * 1.15;
        b.put(new Shoku(g, false, 1, { x: d.x + Math.cos(a) * 27 * s, z: d.z + Math.sin(a) * 27 * s, r: 12.5 * s, reach: 46 * s }));
      }
      for (let i = 0; i < 9; i++)
        b.later(0.6 + i * 0.26, () => {
          for (let j = 0; j < 3; j++) g.shoot(b.x, b.z, i * 0.42 + j * 2.0944, 12 * d.g);
        });
    },
  },
  {
    id: 'd_void',
    k: '無',
    move: '三世の無',
    how: 'mu',
    /** 三方の空間を、向きを変えながら3度続けて消します。 */
    cast(b) {
      const g = b.game,
        a = toward(b, g.d) + g.rng.range(-0.35, 0.35);
      for (let i = 0; i < 3; i++) b.put(new Mu(g, false, 1, { x: b.x, z: b.z, a: a + (i % 2) * 1.0472, r: 92 * g.foeG, half: 0.46, t: -1.7 * i }));
    },
  },
].map((q) => ({ ...q, name: FORMS.find((f) => f.id === q.id).name, rgb: glow(q.id) }));
