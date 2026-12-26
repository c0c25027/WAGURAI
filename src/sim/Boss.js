import { angDiff, clamp } from './math.js';

/** 技で減らせる体力の下限です。最後の一撃は、体で囲む必要があります。 */
const BRINK = 0.05;

/**
 * 世界の番人(中ボス)です。世界の途中で現れ、行動の型(pat)を順に使います。
 * 体力は「囲んだ回数」に近い単位で、囲む輪が強いほど早く減ります。
 * 世界の最後に現れる敵の龍は、このクラスを継いだ Rival です。
 */
export class Boss {
  /** @param {import('./Game.js').Game} game ゲーム本体 @param {object} def 定義 @param {number} x 位置X @param {number} z 位置Z */
  constructor(game, def, x, z) {
    this.game = game;
    this.def = def;
    this.x = x;
    this.z = z;
    this.max = def.hp * (def.head||def.apex||def.vast||(game.melee&&!def.lord)?1:1.2) * (1 + game.loop * 0.25) * game.hard.hp;
    this.hp = this.max;
    this.r = def.r * Math.pow(game.d.g, 0.7);
    if(def.pat && !def.arts && !def.head){
      this.wardenRadius=Math.max(this.r,Math.min(game.d.length/6.283*1.03,14*game.d.g)/1.12);
      this.r=this.wardenRadius;
    }
    /** 初めて会う番人の手加減です。技の数と速さを減らし、予告と間を長くします(輪廻の旅では効きません)。 */
    this.gentle = !!def.gentle && !game.loop;
    this.dir = 0;
    this.t = 0;
    this.patT = -1.6;
    this.pi = 0;
    this.pat = null;
    this.stagger = 0;
    this.dead = false;
    this.hits = 0;
    this.fire = 0;
    this.spin = 0;
    this.vx = 0;
    this.vz = 0;
    this.pullF = 0;
    /** 龍の形をした主だけが持つ、体の道筋です(番人は null です)。 */
    this.serpent = null;
  }
  /** 体力が半分以下かどうかです。@returns {boolean} */
  get rage() {
    return this.hp <= this.max * 0.5;
  }
  /** 囲むべき相手です。@returns {object} 位置(x・z)と動きを持つもの */
  aim() {
    return this;
  }
  /**
   * 閉じた輪に、どれだけ捕らえられたかです。
   * @param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @param {string} src 原因 @returns {number} 0(捕らえていない)〜1
   */
  caught(inside, src) {
    if (this.t <= 0.6 || this.stagger > (src === 'echo' ? -1 : 0.6)) return 0;
    return inside(this.x, this.z) ? 1 : this._partly(inside);
  }
  /** 中心が輪の外にあるときに、体のどれだけが捕らえられたかです。番人は、丸ごとでなければ捕らえられません。@param {Function} _inside 内側かを調べる関数 @returns {number} */
  _partly(_inside) {
    return 0;
  }
  /** 技が当たったときに呼ばれます。どれだけ当てても、わずかに体力が残ります。@param {number} dmg 減る量 */
  wound(dmg) {
    if (this.dead || this.hp <= BRINK) return;
    this.hp = Math.max(BRINK, this.hp - dmg);
    if (this.hp <= BRINK) this.game.emit('brink', { x: this.x, z: this.z, name: this.def.name });
  }
  /** 体の輪1つで減らせる体力の上限です。番人には、上限がありません。@returns {number} */
  get most() {
    return Infinity;
  }
  /** 別の龍の輪に囲まれたときに呼ばれます。 */
  coiled() {
    this.wound(0.5);
  }
  /**
   * 囲まれたときに呼ばれます。
   * @param {number} dmg 減る量 @param {boolean} [main] 自分の体で閉じた輪なら真。偽なら、とどめは刺せません
   */
  hit(dmg, main = true) {
    const g = this.game;
    if (main) this.hp -= dmg;
    else this.wound(dmg);
    this.hits++;
    this.stagger = 1.5;
    this.pat = null;
    this.patT = -0.5;
    if (this.hp <= 0) {
      this.dead = true;
      return;
    }
    const n = this.gentle ? 5 : 8 + g.stageIndex,
      sc = Math.pow(g.d.g, 0.8) * (this.gentle ? 0.65 : 1);
    for (let i = 0; i < n; i++) g.shoot(this.x, this.z, (i / n) * 6.283, 12 * sc);
  }
  /** 1ステップ動かします。@param {number} dt 秒 */
  update(dt) {
    if(this.wardenRadius)this.r+=(this.wardenRadius*(.46+.54*Math.max(0,this.hp/this.max))-this.r)*(1-Math.exp(-dt*3));
    const g = this.game,
      d = g.d;
    this.t += dt;
    this.pullF = 0;
    this.cold = Math.max(0, (this.cold || 0) - dt);
    if (this.stagger > 0) {
      this.stagger -= dt;
      return;
    }
    const dx = d.x - this.x,
      dz = d.z - this.z,
      to = Math.atan2(dz, dx),
      dist = Math.hypot(dx, dz),
      sc = Math.pow(g.d.g, 0.8),
      slow = g.st.heavy;
    if (!this.pat) {
      const want = dist > 24 * d.g ? to : to + 1.9,
        sp = this.def.speed * sc * (this.rage && !this.gentle ? 1.2 : 1);
      this.vx += (Math.cos(want) * sp - this.vx) * dt * 1.6;
      this.vz += (Math.sin(want) * sp - this.vz) * dt * 1.6;
      this.patT += dt;
      if (this.patT > (this.gentle ? 2.8 : this.rage ? 1.1 : 1.6) / g.hard.pace) {
        this.pat = this.def.pat[this.pi++ % this.def.pat.length];
        this.patT = 0;
        // 手加減のある番人は、構えを見せてから技を出します
        this.fire = this.gentle ? 0.8 : 0;
        if (this.gentle && this.pat !== 'summon') g.emit('warn', { x: this.x, z: this.z });
        this.spin = to;
        this.n = 0;
        g.emit('bossPat', { pat: this.pat, x: this.x, z: this.z });
      }
    } else {
      this.patT += dt;
      this.fire -= dt;
      if (this._run(this.pat, dt, to, dist, sc)) {
        this.pat = null;
        this.patT = 0;
      }
    }
    this.x += this.vx * slow * dt;
    this.z += this.vz * slow * dt;
    this.dir += angDiff(this.dir, to) * dt * 2;
    const q = Math.hypot(this.x, this.z),
      A = g.stage.arena * 0.82;
    if (q > A) {
      this.x *= A / q;
      this.z *= A / q;
    }
    if (dist < this.r * 0.75 + g.headR * d.g) g.hurt('boss');
  }
  /** 行動の型を1ステップ進めます。@returns {boolean} 終わったら真 */
  _run(p, dt, to, dist, sc) {
    const g = this.game,
      d = g.d,
      E = this.gentle,
      R = this.rage && !E;
    const slow = () => {
      this.vx *= 1 - dt * 3;
      this.vz *= 1 - dt * 3;
    };
    if (p === 'fan') {
      slow();
      if (this.fire <= 0) {
        this.fire = 0.7;
        const n = E ? 3 : R ? 5 : 4;
        for (let i = 0; i < n; i++) g.shoot(this.x, this.z, to + (i - (n - 1) / 2) * (E ? 0.32 : 0.2), (E ? 9.5 : 15.5) * sc);
        this.n++;
      }
      return this.n >= (E ? 1 : R ? 3 : 2);
    }
    if (p === 'spiral') {
      slow();
      if (this.fire <= 0) {
        this.fire = 0.16;
        this.spin += 0.36;
        const m = R ? 3 : 2;
        for (let i = 0; i < m; i++) g.shoot(this.x, this.z, this.spin + (i / m) * 6.283, 12 * sc);
      }
      return this.patT > 3.2;
    }
    if (p === 'flare') {
      if (this.fire <= 0) {
        this.fire = 1.2;
        const a0 = g.rng.range(0, 6.283);
        for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) g.shoot(this.x, this.z, a0 + k * 2.094 + i * 0.05, (10 + i * 1.7) * sc);
      }
      return this.patT > 3.4;
    }
    if (p === 'mortar') {
      slow();
      if (this.fire <= 0) {
        this.fire = 0.45;
        const lead = 0.8;
        g.zone(
          d.x + Math.cos(d.dir) * d.speed * lead * g.rng.range(0.2, 1.1) + g.rng.range(-9, 9) * d.g,
          d.z + Math.sin(d.dir) * d.speed * lead * g.rng.range(0.2, 1.1) + g.rng.range(-9, 9) * d.g,
          4.8 * d.g,
          1.3,
        );
        this.n++;
      }
      return this.n > (R ? 7 : 5);
    }
    if (p === 'ring' || p === 'stomp') {
      slow();
      if (this.fire <= 0) {
        this.fire = p === 'stomp' ? 1.35 : 1.5;
        g.ringWave(this.x, this.z, (E ? 13 : p === 'stomp' ? 24 : 22) * sc, E ? 1.25 : 0.78);
        g.emit('stomp', { x: this.x, z: this.z });
        this.n++;
      }
      return this.n >= (R ? 2 : 1) && this.fire < 0.3;
    }
    if (p === 'beam') {
      slow();
      if (!this.n) {
        this.n = 1;
        const s = g.rng.next() < 0.5 ? 1 : -1;
        const m = R ? 2 : 1;
        for (let i = 0; i < m; i++) g.beam(this, to + 0.9 * -s + (i / m) * 6.283, s * 0.55, 1.3, 2.4);
      }
      return this.patT > 3.8;
    }
    if (p === 'charge') {
      if (this.patT < 0.9) {
        slow();
        this.spin = to;
        if (!this.n) {
          this.n = 1;
          g.emit('warn', { x: this.x, z: this.z, big: 1 });
        }
      } else {
        this.vx = Math.cos(this.spin) * 40 * sc;
        this.vz = Math.sin(this.spin) * 40 * sc;
      }
      if (this.patT > 1.9) {
        this.vx *= 0.1;
        this.vz *= 0.1;
        return true;
      }
      return false;
    }
    if (p === 'summon') {
      slow();
      if (!this.n) {
        this.n = 1;
        const w = Object.keys(g.stage.foes);
        for (let i = 0; i < (E ? 2 : R ? 5 : 3); i++) {
          const a = (i / 5) * 6.283;
          g.foes.add(g.rng.pick(w), this.x + Math.cos(a) * (this.r + 5), this.z + Math.sin(a) * (this.r + 5));
        }
      }
      return this.patT > 0.9;
    }
    if (p === 'pull') {
      slow();
      this.pullF = clamp(this.patT, 0, 1) * (R ? 13 : 10) * sc;
      if (this.fire <= 0) {
        this.fire = 0.65;
        g.shoot(this.x, this.z, to + g.rng.range(-0.8, 0.8), 12 * sc);
      }
      return this.patT > 4.2;
    }
    return true;
  }
}
