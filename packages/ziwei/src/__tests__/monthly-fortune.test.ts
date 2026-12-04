import { describe, expect, test } from "vitest";
import { calculateZiweiChart, ZiweiChartError } from "../chart.ts";
import { calculateZiweiYearlyFortune } from "../fortune.ts";
import { calculateZiweiMonthlyFortune, calculateZiweiMonthlyFortunes } from "../monthly-fortune.ts";
import { ZIWEI_SIHUA_TABLES } from "../tables.ts";
import { palaceLabelsFrom, ZIWEI_MONTHLY_LABELS, ZIWEI_YEARLY_PALACE_LABELS } from "../view/index.ts";
import { PUBLIC_GOLDEN_FORTUNE_AGE, publicGoldenChart, publicGoldenInputs } from "./public-golden.ts";

/** 本文件里的出生时刻是合成输入，不是任何人的生辰。 */

function chartAt(year: number, month: number, day: number, hour: number, gender: "male" | "female", sihuaTable?: "quanshu") {
  return calculateZiweiChart({
    localClock: { year, month, day, hour, minute: 0, second: 0 },
    gender,
    conventions: { dayBoundaryRule: "late-zi-same-day", leapMonthRule: "as-current-month", ...(sihuaTable ? { sihuaTable } : {}) },
  });
}

function refusal(run: () => unknown): ZiweiChartError {
  try {
    run();
  } catch (error) {
    if (error instanceof ZiweiChartError) return error;
    throw error;
  }
  throw new Error("expected a ZiweiChartError");
}

describe("calculateZiweiMonthlyFortunes", () => {
  test("2026 丙午: 正月 at 年财 (寅), then counter-clockwise; 干支 庚寅 … 辛丑 by 五虎遁", () => {
    const chart = chartAt(2010, 7, 1, 12, "male");
    const months = calculateZiweiMonthlyFortunes(chart, 2026);
    expect(months.map((m) => m.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    // 流年命宫午（6），逆数第五宫寅（2）为年财。
    expect(months.map((m) => m.palaceIndex)).toEqual([2, 1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
    expect(months.map((m) => m.stem + m.branch)).toEqual([
      "庚寅",
      "辛卯",
      "壬辰",
      "癸巳",
      "甲午",
      "乙未",
      "丙申",
      "丁酉",
      "戊戌",
      "己亥",
      "庚子",
      "辛丑",
    ]);
  });

  test("正月 always lands on the 年财 label and 流月 never reads 流年斗君, on every public golden chart", () => {
    for (const input of publicGoldenInputs()) {
      const chart = publicGoldenChart(input);
      for (const age of [1, PUBLIC_GOLDEN_FORTUNE_AGE, 60]) {
        const year = chart.lunar.year + age - 1;
        const yearly = calculateZiweiYearlyFortune(chart, year);
        const months = calculateZiweiMonthlyFortunes(chart, year);
        const yearlyLabels = palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS, yearly.palaceIndex);
        expect(yearlyLabels[months[0]!.palaceIndex]).toBe("年财");
        expect(new Set(months.map((m) => m.palaceIndex)).size).toBe(12);
        const monthLabels = palaceLabelsFrom(ZIWEI_MONTHLY_LABELS, months[0]!.palaceIndex);
        for (const m of months) expect(monthLabels[m.palaceIndex]).toBe(ZIWEI_MONTHLY_LABELS[m.month - 1]);
      }
    }
  });

  test("流月四化 uses the month stem, the chart's declared table, and the natal palace of each star", () => {
    const quanji = chartAt(2010, 7, 1, 12, "male");
    const quanshu = chartAt(2010, 7, 1, 12, "male", "quanshu");
    // 2026 正月庚寅：全集化科太阴、全书化科天同。
    expect(calculateZiweiMonthlyFortunes(quanji, 2026)[0]!.sihua[2].star).toBe("太阴");
    expect(calculateZiweiMonthlyFortunes(quanshu, 2026)[0]!.sihua[2].star).toBe("天同");
    for (const m of calculateZiweiMonthlyFortunes(quanji, 2026)) {
      const row = ZIWEI_SIHUA_TABLES[quanji.conventions.sihuaTable][m.stem]!;
      expect(m.sihua.map((s) => s.star)).toEqual([row.A, row.B, row.C, row.D]);
      for (const landing of m.sihua) {
        const palace = quanji.palaces[landing.palaceIndex]!;
        expect([...palace.mainStars, ...palace.auxiliaryStars].map((s) => s.name)).toContain(landing.star);
      }
    }
  });

  test("the single-month call matches the year list and refuses a leap month instead of guessing", () => {
    const chart = chartAt(2005, 11, 1, 2, "female");
    const months = calculateZiweiMonthlyFortunes(chart, 2028);
    expect(calculateZiweiMonthlyFortune(chart, 2028, { month: 5, isLeapMonth: false })).toEqual(months[4]);
    expect(refusal(() => calculateZiweiMonthlyFortune(chart, 2028, { month: 5, isLeapMonth: true })).code).toBe("ZIWEI_CONVENTION_UNSUPPORTED");
    expect(refusal(() => calculateZiweiMonthlyFortune(chart, 2028, { month: 13, isLeapMonth: false })).code).toBe("ZIWEI_INPUT_INVALID");
    expect(refusal(() => calculateZiweiMonthlyFortune(chart, 2028, { month: 0, isLeapMonth: false })).code).toBe("ZIWEI_INPUT_INVALID");
  });

  test("refuses the same years and charts as the 流年 call", () => {
    const chart = chartAt(2010, 7, 1, 12, "male");
    expect(refusal(() => calculateZiweiMonthlyFortunes(chart, chart.lunar.year - 1)).code).toBe("ZIWEI_INPUT_INVALID");
    expect(refusal(() => calculateZiweiMonthlyFortunes(chart, chart.lunar.year + 120)).code).toBe("ZIWEI_INPUT_INVALID");
    expect(refusal(() => calculateZiweiMonthlyFortunes({ ...chart, palaces: [] }, 2026)).code).toBe("ZIWEI_INPUT_INVALID");
  });
});

test("month labels end with 冬月 and 腊月, as AstroZi shows them", () => {
  expect(ZIWEI_MONTHLY_LABELS).toEqual(["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "腊月"]);
});
