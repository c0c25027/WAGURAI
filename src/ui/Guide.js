import { el } from './Hud.js';
import { HOW, THREATS, present, threatOf, movesOf } from '../sim/threats.js';
import { DRAGON_ARTS } from '../sim/DragonArts.js';

/** 同じ攻撃の場所に、短い指示を出す回数です。慣れたあとは、画面をふさがないように出しません(always の付いた端の龍だけは、近づくたびに出します)。 */
const TIMES = 4;
/** 初めて見る攻撃が出たとき、時をゆるめる秒数です。 */
const EASE = 1.3;
/** 印が最低でも残る秒数です。すぐ消える攻撃でも、読み終えられるようにします。 */
const HOLD = 1.5;

/** 扱い方の印です。文字と枠の形で見分けられます。@param {string} how HOW の鍵 @returns {string} HTML */
export const mark = (how) => `<i class="how ${HOW[how].frame}"><b>${HOW[how].k}</b></i>`;
/** 攻撃1つの説明を、1行にまとめます。@param {string} key THREATS の鍵 @returns {string} HTML */
const row = (key) => {
  const t = THREATS[key];
  return `<div class="thr">${mark(t.how)}<div><b>${t.name}<small>${HOW[t.how].name}</small></b><p>${t.text}</p></div></div>`;
};
/** 番人か界の龍の、攻撃の一覧です。@param {object} def 定義 @returns {string} HTML */
export const moves = (def) => movesOf(def).map(row).join('');

/**
 * 遊びを止めずに、その場の短い言葉で伝えるクラスです。
 * - 導き: 最初の操作を、光の輪や自分の頭のそばに出します。
 * - 印: 攻撃が出ている場所に、どうすればよいかを数文字で付けます。初めて見る攻撃では、時も少しゆるみます。
 * - 声: 当たったときや、技を得たときに、頭のそばに一言だけ出します。
 * くわしい説明は、一時停止の画面にあります。何を何回見せたかは、記録(seen)に残します。
 */
