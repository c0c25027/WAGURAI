import { GOOD } from './Foes.js';
import { Art, Ikazuchi, Okuribi } from './DragonArts.js';
import { Michishio } from './DragonTraits.js';
import { angDiff } from './math.js';

/** 風: 頭が一瞬で駆け抜け、通った道を切り裂きます。 */
class Gust extends Art {
  kind = 'gust';
  dur = 0.3;
  tick = 0;
  /** 通った道の点です。見た目が使います。 */
  way = [this.x, this.z];
  /** 頭を前へ押し、まわりを切り裂きます。@param {number} dt 秒 */
  move(dt) {
    const G = this.game,
      d = G.d;
    G.arts.push(Math.cos(d.dir) * 95 * this.g * this.reach, Math.sin(d.dir) * 95 * this.g * this.reach);
    d.inv = Math.max(d.inv, 0.25);
    this.x = d.x;
    this.z = d.z;
    this.way.push(d.x, d.z);
    this.done = this.t > this.dur;
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.04;
    G.sweep((x, z) => Math.hypot(x - d.x, z - d.z) < 6 * this.g);
    G.blast(d.x, d.z, 4.6 * this.g, this.power(1.3), 'art', 0.03);
  }
}

/** 噛み砕き: 目の前で、巨大な顎が閉じます。 */
class Jaw extends Art {
  kind = 'jaw';
  warn = 0.24;
  dur = 0.4;
  r = 9.5 * this.g * this.reach;
  /** 顎が閉じるまでは頭について動き、閉じた瞬間に噛み砕きます。 */
  move() {
    const G = this.game,
      d = G.d;
    if (this.t < this.warn) {
      this.a = d.dir;
      this.x = d.x + Math.cos(d.dir) * (this.r + 2 * this.g);
      this.z = d.z + Math.sin(d.dir) * (this.r + 2 * this.g);
    } else if (!this.lit) {
      this.lit = true;
      G.sweep((x, z) => Math.hypot(x - this.x, z - this.z) < this.r);
      G.blast(this.x, this.z, this.r, this.power(4.2), 'art', 0.3);
      G.emit('artHit', { id: 'shoku', rgb: this.rgb, own: true, x: this.x, z: this.z, r: this.r * 0.7 });
    }
    this.done = this.t > this.warn + this.dur;
  }
}

/** 引き潮: まわりから輪が縮み、敵を頭のそばへ引き寄せます。 */
class Ebb extends Art {
  kind = 'ebb';
  dur = 0.75;
  from = 34 * this.g * this.reach;
  r = this.from;
  tick = 0;
  /** 輪を縮めます。@param {number} dt 秒 */
  move(dt) {
    const G = this.game,
      k = Math.min(1, this.t / this.dur);
    this.x = G.d.x;
    this.z = G.d.z;
    this.r = this.from + (7 * this.g - this.from) * k;
    this.done = k >= 1;
    for (const e of G.foes.list) {
      const a = e.x - this.x,
        b = e.z - this.z,
        q = Math.hypot(a, b) || 1;
      if (q > this.r && q < this.from * 1.05) {
        e.x = this.x + (a / q) * this.r;
        e.z = this.z + (b / q) * this.r;
        e.cold = Math.max(e.cold, 0.9);
      }
    }
    const on = (x, z, r = 0) => Math.abs(Math.hypot(x - this.x, z - this.z) - this.r) < 2.6 * this.g + r;
    G.sweep(on);
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.08;
    G.strike(on, this.power(0.5), 'art', this.x, this.z, 0.012, this.r + 4 * this.g);
  }
}

