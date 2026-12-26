/**
 * 音・画像・映像のファイルを読むクラスです。
 * 手元の HTML をダブルクリックで開いたときは、ブラウザがファイルの読みこみを止めるため、先に読んだ包み(WAGURAI_PACK)から取り出します。包みは tools/site.mjs が作ります。
 */
export class Assets {
  /** 手元のファイルとして開かれているかどうかです。@returns {boolean} */
  static get local() {
    return globalThis.location?.protocol === 'file:';
  }
  /** 包みの中身です。包みがなければ undefined です。@param {string} path 場所 @returns {string|undefined} base64 の文字 */
  static packed(path) {
    return globalThis.WAGURAI_PACK?.[path];
  }
  /** ファイルの中身を読みます。@param {string} path 場所 @returns {Promise<ArrayBuffer>} */
  static async bytes(path) {
    const b = Assets.packed(path);
    if (b !== undefined) return Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;
    const r = await fetch(path);
    if (!r.ok) throw new Error(`${path} ${r.status}`);
    return r.arrayBuffer();
  }
  /** ファイルを JSON として読みます。@param {string} path 場所 @returns {Promise<object>} */
  static async json(path) {
    return JSON.parse(new TextDecoder().decode(await Assets.bytes(path)));
  }
  /** 絵として使える場所を返します。@param {string} path 場所 @param {string} [type] 種類 @returns {string} */
  static url(path, type = 'image/jpeg') {
    const b = Assets.packed(path);
    return b === undefined ? path : `data:${type};base64,${b}`;
  }
}
