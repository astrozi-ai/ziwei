/**
 * 紫微斗数运程计算模块
 * Period Calculations Module for ZiWei DouShu
 *
 * @description
 * 大限起限岁数与十二步大限。小限、流年由 chart.ts 和 fortune.ts 直接推。
 *
 * @module PeriodCalculations
 * @version 2.0.0
 */

import { stemYinYang, type StemName } from "@iching/core";
import { MAJOR_PERIOD_START_AGE } from "../constants/five-elements-bureau.ts";

/**
 * 大运信息接口
 */
export interface MajorPeriod {
  period: number; // 运数 (1-12)
  startAge: number; // 起运岁数
  endAge: number; // 结束岁数
  startYear: number; // 起运年份
  endYear: number; // 结束年份
  palaceIndex: number; // 宫位索引
  stem?: string; // 大运天干
  branch?: string; // 大运地支
}

/**
 * 计算大运起运岁数
 * Calculate major period start age
 *
 * @param bureau 五行局代码
 * @param yearStem 年干
 * @param gender 性别 ('male' | 'female')
 * @returns 起运岁数
 */
export function calculateMajorPeriodStartAge(
  bureau: string,
  yearStem: string,
  gender: "male" | "female"
): number {
  const [yangAge, yinAge] = MAJOR_PERIOD_START_AGE[bureau] || [6, 5];

  // 判断阴阳
  const isYangYear = stemYinYang(yearStem as StemName) === "阳";

  if ((isYangYear && gender === "male") || (!isYangYear && gender === "female")) {
    return yangAge; // 阳男阴女顺行
  } else {
    return yinAge; // 阴男阳女逆行
  }
}

/**
 * 计算大运信息
 * Calculate major period information
 *
 * @param startAge 起运岁数
 * @param birthYear 出生年份
 * @param lifePalaceIndex 命宫索引
 * @param isClockwise 是否顺行
 * @returns 大运信息数组
 */
export function calculateMajorPeriods(
  startAge: number,
  birthYear: number,
  lifePalaceIndex: number,
  isClockwise: boolean
): MajorPeriod[] {
  const periods: MajorPeriod[] = [];

  for (let i = 0; i < 12; i++) {
    const periodStartAge = startAge + i * 10;
    const periodEndAge = periodStartAge + 9;

    // 计算大运宫位
    let palaceIndex: number;
    if (isClockwise) {
      palaceIndex = (lifePalaceIndex + i) % 12;
    } else {
      palaceIndex = (lifePalaceIndex - i + 12) % 12;
    }

    periods.push({
      period: i + 1,
      startAge: periodStartAge,
      endAge: periodEndAge,
      // 项目定义：起运年 = 出生年 + (起运岁数 - 1)
      startYear: birthYear + (periodStartAge - 1),
      endYear: birthYear + (periodEndAge - 1),
      palaceIndex,
    });
  }

  return periods;
}
