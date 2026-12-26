import { angDiff, clamp, inPoly } from './math.js';

/**
 * 界の龍が持つ、固有の技です。世界ごとに属性と形が違い、時間がたつと自動で出ます。
 * 龍を倒すと、その旅の間、同じ技を自分でも使えるようになります。自分の技は、いつも自分の龍の色で光ります。
 * 色が近い龍どうしでも見分けられるように、敵の技は、自分の技より、数・広さ・高さのどれも大きくします(CAST と、ArtsView の形)。
 *
 * k は表示の1文字、el は属性、rgb は敵の龍が使うときの光の色、every は自分が使うときの間隔(秒)、foe は敵の龍が使うときの間隔(秒)です。
 * ring が真の技は、時間では出ず、敵は体で輪を描いて回ったとき、自分は囲んだときに出ます。
 * heir が真の技は、夢幻大蛇の頭だけから継げる、はじめの5体の龍の技です。界の龍は使いません(出し方は Heirs.js)。
 */
export const DRAGON_ARTS = {
  okuribi: { k: '灯', name: '送り火', el: '霊', rgb: [0.45, 0.75, 1.5], every: 6, foe: 7, text: '鬼火の灯が体から離れ、近くの敵へ飛んで弾ける' },
  ikazuchi: { k: '轟', name: '轟雷', el: '雷', rgb: [0.5, 1.05, 1.75], every: 7.5, foe: 8, text: '極太の雷が落ち、一撃で大きな物まで砕く' },
  oshio: { k: '潮', name: '大潮', el: '水', rgb: [0.25, 1.1, 1.05], every: 8, foe: 8, text: '行く手へ大波が進み、弾を消して小さな物を呑む' },
  seiza: { k: '座', name: '星結び', el: '星', rgb: [1.1, 1.15, 1.6], every: 8.5, foe: 8, text: '星が線で結ばれ、できた星座の内側を喰う' },
  koen: { k: '焔', name: '紅炎', el: '炎', rgb: [1.7, 0.55, 0.12], every: 7.5, foe: 7.5, text: '火柱が地を走り、行く手に続けて噴き上がる' },
  shoku: { k: '蝕', name: '蝕', el: '闇', rgb: [0.75, 0.35, 1.6], every: 9.5, foe: 9, text: '黒い日が敵と弾を引き寄せ、つぶれて喰う' },
  mu: { k: '無', name: '無', el: '無', rgb: [1.35, 0.55, 1.4], every: 11, foe: 8.5, text: '三方の空間が消え、弾が無くなり、敵は弱る' },
  saki: { k: '裂', name: '空裂き', el: '無', rgb: [1.2, 0.5, 1.7], every: 5, foe: 6.5, ring: true, text: '囲むと、アメーバ状の裂け目がひとまわり大きく広がり、触れた空間を切り離す' },
  hoe: { k: '吼', name: '咆哮', el: '音', rgb: [1.6, 1.1, 0.4], every: 6, ring: true, heir: true, text: '囲むと、輪から咆哮が広がり、弾を消して、まわりを砕く' },
  kaze: { k: '渡', name: '風渡り', el: '風', rgb: [0.5, 1.5, 0.8], every: 5, ring: true, heir: true, text: '囲むと、輪の中心から、風の刃が六方へ走り抜ける' },
  kori: { k: '凍', name: '氷原', el: '氷', rgb: [0.8, 1.2, 1.6], every: 7, ring: true, heir: true, text: '囲むと、輪のまわりに氷の柱が突き出し、弾を凍らせる' },
  ago: { k: '顎', name: '大顎', el: '牙', rgb: [1.6, 0.4, 0.3], every: 6, ring: true, heir: true, text: '囲むと、輪より大きな顎が、もう一度噛み砕く' },
  kage: { k: '縫', name: '影の国', el: '影', rgb: [0.9, 0.5, 1.5], every: 8, ring: true, heir: true, text: '囲むと、輪から影が広がり、弾も敵もまとめて呑む' },
};
/** 囲んだときに、一度に出る継承の技の数です。待ちの長い順に選びます。 */
const VOLLEY = 3;
/** 界の龍が、敵のときだけ使う「主の技」です。鍵は龍の id、art は Rival の技の名前です。 */
export const SIGNS = {
  hyakuto: { art: 'procession', name: '百鬼夜行', text: '灯の列がまわりを囲み、最後に真ん中で弾ける' },
  tekki: { art: 'express', name: '雷走り', text: '狙い直しながら突き進み、通った跡に雷が落ちる' },
  uminari: { art: 'tide', name: '双つ潮', text: '頭と体の半ばから、切れ目のある大波を出す' },
  hoshikuzu: { art: 'spines', name: '千の棘', text: '体の両側から、棘の弾をいっせいに放つ' },
  guren: { art: 'flame', name: '陽の息', text: '頭から光線を吐き、ゆっくり薙ぎ払う' },
  tokoyami: { art: 'pull', name: '底なし', text: '頭へ引き寄せながら、渦の弾を放つ' },
  void: { art: 'lattice', name: '虚の盤', text: 'まわりの空間を盤の目に分け、互い違いに消す' },
};
/** 同じ龍を重ねて倒したときの、技の段階の上限です。 */
export const ART_MAX = 3;
/** 段階ごとの、間隔の倍率です。 */
const PACE = [1, 1, 0.8, 0.65];

