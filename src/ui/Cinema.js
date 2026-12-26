import { el } from './Hud.js';
import { mark } from './Guide.js';
import { THREATS, movesOf } from '../sim/threats.js';

/** 名乗りの横に並べる技の数です。くわしい説明は、一時停止の画面にあります。 */
const MOVES = 3;
/** 名乗りの横には出さない説明です。どの龍にも共通のためです。 */
const PLAIN = new Set(['dragon', 'boss', 'coil', 'tired', 'fang', 'rim']);

/** ムービーの間だけ出す、上下の黒帯・名乗り・短い文字です。遊びの表示は、その間すべて隠します。 */
export class Cinema {
  /** @param {HTMLElement} root 置き場所 */
  constructor(root) {
    this.el = el('<div id="film" class="hide"><i></i><i></i><div class="in"></div><p class="skip"></p></div>');
    root.append(this.el);
    this.in = this.el.querySelector('.in');
    this.tip = this.el.querySelector('.skip');
  }
  /** 幕を開けます。@param {string} key 飛ばすための操作の名前 */
  open(key) {
    this.in.innerHTML = '';
    this.tip.innerHTML = `<kbd>${key}</kbd> 飛ばす`;
    this.el.className = '';
    document.body.classList.add('filming');
  }
  /** 遊びの画面へ戻りはじめます。黒帯と文字が引きます。 */
  leave() {
    this.el.classList.add('out');
  }
  /** 幕を閉じます。 */
  close() {
    this.el.className = 'hide';
    this.in.innerHTML = '';
    document.body.classList.remove('filming');
  }
  /** 名乗りを出します。技の名前は、扱い方の印と並べます。@param {object} def 番人か龍の定義 @param {boolean} [small] 番人なら真 */
  name(def, small) {
    const list = def.truth ? [] : movesOf(def).filter((k) => !PLAIN.has(k));
    const rows = list
      .slice(0, small ? 2 : MOVES)
      .map((k) => `<li>${mark(THREATS[k].how)}<span>${THREATS[k].name}</span></li>`)
      .join('');
    this.in.innerHTML = `<div class="nm ${small ? 'small' : ''}"><b>${def.name}</b><span>${def.sub}</span></div>${rows ? `<ul class="${small ? 'small' : ''}">${rows}</ul>` : ''}`;
  }
  /** 短い文字を消します。場面が変わるときに使います。 */
  hush() {
    this.in.querySelector('.wd')?.remove();
  }
  /** 短い文字を、下に1つだけ出します。@param {string} text 文字 @param {boolean} [big] 世界の名のように、筆の大きな文字で出すなら真 */
  word(text, big) {
    this.hush();
    this.in.append(el(`<div class="wd ${big ? 'big' : ''}">${text}</div>`));
  }
}
