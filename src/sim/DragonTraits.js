import { GOOD } from './Foes.js';
import { polyArea } from './math.js';
import { LAST } from './stages.js';
import { Art, Ikazuchi, Koen, Seiza, Shoku } from './DragonArts.js';
import { Spinner } from './Spinner.js';

/** 迎え火: 輪のふちに並んでともり、少しおいて弾ける灯です。 */
class Mukaebi extends Art {
  kind = 'okuribi';
  /** 時間がきたら弾け、まわりを喰います。 */
  move() {
    if (this.t < this.wait) return;
    this.done = true;
    this.game.blast(this.x, this.z, 5.6 * this.g, this.power(1.5), 'art', 0.03);
    this.game.emit('artHit', { id: 'okuribi', rgb: this.rgb, own: true, x: this.x, z: this.z, r: 5.6 * this.g, soft: this.n > 0 });
  }
}

/**
 * 外へ広がる波です。弾を消し、敵を押し流し、触れた物を喰います。満ち潮・波紋と、金龍の咆哮が使います。
 * 初期値の reach は広がる幅、fast は広がる速さ、force は触れた物への力です。
 */
export class Michishio extends Art {
  kind = 'michi';
  r = this.r0;
  max = this.r0 + (this.reach || 12) * this.g;
  tick = 0;
  /** 波を広げます。@param {number} dt 秒 */
  move(dt) {
    const G = this.game,
      w = 2.4 * this.g;
    this.r += (this.fast || 30) * this.g * dt;
    this.done = this.r > this.max;
    const on = (x, z, s = 0) => Math.abs(Math.hypot(x - this.x, z - this.z) - this.r) < w + s;
    for (const e of G.foes.list)
      if (on(e.x, e.z, e.r)) {
        const q = Math.hypot(e.x - this.x, e.z - this.z) || 1;
        e.x += ((e.x - this.x) / q) * 34 * this.g * dt;
        e.z += ((e.z - this.z) / q) * 34 * this.g * dt;
      }
    G.bullets = G.bullets.filter((b) => {
      const hit = on(b.x, b.z, this.g);
      if (hit) G.emit('ice', { x: b.x, z: b.z });
      return !hit;
    });
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.08;
    G.strike(on, this.power(this.force || 0.5), 'art', this.x, this.z, 0.01, this.r + w);
  }
}

/** 無: 刻止めが解けた瞬間に、囲んだ所の世界が欠けて消える跡です。力は輪のほうが持つため、ここでは見た目の時間だけを進めます。 */
export class Null extends Art {
  kind = 'null';
  dur = 1.15;
  /** 時間を進めます。 */
  move() {
    this.done = this.t > this.dur;
  }
}

/** 風の刃: 輪の跡から外へ飛び、通った所を切り裂く三日月です。 */
class Kaze extends Art {
  kind = 'gust';
  dur = 0.6;
  tick = 0;
  way = [this.x, this.z];
  /** 外へ飛びながら、まわりを切り裂きます。@param {number} dt 秒 */
  move(dt) {
    const v = 52 * this.g * dt;
    this.x += Math.cos(this.a) * v;
    this.z += Math.sin(this.a) * v;
    this.way.push(this.x, this.z);
    if (this.way.length > 24) this.way.splice(0, 2);
    this.done = this.t > this.dur;
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.06;
    this.game.blast(this.x, this.z, 3.6 * this.g, this.power(0.7), 'art', 0.02);
  }
}

/** 三つ星が結ばれるまで、輪の跡に残る星です。 */
class Hoshi extends Art {
  kind = 'hoshi';
}

/**
 * 選んだ龍だけが持つ、固有の力です。何もしない形を、ここで決めます。
 * 龍ごとのクラスは、必要な場面だけを書きかえます。
 */
