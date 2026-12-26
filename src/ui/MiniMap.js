import { el } from './Hud.js';
import { CELLS, WorldMap } from '../sim/WorldMap.js';

/** 地図の画像の1辺です(画素)。表示の大きさは style.css で決めます。 */
const PX = 360;
/** 残っている物を数え直す間隔です(秒)。 */
const EVERY = 0.2;
/** 行き先の矢印に付ける名前です。 */
const NAMES = { food: 'まだ喰える', mid: '番人', dragon: '界の龍', neck: '首の根元' };

/**
 * 右下に出しつづける地図と、画面の端の「次に行く場所」の矢印です。
 * 金の四角がまだ喰っていない場所、暗い所が喰い終えた場所、白い三角が自分、桃色のひし形が番人か界の龍です。
 * 色だけでなく、形でも見分けられるようにしています。
 */
export class MiniMap {
  /** @param {HTMLElement} root 置き場所 */
  constructor(root) {
    this.el = el(`<div id="map"><canvas width="${PX}" height="${PX}"></canvas><p><i class="sq"></i>まだ喰える<i class="di"></i><span></span></p></div>`);
    this.way = el('<div id="way" class="hide"><svg viewBox="0 0 24 24"><path d="M3 4l18 8-18 8 5-8z"/></svg><span></span></div>');
    root.append(this.el, this.way);
    this.c = this.el.firstChild.getContext('2d');
    this.map = new WorldMap();
    this.wait = 0;
    this.t = 0;
  }
  /**
   * 毎フレームの更新です。
   * @param {import('../sim/Game.js').Game} g ゲーム @param {number} dt 実時間の秒
   * @param {{toScreen:Function,toGround:Function}} view 画面と地面の座標を変える描画の側
   */

