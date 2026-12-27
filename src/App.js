import { TouchControls } from './ui/Touch.js';
import { veinLimit, dragonLoadout, dragonRank, sealPage } from './ui/DragonRank.js';
import { Game } from './sim/Game.js';
import { Bot } from './sim/Bot.js';
import { STAGES } from './sim/stages.js';
import { View, MAW_TIME } from './render/View.js';
import { Replay } from './ui/Replay.js';
import { num } from './ui/DuelHud.js';
import { fmtDuel } from './ui/format.js';
import { Keymap } from './ui/Keymap.js';
import { Hud } from './ui/Hud.js';
import { Menus } from './ui/Menus.js';
import { Guide } from './ui/Guide.js';
import { MiniMap } from './ui/MiniMap.js';
import { Booth } from './ui/Booth.js';
import { Cinema } from './ui/Cinema.js';
import { DEBUG, Save, STIR } from './ui/Save.js';
import { GameAudio } from './audio/Audio.js';
import { UPGRADES, EVOLVE, FORMS, META, META_STEP, metaCost } from './sim/upgrades.js';
import { diffOf } from './sim/difficulty.js';
import { Snapshot } from './sim/Snapshot.js';
import { clamp } from './sim/math.js';
import { artLabel } from './sim/threats.js';
import { DEEP, LAST } from './sim/stages.js';
import { Pacer } from './render/Pacer.js';
import { LordFilm, WardenFilm, VoidFilm, HydraFilm, UnboundFilm, EndFilm } from './render/films.js';

/** 段が上がったときの言葉です。第1の姿と、第2の姿の順です。 */
const SWELL = [
  ['星を、越えた', '星雲を、抜けた', '銀河が、指に絡む', '銀河を、見下ろす', '銀河団を、跨いだ', '光の網を、破った', '闇の果てに、届く', '虚空ノ龍が、縮んで見える', '虚空ノ龍に、並ぶ'],
  ['光を、置き去りにした', '時空が、体にたわむ', '宇宙が、手のひらに', '虚空ノ龍と、並ぶ', '宇宙の端が、見える', '虚空ノ龍が、縮んで見える', '宇宙の半分を、跨いだ', '虚空ノ龍を、見下ろす', '宇宙が、狭い'],
];
/** 無限龍戦を自動でセーブする間隔と、再開の合図の秒数です。 */
const KEEP = { every: 60, ready: 3 };
/** 刹那の間の、時の進み方です(1が普段の速さ)。 */
const PERIL_SLOW = 0.36;

/** 虚空ノ龍や夢幻大蛇が使う技と、夢幻大蛇から継ぐ技の音です。[音, 大きさ, 高さ] の組です。 */
const TRUE_CALL = { hoe: ['roar', 0.6, 1.1], ring: ['roar', 1, 0.7], kaze: ['meteor', 0.6, 1.4], kori: ['frost', 0.9, 0.8], ago: ['boss', 0.7, 0.8], kage: ['shadow', 1, 0.6], tsui: ['roar', 1, 0.5], saki: ['shadow', 0.7, 1.3] };
const TRUE_HIT = { hoe: ['stomp', 0.4, 1.2], kaze: ['shadow', 0.45, 1.7], kori: ['frost', 0.55, 1.2], ago: ['stomp', 0.9, 0.85], kage: ['devour', 0.9, 0.7], tsui: ['devour', 1, 0.5], saki: ['arthit_mu', 0.6, 1.35] };
const PENTA = [1, 1.0595, 1.3348, 1.4983, 1.5874, 2, 2.1189, 2.6697, 2.9966, 3.1748, 4];

/** 押し続けると早送りになる場面と、その速さです。どの場面も、省かずに短くできます。 */
const HASTE = { on: new Set(['ascend', 'omen']), k: 3 };
/** スペースの技に重ねる音です。[効果音, 大きさ, 高さ] の組です。 */
const CAST = {
  kazewatari: ['tail', 0.6, 1.25],
  itebuki: ['frost', 0.9, 0.85],
  kamikudaki: ['bite', 0.9, 0.7],
  kagenui: ['shadow', 0.8, 1],
  tourou: ['arthit_okuribi', 0.6, 1.2],
  raitei: ['arthit_ikazuchi', 0.55, 1.15],
  hikishio: ['art_oshio', 0.6, 1.1],
  hoshifuri: ['art_seiza', 0.6, 1.2],
  homura: ['art_koen', 0.6, 1.1],
  yamigoromo: ['art_shoku', 0.55, 0.9],
  tokidome: ['art_mu', 0.9, 0.7],
};

