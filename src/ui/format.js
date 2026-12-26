const LY = 9.46e15;
/** 桁を区切り、有効数字をそろえます。@param {number} v 値 @returns {string} */
const n = (v) => (v >= 100 ? Math.round(v).toLocaleString('ja-JP') : v >= 10 ? v.toFixed(1) : v.toFixed(2));
/** 長さを、読みやすい単位の文字に変えます。@param {number} m メートル @returns {[string,string]} 数と単位 */
export function fmtLen(m) {
  if (m < 1000) return [m < 100 ? m.toFixed(1) : String(Math.round(m)), 'm'];
  if (m < 1e7) return [n(m / 1e3), 'km'];
  if (m < 1e11) return [n(m / 1e7), '万km'];
  if (m < LY * 0.1) return [n(m / 1e11), '億km'];
  if (m < LY * 1e4) return [n(m / LY), '光年'];
  if (m < LY * 1e8) return [n(m / LY / 1e4), '万光年'];
  return [n(m / LY / 1e8), '億光年'];
}
/** 全長が超えていく物の一覧です(おおよその値、メートル)。 */
export const MILES = [
  [93, '自由の女神'],
  [263, '戦艦大和'],
  [333, '東京タワー'],
  [634, 'スカイツリー'],
  [979, 'エンジェルフォール'],
  [3776, '富士山'],
  [8849, 'エベレスト'],
  [21900, '火星のオリンポス山'],
  [34500, '山手線の一周'],
  [53850, '青函トンネル'],
  [1e5, '空と宇宙の境目'],
  [4e5, '東京と大阪のあいだ'],
  [1.3e6, '本州'],
  [3.474e6, '月の直径'],
  [1.2742e7, '地球の直径'],
  [4.0075e7, '地球の一周'],
  [1.4e8, '木星の直径'],
  [3.84e8, '月までの道のり'],
  [1.39e9, '太陽の直径'],
  [1.8e10, '光が一分で進む道のり'],
  [1.5e11, '太陽までの道のり'],
  [7.8e11, '太陽から木星までの道のり'],
  [4.5e12, '海王星までの道のり'],
  [2.59e13, 'いちばん遠い探査機までの道のり'],
  [LY, '光が一年に進む道のり'],
  [4.24 * LY, 'となりの恒星までの道のり'],
  [440 * LY, 'すばるまでの道のり'],
  [2.6e4 * LY, '銀河の中心までの道のり'],
  [1e5 * LY, '天の川銀河'],
  [2.5e6 * LY, 'アンドロメダまでの道のり'],
  [5.4e7 * LY, 'おとめ座銀河団までの道のり'],
  [5.2e8 * LY, 'ラニアケア超銀河団'],
  [1.37e9 * LY, '銀河の連なる「グレートウォール」'],
  [1e10 * LY, '知られている、いちばん大きな構造'],
  [1.38e10 * LY, '宇宙の年齢ぶんの光'],
  [9.25e10 * LY, '見えるかぎりの宇宙'],
];
/** 1万倍ごとの、数の位です。無限龍戦の長さは「兆」から始まり、最後の「無量大数」まで、桁が上がるほど名前が変わります。 */
const PLACES = ['', '万', '億', '兆', '京', '垓', '秭', '穣', '溝', '澗', '正', '載', '極', '恒河沙', '阿僧祇', '那由他', '不可思議', '無量大数'];
/** 大きな数を、位の名前つきで表します。いちばん大きな位でも足りないときは、「10の何乗」で数えます。@param {number} v 数 @param {number} [from] v の1が表す位(PLACES の番号) @returns {[string,string]} 数と、位の名前 */
const placed = (v, from = 0) => {
  const i = Math.min(PLACES.length - 1 - from, v < 1e4 ? 0 : Math.floor(Math.log10(v) / 4 + 1e-9)),
    y = v / Math.pow(1e4, i),
    // 大きな数では割り算の誤差が出るため、ちょうどの数は、ちょうどに直します
    x = Math.abs(y - Math.round(y)) < 1e-9 * y ? Math.round(y) : y;
  if (x >= 1e4) return [`10の${Math.floor(Math.log10(x) + 1e-9)}乗`, PLACES[from + i]];
  return [x < 100 && !Number.isInteger(x) ? (Math.floor(x * 10 + 1e-6) / 10).toFixed(1) : Math.floor(x + 1e-9).toLocaleString('ja-JP'), PLACES[from + i]];
};
/** 無限龍戦で、長さが超えていく節目です(単位は兆光年)。見えるかぎりの宇宙(差し渡し約930億光年)が、いくつ並ぶかで表します。 */
export const DUEL_MILES = [20, 50, 100, 300, 1000, 3000, ...Array.from({ length: 40 }, (_, i) => 10 ** (i + 4))].map((n) => [n * 0.093, `見えるかぎりの宇宙、${placed(n).join('')}個ぶん`]);
/** 節目の言葉を続けて出すときの、最短の間隔です(秒)。この間に超えた物は、いちばん大きな1つだけを出します。 */
export const MILE_GAP = 6;
/** 秒を「分:秒」に変えます。@param {number} s 秒 @returns {string} */
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** 無限龍戦の長さを、数と単位に分けます。1が1兆光年で、旅の終わり(約930億光年)より、必ず大きくなります。@param {number} v 長さ @returns {[string,string]} */
export const splitDuel = (v) => {
  const [n, u] = placed(v, 3);
  return [n, `${u}光年`];
};
/** 無限龍戦の長さを、単位つきの文字にします。@param {number} v 長さ @returns {string} */
export const fmtDuel = (v) => splitDuel(v).join('');