class Trait {
  /** 番人と界の龍に与える傷の倍率です。 */
  bite = 1;
  /** 体の大きさと、長さの倍率です。 */
  size = 1;
  long = 1;
  /** 世界が満ちるのに要る量の倍率です。体の小さい龍は、少ない量で満ちます。 */
  belly = 1;
  /** 倒れる一撃から、1度だけ生き残るかどうかです(LastStand.js)。 */
  defies = false;
  /** @param {import('./Game.js').Game} game ゲーム */
  constructor(game) {
    this.game = game;
  }
  /** たまり具合です。画面の目盛りに使います。@returns {number|null} 0〜1。目盛りのない力は null */
  get meter() {
    return null;
  }
  /** 力が出たことを知らせます。@param {number} x 位置X @param {number} z 位置Z */
  tell(x, z) {
    this.game.emit('trait', { id: this.game.traitId, x, z });
  }
  /** 技を1つ出します。色は、選んだ龍の色になります。@param {typeof Art} Kind 技のクラス @param {number} lv 段階 @param {object} o 初期値 @returns {Art} 出した技 */
  art(Kind, lv, o) {
    const G = this.game,
      a = new Kind(G, true, lv, o);
    G.arts.add(a);
    return a;
  }
  /** 世界が変わったときに呼ばれます。 */
  stage() {}
  /** 輪を閉じるときの、力の倍率を返します。@returns {number} */
  power() {
    return 1;
  }
  /** 輪を閉じたあとに呼ばれます。@param {{n:number,cx:number,cz:number,rad:number}} _r 結果 @param {number[]} _poly 輪の形 @param {boolean} _hit 連が伸びたか */
  loop(_r, _poly, _hit) {}
  /** 毎回の更新です。@param {number} _dt 秒 */
  step(_dt) {}
  /** 体で玉を受けたときに呼ばれます。@param {{x:number,z:number,vx:number,vz:number}} _b 玉 */
  block(_b) {}
  /** 小さな敵を喰ったときに呼ばれます。@param {object} _e 敵 */
  kill(_e) {}
  /** 物を喰ったときに呼ばれます。@param {object} _o 物 */
  broke(_o) {}
  /** 量を得たときに呼ばれます。@param {number} _m 量 */
  fed(_m) {}
  /** 「夢幻」が、この力を借りて使うときの動きです。条件を待たずに、その場で1度だけ力を出します。@param {number} _k 大きさの倍率 */
  dream(_k) {}
  /** 獲物の多い所です。なければ、頭の少し先を返します。@param {number} r 範囲の半径 @returns {{x:number,z:number}} 場所 */
  prey(r) {
    const { d } = this.game;
    return this.game.cluster(r, 40 * d.might) || { x: d.x + Math.cos(d.dir) * r, z: d.z + Math.sin(d.dir) * r };
  }
  /** 円の形の頂点を並べます。@param {number} x 中心X @param {number} z 中心Z @param {number} r 半径 @param {number} [n] 頂点の数 @returns {number[]} 頂点の並び */
  disc(x, z, r, n = 28) {
    return Array.from({ length: n * 2 }, (_, i) => (i % 2 ? z + Math.sin(((i >> 1) / n) * 6.283) * r : x + Math.cos(((i >> 1) / n) * 6.283) * r));
  }
}

/** 金環: 輪を3つ閉じるごとに、大きな金の輪が、もう一度喰います。 */
class Kinkan extends Trait {
  n = 0;
  /** @returns {number} 0〜1 */
  get meter() {
    return this.n / 3;
  }
  /** 3つ目の輪を、広げて響かせます。 */
  loop(r, poly, hit) {
    if (!hit || ++this.n < 3) return;
    this.n = 0;
    const G = this.game;
    G.pend.push({ t: 0.4, poly, k: 1.95, power: 1.7 * G.st.power * G.d.might * G.d.might, src: 'echo' });
    this.tell(r.cx, r.cz);
  }
  /** 頭のまわりに、大きな金の輪を閉じます。 */
  dream(k) {
    const { d, st, pend } = this.game;
    pend.push({ t: 0.15, poly: this.disc(d.x, d.z, 15 * d.might * k), k: 1, power: 1.7 * st.power * d.might * d.might, src: 'echo' });
  }
}