/** 場に出ている技1つの、共通の形です。own が真なら自分の技、偽なら敵の龍の技です。 */
export class Art {
  /** @param {import('./Game.js').Game} game ゲーム @param {boolean} own 自分の技か @param {number} lv 段階 @param {object} o 位置などの初期値 */
  constructor(game, own, lv, o) {
    this.game = game;
    this.own = own;
    this.lv = lv;
    this.t = 0;
    this.done = false;
    // 自分の技は、体が太いほど広く、強くなります
    this.g = own ? game.d.might : game.foeG;
    Object.assign(this, o);
  }
  /** 1ステップ進めます。@param {number} dt 秒 */
  update(dt) {
    this.t += dt;
    this.move(dt);
    const d = this.game.d;
    if (this.own || this.done) return;
    if (this.danger(d.x, d.z, 0, this.game.headR * d.g)) this.game.hurt(this.kind);
    if (this.game.melee?.graze(this, (x, z, B) => this.danger(x, z, 0, B.girth * d.g))) this.struck();
  }
  /** 敵の技が、ほかの龍に当たったときに呼ばれます。 */
  struck() {}
  /** 敵の技の範囲にいる龍を、まとめて傷つけます。自分の龍にも、狙われていない龍にも当たります。@param {(x:number,z:number)=>boolean} inside 当たる場所かを調べる関数 */
  smite(inside) {
    const { d, melee } = this.game;
    if (inside(d.x, d.z)) this.game.hurt(this.kind);
    melee?.graze(this, inside);
  }
  /** 技ごとの動きです。@param {number} _dt 秒 */
  move(_dt) {}
  /**
   * その場所が、ahead 秒後に危ないかを返します。当たり判定・刹那・ボットの回避が、同じ判定を使います。
   * @param {number} _x 位置X @param {number} _z 位置Z @param {number} _ahead 何秒後か @param {number} _m 頭の半径 @returns {boolean} 危なければ真
   */
  danger(_x, _z, _ahead, _m) {
    return false;
  }
  /** 自分の技の力です。@param {number} k 倍率 @returns {number} */
  power(k) {
    return k * this.game.st.artPow * this.game.st.power * this.g * this.g;
  }
}

/** 霊: 漂って相手を追う、鬼火の灯です。敵の灯は、体で受けるか、輪で囲むと消えます。 */
export class Okuribi extends Art {
  kind = 'okuribi';
  life = this.own ? 3.2 : 5.2;
  /** 敵の灯が追う速さです。 */
  pace = 8.8;
  /** @param {number} dt 秒 */
  move(dt) {
    const g = this.g,
      T = this.own ? this._prey() : this.to?.dead ? null : this.to || this.game.d,
      sp = (this.own ? 34 : this.pace) * g;
    if (T && this.t > 0.45) {
      this.a += clamp(angDiff(this.a, Math.atan2(T.z - this.z, T.x - this.x)), -1, 1) * (this.own ? 9 : 1.25) * dt;
    }
    this.x += Math.cos(this.a) * sp * dt * Math.min(1, 0.25 + this.t);
    this.z += Math.sin(this.a) * sp * dt * Math.min(1, 0.25 + this.t);
    if (this.own) {
      if (T && Math.hypot(T.x - this.x, T.z - this.z) < (T.r || 1) + 1.6 * g) return this._burst();
    } else {
      const B = this.game.bodyPts;
      for (let i = 6; i < this.game.bodyN; i++) if (Math.hypot(B[i * 2] - this.x, B[i * 2 + 1] - this.z) < 1.9 * g) return this._burst();
    }
    if (this.t > this.life) this._burst();
  }
  /** ほかの龍に当たった灯は、弾けて消えます。 */
  struck() {
    this._burst();
  }
  /** 近くの敵、なければ物を探します。@returns {{x:number,z:number,r:number}|null} 狙う相手 */
  _prey() {
    const t = this.tg;
    if (t && (t.hp === undefined || t.hp > 0) && !t.st && !t.dead) return t;
    const G = this.game;
    let best = G.nearLord(1e9, this.x, this.z),
      q = best ? Math.hypot(best.x - this.x, best.z - this.z) * 0.8 : 60 * this.g;
    for (const e of G.foes.list) {
      const w = Math.hypot(e.x - this.x, e.z - this.z);
      if (w < q && e.hp > 0 && !e.weak) {
        q = w;
        best = e;
      }
    }
    if (!best) best = G.cluster(5 * this.g, 34 * this.g, 6);
    this.tg = best;
    return best;
  }
  /** 弾けて消えます。自分の灯は、まわりを喰います。 */
  _burst() {
    this.done = true;
    if (this.own) this.game.blast(this.x, this.z, (4.4 + this.lv * 0.6) * this.g, this.power(1.4), 'art', 0.05);
    this.game.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x: this.x, z: this.z, r: 4.4 * this.g });
  }
  /** @returns {boolean} 灯に触れる場所なら真 */
  danger(x, z, ahead, m) {
    const s = this.pace * this.g * ahead;
    return this.t > 0.6 && Math.hypot(this.x + Math.cos(this.a) * s - x, this.z + Math.sin(this.a) * s - z) < 1.05 * this.g + m;
  }
}

