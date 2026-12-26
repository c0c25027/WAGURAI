import { angDiff, clamp } from './math.js';

/** 敵の種類ごとの基本値です。r は半径、hp は囲みに耐える量です。 */
export const FOE = {
  chaser: { r: 1.5, hp: 1, sp: 13.5, xp: 2.5 },
  shooter: { r: 1.8, hp: 1, sp: 8, xp: 3 },
  charger: { r: 1.9, hp: 1.5, sp: 7, xp: 4 },
  swarm: { r: 0.95, hp: 0.5, sp: 11, xp: 1.6 },
  mine: { r: 2.2, hp: 1.5, sp: 2.4, xp: 4 },
  gold: { r: 1.7, hp: 1, sp: 19, xp: 25 },
  lamp: { r: 1.4, hp: 0.2, sp: 11, xp: 5 },
};
/** 頭で触れても傷つかない、囲むと得をするものです。敵の数や、敵をねらう技には数えません。 */
export const GOOD = new Set(['gold', 'lamp']);
/** 弱った敵(技で体力が尽きかけた敵)の、速さの倍率です。撃たず、突進せず、頭に触れても傷を負わせません。 */
const WEAK_SPEED = 0.35;
/** 無限龍戦に出る、龍ではない敵の量です。cap は数の上限、wait は現れる間隔の倍率です。小さな自分が、はじめに喰って育つための獲物にもなります。 */
const HORDE = { cap: 0.7, wait: 1.5 };