/** 疾風環: 輪を閉じると、6つの風の刃が外へ飛びます。加速しながら閉じた輪は、力が2倍になり、息が満ちます。 */
class Hayate extends Trait {
  /** @returns {number} 加速中なら2 */
  power() {
    this.on = this.game.d.dashing;
    return this.on ? 2 : 1;
  }
  /** 輪から外へ、風の刃を飛ばします。加速して閉じた輪なら、息も満たします。 */
  loop(r, _poly, hit) {
    if (!hit) return;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + r.rad;
      this.art(Kaze, 1, { x: r.cx + Math.cos(a) * r.rad * 0.7, z: r.cz + Math.sin(a) * r.rad * 0.7, a });
    }
    if (!this.on) return;
    this.game.d.stamina = 1;
    this.tell(r.cx, r.cz);
  }
  /** 頭のまわりから、6つの風の刃を飛ばします。 */
  dream(k) {
    const { d } = this.game;
    for (let i = 0; i < 6; i++) {
      const a = d.dir + (i / 6) * 6.283;
      this.art(Kaze, 1, { x: d.x + Math.cos(a) * 3 * d.might, z: d.z + Math.sin(a) * 3 * d.might, a, g: d.might * k });
    }
  }
}

/** 氷鱗: 体に近づいた敵が凍り、体で受けた玉は氷の槍になって飛びます。凍った敵を囲むと砕け、まわりの敵も凍ります。 */
class Hyorin extends Trait {
  /** 体のそばの敵を凍らせます。同じ敵は、しばらく凍りません。@param {number} dt 秒 */
  step(dt) {
    for (const e of this.game.foes.list) {
      e.thaw = Math.max(0, (e.thaw || 0) - dt);
      if (!e.near || e.thaw || e.ice > 0 || GOOD.has(e.kind)) continue;
      e.ice = 1.8;
      e.thaw = 5;
      this.game.emit('frozen', { x: e.x, z: e.z, r: e.r });
    }
  }
  /** 玉を氷の槍に変えて、飛ばします。 */
  block(b) {
    this.game.bolts.push({ x: b.x, z: b.z, a: Math.atan2(-b.vz, -b.vx), t: 0, p: 2.6, ice: true });
  }
  /** 凍った敵を砕き、まわりの敵を凍らせ、物を壊します。 */
  kill(e) {
    if (!(e.ice > 0)) return;
    const G = this.game,
      g = G.d.might,
      r = 11 * g;
    for (const q of G.foes.list) if (Math.hypot(q.x - e.x, q.z - e.z) < r && !GOOD.has(q.kind)) q.ice = Math.max(q.ice || 0, 2.4);
    G.pend.push({ t: 0.08, fn: () => G.blast(e.x, e.z, 7 * g, 1.1 * G.st.artPow * G.st.power * g * g, 'art', 0.03) });
    G.emit('shatter', { x: e.x, z: e.z, r: 7 * g });
  }
  /** まわりの敵を凍らせ、氷の槍を8方へ飛ばします。 */
  dream(k) {
    const G = this.game,
      { x, z, g, dir } = G.d;
    for (const e of G.foes.list) {
      if (GOOD.has(e.kind) || Math.hypot(e.x - x, e.z - z) > 20 * g * k) continue;
      e.ice = Math.max(e.ice || 0, 2.4);
      G.emit('frozen', { x: e.x, z: e.z, r: e.r });
    }
    for (let i = 0; i < 8; i++) this.game.bolts.push({ x, z, a: dir + (i / 8) * 6.283, t: 0, p: 2.6 * k, ice: true });
    G.pend.push({ t: 0.08, fn: () => G.blast(x, z, 9 * g * k, 1.1 * G.st.artPow * G.st.power * g * g, 'art', 0.03) });
    G.emit('shatter', { x, z, r: 9 * g * k });
  }
}

/** 破顎: 番人と界の龍に、1.5倍の傷を与えます。大きな物を砕くと、破片が飛んで、まわりも砕きます。 */
class Hagaku extends Trait {
  bite = 1.5;
  /** 待っている破片の数です。連なりすぎないように、上限を設けます。 */
  shards = 0;
  /** 破片を飛ばします。@param {object} o 喰った物 */
  broke(o) {
    if (o.tier < 3 || this.shards > 5) return;
    const G = this.game,
      r = Math.min(9 * G.d.might, 3 * G.d.might + o.r * G.dwarf);
    this.shards++;
    G.pend.push({
      t: 0.14,
      fn: () => {
        this.shards--;
        G.emit('shards', { x: o.x, z: o.z, r, soft: this.shards > 2 });
        G.blast(o.x, o.z, r, 0.45 * G.st.artPow * G.st.power * G.d.might * G.d.might, 'art', 0.05);
      },
    });
  }
  /** 世界が変わると、待っている破片も消えます。 */
  stage() {
    this.shards = 0;
  }
  /** 獲物の多い所を、続けて3度砕きます。 */
  dream(k) {
    const G = this.game,
      r = 8 * G.d.might * k;
    for (let i = 0; i < 3; i++)
      G.pend.push({
        t: 0.1 + i * 0.16,
        fn: () => {
          const { x, z } = this.prey(r);
          G.emit('shards', { x, z, r, soft: i > 0 });
          G.blast(x, z, r, 1.1 * G.st.artPow * G.st.power * G.d.might * G.d.might, 'art', 0.05);
        },
      });
  }
}

