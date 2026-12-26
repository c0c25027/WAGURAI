import { Bot } from '../sim/Bot.js';
import { LAST } from '../sim/stages.js';
import { fmtLen } from './format.js';

/** 見せ場の間合い(秒)です。rise は、輪が閉じてから次の世界へ昇るまで、stay は、自動で泳ぐときに1つの世界を見せる長さ、end は、最後の世界を喰ってから町に戻るまで、back は、手を離してから自動の泳ぎに戻るまで、help は、操作する人が輪を閉じられないときに、龍が代わりに輪を描きはじめるまでです。 */
const PACE = { rise: 0.9, stay: 4.5, end: 3.2, back: 4, help: 3.5 };
/** 世界の端の壁に、頭がどこまで近づいたら次へ進むかです(龍の大きさを1とした距離)。加速していても、触れる前に間に合います。 */
const BRINK = 22;
/** 最後の輪で名乗る、宇宙の外の全長と名前です。ゲームで虚空ノ龍を倒したときの値です。 */
export const BEYOND = { len: '930 億光年', name: '宇宙の外' };

/**
 * 紹介ページの一番上で、ゲームそのものを見せる進行役です。描画も龍も世界も、本編と同じものを使います。
 * 輪を1つ描くか、世界の端に近づくたびに、次の大きな世界へ昇ります。操作する人が、端の壁に当たって止まることはありません。
 * 操作の分からない人が、同じ世界に留まることもありません。しばらく輪を閉じられないと、龍が自分で輪を描き、次の世界で操作を返します。敵・番人・強化の選択は出さず、当たっても倒れません。
 */
export class Parade {
  /** @param {import('../App.js').App} app 全体 @param {(m:string)=>void} tell 紹介ページへ合図を送る関数 */
  constructor(app, tell) {
    this.app = app;
    this.tell = tell;
    this.bot = new Bot(0.95, 5);
    this.begin();
  }
  /** 町から始めます。 */
  begin() {
    this.app.begin();
    const g = this.app.game;
    // 導きの輪は出しませんが、敵の出ない「練習の途中」のままにします
    g.tutorial = 2;
    g.mortal = false;
    this.loops = g.loops;
    /** 輪を閉じられない人の代わりに、龍が自分で輪を描いている間は真です。 */
    this.helping = false;
    /** いまの世界に来てからの秒数と、輪が閉じてからの秒数(閉じていなければ null)です。 */
    this.t = 0;
    this.shut = null;
    this.said = 0;
    this.stage = g.stageIndex;
    this.tell('world:0');
  }
  /**
   * 1コマ進めます。ゲームを進める直前に呼びます。
   * @param {import('../sim/Game.js').Game} g ゲーム @param {number} dt 秒
   */
  step(g, dt) {
    g.guide = null;
    g.tutT = g.tutDash = 0;
    g.sighted = g.midDone = true;
    if (g.stageIndex !== this.stage) {
      this.stage = g.stageIndex;
      this.t = 0;
      this.shut = null;
      this.helping = false;
      this.tell(`world:${this.stage}`);
    }
    if ((this.said -= dt) <= 0 && !(this.stage === LAST && this.shut !== null)) {
      this.said = 0.1;
      this.tell(`len:${fmtLen(g.realLength).join(' ')}|${g.stage.kanji}`);
    }
    if (g.phase !== 'feast') return (this.loops = g.loops);
    this.t += dt;
    const brink = Parade.brink(g);
    if (brink && this.stage < LAST) return g._ascend();
    // 最後の世界では、囲んでいた龍がほどけ、そのまま宇宙の外へ出ます
    if (brink) g.rim.dissolve();
    if (this.shut === null) {
      if (brink || (g.loops > this.loops && (!this.app.booth.idle || this.t > PACE.stay))) {
        this.shut = 0;
        if (this.stage === LAST) this.tell(`len:${BEYOND.len}|${BEYOND.name}`);
      }
      this.loops = g.loops;
      if (!this.helping && !this.app.booth.idle && this.t > PACE.help) {
        this.helping = true;
        this.bot.ring(g);
      }
      return;
    }
    this.shut += dt;
    if (this.stage < LAST) this.shut > PACE.rise && g._ascend();
    else if (this.shut > PACE.end) this.begin();
  }
  /** 強化の選択が出たら、画面を開かずに、すぐ選びます。@param {import('../sim/Game.js').Game} g ゲーム */
  pick(g) {
    if (g.choices) g.choose(this.bot.pick(g));
  }
  /** 手を離している間の泳ぎです。@param {import('../sim/Game.js').Game} g ゲーム @param {number} dt 秒 @returns {{dir:number|null,dash:boolean}} 入力 */
  drift(g, dt) {
    return this.bot.think(g, dt);
  }
  /** 頭が、世界の端の壁に触れそうなほど近いかどうかです。@param {import('../sim/Game.js').Game} g ゲーム @returns {boolean} */
  static brink(g) {
    return g.rim.left(g.d.x, g.d.z) < (g.headR + BRINK) * g.d.g;
  }
  /** 触れなくなってからの秒数を見て、自動の泳ぎに戻すかどうかを決めます。@param {number} t 秒 @returns {boolean} */
  static rest(t) {
    return t > PACE.back;
  }
}