/** 水: まっすぐ進む大波です。敵の波は当たっても終わりませんが、押し流されます。 */
export class Oshio extends Art {
  kind = 'oshio';
  warn = this.own ? 0.15 : 0.9;
  wide = this.wide || 30 * this.g;
  speed = 36 * this.g;
  dur = this.own ? 1.7 : 2.6;
  tick = 0;
  /** 波の先端が進んだ距離です。@returns {number} */
  get front() {
    return Math.max(0, this.t - this.warn) * this.speed;
  }
  /** 弓なりの波のどこにいるかを調べます。@param {number} x 位置X @param {number} z 位置Z @returns {{u:number,v:number}} 波頭からの前後の距離と、中心からの左右の距離 */
  at(x, z) {
    const c = Math.cos(this.a),
      s = Math.sin(this.a),
      v = -(x - this.x) * s + (z - this.z) * c;
    return { u: (x - this.x) * c + (z - this.z) * s - this.front + (v * v) / (this.wide * 3), v };
  }
  /** 波を進め、押し流します。@param {number} dt 秒 */
  move(dt) {
    const G = this.game,
      g = this.g;
    if (this.t > this.warn + this.dur) this.done = true;
    if (this.t < this.warn) return;
    const inside = (x, z, r = 0) => {
      const q = this.at(x, z);
      return Math.abs(q.v) < this.wide + r && Math.abs(q.u + 1.5 * g) < 3.6 * g + r;
    };
    if (!this.own) {
      if (inside(G.d.x, G.d.z) && !G.d.dashing) G.arts.push(Math.cos(this.a) * 30 * g, Math.sin(this.a) * 30 * g);
      return;
    }
    for (const e of G.foes.list)
      if (inside(e.x, e.z, e.r)) {
        e.x += Math.cos(this.a) * this.speed * dt;
        e.z += Math.sin(this.a) * this.speed * dt;
      }
    G.bullets = G.bullets.filter((b) => {
      const hit = inside(b.x, b.z, g);
      if (hit) G.emit('ice', { x: b.x, z: b.z });
      return !hit;
    });
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick = 0.09;
    G.strike(inside, this.power(0.62), 'art', this.x, this.z, 0.02, this.front + this.wide + 6 * g);
  }
}

/** 星: 星が1つずつ灯り、線で結ばれます。最後の線がつながると、内側が消えます。 */
export class Seiza extends Art {
  kind = 'seiza';
  warn = this.own ? 0.95 : 1.75;
  poly = this.pts || this._stars();
  /** ゆがんだ星形の頂点を決めます。@returns {number[]} 頂点の並び */
  _stars() {
    const n = this.n || 6,
      out = [],
      R = this.R || 13 * this.g,
      a0 = this.game.rng.range(0, 6.283);
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + this.game.rng.range(-0.22, 0.22)) / n) * 6.283,
        r = R * this.game.rng.range(0.78, 1.12);
      out.push(this.x + Math.cos(a) * r, this.z + Math.sin(a) * r);
    }
    return out;
  }
  /** 結び終えたら、内側を喰います。 */
  move() {
    if (this.t < this.warn) return;
    this.done = true;
    const { x, z } = this;
    this.game.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x, z, r: this.R || 12 * this.g, poly: this.poly, soft: !!this.sub });
    if (this.own) this.game.devour(this.poly, 1, this.power(1.3), 'art');
    else this.smite((x, z) => inPoly(x, z, this.poly));
  }
  /** @returns {boolean} 結び終える直前の、内側なら真 */
  danger(x, z, ahead) {
    // 当たりは、つながった瞬間に move で1度だけ調べます。ここは、逃げる判断のための予測です
    return ahead > 0 && this.t + ahead >= this.warn - 0.05 && inPoly(x, z, this.poly);
  }
}

/** 炎: 地面が赤く光ったあと、火柱が噴き上がります。1本ずつが独立しています。 */
export class Koen extends Art {
  kind = 'koen';
  r = this.r || (this.own ? 4.4 + this.lv * 0.4 : 4.2) * this.g;
  burn = 0.5;
  /** 自分の技のときの、物への力と、主への傷です。 */
  force = this.force || 1.4;
  bite = 0.06;
  /** 火を噴き、自分の火柱なら、まわりを喰います。 */
  move() {
    if (this.t >= this.warn && !this.lit) {
      this.lit = true;
      if (this.own) this.game.blast(this.x, this.z, this.r, this.power(this.force), 'art', this.bite);
      this.game.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x: this.x, z: this.z, r: this.r, soft: this.n > 0 });
    }
    this.done = this.t > this.warn + this.burn;
  }
  /** @returns {boolean} 火柱の中なら真 */
  danger(x, z, ahead, m) {
    const t = this.t + ahead - this.warn;
    return t > 0 && t < this.burn * 0.6 && Math.hypot(x - this.x, z - this.z) < this.r * 0.92 + m * 0.6;
  }
}