/** 炎の息: 頭の向く先へ、しばらく炎を吐きつづけます。 */
class Breath extends Art {
  kind = 'breath';
  dur = 1.15;
  len = 27 * this.g * this.reach;
  half = 0.4;
  tick = 0;
  /** その場所が、炎の中かを調べます。@param {number} x 位置X @param {number} z 位置Z @param {number} [r] 半径 @returns {boolean} */
  on(x, z, r = 0) {
    const a = x - this.x,
      b = z - this.z,
      q = Math.hypot(a, b);
    return q < this.len + r && Math.abs(angDiff(this.a, Math.atan2(b, a))) < this.half + r / Math.max(q, 1);
  }
  /** 頭について動きながら、炎の中を焼きます。@param {number} dt 秒 */
  move(dt) {
    const G = this.game;
    this.x = G.d.x;
    this.z = G.d.z;
    this.a = G.d.dir;
    this.done = this.t > this.dur;
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.11;
    G.sweep((x, z) => this.on(x, z));
    G.strike((x, z, r = 0) => this.on(x, z, r), this.power(this.force || 0.5), 'art', this.x, this.z, 0.016, this.len + 2 * this.g);
  }
}

/** 凍て息: 頭の向く先を凍らせます。物はもろくなり、敵は止まり、界の龍も鈍ります。 */
class Frost extends Breath {
  kind = 'frost';
  dur = 0.95;
  len = 34 * this.g * this.reach;
  half = 0.46;
  /** 頭について動きながら、息の中を凍らせます。@param {number} dt 秒 */
  move(dt) {
    const tick = this.tick - dt <= 0,
      G = this.game;
    super.move(dt);
    if (!tick) return;
    for (const e of G.foes.list)
      if (this.on(e.x, e.z, e.r) && !GOOD.has(e.kind)) {
        if (!(e.ice > 0)) G.emit('frozen', { x: e.x, z: e.z, r: e.r });
        e.ice = Math.max(e.ice || 0, 3.4);
      }
    for (const B of G.lords) if (this.on(B.x, B.z, B.r)) B.cold = Math.max(B.cold || 0, 1.8);
  }
}

/** 闇衣: 頭のまわりに闇をまとい、触れた弾と小さな物を喰います。 */
class Veil extends Art {
  kind = 'veil';
  dur = 2.4;
  r = 8.5 * this.g * this.reach;
  tick = 0;
  /** 頭について動き、弾を喰います。喰った弾は、体で受けたのと同じに数えます。@param {number} dt 秒 */
  move(dt) {
    const G = this.game;
    this.x = G.d.x;
    this.z = G.d.z;
    this.done = this.t > this.dur;
    G.sweep(
      (x, z) => Math.hypot(x - this.x, z - this.z) < this.r,
      (b) => G.trait.block(b),
    );
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.16;
    G.blast(this.x, this.z, this.r, this.power(0.42), 'art', 0.02);
  }
}

/**
 * 龍ごとに違う、加速の出だしに出る技(スペースの技)です。待ち時間と使う息を持ち、cast で1度出します。
 * 強化「大技」「龍槍」「龍王」と龍脈「技の伸び」は、どの龍の技にも同じように効きます。
 */
class Skill {
  /** 加速しない龍の技なら真です。 */
  still = false;
  /** 次に出せるまでの秒数と、使う息の量です。 */
  wait = 2.4;
  cost = 0.14;
  /** @param {import('./Game.js').Game} game ゲーム */
  constructor(game) {
    this.game = game;
  }
  /** 出すのに要る息です。@returns {number} */
  get need() {
    return this.cost + 0.16;
  }
  /** 場に技を1つ出します。@param {typeof Art} Kind 技のクラス @param {object} [o] 初期値 @returns {Art} */
  art(Kind, o = {}) {
    const G = this.game,
      a = new Kind(G, true, 1, { x: G.d.x, z: G.d.z, a: G.d.dir, reach: G.st.roar, ...o });
    G.arts.add(a);
    return a;
  }
  /** 技を出します。 */
  cast() {}
}

