import test from 'node:test';
import assert from 'node:assert/strict';
import { TouchControls } from '../src/ui/Touch.js';

function input() {
  const t = Object.create(TouchControls.prototype);
  Object.assign(t, {
    app:{view:{toGround:(x,z)=>({x,z})}}, move:1, boost:2, x:100,y:100,
    options:{mode:'stick'}, stick:{style:{},firstElementChild:{style:{}}}, arrow:{},
    cast:{classList:{remove(){}}}
  });
  return t;
}
test('指が中心で揺れても曲がらず、範囲を超えた分だけ中心が動く',()=>{
  const t = input();
  t.steer({clientX:105,clientY:102});
  assert.equal(t.direction(),null);
  t.steer({clientX:100,clientY:180});
  assert.equal(t.direction(),Math.PI/2);
  assert.equal(t.y,124);
  t.releaseMove();
  assert.equal(t.boost,2);
  assert.equal(t.direction(),null);
});
test('指追従は龍の頭の近くで反転しない。中断で両方の入力を解除',()=>{
  const t=input(), d={x:0,z:0,g:1};
  t.options.mode='follow';
  t.steer({clientX:1,clientY:0});
  assert.equal(t.direction(d),null);
  t.steer({clientX:-10,clientY:0});
  assert.equal(t.direction(d),Math.PI);
  t.reset();
  assert.equal(t.boost,null);
  assert.equal(t.direction(d),null);
});
test('強化の選択中とムービー中は操作を受け付けない',()=>{
  const t=input();
  t.app.state='choose';
  assert.equal(t.live(),false);
  t.app.state='play';
  t.app.film={};
  assert.equal(t.live(),false);
  t.app.film=null;
  assert.equal(t.live(),true);
});
