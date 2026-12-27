/** 戦闘中の指を移動と技に分ける。メニューは通常のスクロールとクリックを使う。 */
export class TouchControls {
  constructor(app) {
    this.app = app;
    this.options = { mode:'stick', hand:'left', arrow:true };
    try {
      const v = JSON.parse(localStorage.getItem('wagurai.touch.v1'));
      if (v?.mode === 'follow') this.options.mode = v.mode;
      if (v?.hand === 'right') this.options.hand = v.hand;
      if (v?.arrow === false) this.options.arrow = false;
    } catch {}
    const root = this.root = document.createElement('div');
    root.id = 'touchControls';
    root.hidden = true;
    root.innerHTML = `<div class="field"><div class="stick" hidden><i></i></div>
      <div class="bearing" hidden></div><button class="cast" aria-label="技を出して加速">技</button>
      <button class="restGame" aria-label="一時停止">Ⅱ</button></div><button class="skipMovie">飛ばす</button>`;
    document.body.append(root);
    this.field = root.querySelector('.field');
    this.stick = root.querySelector('.stick');
    this.arrow = root.querySelector('.bearing');
    this.cast = root.querySelector('.cast');
    this.skip = root.querySelector('.skipMovie');
    this.pause = root.querySelector('.restGame');
    this.reset();
    if (matchMedia('(pointer: coarse)').matches) this.enable();
    addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      this.enable();
      app._sound();
      if (!this.live() || e.target.closest('button,input,a,select,.scr') && e.target !== this.cast) return;
      const x = e.clientX, y = e.clientY;
      if (e.target === this.cast) {
        if (this.boost != null) return;
        this.boost = e.pointerId;
        this.cast.classList.add('held');
      } else {
        if (this.move != null || (this.options.mode === 'stick' &&
          (this.options.hand === 'left' ? x > innerWidth*.5 : x < innerWidth*.5))) return;
        this.move = e.pointerId;
        this.x = x;
        this.y = y;
        this.stick.hidden = this.options.mode !== 'stick';
        this.steer(e);
      }
      e.preventDefault();
      this.field.setPointerCapture(e.pointerId);
    }, {capture:true, passive:false});
    addEventListener('pointermove', e => {
      if (e.pointerId === this.move) this.steer(e);
      else if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) this.disable();
    },true);
    for (const name of ['pointerup','pointercancel','lostpointercapture']) {
      addEventListener(name, e => {
        if (name === 'lostpointercapture' && e.target !== this.field) return;
        if (e.pointerId === this.move) this.releaseMove();
        if (e.pointerId === this.boost) {
          this.boost = null;
          this.cast.classList.remove('held');
          if (name === 'pointercancel') this.app.dashOn = this.app.held = false;
        }
      },true);
    }
    this.pause.onclick = () => { if (this.live()) { this.reset(); app.act('pause'); this.sync(); } };
    this.skip.onclick = () => { if (app.state === 'play' && app.film?.canSkip) app._skip(); };
    addEventListener('resize', () => { if (this.active) this.reset(); });
    addEventListener('blur', () => { if (this.active) this.reset(); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !this.active) return;
      this.reset();
      if (app.state === 'play' && !app.bot) app.act('pause');
    });
  }
  live() {
    const a = this.app;
    return a.state === 'play' && !a.film && !a.bot && !a.game?.over && !a.booth?.idle;
  }
  enable() {
    this.app.dev = 'touch';
    this.app.mouse.down = false;
    if (this.active) return;
    this.active = true;
    document.body.classList.add('touchUI');
    this.sync();
  }
  disable() {
    if (!this.active) return;
    this.reset();
    this.active = false;
    this.menu = null;
    this.app.view.touchRange = 1;
    this.root.hidden = true;
    document.body.classList.remove('touchUI');
  }
  releaseMove() {
    this.move = null;
    this.dir = null;
    this.stick.hidden = this.arrow.hidden = true;
  }
  reset() {
    if (this.boost != null || this.move != null) this.app.dashOn = this.app.held = false;
    this.releaseMove();
    this.boost = null;
    this.cast.classList.remove('held');
  }
  steer(e) {
    this.px = e.clientX;
    this.py = e.clientY;
    if (this.options.mode !== 'stick') return;
    let dx = this.px - this.x, dy = this.py - this.y;
    const length = Math.hypot(dx,dy);
    if (length > 56) {
      dx *= 56/length;
      dy *= 56/length;
      this.x = this.px - dx;
      this.y = this.py - dy;
    }
    this.dir = length < 8 ? null : Math.atan2(dy,dx);
    this.stick.style.transform = 'translate('+this.x+'px,'+this.y+'px)';
    this.stick.firstElementChild.style.transform = 'translate('+dx+'px,'+dy+'px)';
  }
  direction(d) {
    if (this.move == null) return null;
    if (this.options.mode === 'follow') {
      const g = this.app.view.toGround(this.px,this.py);
      this.dir = Math.hypot(g.x-d.x,g.z-d.z)>2.4*d.g ? Math.atan2(g.z-d.z,g.x-d.x) : null;
    }
    return this.dir;
  }
  settings(rows) {
    if (!rows || rows.querySelector('.touchSetting')) return;
    const hint = document.createElement('p');
    hint.className = 'info touchSetting';
    hint.textContent = '指を回して方向転換。指追従では、触れた場所へ泳ぎます。「技」を押すと加速します。';
    rows.after(hint);
    for (const [key,title,choices] of [
      ['mode','タッチ操作',[['stick','スティック'],['follow','指追従']]],
      ['hand','移動する手',[['left','左'],['right','右']]],
      ['arrow','方向表示',[[true,'あり'],[false,'なし']]]
    ]) {
      const row = document.createElement('div');
      row.className = 'row touchSetting';
      row.innerHTML = '<span>'+title+'</span><div class="seg"></div>';
      for (const [value,label] of choices) {
        const b = document.createElement('button');
        b.textContent = label;
        b.classList.toggle('on',this.options[key] === value);
        b.onclick = () => {
          this.options[key] = value;
          try { localStorage.setItem('wagurai.touch.v1',JSON.stringify(this.options)); } catch {}
          for (const item of row.querySelectorAll('button')) item.classList.toggle('on',item === b);
        };
        row.lastElementChild.append(b);
      }
      rows.append(row);
    }
  }
  sync() {
    if (!this.active) return;
    const a = this.app;
    if (a.dev !== 'touch') return this.disable();
    if (this.menu !== a.menus.cur) {
      this.menu = a.menus.cur;
      this.settings(this.menu?.querySelector('.set .rows') || this.menu?.querySelector('.rows'));
      for (const tag of this.menu?.querySelectorAll('.skill small') || []) if (tag.textContent === 'スペースの技') tag.textContent = '技';
      const foot = this.menu?.querySelector('.lvup .foot');
      if (foot?.lastChild?.nodeType === 3) foot.lastChild.textContent = 'カードをタップ';
      const info = this.menu?.querySelector('#title .info');
      if (info && info.textContent.includes('マウス・')) info.textContent = info.textContent.replace('マウス・キーボード・ゲームパッドで遊べます','タッチで遊べます');
    }
    const live = this.live();
    a.view.touchRange = Math.min(1.8,Math.max(1,Math.sqrt(innerHeight/innerWidth)));
    if (!live && (this.move != null || this.boost != null)) this.reset();
    const hidden = !live && !(a.state === 'play' && a.film?.canSkip);
    if (this.root.hidden !== hidden) this.root.hidden = hidden;
    if (this.field.hidden === live) this.field.hidden = !live;
    if (this.skip.hidden !== live) this.skip.hidden = live;
    if (!live) return;
    this.root.classList.toggle('reverse',this.options.hand === 'right');
    const noArrow = this.dir == null || !this.options.arrow;
    if (this.arrow.hidden !== noArrow) this.arrow.hidden = noArrow;
    if (!this.arrow.hidden) {
      const d = a.game.d, p = a.view.toScreen(d.x,0,d.z);
      const q = a.view.toScreen(d.x+Math.cos(this.dir)*d.g,0,d.z+Math.sin(this.dir)*d.g);
      this.arrow.style.transform = 'translate('+p.x+'px,'+p.y+'px) rotate('+Math.atan2(q.y-p.y,q.x-p.x)+'rad) translateX(38px)';
    }
  }
}
