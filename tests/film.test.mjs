/** 戦いの前後に流す、3Dのムービーのテストです。描画の代わりに、最小限の入れ物を渡します。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Flight } from '../src/render/Film.js';
import { EndFilm, HydraFilm, LordFilm, VoidFilm, UnboundFilm, WardenFilm } from '../src/render/films.js';
import { Game } from '../src/sim/Game.js';
import { DEEP, LAST, STAGES } from '../src/sim/stages.js';
import { VOID_APEX } from '../src/sim/Apex.js';
import { VOID_TITAN } from '../src/sim/Titan.js';
import { HYDRA } from '../src/sim/Hydra.js';
import { Wardrobe } from '../src/sim/Wardrobe.js';
import { FORMS } from '../src/sim/upgrades.js';

const none = () => {};
/** ムービーが使う所だけを持つ、描画の代わりを作ります。@param {number} stage 世界の番号 @returns {object} */
const stand = (stage) => {
  const game = new Game({ seed: 3, stage, form: 'gold' });
  game.d.g = game.d.g || 1;
  const one = () => ({ value: 0 });
  return {
    game,
    time: 0,
    live: 0,
    scene: new THREE.Scene(),
    cam: new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000),
    focus: new THREE.Vector3(1, 0, 2),
    fogC: new THREE.Color(0x102030),
    shared: {
      uTime: one(),
      uLive: one(),
      uLight: one(),
      uLightO: { value: new THREE.Vector4() },
      uFocus: { value: new THREE.Vector3() },
      uFogR: { value: new THREE.Vector2(50, 100) },
      uOwn: { value: new THREE.Vector3(1, 1, 1) },
    },
    fade: { flash: 0, ab: 0, blur: 0, hurt: 0 },
    fx: { p: none, burst: none, light: none, zap: none, lights: [] },
    world: { rim: { coil: [] }, group: new THREE.Group() },
    dragon: { C: new Float32Array(9) },
  };
};
/** 番人か龍を1体、龍のそばに置きます。@param {object} view 描画の代わり @param {object} def 定義 */
const place = (view, def) => {
  // 夢幻大蛇は、頭ごとの色を使うため、本物を置いたままにします
  if (def.truth) return;
  view.game.boss = { def, x: 20, z: 10, r: 9, dir: 1, dead: false };
};
/** 色を着せた定義です。@param {object} def もとの定義 @returns {object} */
const worn = (def) => new Wardrobe(FORMS[0], 0).dress(def);
/** すべての種類です。名前・作り方・見込みの秒数(初めての流れの長さ)を並べます。 */
const KINDS = [
  ...STAGES.slice(0, LAST + 1).flatMap((s, i) => [
    [`${s.dragon.name}`, i, worn(s.dragon), (v, c) => new LordFilm(v, worn(s.dragon), c, false)],
    [`${s.dragon.name}(2回目)`, i, worn(s.dragon), (v, c) => new LordFilm(v, worn(s.dragon), c, true)],
    [`${s.mid.name}`, i, s.mid, (v, c) => new WardenFilm(v, s.mid, c, false)],
    [`${s.mid.name}(2回目)`, i, s.mid, (v, c) => new WardenFilm(v, s.mid, c, true)],
  ]),
  ['虚空ノ龍 第1の姿', LAST, worn(VOID_TITAN), (v, c) => new VoidFilm(v, worn(VOID_TITAN), c, false)],
  ['夢幻大蛇', DEEP, worn(HYDRA), (v, c) => new HydraFilm(v, worn(HYDRA), c, false)],
  ['撃破', LAST, worn(VOID_APEX), (v, c) => new EndFilm(v, worn(VOID_APEX), c, false)],
  ['夢幻大蛇の撃破', DEEP, worn(HYDRA), (v, c) => new EndFilm(v, worn(HYDRA), c, true)],
];
/** 終わるまで進めます。@param {object} F ムービー @param {(t:number)=>void} [each] 毎フレーム呼ぶ関数 @returns {number} かかった秒数 */
const play = (F, view, each = none) => {
  let t = 0;
  for (; t < 30; t += 1 / 60) {
    view.time = view.live = t;
    const done = F.update(1 / 60);
    for (const n of [...view.cam.position.toArray(), ...view.cam.quaternion.toArray(), view.cam.fov])
      assert.ok(Number.isFinite(n), `${t.toFixed(2)}秒で、カメラが壊れました`);
    each(t);
    if (done) return t;
  }
  assert.fail('30秒たっても終わりません');
};