/** 敵の群れを動かすクラスです。出現・行動・弾の発射を受け持ちます。 */
export class Foes {
  /** @param {import('./Game.js').Game} game ゲーム本体 */
  constructor(game) {
    this.game = game;
    this.list = [];
    this.spawnT = 6;
    this.goldT = 24;
    this.id = 1;
  }
  /** 世界が変わるときに、すべての敵を消します。 */
  clear() {
    this.list.length = 0;
    this.spawnT = 7;
    this.goldT = 26;
  }
  /**
   * 敵を1体加えます。
   * @param {string} kind 種類 @param {number} x 位置X @param {number} z 位置Z @returns {object} 敵
   */
  add(kind, x, z) {
    const f = FOE[kind],
      e = {
        id: this.id++,
        kind,
        x,
        z,
        vx: 0,
        vz: 0,
        r: f.r * Math.pow(this.game.d.g, 0.55),
        hp: f.hp * (1 + this.game.loop * 0.5),
        t: this.game.rng.range(0, 2),
        a: this.game.rng.range(0, 6.28),
        born: 0,
        cold: 0,
        weak: false,
        /** 直前に、自分の体に触れたかどうかです。 */
        touch: false,
        st: 0,
        seed: this.game.rng.next(),
      };
    this.list.push(e);
    return e;
  }
  /** 画面の外の、龍から離れた場所を選びます。@returns {[number,number]} 位置 */
  edge() {
    const g = this.game,
      d = g.d;
    for (let i = 0; i < 12; i++) {
      const a = g.rng.range(0, 6.283),
        R = 52 * d.g,
        x = d.x + Math.cos(a) * R,
        z = d.z + Math.sin(a) * R;
      if (Math.hypot(x, z) < g.stage.arena * 0.98) return [x, z];
    }
    const a = Math.atan2(-d.z, -d.x);
    return [d.x + Math.cos(a) * 52 * d.g, d.z + Math.sin(a) * 52 * d.g];
  }
  /** 出現の間隔と数を、世界と満ち具合に合わせて決めます。@param {number} dt 秒 */
  spawn(dt) {
    const g = this.game,
      si = g.stageIndex,
      heat = si * 1.4 + g.gauge * 2.4 + g.loop * 1.5 + (g.melee ? 1 + g.melee.wave * 0.5 : 0);
    // 巨大な虚空ノ龍とは、体当たりと欠片だけに集中できるように、敵を出しません。夢幻大蛇には、小龍が従います。界の龍とは一騎討ちです。深い界でだけ、少しの敵が混ざります
    const duel = g.phase === 'omen' || !!g.boss?.def.arts;
    if (g.tutorial < 3 || g.boss?.feed || g.boss?.heads || (duel && si < 4 && !g.loop)) return;
    this.spawnT -= dt;
    this.goldT -= dt;
    const first = si === 0 && !g.loop && !g.melee; // 最初の界だけは、敵をゆっくり出します
    // 世界が広いほど、敵を多く出し、まばらになるのを防ぎます
    const crowd = g.hard.foes * (g.melee || first ? 1 : 1.25 * (g.stage.arena / g.stage.base));
    const cap = Math.min(110, ((first ? 6 : 14) + heat * 9) * crowd) * (g.melee ? HORDE.cap : duel ? 0.2 : g.boss ? 0.45 : 1);
    if (this.spawnT <= 0) {
      this.spawnT = (Math.max(1.1, (first ? 6.4 : 4.6) - heat * 0.42) / Math.sqrt(crowd)) * (g.melee ? HORDE.wait : duel ? 2.6 : g.boss ? 1.9 : 1);
      const w = Object.entries(g.stage.foes);
      let r = g.rng.next() * w.reduce((s, q) => s + q[1], 0),
        kind = w[0][0];
      for (const [k, v] of w) {
        r -= v;
        if (r <= 0) {
          kind = k;
          break;
        }
      }
      const [x, z] = this.edge(),
        n = kind === 'swarm' ? 9 + Math.floor(heat * 1.3) : kind === 'chaser' ? (first ? 2 : 3) + Math.floor(heat * 0.7) : 1 + Math.floor(heat * 0.34);
      // 弱った敵は危なくないため、数の上限には半分だけ数えます
      let load = this.list.reduce((s, e) => s + (GOOD.has(e.kind) ? 0 : e.weak ? 0.5 : 1), 0);
      for (let i = 0; i < n && load < cap && this.list.length < 110; i++, load++)
        this.add(kind, x + g.rng.range(-7, 7) * g.d.g, z + g.rng.range(-7, 7) * g.d.g);
    }
    if (this.goldT <= 0 && !g.boss) {
      this.goldT = 38;
      const [x, z] = this.edge();
      this.add('gold', x, z).life = 22;
      g.emit('gold', { x, z });
    }
  }
  /** すべての敵を1ステップ動かします。@param {number} dt 秒 */
  update(dt) {
    const g = this.game,
      d = g.d,
      sc = Math.pow(d.g, 0.8),
      A = g.stage.arena,
      body = g.bodyPts,
      bn = g.bodyN,
      br = 1.5 * d.g * d.size,
      /** 体の点の間隔です。遠い点を飛ばして調べるために使います。 */
      gap = (d.length / (bn - 1)) * 2,
      chill = 4 * d.g;
    let cx = 0,
      cz = 0,
      cn = 0;
    for (const e of this.list)
      if (e.kind === 'swarm') {
        cx += e.x;
        cz += e.z;
        cn++;
      }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i],
        f = FOE[e.kind];
      e.born += dt;
      e.t += dt;
      e.cold = Math.max(0, e.cold - dt);
      e.ice = Math.max(0, (e.ice || 0) - dt);
      if (e.life !== undefined && (e.life -= dt) <= 0) {
        this.list.splice(i, 1);
        g.emit('vanish', { x: e.x, z: e.z });
        continue;
      }
      if (e.weak) e.st = 0;
      e.touch = e.near = false;
      let k = e.ice > 0 ? 0 : e.cold > 0 ? 0.12 : e.weak ? WEAK_SPEED : 1,
        dx = d.x - e.x,
        dz = d.z - e.z,
        dist = Math.hypot(dx, dz) || 1,
        to = Math.atan2(dz, dx);
      let sp = f.sp * sc * (GOOD.has(e.kind) ? 1 : g.hard.sp),
        a = to;
      if (e.kind === 'shooter') {
        const R = 30 * d.g;
        a = dist < R * 0.8 ? to + Math.PI * 0.8 : dist < R * 1.25 ? to + (Math.PI / 2) * (e.seed > 0.5 ? 1 : -1) : to;
        if (e.t > 3.2 && dist < R * 1.7 && k === 1) {
          e.t = g.rng.range(-0.6, 0.4);
          g.shoot(e.x, e.z, to, 16 * sc);
          if (g.stageIndex > 3) {
            g.shoot(e.x, e.z, to + 0.22, 15 * sc);
            g.shoot(e.x, e.z, to - 0.22, 15 * sc);
          }
        }
      } else if (e.kind === 'charger') {
        if (e.ice > 0) e.st = e.t = 0;
        else if (e.st === 0) {
          if (dist < 34 * d.g && e.t > 1.6 && !e.weak) {
            e.st = 1;
            e.t = 0;
            e.a = to;
            g.emit('warn', { x: e.x, z: e.z });
          }
        } else if (e.st === 1) {
          sp = 0;
          e.a += angDiff(e.a, to) * dt * 2;
          a = e.a;
          if (e.t > 0.75) {
            e.st = 2;
            e.t = 0;
          }
        } else {
          sp = 46 * sc;
          a = e.a;
          if (e.t > 0.75) {
            e.st = 0;
            e.t = 0;
          }
        }
      } else if (e.kind === 'mine') {
        if (e.t > 4.6 && dist < 60 * d.g && k === 1) {
          e.t = 0;
          const n = 8 + Math.min(6, g.stageIndex);
          for (let q = 0; q < n; q++) g.shoot(e.x, e.z, (q / n) * 6.283 + e.seed * 6, 11 * sc);
        }
      } else if (e.kind === 'swarm') {
        const ga = Math.atan2(cz / cn - e.z, cx / cn - e.x),
          q = Math.sin(g.time * 0.7 + e.seed * 2) * 1.2;
        a = dist < 16 * d.g ? to + Math.PI : Math.hypot(cz / cn - e.z, cx / cn - e.x) > 9 * d.g ? ga : to + q + 1.2;
      } else if (e.kind === 'gold') {
        a = dist < 42 * d.g ? to + Math.PI + Math.sin(g.time * 1.7 + e.seed * 6) * 0.9 : e.a;
        const q = Math.hypot(e.x, e.z);
        if (q > A * 0.9) a = Math.atan2(-e.z, -e.x) + 0.7;
      } else if (e.kind === 'lamp') {
        // 前の灯について歩きます。前がいなくなったら、その灯が先頭になります
        const h = e.head && e.head.hp > 0 && this.list.includes(e.head) ? e.head : null;
        if (h) {
          const q = Math.hypot(h.x - e.x, h.z - e.z);
          a = Math.atan2(h.z - e.z, h.x - e.x);
          k *= clamp((q / (3.5 * d.g) - 0.55) * 2.2, 0, 1.7);
        } else {
          // 現れてしばらくは、龍の近くまで寄ってきます。そのあとは、そのまま通りすぎます
          if (e.born < 7 && dist > 20 * d.g) e.a += clamp(angDiff(e.a, to), -1, 1) * 1.6 * dt;
          e.a += Math.sin(g.time * 0.8 + e.seed * 6) * 0.35 * dt;
          if (Math.hypot(e.x, e.z) > A * 0.88) e.a += clamp(angDiff(e.a, Math.atan2(-e.z, -e.x)), -1, 1) * 2 * dt;
          a = e.a;
        }
      }
      const tx = Math.cos(a) * sp * k,
        tz = Math.sin(a) * sp * k,
        m = 1 - Math.exp(-dt * (e.kind === 'charger' && e.st === 2 ? 20 : 3.4));
      e.vx += (tx - e.vx) * m;
      e.vz += (tz - e.vz) * m;
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.dir = Math.atan2(e.vz, e.vx);
      const q = Math.hypot(e.x, e.z);
      if (q > A) {
        e.x *= A / q;
        e.z *= A / q;
      }
      const R = br + e.r;
      for (let j = 3; j < bn; j++) {
        const ox = e.x - body[j * 2],
          oz = e.z - body[j * 2 + 1],
          o2 = ox * ox + oz * oz;
        if (o2 < R * R && o2 > 1e-4) {
          const o = Math.sqrt(o2);
          e.x += (ox / o) * (R - o);
          e.z += (oz / o) * (R - o);
          e.touch = true;
          if (d.st.phoenix) g.hitFoe(e, 3 * dt, 'fire');
        }
        if (o2 < (R + chill) ** 2) e.near = true;
        else j += Math.floor((Math.sqrt(o2) - R - chill) / gap);
      }
      const near = GOOD.has(e.kind) || e.kind === 'swarm' ? e.r + 1.35 * d.g : e.r * 0.85 + g.headR * d.g;
      if (dist < near && e.born > 0.6) {
        if (e.weak || e.ice > 0) {
          // 弱った敵と凍った敵は、頭で押しのけます
          e.x -= (dx / dist) * 14 * d.g * dt;
          e.z -= (dz / dist) * 14 * d.g * dt;
        } else if (GOOD.has(e.kind) || e.kind === 'swarm') {
          g.hitFoe(e, 9, 'bite');
        } else if (d.dashing && d.st.gale) {
          g.hitFoe(e, 1.5 * d.st.gale, 'dash');
          e.vx = -dx * 3;
          e.vz = -dz * 3;
        } else g.hurt(e.kind);
      }
      if (e.hp <= 0) {
        const at = this.list.indexOf(e);
        if (at >= 0) this.list.splice(at, 1);
      }
    }
    // 敵どうしが重ならないように、近い相手だけ少し離します
    const L = this.list;
    for (let i = 0; i < L.length; i++)
      for (let j = i + 1; j < Math.min(L.length, i + 14); j++) {
        const a = L[i],
          b = L[j],
          x = a.x - b.x,
          z = a.z - b.z,
          D = a.r + b.r,
          o = x * x + z * z;
        if (o < D * D && o > 1e-5) {
          const s = Math.sqrt(o),
            p = clamp((D - s) * 0.5, 0, 1);
          a.x += (x / s) * p;
          a.z += (z / s) * p;
          b.x -= (x / s) * p;
          b.z -= (z / s) * p;
        }
      }
  }
}
