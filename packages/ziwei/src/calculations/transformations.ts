/**
 * 紫微斗数四化计算模块
 * Four Transformations (Sihua) Module for ZiWei DouShu
 *
 * @description
 * 生年四化查表（全集版，即 `quanji` 预设的底表）。宫干自化在 chart.ts 的 selfSihuaOf。
 *
 * @module Transformations
 * @version 2.0.0
 */

import { BIRTH_YEAR_SIHUA } from "../constants/master-stars.ts";

/**
 * 计算生年四化
 * Calculate birth year Si Hua transformations
 *
 * @param yearStem 年天干
 * @returns 四化对象 {A: 化禄, B: 化权, C: 化科, D: 化忌}
 */
export function calculateBirthYearSihua(yearStem: string): {
  A: string; // 化禄
  B: string; // 化权
  C: string; // 化科
  D: string; // 化忌
} {
  return BIRTH_YEAR_SIHUA[yearStem] || { A: "", B: "", C: "", D: "" };
}
