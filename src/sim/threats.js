import { GOOD } from './Foes.js';
import { DRAGON_ARTS } from './DragonArts.js';
import { ACTS } from './TrueArts.js';

/**
 * 攻撃の扱い方です。画面では、色だけでなく、文字と枠の形でも見分けられるようにします。
 * frame は枠の形(cross: 角の立ったひし形、shield: 盾、ring: 丸、star: 二重の丸)です。
 */
export const HOW = {
  dodge: { k: '避', name: '避ける', frame: 'cross', text: '体でも囲みでも、防げません' },
  block: { k: '防', name: '体で防げる', frame: 'shield', text: '頭だけは、当ててはいけません' },
  loop: { k: '囲', name: '囲んで消せる', frame: 'ring', text: '輪の内側に入れると、消えます' },
  safe: { k: '流', name: '当たっても続く', frame: 'shield', text: '命は落としませんが、動かされます' },
  chance: { k: '機', name: '囲む好機', frame: 'star', text: '大きく囲みましょう' },
};

/** 敵や攻撃の説明です。how は扱い方、short は攻撃の場所に出す短い指示、text はくわしい説明です。 */
export const THREATS = {
  foe: { how: 'loop', name: '小さな敵', short: '囲んで喰え', text: '頭で触れると、鱗が割れます。囲めば喰えます。技だけでは倒れず、弱って止まるので、囲んで仕留めます。' },
  bullet: { how: 'block', name: '桃色の玉', short: '体で防げる', text: '体に当たった玉は消えます。囲んでも消えます。加速すれば、すり抜けられます。' },
  mortar: { how: 'dodge', name: '✕印の円', short: '円の外へ', text: '円が満ちると爆発します。満ちる前に、円の外へ出ます。' },
  ring: { how: 'dodge', name: '広がる波', short: '切れ目を通れ', text: '体では防げません。3つある切れ目のどれかを通り抜けます。' },
  dragon: { how: 'loop', name: '界の龍', short: '頭か体を囲め', text: '頭か、体の3割ほどを囲むと、傷を負います。傷を負うほど縮み、囲みやすくなります。' },
  beam: { how: 'dodge', name: '回る光線', short: '線から離れろ', text: '細い線が予告です。線が回ってくる側から離れます。' },
  charge: { how: 'dodge', name: '突進', short: '横へよけろ', text: '構えて止まったら、まっすぐ突っこんできます。横へよけます。' },
  boss: { how: 'loop', name: '番人の体', short: '丸ごと囲め', text: '頭で触れると、鱗が割れます。少し離れて、丸ごと囲みます。最後の一撃は、囲まないと入りません。' },
  pull: { how: 'safe', name: '引き寄せ', short: '外へ加速', text: '吸い寄せられます。外へ向いて加速します。' },
  fang: { how: 'dodge', name: '龍の体', short: '加速ですり抜けろ', text: '頭で触れると、鱗が割れます。加速している間だけ、すり抜けられます。' },
  rim: { how: 'dodge', always: true, name: '端の龍', short: '端の体に触れるな', text: '世界の端は、龍の体が塞いでいます。頭で触れると、鱗が割れて押し戻されます。加速しても、すり抜けられません。敵の龍も、ぶつかると傷つきます。' },
  coil: { how: 'dodge', name: '囲み返し', short: '縞の外へ', text: '龍も輪を閉じます。縞の内側にいると喰われます。加速で突き抜けます。' },
  slam: { how: 'dodge', name: '巨体の体当たり', short: '影の外へ', text: '空から降るか、地の底から突き上げます。地面に黒い影と輪が出たら、満ちる前に外へ出ます。貫いたあとの体は、触れても傷つきません。' },
  shard: { how: 'chance', name: '星の欠片', short: '集めて大きくなれ', text: '体当たりや技のあとに散ります。体のどこかで触れるか、囲むと集まり、自分の龍が大きく、強くなります。周りの星を喰った分も、少しずつ欠片として数えます。' },
  trunk: { how: 'chance', name: '地面を貫く体', short: '体で一周囲め', text: '輪をかけるか、技を当てると傷つきます。丸ごと一周囲むと、深い傷になります。まわりの金の輪は、自分の体が届く長さです。' },
  bind: { how: 'dodge', name: '外壁との挟み撃ち', short: '弧の下をくぐれ', text: '世界を囲む外壁も、虚空ノ龍の体です。貫いた体と外壁の間に、縞の範囲が出ます。閉じる前に、弧の下をくぐって、縞の外へ抜けます。' },
  drop: { how: 'dodge', name: '頭の叩きつけ', short: '円の外へ', text: '頭を高くもたげて、行く手へ落とします。黒い影の円が満ちる前に、外へ出ます。落ちた頭は、しばらく刺さって動けません。首に輪をかける好機です。' },
  cage: { how: 'dodge', name: '首の檻', short: '首の下をくぐれ', text: '3つの首が、まわりに弧を描いて立ちます。縞の範囲が閉じる前に、首の下をくぐって外へ抜けます。' },
  neck: { how: 'chance', name: '首の根元', short: '輪をかけろ', text: '首に輪をかけるか、技を当てると、傷つき細くなります。弱って二重の輪が光ったら、根元を体で丸ごと囲むと、その頭が倒れ、技を1つ継げます。触れても、押し出されるだけです。' },
  brood: { how: 'loop', name: '小龍', short: '頭を囲め', text: '技のない、小さな龍です。噛まれても鱗は割れませんが、体が縮みます。頭を囲んで喰うと、縮んだ体が戻ります。' },
  whole: { how: 'chance', name: '追いつめた体', short: '全身を囲め', text: '虚空ノ龍が縮みきり、体を丸めています。頭から尾の先まで、全身を丸ごと囲むと勝ちです。自分の全長が920億光年に届くと、残りの体力によらず、この状態になります。' },
  tired: { how: 'chance', name: '息切れ', short: '今だ、囲め', text: '龍が止まりました。頭か、体の3割ほどを囲むと、傷を負わせられます。' },
  weak: { how: 'chance', name: '弱った敵', short: '囲んで仕留めろ', text: '技で弱った敵です。触れても、鱗は割れません。囲めば喰えます。' },
  okuribi: { how: 'loop', name: '送り火', short: '囲むか、体で受けろ', text: '追ってくる灯です。囲むか、体で受けると消えます。頭には当ててはいけません。' },
  ikazuchi: { how: 'dodge', name: '轟雷', short: '印の間へ', text: '✕印の円に、真ん中から外へ、順に雷が落ちます。枝と枝の間へ動きます。' },
  oshio: { how: 'safe', name: '大潮', short: '流される', text: '当たっても終わりません。押し流される先に、ほかの攻撃がないか気をつけます。' },
  seiza: { how: 'dodge', name: '星結び', short: '星座の外へ', text: '線がすべてつながると、内側が消えます。つながる前に外へ出ます。' },
  koen: { how: 'dodge', name: '紅炎', short: '火柱の間へ', text: '✕印の円から、順に火柱が上がります。円のない所へ動きます。' },
  shoku: { how: 'dodge', name: '蝕', short: '離れろ', text: '引き寄せたあと、つぶれます。✕印の円が満ちる前に、外へ出ます。' },
  kaze: { how: 'dodge', name: '風の刃', short: '線の間へ', text: '長い線の上を、風の刃が走り抜けます。体では防げません。線と線の間へ動きます。' },
  kori: { how: 'dodge', name: '氷柱', short: '印の間へ', text: '✕印の円から氷の柱が突き出し、しばらく道を塞ぎます。閉じこめられないように、通り道を残して動きます。' },
  ago: { how: 'dodge', name: '大顎', short: '円の外へ', text: '✕印の円に、巨大な顎が閉じます。行く手を先回りして開くので、閉じる前に向きを変えます。' },
  kage: { how: 'dodge', name: '影の国', short: '明るい輪の中へ', text: 'ほかの技と逆に、明るい輪の内側だけが安全です。影が満ちる前に、いちばん近い輪へ入ります。' },
  tsui: { how: 'dodge', name: '終の刻', short: '光の輪へ急げ', text: '時を止めて移ったあと、世界を端から端まで喰います。逃げ場は、光る輪の内側だけです。時計の針が1周する前に、いちばん近い輪へ入ります。加速しても、すり抜けられません。' },
  saki: { how: 'dodge', name: '空裂き', short: '裂け目の外へ', text: '虚空ノ龍が体で輪を描いて回ると、中心から、うねる裂け目が広がります。点線の形まで広がると、内側の空間が切り離されます。回りはじめたら離れます。' },
  mu: { how: 'dodge', name: '無', short: '印のない方へ', text: '✕印の三方が消えます。界の龍は、続けて残りの三方も消すので、消えたあとの方へ戻ります。' },
};
/** 計算の側が使う、倒された原因の名前を、説明の鍵に変えます。@param {string} by 原因 @returns {string} 説明の鍵 */
export const threatOf = (by) => (THREATS[by] ? by : 'foe');

