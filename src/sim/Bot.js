import { GOOD } from './Foes.js';
import { angDiff, inPoly } from './math.js';
import { UPGRADES } from './upgrades.js';

/** いちばん近い物を選びます。@template T @param {T[]} l 一覧 @param {{x:number,z:number}} d 場所 @returns {T|null} */
const nearest = (l, d) => l.reduce((b, q) => (!b || Math.hypot(q.x - d.x, q.z - d.z) < Math.hypot(b.x - d.x, b.z - d.z) ? q : b), null);

/**
 * 自動で遊ぶ操作役です。バランスの確認と、トレーラーの撮影に使います。
 * skill が高いほど、反応が速く、避けるのもうまくなります。
 */
export class Bot {
  /** @param {number} skill 0〜1 の腕前 @param {number} seed 種 */
  constructor(skill = 0.6, seed = 7) {
    this.skill = skill;
    this.t = 0;
    this.goal = null;
    this.dirSign = 1;
    this.input = { dir: null, dash: false };
    this.r = seed;
  }
  /** 強化を選びます。@param {import('./Game.js').Game} g ゲーム @returns {number} 選択肢の番号 */
  pick(g) {
    const pr = ['long', 'power', 'horn', 'tail', 'echo', 'pull', 'calm', 'scale', 'bolt', 'shadow', 'reson', 'wave'];
    let b = 0,
      bs = -1;
    g.choices.forEach((c, i) => {
      let s = c.evo
        ? 100
        : this.skill > 0.5
          ? 20 - pr.indexOf(c.id) * (pr.includes(c.id) ? 1 : 0) - (pr.includes(c.id) ? 0 : 14) + (UPGRADES[c.id] && g.lv[c.id] ? 6 : 0)
          : g.rng.next() * 10;
      if (s > bs) {
        bs = s;
        b = i;
      }
    });
    return b;
  }
  /**
   * いまの場所で、すぐに輪を描きはじめます。体が曲がっている側へ回るため、描きかけの輪は、そのまま閉じます。体がまっすぐなときは、世界の中央の側へ回ります。
   * @param {import('./Game.js').Game} g ゲーム
   */
  ring(g) {
    const d = g.d,
      R = Math.min(30 * d.g, (d.length * (0.55 + 0.25 * this.skill)) / 6.283),
      body = new Float32Array(10);
    d.path.sample(5, body);
    /** 頭から見て、その場所がどちら側にあるかです。@param {number} x 横 @param {number} z 奥 @returns {number} */
    const side = (x, z) => (Math.cos(d.dir) * (z - d.z) - Math.sin(d.dir) * (x - d.x)) / (Math.hypot(x - d.x, z - d.z) || 1);
    const bend = side(body[4], body[5]);
    this.dirSign = (Math.abs(bend) > 0.25 ? bend : side(0, 0)) < 0 ? -1 : 1;
    const a = d.dir + (this.dirSign * Math.PI) / 2;
    this.goal = { x: d.x + Math.cos(a) * R, z: d.z + Math.sin(a) * R, r: R };
    this.t = 9;
    this.lastLoops = g.loops;
    this.loopAt = g.time;
  }
  /** 次の入力を返します。@param {import('./Game.js').Game} g ゲーム @param {number} dt 秒 @returns {{dir:number|null,dash:boolean}} */
  think(g, dt) {
    const d = g.d;
    this.t -= dt;
    // とても長い体では、一周に時間がかかりすぎない大きさに抑えます
    const R0 = Math.min(30 * d.g, (d.length * (0.55 + 0.25 * this.skill)) / 6.283);
    if (g.loops !== this.lastLoops) {
      this.lastLoops = g.loops;
      this.t = 0;
      this.loopAt = g.time;
    }
    // 動く相手を追うと、輪が閉じないまま回りつづけることがあります。しばらく閉じないときは、相手を追わず、その場に輪を描きます
    const foe = g.nearLord(g.melee ? 110 * d.g : 1e9),
      still = foe && (g.time - (this.loopAt || 0)) % 13 > 9;
    // 影の輪の内側だけが安全な技のときは、囲むより先に、近い輪へ向かいます
    const shade = g.halt ? null : g.arts.list.find((a) => a.refuge && !a.own && a.t > 0.15);
    if (shade) {
      const q = shade.refuge(d.x, d.z);
      this.goal = { x: q.x, z: q.z, r: Math.min(q.r * 0.6, 5 * d.g * Math.max(1, (1.25 * g.st.speed) / g.st.turn)) };
      this.loopAt = g.time;
    } else if (g.guide) this.goal = { x: g.guide.x, z: g.guide.z, r: g.guide.r };
    else if (g.boss?.heads) this.goal = this._hydra(g.boss, d);
    else if (foe?.strikes) this.goal = this._giant(foe, d);
    else if (foe?.feed) this.goal = this._apex(foe, d);
    else if (still && this.goal) this.goal.r = Math.min(this.goal.r, R0);
    else if (foe) {
      const b = foe.aim(d),
        v = g.halt ? 0 : foe.serpent ? 0.55 : 0.35;
      this.goal = {
        x: b.x + (b !== foe || !foe.serpent ? b.vx : b.vx || Math.cos(b.dir) * b.def.speed) * v,
        z: b.z + (b !== foe || !foe.serpent ? b.vz : b.vz || Math.sin(b.dir) * b.def.speed) * v,
        // 光る節は体のすぐ外にあるため、体に触れない小さな輪で囲みます
        r: Math.min((d.length * 0.74) / 6.283, b === foe ? Math.max(b.r * 1.5, g.halt ? R0 * 0.6 : R0) : 11 * d.g),
      };
    } else if (this.t <= 0 || !this.goal) {
      const c = g.cluster(R0, 48 * d.g, 26);
      this.goal = c ? { x: c.x, z: c.z, r: R0 } : { x: 0, z: 0, r: R0 };
      this.t = 9;
      const a = Math.atan2(this.goal.z - d.z, this.goal.x - d.x);
      this.dirSign = Math.sin(a - d.dir) > 0 ? 1 : -1;
    }
    const G = this.goal,
      x = G.x - d.x,
      z = G.z - d.z,
      q = Math.hypot(x, z) || 1,
      to = Math.atan2(z, x);
    let dir = q > G.r * 1.25 ? to - this.dirSign * Math.asin(Math.min(1, G.r / q)) : to - this.dirSign * (Math.PI / 2 + ((G.r - q) / G.r) * 1.1);
    // 避ける向きは、腕前に応じた間隔(反応の速さ)で考え直します
    this.wait = (this.wait || 0) - dt;
    if (this.wait <= 0) {
      this.wait = 0.16 - 0.1 * this.skill;
      this.plan = g.halt ? { off: 0, escape: false } : this._steer(g, dir, this._hazards(g));
    }
    const plan = this.plan;
    dir += plan.off;
    // 敵の龍の体が目の前にあるときは、触れる前に加速します
    let cross = false;
    for (const B of g.lords) {
      if (!B.serpent) continue;
      const w = (0.75 * B.girth + g.headR + 2.2) * d.g;
      for (let i = 0; i < 70 && !cross; i++)
        for (const k of [0, 2, 4])
          if (Math.hypot(B.pts[i * 2] - d.x - Math.cos(d.dir) * k * d.g, B.pts[i * 2 + 1] - d.z - Math.sin(d.dir) * k * d.g) < w) cross = true;
    }
    const err = (1 - this.skill) * 0.5 * Math.sin(g.time * 2.3 + this.r);
    this.input.dir = dir + err;
    const save = foe && d.stamina < 0.65;
    this.input.dash =
      plan.escape ||
      cross ||
      (!save && d.stamina > (this.input.dash ? 0.25 : 0.8) && Math.abs(angDiff(d.dir, dir)) < 0.7 && (q > G.r * 1.5 || g.preview?.near > 0.2));
    // 加速しない龍は、危ないときと、主のそばや獲物の輪に入るときに、時を止めます
    if (d.still) this.input.dash = !this.input.still && g.canRoar && (plan.escape || cross || (foe && q < 34 * d.g) || (!foe && q < G.r * 1.2));
    this.input.still = d.still && this.input.dash;
    return this.input;
  }
  /**
   * 巨大な虚空ノ龍を相手にするときの行き先です。欠片を集めながら、立っている柱に輪をかけ、囲める大きさになったら、まわりを1周します。
   * @param {import('./Titan.js').VoidTitan} B 主 @param {import('./Dragon.js').Dragon} d 自分の龍 @returns {{x:number,z:number,r:number}} 回る円か、行き先
   */
  _giant(B, d) {
    const out = this._under(B, d);
    if (out) return out;
    // 外壁との間に挟まれかけたら、弧の下をくぐって、世界の中央の側へ抜けます
    const T = B.threat;
    if (T && T.near > 0.32 - 0.3 * this.skill && inPoly(d.x, d.z, T.poly)) return { x: d.x - Math.cos(T.out) * 40 * d.g, z: d.z - Math.sin(T.out) * 40 * d.g, r: 0.6 * d.g };
    const near = (l) => nearest(l, d),
      c = near(B.cols.filter((q) => !q.a.in || q.a.stay > 0.6 || q.a === this.post)),
      q = near(B.shards.filter((s) => s.t > s.fly * 0.6));
    this.post = c?.a;
    if (c && B.ripe) return { x: c.x, z: c.z, r: B.r + 2.9 * d.g };
    if (q && Math.hypot(q.x - d.x, q.z - d.z) < 24 * d.g) return { x: q.x, z: q.z, r: 0.6 * d.g };
    if (!c) return q ? { x: q.x, z: q.z, r: 0.6 * d.g } : { x: 0, z: 0, r: 12 * d.g };
    return this._graze(c, B.r, d);
  }
  /** 大きな予告の中にいるときの逃げ先です。腕前に応じた早さで気づき、いまの向きに近い外側へ抜けます。@param {object} B 予告(strikes)を持つ主 @param {import('./Dragon.js').Dragon} d 自分の龍 @returns {{x:number,z:number,r:number}|null} */
  _under(B, d) {
    const s = B.strikes.find((q) => q.left < 1.3 + 1.3 * this.skill && Math.hypot(q.x - d.x, q.z - d.z) < q.r * B.bite + 6 * d.g);
    return s ? this._away(s, d, 14 * d.g) : null;
  }
  /** ある場所から離れる行き先です。@param {{x:number,z:number}} s 離れたい場所 @param {import('./Dragon.js').Dragon} d 自分の龍 @param {number} keep いまの向きを保つ強さ(距離) @returns {{x:number,z:number,r:number}} */
  _away(s, d, keep) {
    const x = d.x - s.x + Math.cos(d.dir) * keep,
      z = d.z - s.z + Math.sin(d.dir) * keep,
      q = Math.hypot(x, z) || 1;
    return { x: d.x + (x / q) * 40 * d.g, z: d.z + (z / q) * 40 * d.g, r: 0.6 * d.g };
  }
  /** まだ囲めない太さの柱の、縁に輪をかける円です。@param {{x:number,z:number}} c 柱 @param {number} thick 柱の半径 @param {import('./Dragon.js').Dragon} d 自分の龍 @returns {{x:number,z:number,r:number}} */
  _graze(c, thick, d) {
    const w = Math.hypot(d.x - c.x, d.z - c.z) || 1,
      r = Math.min(d.length * 0.118, 15 * d.g),
      R = thick + 0.7 * r;
    return { x: c.x + ((d.x - c.x) / w) * R, z: c.z + ((d.z - c.z) / w) * R, r };
  }
  /**
   * 夢幻大蛇を相手にするときの行き先です。叩きつけと檻を避けながら、弱った首を優先して囲み、ほかは、近い首の縁に輪をかけます。
   * @param {import('./Hydra.js').Hydra} B 主 @param {import('./Dragon.js').Dragon} d 自分の龍 @returns {{x:number,z:number,r:number}} 回る円か、行き先
   */
  _hydra(B, d) {
    const out = this._under(B, d);
    if (out) return out;
    const T = B.threat;
    if (T && T.near > 0.32 - 0.3 * this.skill && inPoly(d.x, d.z, T.poly)) {
      const n = T.poly.length / 2,
        mid = (k) => T.poly.reduce((s, v, i) => (i % 2 === k ? s + v / n : s), 0);
      return this._away({ x: mid(0), z: mid(1) }, d, 10 * d.g);
    }
    const all = B.alive.filter((h) => h.cols.length),
      far = (h) => h.reach(d) - (h.ripe ? 60 * d.g : 0) - (h === this.post ? 14 * d.g : 0) - (h.move === 'stuck' ? 8 * d.g : 0),
      h = all.reduce((b, q) => (!b || far(q) < far(b) ? q : b), null);
    this.post = h;
    if (!h) return { x: 0, z: 0, r: 12 * d.g };
    return h.ripe ? { x: h.x, z: h.z, r: h.r + 2.9 * d.g } : this._graze(h, h.r, d);
  }
  /**
   * 第2の姿の虚空ノ龍を相手にするときの行き先です。近くの欠片を集めながら、相手を囲んで傷つけます。追いつめたら、丸まった全身のまわりを1周します。
   * @param {import('./Apex.js').VoidApex} B 主 @param {import('./Dragon.js').Dragon} d 自分の龍 @returns {{x:number,z:number,r:number}} 回る円か、行き先
   */
  _apex(B, d) {
    if (B.ripe) {
      const P = B.pts,
        n = P.length / 2;
      let x = 0,
        z = 0,
        r = 0;
      for (let i = 0; i < n; i++) {
        x += P[i * 2] / n;
        z += P[i * 2 + 1] / n;
      }
      for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(P[i * 2] - x, P[i * 2 + 1] - z));
      return { x, z, r: Math.min(r + 3 * d.g, d.length * 0.143) };
    }
    const q = B.shards.filter((s) => s.t > s.fly * 0.6).reduce((b, s) => (!b || Math.hypot(s.x - d.x, s.z - d.z) < Math.hypot(b.x - d.x, b.z - d.z) ? s : b), null);
    if (q && B.ready < 1 && !B.tired && Math.hypot(q.x - d.x, q.z - d.z) < 26 * d.g) return { x: q.x, z: q.z, r: 0.6 * d.g };
    return { x: B.x, z: B.z, r: Math.min(d.length * 0.118, 15 * d.g) };
  }
  /**
   * 近くの危険を集めます。腕前が低いほど、見落としが増えます。
   * @param {import('./Game.js').Game} g ゲーム @returns {Array<{x:number,z:number,vx:number,vz:number,r:number,t0:number,t1:number}>} 円の一覧。t0〜t1 秒の間だけ危険です
   */
  _hazards(g) {
    const d = g.d,
      hr = g.headR * d.g,
      see = (14 + 18 * this.skill) * d.g,
      out = [];
    const put = (x, z, vx, vz, r, t0 = 0, t1 = 9) => {
      if (Math.hypot(x - d.x, z - d.z) < see + r) out.push({ x, z, vx, vz, r, t0, t1 });
    };
    for (const b of g.bullets) put(b.x, b.z, b.vx, b.vz, hr + (b.k || 1) * 0.8 * d.g);
    for (const e of g.foes.list) if (e.kind !== 'swarm' && !GOOD.has(e.kind)) put(e.x, e.z, e.vx, e.vz, e.r + hr + 0.6 * d.g);
    for (const s of g.zones) put(s.x, s.z, 0, 0, s.r + 1.2 * d.g, s.dur - s.t - 0.12, s.dur - s.t + 0.05);
    for (const B of g.lords)
      if (B.strikes) for (const s of B.strikes) put(s.x, s.z, 0, 0, s.r + hr + 1.5 * d.g, s.left - 0.15, s.left + 0.1);
      else if (!B.serpent) put(B.x, B.z, B.vx, B.vz, B.r * 0.75 + hr + 1.5 * d.g);
      // 息があるうちは、体を加速で突き抜けます。息が切れそうなときだけ避けます
      else if ((d.still && !g.canRoar) || (d.stamina < 0.3 && !d.dashing))
        for (let i = 0; i < 70; i += 2) put(B.pts[i * 2], B.pts[i * 2 + 1], 0, 0, (0.8 * B.girth + 1.9) * d.g);
    return out;
  }
  /**
   * 行きたい向きのまわりを試し、当たらない進み方を選びます。
   * @param {import('./Game.js').Game} g ゲーム @param {number} want 行きたい向き @param {Array<object>} hz 危険の一覧 @returns {{off:number,escape:boolean}} 行きたい向きからのずれと、加速で逃げるべきか
   */
  _steer(g, want, hz) {
    const d = g.d,
      T = 0.3 + 0.65 * this.skill,
      turn = 3.2 * g.st.turn,
      sp = 25 * g.st.speed * d.g;
    let best = null;
    for (const o of [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.8, -1.8, 2.6, -2.6]) {
      let a = d.dir,
        x = d.x,
        z = d.z,
        hit = 9;
      const to = want + o;
      for (let t = 0.05; t <= T && hit === 9; t += 0.05) {
        const df = angDiff(a, to);
        a += Math.max(-turn * 0.05, Math.min(turn * 0.05, df));
        x += Math.cos(a) * sp * 0.05;
        z += Math.sin(a) * sp * 0.05;
        for (const h of hz) {
          if (t < h.t0 || t > h.t1) continue;
          const u = h.x + h.vx * t - x,
            v = h.z + h.vz * t - z;
          if (u * u + v * v < h.r * h.r) {
            hit = t;
            break;
          }
        }
        // 端の龍には、触れると鱗が割れます
        if (hit === 9 && (g.rim.left(x, z) < (g.headR + 1.5) * d.g || this._swept(g, x, z, t))) hit = t;
      }
      const cost = (hit === 9 ? 0 : 10 - hit * 6) + Math.abs(o);
      if (!best || cost < best.cost) best = { cost, off: o, hit };
      if (o === 0 && hit === 9) break;
    }
    return { off: best.off, escape: best.hit < 0.22 && this.skill > 0.2 };
  }
  /** 衝撃波・光線・龍の技が、t 秒後にその場所を通るかを調べます。@returns {boolean} */
  _swept(g, x, z, t) {
    const w = 1.6 * g.d.g;
    if (g.arts.danger(x, z, t, g.headR * g.d.g + 0.7 * g.d.g)) return true;
    for (const s of g.rings) {
      const r = Math.hypot(x - s.x, z - s.z);
      if (Math.abs(r - (s.r + s.s * t)) < w) {
        const a = Math.atan2(z - s.z, x - s.x) - s.a;
        if (((a % 2.0944) + 2.0944) % 2.0944 > s.gap - 0.05) return true;
      }
    }
    for (const s of g.beams) {
      const live = s.t + t - s.warn;
      if (live < -0.1 || live > s.dur) continue;
      const a = s.a + s.w * Math.min(t, Math.max(0, live)),
        u = (x - s.src.x) * Math.cos(a) + (z - s.src.z) * Math.sin(a),
        v = Math.abs(-(x - s.src.x) * Math.sin(a) + (z - s.src.z) * Math.cos(a));
      if (u > 0 && v < 1.4 * w * (s.k || 1)) return true;
    }
    return false;
  }
}
