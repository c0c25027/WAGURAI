import { Assets } from '../Assets.js';

/**
 * 効果音とBGMを鳴らすクラスです。
 * audio/sfx/名前.ogg と audio/bgm/名前.ogg を読みます。同じ名前のファイルを置き換えると、音を差し替えられます。
 */
export class GameAudio {
  /** @param {object} set 音量の設定 */
  constructor(set) {
    this.set = set;
    this.buf = {};
    this.ctx = null;
    this.cur = null;
    this.last = {};
    this.log = null;
    this.want = null;
  }
  /** 音の仕組みを始めます。最初の操作のあとに呼びます。 */
  start() {
    this.asked = performance.now();
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const C = window.AudioContext;
    if (!C) return;
    this.ctx = new C();
    this.out = this.ctx.createDynamicsCompressor();
    this.out.threshold.value = -12;
    this.out.ratio.value = 5;
    this.out.connect(this.ctx.destination);
    this.gS = this.ctx.createGain();
    this.gB = this.ctx.createGain();
    this.lp = this.ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 20000;
    this.bus = this.ctx.createGain();
    this.gB.connect(this.bus).connect(this.lp);
    this.lp.connect(this.out);
    this.gS.connect(this.out);
    this.apply();
    this._load();
  }
  /** 音を止めておきます。start で、続きから鳴ります。 */
  rest() {
    this.ctx?.suspend();
  }
  /** 音量の設定を反映します。 */
  apply() {
    if (!this.ctx) return;
    this.gS.gain.value = this.set.master * this.set.sfx * 0.25;
    this.gB.gain.value = this.set.master * this.set.bgm * 0.12;
  }
  /** すべての音を読み込みます。 */
  async _load() {
    let list;
    try {
      list = await Assets.json('audio/list.json');
    } catch {
      return;
    }
    this.vol = list.vol || {};
    const get = async (k) => {
      try {
        this.buf[k] = await this.ctx.decodeAudioData(await Assets.bytes(`audio/${k}.ogg`));
        if (this.want && k.startsWith(`bgm/${this.want[0]}`)) this.music(...this.want, true);
      } catch {
        /* 読めない音は、鳴らさずに進めます */
      }
    };
    await Promise.all(list.files.filter((k) => k.startsWith('sfx/')).map(get));
    for (const k of list.files.filter((q) => q.startsWith('bgm/'))) await get(k);
  }
  /**
   * 効果音を鳴らします。
   * @param {string} k 名前 @param {number} [v] 音量 @param {number} [rate] 速さ @param {number} [pan] 左右(-1〜1) @param {number} [gap] 続けて鳴らさない秒数
   */
  play(k, v = 1, rate = 1, pan = 0, gap = 0.03) {
    if (this.log) {
      const t = this.log.t;
      if (t - (this.last[k] ?? -9) >= gap) {
        this.last[k] = t;
        this.log.ev.push([t, k, v, rate, pan]);
      }
      return;
    }
    const b = this.buf[`sfx/${k}`];
    if (!this.ctx || !b) return;
    // ブラウザが音を許していない間の分は、ためずに捨てます。許された瞬間に、まとめて鳴るのを防ぐためです
    if (this.ctx.state !== 'running' && performance.now() - this.asked > 300) return;
    const t = this.ctx.currentTime;
    if (t - (this.last[k] ?? -9) < gap) return;
    this.last[k] = t;
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain(),
      p = this.ctx.createStereoPanner();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = v * (this.vol[k] ?? 1);
    p.pan.value = Math.max(-1, Math.min(1, pan));
    s.connect(g).connect(p).connect(this.gS);
    s.start();
  }
  /**
   * BGMを切り替えます。基本の層と、激しい層を同時に流します。
   * @param {string} name 曲名 @param {number} [heat] 激しい層の量(0〜1) @param {boolean} [force] 読みこみ直後の呼び出し
   */
  music(name, heat = 0, force = false) {
    if (this.log && !force) this.log.ev.push([this.log.t, `bgm:${name}`, heat, 1, 0]);
    this.want = [name, heat];
    if(this.inFilm && name!=="title" && name!=="ending")return;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.cur?.name === name && this.cur.src.length && !force) {
      this.heat(heat);
      return;
    }
    const a = this.buf[`bgm/${name}`],
      h = this.buf[`bgm/${name}_x`];
    if (!a) { this._stop(0.32); return; }
    if (this.cur?.name === name && this.cur.src.length === (h ? 2 : 1)) return;
    this._stop(0.48);
    const at = t + 0.05,
      src = [],
      gs = [];
    for (const [b, v] of [
      [a, 1],
      [h, heat],
    ]) {
      if (!b) continue;
      const s = this.ctx.createBufferSource(),
        g = this.ctx.createGain();
      s.buffer = b;
      s.loop = name !== 'ending' && name !== 'title';
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 1.4);
      s.connect(g).connect(this.gB);
      this._trackLoop(s);
      s.start(at,this._offset(name,a));
      src.push(s);
      gs.push(g);
    }
    this.cur = { name, src, gs, at, offset:this._offset(name,a) };
    src[0].onended = () => { if (this.cur?.src === src) this.cur = null; };
  }
  /** 激しい層の量を変えます。@param {number} v 0〜1 */
  heat(v) {
    if (this.want) this.want[1] = v;
    if (this.log) this.log.heat?.push([this.log.t, v]);
    if (this.cur?.gs[1]) this.cur.gs[1].gain.setTargetAtTime(v, this.ctx.currentTime, 0.5);
  }
  /** 曲をこもらせます(止まっている間に使います)。@param {boolean} on こもらせるか */

  // BGM 専用のフェーダー。操作音・予告音には影響させない。
  _trackLoop(source) {
    if(!source.loop)return;
    const loops=this.loops??=new Set();
    loops.add(source);
    source.addEventListener?.('ended',()=>loops.delete(source),{once:true});
  }
  filmStart() {
    if(this.inFilm)return;
    this.inFilm=true;
    const c=this.cur;
    if(c?.src[0].loop){
      this.pausedTrack={name:c.name,offset:c.offset+Math.max(0,this.ctx.currentTime-c.at)};
      this.cur=null;
    }
    // クロスフェードで消えかけている旧曲も、基本層と激しい層を両方止める。
    for(const source of this.loops||[]){
      source.disconnect?.();
      source.stop(this.ctx.currentTime);
    }
    this.loops?.clear();
  }
  filmEnd(resume) {
    if(!this.inFilm)return;
    this.inFilm=false;
    const wanted=this.want;
    if(resume && wanted && wanted[0]!=='ending' && wanted[0]!=='title'){
      this.music(wanted[0],wanted[1],true);
    }else if(!resume && wanted && wanted[0]!=='ending' && wanted[0]!=='title')this.want=null;
    this.pausedTrack=null;
  }
  _offset(name,buffer) {
    return this.pausedTrack?.name===name&&buffer.duration ? this.pausedTrack.offset%buffer.duration : 0;
  }
  scene(state, game, film, hidden) {
    if (!this.bus) return;
    const level = hidden || state==='pause' ? 0 :
      state==='choose' ? 0.22 : state==='over' ? 0.48 :
      state==='title' ? 0.65 : game?.over ? 0 :
      film ? (this.want?.[0]==='ending' ? 0.48 : 0) :
      game?.phase==='omen' ? 0.12 : game?.phase==='ascend' ? 0.45 :
      game?.phase==='boss' ? 1 : 0.73;
    if (this.level === level) return;
    this.level = level;
    this.bus.gain.setTargetAtTime(level,this.ctx.currentTime,level===0?0.045:0.28);
  }
  muffle(on) {
    if (this.ctx) this.lp.frequency.setTargetAtTime(on ? 620 : 20000, this.ctx.currentTime, 0.12);
  }
  /** 今の曲を、少しずつ消します。@param {number} s 秒 */
  _stop(s) {
    const c = this.cur;
    if (!c || !this.ctx) return;
    const t = this.ctx.currentTime;
    c.gs.forEach((g) => {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, s / 3);
    });
    c.src.forEach((q) => q.stop(t + s * 2));
    this.cur = null;
  }
}