/** 咆哮: まわりへ衝撃波を広げます。 */
class Hoko extends Skill {
  /** 頭から波を出します。 */
  cast() {
    const G = this.game;
    this.art(Michishio, { r0: 2 * G.d.might, reach: 17 * G.st.roar, fast: 48 * G.st.roar, force: 0.6, rgb: G.look.glow.map((v) => v * 0.85) });
  }
}
/** 風渡り: 一瞬で前へ駆け抜けます。 */
class Kazewatari extends Skill {
  wait = 2.2;
  /** 風をまとって飛び出します。 */
  cast() {
    this.art(Gust);
  }
}
/** 凍て息: 前へ凍る息を吐きます。 */
class Itebuki extends Skill {
  wait = 3;
  cost = 0.18;
  /** 息を吐きはじめます。 */
  cast() {
    this.art(Frost, { force: 0.42 });
  }
}
/** 噛み砕き: 目の前を丸ごと噛みます。 */
class Kamikudaki extends Skill {
  wait = 3;
  cost = 0.18;
  /** 顎を出します。 */
  cast() {
    this.art(Jaw);
  }
}
/** 影縫い: 行く手に影の輪を3つ閉じ、敵をその場に縫い止めます。 */
class Kagenui extends Skill {
  wait = 3.4;
  cost = 0.18;
  /** 影の輪を、手前から順に閉じます。 */
  cast() {
    const G = this.game,
      { x, z, dir, might: g } = G.d,
      r = 7.5 * g * G.st.roar;
    for (let i = 0; i < 3; i++) {
      const s = 12 * g + i * 1.7 * r,
        X = x + Math.cos(dir) * s,
        Z = z + Math.sin(dir) * s,
        t = 0.28 + i * 0.16;
      G.emit('shadow', { x: X, z: Z, r });
      G.pend.push({
        t,
        fn: () => {
          const p = [];
          for (let k = 0; k < 24; k++) p.push(X + Math.cos((k / 24) * 6.283) * r, Z + Math.sin((k / 24) * 6.283) * r);
          for (const e of G.foes.list) if (Math.hypot(e.x - X, e.z - Z) < r * 1.3) e.cold = Math.max(e.cold, 2.2);
          G.devour(p, 1, 0.9 * G.st.artPow * G.st.power * g * g, 'shadow');
        },
      });
    }
  }
}
/** 灯籠流し: 敵を追う鬼火を放ちます。 */
class Tourou extends Skill {
  wait = 3.2;
  cost = 0.18;
  /** 頭から扇形に、灯を放ちます。 */
  cast() {
    const n = Math.round(4 * this.game.st.roar);
    for (let i = 0; i < n; i++) this.art(Okuribi, { a: this.game.d.dir + (i - (n - 1) / 2) * 0.5 });
  }
}
/** 雷霆: まわりの敵へ、極太の雷を落とします。 */
class Raitei extends Skill {
  wait = 3.8;
  cost = 0.2;
  /** 近い敵から順に、少しずつずらして落とします。敵がいなければ、行く手に1本だけ落とします。 */
  cast() {
    const G = this.game,
      { x, z, dir, might: g } = G.d,
      M = G.arts.marks(Math.round(3 * G.st.roar), 40 * g);
    if (!M.length) M.push({ x: x + Math.cos(dir) * 16 * g, z: z + Math.sin(dir) * 16 * g });
    M.forEach((q, i) => this.art(Ikazuchi, { ...q, r: 5.6 * g * Math.sqrt(G.st.roar), warn: 0.16 + i * 0.1, force: 4.4, sweep: true, n: i }));
  }
}
/** 引き潮: 敵を引き寄せます。 */
class Hikishio extends Skill {
  wait = 3.6;
  cost = 0.18;
  /** 輪を縮めます。 */
  cast() {
    this.art(Ebb);
  }
}
/** 星降り: 行く手へ星を落とします。 */
class Hoshifuri extends Skill {
  wait = 3.2;
  cost = 0.18;
  /** 進む先に、少しずつずらして星を落とします。 */
  cast() {
    const G = this.game,
      { x, z, dir, might: g } = G.d,
      n = Math.round(6 * G.st.roar);
    for (let i = 0; i < n; i++) {
      const s = (13 + i * 5.5) * g,
        w = (i % 2 ? 1 : -1) * (2 + (i % 3) * 2.2) * g;
      G.dropStar(
        x + Math.cos(dir) * s - Math.sin(dir) * w,
        z + Math.sin(dir) * s + Math.cos(dir) * w,
        0.3 + i * 0.09,
        5.2 * g,
        1.5 * G.st.artPow * G.st.power * g * g,
      );
    }
  }
}
/** 炎の息: 前へ炎を吐きつづけます。 */
class Homura extends Skill {
  wait = 3.4;
  cost = 0.2;
  /** 炎を吐きはじめます。 */
  cast() {
    this.art(Breath);
  }
}
/** 闇衣: 頭のまわりに闇をまといます。 */
class Yamigoromo extends Skill {
  wait = 4.6;
  cost = 0.2;
  /** 闇をまといます。 */
  cast() {
    this.art(Veil);
  }
}
/**
 * 時を止めている間の、覚醒した能力の倍率です。long は、生まれたときの体の何倍ぶん伸びるかです。
 * 長さだけは足し算にして、体の小さい序盤ほど助けになり、長く育った後では効きすぎないようにします。
 */
