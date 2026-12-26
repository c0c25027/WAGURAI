import { BOON, boostOf, buffOf } from '../sim/Melee.js';
import { el } from './Hud.js';
import { fmtTime, splitDuel } from './format.js';

/** 順位表と、次に現れるまでの時間を書きかえる間隔です(秒)。 */
const EVERY = 0.5;
/** 順位表に並べる、上位の数です。 */
const TOP = 5;
/** 頭の上に撃破ポイントを出す、最も小さい数です。 */
const SHOW = 200;
/** 長さや撃破ポイントを、桁を区切った文字にします。@param {number} v 値 @returns {string} */
export const num = (v) => Math.floor(v).toLocaleString('ja-JP');

/** 無限龍戦だけの表示です。順位表・次に現れるまでの時間・頭の上の撃破ポイント・ボスに狙われている印・借りた力の残り時間を受け持ちます。 */
export class DuelHud {
  /** @param {import('./Hud.js').Hud} hud 遊んでいる間の表示 */
  constructor(hud) {
    this.hud = hud;
    this.rank = hud.q.rank;
    this.over = el('<div id="over"></div>');
    hud.el.prepend(this.over);
    /** 頭の上の印です。鍵は龍、値は要素と、いまの中身です。 */
    this.tags = new Map();
    this.wait = 0;
  }
  /** 新しい戦いの始めに、表示を空にします。 */
  reset() {
    this.rank.classList.add('hide');
    this.rank.firstChild.innerHTML = this.rank.lastChild.innerHTML = '';
    for (const t of this.tags.values()) t.e.remove();
    this.tags.clear();
    this.wait = 0;
  }
  /** 毎フレームの更新です。@param {import('../sim/Game.js').Game} g ゲーム @param {number} dt 実時間の秒 @param {{toScreen:Function}} view 描画の側 */
  update(g, dt, view) {
    const M = g.melee;
    if (!M || !M.began) return;
    this._tags(g, M, view);
    this._boon(M);
    if ((this.wait -= dt) > 0) return;
    this.wait = EVERY;
    this._board(M);
    this._pops(M);
  }
  /** 順位表です。長さの上位5体と、自分を並べます。@param {import('../sim/Melee.js').Melee} M 進行役 */
  _board(M) {
    this.rank.classList.remove('hide');
    const all = M.board.map((r, i) => ({ ...r, i: i + 1 })),
      top = all.slice(0, TOP),
      me = all.find((r) => r.me),
      rows = top.includes(me) ? top : [...top, me];
    this.hud._t('rk', rows.map((r) => r.i + r.name + splitDuel(r.len).join('')).join(), () => {
      this.rank.firstChild.innerHTML = rows
        .map((r) => {
          const [n, u] = splitDuel(r.len);
          return `<li class="${r.me ? 'me' : ''}"><i>${r.i}</i><span>${r.me ? '▶ ' : ''}${r.name}</span><b>${n}<small>${u}</small></b></li>`;
        })
        .join('');
    });
  }
  /** 場にいる龍とボスの数と、次に現れるまでの時間です。目盛りは、次に龍が戻るまでの進み具合です。@param {import('../sim/Melee.js').Melee} M 進行役 */
  _pops(M) {
    const n = M.rivals.length,
      b = M.kings.length,
      left = (t) => fmtTime(Math.ceil(t)),
      say = `龍 <b>${n}</b>匹　小龍 <b>${M.minnows.length}</b>匹${n < M.cap('rival') ? `　次の龍まで ${left(M.popT)}` : ''}　　ボス <b>${b}</b>体${b < M.cap('lord') ? `　次のボスまで ${left(M.lordT)}` : ''}`,
      G = this.hud.q.gauge;
    this.hud._t('gp', say, () => {
      G.firstChild.innerHTML = say;
      G.children[1].firstChild.style.transform = `scaleX(${Math.min(1, 1 - M.popT / M.gap('rival'))})`;
    });
  }
  /** 頭の上の印です。撃破ポイントの多い龍と、ボスに狙われている龍に付けます。@param {import('../sim/Game.js').Game} g ゲーム @param {import('../sim/Melee.js').Melee} M 進行役 @param {{toScreen:Function}} view 描画の側 */
  _tags(g, M, view) {
    const aim = new Set(M.list.filter((B) => B.def.lord && !B.dead).map((B) => B.mark)),
      live = new Set();
    for (const B of [g.d, ...M.list]) {
      const me = B === g.d,
        pts = me || B.points < SHOW ? 0 : B.points,
        hunted = aim.has(B),
        big = !me && B.giant;
      if (!pts && !hunted && !big) continue;
      const p = view.toScreen(B.x, 5 * g.d.g, B.z);
      if (p.x < -40 || p.y < -40 || p.x > innerWidth + 40 || p.y > innerHeight + 40) continue;
      live.add(B);
      const t = this._tag(B),
        say = `${hunted ? `<em>${me ? '⌖ ボスに狙われている' : '⌖'}</em>` : ''}${big ? '<u>大物</u>' : ''}${pts ? `<b>◆${num(pts)}</b>` : ''}`;
      if (t.say !== say) t.e.innerHTML = t.say = say;
      t.e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-190%)`;
    }
    for (const [B, t] of this.tags)
      if (!live.has(B)) {
        t.e.remove();
        this.tags.delete(B);
      }
  }
  /** その龍の印を返します。なければ作ります。@param {object} B 龍 @returns {{e:HTMLElement,say:string}} */
  _tag(B) {
    let t = this.tags.get(B);
    if (!t) {
      t = { e: el('<div></div>'), say: '' };
      this.over.append(t.e);
      this.tags.set(B, t);
    }
    return t;
  }
  /** ボスから借りた力の、残り時間です。札のまわりの輪と、秒の数字で示します。@param {import('../sim/Melee.js').Melee} M 進行役 */
  _boon(M) {
    if (M.boon)
      this.hud._t('bo', `${Math.ceil(M.boon.t)}${this.hud.skN}`, () => {
        for (const e of this.hud.q.sk.querySelectorAll('.lend')) {
          e.style.setProperty('--r', (M.boon.t / BOON.t).toFixed(3));
          e.lastChild.textContent = Math.ceil(M.boon.t);
        }
      });
  }
  /** 借りた力の札です。攻撃が速くなる印の札を先に置きます。@param {import('../sim/Melee.js').Melee} M 進行役 @param {(k:string)=>string} mark 技の1文字を返す関数 @returns {string} HTML */
  chips(M, mark) {
    return M.boon ? ['攻', ...M.boon.arts.map(mark)].map((k) => `<div class="sk art lend"><b>${k}</b><u></u></div>`).join('') : '';
  }
  /** 右上の、撃破の数・撃破ポイントと、長さによる輪の力の倍率です。@param {import('../sim/Melee.js').Melee} M 進行役 @returns {string} HTML */
  tally(M) {
    return `<small>喰った龍</small>${M.felled}<i>体</i><p>◆ ${num(M.points)}　伸び +${Math.round((buffOf(M.points) - 1) * 100)}%　力 ×${boostOf('power', M.len).toFixed(1)}</p>`;
  }
  /** 龍が龍を喰った知らせを、順位表の下に出します。@param {string} by 喰った龍の名前 @param {string} who 喰われた龍の名前 */
  feed(by, who) {
    const e = el(`<p><b>${by}</b>が、${who}を喰った</p>`),
      box = this.rank.lastChild;
    box.prepend(e);
    while (box.children.length > 2) box.lastChild.remove();
    (this.hud.timers ||= []).push({ t: 5, e });
  }
}
