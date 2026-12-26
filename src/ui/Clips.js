import { Assets } from '../Assets.js';

/**
 * 龍を選ぶ画面で流す、技とパッシブスキルの短い映像を受け持つクラスです。映像は tools/clips.mjs で撮ります。
 * ファイルは一度だけ読み、手元に持ちます。配り方によっては途中から読めず、くり返し再生が止まるためです。
 */
export class Clips {
  constructor() {
    /** 読んだ映像の場所です。@type {Map<string, Promise<string>>} */
    this.urls = new Map();
  }
  /** 映像を読みます。@param {string} name 龍の id と種類をつないだ名前 @returns {Promise<string>} 再生できる場所 */
  load(name) {
    if (!this.urls.has(name))
      this.urls.set(
        name,
        // 手元のファイルとして開いたときは、中身を読めないため、場所をそのまま渡します
        Assets.local ? Promise.resolve(`video/${name}.webm`) : Assets.bytes(`video/${name}.webm`).then((b) => URL.createObjectURL(new Blob([b], { type: 'video/webm' }))),
      );
    return this.urls.get(name);
  }
  /** 映像の枠です。押すと、大きく見られます。@param {string} form 龍の id @param {'skill'|'trait'|'dream'} kind 種類(dream は、「夢幻」に変わったあとのパッシブスキル) @param {string} label 技の名前 @returns {string} HTML */
  frame(form, kind, label) {
    return `<button class="clip" data-a="clip" aria-label="${label}の映像を、大きく見る"><video data-clip="${form}_${kind}" muted loop playsinline></video><span>大きく見る</span></button>`;
  }
  /** 画面の中の映像を、読みこんで流します。読めなかった映像は、枠ごと外します。@param {Element} root 画面 */
  play(root) {
    for (const v of root.querySelectorAll('video[data-clip]'))
      this.load(v.dataset.clip).then(
        (src) => {
          // 読んでいる間に、別の龍へ移ったときは流しません
          if (!v.isConnected) return;
          v.muted = true;
          v.src = src;
          v.play().catch(() => {});
        },
        () => v.closest('.clip').classList.add('none'),
      );
  }
  /** 映像を大きくするか、もとの大きさに戻します。@param {Element} b 映像の枠 */
  zoom(b) {
    const on = !b.classList.contains('zoom');
    this.shrink(b.closest('.scr'));
    b.classList.toggle('zoom', on);
    b.querySelector('span').textContent = on ? '閉じる' : '大きく見る';
    // はじめから見られるように、頭に戻します
    b.querySelector('video').currentTime = 0;
  }
  /** 大きくした映像があれば、もとの大きさに戻します。@param {Element} root 画面 @returns {boolean} 戻したかどうか */
  shrink(root) {
    const b = root.querySelector('.clip.zoom');
    if (!b) return false;
    b.classList.remove('zoom');
    b.querySelector('span').textContent = '大きく見る';
    return true;
  }
}