export const AWAKE = { speed: 2, turn: 1.5, power: 3, long: 1 };

/** 刻止め: マップ全体の時を止め、その間だけ覚醒します。この龍だけは、スペースで加速しません。 */
class Tokidome extends Skill {
  still = true;
  wait = 6.4;
  cost = 0;
  /** 時を止めます。息が短いほど、止まる時間は短く、次までの間は長くなります。どれだけ育てても、止めた時間の4倍は、次を待ちます(全体の5分の1までです)。 */
  cast() {
    const G = this.game,
      dur = Math.min(4, 2.868 * Math.sqrt(G.st.roar) * Math.pow(G.st.stamina, 0.35));
    G.halt = { t: 0, dur, loops: [] };
    G.rouse(true);
    G.roarT = G.roarMax = Math.max(dur * 4, (this.wait * G.st.roarWait) / G.st.staminaRegen);
    G.emit('halt', { x: G.d.x, z: G.d.z, dur });
  }
}

/** 龍ごとのスペースの技です。k は表示の1文字、name と text は画面の説明、make は動きを受け持つクラスです。 */
export const SKILLS = {
  hoko: { k: '吼', name: '咆哮', text: '頭から衝撃波が広がり、弾を消して敵を押しのける', make: Hoko },
  kazewatari: { k: '渡', name: '風渡り', text: '一瞬で前へ駆け抜け、通った道を切り裂く。その間は当たらない', make: Kazewatari },
  itebuki: {
    k: '凍',
    name: '凍て息',
    text: '頭の向く先へ凍る息を吐く。敵は凍りついて止まり、物はもろくなる。凍った敵を囲むと、砕けてまわりも凍る',
    make: Itebuki,
  },
  kamikudaki: { k: '顎', name: '噛み砕き', text: '目の前で巨大な顎が閉じ、大きな物も砕く。主への傷がいちばん深い', make: Kamikudaki },
  kagenui: { k: '縫', name: '影縫い', text: '行く手に影の輪を3つ閉じ、敵をその場に縫い止める', make: Kagenui },
  tourou: { k: '流', name: '灯籠流し', text: '敵を追う鬼火を、扇形に放つ', make: Tourou },
  raitei: { k: '霆', name: '雷霆', text: 'まわりの敵の頭上へ、極太の雷を落とす。数は少ないが、一撃が重い', make: Raitei },
  hikishio: { k: '干', name: '引き潮', text: '遠くの敵を、頭のそばへまとめて引き寄せる。そのまま囲める', make: Hikishio },
  hoshifuri: { k: '降', name: '星降り', text: '行く手に、いくつもの星を続けて落とす', make: Hoshifuri },
  homura: { k: '吹', name: '炎の息', text: '頭の向く先へ、しばらく炎を吐きつづける', make: Homura },
  yamigoromo: { k: '衣', name: '闇衣', text: '頭のまわりに闇をまとい、触れた弾と小さな物を喰う', make: Yamigoromo },
  tokidome: {
    k: '刻',
    name: '刻止め',
    text: 'マップ全体の時を止める。その間は無敵で覚醒し、速さと力が大きく上がり、尾をその場に残して、体が伸びつづける。囲んだものは、時が動いた瞬間に、世界ごと消える',
    make: Tokidome,
  },
};