/** 影連れ: 影の龍がそばを泳ぎ、輪を閉じるたびに、獲物の多い所で、影も一緒に輪を閉じます。 */
class Kagezure extends Trait {
  /** 影の輪を、少し遅れて閉じます。 */
  loop(r, _poly, hit) {
    const g = this.game.d.might;
    if (hit) this._close(Math.min(13 * g, Math.max(8 * g, r.rad)));
  }
  /** 獲物の多い所で、影の輪を閉じます。@param {number} R 輪の半径 */
  _close(R) {
    const G = this.game,
      g = G.d.might,
      c = G.cluster(R, 44 * g);
    if (!c) return;
    G.emit('shadow', { x: c.x, z: c.z, r: R });
    G.pend.push({
      t: 0.45,
      fn: () => {
        G.devour(this.disc(c.x, c.z, R), 1, 1.1 * G.st.power * g * g, 'shadow');
        // 「夢幻」が借りたときは、「夢幻」の側が知らせます
        if (G.trait === this) this.tell(c.x, c.z);
      },
    });
  }
  /** 獲物の多い所で、影が輪を閉じます。 */
  dream(k) {
    this._close(12 * this.game.d.might * k);
  }
}

/** 迎え火: 輪を閉じると、ふちに灯がともり、外側まで喰います。 */
class MukaebiTrait extends Trait {
  /** 輪のふちに、8つの灯を並べます。 */
  loop(r, poly, hit) {
    if (!hit) return;
    const G = this.game,
      m = poly.length / 2;
    for (let i = 0; i < 8; i++) {
      const j = Math.floor((i / 8) * m) * 2;
      this.art(Mukaebi, 1, { x: r.cx + (poly[j] - r.cx) * 1.25, z: r.cz + (poly[j + 1] - r.cz) * 1.25, wait: 0.55 + i * 0.07, n: i });
    }
  }
  /** 頭のまわりに、8つの灯を並べます。 */
  dream(k) {
    const { d } = this.game,
      p = this.disc(d.x, d.z, 11 * d.might * k, 8);
    for (let i = 0; i < 8; i++) this.art(Mukaebi, 1, { x: p[i * 2], z: p[i * 2 + 1], wait: 0.4 + i * 0.07, n: i, g: d.might * k });
  }
}

/** 帯電: 加速している間に雷をため、加速を終えた瞬間に、頭のまわりへ落とします。 */
class Taiden extends Trait {
  /** 満ちるまでの秒数です。 */
  full = 1.5;
  t = 0;
  /** @returns {number} たまった雷の割合 */
  get meter() {
    return this.t / this.full;
  }
  /** 加速の間はため、終わったら落とします。@param {number} dt 秒 */
  step(dt) {
    const d = this.game.d;
    if (d.dashing) {
      this.t = Math.min(this.full, this.t + dt);
      return;
    }
    const k = this.meter;
    this.t = 0;
    // 短く押しただけでは、落ちません
    if (k < 0.25) return;
    this.art(Ikazuchi, 1, { x: d.x, z: d.z, r: (5 + 5 * k) * d.might, warn: 0.12, force: 1.5 + 2.2 * k, n: 0 });
    this.tell(d.x, d.z);
  }
  /** 頭のまわりへ、満ちた雷を落とします。 */
  dream(k) {
    const { d } = this.game;
    this.art(Ikazuchi, 1, { x: d.x, z: d.z, r: 11 * d.might * k, warn: 0.12, force: 3.7, n: 0 });
  }
}

