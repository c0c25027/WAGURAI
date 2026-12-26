/** 龍や物が黒く抜けないことを、描画の材料と色から確かめるテストです。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SafeMaterial } from '../src/render/SafeMaterial.js';
import { litBody } from '../src/render/SerpentView.js';
import { FORMS, lookOf } from '../src/sim/upgrades.js';
import { STAGES } from '../src/sim/stages.js';

const DIR = new URL('../src/render/', import.meta.url);
test('シェーダーは、すべて SafeMaterial で作ります', () => {
  for (const f of readdirSync(DIR)) {
    if (f === 'SafeMaterial.js') continue;
    assert.doesNotMatch(readFileSync(new URL(f, DIR), 'utf8'), /new THREE\.(Raw)?ShaderMaterial/, f);
  }
});
test('別の材料のシェーダーから作り直しても、安全な関数は1度しか入りません', () => {
  const a = new SafeMaterial({ vertexShader: 'void main(){}', fragmentShader: 'void main(){}' }),
    b = new SafeMaterial({ vertexShader: a.vertexShader, fragmentShader: a.fragmentShader });
  assert.equal(b.vertexShader, a.vertexShader);
  assert.equal(b.fragmentShader, a.fragmentShader);
});
test('シェーダーでは、負になりうる値の2乗に pow を使いません', () => {
  // SafeMaterial の pow は、負の数を0として扱います。山形の光に使うと、片側がすべて塗られてしまいます
  for (const f of readdirSync(DIR)) assert.doesNotMatch(readFileSync(new URL(f, DIR), 'utf8'), /exp\(-pow\(/, f);
});
test('どの龍のどの色も、体が黒いかたまりに見えない明るさです', () => {
  const looks = FORMS.flatMap((f) => [0, 1, 2].map((h) => lookOf(f, h)));
  for (const l of looks) {
    const c = new THREE.Color(litBody(l.body)).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
    assert.ok(c.l > 0.35, `${l.body.toString(16)} の明るさは ${c.l} です`);
  }
});