export class Guide {
  /** @param {HTMLElement} root 置き場所 @param {import('./Save.js').Save} save 記録 */
  constructor(root, save) {
    this.save = save;
    this.el = el('<div id="guide" class="hide"></div>');
    root.append(this.el);
    /** 出ている印です。鍵は攻撃の種類、値は要素・残す秒数・場所です。 */
    this.tags = new Map();
    this.voice = null;
    this.lead = null;
    this.easeT = 0;
    this.gap = 0;
  }
  /** 新しい旅の始めに、表示を片づけます。@param {boolean} show 説明を出すか(自動の操作では出しません) */
  reset(show) {
    this.show = show;
    this.el.classList.toggle('hide', !show);
    this.easeT = 0;
    this.gap = 0;
    this._quiet();
    this.guideTo('');
    this.voice?.e.remove();
    this.voice = null;
    this.sign?.remove();
    this.sign = this.what = null;
  }
  /** 時の進み方です。初めての攻撃が出た直後だけ、ゆるめます。@returns {number} 1が普段の速さ */
  get pace() {
    return this.easeT > 0 ? 0.3 : 1;
  }
  /** 最初の操作の導きを出します。空の文字で消します。@param {string} html 中身 @param {boolean} [ring] 光の輪に付けるなら真(偽なら、頭に付けます) */
  guideTo(html, ring = false) {
    this.lead?.e.remove();
    this.lead = null;
    if (!html || !this.show) return;
    this.lead = { e: el(`<div class="tag lead"><span>${html}</span></div>`), ring };
    this.el.append(this.lead.e);
  }
  /** 頭のそばに、一言だけ出します。@param {string} html 中身 @param {number} sec 秒 */
  say(html, sec) {
    this.voice?.e.remove();
    this.voice = { e: el(`<div class="tag voice">${html}</div>`), t: sec };
    this.el.append(this.voice.e);
  }
  /** 当たったときに、何に当たり、どうすればよかったかを出します。@param {string} by 原因 */
  hit(by) {
    if (!this.show) return;
    const t = THREATS[threatOf(by)];
    this._quiet();
    this.say(`${mark(t.how)}<span><small>${t.name}に当たった</small>${t.short}</span>`, 2.6);
    this.easeT = 0.7;
    this.gap = 1.5;
  }
  /** 小さな出来事の名前を、起きている場所に出します。@param {import('../sim/Game.js').Game} g ゲーム @param {Function} place 置く関数 */
  _happen(g, place) {
    const E = g.happen.now,
      at = this.show && !g.over && !g.choices ? g.happen.at : null;
    if (E !== this.what) {
      this.sign?.remove();
      this.sign = null;
      this.what = at ? E : null;
      if (at) {
        this.sign = el(`<div class="tag feast"><span><small>${E.name}</small>${E.kind === 'treat' ? '消える前に囲め' : 'まとめて囲め'}</span></div>`);
        this.el.append(this.sign);
      }
    }
    if (this.sign && at) place(this.sign, at.x, at.z - (E.r || 0), true);
  }
  /** 逃げはじめた龍を、端へ追いやれることを知らせます。決めた回数だけ出します。 */
  chase() {
    const seen = this.save.d.seen;
    if (!this.show || (seen.chase || 0) >= TIMES) return;
    seen.chase = (seen.chase || 0) + 1;
    this.save.write();
    this.say(`${mark('chance')}<span><small>龍が逃げた</small>加速して、端の龍へ追いやれ</span>`, 2.4);
  }
  /** 手に入れた技を、自分の龍の色で知らせます。@param {string} id 技 @param {number} lv 段階 @param {number[]} glow 龍の光の色 @param {number} [t] 借りた技なら、使える秒数 */
  learn(id, lv, glow, t) {
    const a = DRAGON_ARTS[id];
    this.el.classList.remove('hide');
    this.say(
      `<i class="how art" style="--c:rgb(${glow.map((v) => Math.round(Math.min(1, v * 0.8 + 0.12) * 255)).join()})"><b>${a.k}</b></i><span><small>${t ? `${t}秒の間、ボスの技を使え、攻撃が速くなる` : lv > 1 ? `${lv}段目になった` : '龍の技を継いだ'}</small>${a.name}</span>`,
      4.5,
    );
  }
  /** 印を1つ消します。@param {string} k 攻撃の鍵 */
  _untag(k) {
    this.tags.get(k).e.remove();
    this.tags.delete(k);
  }
  /** 攻撃の場所に付ける印を作ります。@param {string} k 攻撃の鍵 @param {boolean} first 初めてなら真(大きく出します) */
  _tag(k, first) {
    const t = THREATS[k],
      e = el(`<div class="tag${first ? ' first' : ''}">${mark(t.how)}<span>${t.short}</span></div>`);
    this.el.append(e);
    this.tags.set(k, { e, t: first ? HOLD * 1.4 : HOLD, on: true, x: 0, z: 0 });
  }
  /** 攻撃の印をすべて消します。 */
  _quiet() {
    for (const k of [...this.tags.keys()]) this._untag(k);
  }
  /**
   * いま場にある攻撃を調べ、印を付けるものを決めます。
   * @param {import('../sim/Game.js').Game} g ゲーム
   */
  _watch(g) {
    const seen = this.save.d.seen,
      now = new Set();
    for (const t of present(g)) {
      now.add(t.key);
      const n = seen[t.key] || 0,
        old = this.tags.get(t.key);
      if (old) {
        old.x = t.x;
        old.z = t.z;
      } else if ((n < TIMES || THREATS[t.key].always) && !this.held.has(t.key)) {
        // 初めての攻撃は1つずつ伝えます。重なって出たものは、少し待ってから伝えます
        if (!n && this.gap > 0) {
          now.delete(t.key);
          continue;
        }
        if (!n) {
          this.easeT = EASE;
          this.gap = 2.2;
        }
        seen[t.key] = n + 1;
        if (n < TIMES) this.save.write();
        this._tag(t.key, !n);
        Object.assign(this.tags.get(t.key), { x: t.x, z: t.z });
      }
    }
    // 出つづけている攻撃を、何度も数えないようにします
    this.held = now;
    for (const [k, q] of this.tags) q.on = now.has(k);
  }
  /** いま場に出つづけている攻撃です。 */
  held = new Set();
  /**
   * 毎フレームの更新です。
   * @param {import('../sim/Game.js').Game} g ゲーム @param {number} dt 実時間の秒 @param {(x:number,y:number,z:number)=>{x:number,y:number}} toScreen 画面の座標に変える関数
   */
  update(g, dt, toScreen) {
    this.easeT = Math.max(0, this.easeT - dt);
    this.gap = Math.max(0, this.gap - dt);
    const w = innerWidth,
      h = innerHeight,
      put = [];
    /** 印を、画面からはみ出さず、ほかの印とも重ならない所に置きます。 */
    const place = (e, x, z, free = false) => {
      const p = toScreen(x, 0, z);
      // 出来事の名前は、その場所が画面の外なら出しません。行き先の矢印が代わりに示します
      const off = free && (p.x < w * 0.06 || p.x > w * 0.94 || p.y < h * 0.08 || p.y > h * 0.9);
      e.style.visibility = off ? 'hidden' : '';
      if (off) return;
      const half = e.offsetWidth / 2,
        u = Math.max(half + w * 0.02, Math.min(w * 0.98 - half, p.x));
      let v = Math.max(h * 0.25, Math.min(h * 0.72, p.y));
      // ずらした先で別の印に重なることがあるため、空くまで繰り返します
      for (let i = 0; i < put.length; i++) {
        const q = put.find((o) => Math.abs(o.u - u) < o.half + half && Math.abs(o.v - v) < h * 0.074);
        if (!q) break;
        v = q.v + h * 0.075;
      }
      put.push({ u, v, half });
      // 出るときの拡大の動きと混ざらないように、transform ではなく translate で置きます
      e.style.translate = `calc(${u}px - 50%) ${v}px`;
    };
    this._happen(g, place);
    if (this.voice) {
      if ((this.voice.t -= dt) <= 0) {
        this.voice.e.remove();
        this.voice = null;
      } else place(this.voice.e, g.d.x, g.d.z);
    }
    if (this.lead) {
      const at = this.lead.ring && g.guide ? g.guide : g.d;
      place(this.lead.e, at.x, at.z);
    }
    if (!this.show || g.over || g.choices || g.tutorial < 2) return this._quiet();
    this._watch(g);
    for (const [k, q] of this.tags) {
      q.t -= dt;
      if (!q.on && q.t <= 0) this._untag(k);
      else place(q.e, q.x, q.z);
    }
  }
}