/** 満ち潮: 輪を閉じるたび、波が外へ広がります。 */
class MichishioTrait extends Trait {
  /** 輪のふちから、波を出します。 */
  loop(r, _poly, hit) {
    if (hit) this.art(Michishio, 1, { x: r.cx, z: r.cz, r0: r.rad * 0.8, reach: 10, force: 0.42 });
  }
  /** 頭のまわりから、波を出します。 */
  dream(k) {
    const { d } = this.game;
    this.art(Michishio, 1, { x: d.x, z: d.z, r0: 4 * d.might, reach: 20, force: 0.5, g: d.might * k });
  }
}

/** 三つ星: 輪の跡に星が残り、3つそろうと、結んだ内側をまるごと喰います。 */
class Mitsuboshi extends Trait {
  stars = [];
  /** @returns {number} 0〜1 */
  get meter() {
    return this.stars.length / 3;
  }
  /** 残った星を忘れます。 */
  stage() {
    this.stars = [];
  }
  /** 星を1つ残し、3つ目なら結びます。 */
  loop(r, _poly, hit) {
    if (!hit) return;
    const G = this.game,
      g = G.d.might,
      s = this.art(Hoshi, 1, { x: r.cx, z: r.cz });
    this.stars.push(s);
    if (this.stars.length < 3) return;
    const p = this.stars.flatMap((q) => [q.x, q.z]),
      x = (p[0] + p[2] + p[4]) / 3,
      z = (p[1] + p[3] + p[5]) / 3;
    for (const q of this.stars) q.done = true;
    this.stars = [];
    // 3つが近すぎるときや、ほぼ一直線のときは、星座の形で補います
    const pts = polyArea(p) > 220 * g * g ? p.map((v, i) => (i % 2 ? z + (v - z) * 1.12 : x + (v - x) * 1.12)) : null;
    this.art(Seiza, 2, { x, z, pts });
    this.tell(x, z);
  }
  /** 獲物の多い所に、星座を結びます。 */
  dream(k) {
    const g = this.game.d.might * k;
    this.art(Seiza, 2, { ...this.prey(13 * g), g });
  }
}

/** 熾火: 連が伸びるほど体が熱を持ち、4連ごとに体じゅうが燃え上がります。燃えている間は、触れた物を焼き、敵を弱らせます。 */
class Okibi extends Trait {
  /** 燃えつづける秒数と、残りの秒数です。 */
  full = 6;
  burn = 0;
  tick = 0;
  at = 0;
  /** 焼く範囲の倍率です。「夢幻」が使うときだけ、変わります。 */
  k = 1;
  /** 体の熱です。見た目の燃え具合に使います。@returns {number} 0〜1。燃え上がっている間は1 */
  get heat() {
    return this.burn > 0 ? 1 : ((this.game.chain % 4) / 4) * 0.6;
  }
  /** @returns {number} 0〜1。燃えている間は、残りの時間です */
  get meter() {
    return this.burn > 0 ? this.burn / this.full : (this.game.chain % 4) / 4;
  }
  /** 4連ごとに燃え上がり、体に沿って火柱を並べます。 */
  loop(_r, _poly, hit) {
    const G = this.game;
    if (!hit || G.chain % 4) return;
    this._ignite();
    this.tell(G.d.x, G.d.z);
  }
  /** 燃え上がり、体に沿って火柱を並べます。 */
  _ignite() {
    const G = this.game;
    this.burn = this.full;
    for (let i = 0; i < 5; i++) {
      const j = Math.floor(((i + 0.5) / 5) * (G.bodyN - 1)) * 2;
      this.art(Koen, 2, { x: G.bodyPts[j], z: G.bodyPts[j + 1], warn: 0.2 + i * 0.07, n: i, g: G.d.might * this.k });
    }
    G.emit('ignite', { x: G.d.x, z: G.d.z });
  }
  /** 燃えている間、体のまわりを、頭から尾へ順に焼きます。@param {number} dt 秒 */
  step(dt) {
    if (this.burn <= 0) return;
    this.burn -= dt;
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.08;
    const G = this.game,
      n = 5,
      gap = Math.floor(G.bodyN / n);
    this.at = (this.at + 3) % gap;
    for (let i = 0; i < n; i++) {
      const j = (this.at + i * gap) * 2;
      G.blast(G.bodyPts[j], G.bodyPts[j + 1], 3.6 * G.d.might * this.k, 0.5 * G.st.artPow * G.st.power * G.d.might * G.d.might, 'art', 0.02);
    }
  }
  /** しばらく、体じゅうを燃え上がらせます。 */
  dream(k) {
    this.k = k;
    this._ignite();
  }
}

