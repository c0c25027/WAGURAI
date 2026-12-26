import { Parade } from './Parade.js';

/** 光の輪のまわりを泳ぐときの、軌道です。wide は光の輪に対する半径、spare は体の長さに対する一周の余裕、lead は1度に先を狙う角度です。 */
const ORBIT = { wide: 1.3, spare: 1.25, lead: 0.5 };

/** 一番上の場面で、龍が泳ぐ真ん中をずらす量です(画面の幅と高さが1)。左下の見出しに隠れないように、横長の画面では右上へ、縦長では上へ寄せます。 */
const ASIDE = { wide: [0.12, 0.05], tall: [0, 0.16] };
/**
 * 紹介ページの枠の中で動く、ゲームの受け持ちです。1つのゲームを、次の2つの場面で使います。
 * - hero は、ページの一番上です。輪を描くたびに次の世界へ昇る、見せ場です(Parade)。
 * - taste は、ページの下で、最初の町を番人が現れるまで遊ぶ体験です。触れるまでは、龍が光の輪のまわりを泳いで待ちます。
 * どちらも、見えている間だけ動き、触れた瞬間に操作を渡します。紹介ページ(site/stage.js の Theater)とは、文字の合図だけでやり取りします。
 */
export class Booth {
  /** @param {import('../App.js').App} app 全体 */
  constructor(app) {
    this.app = app;
    /** 枠の中で開かれているかどうかです。ゲームだけを直接開いたときは、眠らずに体験を始めます。 */
    this.framed = window.parent !== window;
    /** 紹介ページから、止めておくように頼まれている間は真です。 */
    this.resting = this.framed;
    /** 動きを減らす設定かどうかです。触れるまで動かしません。 */
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    /** だれも触れていない間は真です。 */
    this.idle = true;
    /** 最後に触れてからの秒数です。 */
    this.away = 0;
    /** 一番上の見せ場の進行役です。下の体験では null です。 */
    this.parade = null;
    addEventListener('message', (e) => e.source === window.parent && this._hear(String(e.data)));
    // ページを送っただけでも pointermove は届くため、画面の中でのカーソルの場所が変わったかどうかを見ます
    addEventListener('pointermove', (e) => {
      const at = `${e.screenX},${e.screenY}`;
      if (this.at && this.at !== at) this.touch();
      this.at = at;
    });
    addEventListener('pointerdown', () => this.touch());
    addEventListener('keydown', () => this.touch());
    addEventListener('focus', () => this._tell('focus'));
    addEventListener('resize', () => this._aside());
  }
  /** 眠っているかどうかです。眠っている間は、ゲームも描画も止まります。@returns {boolean} */
  get asleep() {
    return this.resting || (this.still && this.idle);
  }
  /** 読みこみの進み具合を知らせます。@param {number} n 0〜1 */
  step(n) {
    this._tell(`step:${n}`);
  }
  /** 最初の場面を用意し、始められることを知らせます。 */
  ready() {
    this._place(this.framed ? 'hero' : 'taste');
    this.set = true;
    this._tell('ready');
  }
  /** 場面を替えます。@param {'hero'|'taste'} k 場面 */
  _place(k) {
    if (this.place === k) return;
    this.place = k;
    this.idle = true;
    document.body.classList.toggle('hero', k === 'hero');
    this.parade = null;
    this._aside();
    if (k === 'hero') {
      this.app.audio.rest();
      this.parade = new Parade(this.app, (m) => this._tell(m));
    } else this.app.begin();
    // 見えた瞬間に絵が出ているように、1コマだけ先に描きます
    this.app.tick(1 / 60);
  }
  /** 画面の形に合わせて、龍が泳ぐ真ん中をずらします。 */
  _aside() {
    this.app.view.aside(...(this.place === 'hero' ? ASIDE[innerWidth > innerHeight ? 'wide' : 'tall'] : [0, 0]));
  }
  /** 遊ぶ人が触れました。操作を渡し、体験では、キーも届くように、紹介ページに入力を移してもらいます。 */
  touch() {
    if (this.idle || !document.hasFocus()) this._tell('touch');
    this.idle = false;
    this.away = 0;
  }
  /** 入力が、枠の外へ移りました。ページから離れたのかどうかは、紹介ページが見分けます。 */
  left() {
    this._tell('blur');
  }
  /** 操作に反応して音を鳴らしてよいかどうかです。一番上の見せ場は、いつも静かに見せます。@returns {boolean} */
  get loud() {
    return this.place === 'taste';
  }
  /**
   * 触れられていない間の入力に差し替えます。
   * @param {import('../sim/Game.js').Game} g ゲーム @param {{dir:number|null,dash:boolean}} input 遊ぶ人の入力 @param {number} dt 秒 @returns {{dir:number|null,dash:boolean}} 入力
   */
  steer(g, input, dt) {
    if (this.parade) {
      this.parade.step(g, dt);
      if (!this.idle && Parade.rest((this.away += dt))) this.idle = true;
      return this.idle || this.parade.helping ? this.parade.drift(this.app.game, dt) : input;
    }
    return this.idle ? this._orbit(g) : input;
  }
  /**
   * 体験で、触れられるまでの泳ぎです。光の輪より少し外側を、体の先が尾に届かない大きさで回ります。輪は閉じないので、練習は進みません。
   * @param {import('../sim/Game.js').Game} g ゲーム @returns {{dir:number,dash:boolean}} 入力
   */
  _orbit(g) {
    const d = g.d,
      q = g.guide || { x: 0, z: 0, r: 8 },
      R = Math.max(q.r * ORBIT.wide, (d.length * ORBIT.spare) / 6.283),
      a = Math.atan2(d.z - q.z, d.x - q.x) + ORBIT.lead;
    // 待っている間に、練習が時間切れで終わらないようにします
    g.tutT = 0;
    return { dir: Math.atan2(q.z + Math.sin(a) * R - d.z, q.x + Math.cos(a) * R - d.x), dash: false };
  }
  /** 紹介ページからの合図を受け取ります。@param {string} m 合図 */
  _hear(m) {
    const A = this.app;
    if (m === 'wagurai:hello') this.set && this._tell('ready');
    else if (m === 'wagurai:hero' || m === 'wagurai:taste') this._place(m.slice(8));
    else if (m === 'wagurai:go') {
      this.resting = false;
      if (this.loud) A.audio.start();
    } else if (m === 'wagurai:rest') {
      this.resting = true;
      A.keys.clear();
      A.mouse.down = false;
      A.audio.rest();
    } else if (m.startsWith('wagurai:key:')) {
      // 枠に入力が移る前に押された、泳ぐキーです
      if (this.loud) A.audio.start();
      A.press(m.slice(12));
      this.touch();
    }
  }
  /** 紹介ページへ合図を送ります。@param {string} m 合図 */
  _tell(m) {
    if (this.framed) window.parent.postMessage(`wagurai:${m}`, '*');
  }
}