/**
 * 雷: 印が光ったあと、極太の雷が落ちます。狭い代わりに、物への力も、主への傷も深い技です。
 * (px, pz) は、ひとつ前に落ちた場所です。敵の雷は、そこから地を走ってつながります。
 */
export class Ikazuchi extends Koen {
  kind = 'ikazuchi';
  burn = 0.3;
  /** 落ちた所の弾を、消すかどうかです。スペースの技だけが消します。 */
  sweep = !!this.sweep;
  bite = 0.16;
  /** 雷を落とします。 */
  move() {
    if (this.sweep && !this.lit && this.t >= this.warn) this.game.sweep((x, z) => Math.hypot(x - this.x, z - this.z) < this.r * 1.3);
    super.move();
  }
}

/** 闇: 黒い日が引き寄せ、最後につぶれます。つぶれる前に、離れれば助かります。 */
export class Shoku extends Art {
  kind = 'shoku';
  warn = 0.7;
  dur = this.own ? 1.9 : 2.8;
  r = this.r || (this.own ? 9 + this.lv * 1.5 : 7) * this.g;
  reach = this.reach || (this.own ? 30 : 34) * this.g;
  /** つぶれるまでの割合です。@returns {number} 0〜1 */
  get k() {
    return clamp((this.t - this.warn) / this.dur, 0, 1);
  }
  /** 引き寄せ、時間がきたらつぶれます。@param {number} dt 秒 */
  move(dt) {
    const G = this.game,
      g = this.g;
    if (this.t < this.warn) return;
    /** 黒い日への向きと、引く強さを求めます。 */
    const pull = (x, z, f) => {
      const a = this.x - x,
        b = this.z - z,
        q = Math.hypot(a, b) || 1,
        w = f * clamp(1.15 - q / this.reach, 0, 1) * g;
      return [(a / q) * w, (b / q) * w, q];
    };
    if (this.own) {
      for (const e of G.foes.list) {
        const [a, b, q] = pull(e.x, e.z, 30);
        if (q > g) {
          e.x += a * dt;
          e.z += b * dt;
        }
      }
      G.bullets = G.bullets.filter((b) => {
        const [x, z, q] = pull(b.x, b.z, 60);
        b.vx += x * dt * 2;
        b.vz += z * dt * 2;
        return q > 2.5 * g;
      });
    } else {
      const [a, b] = pull(G.d.x, G.d.z, 15);
      G.arts.push(a, b);
    }
    if (this.k < 1) return;
    this.done = true;
    G.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x: this.x, z: this.z, r: this.r });
    if (this.own) G.blast(this.x, this.z, this.r, this.power(2), 'art', 0.15);
    else this.smite((x, z) => Math.hypot(x - this.x, z - this.z) < this.r);
  }
  /** @returns {boolean} つぶれる直前の、近くなら真 */
  danger(x, z, ahead) {
    return ahead > 0 && this.t + ahead > this.warn + this.dur - 0.1 && Math.hypot(x - this.x, z - this.z) < this.r * 1.1;
  }
}

/** 無: 三方の空間が、まるごと消えます。間の三方にいれば、当たりません。 */
export class Mu extends Art {
  kind = 'mu';
  warn = this.own ? 0.8 : 1.7;
  r = this.r || (this.own ? 28 + this.lv * 4 : 62) * this.g;
  half = this.half || (this.own ? 0.62 : 0.46);
  /** その場所が、消える扇の中かを調べます。@param {number} x 位置X @param {number} z 位置Z @returns {boolean} */
  hit(x, z) {
    const a = x - this.x,
      b = z - this.z;
    if (a * a + b * b > this.r * this.r) return false;
    const m = Math.atan2(b, a) - this.a;
    return Math.abs(((((m + 1.0472) % 2.0944) + 2.0944) % 2.0944) - 1.0472) < this.half;
  }
  /** 時間がきたら、扇の中を消します。自分の扇は、頭について動きます。 */
  move() {
    const G = this.game;
    if (this.own) {
      this.x = G.d.x;
      this.z = G.d.z;
    }
    if (this.t < this.warn) return;
    this.done = true;
    G.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x: this.x, z: this.z, r: this.r, a: this.a, half: this.half });
    if (this.own) {
      G.bullets = G.bullets.filter((b) => !this.hit(b.x, b.z));
      G.strike((x, z) => this.hit(x, z), this.power(2), 'art', this.x, this.z, 0.18, this.r);
    } else this.smite((x, z) => this.hit(x, z));
  }
  /** @returns {boolean} 消える直前の、扇の中なら真 */
  danger(x, z, ahead) {
    return ahead > 0 && this.t + ahead >= this.warn - 0.05 && this.hit(x, z);
  }
}

