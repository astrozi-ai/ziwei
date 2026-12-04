/**
 * 紫微斗数宫位计算模块
 * Palace Calculations Module for ZiWei DouShu
 *
 * @description
 * 命宫、身宫、子年斗君与宫名。来因宫由 chart.ts 按宫干找。
 *
 * @module PalaceCalculations
 * @version 2.0.0
 */

import { PALACE_NAMES } from "../constants/basic-elements.ts";

/**
 * 计算命宫位置
 * Calculate Life Palace position
 *
 * @description
 * 紫微斗数标准算法：
 * 1. 从寅宫起正月，顺数到出生月份
 * 2. 从该宫起子时，逆数到出生时辰
 * 3. 所得宫位即为命宫
 *
 * @param month 农历生月 (1-12)
 * @param timeZhiIndex 时辰索引 (0-11: 子丑寅卯辰巳午未申酉戌亥)
 * @returns 命宫宫位索引 (0-11)
 */
export function calculateLifePalace(month: number, timeZhiIndex: number): number {
  // 寅宫索引为2，从寅宫起正月顺数到出生月
  const monthPalace = (2 + month - 1) % 12;

  // 从月宫起子时(0)，逆数到出生时辰
  // 逆数就是减法
  const lifePalace = (monthPalace - timeZhiIndex + 12) % 12;

  return lifePalace;
}

/**
 * 计算身宫位置
 * Calculate Body Palace position
 *
 * @description
 * 紫微斗数标准算法：
 * 1. 从寅宫起正月，顺数到出生月份
 * 2. 从该宫起子时，顺数到出生时辰
 * 3. 所得宫位即为身宫
 *
 * @param month 农历生月 (1-12)
 * @param timeZhiIndex 时辰索引 (0-11: 子丑寅卯辰巳午未申酉戌亥)
 * @returns 身宫宫位索引 (0-11)
 */
export function calculateBodyPalace(month: number, timeZhiIndex: number): number {
  // 寅宫索引为2，从寅宫起正月顺数到出生月
  const monthPalace = (2 + month - 1) % 12;

  // 从月宫起子时(0)，顺数到出生时辰
  // 顺数就是加法
  const bodyPalace = (monthPalace + timeZhiIndex) % 12;

  return bodyPalace;
}

/**
 * 获取先天斗君宫位索引
 * Get Innate Dou Jun palace index
 *
 * @description
 * 先天斗君是紫微斗数中用于确定流年宫位的重要概念
 * 从正月起子宫，逆数到出生月份，再从该宫起子时，顺数到出生时辰
 *
 * @param month 农历生月 (1-12)
 * @param timeZhiIndex 生时地支索引 (0-11)
 * @returns 宫位索引 (0-11，对应子丑寅卯辰巳午未申酉戌亥)
 */
export function getInnateDauPalaceIndex(month: number, timeZhiIndex: number): number {
  // 正月在子宫（索引0），二月在亥宫（索引11），三月在戌宫（索引10）...
  // 公式：(12 - (month - 1)) % 12 = (13 - month) % 12
  const monthPalaceIndex = (13 - month) % 12;

  // 从月宫起子时，顺数到出生时辰
  return (monthPalaceIndex + timeZhiIndex) % 12;
}

/**
 * 获取宫位名称
 * Get palace name by index relative to life palace
 *
 * @param index 宫位索引 (0-11)
 * @param lifePalaceIndex 命宫索引 (0-11)
 * @returns 宫位名称
 */
export function getPalaceName(index: number, lifePalaceIndex: number): string {
  // 以命宫为起点顺时针排布：相对索引 = (life - index)
  const relativeIndex = (lifePalaceIndex - index + 12) % 12;
  return PALACE_NAMES[relativeIndex] as string;
}
