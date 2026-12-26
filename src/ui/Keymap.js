/** キーで行う操作の一覧です。[操作, 画面での名前, はじめのキー] の組です。 */
export const ACTIONS = [
  ['up', '上へ泳ぐ', 'KeyW'],
  ['left', '左へ泳ぐ', 'KeyA'],
  ['down', '下へ泳ぐ', 'KeyS'],
  ['right', '右へ泳ぐ', 'KeyD'],
  ['cast', '技を出して加速', 'Space'],
  ['pause', '一時停止', 'KeyP'],
];
/** どの配置でも使える、予備のキーです。配置を変えて操作できなくなることを防ぎます。 */
const SPARE = { up: ['ArrowUp'], left: ['ArrowLeft'], down: ['ArrowDown'], right: ['ArrowRight'], cast: ['ShiftLeft', 'ShiftRight'], pause: ['Escape'] };
/** 予備のキーと、画面を動かすキーです。割り当てには使えません。 */
const FIXED = new Set([...Object.values(SPARE).flat(), 'Tab', 'F11', 'F12', 'F5']);
/** キーの、画面での呼び名です。書かないものは、文字だけを見せます。 */
const NAMES = { Space: 'スペース', Enter: 'Enter', Backspace: 'Backspace', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl', AltLeft: '左 Alt', AltRight: '右 Alt', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`' };

/** 操作に使うキーの配置です。設定の画面で変えられ、記録に残します。 */
export class Keymap {
  /** @param {{keys?:Object<string,string>}} set 設定。変えたキーを、keys に書きこみます */
  constructor(set) {
    this.set = set;
    set.keys = { ...Object.fromEntries(ACTIONS.map(([id, , code]) => [id, code])), ...(set.keys || {}) };
  }
  /** その操作のキーが、いま押されているかどうかです。@param {string} id 操作 @param {Set<string>} down 押されているキー @returns {boolean} */
  held(id, down) {
    return down.has(this.set.keys[id]) || SPARE[id].some((k) => down.has(k));
  }
  /** そのキーが、どの操作かを調べます。@param {string} code キー @returns {string|undefined} 操作 */
  of(code) {
    return ACTIONS.find(([id]) => this.set.keys[id] === code || SPARE[id].includes(code))?.[0];
  }
  /** キーを割り当てます。ほかの操作で使っているキーなら、2つの操作のキーを入れ替えます。@param {string} id 操作 @param {string} code キー @returns {boolean} 割り当てたら真 */
  bind(id, code) {
    if (FIXED.has(code) || !code) return false;
    const K = this.set.keys,
      other = Object.keys(K).find((k) => K[k] === code);
    if (other) K[other] = K[id];
    K[id] = code;
    return true;
  }
  /** はじめの配置に戻します。 */
  reset() {
    for (const [id, , code] of ACTIONS) this.set.keys[id] = code;
  }
  /** 操作に使うキーの呼び名です。@param {string} id 操作 @returns {string} */
  label(id) {
    const c = this.set.keys[id];
    return NAMES[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'テンキー ');
  }
}