  _hint(game) {
    const boss = game.boss;
    const on = !!boss?.heads;
    this.el.classList.toggle('abyss',on);
    if (!on) return;
    const danger = boss.strikes.some(hit => hit.left < 1.25 && Math.hypot(hit.x-game.d.x,hit.z-game.d.z) < hit.r+4*game.d.g);
    const text = danger ? '落下地点から離れろ' : boss.alive.some(h => h.ripe) ? '◎ 弱った首を囲め' : '◆ 首　4・8頭で鱗回復';
    if (this.el.dataset.hint !== text) this.el.dataset.hint = text;
    this.el.classList.toggle('danger', danger);
  }
  update(g, dt, view) {
    this._hint(g);
    this.t += dt;
    this.wait -= dt;
    if (this.wait <= 0 || this.lastGame !== g || this.lastStage !== g.stage) {
      this.lastGame = g; this.lastStage = g.stage;
      this.map.update(g, EVERY);
      this.wait = EVERY;
    }
    const say = g.melee ? 'ボス　▲ 大物' : '番人・龍',
      e = this.el.querySelector('span');
    if (e.textContent !== say) e.textContent = say;
    this._draw(g, view);
    this._point(g, view);
  }
  /** 地図を描きます。@param {import('../sim/Game.js').Game} g ゲーム @param {object} view 描画の側 */
  _scaleArc(ctx,game,radius,center){
    if(game.melee||game.stageIndex>5||game.tutorial<3)return;
    const k=game.growth||0;
    ctx.save();
    ctx.beginPath();
    ctx.arc(center,center,radius-17,-Math.PI/2,-Math.PI/2+Math.PI*2*k);
    ctx.lineWidth=5;
    ctx.strokeStyle='#89e6d7';
    ctx.stroke();
    ctx.restore();
  }
  _draw(g, view) {
    const c = this.c,
      M = this.map,
      A = g.stage.arena,
      R = PX / 2 - 8,
      // 端が遠くへ広がる間も、縮尺は変えません
      // 第2の姿の舞台では、その中心に合わせます
      F = g.field,
      k = R / (F.r + 14 + (g.boss?.hub ? 30 * g.d.g : 0)),
      p = (v) => PX / 2 + (v - F.x) * k,
      pz = (v) => PX / 2 + (v - F.z) * k,
      // 地図に入らない遠くにいるものは、地図のふちに示します
      edge = (o) => {
        const q = Math.min(1, (R - 16) / k / (Math.hypot(o.x - F.x, o.z - F.z) || 1));
        return [PX / 2 + (o.x - F.x) * q * k, PX / 2 + (o.z - F.z) * q * k];
      },
      w = (2 * A * k) / CELLS;
    c.clearRect(0, 0, PX, PX);
    c.save();
    c.beginPath();
    c.arc(PX / 2, PX / 2, R, 0, 7);
    c.fillStyle = '#07070dd8';
    c.fill();
    c.clip();
    if (!g.boss?.heads) for (let j = 0; j < CELLS; j++)
      for (let i = 0; i < CELLS; i++) {
        const f = M.full[j * CELLS + i],
          n = M.now[j * CELLS + i];
        if (!f) continue;
        const x = p(M.at(i, A)),
          y = pz(M.at(j, A)),
          left = n / f;
        // 残りが少ないほど小さく、喰い終えた場所は小さな点にします
        const s = left > 0.04 ? w * (0.35 + 0.55 * Math.sqrt(left)) : 2;
        c.fillStyle = left > 0.04 ? `rgba(240,190,95,${0.35 + 0.6 * Math.sqrt(f / M.max) * left})` : '#6a5a8a';
        c.fillRect(x - s / 2, y - s / 2, s, s);
      }
    // いま見えている範囲です
    const see = [
      [0, 0],
      [innerWidth, 0],
      [innerWidth, innerHeight],
      [0, innerHeight],
    ].map(([a, b]) => view.toGround(a, b));
    c.strokeStyle = '#ffffff70';
    c.lineWidth = 2;
    c.beginPath();
    for (const q of see) c.lineTo(p(q.x), pz(q.z));
    c.closePath();
    c.stroke();
    // 自分の体です
    c.strokeStyle = `rgb(${g.look.glow.map((v) => Math.round(Math.min(1, v * 0.8 + 0.12) * 255)).join()})`;
    c.lineWidth = 5 + 4*(g.growth||0);
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < g.bodyN; i += 3) c.lineTo(p(g.bodyPts[i * 2]), pz(g.bodyPts[i * 2 + 1]));
    c.stroke();
    const T = M.target;
    if (T?.kind === 'food') {
      c.strokeStyle = '#fff3cf';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(p(T.x), pz(T.z), 16 + 5 * Math.sin(this.t * 5), 0, 7);
      c.stroke();
    }
    c.restore();
    this._scaleArc(c,g,R,PX/2);
    if (T?.kind === 'event') {
      // 出来事は、まわる八角の星で示します
      const s = 20 + 5 * Math.sin(this.t * 7),
        v = [];
      for (let i = 0; i < 8; i++) v.push(Math.cos(i * 0.7854 + this.t) * (i % 2 ? s * 0.42 : s), Math.sin(i * 0.7854 + this.t) * (i % 2 ? s * 0.42 : s));
      this._shape(p(T.x), pz(T.z), v, '#ffe9a8', '#c2371d');
    }
    for (const B of g.lords) {
      if (B.dead) continue;
      // 弱って囲めるようになった首は、金の丸で示します
      if (B.def.head && B.ripe) {
        this._knot(p(B.x), pz(B.z));
        continue;
      }
      // 小龍と、龍戦のふつうの龍を小さく、界の龍を大きく示します
      const s = ((g.melee && !B.def.lord) || B.def.small ? 11 : B.def.head ? 14 : 17) + 3 * Math.sin(this.t * 6);
      // 1位より大きく生まれた大物は、金の三角で示します
      if (B.giant) this._shape(...edge(B), [0, -s * 1.7, s * 1.5, s, -s * 1.5, s], '#ffd27a', '#7a2a10');
      else this._shape(...edge(B), [0, -s, s, 0, 0, s, -s, 0], g.melee && !B.def.lord ? '#c9a2ff' : '#ff5fa0', '#fff');
    }
    const a = g.d.dir,
      h = (q, r) => [Math.cos(a + q) * r, Math.sin(a + q) * r];
    this._shape(...edge(g.d), [...h(0, 21), ...h(2.5, 15), ...h(-2.5, 15)], '#fff', '#20100a');
    c.strokeStyle = '#c79a4c';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(PX / 2, PX / 2, R, 0, 7);
    c.stroke();
    // 遠くを回る次の世界の龍と、飛び去った端の龍は、示しません
    if (!g.rim.gone && !g.rim.opening) this._ring(g.rim, k);
    if (g.boss?.hub) {
      // 黒い虚無に接する、舞台の縁です
      c.strokeStyle = '#6f6a86';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(PX / 2, PX / 2, F.r * k, 0, 7);
      c.stroke();
    }
  }
  /** 端を囲む龍を、鱗の刻みのある太い輪で描きます。@param {import('../sim/Rim.js').Rim} rim 端 @param {number} k 縮尺 */
  _ring(rim, k) {
    const c = this.c,
      who = rim.coil,
      r = (rim.r + 6) * k,
      step = 6.28319 / who.length;
    who.forEach((q, i) => {
      const a = i * step - this.t * 0.05;
      c.strokeStyle = `#${q.look.body.toString(16).padStart(6, '0')}`;
      c.lineWidth = 12 * Math.min(1, k * 2.2) + 3;
      c.beginPath();
      c.arc(PX / 2, PX / 2, r, a, a + step);
      c.stroke();
      c.strokeStyle = `#${q.look.fin.toString(16).padStart(6, '0')}`;
      c.lineWidth = 4;
      c.setLineDash([4, 7]);
      c.stroke();
      c.setLineDash([]);
    });
  }
  /** 弱った首の印(二重の丸)を描きます。@param {number} x 横 @param {number} y 縦 */
  _knot(x, y) {
    const c = this.c,
      s = 11 + 3 * Math.sin(this.t * 6);
    c.fillStyle = '#ffe08a';
    c.strokeStyle = '#fff';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, y, s * 0.6, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(x, y, s * 1.3, 0, 7);
    c.stroke();
  }
  /** 印を1つ描きます。@param {number} x 横 @param {number} y 縦 @param {number[]} pts 頂点の並び @param {string} fill 塗りの色 @param {string} line 縁の色 */
  _shape(x, y, pts, fill, line) {
    const c = this.c;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(x + pts[i], y + pts[i + 1]);
    c.closePath();
    c.fillStyle = fill;
    c.strokeStyle = line;
    c.lineWidth = 3;
    c.fill();
    c.stroke();
  }
  /** 行き先が画面の外にあるとき、その方向に矢印を出します。@param {import('../sim/Game.js').Game} g ゲーム @param {object} view 描画の側 */
  _point(g, view) {
    const T = g.boss?.heads && this.map.target?.kind === 'food' ? null : this.map.target,
      w = innerWidth,
      h = innerHeight;
    let show = !!T && !g.over && !g.guide;
    if (show) {
      const s = view.toScreen(T.x, 0, T.z);
      show = s.x < w * 0.06 || s.x > w * 0.94 || s.y < h * 0.08 || s.y > h * 0.9;
    }
    this.way.classList.toggle('hide', !show);
    if (!show) return;
    const a = Math.atan2(T.z - g.d.z, T.x - g.d.x);
    this.way.className = T.kind === 'event' ? 'event' : T.kind === 'food' ? '' : 'foe';
    this.way.style.transform = `translate(${w * (0.5 + 0.4 * Math.cos(a))}px,${h * Math.min(0.67, 0.5 + 0.33 * Math.sin(a))}px)`;
    this.way.firstChild.style.transform = `rotate(${a}rad)`;
    this.way.lastChild.textContent = T.name || NAMES[T.kind];
  }
}
