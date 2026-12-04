import { BRANCHES } from "@iching/core";
import { z } from "zod";
import { palaceStemOf, sihuaLandings, ZiweiChartError } from "./chart.ts";
import { calculateZiweiYearlyFortune } from "./fortune.ts";
import { branchSchema, sihuaLandingsSchema, stemSchema, type ZiweiChartSnapshot } from "./snapshot.ts";

/**
 * 流月的确定性事实：月序、流月落宫、流月干支、流月四化落宫。不含吉凶、不判断四化引动了什么。
 *
 * 起法（出处 `ZIWEI_TABLE_SOURCES.monthlyFortune`）：正月落流年财帛宫（流年命宫逆数第五宫），二月起按地支逆排。
 * 流月落宫只由流年命宫推出，不读流年斗君。
 */
export const ziweiMonthlyFortuneSchema = z
  .object({
    /** 流年：干支年开始的公历年，与 `calculateZiweiYearlyFortune` 同。 */
    year: z.number().int(),
    /** 农历月序，1 正月 … 12 十二月。闰月不单列，见 {@link calculateZiweiMonthlyFortune}。 */
    month: z.number().int().min(1).max(12),
    /** 流月干支：月建地支（正月寅）配流年天干五虎遁所得天干。 */
    stem: stemSchema,
    branch: branchSchema,
    /** 流月落宫（地支下标）。 */
    palaceIndex: z.number().int().min(0).max(11),
    /** 流月天干的禄权科忌各落本命盘哪一宫（四化表取盘上声明的 `sihuaTable`）。 */
    sihua: sihuaLandingsSchema,
  })
  .strict();

export type ZiweiMonthlyFortune = z.infer<typeof ziweiMonthlyFortuneSchema>;

/** 流年命宫逆数第五宫即流年财帛宫（命、兄、夫、子、财），流月正月落在这里。 */
const WEALTH_OFFSET_FROM_LIFE = 4;

export type ZiweiLunarMonth = { readonly month: number; readonly isLeapMonth: boolean };

/**
 * 某一流年里某一农历月的流月事实。纯函数；年份规则同 `calculateZiweiYearlyFortune`。
 * 闰月的流月怎么排尚未裁定，传入闰月时以 `ZIWEI_CONVENTION_UNSUPPORTED` 拒绝，不并入本月或下月。
 */
export function calculateZiweiMonthlyFortune(chart: ZiweiChartSnapshot, year: number, lunarMonth: ZiweiLunarMonth): ZiweiMonthlyFortune {
  const { month, isLeapMonth } = lunarMonth;
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "流月须为 1..12 的整数月序", { month });
  }
  if (typeof isLeapMonth !== "boolean") {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "流月须声明是否闰月", { isLeapMonth });
  }
  if (isLeapMonth) {
    throw new ZiweiChartError("ZIWEI_CONVENTION_UNSUPPORTED", "闰月的流月排法尚未裁定，暂不支持", { year, month, isLeapMonth });
  }
  return monthlyFortunesOf(chart, year)[month - 1]!;
}

/** 某一流年的十二个流月，按月序 1..12。闰月不单列（见 {@link calculateZiweiMonthlyFortune}）。 */
export function calculateZiweiMonthlyFortunes(chart: ZiweiChartSnapshot, year: number): ZiweiMonthlyFortune[] {
  return monthlyFortunesOf(chart, year);
}

function monthlyFortunesOf(chart: ZiweiChartSnapshot, year: number): ZiweiMonthlyFortune[] {
  // 年份与快照的校验、流年命宫都交给流年函数，保持同一套口径。
  const yearly = calculateZiweiYearlyFortune(chart, year);
  const firstMonthPalaceIndex = (yearly.palaceIndex - WEALTH_OFFSET_FROM_LIFE + 12) % 12;

  const starPalace = new Map<string, number>();
  for (const palace of chart.palaces) {
    for (const star of [...palace.mainStars, ...palace.auxiliaryStars]) starPalace.set(star.name, palace.branchIndex);
  }

  return Array.from({ length: 12 }, (_, offset) => {
    const branchIndex = (2 + offset) % 12; // 正月建寅
    const stem = palaceStemOf(yearly.stem, branchIndex);
    return ziweiMonthlyFortuneSchema.parse({
      year,
      month: offset + 1,
      stem,
      branch: BRANCHES[branchIndex],
      palaceIndex: (firstMonthPalaceIndex - offset + 12) % 12,
      sihua: sihuaLandings(stem, starPalace, chart.conventions.sihuaTable),
    });
  });
}
