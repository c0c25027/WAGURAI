import { SKILLS } from '../sim/Skills.js';
import { UPGRADES, EVOLVE } from '../sim/upgrades.js';
import { DRAGON_ARTS } from '../sim/DragonArts.js';
import { ACTS } from '../sim/TrueArts.js';
import { DUEL_MILES, fmtDuel, fmtLen, fmtTime, MILE_GAP, MILES, splitDuel } from './format.js';
import { STAGES, LAST } from '../sim/stages.js';
import { TRAITS } from '../sim/DragonTraits.js';
import { SCALES } from '../sim/Game.js';
import { DIFFS, DIFF_AT } from '../sim/difficulty.js';
import { DuelHud, num } from './DuelHud.js';

/** 要素を作る短い関数です。@param {string} html HTML @returns {HTMLElement} */
export const el = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
/** 鱗1枚の形です。 */
const SCALE = 'M12 2C18 5 21 10 20 17 17 23 14 26 12 28 10 26 7 23 4 17 3 10 6 5 12 2z';
const FLAME = 'M12 1C13 7 20 11 20 19a8 8 0 0 1-16 0C4 14 7 13 8 9c2 2 3 3 3 5 2-3 2-8 1-13z';

/**
 * 夢幻大蛇の、12の頭の様子です。色だけに頼らず、弱った頭は二重の枠、倒した頭は取り消し線で示します。
 * @param {import('../sim/Hydra.js').Hydra} B 主 @returns {string} HTML
 */
const heads = (B) =>
  `<span class="heads"><strong>${B.alive.length}/12</strong>${ACTS.map((a, i) => {
    const h = B.alive.find((q) => q.i === i);
    return `<b class="${h ? (h.ripe ? 'ripe' : '') : 'off'}">${a.k}</b>`;
  }).join('')}</span>`;
/** 虚空ノ龍や夢幻大蛇と戦う間の、次にすることです。@param {object} B 主 @returns {string} 短い文 */
const aim = (B) => (B.def.apex ? (B.tame ? '攻撃は、もう効かない。全身を、丸ごと囲め' : B.ripe ? '全身を、丸ごと囲め' : '星を喰って育ち、囲んで縮めろ') : B.heads ? (B.alive.some((h) => h.ripe) ? '◎の首は、弱った。根元を、丸ごと囲め' : '首の根元に、輪をかけろ') : B.ripe ? '地面を貫く体を、丸ごと囲め' : '欠片と星で育ち、貫く体に輪をかけろ');