/** 画面・操作・音・ゲーム本体をつなぐクラスです。 */
export class App {
  /** 画面・音・記録・入力を用意します。引数はなく、URL の指定(auto・manual・stage・seed・q など)を読みます。 */
  constructor() {
    this.p = new URLSearchParams(location.search);
    /** 紹介ページの中で、最初の町を番人が現れるまで遊ぶ、体験版かどうかです。記録は読まず、残しもしません。 */
    this.taste = this.p.has('taste');
    this.save = new Save(this.taste);
    /** 紹介ページの場所です。紹介ページと一緒に配る形(tools/site.mjs)でだけ、入ります。 */
    this.home = document.querySelector('meta[name=home]')?.content;
    /** ラスボス戦で倒れたときの控えです。次の旅に出るまで、ここからやり直せます。 */
    this.rally = null;
    this.audio = new GameAudio(this.save.d.set);
    this.ui = document.getElementById('ui');
    this.canQuit = !!window.wagurai;
    const q = this.save.d.set.quality;
    this.pacer = new Pacer(this.save.d.pace);
    this.view = new View(document.getElementById('c'), this.p.get('q') || (q === 'auto' ? this.pacer.q : q));
    if (q === 'auto' && !this.p.get('q')) this.view.pace(this.pacer.q, this.pacer.dyn);
    this.hud = new Hud(this.ui);
    this.map = new MiniMap(this.hud.el);
    this.guide = new Guide(this.ui, this.save);
    this.cinema = new Cinema(this.ui);
    /** 流しているムービーです。流している間、ゲームの計算は止まります。 */
    this.film = null;
    this.menus = new Menus(this.ui, this);
    /** 倒れる直前の画面を残し、結果の画面で見せる係です。 */
    this.replay = new Replay();
    this.state = 'title';
    this.keys = new Set();
    this.mouse = { x: innerWidth / 2, y: innerHeight / 3, down: false };
    this.dev = 'mouse';
    this.stop = 0;
    this.slow = 1;
    this.bot = null;
    this.heatV = 0;
    this.hud.onMile = () => this.audio.play('mile', 0.7);
    /** キーの配置です。 */
    this.keymap = new Keymap(this.save.d.set);
    /** 新しいキーを待っている操作です。待っていなければ null です。 */
    this.binding = null;
    /** 紹介ページの枠の中での、待ち方と始まり方です。体験版でだけ使います。 */
    this.booth = this.taste ? new Booth(this) : null;
    this._text();
    this._input();
    this.touch = new TouchControls(this);
  }
  /** 読み込みを終えてから、題名画面を出します。体験版では、題名を通らずに、町から始めます。 */
  async boot() {
    this.booth?.step(0.2);
    await Promise.all([this.view.load('img/cosmos.jpg'), document.fonts?.ready]);
    this.booth?.step(0.5);
    // 体験版では題名の裏の世界を作らず、紹介ページを送っている間の重さを減らします
    if (!this.taste) this._demo();
    if (this.p.has('auto')) this.start({ stage: +(this.p.get('stage') || 0), seed: +(this.p.get('seed') || 5) });
    else if (this.taste) this.booth.ready();
    else {
      this.menus.title(this.save);
      this.audio.music('title');
      // Windows 版は、操作を待たずに音を出せます
      if (this.canQuit) this.audio.start();
    }
    if (!this.p.has('manual')) requestAnimationFrame((t) => this._frame(t));
    window.__ready = true;
  }
  /** 紹介ページの場面を、最初の町から始めます。開いている画面は閉じます。 */
  begin() {
    this.audio.muffle(false);
    this.start({ seed: 5 });
  }
  /** 操作に反応して、音の仕組みを始めます。 */
  _sound() {
    if (!this.booth || this.booth.loud) this.audio.start();
  }
  /** 題名の裏で動かす、最初の世界を用意します。 */
  _demo() {
    this.game = new Game({ seed: 3 });
    this.view.start(this.game);
    this.view.render(0.016, 0.016);
  }
  /** 操作の受け取りを用意します。 */
  _input() {
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.dev = 'mouse';
    });
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      this._sound();
      // どのボタンでも、同じように働きます。押しても何も起きないボタンを作らないためです
      if (this.film && this.state === 'play') this._skip();
      else this.mouse.down = true;
    });
    addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') return;
      this.mouse.down = false;
    });
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('visibilitychange', () => this.audio.scene(this.state,this.game,this.film,document.hidden));
    addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
      if (this.booth) this.booth.left();
      else if (this.state === 'play' && !this.bot) this.act('pause');
    });
    addEventListener('keydown', (e) => {
      // 紹介ページの一番上では、キーはページを送るために使います
      if (this.booth?.parade) return;
      this._sound();
      const k = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(k)) e.preventDefault();
      if (e.repeat) return;
      if (this.binding) {
        e.preventDefault();
        return this._bind(k);
      }
      if (this.state === 'play') {
        const on = this.keymap.of(k);
        if (this.film && (on === 'cast' || on === 'pause' || k === 'Enter' || k === 'Space')) return this._skip();
        if (on === 'pause') {
          this.act('pause');
          return;
        }
        this.press(k);
        return;
      }
      if (this.state === 'pause' && (k === 'PageDown' || k === 'PageUp')) {
        const list = this.menus.cur?.querySelector(e.shiftKey ? '.own' : '.foe');
        if (list) {
          e.preventDefault();
          list.scrollTop += list.clientHeight * (k === 'PageDown' ? 0.8 : -0.8);
          return;
        }
      }
      const m = {
        ArrowRight: 'next',
        ArrowDown: 'next',
        KeyD: 'next',
        KeyS: 'next',
        Tab: e.shiftKey ? 'prev' : 'next',
        ArrowLeft: 'prev',
        ArrowUp: 'prev',
        KeyA: 'prev',
        KeyW: 'prev',
        Enter: 'ok',
        Space: 'ok',
        Escape: 'back',
        Digit1: '1',
        Digit2: '2',
        Digit3: '3',
        KeyR: 'r',
      }[k];
      if (m) this._menuKey(m);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('resize', () => this.view.resize());
  }
  /** 遊んでいる間に押されたキーを、押されている物に加えます。@param {string} k キー */
  press(k) {
    const on = this.keymap.of(k);
    this.keys.add(k);
    if (on && on !== 'cast') this.dev = 'key';
  }
  /** 待っている操作に、押されたキーを割り当てます。@param {string} code キー */
  _bind(code) {
    const id = this.binding.id;
    if (code !== 'Escape' && !this.keymap.bind(id, code)) {
      this.audio.play('ui_move', 0.6);
      return;
    }
    this.save.write();
    this.audio.play('ui_ok');
    const from = this.binding.from;
    this.binding = null;
    this.keysFrom = from;
    this.menus.keys(this.keymap, from);
  }
  /** 画面にキーを渡します。画面が出た直後の決定は、誤操作とみなして受け付けません。@param {string} m 動作 */
  _menuKey(m) {
    if ((m === 'ok' || m === 'r') && performance.now() - (this.lvAt || 0) < 350) return;
    this.menus.key(m);
  }
  /** つながっているパッドです。ページの枠の中などで読む許可がなければ、ないものとして扱います。@returns {Gamepad|undefined} */
  _gamepad() {
    if (this.padless) return undefined;
    try {
      return [...(navigator.getGamepads?.() || [])].find(Boolean);
    } catch {
      this.padless = true;
      return undefined;
    }
  }
  /** パッドの状態を読みます。@returns {{x:number,y:number,dash:boolean}|null} */
  _pad() {
    const p = this._gamepad();
    if (!p) return null;
    const b = (i) => p.buttons[i]?.pressed,
      now = { next: b(15) || b(13) || p.axes[0] > 0.6, prev: b(14) || b(12) || p.axes[0] < -0.6, ok: b(0), back: b(1), start: b(9) || b(8) },
      o = this.padO || {};
    this.padO = now;
    const hit = (k) => now[k] && !o[k];
    if (this.state !== 'play') {
      for (const k of ['next', 'prev', 'ok', 'back'])
        if (hit(k)) {
          this._sound();
          this._menuKey(k);
        }
    } else if (this.film) {
      if (hit('ok') || hit('back') || hit('start')) this._skip();
    } else if (hit('start')) this.act('pause');
    let x = p.axes[0] || 0,
      y = p.axes[1] || 0;
    if (b(14)) x = -1;
    if (b(15)) x = 1;
    if (b(12)) y = -1;
    if (b(13)) y = 1;
    if (Math.hypot(x, y) > 0.3) {
      this.dev = 'pad';
      this.booth?.touch();
    }
    return { x, y, dash: [0, 1, 2, 3, 4, 5, 6, 7].some(b) };
  }
  /** 今の入力を、向きと加速に変えます。 */
  _read() {
    const d = this.game.d,
      K = this.keys,
      pad = this._pad();
    let dir = null,
      on = (id) => (this.keymap.held(id, K) ? 1 : 0),
      dash = this.touch?.boost != null || this.mouse.down || !!on('cast') || !!pad?.dash;
    const S = this.save.d.set;
    // 「押すたびに切りかえ」では、息が切れるまで加速を続けます。加速しない龍には関わりません
    if (S.dash === 'tap' && !d.still) {
      if (dash && !this.held) this.dashOn = !this.dashOn;
      if (d.stamina <= 0.01) this.dashOn = false;
      this.held = dash;
      dash = this.dashOn;
    }
    if (this.dev === 'touch') return { dir: this.touch.direction(d), dash };
    if (S.steer === 'turn' && this.dev !== 'mouse') {
      // 「左右に曲がる」では、押している間だけ、今の向きから曲がります
      const x =
        this.dev === 'key'
          ? on('right') - on('left')
          : Math.abs(pad?.x || 0) > 0.3
            ? pad.x
            : 0;
      return { dir: x ? d.dir + clamp(x * 1.4, -1.4, 1.4) : null, dash };
    }
    if (this.dev === 'key') {
      const x = on('right') - on('left'),
        y = on('down') - on('up');
      if (x || y) dir = Math.atan2(y, x);
    } else if (this.dev === 'pad' && pad) {
      if (Math.hypot(pad.x, pad.y) > 0.3) dir = Math.atan2(pad.y, pad.x);
    } else {
      const g = this.view.toGround(this.mouse.x, this.mouse.y),
        x = g.x - d.x,
        z = g.z - d.z;
      if (Math.hypot(x, z) > 2.4 * d.g) dir = Math.atan2(z, x);
    }
    return { dir, dash };
  }
  /** 旅を始めます。@param {object} o 開始条件(stage・loop・endless・seed・arts) @param {object} [snap] 無限龍戦のセーブ。あれば、そのときの状態から始めます */
  start(o = {}, snap) {
    const d = this.save.d,
      c = o.carry,
      fromTitle = !!(o.endless || o.trial);
    this._cut(true);
    // やり直しでは、「もう一度」の行き先を、もとの旅のままにします
    if (!c) this.lastOpt = o;
    this.rally = null;
    /** 宇宙を喰い終えた瞬間に記録した、達成と、増えた龍や色です。 */
    this.cleared = null;
    /** その記録をする前の、自己ベストです。 */
    this.past = null;
    /** 無限龍戦の結果のあとに見せる、旅の結果です。 */
    this.trip = null;
    this.bot = this.p.has('auto') ? new Bot(+(this.p.get('skill') || 0.9), 5) : null;
    if (snap) this.game = Snapshot.load({ ...snap, redo: this.save.redone(snap), dreamt: this.save.dreamt });
    else this.game = new Game({
      seed: o.seed ?? Date.now() & 0xffffff,
      run: Date.now().toString(36),
      form: c?.form || d.form,
      hue: c ? c.hue : this.save.worn(d.form),
      meta: dragonLoadout(d),
      diff: d.clears || o.truth ? (c?.diff || o.diff || d.diff) : (o.diff || d.diff) === 'easy' ? 'easy' : 'normal',
      loop: o.loop || 0,
      stage: o.stage || 0,
      tutorial: !d.tutorial && !o.stage && !o.loop && !o.endless,
      endless: o.endless,
      practice: (o.diff || d.diff) !== 'hard' && !o.stage && !o.endless && !o.trial || (!d.clears && !o.stage && !o.endless && !o.trial && !o.truth),
      arts: o.arts,
      lv: o.lv,
      scales: o.scales,
      last: o.last,
      trial: o.trial,
      carry: c,
      truth: o.truth ?? (!fromTitle && this.save.stirred),
      sequel: o.sequel ?? (!fromTitle && this.save.chained),
      onward: !fromTitle && this.save.onward,
      dreamt: this.save.dreamt,
    });
    const progress = dragonRank(d);
    this.game.startRank = progress.level;
    this.game.startSeals = progress.count;
    this.view.shakeAmp = d.set.shake;
    this.view.flashAmp = d.set.flash;
    this.view.range = d.set.view;
    this.replay.reset();
    this.view.start(this.game);
    this.hud.reset(this.game);
    this.guide.reset(!this.bot);
    this.menus.close();
    this.state = 'play';
    document.body.classList.add('playing');
    this.stop = 0;
    this.endT = 0;
    /** 再開の合図が終わるまでの秒数です。この間、ゲームは止まっています。 */
    this.ready = snap ? KEEP.ready : 0;
    this.counted = 0;
    /** 次に自動でセーブする、龍戦の時刻です。 */
    this.keepAt = (snap?.duel.t || 0) + KEEP.every;
    this.mouse.down = false;
    this.dashOn = this.held = false;
    this.taughtT = 0;
    if (this.game.tutorial < 3) { this.lesson = -1; this._tip(0); }
  }
  /** 最初の操作の導きを出します。@param {number} i 何番目か */

  _coach(game) {
    if (this.bot || game.tutorial >= 3 || this.state !== 'play') return;
    if (game.tutorial !== this.lesson) {
      this.lesson = game.tutorial;
      this.lessonAt = game.time;
      this.helpStep = 0;
    }
    const elapsed = game.time - this.lessonAt;
    if (elapsed < 7 || this.helpStep) return;
    this.helpStep = 1;
    const text = game.tutorial === 0 ? (this.dev === 'touch' ? (this.touch.options.mode === 'follow' ? '指で円を描き、頭を自分の体へ' : (this.touch.options.hand === 'left' ? '左' : '右') + 'の指を回して、頭を自分の体へ') : this.dev === 'mouse' ? 'カーソルで円を描き、頭を自分の体へ' : 'ぐるっと一周し、頭を自分の体へ') :
      game.tutorial === 1 ? '家が集まった場所で、大きく一周' :
      (this.dev === 'touch' ? '技の印を長押し' : this.dev === 'mouse' ? '左クリックを長押し' : this.dev === 'pad' ? 'A ボタンを長押し' : this.keymap.label('cast') + ' を長押し');
    this.guide.guideTo(text, false);
  }
  _tip(i) {
    const key = { touch: '技', mouse: 'クリック', key: this.keymap.label('cast'), pad: 'A ボタン' }[this.dev];
    const T = ['光を一周し、頭を体につける', '成功！ 次は一度に8つ囲む', `<kbd>${key}</kbd> 押すと、技を出して加速`];
    this.guide.guideTo(T[i] || '', i === 0);
  }
  /** 画面の項目が選ばれたときの処理です。@param {string} a 動作 @param {string} [v] 値
   * @param {Element} [b] 押された項目 */
  act(a, v, b) {
    if (a !== 'bind') this.binding = null;
    const s = this.save,
      m = this.menus,
      play = (on) => {
        document.body.classList.toggle('playing', on);
        this.audio.muffle(!on);
      };
    switch (a) {
      case 'start':
      case 'retry':
        this.audio.muffle(false);
        this.audio.play('start');
        this.start(a === 'retry' ? { ...this.lastOpt, seed: undefined, stage: this.p.has('auto') || this.lastOpt.truth || this.lastOpt.last ? this.lastOpt.stage : 0 } : {});
        break;
      case 'again':
        this.audio.muffle(false);
        // 輪廻の旅は、すべての龍の技をそろえた姿で始まります
        this.start({ loop: s.d.loop + 1, arts: Object.fromEntries(STAGES.map((q) => [q.dragon.art, 1])) });
        break;
      case 'slots':
        m.slots(s, v);
        break;
      case 'load': {
        const q = s.slots.get(v);
        if (!q) return;
        this.audio.muffle(false);
        this.audio.play('start');
        this.start({ endless: true }, q.snap);
        break;
      }
      case 'keep':
      case 'leave': {
        const ok = this._keep('hand');
        this.hud.toast(ok ? 'セーブしました' : 'いまはセーブできません。少し進めてから、もう一度選んでください');
        if (ok && a === 'leave') return this.act('title');
        // 選んだことが分かるように、遊びへ戻してから知らせます
        this.act('resume');
        break;
      }
      case 'endless':
        this.start({ endless: true });
        break;
      case 'truth':
        this.audio.muffle(false);
        this.audio.play('start');
        this.start({ ...s.kit, stage: DEEP, truth: true, diff: 'hard' });
        break;
      case 'last':
      case 'apex':
        // 第2の姿から始める項目は、確認用の版だけに出ます
        this.audio.muffle(false);
        this.audio.play('start');
        this.start({ ...s.voidKit, stage: LAST, last: a === 'apex' ? 'apex' : true, trial: true, truth: false });
        break;
      case 'rally': {
        const c = this.rally;
        if (!c) return;
        this.audio.muffle(false);
        this.audio.play('start');
        this.start({ lv: c.lv, arts: c.arts, scales: c.scales, loop: c.loop, truth: c.truth, sequel: c.sequel, trial: c.trial, stage: c.last === 'truth' ? DEEP : LAST, last: c.last, carry: c });
        break;
      }
      case 'home':
        // 旅の途中でも、ここまでに得た魂や記録は残します
        // 無限龍戦は、セーブに残します
        if (this.state === 'pause' && !this._keep('auto') && !(this.game.won && !this.game.endless)) this.save.add(this.game.result());
        location.href = this.home;
        break;
      case 'full':
        window.open('index.html', '_top');
        break;
      case 'pickAuto':
        if(!this.game?.choices || this.state!=='choose' || performance.now()-(this.lvAt||0)<300)return;
        this.save.d.set.autoPick=true;
        this.save.write();
        return this.act('pick',String(new Bot(1).pick(this.game)));
      case 'pick': {
        const c = this.game.choices?.[+v];
        // 画面が出た直後の誤操作を防ぎます
        if (!c || (!this.bot && performance.now() - (this.lvAt || 0) < 300)) return;
        m.close();
        this.game.choose(+v);
        this.state = 'play';
        play(true);
        this.stop = 0;
        this.mouse.down = false;
        break;
      }
      case 'reroll':
        if (this.game.reroll()) {
          m.levelup(this.game);
        }
        break;
      case 'pause':
        if (this.state === 'play' || this.state === 'pause') {
          this.state = 'pause';
          play(false);
          m.pause(this.game);
        }
        break;
      case 'resume':
        if (this.state === 'pause') {
          m.close();
          this.state = 'play';
          play(true);
        }
        break;
      case 'finish':
        if (this.state !== 'pause') return;
        // 結果の画面へは、いつもの終わり方で進みます
        this._cut(true);
        this.game.finish();
        m.close();
        this.state = 'play';
        this.audio.muffle(false);
        break;
      case 'relearn':
        s.relearn();
        m.settings(s, v);
        break;
      case 'title':
        this._cut(true);
        this.state = 'title';
        this.guide.reset(false);
        play(false);
        this.audio.muffle(false);
        this.hud.el.classList.add('hide');
        m.title(s);
        this.audio.music('title');
        break;
      case 'forms':
        m.forms(s);
        break;
      case 'form': {
        const at = m.sel;
        // まだ選べない龍は、姿と条件だけを見られます
        if (s.unlocked(FORMS.find((f) => f.id === v))) {
          s.d.form = v;
          s.write();
        }
        m.forms(s, v);
        m.focus(at);
        break;
      }
      case 'clip':
        m.clips.zoom(b);
        break;
      case 'wear': {
        const at = m.sel;
        s.d.wear[s.d.form] = +v;
        s.write();
        m.forms(s);
        m.focus(at);
        break;
      }
      case 'diff': {
        if (v === 'hard' && !s.d.clears) break;
        const at = m.sel;
        s.d.diff = diffOf(v);
        s.write();
        if (m.cur.id === 'title') m.title(s);
        else m.forms(s, m.viewing);
        m.focus(at);
        break;
      }
      case 'next':
        // 無限龍戦の結果から、旅の結果へ進みます
        if (!this.trip) return;
        this.ended = this.trip;
        this.trip = null;
        this.lvAt = performance.now();
        m.result(...this.ended);
        break;
      case 'result':
        m.result(...this.ended);
        break;
      case 'seals':
        m._open(sealPage(s.d,v),'meta');
        break;
      case 'inspect':
        m.veinKey=v;
        m.meta(s);
        m.focus(m.items.findIndex(x=>x.dataset.a==='buy' && !x.disabled || x.dataset.a==='inspect' && x.dataset.v===v && !m.cur.querySelector('[data-a=buy]:enabled')));
        break;
      case 'restBonus': {
        if(v!=='veinsOff' && v!=='levelOff') break;
        const pos=m.sel;
        s.d[v]=!s.d[v];
        s.write();
        m.meta(s);
        m.focus(pos);
        break;
      }
      case 'meta':
        this.state = 'title';
        this.hud.el.classList.add('hide');
        m.meta(s);
        break;
      case 'records':
        m.records(s);
        break;
      case 'settings':
        m.settings(s, v);
        break;
      case 'buy': {
        const l = s.d.meta[v] || 0,
          c = metaCost(v),
          at = m.sel;
        if (l + META_STEP <= veinLimit(v,dragonRank(s.d).level) && s.d.souls >= c) {
          s.d.souls -= c;
          s.d.meta[v] = Math.min(META[v].max, l + META_STEP);
          s.write();
          this.audio.play('chosen', 0.8);
          m.meta(s,true);
          m.focus(at);
        }
        break;
      }
      case 'set': {
        const [k, x] = JSON.parse(v);
        s.d.set[k] = x;
        s.write();
        this.view.shakeAmp = s.d.set.shake;
        this.view.flashAmp = s.d.set.flash;
        this.view.range = s.d.set.view;
        this._text();
        if (k === 'quality') {
          this.pacer = new Pacer();
          this.view.pace(x === 'auto' ? 'high' : x, 1);
        }
        const b = m.cur.querySelector('.end button').dataset.a;
        m.settings(s, b);
        break;
      }
      case 'keys':
        this.keysFrom = v;
        m.keys(this.keymap, v);
        break;
      case 'keysBack':
        m.settings(s, this.keysFrom);
        break;
      case 'bind':
        this.binding = { id: v, from: this.keysFrom };
        m.keys(this.keymap, this.keysFrom, v);
        break;
      case 'unbind':
        this.binding = null;
        this.keymap.reset();
        s.write();
        m.keys(this.keymap, this.keysFrom);
        break;
      case 'quit':
        window.wagurai?.quit();
        break;
      default:
    }
  }
  /** 遊んでいる間の文字の大きさを、設定に合わせます。 */
  _text() {
    document.documentElement.style.setProperty('--text', this.save.d.set.text);
  }
  /** ブラウザから毎フレーム呼ばれます。 */
  _frame(t) {
    requestAnimationFrame((q) => this._frame(q));
    const raw = Math.min(0.1, (t - (this.pt ?? t)) / 1000);
    this.pt = t;
    if (this.booth?.asleep) return;
    this.tick(Math.min(raw, 1 / 24));
    this._perf(raw);
  }
  /** 動きの重さを測り、画質を自動で合わせます。@param {number} raw 前のフレームからの秒数 */
  _perf(raw) {
    if (raw <= 0 || document.hidden) return;
    const P = this.pacer,
      set = this.save.d.set,
      auto = set.quality === 'auto' && this.state === 'play' && !this.p.get('q');
    if (!P.feed(raw, auto)) return;
    if (auto && (this.view.qname !== P.q || this.view.dyn !== P.dyn)) {
      this.view.pace(P.q, P.dyn);
      this.save.d.pace = { q: P.q, dyn: P.dyn };
      this.save.write();
    }
    const F = this.hud.q.fps;
    F.classList.toggle('hide', !set.fps);
    F.textContent = `${Math.round(1000 / P.ms)} fps　遅い側 ${P.slow.toFixed(1)}ms　解像度 ${Math.round(this.view.quality.res * this.view.dyn * 100)}%`;
  }
  /**
   * 遊びの時の進み方を決めます。演出の間は、どのスローも解いて、普通の速さで流します。
   * 手応えの一瞬の止め(stop)と、倒れた瞬間のスローだけは、残します。
   * @param {number} rdt 実時間の秒 @returns {number} 1が普段の速さ
   */
  _rate(rdt) {
    const g = this.game;
    let k = 1;
    if (this.stop > 0) {
      this.stop -= rdt;
      k = 0.04;
    }
    if (g.staged) {
      this.slow = 1;
      if (g.over !== 'dead') this.slowmo = 0;
    } else {
      const near = g.preview?.near || 0,
        want = g.st.slow && near > 0.35 ? 1 - 0.16 * g.st.slow : 1;
      this.slow += (want - this.slow) * Math.min(1, rdt * 12);
      k *= this.slow * this.guide.pace;
      if (g.slow && !this.bot) k *= PERIL_SLOW;
    }
    if (this.slowmo > 0) {
      this.slowmo -= rdt;
      k *= 0.32;
    }
    return k;
  }
  /** 1フレーム進めます。@param {number} rdt 実時間の秒 */
  tick(rdt) {
    this.touch?.sync();
    const g = this.game;
    this.audio.scene(this.state,g,this.film,document.hidden);
    if (this.audio.log) this.audio.log.t += rdt;
    if (this.film && this.state === 'play') return this._roll(rdt);
    let dt = rdt;
    if (this.state === 'play') {
      dt = rdt * this._rate(rdt);
      if (this.ready > 0) {
        this._count(rdt);
        dt = 0;
      }
      let input = this.bot ? (g.choices ? { dir: null, dash: false } : this.bot.think(g, dt)) : this._read();
      if (this.booth) {
        input = this.booth.steer(g, input, dt);
        // 見せ場が一巡すると、新しいゲームに替わります
        if (this.game !== g) return;
      }
      let left = dt;
      // 世界の入れ替わりなど、操作のいらない間は、押し続けると早送りになります
      // 戦いで押したままのボタンでは始まりません。1度離して、押し直したときだけです
      const wait = !this.bot && HASTE.on.has(g.phase);
      this.eager = wait && (this.eager || !input.dash);
      const rush = this.eager && input.dash;
      if (rush) left = dt *= HASTE.k;
      this.hud.haste(!this.bot && g.phase === 'ascend', rush);
      while (left > 1e-6) {
        const s = Math.min(left, 1 / 50);
        g.step(s, input);
        left -= s;
        if (g.choices) break;
      }
      this.booth?.parade?.pick(g);
      this._events();
      if (g.melee && g.melee.t >= this.keepAt && this._keep('auto')) this.keepAt = g.melee.t + KEEP.every;
      // ムービーと重なったときは、終わってから選びます
      if (!g.over && g.choices && this.state === 'play' && !this.menus.cur && !this.film) {
        if (this.save.d.set.autoPick && !this.bot) {
          // 操作はプレイヤーのまま。神化を最優先にする選択処理だけを使う。
          g.choose(new Bot(1).pick(g));
        } else {
          this.state = 'choose';
          this.lvAt = performance.now();
          document.body.classList.remove('playing');
          this.menus.levelup(g);
          this.audio.muffle(true);
          this.botT = 0.9;
        }
      }
      if (g.over) {
        this.endT += rdt;
        if (this.endT > (g.over === 'dead' ? 1.1 : 0.15)) this._end();
      }
      this._music();
    } else {
      this._pad();
      dt = this.state === 'choose' ? rdt * 0.02 : 0;
      if (this.bot && this.state === 'choose' && (this.botT -= rdt) <= 0) this.act('pick', this.bot.pick(g));
    }
    const live = this.menus.cur?.querySelectorAll('canvas.live');
    if (live?.length) this.view.show.draw(rdt, live);
    const back = this.menus.cur?.querySelector('canvas.replay');
    if (back) this.replay.draw(back, rdt);
    if (this.state !== 'title') {
      this.view.render(dt, rdt);
      if (this.state === 'play' && !this.bot) this.replay.shoot(this.view.r.domElement, rdt);
      this.hud.update(g, rdt, this.view);
      if (this.state !== 'over') this.map.update(g, rdt, this.view);
      if (this.taughtT > 0 && this.state === 'play' && (this.taughtT -= rdt) <= 0)
        this.guide.say('<span><small>練習は、ここまで</small>当たると、鱗が割れる</span>', 4);
      this._coach(g);
      if (this.state === 'play') this.guide.update(g, rdt, (x, y, z) => this.view.toScreen(x, y, z));
      const c = this.hud.q.cur;
      if (this.state === 'play' && this.dev === 'mouse' && !this.bot && !this.booth?.idle) {
        c.classList.remove('hide');
        c.style.transform = `translate(${this.mouse.x}px,${this.mouse.y}px)`;
      } else c.classList.add('hide');
    }
  }
  /**
   * ムービーを流しはじめます。自動の操作では、流しません(film の指定があるときを除きます)。
   * @param {(cue:Function)=>import('./render/Film.js').Film} make ムービーを作る関数 @param {()=>void} [after] 終わったあとの処理 @returns {boolean} 流したかどうか
   */
  _show(make, after) {
    if ((this.bot && !this.p.has('film')) || this.film) {
      after?.();
      return false;
    }
    const C = this.cinema;
    this.film = make((k, ...a) => {
      if (k === 'sfx') this.audio.play(...a);
      else C[k](...a);
    });
    this.audio.filmStart();
    this.film.after = after;
    this.view.roll(this.film);
    C.open({ touch: '技', mouse: 'クリック', key: this.keymap.label('cast'), pad: 'A' }[this.dev]);
    this.stop = this.slowmo = 0;
    this.hud.q.cur.classList.add('hide');
    this._music();
    return true;
  }
  /** ムービーを1フレーム進めます。@param {number} rdt 実時間の秒 */
  _roll(rdt) {
    this._pad();
    this.view.render(rdt, rdt);
    if (this.film.leaving && this.film.backT >= this.film.back) this._cut();
  }
  /** ムービーを飛ばします。 */
  _skip() {
    if (this.film.canSkip) this.film.skip();
  }
  /** ムービーを終え、遊びに戻します。戻った直後の一撃を防ぐため、短い間だけ守ります。@param {boolean} [quit] 遊びをやめるための終わりなら真。続きの処理は行いません */
  _cut(quit = false) {
    const F = this.film;
    if (!F) return;
    this.film = null;
    this.audio.filmEnd(!quit && this.state==="play" && !this.game.over);
    this.view.cut();
    this.cinema.close();
    this.mouse.down = false;
    this.keys.clear();
    this.game.d.inv = Math.max(this.game.d.inv, 1.2);
    if (!quit) F.after?.();
  }
  /** 番人や龍が現れたときの、ムービーを選びます。@param {object} e できごと(def・mid) */
  _enter(e) {
    const V = this.view,
      D = e.def,
      kind = D.truth ? HydraFilm : D.vast ? VoidFilm : e.mid ? WardenFilm : LordFilm;
    const shown = this._show(
      (cue) => new kind(V, D, cue, !D.node && !D.vast && this.save.film(D.id)),
      this.taste && e.mid ? () => this._tasted() : undefined,
    );
    if (shown) return;
    this.hud.warn(D, e.mid);
    this.audio.play('boss', e.mid ? 0.7 : 1, e.mid ? 1.25 : 1);
    this.stop = 0.1;
  }
  /** 体験版の終わりです。番人が現れたか、倒れた所で止め、本編へ案内します。 */
  _tasted() {
    this.state = 'over';
    this.lvAt = performance.now();
    document.body.classList.remove('playing');
    this.hud.el.classList.add('hide');
    this.guide.reset(false);
    this.audio.muffle(true);
    this.menus.tasted(this.game);
  }
  /** 無限龍戦をセーブします。@param {string} k 置き場(auto・hand) @returns {boolean} 残せたら真 */
  _keep(k) {
    return Snapshot.ready(this.game) && this.save.keep(k, Snapshot.take(this.game));
  }
  /** セーブから再開するときの合図です。数え終わるまで、ゲームは止まっています。@param {number} rdt 実時間の秒 */
  _count(rdt) {
    const n = Math.ceil(this.ready);
    this.ready -= rdt;
    if (n === this.counted) return;
    this.counted = n;
    this.audio.play('ui_move', 0.8);
    this.hud.big(n, 'まもなく再開');
  }
  /** 曲の激しさを、状況に合わせます。 */
  _music() {
    const g = this.game,
      h =
        g.phase === 'boss'
          ? (g.boss?.heads ? 0.32 + 0.68 * (1 - g.boss.alive.length / 12) : 1)
          : g.phase === 'omen'
            ? 0
            : g.melee
              ? g.nearLord(90 * g.d.g)?.def.lord
                ? 1
                : 0.5 + Math.min(0.35, g.lords.filter((B) => B.onScene).length * 0.08)
              : g.boss
                ? 0.8
                : g.phase === 'ascend' || g.phase === 'bigbang' || g.phase === 'gather'
                  ? 0
                  : clamp(g.gauge * 0.9 + g.chain * 0.03 - 0.05, 0, 0.85);
    if (Math.abs(h - this.heatV) > 0.06) {
      this.heatV = h;
      this.audio.heat(h);
    }
  }
  /** 旅の途中で記録した、達成と、増えた龍や色をためます。結果の画面で、まとめて知らせます。@param {{news:string[],opened:object[]}} o 記録の結果 */
  _bank(o) {
    const c = (this.cleared ||= { news: [], opened: [] });
    c.news.push(...o.news);
    c.opened.push(...o.opened);
  }
  /**
   * 結果と比べる、自己ベストです。記録する前に取っておきます。
   * @param {object} r 結果 @returns {{was:object,best:boolean}} 項目ごとの自己ベストと、いちばん長い記録になるかどうか
   */
  _past(r) {
    const D = this.save.d;
    if (r.trial) return { was: {}, best: false };
    const length = r.redo ? D.duelRe : r.endless ? D.duelLen : D.bestLen;
    return { was: { length, ...(r.endless ? {} : { score: D.bestScore }), bestLoop: D.bestLoop, bestChain: D.bestChain }, best: !r.span && r.length > length };
  }
  /** 旅の終わりの処理です。 */
  _end() {
    if (this.taste) return this._tasted();
    // 喰い終えたときの記録は、その瞬間に終えています
    const won = this.game.won,
      early = won && !this.game.endless,
      r = early ? won : this.game.result(),
      hard = this.save.d.hardLen,
      // 記録する前の自己ベストと比べます
      past = (!this.game.endless && this.past) || this._past(r),
      last = early ? { news: [], opened: [] } : this.save.add(r),
      banked = this.cleared || { news: [], opened: [] },
      // 旅から無限龍戦へ続いたときは、無限龍戦の結果のあとに、旅の結果を見せます
      two = won && !early,
      { was, best } = past,
      news = two ? last.news : [...banked.news, ...last.news],
      // いちばん珍しい「夢幻」を、先頭で見せます
      opened = [...banked.opened, ...last.opened].sort((a, b) => !!b.dream - !!a.dream);
    this.state = 'over';
    this.rally = r.by ? this.game.rally : null;
    // かかった時間と、当たったことは、やり直しても戻しません
    if (this.rally) Object.assign(this.rally.game, { time: this.game.time, hitAt: this.game.hitAt });
    // 倒れた直後の連打で、何に倒れたかを読む前に次の旅が始まるのを防ぎます
    this.lvAt = performance.now();
    document.body.classList.remove('playing');
    this.hud.el.classList.add('hide');
    this.guide.reset(false);
    // 「むずかしい」の龍戦で決めた長さに届いた瞬間に、一度だけ、次に起きることを知らせます
    const stir = hard < STIR && this.save.d.hardLen >= STIR;
    this.ended = [r, this.save, news, best, two ? null : won, stir, was, two];
    // セーブから再開したときは、旅を記録する前の自己ベストは残っていません
    this.trip = two ? [won, this.save, banked.news, !!this.past?.best, won, false, this.past?.was || {}] : null;
    // 選べる龍や色が増えたときは、結果より先に、姿つきで知らせます
    if (opened.length) {
      this.menus.opened(opened);
      this.audio.play('evolve', 0.7);
    } else this.menus.result(...this.ended);
    if (!won) this.audio.music('title');
  }
  /** スペースの技の音です。龍ごとに、今ある効果音を組み合わせて変えます。@param {string} id 技 */
  _cast(id) {
    const A = this.audio,
      v = 0.95 + Math.random() * 0.1;
    A.play('roar', id === 'hoko' ? 0.7 : 0.3, v * (id === 'hoko' ? 1 : 1.25));
    const [k, w, p] = CAST[id] || [];
    if (k) A.play(k, w, p * v);
  }
  /** ゲームで起きたことを、演出・音・表示に渡します。 */
  _events() {
    const g = this.game,
      A = this.audio,
      H = this.hud,
      V = this.view,
      ev = g.events;
    g.events = [];
    const pan = (x) => clamp((x - g.d.x) / (60 * g.d.g), -0.8, 0.8),
      // 喰う音や輪の音が絶えず重なる戦いでは、小さな音の数と大きさを抑えます
      calm = !!g.melee || !!g.boss?.def.apex || !!g.boss?.heads;
    let won = false,
      // 避けられずに、顔の大写しを見せるかどうかです
      gulp = false;
    for (const e of ev) {
      if (e.type === 'stage' && e.swap) V.swap(e.swap);
      V.on(e);
      switch (e.type) {
        case 'stage':
          // はじめての旅では、最初の輪の導きと重ならないように、名前をあとで見せます
          // 無限龍戦では、順位表に重なるため、世界の名前は左上だけに出します
          if (!g.awake && g.tutorial >= 3 && !g.melee) H.intro(g.stage);
          A.music(g.stage.bgm, 0);
          this.heatV = 0;
          if (g.won && g.melee) H.toast('旅を記録し、旅で得た力を手放しました。無限龍戦は、一時停止からいつでも終えられます');
          else if (g.ate) H.toast('旅は記録しました。ここで倒れても、失われません');
          if (e.taught && !this.bot) {
            this.save.d.practiced = true;
            this.save.write();
            // 名前の表示が引いてから、頭のそばに一言だけ出します
            this.taughtT = 5;
          }
          break;
        case 'loop': {
          const main = e.src === 'loop' || e.src === 'tail',
            tail = e.src === 'tail',
            st = PENTA[Math.min(PENTA.length - 1, Math.max(0, e.chain - 1))];
          if (main) {
            A.play('close', 0.75, 0.94 + Math.random() * 0.1);
            if (e.n) A.play('devour', clamp(0.35 + e.n * 0.02, 0, 1), clamp(1.15 - e.n * 0.005, 0.7, 1.15));
            if (e.chain > 1) A.play('chime', 0.55, st * 0.75);
            if (tail && e.n >= 5) A.play('tail', 0.9);
            if (e.n >= 25) A.play('huge', clamp(0.5 + e.n * 0.005, 0, 1));
            this.stop = Math.max(this.stop, e.n >= 40 ? 0.12 : e.n >= 12 ? 0.075 : e.n >= 4 ? 0.045 : 0);
            if (this.stop > 0 && e.cracked && !e.n) this.stop = 0;
          } else if (e.n) A.play('devour', 0.35, 1.2, pan(e.cx), 0.12);
          const nm = e.n >= 120 ? '天環' : e.n >= 70 ? '神環' : e.n >= 35 ? '大環' : '';
          if (e.n > 0 && !(main && nm)) {
            const s = V.toScreen(e.cx, 2, e.cz);
            H.count(s, e.n, tail && e.n >= 5 ? '尾喰ノ環' : '', tail);
          }
          // 出来事をうまく囲めた知らせがあるときは、そちらを大きく見せます
          if (main && nm && !won) H.big(nm, `${tail ? '尾喰　' : ''}一度に ${e.n} を喰った`);
          else if (e.cracked && !e.n && main) {
            const s = V.toScreen(e.cx, 2, e.cz);
            H._add(`<div class="num" style="left:${s.x}px;top:${s.y}px;--s:2em;--d:1s"><b>ひびが入った</b></div>`, 1000);
          }
          break;
        }
        case 'bite':
          A.play('bite', calm ? 0.13 : 0.3, 0.9 + Math.random() * 0.5, pan(e.x), calm ? 0.22 : 0.09);
          break;
        case 'kill':
          if (e.kind === 'lamp') A.play('chime', 0.4, 1.1 + Math.random() * 0.5, pan(e.x), 0.1);
          else A.play(e.kind === 'gold' ? 'treasure' : 'kill', e.kind === 'gold' ? 1 : 0.42, 0.9 + Math.random() * 0.25, pan(e.x), calm ? 0.12 : 0.05);
          break;
        case 'crack':
          A.play('crack', calm ? 0.2 : 0.4, 0.85 + Math.random() * 0.3, pan(e.o.x), calm ? 0.35 : 0.08);
          break;
        case 'block':
          A.play('block', calm ? 0.12 : 0.22, 1 + Math.random() * 0.4, pan(e.x), calm ? 0.3 : 0.06);
          break;
        case 'bolt':
          A.play('bolt', 0.6, 0.95 + Math.random() * 0.15, 0, 0.1);
          break;
        case 'frost':
          A.play('frost', 0.5);
          break;
        case 'meteorHit':
          A.play('meteor', 0.6, 0.9 + Math.random() * 0.2, pan(e.x), 0.08);
          break;
        case 'boom':
          A.play('boom', 0.5, 0.95 + Math.random() * 0.2, pan(e.x), 0.06);
          break;
        case 'shadow':
          A.play('shadow', 0.35);
          break;
        case 'warn':
          A.play('warn', e.big ? 0.8 : 0.32, e.big ? 0.7 : 1, pan(e.x), 0.12);
          break;
        case 'bossPat':
          if (e.pat === 'beam') A.play('beam', 0.7);
          break;
        case 'stomp':
          A.play('stomp', 0.8);
          break;
        case 'heal':
          A.play('heal', 0.7);
          break;
        case 'wall':
          A.play('stomp', 0.6, 0.8);
          break;
        case 'flee':
          this.guide.chase();
          break;
        case 'crash':
          A.play('huge', 0.9, 0.8);
          H.toast(`${e.B.def.name}が、端の龍にぶつかった`);
          break;
        case 'tired':
          A.play('shadow', 0.8, 0.7);
          H.toast(`${e.name}が息切れした。囲め`);
          break;
        case 'enemyLoop':
          // 無限龍戦では、世界じゅうで輪が閉じます。自分に届いた輪だけをはっきり鳴らし、近くの輪は、遠いほど小さくします
          if (!g.melee || e.hit) A.play('close', 0.8, 0.6);
          else if (!e.by.def.small && e.far < 45) A.play('close', 0.28 * (1 - e.far / 45), 0.6, pan(e.x), 1.2);
          break;
        case 'peril':
          A.play('warn', 0.7, 1.5);
          break;
        case 'sight':
          A.play('boss', 0.45, 0.7);
          H.toast('はるか上空を、龍がゆく。当たらない');
          break;
        case 'omen':
          A.play('boss', 0.8, 0.55);
          H.tip('空気が、ふるえている');
          break;
        case 'dead':
          A.play('hurt', 1);
          A.play('dead', 1);
          // 終わった戦いのセーブは、倒れた瞬間に消します
          if (g.endless) this.save.bury(g.run);
          this.replay.mark();
          this.stop = 0.18;
          this.slowmo = 1.4;
          break;
        case 'boss':
          H.tip('');
          this._enter(e);
          break;
        case 'practice':
          A.play('hurt', 0.8);
          this.guide.hit(e.by);
          break;
        case 'scale':
          A.play('hurt', 0.7);
          A.play('crack', 1, 0.8);
          this.stop = 0.12;
          this.guide.hit(e.by);
          break;
        case 'widen':
          A.play('evolve', 0.35, 0.8);
          H.toast('世界が、ひとまわり小さくなった');
          break;
        case 'brink':
          A.play('crack', 0.7, 0.7);
          H.toast(`${e.name}は、虫の息。囲んで仕留めろ`);
          break;
        case 'wrath':
          A.play('huge', 0.8);
          break;
        case 'vortex':
          A.play('shadow', 0.4, 0.8);
          break;
        case 'mend':
          A.play('heal', 0.7);
          H.toast(`鱗が1枚増えた　いま${e.left}枚`);
          break;
        case 'art':
          if (e.id === 'tsui') H.act('光る輪のほかに 逃げ場なし', e.act.move);
          else if (!e.own) H.toast(e.act ? `${e.act.name}「${e.act.move}」` : `${e.B?.def.name || g.boss?.def.name || '界の龍'}　${artLabel(e.id)}`);
          if (TRUE_CALL[e.id]) {
            const [k, v, p] = TRUE_CALL[e.id];
            A.play(k, e.own ? v * 0.5 : v, e.own ? p * 1.2 : p, pan(e.x), 0.1);
          }
          else A.play('art_' + e.id, e.own ? 0.4 : 0.75, e.own ? 1.15 : 1, pan(e.x), 0.1);
          break;
        case 'trait':
          A.play('chime', 0.55, 0.8);
          break;
        case 'defy':
          // 倒れる一撃から生き残りました。このあと、時が止まります
          A.play('hurt', 1);
          this.stop = 0.12;
          break;
        case 'halt':
          A.muffle(true);
          break;
        case 'hold':
          A.play('close', 0.6, 0.6);
          H.toast('囲んだ。時が動けば、消える');
          break;
        case 'resume':
          A.muffle(false);
          if (!e.n && !e.stand) break;
          A.play('arthit_mu', 1, 0.85);
          A.play('huge', 0.9, 0.7);
          this.stop = 0.14;
          this.slowmo = 0.5;
          break;
        case 'grow':
          A.play('evolve', e.say ? 0.8 : 0.45, 1.3 - Math.min(0.5, e.n * 0.02));
          if (e.say) H.toast(e.say);
          break;
        case 'ignite':
          A.play('art_koen', 0.8, 0.85);
          H.toast('熾火　体が燃え上がる');
          break;
        case 'frozen':
          A.play('frost', 0.3, 1.2, pan(e.x), 0.15);
          break;
        case 'shatter':
          A.play('crack', 0.7, 1.5, pan(e.x), 0.06);
          break;
        case 'shards':
          A.play('boom', 0.4, 1.2, pan(e.x), 0.08);
          break;
        case 'roar':
          this._cast(e.id);
          this.stop = Math.max(this.stop, 0.03);
          break;
        case 'artHit':
          if (TRUE_HIT[e.id]) {
            const [k, v, p] = TRUE_HIT[e.id];
            if (!e.soft) A.play(k, e.own ? v * 0.55 : v, p, pan(e.x), 0.09);
          } else if (!e.soft) A.play('arthit_' + e.id, (e.own ? 0.4 : 0.8) * (calm ? 0.6 : 1), 0.95 + Math.random() * 0.1, pan(e.x), calm ? 0.5 : 0.09);
          break;
        case 'learn':
          A.play('evolve', 0.8, 1.12);
          this.guide.learn(e.id, e.lv, g.look.glow, e.t);
          break;
        case 'bossHit':
          if (e.main) {
            A.play('bosshit', 1);
            this.stop = 0.16;
            // 夢幻大蛇の首には何度も輪をかけるため、文字は出しません
            if (!e.B?.def.head) H.big(e.whole?'一閃':e.share!=null?Math.floor(e.share*100)+'%':'会心', e.whole?'全身を囲んだ':e.dead?'喰い破った':'もう一度、囲め');
          } else A.play('crack', 0.5);
          break;
        case 'rival':
          A.play('boss', 0.8);
          H.act('中央に、ボスが現れた', e.def.name);
          break;
        case 'felled':
          // 小龍は数が多いため、音と小さな知らせだけにします
          if (e.small) {
            A.play('crack', 0.6, 1.3, pan(e.x));
            H.toast(g.melee ? `小龍を喰った　◆ +${num(e.pts)}` : '小龍を喰った　縮んだ体が、戻る');
            break;
          }
          A.play('bossdead', e.lord ? 1 : 0.6, e.lord ? 1 : 1.25);
          this.stop = e.lord ? 0.18 : 0.08;
          if (e.lord) this.slowmo = 0.6;
          H.big('喰', `${e.def.name}を喰った　◆ +${num(e.pts)}`);
          H.duel.feed('自分', e.def.name);
          break;
        case 'round':
          A.play('warn', 0.8, 0.8);
          H.warn({ sub: 'いまは、いちばん小さな龍。喰って、すべてを超えろ', name: '無限龍戦' }, true);
          break;
        case 'pop':
          H.toast(`龍が${e.n}匹、新しく現れた`);
          break;
        case 'giant':
          A.play('boss', 0.5, 0.8);
          H.act(`1位より大きな龍が現れた　長さ ${fmtDuel(e.len)}`, e.def.name);
          break;
        case 'ebb':
          A.play('shadow', 0.5, 1.2);
          H.toast('ボスから借りた力が、消えた');
          break;
        case 'slain':
          if (e.B.def.small) break;
          A.play('bossdead', 0.14, 1.5, pan(e.x), 1.5);
          H.duel.feed(e.by.def.name, e.B.def.name);
          break;
        case 'bossDead':
          A.play('bossdead', 1);
          this.stop = 0.22;
          this.slowmo = e.mid ? 0.35 : 0.8;
          H.big('喰', `${e.def.name}を喰った`);
          if (!e.mid && this.save.slay(e.def.id)) H.toast(`${e.def.name}を、自分の龍に選べるようになった`);
          break;
        case 'ascend':
          if (e.turn) A.muffle(true);
          A.play(e.turn ? 'close' : 'ascend', 1, e.turn ? 0.5 : 1);
          if (this.save.d.bestStage < g.stageIndex + 1) {
            this.save.d.bestStage = Math.min(6, g.stageIndex + 1);
            this.save.write();
          }
          if (!e.turn) H.toast(`残る ${e.n} も、まるごと喰った`);
          break;
        case 'collapse':
          A.muffle(false);
          A.play('arthit_mu', 1, 0.7);
          A.play('huge', 1, 0.55);
          break;
        case 'chosen':
          A.play(e.evo ? 'evolve' : 'chosen', 0.9);
          if (e.evo) {
            H.big(EVOLVE[e.id].name, '神化');
          } else if (this.save.d.set.autoPick) H.toast('自動強化　' + UPGRADES[e.id].name + '　' + this.game.lv[e.id] + '段');
          break;
        case 'levelup':
          A.play('levelup', 0.85);
          break;
        case 'gold':
          H.toast('金の宝珠が逃げていく。追え');
          A.play('gold', 0.6);
          break;
        case 'happen':
          if (e.step === 'begin') A.play('gold', 0.6, e.kind === 'treat' ? 1 : 1.25);
          else if (e.step === 'won') {
            won = true;
            A.play('treasure', 1, e.kind === 'treat' ? 0.9 : 1.1);
            this.stop = Math.max(this.stop, 0.12);
            if (e.kind === 'treat') H.big('宴', '3倍を喰った');
            else H.big('祝', e.healed ? '割れた鱗が、もどった' : '力を、もう1つ');
          }
          break;
        case 'chainEnd':
          break;
        case 'tutorial':
          this._tip(e.step);
          if (e.step >= 3) {
            this.save.d.tutorial = true;
            this.save.write();
            H.intro(g.stage);
          }
          break;
        case 'awaken':
          A.play('boss', 1, 0.5);
          H.tip('地の底で、巨きな体が動き出した');
          if (!g.staked && !this.bot) this.save.face(e.kit);
          break;
        case 'pierce':
          A.play('stomp', 0.9, e.up ? 0.6 : 0.75, pan(e.x));
          A.play('huge', 0.45, 0.8, pan(e.x));
          break;
        case 'loom':
          A.play('roar', 0.9, 0.55, pan(e.x));
          break;
        case 'shard':
          // 育つほど、高い音になります
          // 続けて喰っても鳴りつづけないように、育ちが16分の1進むごとに、1度だけ鳴らします
          if (Math.floor(e.k * 16) === this.shardAt) break;
          this.shardAt = Math.floor(e.k * 16);
          A.play('chime', 0.26, 0.8 + 0.7 * e.k, 0, 0.5);
          break;
        case 'slim':
          A.play('crack', 0.8, 0.7);
          if (!this.warnedSlim) H.toast(g.boss?.heads ? '傷を負わせるほど、首が細くなる' : '傷を負わせるほど、虚空ノ龍の体が縮む');
          this.warnedSlim = true;
          break;
        case 'ripe':
          if (e.B?.def.head) {
            A.play('evolve', 0.7, 1.15, pan(e.x));
            H.toast(`${e.B.def.name}が弱った。首の根元を、丸ごと囲め`);
            break;
          }
          A.play('evolve', 1);
          this.slowmo = 0.5;
          H.big('環', e.full ? '920億光年。もう、何も効かない。全身を、丸ごと囲め' : e.whole ? '虚空ノ龍を、追いつめた。全身を、丸ごと囲め' : '体が届く。地面を貫く体を、丸ごと囲め');
          break;
        case 'behead':
          A.play('bossdead', 1, 1.1);
          A.play('huge', 0.7, 0.9);
          this.stop = 0.18;
          this.slowmo = 0.5;
          H.big(e.act.k, e.left ? `${e.act.name}の頭を喰った　残り ${e.left}` : '最後の頭を、喰った');
          break;
        case 'shrunk':
          A.play('hurt', 0.45, 1.3);
          if (!this.warnedShrunk) H.toast('噛まれて、体が縮んだ。小龍を喰うと、戻る');
          this.warnedShrunk = true;
          break;
        case 'swell':
          A.play('evolve', 0.9, 0.7 + 0.08 * e.n);
          A.play('huge', 0.7, 0.8);
          // 第2の姿では、育ちきったあとも、全長だけが上限まで伸びます
          if (e.n === e.of && g.boss?.def.apex) H.big('満', '900億光年。すべての力が、満ちた');
          else if (e.n < e.of) H.big('巨', SWELL[g.boss?.def.apex ? 1 : 0][e.n - 1] || '');
          break;
        case 'rooted':
          // 見えている体をすべて囲んだのに終わらない理由と、次にすることを、その場で伝えます
          H.act('尾は、まだ地の底にある', '喰って育てば、姿を現す');
          break;
        case 'bared':
          A.play('crack', 1, 0.5);
          A.play('roar', 0.8, 0.6);
          H.toast('虚空ノ龍の尾が、見えた');
          break;
        case 'gather':
          A.play('devour', 1, 0.5);
          A.play('ascend', 0.9, 0.7);
          if (!e.brief) H.big('集', 'すべての星が、集う');
          break;
        case 'surpass':
          A.play('huge', 1, 0.5);
          A.play('evolve', 1, 0.6);
          H.big('超', '930億光年。宇宙を、超えた');
          break;
        case 'maw':
          gulp = true;
          A.play('roar', 1, 0.45);
          A.play('huge', 1, 0.6);
          break;
        case 'shed':
          // 外壁になっていた体をほどいて動き出し、お互いに大きくなって向かい合う、ムービーを挟みます
          A.play('bossdead', 1, 0.7);
          if (!this._show((cue) => new UnboundFilm(V, e.def, cue))) {
            A.play('huge', 0.9, 0.5);
            H.warn(e.def);
          }
          break;
        case 'bigbang':
          A.play('bigbang', 1);
          A.music('ending', 0);
          this._show(
            (cue) => new EndFilm(V, e.def, cue, !!e.def?.truth),
            () => H.big('環', e.def?.truth ? '1無量大数光年に、届いた' : 'すべてを、囲んだ'),
          );
          break;
        case 'clear':
          // 旅の結果は、この瞬間に記録します。このあと何が起きても、失われません
          this.save.d.loop = Math.max(this.save.d.loop, g.loop);
          this.past ||= this._past(e.r);
          this._bank(this.save.add(e.r));
          break;
        case 'truth':
          this.save.meet(e);
          A.play('shadow', 1, 0.5);
          H.big('夢', '世界の底で、喰われた龍たちが目を開く');
          break;
        case 'act':
          A.play('roar', 0.7, 0.8 + 0.03 * e.i);
          if (e.act) H.act(`${e.act.name}の技`, e.act.move);
          break;
        case 'poise':
          A.play('shadow', 0.8, 1.5);
          if (!this.warnedLeap) H.toast('時を止める構え。光の形の所へ移り、世界を喰う大技が来る');
          this.warnedLeap = true;
          break;
        case 'freeze':
          this.stop = 0.3;
          A.play('close', 0.9, 0.5);
          break;
        case 'leapt':
          A.play('arthit_mu', 0.9, 1.1);
          break;
        case 'truthDead':
          this._bank(this.save.conquer(g.result()));
          break;
        case 'beyond':
          A.play('ascend', 1);
          break;
        case 'finale':
          H.finale(e.r, e.r.truth ? this.save.d.truths : this.save.d.clears, g.onward);
          break;
        default:
      }
    }
    if (gulp) this.stop = MAW_TIME;
  }
}
