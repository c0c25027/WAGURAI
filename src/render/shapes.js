/** 円のまわりに、n 回くり返します。@param {number} n 回数 @param {(a:number,i:number)=>void} fn 角度と番号を受け取る関数 */
export const around = (n, fn) => {
  for (let i = 0; i < n; i++) fn((i / n) * 6.283, i);
};