/** 遊んでいる間の表示です。数字・灯・目盛り・文字の演出を受け持ちます。 */
export class Hud {
  /** @param {HTMLElement} root 置き場所 */
  constructor(root) {
    this.el = el(
      `<div id="hud" class="hide"><div id="stg"></div><div id="score"></div><div id="len"><small>全長</small><b></b></div><div id="mile"></div><div id="boss" class="hide"><span></span><div><i></i></div></div><div id="chain" class="hide"><b></b><span>連</span><div><i></i></div></div><div id="sk"></div><div id="dash"><i></i></div><div id="hp"><div class="fl"><svg viewBox="0 0 24 30"><path d="${FLAME}" fill="#0b0a10aa" stroke="#b98b3e" stroke-width="1"/></svg><svg class="on" viewBox="0 0 24 30"><path d="${FLAME}" fill="#ffd27a" stroke="#fff3cf" stroke-width="1.2"/></svg></div><p></p></div><div id="gauge"><p></p><div class="bar"><i></i><u></u></div><div class="xp"><i></i></div></div><div id="tip" class="hide"></div><div id="haste" class="hide"></div><div id="cur"></div><div id="fps" class="hide"></div><div id="toast"></div><div id="rank" class="hide"><ol></ol><div></div></div></div>`,
    );
    root.append(this.el);
    this.q = {};
    for (const k of ['stg', 'score', 'len', 'mile', 'boss', 'chain', 'sk', 'dash', 'hp', 'gauge', 'tip', 'haste', 'cur', 'fps', 'toast', 'rank'])
      this.q[k] = this.el.querySelector(`#${k}`);
    this.n = {};
    this.scoreV = 0;
    this.pop = [];
    /** 無限龍戦だけの表示です。 */
    this.duel = new DuelHud(this);
  }
  /** 新しい旅の始めに、表示を戻します。 */
  reset(game) {
    this.scoreV = 0;
    this._start(game);
    this.n.hp = -1;
    this.skN = '';
    // 継いだ技の札は、自分の龍の色で縁取ります
    this.el.style.setProperty('--art', `'${SKILLS[game.form.skill].k}'`);
    this.el.style.setProperty('--own', `rgb(${game.look.glow.map((v) => Math.round(Math.min(1, v * 0.8 + 0.12) * 255)).join()})`);
    for (const e of this.pop) e.remove();
    this.pop = [];
    // 前の旅の知らせを、次の旅に持ちこみません
    for (const { e } of this.timers || []) e.remove();
    this.timers = [];
    this.tip('');
    this.el.classList.remove('hide');
    this.q.boss.classList.add('hide');
    this.duel.reset();
    this.n.rk = this.n.gp = this.n.bo = '';
    this.q.gauge.classList.remove('past');
  }
  /** 長さの表示と、超えていく節目を、いまの長さから数え始めます。@param {import('../sim/Game.js').Game} g ゲーム */
  _start(g) {
    const S = !g.melee && g.span;
    this.lenV = S || g.realLength;
    this.miles = (g.melee || S ? DUEL_MILES : MILES).filter((m) => m[0] > this.lenV);
    this.mileT = 0;
  }
  /** 節目を超えたら、言葉を1つ出します。続けて超えても、間をあけて、いちばん大きな1つだけを出します。@param {number} dt 秒 */
  _scaleLabel(node,game,miles) {
    const next=!game.melee&&!game.span&&game.tutorial>=3&&game.stageIndex<=5&&miles.find(m=>m[0]>this.lenV);
    const label=next?'次は '+next[1]:'';
    if(node.dataset.scale!==label)node.dataset.scale=label;
    const k=next?Math.min(1,this.lenV/next[0]):0;
    node.style.setProperty('--reach',k.toFixed(3));
  }
  _mile(dt) {
    this.mileT -= dt;
    if (this.mileT > 0) return;
    const n = this.miles.findIndex((m) => m[0] > this.lenV),
      past = this.miles.splice(0, n < 0 ? this.miles.length : n);
    if (!past.length) return;
    const e = this.q.mile;
    this.mileT = MILE_GAP;
    e.textContent = `${past.at(-1)[1]}を超えた`;
    e.classList.remove('on');
    void e.offsetWidth;
    e.classList.add('on');
    this.onMile?.();
  }
  /** 変わったときだけ書きかえます。 */
  _t(k, v, f) {
    if (this.n[k] !== v) {
      this.n[k] = v;
      f(v);
    }
  }
  /** 一時的な要素を足します。 */
  _add(html, ms) {
    const e = el(html);
    this.el.append(e);
    this.pop.push(e);
    const a = { t: ms / 1000, e };
    (this.timers ||= []).push(a);
    return e;
  }
  /** 毎フレームの更新です。 @param {import('../sim/Game.js').Game} g ゲーム @param {number} dt 実時間の秒 @param {{toScreen:Function}} view 描画の側 */

