import { forgeHTML, dragonRank, rankSummary } from './DragonRank.js';
import { SKILLS } from '../sim/Skills.js';
import { el } from './Hud.js';
import { UPGRADES, EVOLVE, FORMS, lookOf } from '../sim/upgrades.js';
import { DIFFS } from '../sim/difficulty.js';
import { SOULS } from '../sim/Game.js';
import { LAST, STAGES } from '../sim/stages.js';
import { ACHIEVEMENTS, DEBUG } from './Save.js';
import { num } from './DuelHud.js';
import { fmtDuel, fmtLen, fmtTime } from './format.js';
import { ACTIONS } from './Keymap.js';
import { DRAGON_ARTS } from '../sim/DragonArts.js';
import { TRAITS, traitOf } from '../sim/DragonTraits.js';
import { THREATS, HOW, threatOf } from '../sim/threats.js';
import { mark, moves } from './Guide.js';
import { Clips } from './Clips.js';

/** 鱗のない無限龍戦に合わせて、説明の文を直します。@param {string} text 説明 @returns {string} */
const bare = (text) => text.replaceAll('鱗が割れます', '倒れます').replaceAll('鱗は割れません', '倒れません');

/** 龍を比べるための、能力の一覧です。[1文字, 名前, mod から金龍との比を求める関数] の組です。 */
const ABILITY = [
  ['長', '体の長さ', (m) => m.length || 1],
  ['速', '泳ぐ速さ', (m) => m.speed || 1],
  ['曲', '身のこなし', (m) => m.turn || 1],
  ['力', '輪の力', (m) => m.power || 1],
  ['避', '当たりにくさ', (m) => 1 / (m.hit || 1)],
  ['息', '息の長さ', (m) => m.stamina || 1],
  ['技', '技の冴え', (m) => m.skill || 1],
];
/** 3つの色の呼び名です。2つ目と3つ目は、どちらもアナザーカラーです。色ごとの名前を添えて見分けます。 */
const HUES = ['いつもの色', 'アナザーカラー', 'アナザーカラー'];
/** まだ選べない龍の、選べるようになる条件です。@param {object} f 龍 @returns {string} */
const goal = (f) => (f.dragon ? `${STAGES.find((s) => s.dragon === f.dragon).kanji}の最後に出る「${f.name}」を倒す` : f.unlock[2]);