/** 番人の行動の型と、説明の鍵の対応です。 */
export const PAT = { fan: 'bullet', spiral: 'bullet', flare: 'bullet', mortar: 'mortar', ring: 'ring', stomp: 'ring', beam: 'beam', charge: 'charge', summon: 'foe', pull: 'pull' };
/** 界の龍の技と、説明の鍵の対応です。 */
export const RIVAL_PAT = { lantern: 'mortar', rush: 'charge', tide: 'ring', spines: 'bullet', flame: 'beam', pull: 'pull', fan: 'bullet', procession: 'mortar', express: 'charge', lattice: 'mortar', volley: 'mortar', ember: 'koen', howl: 'ring', gale: 'kaze', frost: 'kori', jaw: 'ago', shade: 'kage' };

/**
 * 番人・界の龍・虚空ノ龍・夢幻大蛇が使う攻撃を、説明の順に並べます。
 * @param {object} def 定義(stages.js の mid か dragon) @returns {string[]} 説明の鍵
 */
export function movesOf(def) {
  if (def.truth) return ['neck', 'drop', 'cage', 'brood', ...new Set(ACTS.map((a) => a.how)), 'bullet'];
  if (def.apex) return ['shard', 'whole', 'dragon', 'fang', 'coil', 'saki', 'tsui', ...(def.kit || [])];
  if (def.vast) return ['slam', 'bind', 'shard', 'trunk', 'ring', 'bullet', 'mortar', 'rim'];
  const list = def.arts ? ['dragon', 'fang', def.art, ...def.arts.map((a) => RIVAL_PAT[a]), 'coil', def.spins && 'saki', 'tired'] : ['boss', ...def.pat.map((p) => PAT[p])];
  // はじめの5体の龍は、自動で出る技(art)を持ちません
  return [...new Set(list.filter(Boolean))];
}