  // 自機と危険の印を分離。自機の頭の上に縁取りした小さな目印を固定する。
  _locate(game, view) {
    if (!this.pin) {
      this.pin = document.createElement('i');
      this.pin.id = 'player-pin';
      this.el.append(this.pin);
    }
    this.pin.hidden = !!game.staged || !!game.over || game.tutorial < 2;
    if (this.pin.hidden) return;
    const d = game.d;
    const p = view.toScreen(d.x, 3.2*d.g, d.z);
    this.pin.style.transform = 'translate3d('+Math.round(p.x)+'px,'+Math.round(p.y)+'px,0)';
  }
  update(g, dt, view) {
    this._locate(g,view);
    this.timers = (this.timers || []).filter((t) => {
      t.t -= dt;
      if (t.t > 0) return true;
      t.e.remove();
      this.pop = this.pop.filter((e) => e !== t.e);
      return false;
    });
    const q = this.q;
    // はじめての旅では、囲み方が分かるまで、ほかの表示を隠して、光の輪だけを見せます
    this._t('lrn', g.tutorial < 2, (v) => this.el.classList.toggle('learn', v));
    this._t('bb', g.phase === 'bigbang' || (g.phase === 'ascend' && !!g.melee), (v) => this.el.classList.toggle('calm', v));
    const asc = g.phase === 'ascend';
    const M = g.melee,
      S = !M && g.span,
      L = S || (M || g.saga || g.phase==="ascend" ? g.realLength : g.stage.len[0]*Math.pow(g.stage.len[1]/g.stage.len[0],g.growth??g.gauge));
    // 旅から無限龍戦や夢幻大蛇との戦いへ続くと、長さは兆光年から数え直します
    this._t('kind', `${!!M}${!!S}`, () => {
      this._start(g);
      q.len.firstChild.textContent = M || S ? '長さ' : '全長';
      this.el.classList.toggle('duel', !!M);
    });
    this.lenV = this.lenV > 0 ? Math.exp(Math.log(this.lenV) + (Math.log(L) - Math.log(this.lenV)) * Math.min(1, dt * 5)) : L;
    const [a, u] = M || S ? splitDuel(this.lenV + 1e-3) : fmtLen(this.lenV * (1 + (asc ? 0.001 : 0)));
    this._t('len', a + u, () => {
      q.len.lastChild.innerHTML = `${a}<i>${u}</i>`;
    });
    this._mile(dt);
    this._scaleLabel(q.len,g,MILES);
    // 今いる地区の名前を、世界の名前の下に出します
    const ward = g.wards?.name(g.d.x, g.d.z) || '';
    this._t('stg', `${g.stage.id}/${g.loop}/${g.diff}/${ward}`, () => {
      q.stg.innerHTML = `<b>${g.stage.kanji}${g.melee || g.stageIndex > 5 ? "" : "　"+(g.stageIndex+1)+"/6"}</b>${g.stage.sub}${ward ? `<br><em>${ward}</em>` : ''}${g.loop ? `<br>輪廻 ${g.loop}` : ''}${g.diff === DIFF_AT ? '' : `<br>${DIFFS[g.diff].name}`}`;
    });
    this.scoreV += (g.score - this.scoreV) * Math.min(1, dt * 7);
    this._t('sc', M ? `${M.felled}/${M.points}/${M.digit.toFixed(1)}` : Math.round(this.scoreV), (v) => {
      q.score.innerHTML = M ? this.duel.tally(M) : `<small>得点</small>${v.toLocaleString('ja-JP')}`;
    });
    const fin = g.phase === 'bigbang';
    q.gauge.classList.toggle('duel', !!M);
    // 虚空ノ龍や夢幻大蛇との戦いでは、下の棒を出さず、上の棒の下に、次にすることだけを短く出します
    const huge = g.boss?.feed || g.boss?.heads ? g.boss : null;
    q.gauge.classList.toggle('hide', !!huge || !!g.swarm);
    q.boss.classList.toggle('aim', !!huge);
    if (!M)
      this._t('gp', `${Math.floor(g.gauge * 100)}${g.phase}`, () => {
        q.gauge.firstChild.innerHTML = fin
          ? '<b>宇宙を、囲んだ</b>'
          : g.phase === 'boss'
            ? `${g.stage.dragon.name}を囲め`
            : asc
              ? g.turn
                ? '世界が、消える'
                : '昇る'
              : g.phase === 'omen'
                ? g.awake
                  ? '地の底の体が、動き出した'
                  : '界の主が、来る'
                : `この世界を <b>${Math.floor(g.gauge * 100)}%</b> 喰った`;
        q.gauge.children[1].firstChild.style.transform = `scaleX(${g.gauge})`;
        q.gauge.classList.toggle('past', g.midDone);
        q.gauge.classList.toggle('deep', g.stageIndex > LAST);
      });
    this._t('xp', Math.round((g.xp / g.xpNeed) * 200), (v) => {
      q.gauge.children[2].firstChild.style.transform = `scaleX(${Math.min(1, v / 200)})`;
    });
    // 灯は1つだけです。刹那が使えるときは明るく、ためている間は暗くなります
    const cd = g.over ? 1 : Math.min(1, g.perilCd / 5);
    this._t('hp', Math.round((1 - cd) * 20) + (g.practice ? 100 : 0) + g.scales * 1000 + (M ? 1e6 : 0), (w) => {
      const v = w % 100,
        n = Math.floor((w % 1e6) / 1000);
      q.hp.classList.toggle('ready', v === 20);
      q.hp.querySelector('.on').style.clipPath = `inset(${100 - v * 5}% -20% -20% -20%)`;
      // 無限龍戦には鱗がないため、鱗の形は出しません
      q.hp.lastChild.innerHTML = `<span class="scs">${Array.from({ length: M ? 0 : Math.max(SCALES, n) }, (_, i) => `<svg class="${i < n ? 'on' : ''}" viewBox="0 0 24 30"><path d="${SCALE}"/></svg>`).join('')}${w % 1000 >= 100 ? '練習中　割れません' : n ? `鱗 ${n}枚` : M ? '1度当たると、終わり' : '鱗なし　次で終わり'}</span><small>${v === 20 ? '刹那 使える' : '刹那 ためている'}</small>`;
    });
    this._t('ro', g.canRoar ? 1 : 0, (v) => q.dash.classList.toggle('ok', !!v));
    this._t('st', Math.round(g.d.stamina * 100), (v) => {
      q.dash.firstChild.style.transform = `scaleX(${v / 100})`;
      q.dash.classList.toggle('low', v < 15);
    });
    q.chain.classList.toggle('hide', g.chain < 2);
    this._t('ch', g.chain, (v) => {
      q.chain.firstChild.textContent = v;
      q.chain.classList.remove('pop');
      void q.chain.offsetWidth;
      q.chain.classList.add('pop');
    });
    this._t('ct', Math.round((g.chainT / g.st.chainTime) * 60), (v) => {
      q.chain.lastChild.firstChild.style.transform = `scaleX(${Math.max(0, v / 60)})`;
    });
    const sk = JSON.stringify([g.lv, g.arts.owned, M?.boon?.arts]);
    if (sk !== this.skN) {
      this.skN = sk;
      q.sk.innerHTML = Object.entries(g.lv)
        .map(([k, v]) => (EVOLVE[k] ? `<div class="sk evo"><b>${EVOLVE[k].k}</b></div>` : `<div class="sk"><b>${UPGRADES[k].k}</b><u>${v}</u></div>`))
        .join('');
      if (M) q.sk.innerHTML += this.duel.chips(M, (k) => DRAGON_ARTS[k].k);
      else
        q.sk.innerHTML += Object.entries(g.arts.owned)
        .map(([k, v]) => `<div class="sk art"><b>${DRAGON_ARTS[k].k}</b>${v > 1 ? `<u>${v}</u>` : ''}</div>`)
        .join('');
      // 選んだ龍だけの力は、いちばん下に置き、たまり具合を目盛りで示します
      q.sk.innerHTML += `<div class="sk trait"><b>${TRAITS[g.traitId].k}</b>${g.trait.meter === null ? '' : '<s><i></i></s>'}</div>`;
      this.n.tr = this.n.dr = -1;
    }
    // 「夢幻」が借りた力は、札の字を替え、名前を横に少しの間だけ出します
    if (g.trait.last)
      this._t('dr', g.trait.used, () => {
        const c = q.sk.lastChild,
          { k, name } = TRAITS[g.trait.last];
        c.firstChild.textContent = k;
        c.querySelector('em')?.remove();
        c.insertAdjacentHTML('beforeend', `<em>${name}</em>`);
      });
    if (g.trait.meter !== null)
      this._t('tr', Math.round(g.trait.meter * 20), (v) => {
        q.sk.lastChild.querySelector('i').style.transform = `scaleX(${v / 20})`;
      });
    // 龍戦では、いちばん近い龍の、残りの長さ(ボスなら体力)を出します
    const B = M ? g.nearLord(62 * g.d.g) : g.boss;
    if (B) {
      q.boss.classList.remove('hide');
      this._t('bn', `${B.def.id}${B.def.name}${B.def.lord ? '*' : ''}${M ? Math.floor(B.len) : ''}/${B.points}${huge ? `${huge.ripe}${huge.tame}${huge.def.apex}${huge.heads ? huge.alive.map((h) => h.i + (h.ripe ? '*' : '')) : ''}` : ''}`, () => {
        q.boss.firstChild.innerHTML = `<small>${M ? (B.def.lord ? 'ボス　倒すと、技と速さを借りられる' : `${B.giant ? '大物' : B.def.small ? '雑魚' : '龍'}　長さ ${fmtDuel(B.len)}${B.points ? `　◆${num(B.points)}` : ''}`) : huge ? aim(huge) : B.serpent ? '界の龍' : '番人'}</small>${B.def.name}${huge?.heads ? heads(huge) : ''}`;
      });
      this._t('bh', Math.round((B.along === undefined ? B.hp / B.max : 1 - B.along) * 200), (v) => {
        q.boss.lastChild.firstChild.style.transform = `scaleX(${Math.max(0, v / 200)})`;
      });
    } else q.boss.classList.add('hide');
    this.duel.update(g, dt, view);
  }
  /**
   * 宇宙を喰い終えたことを、画面いっぱいに示します。昇る演出に重ね、止めずに次へ進みます。
   * @param {object} r 旅の結果 @param {number} n これまでに喰い終えた回数 @param {boolean} onward 無限龍戦へ続くなら真。数字は、あとの結果の画面だけに出します
   */
  finale(r, n, onward) {
    this._add(
      `<div id="fin"><small>${r.truth ? `夢幻大蛇を撃破　${n}回目` : r.trial ? '虚空ノ龍を撃破' : `ゲームクリア　${n}回目`}</small><b>${r.truth ? '夢の底まで、喰い尽くした' : '宇宙を、喰い終えた'}</b>${onward ? '' : `<p><span>時間 <em>${fmtTime(r.time)}</em></span><span>得点 <em>${r.score.toLocaleString('ja-JP')}</em></span><span>難しさ <em>${DIFFS[r.diff].name}</em></span></p>`}</div>`,
      5000,
    );
  }
  /** 囲んだ数を、輪の場所に出します。 */
  count(p, n, name, tail) {
    if (n < 3 && !tail && !name) return;
    this.el.querySelector('.num')?.remove();
    const s = Math.min(3.9, 1.7 + Math.pow(n, 0.5) * 0.28);
    this._add(
      `<div class="num" style="left:${p.x}px;top:${Math.max(innerHeight*.25,p.y-innerHeight*.09)}px;--s:${s}em;--d:${1 + s * 0.06}s;${tail ? '--c:#fff' : ''}"><b>${n}<em>喰</em></b>${name ? `<span>${name}</span>` : ''}</div>`,
      1000 + s * 70,
    );
  }
  /** 大きな文字を、画面の中央に出します。 */
  big(k, s) {
    for (const e of this.el.querySelectorAll('#big')) e.remove();
    this._add(`<div id="big"><div class="k">${k}</div><div class="s">${s}</div></div>`, 1600);
  }
  /** 世界の名前を出します。 */
  intro(st) {
    this._add(`<div id="intro"><b>${st.kanji}</b><span>${st.sub}</span></div>`, 4800);
  }
  /** 番人や界の龍の登場を知らせます。@param {object} def 定義 @param {boolean} [mid] 番人なら真(小さく出します) */
  warn(def, mid) {
    this._add(`<div id="warn" class="${mid ? 'mid' : ''}"><span>${def.sub}</span><b>${def.name}</b></div>`, 3000);
  }
  /** 虚空ノ龍が次に使う技を、画面の上に小さく出します。戦う場所を隠さない大きさにします。@param {string} sub 上の小さな行 @param {string} name 技の名前 */
  act(sub, name) {
    for (const e of this.el.querySelectorAll('.act')) e.remove();
    this._add(`<div id="warn" class="mid act"><span>${sub}</span><b>${name}</b></div>`, 2400);
  }
  /** 画面の下に、場の気配を1行で出します。空の文字で消します。@param {string} h 中身 */
  tip(h) {
    this.q.tip.innerHTML = h;
    this.q.tip.classList.toggle('hide', !h);
  }
  /** 待つ間に早送りできることを、右下に小さく出します。@param {boolean} on 早送りできる間なら真 @param {boolean} rush いま早送りしているなら真 */
  haste(on, rush) {
    this._t('hs', on || rush ? (rush ? '▶▶ 早送り' : '押し続けると早送り') : '', (v) => {
      this.q.haste.textContent = v;
      this.q.haste.classList.toggle('hide', !v);
    });
  }
  /** 右下に知らせを出します。 */
  toast(t) {
    const box = this.q.toast;
    if ([...box.children].some(item => item.textContent === t)) return;
    while (box.childElementCount >= 2) box.firstElementChild.remove();
    const e = el(`<div>${t}</div>`);
    this.q.toast.append(e);
    (this.timers ||= []).push({ t: 4, e });
  }
}