/** 題名画面・強化の選択・結果・設定などの画面を作るクラスです。矢印・決定キー・パッドでも選べます。 */
export class Menus {
  /** @param {HTMLElement} root 置き場所 @param {import('../App.js').App} app アプリ */
  constructor(root, app) {
    this.root = root;
    this.app = app;
    this.cur = null;
    /** 龍を選ぶ画面の、技の映像です。 */
    this.clips = new Clips();
  }
  /** 今の画面を閉じます。 */
  close() {
    this.cur?.remove();
    this.cur = null;
    this.items = [];
  }
  /** 画面を開きます。 */
  _open(html, back) {
    this.close();
    this.cur = el(html);
    this.root.append(this.cur);
    this.back = back;
    this.items = [...this.cur.querySelectorAll('[data-a]')];
    this.sel = -1;
    for (const b of this.items) {
      b.addEventListener('click', () => {
        this.app.audio.play('ui_ok');
        this.app.act(b.dataset.a, b.dataset.v, b);
      });
      b.addEventListener('pointerenter', () => this._sel(this.items.indexOf(b)));
    }
  }
  /** 選んでいる項目を変えます。 */
  _sel(i) {
    if (i === this.sel || !this.items.length) return;
    this.items[this.sel]?.classList.remove('sel');
    this.sel = (i + this.items.length) % this.items.length;
    const e = this.items[this.sel];
    e.classList.add('sel');
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.app.audio.play('ui_move', 0.6);
  }
  /** 画面を作り直したあとに、選んでいた項目へ戻します。@param {number} i 番号 */
  focus(i) {
    if (i >= 0) this._sel(Math.min(i, this.items.length - 1));
  }
  /** キーやパッドの操作を受けます。@param {string} k next・prev・ok・back・数字 */
  key(k) {
    if (!this.cur) return;
    if (k === 'next') this._sel(this.sel + 1);
    else if (k === 'prev') this._sel(this.sel < 0 ? 0 : this.sel - 1);
    else if (k === 'ok') (this.items[this.sel] || (this.cur.id === 'title' ? this.items[0] : null))?.click();
    else if (k === 'back') this.clips.shrink(this.cur) || (this.back && this.app.act(this.back));
    else if (/^[1-3]$/.test(k) && this.cur.classList.contains('lvup')) this.items[k - 1]?.click();
    else if (k === 'r') this.cur.querySelector('[data-a=reroll],[data-a=rally],[data-a=retry]')?.click();
  }
  /** 題名画面です。 */
  title(save) {
    const d = save.d;
    this._open(
      `<div class="scr" id="title"><small class="edition">v0.3.0</small><h1>環喰</h1><div class="t">囲めば、喰える。宇宙まで。</div><nav><button data-a="start">${d.runs ? '旅に出る' : 'はじめる'}</button>${this._diff(save)}${d.clears ? '<button data-a="again">輪廻の旅に出る</button>' : ''}${save.trials.map((q) => this._trial(q)).join('')}<button data-a="forms">龍を選ぶ</button><button data-a="meta">龍脈を育てる　${rankSummary(d)}</button><button data-a="records">記録を見る</button><button data-a="settings">設定</button>${this.app.home ? '<button data-a="home">紹介ページにもどる</button>' : ''}${this.app.canQuit ? '<button data-a="quit">やめる</button>' : ''}</nav><div class="info">魂 ${d.souls}　${save.longest ? `これまでの全長 ${save.longest}` : 'マウス・キーボード・ゲームパッドで遊べます'}${DEBUG ? '　確認用の版' : ''}</div></div>`,
    );
  }
  /**
   * 題名の画面に並べる、龍戦と裏ボスの項目です。まだ挑めないときは、選べない札にして、条件だけを見せます。
   * @param {{id:string,name:string,open:boolean,goal:string}} q 戦い(Save の trials) @returns {string} HTML
   */
  _trial({ id, name, open, goal }) {
    if (open) return `<button data-a="${id}">${name}に挑む</button>${id === 'endless' && this.app.save.slots.list.length ? '<button data-a="slots" data-v="title">無限龍戦をセーブから再開</button>' : ''}`;
    return `<div class="gate"><i>封</i><p><b>${name}</b>${goal}</p></div>`;
  }
  /** 無限龍戦のセーブを選ぶ画面です。@param {import('./Save.js').Save} save 記録 @param {string} from 戻り先(title・pause・result) */
  slots(save, from) {
    const row = ({ id, name, snap: s, when }) => {
      const at = new Date(when),
        two = (v) => String(v).padStart(2, '0'),
        f = FORMS.find((q) => q.id === s.form);
      return `<button class="meta slot" data-a="load" data-v="${id}"><span class="k">${id === 'auto' ? '自' : '手'}</span><span><b>${name}<small>${at.getMonth() + 1}/${at.getDate()} ${two(at.getHours())}:${two(at.getMinutes())}　${DIFFS[s.diff].name}</small></b><p>${f.name}　長さ <em>${fmtDuel(s.duel.len)}</em>　喰った龍 ${s.duel.felled}体　◆${num(s.duel.points)}　${fmtTime(s.duel.t)}</p><p class="nx">${save.redone(s) ? 'ここから始めると、「やり直しあり」の記録になります' : '中断した所からの続きです。「やり直しなし」の記録のままです'}</p></span></button>`;
    };
    this._open(
      `<div class="scr dense"><div class="panel"><h2>セーブから再開</h2><p class="lead">位置・長さ・力・まわりの龍が、セーブしたときの状態に戻ります。倒れると、その戦いのセーブは消えます。</p><div class="metas one">${save.slots.list.map(row).join('') || '<p>まだセーブがありません</p>'}</div><div class="acts"><button class="btn" data-a="${from}">もどる</button></div></div></div>`,
      from,
    );
    this._sel(0);
  }
  /** 強化を選ぶ画面です。 */
  levelup(g) {
    const c = g.choices
      .map((q, i) => {
        const e = q.evo ? EVOLVE[q.id] : UPGRADES[q.id],
          had = g.lv[q.id] || 0,
          lv = q.evo ? 1 : g.raised(q.id);
        const hint = q.evo
          ? ''
          : Object.values(EVOLVE)
              .filter((v) => v.need.some((n) => n[0] === q.id && had < n[1]))
              .map((v) => v.name)[0];
        return `<button class="card${q.evo ? ' evo' : ''}" data-a="pick" data-v="${i}"><div class="g"><span>${e.k}</span></div><h3>${e.name}</h3><div class="lv">${q.evo ? '神化' : had ? `${had} 段から ${lv} 段へ` : '新しい力'}</div><p>${q.evo ? e.text : e.text(lv)}</p>${hint ? `<p style="color:var(--gold);font-size:.95em;margin-top:.5em">育てると「${hint}」へ</p>` : ''}<span class="key">${i + 1}</span></button>`;
      })
      .join('');
    this._open(
      `<div class="scr lvup"><h2><small class="rise">成長　Lv.${g.level}</small>力を選ぶ</h2>${g.heap > 1 ? `<p class="heap">${g.heap}回分まとめて強化</p>` : ''}<div class="cards">${c}</div><div class="foot"><button class="btn" data-a="pickAuto">自動選択にする<small>今のカードも自動で選びます</small></button>${g.rerolls ? `<button class="btn" data-a="reroll">選び直す(あと${g.rerolls}回)</button>` : 'クリック、または 1・2・3'}</div></div>`,
    );
  }
  /** 一時停止の画面です。印の読み方(番人や龍がいるときは、その相手の攻撃)と、使える龍の技を確かめられます。@param {import('../sim/Game.js').Game} g ゲーム */
  pause(g) {
    const T = TRAITS[g.traitId],
      B = g.melee ? g.nearLord(70 * g.d.g) : g.boss;
    const arts = Object.entries(g.arts.owned)
      .map(([k, lv]) => `<div><b>${DRAGON_ARTS[k].k}　${DRAGON_ARTS[k].name}${lv > 1 ? `　${lv}段` : ''}</b><p>${DRAGON_ARTS[k].text}</p></div>`)
      .join('');
    this._open(
      `<div class="scr dense"><h2>ひとやすみ</h2><div class="rest"><div class="col"><button class="btn" data-a="resume">続ける</button><button class="btn" data-a="settings" data-v="pause">設定</button>${g.melee ? `<button class="btn" data-a="keep">ここをセーブする</button><button class="btn" data-a="leave">セーブして題名へ</button>${this.app.save.slots.list.length ? '<button class="btn" data-a="slots" data-v="pause">セーブから再開</button>' : ''}` : ''}${g.won || this.app.taste ? '' : '<button class="btn" data-a="retry">はじめから</button>'}${this.app.taste ? '<button class="btn" data-a="full">本編をはじめる</button>' : `<button class="btn" data-a="finish">${g.melee ? '無限龍戦' : g.staked ? '戦い' : '旅'}を終える</button>${this.app.home ? '<button class="btn" data-a="home">紹介ページにもどる</button>' : ''}`}</div>${
        B
          ? `<div class="legend foe" tabindex="0"><h3>${B.def.name}の攻撃</h3>${g.melee ? bare(moves(B.def)) : moves(B.def)}</div>`
          : `<div class="legend"><h3>攻撃の印</h3>${Object.keys(HOW)
              .map((k) => `<div>${mark(k)}<span><b>${HOW[k].name}</b><p>${HOW[k].text}</p></span></div>`)
              .join('')}</div>`
      }<div class="legend own" tabindex="0"><h3>${g.form.name}の技</h3><div><b>${SKILLS[g.form.skill].k}　${SKILLS[g.form.skill].name}<small>スペース</small></b><p>${SKILLS[g.form.skill].text}</p></div><div><b>${T.k}　${T.name}</b><p>${T.text}</p></div>${arts}</div></div></div>`,
      'resume',
    );
  }
  /**
   * 次の1回の目当てを、1つか2つ選びます。今回あと少しだったことと、次に選べるようになる龍です。
   * @param {object} r 今回の結果 @param {import('./Save.js').Save} save 記録 @returns {string} HTML
   */
  _next(r, save) {
    const out = [],
      pct = (v) => `${Math.max(1, Math.round(v * 100))}%`;
    if (r.by && r.foe) out.push(`${r.foe.name}の残り体力　<b>${pct(r.foe.left)}</b>`);
    else if (r.by && !r.endless && r.gauge > 0.35) out.push(`この世界の残り　<b>${pct(1 - r.gauge)}</b>`);
    const f = FORMS.filter((q) => q.unlock && !save.unlocked(q)).sort((a, b) => save.d[b.unlock[0]] / b.unlock[1] - save.d[a.unlock[0]] / a.unlock[1])[0];
    if (f) out.push(`${f.unlock[2]}と、<b>${f.name}</b>を選べる(いま ${save.d[f.unlock[0]].toLocaleString('ja-JP')})`);
    return out.length ? `<ul class="next">${out.map((q) => `<li>${q}</li>`).join('')}</ul>` : '';
  }
  /** 何に倒れ、次はどうすればよいかを、1つの枠にまとめます。@param {string} by 原因 @param {boolean} [duel] 鱗のない無限龍戦なら真 @returns {string} HTML */
  _cause(by, duel) {
    const t = THREATS[threatOf(by)];
    return `<div class="thr cause">${mark(t.how)}<div><b>${t.name}に倒れた<small>${HOW[t.how].name}</small></b><p>${duel ? bare(t.text) : t.text}</p></div></div>`;
  }
  /** 結果の数字を並べます。自己ベストがある数字には、比べた結果を添えます。@param {object} r 旅か龍戦の結果 @param {object} [was] 今回より前の自己ベスト @returns {string} HTML */
  _tally(r, was = {}) {
    const S = r.span,
      L = S ? fmtDuel(S) : fmtLen(r.length).join(''),
      st = [
        r.endless ? ['長さ', fmtDuel(r.length), 'length'] : [S ? '長さ' : '全長', L, S ? null : 'length'],
        r.endless ? ['喰った龍', `${r.felled}体`, null, r.lordsFelled ? `うちボス ${r.lordsFelled}体` : ''] : ['得点', r.score.toLocaleString('ja-JP'), 'score'],
        r.endless ? ['撃破ポイント', `◆ ${num(r.points)}`] : ['一度に囲んだ数', r.bestLoop, 'bestLoop'],
        ['喰った数', r.eaten.toLocaleString('ja-JP')],
        ['時間', fmtTime(r.time)],
        r.endless ? ['長さの順位', `${r.place}位 / ${r.of}匹`] : ['最多連続数', r.bestChain, 'bestChain'],
        r.endless ? ['1位を守った時間', fmtTime(r.held)] : ['尾喰い', r.tails],
        ['得た魂', `+${r.got ?? r.souls}`, null, r.slain ? `龍 ${r.slain}体${(r.got ?? r.souls) < r.souls ? '(残りは受取済み)' : ''}` : `龍を1体喰うと ${SOULS}つ`],
      ]
        .map(([a, b, k, note]) => {
          const old = k && was[k],
            top = old && r[k] > old,
            text = (v) => (k === 'length' ? (r.endless ? fmtDuel(v) : fmtLen(v).join('')) : num(v));
          return `<div><small>${a}</small><b>${b}</b>${old ? `<em class="${top ? 'top' : ''}">${top ? '自己ベスト更新' : `自己ベスト ${text(old)}`}</em>` : note ? `<em>${note}</em>` : ''}</div>`;
        })
        .join('');
    return `<div class="stats">${st}</div>`;
  }
  /**
   * 結果の画面です。旅から無限龍戦へ続いたときは、無限龍戦の結果を先に見せ、「次へ」で旅の結果へ進みます。
   * @param {object} r 結果 @param {import('./Save.js').Save} save 記録 @param {string[]} news 新しい達成 @param {boolean} best 記録を更新したか @param {object|null} won 喰い終えた旅の結果。r と同じ物です @param {boolean} [stir] 裏ボスに、いま初めて挑めるようになったか @param {object} [was] 今回より前の自己ベスト @param {boolean} [more] このあとに旅の結果が続くなら真。選べるのは「次へ」だけです
   */
  result(r, save, news, best, won, stir, was, more) {
    const at = STAGES[r.stage]?.kanji,
      head = (won || r).truth
        ? '夢幻大蛇を、喰い尽くした'
        : won
          ? won.trial
            ? '虚空ノ龍を、喰った'
            : '宇宙を喰い終えた'
          : r.trial
            ? `${r.from > LAST ? '夢幻大蛇' : '虚空ノ龍'}に、届かなかった`
            : r.endless
              ? `${fmtDuel(r.length)}で${r.by ? '眠りにつく' : '終えた'}`
              : r.ate
                ? `宇宙を喰い終え、夢幻大蛇${r.by ? 'に倒れた' : 'の前で終えた'}`
                : r.by
                  ? `${at}で眠りにつく`
                  : `${at}で、旅を終えた`;
    this._open(
      `<div class="scr dense">${won ? '<div class="ends"></div>' : ''}<div class="panel${won ? ' tale' : ''}" style="position:relative;${won ? 'background:#07070dcc' : ''}"><h2>${head}<small class="df">${DIFFS[r.diff].name}</small></h2>${won ? `<p style="font-family:var(--mincho);font-size:1.2em">${won.truth ? '喰われた十二の龍の夢が、ほどけて、星になる。' : 'すべてを囲んだ輪の中に、小さな町の灯が、ひとつともる。'}</p>` : ''}${best ? `<p style="color:var(--gold);font-size:1.2em">最長記録更新${r.redo ? '(やり直しありの記録)' : ''}</p>` : ''}${r.by ? `<div class="why">${this.app.replay.ready ? '<canvas class="replay" width="640" height="360"></canvas>' : ''}<div>${this._cause(r.by, r.endless)}${this._next(r, save)}</div></div>` : ''}${this._tally(r, was)}<p class="rankresult ${dragonRank(save.d).level>this.app.game?.startRank?"rankRise":""}">${rankSummary(save.d,this.app.game?.startRank,this.app.game?.startSeals)}</p>${news.length ? `<p style="line-height:1.9">達成: ${news.join('、')}</p>` : ''}${stir ? '<p style="color:var(--gold);line-height:1.9">「むずかしい」の無限龍戦で、長さ1極光年を超えた。<br>喰われた十二の龍が、夢幻大蛇となって目を覚ました。題名の「夢幻大蛇に挑む」から挑める。</p>' : ''}<div class="acts">${more ? '<button class="btn" data-a="next">次へ</button>' : `${this._rally()}${stir ? '<button class="btn" data-a="truth">夢幻大蛇に挑む</button>' : ''}<button class="btn" data-a="${won && !r.trial ? 'again' : 'retry'}">${won && !r.trial ? '輪廻の旅に出る' : r.trial ? 'もう一度挑む' : 'もう一度'}</button>${won && save.d.clears ? '<button class="btn" data-a="endless">無限龍戦に挑む</button>' : ''}<button class="btn" data-a="meta">龍脈を育てる(魂 ${save.d.souls})</button><button class="btn" data-a="title">タイトルに戻る</button>`}</div></div></div>`,
      more ? 'next' : 'title',
    );
    this._sel(0);
  }
  /** ラスボス戦で倒れたあとに出す、やり直しのボタンです。@returns {string} HTML */
  _rally() {
    const c = this.app.rally;
    return c ? `<button class="btn" data-a="rally">${c.last === 'truth' ? '夢幻大蛇' : `虚空ノ龍 第${c.last === 'apex' ? 2 : 1}の姿`}から、やり直す</button>` : '';
  }
  /** 体験版の終わりの画面です。やり直しは置かず、本編へ進む道だけを見せます。@param {import('../sim/Game.js').Game} g ゲーム */
  tasted(g) {
    this._open(
      `<div class="scr"><h2>${g.over ? '龍は、ここで力尽きた' : `${g.boss?.def.name || '番人'}が、立ちはだかる`}</h2><p style="line-height:1.9;text-align:center">ここまでで、${fmtLen(g.realLength).join('')}。<br>つづきは、930億光年まで。</p><div class="acts"><button class="btn" data-a="full">本編をはじめる</button></div></div>`,
    );
    this._sel(0);
  }
  /** 難しさを選ぶ、3つ並びのボタンです。下に、選んでいる難しさの説明を添えます。@param {import('./Save.js').Save} save 記録 @returns {string} HTML */
  _diff(save) {
    const at = !save.d.clears && save.d.diff === 'hard' ? 'normal' : save.d.diff;
    return `<div class="diff"><div class="seg">${Object.entries(DIFFS)
      .map(([k, q]) => `<button data-a="diff" data-v="${k}" ${k === "hard" && !save.d.clears ? "disabled" : ""} class="${k === at ? 'on' : ''}">${k === at ? '● ' : ''}${k==="hard"&&!save.d.clears?'<i class="hardSeal" aria-label="未解放">封</i>':""}${q.name}</button>`)
      .join('')}</div><p>${save.d.clears ? DIFFS[at].text : (at === "easy" ? "鱗4枚" : "鱗3枚") + "・宵町は何度でも練習できます。「むずかしい」は本編クリアで解放"}</p></div>`;
  }
  /**
   * 龍の絵です。
   * @param {object} f 龍 @param {number} hue 色の番号(0〜2) @param {boolean} [live] 動く絵の枠にするなら真。中身は DragonShow が描きます @returns {string} HTML
   */
  _face(f, hue, live) {
    if (live) return '<canvas class="face live" width="880" height="380"></canvas>';
    return `<img class="face" src="${this.app.view.portraits.get(f.id + '+'.repeat(hue), lookOf(f, hue))}" alt="${f.name}">`;
  }
  /** 姿を隠した龍や色の、絵の代わりです。@returns {string} HTML */
  _veil() {
    return '<span class="veil">？</span>';
  }
  /**
   * 技かパッシブスキルの欄です。まだ選べない龍では、名前だけを見せ、効果は「？？？」とし、映像も出しません。
   * @param {object} f 龍 @param {'skill'|'trait'} kind 種類 @param {boolean} open 選べる龍なら真 @returns {string} HTML
   */
  _power(f, kind, open) {
    const id = traitOf(f, this.app.save.dreamt),
      { name, text } = kind === 'skill' ? SKILLS[f.skill] : TRAITS[id];
    return `<div class="skill"><div><small>${kind === 'skill' ? 'スペースの技' : 'パッシブスキル'}</small><b>${name}</b><p>${open ? text : '？？？'}</p></div>${open ? this.clips.frame(f.id, kind === 'trait' && id === 'mugen' ? 'dream' : kind, name) : ''}</div>`;
  }
  /**
   * 選べるようになった龍や色を、姿つきで知らせる画面です。パッシブスキル「夢幻」は、効果を見せる映像つきで知らせます。
   * @param {Array<{form:object,hue:number,dream?:boolean}>} list 増えたもの。dream が真のものは「夢幻」です
   */
  opened(list) {
    const one = list.every((q) => q.form === list[0].form);
    this._open(
      `<div class="scr dense"><h2>${list.some((q) => q.dream) ? '「夢幻」を解放した' : '選べる龍が増えた'}</h2><div class="opened${list.length > 3 ? ' many' : ''}">${list
        .map(
          ({ form: f, hue, dream }) =>
            dream
              ? `<div>${this.clips.frame(f.id, 'dream', TRAITS.mugen.name)}<small>${f.name}のパッシブスキル</small><b>「${TRAITS[f.trait].name}」が「${TRAITS.mugen.name}」に</b><p>${TRAITS.mugen.text}</p></div>`
              : `<div>${this._face(f, hue)}<small>${hue ? HUES[hue] : f.dragon ? '界の龍' : 'はじめの龍'}</small><b>${f.name}${hue ? `「${lookOf(f, hue).name}」` : ''}</b><p>${hue ? `条件: ${this._cond(f, hue)}` : `スペースの技「${SKILLS[f.skill].name}」<br>${SKILLS[f.skill].text}`}</p></div>`,
        )
        .join(
          '',
        )}</div><div class="acts"><button class="btn" data-a="result">結果を見る</button>${!one ? '<button class="btn" data-a="forms">龍を選ぶ</button>' : `<button class="btn" data-a="form" data-v="${list[0].form.id}">この龍を選ぶ</button>`}</div></div>`,
      'result',
    );
    this.clips.play(this.cur);
    // 映像ではなく、「結果を見る」を選んだ状態で開きます
    this._sel(this.items.findIndex((b) => b.dataset.a === 'result'));
  }
  /** 色を選べるようになる条件です。いつもの色は、龍を解放するだけで選べます。@param {object} f 龍 @param {number} hue 色の番号 @returns {string} */
  _cond(f, hue) {
    if (!hue) return '龍を解放すると、選べます';
    return this.app.save.goalOf(lookOf(f, hue));
  }
  /** 能力の棒を並べます。まん中の線が、金龍の値です。@param {object} f 龍 @param {boolean} [full] 数字も添えるなら真 @returns {string} HTML */
  _stats(f, full) {
    return `<div class="abil${full ? ' full' : ''}">${ABILITY.map(([k, name, of]) => {
      const v = of(f.mod);
      return `<div><span>${full ? name : k}</span><i style="--v:${Math.max(0.04, Math.min(1, (v - 0.55) / 0.9)).toFixed(3)}"></i>${full ? `<b>${v === 1 ? '標準' : `${v > 1 ? '+' : '−'}${Math.round(Math.abs(v - 1) * 100)}%`}</b>` : ''}</div>`;
    }).join('')}</div>`;
  }
  /**
   * 龍を選ぶ画面です。左に12体の姿と能力を並べ、右に、見ている龍のくわしい説明を出します。
   * @param {import('./Save.js').Save} save 記録 @param {string} [view] 見ている龍の id。書かないときは、選んでいる龍です
   */
  forms(save, view) {
    const cur = FORMS.find((f) => f.id === (view || save.d.form)) || FORMS[0],
      T = TRAITS[cur.trait],
      open = save.unlocked(cur),
      worn = save.worn(cur.id);
    this.viewing = cur.id;
    if (open) this.app.view.show.set(cur.id + worn, lookOf(cur, worn), cur.mod, T.make.born);
    /** その龍の、無限龍戦のいちばん長い長さです。 */
    const duel = (f) => (save.d.lenBy[f.id] != null ? fmtDuel(save.d.lenBy[f.id]) : save.d.reBy?.[f.id] != null ? '通常記録なし' : '未挑戦');
    /** 龍1体の札です。まだ選べない龍は姿を隠し、名前と能力に、「未解放」の札と条件を添えます。 */
    const card = (f) => {
      const u = save.unlocked(f);
      return `<button class="form${cur === f ? ' on' : ''}${u ? '' : ' lock'}" data-a="form" data-v="${f.id}">${u ? this._face(f, save.worn(f.id), cur === f) : this._veil()}${save.d.form === f.id ? '<em>選択中</em>' : u ? '' : '<em class="no">未解放</em>'}${u ? `<i class="wins"><span>クリア <b>${save.d.wonBy[f.id] || 0}回</b></span><span>無限龍戦 <b>${duel(f)}</b></span></i>` : ''}<b>${f.name}<small>${f.type}</small></b><p>${u ? `${SKILLS[f.skill].name}・${TRAITS[traitOf(f, save.dreamt)].name}` : goal(f)}</p>${this._stats(f)}</button>`;
    };
    /** 色を選ぶ札です。まだ選べない色は、姿と名前を隠し、条件だけを書きます。 */
    const dye = (hue) => {
      const can = open && save.owns(cur.id, hue);
      return `<button class="dye${open && hue === worn ? ' on' : ''}" ${can ? `data-a="wear" data-v="${hue}"` : 'disabled'}>${open && (!hue || save.owns(cur.id, hue)) ? this._face(cur, hue) : this._veil()}<span><b>${hue ? `<small>${HUES[hue]}</small>${save.owns(cur.id, hue) ? lookOf(cur, hue).name : 'まだ見ぬ色'}` : HUES[0]}</b>${can ? '' : `<p>${this._cond(cur, hue)}</p>`}</span></button>`;
    };
    this._open(
      `<div class="scr dense"><div class="panel pick"><div class="left"><h2>龍を選ぶ</h2><div class="forms">${FORMS.map(card).join('')}</div></div><div class="about">${open ? this._face(cur, worn, true) : this._veil()}<h3>${cur.name}<small>${cur.type}${open ? `　${cur.text}` : ''}</small></h3>${open ? `<div class="won"><p>クリア<b>${save.d.wonBy[cur.id] || 0}回</b></p><p>無限龍戦の最長記録<b>${duel(cur)}</b></p>${save.d.reBy[cur.id] ? `<p>やり直しありの最長<b>${fmtDuel(save.d.reBy[cur.id])}</b></p>` : ''}</div>` : ''}${
        open ? '' : `<p class="goal"><b>解放の条件</b>${goal(cur)}</p>`
      }${this._power(cur, 'skill', open)}${this._power(cur, 'trait', open)}${this._stats(cur, true)}<div class="dyes">${[0, 1, 2].map(dye).join('')}</div>${this._diff(save)}<div class="acts"><button class="btn" ${open ? 'data-a="start"' : 'disabled'}>この龍で旅に出る</button><button class="btn" data-a="title">もどる</button></div></div></div></div>`,
      'title',
    );
    this.clips.play(this.cur);
  }
  /** 永続の強化の画面です。いまの効き目と、次に育てたときの効き目を並べます。 */
  meta(save,bought=false) {
    this.veinKey ||= 'xp';
    this._open(forgeHTML(save.d,this.veinKey,bought,this._rally()),'title');
  }
  /** 記録の画面です。 */
  records(save) {
    const d = save.d;
    this._open(
      `<div class="scr"><div class="panel"><h2>記録</h2><div class="stats">${[
        ['旅の回数', d.runs],
        ['宇宙を喰った数', d.clears],
        ...Object.entries(DIFFS).map(([k, q]) => [`${q.name}で喰った数`, d.won[k] || 0]),
        ['旅の最長記録', d.bestLen ? fmtLen(d.bestLen).join('') : '記録なし'],
        ['最高得点', d.bestScore.toLocaleString('ja-JP')],
        ['無限龍戦の最長記録', d.duelLen ? fmtDuel(d.duelLen) : '記録なし'],
        ['無限龍戦の最長記録(やり直しあり)', d.duelRe ? fmtDuel(d.duelRe) : '記録なし'],
        ['「むずかしい」の無限龍戦の最長記録', d.hardLen ? fmtDuel(d.hardLen) : '記録なし'],
        ...(d.truthLen ? [['夢幻大蛇との戦いの最長', fmtDuel(d.truthLen)]] : []),
        ...(d.truthLen || d.truths ? [['夢幻大蛇を倒した数', d.truths]] : []),
        ['無限龍戦での最多撃破数', d.duels ? `${d.duelFelled}体` : '記録なし'],
        ['無限龍戦の最高撃破ポイント', d.duelPoints ? `◆ ${num(d.duelPoints)}` : '記録なし'],
        ['無限龍戦の最長首位時間', d.duelHeld ? fmtTime(d.duelHeld) : '記録なし'],
        ['一度に囲んだ数', d.bestLoop],
        ['最短クリアタイム', d.bestTime ? fmtTime(d.bestTime) : '記録なし'],
        ['喰った総数', d.eaten.toLocaleString('ja-JP')],
      ]
        .map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`)
        .join(
          '',
        )}</div><div class="ach">${ACHIEVEMENTS.map(([k, t]) => `<div class="${d.ach[k] ? 'on' : ''}">${t}</div>`).join('')}</div><div style="margin-top:1.8em"><button class="btn" data-a="title">もどる</button></div></div></div>`,
      'title',
    );
  }
  /** キーの配置を変える画面です。@param {import('./Keymap.js').Keymap} map 配置 @param {string} from 設定の画面の、戻り先 @param {string} [wait] いま、新しいキーを待っている操作 */
  keys(map, from, wait) {
    this._open(
      `<div class="scr"><div class="panel set"><h2>キーの配置</h2><div class="rows">${ACTIONS.map(
        ([id, name]) => `<div class="row"><span>${name}</span><div class="seg"><button data-a="bind" data-v="${id}" class="${wait === id ? 'on' : ''}">${wait === id ? '割り当てるキーを押す' : map.label(id)}</button></div></div>`,
      ).join('')}</div><p class="info">${wait ? 'Escでキャンセル' : '使用中のキーを選ぶと、割り当てが入れ替わります'}</p><div class="end" style="margin-top:1.4em"><button class="btn" data-a="unbind">はじめの配置に戻す</button><button class="btn" data-a="settings" data-v="${from}">もどる</button></div></div></div>`,
      wait ? undefined : 'keysBack',
    );
  }
  /** 設定の画面です。@param {object} save 記録 @param {string} [from] 戻り先 */
  settings(save, from) {
    const s = save.d.set,
      back = from === 'pause' ? 'pause' : 'title',
      rg = (k, n) => `<label class="row"><span>${n}</span><input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-s="${k}"></label>`,
      sg = (k, n, o) =>
        `<div class="row"><span>${n}</span><div class="seg">${o.map(([v, t]) => `<button data-a="set" data-v='${JSON.stringify([k, v])}' class="${s[k] === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
    this._open(
      `<div class="scr"><div class="panel set"><h2>設定</h2><div class="rows">${rg('master', '全体の音量')}${rg('bgm', '音楽')}${rg('sfx', '効果音')}${sg(
        'quality',
        '画質',
        [
          ['auto', '自動'],
          ['high', '高'],
          ['mid', '中'],
          ['low', '低'],
        ],
      )}${sg("autoPick","戦闘中の強化",[[false,"手動"],[true,"自動"]])}${sg('shake', '画面の揺れ', [
        [1, 'あり'],
        [0.4, '弱め'],
        [0, 'なし'],
      ])}${sg('flash', '強い光', [
        [1, 'あり'],
        [0.25, '弱め'],
      ])}${sg('fps', 'fps の表示', [
        [true, 'あり'],
        [false, 'なし'],
      ])}${sg('view', 'カメラの遠さ', [
        [0.88, '近い'],
        [1, 'ふつう'],
        [1.16, '遠い'],
      ])}${sg('dash', '加速のしかた', [
        ['hold', '押している間'],
        ['tap', '押すたびに切りかえ'],
      ])}${sg('steer', 'キーとパッドの曲がり方', [
        ['aim', '進む向きを押す'],
        ['turn', '左右に曲がる'],
      ])}${sg('text', '遊んでいる間の文字', [
        [1, 'ふつう'],
        [1.15, '大きい'],
        [1.3, 'とても大きい'],
      ])}</div><p class="info">マウス: 指した方へ泳ぎ、ボタンで技を出して加速　パッド: 左スティックで泳ぎ、どのボタンでも技を出して加速<br>矢印・Shift・Esc は、キーの配置を変えても使えます　全画面: F11</p><div class="row"><span>キーの配置</span><div class="seg"><button data-a="keys" data-v="${back}">変える</button></div></div><div class="row"><span>攻撃の説明と、宵町の練習</span><div class="seg"><button data-a="relearn" data-v="${back}">${Object.keys(save.d.seen).length || save.d.practiced ? 'はじめから出す' : '次の旅で出ます'}</button></div></div><div class="end" style="margin-top:1.4em"><button class="btn" data-a="${back}">もどる</button></div></div></div>`,
      back,
    );
    for (const i of this.cur.querySelectorAll('input'))
      i.addEventListener('input', () => {
        s[i.dataset.s] = +i.value;
        this.app.audio.apply();
        save.write();
      });
  }
}