test('道すじは、端の外でもまっすぐ続き、距離どおりに進みます', () => {
  const f = new Flight([new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0), new THREE.Vector3(20, 0, 0)]);
  const o = new THREE.Vector3();
  assert.ok(Math.abs(f.len - 20) < 0.01);
  assert.ok(Math.abs(f.at(-5, o).x + 5) < 0.01);
  assert.ok(Math.abs(f.at(7, o).x - 7) < 0.05);
  assert.ok(Math.abs(f.at(26, o).x - 26) < 0.01);
});
for (const [name, stage, def, make] of KINDS)
  test(`ムービー「${name}」は、最後まで流れ、戦いを進めず、後に何も残しません`, () => {
    const view = stand(stage);
    place(view, def);
    view.cam.position.set(1, 50, 30);
    const kids = view.scene.children.length,
      t0 = view.game.stageT,
      ends = name.includes('撃破'),
      said = [];
    const F = make(view, (k, ...a) => said.push([k, a[0]]));
    const t = play(F, view, () => {
      for (const c of Object.values(F.cast)) assert.ok(!c.v.group.visible || Number.isFinite(c.v.C[0]), '龍の体が壊れました');
    });
    assert.ok(t > 1 && t < (ends ? 21 : 13), `${t.toFixed(1)}秒でした`);
    assert.ok(Number.isFinite(t0));
    assert.equal(view.game.stageT, t0);
    F.dispose();
    assert.equal(view.scene.children.length, kids);
    assert.deepEqual(view.cam.position.toArray(), ends ? [0, 50, 28] : [1, 50, 30]);
    assert.equal(said.filter(([k]) => k === 'leave').length, 1);
    if (!ends) assert.equal(said.filter(([k]) => k === 'name').length, 1, '名乗りは1回です');
  });
test('虚空ノ龍の登場は、どの姿でも、地の底から始まり、尾は地面の上に出ません', () => {
  for (const [name, stage, def, make] of KINDS.filter(([n]) => n.startsWith('虚空ノ龍'))) {
    const view = stand(stage);
    place(view, def);
    const F = make(view, none),
      { v } = F.cast.void;
    assert.equal(F.wall, 0, name);
    let seen = 0;
    play(F, view, () => {
      if (!v.group.visible) return;
      seen++;
      assert.ok(v.C[(v.n - 1) * 3 + 1] < -20 * F.g, `${name}: 尾が、高さ${v.C[(v.n - 1) * 3 + 1].toFixed(1)}に出ました`);
    });
    assert.ok(seen > 30, name);
    assert.ok(Math.abs(F.wall - 1) < 0.05, `${name}: 囲む体の高さ ${F.wall}`);
  }
});
test('2回目からの登場は、初めてより短くなります', () => {
  for (const [Kind, def] of [
    [LordFilm, worn(STAGES[1].dragon)],
    [WardenFilm, STAGES[1].mid],
  ]) {
    const [a, b] = [false, true].map((brief) => {
      const view = stand(1);
      place(view, def);
      return play(new Kind(view, def, none, brief), view);
    });
    assert.ok(b < a * 0.75 && b < 2.6, `${a.toFixed(2)}秒 → ${b.toFixed(2)}秒`);
  }
});
test('どのムービーも、始まって0.5秒からは飛ばせ、すぐに遊びへ戻ります', () => {
  for (const [name, stage, def, make] of KINDS) {
    const view = stand(stage);
    place(view, def);
    const F = make(view, none);
    F.update(1 / 60);
    assert.equal(F.canSkip, false, name);
    for (let i = 0; i < 30; i++) F.update(1 / 60);
    assert.equal(F.canSkip, true, name);
    F.skip();
    assert.equal(F.canSkip, false, name);
    assert.ok(play(F, view) < 0.5, name);
  }
});

test('外壁から離れる虚空ノ龍のカメラが正常に復帰する',()=>{
 const v=stand(LAST),def=worn(VOID_APEX);
 place(v,def);
 const film=new UnboundFilm(v,def,none);
 assert.ok(play(film,v)>1);
 film.dispose();
});
test('一度に満ちても、体格・地形の縮尺は刻んで変わる',()=>{
 const g=new Game({seed:7});
 g.gauge=1;
 for(let j=0;j<360;j++){
   const last=g.growth,old=g.dwarf;
   g._ebb(1/60);
   assert.ok(g.growth>=last&&g.growth-last<.0042);
   assert.ok(g.dwarf<=old+1e-7&&old-g.dwarf<.01);
 }
 assert.ok(g.growth>.999);
 g.loadStage(1);
 assert.equal(g.growth,0);
});