/** 頭に近い順に、最初の1つを選びます。 */
const nearest = (list, d) => {
  let best = null,
    q = 1e9;
  for (const e of list) {
    const w = Math.hypot(e.x - d.x, e.z - d.z);
    if (w < q) {
      q = w;
      best = e;
    }
  }
  return best;
};

/**
 * 端の龍への近さです。加速していても曲がりきれる距離から、知らせはじめます。
 * @param {import('./Game.js').Game} g ゲーム @returns {number} 0(遠いか、内側を向いている)〜1(触れる直前)
 */
export function rimNear(g) {
  const d = g.d,
    out = (d.x * Math.cos(d.dir) + d.z * Math.sin(d.dir)) / (Math.hypot(d.x, d.z) || 1);
  return out < 0.22 || g.rim.gone ? 0 : Math.max(0, 1 - g.rim.left(d.x, d.z) / (34 * d.g));
}
/**
 * いま場にある攻撃を調べます。説明の表示が、攻撃の場所に合わせて動くために使います。
 * @param {import('./Game.js').Game} g ゲーム @returns {Array<{key:string,x:number,z:number}>} 攻撃の種類と場所。急いで伝えるものほど先に並びます
 */
export function present(g) {
  const out = [],
    d = g.d,
    see = 46 * d.g,
    put = (key, e) => e && Math.hypot(e.x - d.x, e.z - d.z) < see && out.push({ key, x: e.x, z: e.z });
  for (const a of g.arts.list)
    if (!a.own && !out.some((o) => o.key === a.kind)) {
      if (a.refuge) put(a.kind, a.refuge(d.x, d.z));
      else if (a.kind === 'koen' || a.kind === 'okuribi' || a.kind === 'kori' || a.kind === 'kaze') put(a.kind, nearest(g.arts.list.filter((q) => !q.own && q.kind === a.kind), d));
      else if (a.kind === 'mu') put('mu', { x: a.x + Math.cos(a.a) * 20 * d.g, z: a.z + Math.sin(a.a) * 20 * d.g });
      else put(a.kind, a);
    }
  put('mortar', nearest(g.zones, d));
  for (const q of g.rings.slice(0, 1)) {
    // いちばん近い切れ目の真ん中を示します
    const a0 = Math.atan2(d.z - q.z, d.x - q.x);
    let best = 0,
      w = 9;
    for (let i = 0; i < 3; i++) {
      const a = q.a + q.gap / 2 + i * 2.0944,
        e = Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0)));
      if (e < w) {
        w = e;
        best = a;
      }
    }
    put('ring', { x: q.x + Math.cos(best) * q.r, z: q.z + Math.sin(best) * q.r });
  }
  for (const q of g.beams.slice(0, 1)) {
    const u = Math.min(q.len, Math.hypot(d.x - q.src.x, d.z - q.src.z));
    put('beam', { x: q.src.x + Math.cos(q.a) * u, z: q.src.z + Math.sin(q.a) * u });
  }
  // 現れてすぐは、名前の帯が出ているため、体の説明を待ちます
  for (const B of g.lords) {
    if (B.dead || B.t <= 2.6) continue;
    if (B.def.head) {
      if (B.threat) put('cage', d);
      put('drop', B.strikes[0]);
      if (B.cols.length) put('neck', B);
      continue;
    }
    if (B.def.small && !g.melee) {
      put('brood', B);
      continue;
    }
    if (B.strikes) {
      if (B.threat) put('bind', d);
      put('slam', B.strikes[0]);
      if (B.cols.length && (B.ripe || !B.shards.length)) put('trunk', B);
      else put('shard', nearest(B.shards.filter((s) => s.t > s.fly), d));
      continue;
    }
    if (B.feed) {
      if (B.ripe) put('whole', B);
      else put('shard', nearest(B.shards.filter((s) => s.t > s.fly), d));
    }
    if (B.tired) put('tired', B);
    else if (B.serpent) {
      if (B.threat?.near > 0.3) put('coil', B);
      if (B.art === 'rush' || B.art === 'express') put('charge', B);
      const p = [];
      for (let i = 0; i < B.pts.length; i += 6) p.push({ x: B.pts[i], z: B.pts[i + 1] });
      const n = nearest(p, d);
      if (Math.hypot(n.x - d.x, n.z - d.z) < 11 * d.g) put('fang', n);
      else if (!B.art) put('dragon', B);
    } else if (B.pat === 'charge') put('charge', B);
    else if (Math.hypot(B.x - d.x, B.z - d.z) < B.r + 13 * d.g) put('boss', B);
    if (B.pullF) put('pull', B);
  }
  // 端へ向かって泳いでいるときだけ、いちばん近い端に印を付けます
  if (rimNear(g) > 0) {
    const q = Math.hypot(d.x, d.z) || 1;
    put('rim', { x: (d.x / q) * g.rim.r, z: (d.z / q) * g.rim.r });
  }
  const b = nearest(g.bullets, d);
  if (b && Math.hypot(b.x - d.x, b.z - d.z) < 24 * d.g) put('bullet', b);
  const f = nearest(g.foes.list.filter((e) => !GOOD.has(e.kind) && e.kind !== 'swarm' && !e.weak && e.born > 0.5), d);
  if (f && Math.hypot(f.x - d.x, f.z - d.z) < 22 * d.g) put('foe', f);
  const k = nearest(g.foes.list.filter((e) => e.weak), d);
  if (k && Math.hypot(k.x - d.x, k.z - d.z) < 26 * d.g) put('weak', k);
  return out;
}

/** 龍の技の、属性つきの名前です。@param {string} id 技 @returns {string} */
export const artLabel = (id) => `${DRAGON_ARTS[id].el}の技「${DRAGON_ARTS[id].name}」`;