/** 敵の龍から見た、狙う相手への向きです。@param {{x:number,z:number,to:{x:number,z:number}}} src 出す側 @returns {number} */
const toward = (src) => Math.atan2(src.to.z - src.z, src.to.x - src.x);
/** 輪郭のうねりの数です。大きなうねりに、細かいうねりを重ねて、アメーバのように見せます。 */
const WAVES = [2, 3, 5, 7];
/** うねりの深さ(半径に対する割合)です。 */
const DEPTH = [0.17, 0.13, 0.075, 0.045];
/** 輪郭の点の数です。 */
const POINTS = 56;
/** 裂け目の広さ(大きさ1あたり)と、描いた輪に対する倍率・切れるまでの秒数です。 */
const RIFT = {
  own: { min: 10, max: 23, over: 1.5, warn: 0.35 },
  foe: { min: 19, max: 34, over: 1.55, warn: 1.55 },
};

/**
 * 空裂き: 虚空ノ龍が体で輪を描いて回ると、その中心から、アメーバのような形の裂け目がうねりながら広がり、触れた空間を切り離します。
 * うねりは、切れる瞬間に、はじめから決まっている形(poly)へ重なります。
 */
export class Rift extends Art {
  kind = 'saki';
  warn = RIFT[this.own ? 'own' : 'foe'].warn;
  /** うねりの深さ・はじめの位相・動く速さです。描画も、同じ値を使います。 */
  depth = DEPTH.map((v) => v * this.game.rng.range(0.7, 1.25));
  phase = DEPTH.map(() => this.game.rng.range(0, 6.283));
  drift = DEPTH.map(() => this.game.rng.range(1.6, 3.2) * (this.game.rng.next() < 0.5 ? -1 : 1));
  poly = this._edge();
  /** 切れる瞬間の、輪郭の点を決めます。@returns {number[]} 点の並び */
  _edge() {
    const out = [];
    for (let i = 0; i < POINTS; i++) {
      const a = (i / POINTS) * 6.28319,
        q = this.r * (0.8 + WAVES.reduce((s, k, j) => s + this.depth[j] * Math.sin(k * a + this.phase[j]), 0));
      out.push(this.x + Math.cos(a) * q, this.z + Math.sin(a) * q);
    }
    return out;
  }
  /** 広がりきったら、内側を切り離します。 */
  move() {
    if (this.t < this.warn) return;
    this.done = true;
    const { x, z, r, poly } = this;
    this.game.emit('artHit', { id: this.kind, rgb: this.rgb, own: this.own, x, z, r, poly });
    if (this.own) this.game.devour(poly, 1, this.power(1.1), 'art');
    else this.smite((x, z) => inPoly(x, z, poly));
  }
  /** @returns {boolean} 切れる直前の、内側なら真 */
  danger(x, z, ahead) {
    // 当たりは、切れた瞬間に move で1度だけ調べます。ここは、逃げる判断のための予測です
    return ahead > 0 && this.t + ahead >= this.warn - 0.05 && inPoly(x, z, this.poly);
  }
}

/**
 * 技ごとの、出し方です。src は出す側(自分の龍か、敵の龍)で、体の点 body(i) と、敵の龍なら狙う相手 to を持ちます。
 * 戻り値は、出したかどうかです。狙うものがないときは、偽を返して待ちます。
 * src.big は、出す側が界の龍なら真です。界の龍は数と広さを増やし、龍戦のふつうの龍は控えめにします。どちらも、自分の技より大きくします。
 */