/** 光喰い: 体で受けた玉と、喰った敵を溜め、6で黒い日を呼びます。呼ぶときに、まわりの玉も喰います。 */
class Hikarigui extends Trait {
  n = 0;
  /** @returns {number} 0〜1 */
  get meter() {
    return Math.min(1, this.n / 6);
  }
  /** 玉を1つ溜めます。 */
  block() {
    this.n++;
  }
  /** 敵を1つ溜めます。 */
  kill() {
    this.n++;
  }
  /** 溜まったら、獲物の多い所に黒い日を置きます。 */
  step() {
    if (this.n < 6) return;
    const G = this.game,
      T = G.arts.target(10);
    if (!T) return;
    this.n = 0;
    G.bullets = G.bullets.filter((b) => {
      const near = Math.hypot(b.x - G.d.x, b.z - G.d.z) < 18 * G.d.might;
      if (near) G.emit('ice', { x: b.x, z: b.z });
      return !near;
    });
    this.art(Shoku, 4, { x: T.x, z: T.z });
    this.tell(T.x, T.z);
  }
  /** 獲物の多い所に、黒い日を置きます。 */
  dream(k) {
    const g = this.game.d.might * k;
    this.art(Shoku, 4, { ...this.prey(12 * g), g });
  }
}

/**
 * 無限の育ち方です。生まれたときを0段とし、n 段には、合わせて step × n × n を喰うと届きます。はじめは早く育ち、だんだんゆっくりになります。
 * 長さと、体の大きさ(頭と体の太さ)は、別々に育ちます。
 * step は、段が上がるのに要る量の元です。late は、from 段から先に足す量の元で、先へ行くほど急に増えます。伸びに上限はありませんが、だんだん伸びにくくなります。
 * long は長さの、1段ごとの伸びです。始まりの長さは、選ぶ画面の能力(どの龍よりも短い)と同じです。
 * size は体の大きさの3段階で、at はその大きさになる段、say は変わったときの知らせです。
 * 長さも大きさも、世界が変わるたびに、始まりに戻ります。
 * lean は、虚空ノ龍との戦いで、喰った量に掛ける倍率です(ふつうの世界より、喰う物が少ないためです)。
 * 無限龍戦では、体の長さも太さも、ほかの龍と同じ決まりで変わります(Melee.js)。adult は、「夢幻」の効果の大きさが1段階上がる、長さの桁です。
 */
export const MUHEN = {
  step: 950,
  late: { from: 5, step: 3170 },
  long: 0.2,
  adult: 3,
  belly: 0.45,
  lean: 4.9,
  size: [
    { at: 0, v: 0.7 },
    { at: 5, v: 1, say: 'ほかの龍と、同じ大きさになった' },
    { at: 8, v: 1.32, say: 'どの龍よりも、大きくなった' },
  ],
};

/**
 * その段に育つまでに、合わせて喰う量です。
 * @param {number} n 段 @returns {number}
 */
export const needOf = (n) => MUHEN.step * n * n + MUHEN.late.step * Math.max(0, n - MUHEN.late.from) ** 3;

