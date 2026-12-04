import { describe, expect, test } from "vitest";
import { calculateBirthYearSihua } from "../calculations/transformations.ts";
import { calculateZiweiChart, ZiweiChartError } from "../chart.ts";
import { calculateZiweiYearlyFortune } from "../fortune.ts";
import type { ZiweiChartSnapshot } from "../snapshot.ts";

/** 本文件里的出生时刻都是按日历特征（年干、晚子时、闰月、春节前后等）挑的合成输入，不是任何人的生辰。 */

function chartAt(year: number, month: number, day: number, hour: number, gender: "male" | "female") {
  const clock = { year, month, day, hour, minute: 0, second: 0 };
  return calculateZiweiChart({
    localClock: clock,
    gender,
    conventions: { dayBoundaryRule: "late-zi-same-day", yearBoundary: "lunar-new-year", leapMonthRule: "as-current-month" },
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

const CHARTS: ZiweiChartSnapshot[] = [chartAt(2010, 7, 1, 12, "male"), chartAt(2005, 11, 1, 2, "female"), chartAt(2024, 1, 20, 23, "male")];

describe("calculateZiweiYearlyFortune", () => {
  test("the birth year is 虚岁 1 with the birth 干支, and 2026 is 丙午", () => {
    const snapshot = CHARTS[0]!;
    const first = calculateZiweiYearlyFortune(snapshot, snapshot.lunar.year);
    expect([first.age, first.stem + first.branch]).toEqual([1, snapshot.lunar.yearStem + snapshot.lunar.yearBranch]);
    const later = calculateZiweiYearlyFortune(snapshot, 2026);
    expect([later.stem + later.branch, later.age]).toEqual(["丙午", 2026 - 2010 + 1]);
  });

  test("流年命宫, 小限 and 大限 agree with the chart's own age lists for every age 1..120", () => {
    for (const snapshot of CHARTS) {
      const firstStart = Math.min(...snapshot.palaces.map((p) => p.majorPeriod.startAge));
      for (let age = 1; age <= 120; age++) {
        const fortune = calculateZiweiYearlyFortune(snapshot, snapshot.lunar.year + age - 1);
        expect(fortune.age).toBe(age);
        expect(snapshot.palaces[fortune.palaceIndex]!.branch).toBe(fortune.branch);
        expect(snapshot.palaces[fortune.palaceIndex]!.yearlyAges).toContain(age);
        expect(snapshot.palaces[fortune.minorPeriodPalaceIndex]!.minorPeriodAges).toContain(age);
        if (age < firstStart) {
          expect(fortune.majorPeriodPalaceIndex).toBeNull();
        } else {
          const major = snapshot.palaces[fortune.majorPeriodPalaceIndex!]!.majorPeriod;
          expect(major.startAge <= age && age <= major.endAge).toBe(true);
        }
      }
    }
  });

  test("a 大限's first and last 公历年 fall inside that 大限 for a birth before 正月初一", () => {
    const snapshot = CHARTS[2]!; // 2024-01-20，正月初一（2024-02-10）前，生年癸卯（2023）
    expect(snapshot.lunar.year).toBe(2023);
    for (const palace of snapshot.palaces) {
      for (const year of [palace.majorPeriod.startYear, palace.majorPeriod.endYear]) {
        if (year - snapshot.lunar.year + 1 > 120) continue;
        expect(calculateZiweiYearlyFortune(snapshot, year).majorPeriodPalaceIndex).toBe(palace.branchIndex);
      }
    }
  });

  test("a birth between 立春 and 正月初一 belongs to the old lunar year: 2024 is its 虚岁 2 and 小限 starts at 丑 (亥卯未)", () => {
    const snapshot = chartAt(2024, 2, 6, 10, "male");
    expect([snapshot.lunar.year, snapshot.lunar.yearStem + snapshot.lunar.yearBranch]).toEqual([2023, "癸卯"]);
    expect(calculateZiweiYearlyFortune(snapshot, 2023).age).toBe(1);
    expect(calculateZiweiYearlyFortune(snapshot, 2024).age).toBe(2);
    expect(snapshot.palaces[1]!.minorPeriodAges[0]).toBe(1);
  });

  test("流年斗君 is 子年斗君 moved forward by the 流年 branch index", () => {
    const snapshot = chartAt(2024, 6, 20, 6, "male"); // 子年斗君在亥
    expect(snapshot.ziYearDouJunIndex).toBe(11);
    expect(calculateZiweiYearlyFortune(snapshot, 2032).douJunPalaceIndex).toBe(11); // 壬子
    expect(calculateZiweiYearlyFortune(snapshot, 2033).douJunPalaceIndex).toBe(0); // 癸丑
    expect(calculateZiweiYearlyFortune(snapshot, 2026).douJunPalaceIndex).toBe((11 + 6) % 12); // 丙午
  });

  test("流年四化 follows the chart's declared 四化 table", () => {
    const clock = { year: 2010, month: 7, day: 1, hour: 12, minute: 0, second: 0 };
    const base = { localClock: clock, gender: "male" as const };
    const quanji = calculateZiweiChart({ ...base, conventions: { dayBoundaryRule: "late-zi-same-day", leapMonthRule: "as-current-month" } });
    const quanshu = calculateZiweiChart({ ...base, conventions: { dayBoundaryRule: "late-zi-same-day", leapMonthRule: "as-current-month", sihuaTable: "quanshu" } });
    // 2030 庚戌年：全集化科太阴、全书化科天同。
    expect(calculateZiweiYearlyFortune(quanji, 2030).sihua[2].star).toBe("太阴");
    expect(calculateZiweiYearlyFortune(quanshu, 2030).sihua[2].star).toBe("天同");
  });

  test("流年四化 uses the year stem and lands each star where it sits on the natal chart", () => {
    const snapshot = CHARTS[1]!;
    const fortune = calculateZiweiYearlyFortune(snapshot, 2026);
    const table = calculateBirthYearSihua("丙");
    expect(fortune.sihua.map((s) => [s.sihua, s.star])).toEqual([
      ["禄", table.A],
      ["权", table.B],
      ["科", table.C],
      ["忌", table.D],
    ]);
    for (const landing of fortune.sihua) {
      const palace = snapshot.palaces[landing.palaceIndex]!;
      expect([...palace.mainStars, ...palace.auxiliaryStars].map((s) => s.name)).toContain(landing.star);
    }
  });

  test("refuses a year before birth, past 虚岁 120, or not a whole year, and a chart that breaks the contract", () => {
    const snapshot = CHARTS[0]!;
    expect(refusal(() => calculateZiweiYearlyFortune(snapshot, snapshot.lunar.year - 1)).code).toBe("ZIWEI_INPUT_INVALID");
    expect(refusal(() => calculateZiweiYearlyFortune(snapshot, snapshot.lunar.year + 120)).code).toBe("ZIWEI_INPUT_INVALID");
    expect(refusal(() => calculateZiweiYearlyFortune(snapshot, 2026.5)).code).toBe("ZIWEI_INPUT_INVALID");
    expect(refusal(() => calculateZiweiYearlyFortune({ ...snapshot, palaces: [] }, 2026)).code).toBe("ZIWEI_INPUT_INVALID");
  });

  test("is deterministic", () => {
    const snapshot = CHARTS[2]!;
    expect(JSON.stringify(calculateZiweiYearlyFortune(snapshot, 2030))).toBe(JSON.stringify(calculateZiweiYearlyFortune(snapshot, 2030)));
  });
});
