import { Snapshot } from '../sim/Snapshot.js';

/** セーブの置き場の名前と、画面での呼び名です。auto は1分ごとに自動で、hand は一時停止の画面から残します。 */
export const SLOTS = { auto: '自動セーブ', hand: '手動セーブ' };

/** 無限龍戦のセーブを、端末の中に2つまで残すクラスです。 */
export class Slots {
  /** @param {string} key 記録の置き場所の名前 */
  constructor(key) {
    this.key = key;
    /** 読んだセーブです。何度も読み直さないように、覚えておきます。 */
    this.kept = {};
  }
  /** セーブを読みます。壊れているものと、読めない版のものは、ないものとして扱います。@param {string} k 置き場 @returns {{snap:object,when:number}|null} */
  get(k) {
    if (this.kept[k] === undefined) {
      let q = null;
      try {
        q = JSON.parse(localStorage.getItem(`${this.key}.duel.${k}`) || 'null');
      } catch {
        q = null;
      }
      this.kept[k] = Snapshot.valid(q?.snap) ? q : null;
    }
    return this.kept[k];
  }
  /** セーブを残します。@param {string} k 置き場 @param {object} snap 控え @param {number} [when] 時刻(ミリ秒) @returns {boolean} 残せたら真 */
  put(k, snap, when = Date.now()) {
    try {
      const text = JSON.stringify({ snap, when });
      localStorage.setItem(`${this.key}.duel.${k}`, text);
      // あとから変わらないように、文字から読み直した写しを覚えます
      this.kept[k] = JSON.parse(text);
      return true;
    } catch {
      return false;
    }
  }
  /** ある遊びのセーブを、すべて消します。終わった戦いのセーブを残さないためです。@param {string} run 遊びの印 */
  drop(run) {
    for (const k in SLOTS) {
      if (this.get(k)?.snap.run !== run) continue;
      this.kept[k] = null;
      try {
        localStorage.removeItem(`${this.key}.duel.${k}`);
      } catch {
        /* 保存先がない場合は、覚えている分だけを消します */
      }
    }
  }
  /** 残っているセーブの一覧です。@returns {Array<{id:string,name:string,snap:object,when:number}>} */
  get list() {
    return Object.entries(SLOTS).flatMap(([id, name]) => {
      const q = this.get(id);
      return q ? [{ id, name, ...q }] : [];
    });
  }
}
