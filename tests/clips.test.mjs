import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { FORMS } from '../src/sim/upgrades.js';
import { Clips } from '../src/ui/Clips.js';

const DIR = new URL('../public/video/', import.meta.url);

test('選べる12体すべてに、技とパッシブスキル(虚空ノ龍は「夢幻」も)の映像があり、余分な映像はありません', () => {
  const want = FORMS.flatMap((f) => [`${f.id}_skill.webm`, `${f.id}_trait.webm`]).concat('d_void_dream.webm').sort();
  assert.ok(existsSync(DIR));
  assert.deepEqual(readdirSync(DIR).sort(), want);
  for (const f of want) {
    const kb = statSync(new URL(f, DIR)).size / 1024;
    assert.ok(kb > 60 && kb < 2048, `${f} ${kb | 0}KB`);
  }
});
test('映像は一度だけ読み、読めないときは、枠ごと外します', async () => {
  const was = globalThis.fetch,
    made = URL.createObjectURL;
  let n = 0;
  globalThis.fetch = async (u) => (n++, { ok: !u.includes('none'), status: 404, arrayBuffer: async () => new ArrayBuffer(1) });
  URL.createObjectURL = () => 'blob:x';
  try {
    const c = new Clips(),
      hid = [],
      video = (clip) => ({ dataset: { clip }, isConnected: true, play: async () => {}, closest: () => ({ classList: { add: (k) => hid.push(k) } }) }),
      a = video('gold_skill'),
      b = video('none');
    c.play({ querySelectorAll: () => [a, b] });
    c.play({ querySelectorAll: () => [a] });
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(a.src, 'blob:x');
    assert.equal(b.src, undefined);
    assert.deepEqual(hid, ['none']);
    assert.equal(n, 2);
  } finally {
    globalThis.fetch = was;
    URL.createObjectURL = made;
  }
});