/** 無限: 喰うほど、体はどこまでも長くなります。頭と体の太さは、3段階(小さい・同じ・一回り大きい)で変わります。 */
class Muhen extends Trait {
  /** 始まりの体の大きさです。龍を選ぶ画面でも使います。 */
  static born = MUHEN.size[0].v;
  /** これまでに喰った量と、育った段数です。 */
  eaten = 0;
  n = 0;
  /** 体の大きさの段階(0〜2)です。 */
  rank = 0;
  belly = MUHEN.belly;
  /** 輪を描いて回るたびに、空間を切り離します。 */
  spinner = new Spinner(this.game);
  defies = true;
  /** 世界が変わるたびに、生まれたときの長さと大きさへ戻ります。縮む動きは、step が受け持ちます。 */
  stage() {
    this.n = this.eaten = 0;
    this._grow();
  }
  /** @param {import('./Game.js').Game} game ゲーム */
  constructor(game) {
    super(game);
    this._grow();
  }
  /** @returns {number} 次の段までの割合(0〜1) */
  get meter() {
    if (this.game.melee) return this.game.melee.digit % 1;
    const a = needOf(this.n);
    return (this.eaten - a) / (needOf(this.n + 1) - a);
  }
  /** 喰った量を足し、段が上がったら育ちます。龍戦では、長さの桁に合わせて育ちます(step)。@param {number} m 量 */
  fed(m) {
    const g = this.game;
    if (!g.melee) this._add(m * (g.awake ? MUHEN.lean : 1));
  }
  /** @param {number} m 足す量 */
  _add(m) {
    this.eaten += m;
    const was = this.n,
      rank = this.rank;
    while (this.eaten >= needOf(this.n + 1)) this.n++;
    if (this.n === was) return;
    const d = this.game.d;
    this._grow();
    this.game.emit('grow', { n: this.n, x: d.x, z: d.z, say: this.rank > rank ? MUHEN.size[this.rank].say : null });
  }
  /** 喰った量を、決めた値に合わせます。セーブからの再開に使います。@param {number} eaten 喰った量 */
  fit(eaten) {
    this.eaten = eaten;
    this.n = 0;
    while (eaten >= needOf(this.n + 1)) this.n++;
    this._grow();
  }
  /** 今の段から、目指す大きさと長さと、主に負わせる傷の深さを決めます。 */
  _grow() {
    const M = MUHEN,
      g = this.game;
    // 止めて囲む分、囲める回数が少ないため、主への傷を深くします。
    // 加速で体をすり抜けられないため、たくさんの体が入り乱れる無限龍戦と、夢幻大蛇との戦いでは、さらに深くします
    this.bite = g.endless ? 1.8 : g.stageIndex > LAST ? 2.6 : 1.35;
    this.rank = M.size.findLastIndex((q) => this.n >= q.at);
    this.size = this.game.endless ? 1 : M.size[this.rank].v;
    this.long = this.game.endless ? 1 : 1 + M.long * this.n;
  }
  /** 育った大きさへ、少しずつ近づけます。@param {number} dt 秒 */
  step(dt) {
    const { d, melee } = this.game,
      k = 1 - Math.exp(-dt * 2.5);
    // 無限龍戦では、体の長さと太さは、ほかの龍と同じ決まりで変わります(Melee.js)。ここでは、「夢幻」が使う段階だけを決めます
    if (melee) this.rank = Math.min(MUHEN.size.length - 1, Math.floor(melee.digit / MUHEN.adult));
    d.girth += (this.size - d.girth) * k;
    d.long += (this.long - d.long) * k;
    this.spinner.step(d, dt);
  }
}

/** 「夢幻」が、ほかの龍の力を使う間隔(秒)と、体の3段階(小さい・同じ・一回り大きい)ごとの大きさの倍率です。 */
export const DREAM = { every: 7, size: [0.8, 1.15, 1.6] };

/**
 * 夢幻: 裏ボスを倒したあとの「無限」です。育つ力はそのままに、一定の間隔で、ほかの11体の力から1つを、くじ引きで使います。
 * くじは、全部を1度ずつ引き終えるまで、同じ力を引きません。
 */