export const CAST = {
  /** 体の3か所から、灯を放ちます。 */
  okuribi(F, own, lv, src) {
    const n = own ? 1 + lv : src.big ? 6 : 4;
    for (let i = 0; i < n; i++) {
      const [x, z] = src.body((i + 1) / (n + 1));
      F.add(new Okuribi(F.game, own, lv, { x, z, a: src.dir + (i % 2 ? 1.4 : -1.4), to: src.to }));
    }
    return true;
  },
  /** 自分は近くの敵へ1本ずつ、敵は龍の行く手を中心に、枝分かれする雷を何本も落とします。 */
  ikazuchi(F, own, lv, src) {
    const G = F.game,
      g = own ? G.d.g : G.foeG;
    if (own) {
      const M = F.marks(lv, 44 * g);
      M.forEach((q, i) => F.add(new Ikazuchi(G, own, lv, { ...q, r: (6 + lv * 0.4) * g, warn: 0.4 + i * 0.16, force: 4, n: i })));
      return M.length > 0;
    }
    const T = F.ahead(0.9, src.to),
      arms = src.big ? 4 : 3,
      far = src.big ? 3 : 2,
      a0 = G.rng.range(0, 6.283);
    F.add(new Ikazuchi(G, own, lv, { ...T, r: (src.big ? 7.5 : 6) * g, warn: 1.35, n: 0 }));
    for (let j = 0; j < arms; j++) {
      let { x: px, z: pz } = T;
      for (let i = 1; i <= far; i++) {
        const a = a0 + (j / arms) * 6.283 + (i % 2 ? 0.2 : -0.2),
          s = (5 + i * 9.5) * g,
          x = T.x + Math.cos(a) * s,
          z = T.z + Math.sin(a) * s;
        F.add(new Ikazuchi(G, own, lv, { x, z, px, pz, r: 4.4 * g, warn: 1.35 + i * 0.16, n: i }));
        px = x;
        pz = z;
      }
    }
    return true;
  },
  /** 自分は進む向きへ、敵は龍に向かって、波を送ります。 */
  oshio(F, own, lv, src) {
    const d = F.game.d,
      a = own ? d.dir : toward(src);
    if (own && !F.target(12)) return false;
    F.add(new Oshio(F.game, own, lv, { x: src.x, z: src.z, a, wide: own ? (12 + lv * 2) * d.g : (src.big ? 36 : 28) * F.game.foeG }));
    // 界の龍の波は、二重に寄せます。2つ目は、少し遅れて現れます
    if (src.big) F.add(new Oshio(F.game, own, lv, { x: src.x, z: src.z, a, wide: 26 * F.game.foeG, t: -0.9 }));
    return true;
  },
  /** 自分は獲物の多い所に、敵は龍の行く手に、星を並べます。 */
  seiza(F, own, lv, src) {
    const G = F.game,
      g = own ? G.d.g : G.foeG,
      T = own ? F.target(12) : F.ahead(0.8, src.to);
    if (!T) return false;
    F.add(new Seiza(G, own, lv, { x: T.x, z: T.z, n: own ? 5 : 8, R: (own ? 9 + lv * 1.5 : 14) * g }));
    // 界の龍は、大きな星座のまわりに、小さな星座を3つ従えます。間には、逃げ道が残ります
    if (src.big) {
      const a = G.rng.range(0, 6.283);
      for (let i = 0; i < 3; i++) F.add(new Seiza(G, own, lv, { x: T.x + Math.cos(a + i * 2.0944) * 31 * g, z: T.z + Math.sin(a + i * 2.0944) * 31 * g, n: 5, R: 8.5 * g, t: -0.25 * (i + 1), sub: true }));
    }
    return true;
  },
  /** 自分は進む先へ1列に、敵は龍へ向かって扇形に、火柱を並べます。 */
  koen(F, own, lv, src) {
    const d = F.game.d,
      g = own ? d.g : F.game.foeG,
      a0 = own ? d.dir : toward(src),
      arms = own ? [0] : src.big ? [-1.24, -0.62, 0, 0.62, 1.24] : [-0.62, 0, 0.62],
      n = own ? 4 + lv : src.big ? 8 : 6;
    if (own && !F.target(12)) return false;
    for (const w of arms)
      for (let i = 0; i < n; i++) {
        const s = (own ? 9 + i * 6.5 : 13 + i * 8.2) * g;
        F.add(new Koen(F.game, own, lv, { x: src.x + Math.cos(a0 + w) * s, z: src.z + Math.sin(a0 + w) * s, warn: (own ? 0.25 : 1) + i * (own ? 0.09 : 0.13), n: i, r: (own ? 4 + lv * 0.3 : src.big ? 4.6 : 4.2) * g, force: 2.2 }));
      }
    return true;
  },
  /** 自分は獲物の多い所に、敵は龍の横に、黒い日を置きます。 */
  shoku(F, own, lv, src) {
    const d = F.game.d,
      g = own ? d.g : F.game.foeG;
    let T = own ? F.target(10) : null;
    if (own && !T) return false;
    if (!own) {
      const q = src.to,
        a = q.dir + (F.game.rng.next() < 0.5 ? 1 : -1) * F.game.rng.range(0.6, 1.3),
        s = (src.big ? 22 : 18) * F.game.foeG;
      T = { x: q.x + Math.cos(a) * s, z: q.z + Math.sin(a) * s };
    }
    return F.add(new Shoku(F.game, own, lv, { x: T.x, z: T.z, r: (own ? 6.5 + lv : src.big ? 11.5 : 8.5) * g, reach: (own ? 22 + lv * 2 : src.big ? 44 : 34) * g }));
  },
  /** 自分は頭を、敵は敵の頭を中心に、三方の扇を広げます。 */
  mu(F, own, lv, src) {
    const d = F.game.d;
    if (own && !F.target(20) && !F.game.bullets.length) return false;
    const a = own ? d.dir : toward(src) + F.game.rng.range(-0.35, 0.35);
    F.add(new Mu(F.game, own, lv, { x: src.x, z: src.z, a, r: own ? (22 + lv * 3) * d.g : (src.big ? 74 : 56) * F.game.foeG, half: own ? 0.5 : 0.46 }));
    // 界の龍は、続けて、残った三方も消します。1度目に消えた向きへ動けば、助かります
    if (src.big) F.add(new Mu(F.game, own, lv, { x: src.x, z: src.z, a: a + 1.0472, r: 74 * F.game.foeG, half: 0.46, t: -1.75 }));
    return true;
  },
  /** 描いた輪(中心 x・z と半径 r)の大きさに合わせて、裂け目を開きます。 */
  saki(F, own, lv, src) {
    const R = RIFT[own ? 'own' : 'foe'],
      g = own ? F.game.d.g : F.game.foeG;
    return F.add(new Rift(F.game, own, lv, { x: src.x, z: src.z, r: clamp((src.r || 0) * R.over, R.min * g, R.max * g) * (1 + (lv - 1) * 0.12) }));
  },
};

