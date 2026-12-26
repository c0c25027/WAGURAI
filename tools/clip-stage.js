/**
 * 龍を選ぶ画面の映像を撮るための、静かな舞台です。tools/clips.mjs が、ゲームのページの中で読み込みます。
 * 町の物をすべて片付け、的の物と敵だけを並べます。ほかの強化、継いだ技、敵の出現、出来事は止め、紹介する1つだけを働かせます。
 * 位置は、舞台の中央からの、右(x)と手前(z)の距離で書きます。
 */
(() => {
  /** 舞台の中央です。川と広場を避けた、道の少ない所です。 */
  const CX = -86,
    CZ = 8;

  /** 「無限」が、その段に育つまでに喰う量です(DragonTraits.js の needOf と同じ式です)。@param {number} n 段 @returns {number} */
  const needOf = (n) => 950 * n * n + 3170 * Math.max(0, n - 5) ** 3;

  /** 1つの映像の舞台です。的を並べ、龍を決まった道筋で泳がせます。 */
  class ClipStage {
    /** @param {object} app ゲームの本体 @param {string} form 龍 @param {'skill'|'trait'|'dream'} kind 種類 */
    constructor(app, form, kind) {
      this.app = app;
      this.kind = kind;
      this.set = { speed: 1, range: 1, ...SETS[form][kind] };
      this.t = 0;
      this.objs = [];
      this.foes = [];
      this.did = new Set();
      this._open(form);
    }
    /** 物の無い町で旅を始め、的を並べます。@param {string} form 龍 */
    _open(form) {
      const a = this.app,
        V = a.view,
        real = Object.getPrototypeOf(V).start;
      let k = 77;
      Math.random = () => (k = (k * 16807) % 2147483647) / 2147483647;
      a.save.d.form = form;
      a.save.worn = () => 0;
      // 「夢幻」の映像だけ、裏ボスを倒したあとの力にします
      Object.defineProperty(a.save, 'dreamt', { value: this.kind === 'dream', configurable: true });
      a.stop = a.slowmo = 0;
      a.slow = 1;
      // 描くための準備が始まる前に、物を並べ替えます
      V.start = (g) => {
        this._clear(g);
        real.call(V, g);
      };
      a.start({ seed: 5, stage: 0, lv: {} });
      delete V.start;
      V.shakeAmp = 0;
      V.flashAmp = 0.12;
      V.range = this.set.range;
      a.bot.think = () => this._drive();
    }
    /** 町を片付け、紹介しない仕組みを止めます。@param {object} g ゲーム */
    _clear(g) {
      this.g = g;
      this.stock = g.objs;
      this.set.put?.(this);
      g.objs = this.objs;
      g.grid = new g.grid.constructor(this.objs, g.stage.arena);
      const [x, z, dir = 0] = this.set.at;
      g.d.path.reset(CX + x, CZ + z, dir, g.d.path.length);
      g._body();
      g.st.speed *= this.set.speed;
      g.mortal = false;
      g.tutorial = 9;
      g.guide = null;
      g.phase = 'feast';
      g.d.inv = 0;
      const none = () => {};
      g._bite = g._encounters = g._sense = g.hurt = g.foes.spawn = g.happen.step = none;
      // 技の映像ではパッシブを、パッシブの映像では技を止めます
      if (this.kind === 'skill') {
        g.trait.power = () => 1;
        for (const n of ['loop', 'step', 'block', 'kill', 'broke', 'fed']) g.trait[n] = none;
      } else {
        g._cast = none;
        // 的の数に関わらず、輪を閉じたことにします
        const loop = g.trait.loop.bind(g.trait);
        g.trait.loop = (r, poly) => loop(r, poly, true);
      }
      this.set.ready?.(this, g);
      // 的の敵は、その場でゆっくり動くだけにします
      const move = g.foes.update.bind(g.foes);
      g.foes.update = (dt) => {
        const was = g.foes.list.map((e) => [e, e.x, e.z]);
        for (const e of g.foes.list) e.t = 0;
        move(dt);
        const v = this.set.crawl ?? 0.06;
        for (const [e, x, z] of was) {
          e.x = x + (e.x - x) * v;
          e.z = z + (e.z - z) * v;
        }
      };
    }
    /** 的の物を1つ置きます。@param {string} m 物の種類 @param {number} x 右 @param {number} z 手前 @param {number} [rot] 向き */
    obj(m, x, z, rot = 0) {
      const ti = this.g.stage.types.findIndex((t) => t.m === m),
        o = this.stock.find((q) => q.ti === ti);
      this.objs.push({
        ...o,
        x: CX + x,
        z: CZ + z,
        rot,
        r: o.r / o.sc,
        mass: o.mass / o.sc,
        sc: 1,
        st: 0,
      });
    }
    /** 的の物を、ます目に並べます。@param {number[]} box 左・奥・右・手前 @param {number} [step] 間隔 @param {(x:number,z:number)=>boolean} [on] 置くかどうか @param {string[]} [kinds] 種類 */
    grid(box, step = 6.5, on = () => true, kinds = ['stall', 'lantern', 'maple', 'stall', 'cart']) {
      let n = 0;
      for (let z = box[1], j = 0; z <= box[3]; z += step, j++)
        for (let x = box[0] + (j % 2 ? step / 2 : 0); x <= box[2]; x += step)
          if (on(x, z)) this.obj(kinds[(n++ * 7 + j * 3) % kinds.length], x, z);
    }
    /** 的の敵を置きます。@param {number} x 右 @param {number} z 手前 @param {string} [kind] 種類 @returns {object} 敵 */
    foe(x, z, kind = 'chaser') {
      const e = this.g.foes.add(kind, CX + x, CZ + z);
      e.born = 1;
      this.foes.push(e);
      return e;
    }
    /** 玉を撃ちます。@param {number} x 右 @param {number} z 手前 @param {number} a 向き @param {number} [v] 速さ */
    shot(x, z, a, v = 16) {
      this.g.shoot(CX + x, CZ + z, a, v);
    }
    /** その秒数になったとき、1度だけ行います。@param {number} t 秒 @param {() => void} fn 行うこと */
    once(t, fn) {
      if (this.t < t || this.did.has(t)) return;
      this.did.add(t);
      fn();
    }
    /** 頭の位置です。@returns {{x:number,z:number}} */
    get head() {
      return { x: this.g.d.x - CX, z: this.g.d.z - CZ };
    }
    /** 円を描いて泳ぐ向きです。@param {number} x 中心の右 @param {number} z 中心の手前 @param {number} r 半径 @param {1|-1} [side] 回る向き @returns {number} */
    ring(x, z, r, side = -1) {
      const h = this.head,
        q = Math.hypot(h.x - x, h.z - z),
        off = Math.max(-1.3, Math.min(1.3, ((q - r) / r) * 1.6));
      return Math.atan2(h.z - z, h.x - x) + side * (Math.PI / 2 + off);
    }
    /** 次の操作です。@returns {{dir:number|null,dash:boolean}} */
    _drive() {
      const s = this.set,
        r = s.drive?.(this, this.t) ?? { dir: 0 };
      if (this.kind !== 'skill') return { dash: false, ...r };
      // 技の映像では、決めた所に着いたら、1度だけ技を出します
      if (!this.at && this.head.x >= (s.cast ?? -20)) this.at = this.t;
      return { ...r, dash: this.at !== undefined && this.t - this.at < 0.1 };
    }
    /** n コマ進めます。描くのは最後の1コマだけです。@param {number} n コマ数 @param {boolean} draw 描くか */
    run(n, draw) {
      const a = this.app,
        g = this.g,
        P = a.view.post,
        real = P.render;
      for (let i = 0; i < n; i++) {
        P.render = draw && i === n - 1 ? real : () => {};
        // 強化の選択、世界の満ち具合、番人の登場で、場面が変わらないようにします
        g.pending = 0;
        g.xp = -1e9;
        g.goal = g.alive = 1e9;
        // 無敵の間の点滅を、映像に入れません
        g.d.inv = 0;
        this.set.tick?.(this, g, this.t);
        const [x, z] = this.set.cam || [0, 0];
        a.view.focus.set(CX + x, 0, CZ + z);
        a.tick(1 / 60);
        this.t += 1 / 60;
      }
      P.render = real;
    }
  }

  /** 円の中かどうかを調べる関数を作ります。@param {number} x 中心の右 @param {number} z 中心の手前 @param {number} r 半径 @returns {(x:number,z:number)=>boolean} */
  const disc = (x, z, r) => (a, b) => Math.hypot(a - x, b - z) < r;
  /** 帯(泳ぐ道)を空けた残りかどうかを調べる関数を作ります。@param {number} w 帯の幅の半分 @returns {(x:number,z:number)=>boolean} */
  const aside = (w) => (_x, z) => Math.abs(z) > w;

  /**
   * 龍ごとの舞台です。at は始まりの位置と向き、cam は映す中央、range はカメラの引き、speed は泳ぐ速さの倍率、
   * cast は技を出す所(右)、crawl は敵の動く速さの倍率、put は的の並べ方、drive は泳ぎ方、tick は途中で起こすこと、secs は映像の長さです。
   */
  const SETS = {
    gold: {
      // 咆哮: まわりに弾と敵。波で弾が消え、敵が押される
      skill: {
        at: [-34, 0],
        cast: -3,
        speed: 0.7,
        range: 0.74,
        secs: 4,
        put(S) {
          for (let i = 0; i < 8; i++) S.foe(Math.cos(i * 0.785 + 0.4) * 13, Math.sin(i * 0.785 + 0.4) * 13);
        },
        tick(S) {
          S.once(0.2, () => {
            for (let i = 0; i < 20; i++) S.shot(Math.cos(i * 0.314) * 24, Math.sin(i * 0.314) * 22, i * 0.314 + Math.PI, 3.5);
          });
        },
      },
      // 金環: 同じ所で輪を3つ。3つ目で、外側まで大きな金の輪が喰う
      trait: {
        at: [0, 8],
        speed: 1.25,
        range: 0.8,
        secs: 7.2,
        put: (S) => S.grid([-26, -20, 26, 20], 6.2, (x, z) => Math.hypot(x, z) > 11 || Math.hypot(x, z) < 5),
        drive: (S) => ({ dir: S.ring(0, 0, 8) }),
      },
    },
    jade: {
      // 風渡り: 並べた的の中を、一瞬で駆け抜ける
      skill: {
        at: [-44, 0],
        cast: -26,
        speed: 0.6,
        range: 0.9,
        secs: 3.4,
        put: (S) => S.grid([-18, -13, 30, 13], 5.4),
      },
      // 疾風環: 加速しながら輪を閉じると、6つの刃が外へ飛ぶ
      trait: {
        at: [0, 8],
        speed: 0.8,
        range: 1,
        secs: 4.4,
        put: (S) => S.grid([-36, -24, 36, 24], 5.6, (x, z) => Math.hypot(x, z) > 12),
        drive: (S) => ({ dir: S.ring(0, 0, 8), dash: S.g.loops < 1 }),
      },
    },
    white: {
      // 凍て息: 近づいてくる敵が、息に触れて止まる
      skill: {
        at: [-40, 0],
        cast: -24,
        speed: 0.45,
        range: 0.86,
        crawl: 0.4,
        secs: 4,
        put(S) {
          for (const [x, z] of [
            [2, -6],
            [4, 5],
            [12, 0],
            [14, -9],
            [16, 9],
            [22, 3],
            [23, -4],
          ])
            S.foe(x, z);
        },
      },
      // 氷鱗: 体のそばの敵が凍り、体に当たった玉が氷の槍になる。凍った敵を囲むと砕ける
      trait: {
        at: [-9, -9, Math.PI],
        speed: 0.72,
        range: 0.85,
        secs: 6,
        crawl: 0.25,
        put(S) {
          for (const [x, z] of [
            [-4, 0],
            [4, 1],
            [0, -4],
          ])
            S.foe(x, z);
          for (const [x, z] of [
            [19, 6],
            [-20, 5],
            [2, 20],
          ])
            S.foe(x, z);
        },
        drive: (S) => ({ dir: S.ring(0, 0, 11) }),
        tick(S) {
          for (const t of [0.9, 1.4, 1.9]) S.once(t, () => S.shot(6, -26, 1.62, 22));
        },
      },
    },
    crimson: {
      // 噛み砕き: 大きな物を、まるごと砕く
      skill: {
        at: [-40, 0],
        cast: -14,
        speed: 0.6,
        range: 0.7,
        secs: 3.4,
        put(S) {
          S.obj('yagura', 0, 0);
          for (let i = 0; i < 8; i++) S.obj('house', Math.cos(i * 0.785) * 8, Math.sin(i * 0.785) * 7.5);
          for (let i = 0; i < 12; i++) S.obj('lantern', Math.cos(i * 0.524) * 15, Math.sin(i * 0.524) * 14);
        },
      },
      // 破顎: 大きな物を囲んで砕くと、破片が、まわりの物も砕く
      trait: {
        at: [0, 10],
        speed: 0.95,
        range: 0.76,
        secs: 4.6,
        put(S) {
          for (const [x, z] of [
            [-4.5, 0],
            [4.5, 0],
          ])
            S.obj('machiya', x, z);
          S.grid([-22, -18, 22, 18], 4.6, (x, z) => Math.hypot(x, z) > 11.5);
        },
        ready(S) {
          for (const o of S.objs) if (o.tier > 2) o.hp = 0.6;
        },
        drive: (S) => ({ dir: S.ring(0, 0, 9.5) }),
      },
    },
    void: {
      // 影縫い: 行く手に影の輪を3つ。中の敵が止まる
      skill: {
        at: [-44, 0],
        cast: -28,
        speed: 0.5,
        range: 0.88,
        crawl: 0.4,
        secs: 4,
        put(S) {
          S.grid([-22, -10, 20, 10], 5.2);
          for (const x of [-15, -2, 11]) for (const z of [-3, 3]) S.foe(x, z);
        },
      },
      // 影連れ: 左で輪を閉じると、右の的のかたまりで、影も輪を閉じる
      trait: {
        at: [-20, 8],
        speed: 0.95,
        range: 0.92,
        secs: 5,
        put(S) {
          S.grid([-26, -6, -14, 6], 4.2, disc(-20, 0, 5.5));
          S.grid([4, -13, 32, 13], 4.4, disc(18, 0, 13));
        },
        drive: (S) => ({ dir: S.ring(-20, 0, 8) }),
      },
    },
    d_hyakuto: {
      // 灯籠流し: 鬼火が、離れた敵を追う
      skill: {
        at: [-40, 0],
        cast: -22,
        speed: 0.45,
        range: 0.86,
        secs: 4.6,
        put(S) {
          // 灯は、いちばん近い敵へ集まります。体の道から外れた所に、敵を1体と、まわりの物を置きます
          S.foe(4, -13);
          S.grid([-4, -21, 12, -5], 2.8, (x, z) => Math.abs(Math.hypot(x - 4, z + 13) - 5) < 2.2);
        },
      },
      // 迎え火: 輪のふちに8つの灯がともり、外側を喰う
      trait: {
        at: [0, 8],
        speed: 0.95,
        range: 0.76,
        secs: 4.4,
        put: (S) => S.grid([-22, -18, 22, 18], 4.6, (x, z) => Math.hypot(x, z) > 11 || Math.hypot(x, z) < 5),
        drive: (S) => ({ dir: S.ring(0, 0, 8) }),
      },
    },
    d_tekki: {
      // 雷霆: 3体の敵の頭上へ、順に雷が落ちる
      skill: {
        at: [-44, 0],
        cast: -20,
        speed: 0.5,
        range: 0.86,
        secs: 3.8,
        put(S) {
          for (const [x, z] of [
            [-2, -11],
            [8, 9],
            [19, -5],
          ]) {
            S.foe(x, z);
            for (let i = 0; i < 6; i++) S.obj('lantern', x + Math.cos(i * 1.047) * 4, z + Math.sin(i * 1.047) * 4);
          }
        },
      },
      // 帯電: 加速で雷をため、加速を終えると、頭のまわりへ落ちる
      trait: {
        at: [-50, 0],
        speed: 0.75,
        range: 0.9,
        secs: 4.2,
        put: (S) => S.grid([-4, -15, 32, 15], 4.2, aside(3)),
        drive: (S, t) => ({ dir: 0, dash: t > 0.4 && S.head.x < 13 }),
      },
    },
    d_uminari: {
      // 引き潮: 遠くの敵が、頭のそばへ集まる
      skill: {
        at: [-22, 0],
        cast: -8,
        speed: 0.4,
        range: 1,
        secs: 3.8,
        put(S) {
          for (let i = 0; i < 12; i++) S.foe(-4 + Math.cos(i * 0.524 + 0.26) * 27, Math.sin(i * 0.524 + 0.26) * 24);
        },
      },
      // 満ち潮: 輪を閉じると波が広がり、弾が消え、敵が流される
      trait: {
        at: [0, 7],
        speed: 0.9,
        range: 0.74,
        secs: 4.4,
        put(S) {
          for (let i = 0; i < 8; i++) S.foe(Math.cos(i * 0.785 + 0.4) * 13, Math.sin(i * 0.785 + 0.4) * 13);
        },
        drive: (S) => ({ dir: S.ring(0, 0, 7) }),
        tick(S) {
          S.once(1, () => {
            for (let i = 0; i < 20; i++) S.shot(Math.cos(i * 0.314) * 21, Math.sin(i * 0.314) * 19, i * 0.314 + Math.PI, 2.5);
          });
        },
      },
    },
    d_hoshikuzu: {
      // 星降り: 行く手に、星が続けて落ちる
      skill: {
        at: [-44, 0],
        cast: -28,
        speed: 0.4,
        range: 0.9,
        secs: 3.8,
        put: (S) => S.grid([-20, -13, 30, 13], 5),
      },
      // 三つ星: 離れた3か所で輪を閉じると、結んだ三角の内側を喰う
      trait: {
        at: [-19, 16],
        speed: 1.35,
        range: 0.98,
        secs: 10,
        put: (S) =>
          S.grid([-20, -16, 20, 14], 4.8, (x, z) =>
            [
              [-19, 10],
              [19, 10],
              [0, -15],
            ].every(([a, b]) => Math.hypot(x - a, z - b) > 8.5),
          ),
        drive(S) {
          const [x, z] = [
            [-19, 10],
            [19, 10],
            [0, -15],
          ][Math.min(2, S.g.loops)];
          return { dir: S.ring(x, z, 5.6) };
        },
      },
    },
    d_guren: {
      // 炎の息: 前の的を、扇形に焼きつづける
      skill: {
        at: [-42, 0],
        cast: -26,
        speed: 0.35,
        range: 0.86,
        secs: 3.8,
        put: (S) => S.grid([-18, -15, 24, 15], 5),
      },
      // 熾火: 4連目の輪で、体じゅうが燃え、触れた物を焼く
      trait: {
        at: [-22, 8],
        speed: 0.95,
        range: 0.95,
        secs: 6.4,
        put(S) {
          S.grid([-26, -6, -18, 6], 4, disc(-22, 0, 5));
          S.grid([-6, -16, 32, 16], 5);
        },
        ready(_S, g) {
          g.chain = 3;
          g.chainT = 9;
        },
        drive(S) {
          if (S.g.loops < 1) return { dir: S.ring(-22, 0, 8) };
          // 燃えている間は、輪を閉じずに、的の中を泳ぎます
          S.g._detect = () => {};
          return { dir: S.ring(12, 0, 11) };
        },
      },
    },
    d_tokoyami: {
      // 闇衣: まとった闇が、向かってくる弾と、小さな物を喰う
      skill: {
        at: [-44, 0],
        cast: -24,
        speed: 0.75,
        range: 0.86,
        secs: 4.4,
        put: (S) => S.grid([-12, -14, 26, 14], 5),
        tick(S) {
          S.once(0.4, () => {
            for (let i = 0; i < 18; i++) S.shot(14 + (i % 6) * 5, -5 + Math.floor(i / 6) * 5, Math.PI, 7);
          });
        },
      },
      // 光喰い: 体で玉を6つ受けると、右に大きな黒い日が現れる
      trait: {
        at: [-14, -12],
        speed: 0.42,
        range: 0.86,
        secs: 6,
        put: (S) => S.grid([2, 0, 28, 20], 4.4, disc(15, 9, 11)),
        drive: () => ({ dir: 0 }),
        tick(S) {
          for (let i = 0; i < 6; i++) S.once(0.5 + i * 0.28, () => S.shot(S.head.x - 18, 6, -Math.PI / 2, 24));
        },
      },
    },
    d_void: {
      // 刻止め: 敵と弾が止まり、その間に囲んだ所が、動き出した瞬間に消える
      skill: {
        at: [-22, 7],
        cast: -8,
        speed: 0.9,
        range: 0.95,
        crawl: 0.35,
        secs: 7.6,
        put(S) {
          S.grid([-14, -14, 14, 14], 4.6, (x, z) => Math.hypot(x, z) < 5 || Math.hypot(x, z) > 9.5);
          for (const [x, z] of [
            [-2, -2],
            [3, 1],
            [-1, 3],
            [22, -8],
            [-22, -8],
            [20, 10],
          ])
            S.foe(x, z);
        },
        drive: (S) => ({ dir: S.at === undefined ? 0 : S.ring(0, 0, 6.8) }),
        tick(S) {
          for (const t of [0.1, 0.5, 5.4]) S.once(t, () => [-1, 1].forEach((k) => S.shot(k * 26, -12, k > 0 ? 2.8 : 0.35, 12)));
        },
      },
      // 無限: 喰うたびに体が伸び、3段階で太くなる(育つ様子を早回しにします)。回り終えると、裂け目が空間を切り離す
      trait: {
        at: [0, 13],
        speed: 1.5,
        range: 0.8,
        secs: 8,
        put(S) {
          for (let i = 0; i < 40; i++) S.obj(['stall', 'lantern', 'maple'][i % 3], Math.cos(1.3 - i * 0.157) * 13, Math.sin(1.3 - i * 0.157) * 13);
          S.grid([-26, -22, 26, 22], 5, (x, z) => Math.hypot(x, z) < 8 || Math.hypot(x, z) > 18);
        },
        ready(_S, g) {
          g._detect = () => {};
          // 太くなりきるまでは、裂け目を出しません
          g.trait.spinner.wait = 5.4;
        },
        drive: (S) => ({ dir: S.ring(0, 0, 13) }),
        tick(S, g, t) {
          g.trait.fed = () => {};
          g.grid.disc(g.d.x, g.d.z, 4, (o) => g._hitObj(o, 9, g.d.x, g.d.z));
          const k = Math.floor((t - 0.2) / 1.5) * 4;
          if (k > g.trait.n && k <= 12) g.trait._add(needOf(k) - g.trait.eaten);
        },
      },
      // 夢幻: ほかの龍の力を、次々に使う。体が太くなるほど、使う力も大きくなる
      dream: {
        at: [-10, 12],
        speed: 1.4,
        range: 0.82,
        secs: 11,
        crawl: 0.25,
        put(S) {
          S.grid([-34, -26, 34, 26], 4.8);
          for (const [x, z] of [
            [-24, 2],
            [20, -10],
            [6, 20],
            [26, 12],
            [-8, -20],
          ])
            S.foe(x, z);
        },
        ready(_S, g) {
          g._detect = () => {};
          g.trait.spinner.step = () => {};
          g.trait.wait = 1e9;
        },
        drive: (S) => ({ dir: S.ring(0, 0, 12) }),
        tick(S, g, t) {
          const T = g.trait;
          T.fed = () => {};
          T.wait = 1e9;
          for (const [at, n] of [
            [3.2, 5],
            [6.6, 8],
          ])
            S.once(at, () => T._add(needOf(n) - T.eaten));
          for (const [at, id] of [
            [0.7, 'kinkan'],
            [2, 'hayate'],
            [3.9, 'hyorin'],
            [5.2, 'mukaebi'],
            [7.2, 'mitsuboshi'],
            [8.6, 'okibi'],
          ])
            S.once(at, () => T.use(id));
        },
      },
    },
  };
  window.__ClipStage = ClipStage;
})();