export class Mugen extends Muhen {
  /** ほかの龍の力です。鍵は TRAITS と同じです。@type {Map<string, Trait>} */
  loans = new Map(
    Object.entries(TRAITS)
      .filter(([, T]) => !(T.make.prototype instanceof Muhen || T.make === Muhen))
      .map(([id, T]) => [id, new T.make(this.game)]),
  );
  /** まだ引いていない力と、次に使うまでの秒数と、いちばん新しく使った力と、使った回数です。 */
  bag = [];
  wait = DREAM.every;
  last = null;
  used = 0;
  /** @returns {number} 次に使うまでの、時間のたまり具合(0〜1) */
  get meter() {
    return 1 - this.wait / DREAM.every;
  }
  /** 熾火を借りている間の、体の熱です。@returns {number} 0か1 */
  get heat() {
    return this.loans.get('okibi').burn > 0 ? 1 : 0;
  }
  /** 育ちながら、時間がきたら、力を1つ使います。@param {number} dt 秒 */
  step(dt) {
    super.step(dt);
    this.loans.get('okibi').step(dt);
    if ((this.wait -= dt) > 0) return;
    this.wait = DREAM.every;
    this.use(this._draw());
  }
  /** くじを1つ引きます。@returns {string} 力の鍵 */
  _draw() {
    if (!this.bag.length) this.bag = [...this.loans.keys()];
    return this.bag.splice(Math.floor(this.game.rng.range(0, this.bag.length)), 1)[0];
  }
  /** ほかの龍の力を、体の大きさに合わせて使います。@param {string} id 力の鍵 */
  use(id) {
    const { d } = this.game;
    this.last = id;
    this.used++;
    this.loans.get(id).dream(DREAM.size[this.rank]);
    this.tell(d.x, d.z);
  }
}

/** 龍ごとの固有の力です。k は表示の1文字、make は動きを受け持つクラスです。 */
export const TRAITS = {
  kinkan: { k: '環', name: '金環', text: '輪を3つ閉じるごとに、ひと回り大きな金の輪が、もう一度喰う', make: Kinkan },
  hayate: { k: '疾', name: '疾風環', text: '輪を閉じると、6つの風の刃が外へ飛ぶ。加速しながら閉じた輪は、力が2倍になり、息が満ちる', make: Hayate },
  hyorin: { k: '氷', name: '氷鱗', text: '体に近づいた敵が凍り、体で受けた玉は氷の槍になって飛ぶ。凍った敵を囲むと砕け、まわりの敵も凍る', make: Hyorin },
  hagaku: { k: '砕', name: '破顎', text: '大きな物を砕くと、破片が飛んで、まわりも砕く。番人と界の龍には、1.5倍の傷を負わせる', make: Hagaku },
  kagezure: { k: '影', name: '影連れ', text: '影の龍がそばを泳ぎ、輪を閉じるたびに、獲物の多い所で、影も一緒に輪を閉じる', make: Kagezure },
  mukaebi: { k: '迎', name: '迎え火', text: '輪を閉じると、ふちに8つの灯がともり、外側まで喰う', make: MukaebiTrait },
  taiden: { k: '電', name: '帯電', text: '加速の間に雷をため、加速を終えると頭のまわりへ落とす。長く加速するほど、広く重い', make: Taiden },
  michishio: { k: '満', name: '満ち潮', text: '輪を閉じるたび、波が外へ広がり、弾を消して敵を押し流す', make: MichishioTrait },
  mitsuboshi: { k: '三', name: '三つ星', text: '輪の跡に星が残り、3つそろうと、結んだ内側をまるごと喰う', make: Mitsuboshi },
  okibi: { k: '熾', name: '熾火', text: '連が伸びるほど体が熱を持ち、4連ごとに6秒間、体じゅうが燃え上がる。燃える体は、触れた物を焼く', make: Okibi },
  hikarigui: { k: '喰', name: '光喰い', text: '体で受けた玉と喰った敵を溜め、6つで大きな黒い日を呼び、まわりの玉も消す', make: Hikarigui },
  muhen: { k: '限', name: '無限', text: 'どの龍よりも、短く小さな体で生まれる。喰うほど、どこまでも長くなる(育つほど、ゆるやかになる)。太さは3段階で育つ。世界が変わると、もとの大きさに戻る。輪を描いて回ると、アメーバ状の裂け目が空間を切り離す', make: Muhen },
  mugen: { k: '夢', name: '夢幻', text: `「無限」の、どこまでも育つ力と裂け目に加えて、${DREAM.every}秒ごとに、ほかの11体のパッシブスキルから1つを、ランダムに使う。体が太くなるほど、使う力も大きくなる(3段階)`, make: Mugen },
};
/** 龍の固有の力の鍵を返します。裏ボスを倒したあとは、「無限」が「夢幻」に変わります。@param {object} form 龍 @param {boolean} dreamt 裏ボスを倒したか @returns {string} TRAITS の鍵 */
export const traitOf = (form, dreamt) => (dreamt && form.trait === 'muhen' ? 'mugen' : form.trait);
