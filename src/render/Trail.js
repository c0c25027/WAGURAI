/** 平らな道筋(SerpentPath)を、立体の道すじとして読むための入れ物です。頭からの距離で、場所を返します。 */
export class Trail {
  /** 点の数です。 */
  static N = 240;
  constructor() {
    this.pts = new Float32Array(Trail.N * 2);
  }
  /** 今の道筋を写します。@param {import('../sim/Dragon.js').SerpentPath} path 道筋 @returns {Trail} */
  on(path) {
    this.path = path;
    path.sample(Trail.N, this.pts);
    return this;
  }
  /** @param {number} s 頭からの距離。体の側は負、頭の先は正です @param {THREE.Vector3} o 結果 @returns {THREE.Vector3} その場所 */
  at(s, o) {
    const { dir, x, z, length } = this.path;
    if (s >= 0) return o.set(x + Math.cos(dir) * s, 0, z + Math.sin(dir) * s);
    const u = Math.min(Trail.N - 1.001, (-s / length) * (Trail.N - 1)),
      i = Math.floor(u),
      P = this.pts,
      mix = (k) => P[i * 2 + k] + (P[i * 2 + 2 + k] - P[i * 2 + k]) * (u - i);
    return o.set(mix(0), 0, mix(1));
  }
}