/** 場に出ている技と、手に入れた技の待ち時間を、まとめて受け持つクラスです。 */
export class ArtField {
  /** @param {import('./Game.js').Game} game ゲーム @param {Record<string,number>} [owned] はじめから持っている技と段階 */
  constructor(game, owned = {}) {
    this.game = game;
    this.list = [];
    this.owned = {};
    this.cd = {};
    /** 決まった時間だけ借りている技です(龍戦で、ボスを倒したときの力)。 */
    this.lent = new Set();
    /** 夢幻大蛇の頭から継ぎ、囲んだときに出る技です。値は、もとから持っていて、時間でも自動で出るかどうかです。@type {Map<string,boolean>} */
    this.heirs = new Map();
    this.px = 0;
    this.pz = 0;
    for (const k in owned) if (DRAGON_ARTS[k]) this.owned[k] = clamp(Math.floor(owned[k]), 1, ART_MAX);
    for (const k in this.owned) this._wait(k, 0.5);
  }
  /** 技を場に出します。自分の技は、敵の技と間違えないように、自分の龍の色で光らせます。敵の技には、出した龍(by)と、時間の進み方(tempo。範囲の広いボスの技ほど、ゆっくり進みます)を残します。@param {Art} a 技 @returns {true} */
  add(a) {
    if (a.own && !a.rgb) a.rgb = this.game.look.glow.map((v) => v * 1.15);
    if (!a.own) {
      a.by = this.game.actor;
      a.tempo = 1 / this.game.lag;
    }
    this.list.push(a);
    return true;
  }
  /** 次に出すまでの時間を決めます。@param {string} k 技 @param {number} [m] 倍率 */
  _wait(k, m = 1) {
    this.cd[k] = DRAGON_ARTS[k].every * PACE[this.owned[k]] * this.game.st.artPace * m;
  }
  /** 倒した龍の技を手に入れます。2度目からは、間隔が短くなり、広がります。@param {string} k 技 @returns {number} 段階 */
  learn(k) {
    this.owned[k] = Math.min(ART_MAX, (this.owned[k] || 0) + 1);
    this._wait(k, 0.5);
    return this.owned[k];
  }
  /** 夢幻大蛇の頭の技を継ぎます。継いだ技は、囲んだときに、輪の中心から出ます。@param {string} k 技 @returns {number} 段階 */
  inherit(k) {
    if (!this.heirs.has(k)) this.heirs.set(k, !!this.owned[k] && !DRAGON_ARTS[k].ring);
    return this.learn(k);
  }
  /** 持っている技を、すべて手放します。 */
  forget() {
    this.owned = {};
    this.cd = {};
    this.heirs.clear();
  }
  /** 技を借ります。すぐに使えます。もとから持っている技は、そのままです。@param {string} k 技 */
  lend(k) {
    if (this.owned[k]) return;
    this.lent.add(k);
    this.owned[k] = 1;
    this.cd[k] = 0.5;
  }
  /** 借りた技を返します。@param {string} k 技 */
  drop(k) {
    if (!this.lent.delete(k)) return;
    delete this.owned[k];
    delete this.cd[k];
  }
  /** 頭を押す力を加えます。1ステップの間だけ効きます。@param {number} x X方向 @param {number} z Z方向 */
  push(x, z) {
    this.px += x;
    this.pz += z;
  }
  /** たまった押す力を取り出し、空にします。@returns {{x:number,z:number}} */
  drain() {
    const p = { x: this.px, z: this.pz };
    this.px = this.pz = 0;
    return p;
  }
  /** t 秒後に、相手の頭が着く場所です。@param {number} t 秒 @param {{x:number,z:number,dir:number,speed:number}} [d] 相手。ないときは、自分の龍です @returns {{x:number,z:number}} */
  ahead(t, d = this.game.d) {
    const s = d.speed * t,
      x = d.x + Math.cos(d.dir) * s,
      z = d.z + Math.sin(d.dir) * s,
      k = Math.min(1, this.game.stage.arena / (Math.hypot(x, z) || 1));
    return { x: x * k, z: z * k };
  }
  /** 自分の技が狙う場所です。主がいれば主、いなければ物の多い所を選びます。@param {number} r 広さ @returns {{x:number,z:number}|null} */
  target(r) {
    const G = this.game,
      g = G.d.g,
      B = G.nearLord(60 * g);
    if (B) {
      // 動きを読み、少し先を狙います
      const v = (B.serpent ? B.def.speed * (B.tired ? 0.16 : 1) : 0) * g * 0.5;
      return { x: B.x + Math.cos(B.dir || 0) * v, z: B.z + Math.sin(B.dir || 0) * v };
    }
    return G.cluster(r * g, 42 * g, 10);
  }
  /**
   * 雷を落とす相手を、近い順に選びます。主、敵、物の多い所の順に探し、同じ所には重ねません。
   * @param {number} n 数 @param {number} R 探す広さ @returns {Array<{x:number,z:number}>} 落とす場所
   */
  marks(n, R) {
    const G = this.game,
      { x, z, g } = G.d,
      near = (e) => Math.hypot(e.x - x, e.z - z),
      out = [],
      take = (e) => {
        if (out.length < n && e && !out.some((q) => Math.hypot(q.x - e.x, q.z - e.z) < 8 * g)) out.push({ x: e.x, z: e.z });
      };
    for (const e of [...G.lords, ...G.foes.list.filter((f) => f.hp > 0 && !f.weak).sort((a, b) => near(a) - near(b))]) if (near(e) < R) take(e);
    // 足りない分は、物の多い所を、向きを変えながら探します
    for (let i = 0; i < 14 && out.length < n; i++) take(G.cluster(5 * g, R, 6));
    return out;
  }
  /** 敵の龍の技を出します。@param {string} k 技 @param {import('./Rival.js').Rival} B 敵の龍 @param {{x:number,z:number,r:number}} [at] 出す場所。省くと、頭から出します */
  foe(k, B, at) {
    const n = B.pts.length / 2,
      src = { x: B.x, z: B.z, dir: B.dir, to: B.tgt || this.game.d, big: this.game.boss === B || !!B.def.lord, body: (u) => [B.pts[Math.floor(u * (n - 1)) * 2], B.pts[Math.floor(u * (n - 1)) * 2 + 1]], ...at };
    CAST[k](this, false, B.def.artLv || 1, src);
    this.game.emit('art', { id: k, own: false, big: src.big, x: B.x, z: B.z, B });
  }
  /** 手に入れた技の時間を進め、たまったものから自動で出します。@param {number} dt 秒 */
  _own(dt) {
    const G = this.game,
      d = G.d;
    if (G.phase === 'intro') return;
    // ボスを倒した力がある間は、早く出ます
    dt *= G.melee?.quick ?? 1;
    for (const k in this.owned) {
      if ((this.cd[k] -= dt) > 0 || DRAGON_ARTS[k].ring || this.heirs.get(k) === false) continue;
      if (CAST[k](this, true, this.owned[k], this._me(d.x, d.z))) {
        this._wait(k);
        G.emit('art', { id: k, own: true, x: d.x, z: d.z });
      } else this.cd[k] = 0.4;
    }
  }
  /** 自分の龍を、技を出す側として表します。@param {number} x 出す場所X @param {number} z 出す場所Z @param {number} [r] 輪の半径 @returns {object} */
  _me(x, z, r = 0) {
    const G = this.game,
      B = G.bodyPts,
      at = (u) => Math.floor(u * (G.bodyN - 1)) * 2;
    return { x, z, r, dir: G.d.dir, body: (u) => [B[at(u)], B[at(u) + 1]] };
  }
  /** 自分の体で囲んだときに、囲んだ跡から出る技(ring)と、継いだ技を出します。一度に出す数には、上限があります。@param {{cx:number,cz:number,rad:number}} r 囲んだ結果 */
  looped(r) {
    Object.keys(this.owned)
      .filter((k) => (DRAGON_ARTS[k].ring || this.heirs.has(k)) && this.cd[k] <= 0)
      .sort((a, b) => this.cd[a] - this.cd[b])
      .slice(0, VOLLEY)
      .forEach((k) => this.tear(k, r.cx, r.cz, r.rad));
  }
  /** 自分の龍の、輪から出る技を出します。@param {string} k 技 @param {number} x 中心X @param {number} z 中心Z @param {number} r 輪の半径 */
  tear(k, x, z, r) {
    if (!CAST[k](this, true, this.owned[k] || 1, this._me(x, z, r))) return;
    if (this.owned[k]) this._wait(k);
    this.game.emit('art', { id: k, own: true, x, z });
  }
  /** 場の技を進めます。@param {number} dt 秒 */
  update(dt) {
    this._own(dt);
    for (const a of this.list) {
      a.update(dt * (a.tempo || 1));
      if (this.game.over) return;
    }
    this.list = this.list.filter((a) => !a.done);
  }
  /** 敵の技のうち、t 秒後にその場所が危ないものがあるかを調べます。@param {number} x 位置X @param {number} z 位置Z @param {number} t 秒 @param {number} m 頭の半径 @returns {boolean} */
  danger(x, z, t, m) {
    return this.list.some((a) => !a.own && a.danger(x, z, t * (a.tempo || 1), m));
  }
  /** 囲まれた、敵の灯を消します。@param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @returns {number} 消した数 */
  devour(inside) {
    let n = 0;
    for (const a of this.list)
      if (!a.own && a.kind === 'okuribi' && inside(a.x, a.z)) {
        a._burst();
        n++;
      }
    if (n) this.list = this.list.filter((a) => !a.done);
    return n;
  }
  /** 敵の技だけ、またはすべてを片づけます。@param {boolean} [all] すべて消すなら真 */
  clear(all) {
    this.list = all ? [] : this.list.filter((a) => a.own);
  }
}
