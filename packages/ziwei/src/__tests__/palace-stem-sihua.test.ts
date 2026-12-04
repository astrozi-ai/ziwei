import { describe, expect, test } from "vitest";
import { calculateZiweiChart, ZiweiChartError } from "../chart.ts";
import type { ZiweiSihuaTable } from "../conventions.ts";
import { calculateZiweiPalaceStemSihua } from "../palace-stem-sihua.ts";
import type { ZiweiChartSnapshot } from "../snapshot.ts";
import { ZIWEI_TABLE_SOURCES } from "../source-refs.ts";
import { ZIWEI_SIHUA_TABLES } from "../tables.ts";

/** 本文件里的出生时刻都是按日历特征（年干、晚子时、闰月、春节前后等）挑的合成输入，不是任何人的生辰。 */

function chartAt(year: number, month: number, day: number, hour: number, gender: "male" | "female", sihuaTable?: ZiweiSihuaTable) {
  const clock = { year, month, day, hour, minute: 0, second: 0 };
  return calculateZiweiChart({
    localClock: clock,
    gender,
    conventions: { dayBoundaryRule: "late-zi-same-day", yearBoundary: "lunar-new-year", leapMonthRule: "as-current-month", sihuaTable },
  });
}

// 年干覆盖甲（2014）、乙（2005）、庚（2010）、壬（2012）、癸（2023，春节前的 2024-01-20）。
const CHARTS: ZiweiChartSnapshot[] = [
  chartAt(2010, 7, 1, 12, "male"),
  chartAt(2005, 11, 1, 2, "female"),
  chartAt(2024, 1, 20, 23, "male"),
  chartAt(2012, 3, 15, 8, "female"),
  chartAt(2014, 9, 9, 18, "male"),
];

const LETTERS = ["A", "B", "C", "D"] as const;

describe("calculateZiweiPalaceStemSihua", () => {
  test("gives the twelve palaces in 子..亥 order, each with its own stem", () => {
    for (const snapshot of CHARTS) {
      const flying = calculateZiweiPalaceStemSihua(snapshot);
      expect(flying.map((f) => f.palaceIndex)).toEqual([...Array(12).keys()]);
      expect(flying.map((f) => f.branch + f.stem)).toEqual(snapshot.palaces.map((p) => p.branch + p.stem));
    }
  });

  test("each 禄权科忌 is the palace stem's row of the declared table, landing where that star sits on the chart", () => {
    for (const snapshot of CHARTS) {
      const table = ZIWEI_SIHUA_TABLES[snapshot.conventions.sihuaTable];
      for (const flying of calculateZiweiPalaceStemSihua(snapshot)) {
        expect(flying.sihua.map((l) => l.sihua).join("")).toBe("禄权科忌");
        expect(flying.sihua.map((l) => l.star)).toEqual(LETTERS.map((letter) => table[flying.stem]![letter]));
        for (const landing of flying.sihua) {
          const palace = snapshot.palaces[landing.palaceIndex]!;
          expect([...palace.mainStars, ...palace.auxiliaryStars].map((s) => s.name)).toContain(landing.star);
        }
      }
    }
  });

  test("a palace's flying 四化 equals that palace's 大限四化, since both use the palace stem", () => {
    for (const snapshot of CHARTS) {
      const flying = calculateZiweiPalaceStemSihua(snapshot);
      for (const palace of snapshot.palaces) expect(flying[palace.branchIndex]!.sihua).toEqual(palace.majorPeriod.sihua);
    }
  });

  test("follows the chart's sihuaTable: a 壬 palace flies 左辅 化科 under quanji and 天府 化科 under quanshu", () => {
    const quanji = chartAt(2012, 3, 15, 8, "female", "quanji");
    const quanshu = chartAt(2012, 3, 15, 8, "female", "quanshu");
    const renIndex = quanji.palaces.findIndex((p) => p.stem === "壬");
    expect(renIndex).toBeGreaterThanOrEqual(0);
    const ke = (snapshot: ZiweiChartSnapshot) => calculateZiweiPalaceStemSihua(snapshot)[renIndex]!.sihua[2]!.star;
    expect([ke(quanji), ke(quanshu)]).toEqual(["左辅", "天府"]);
  });

  test("refuses a value that is not a chart snapshot", () => {
    let error: unknown;
    try {
      calculateZiweiPalaceStemSihua({ schemaVersion: 1 } as unknown as ZiweiChartSnapshot);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(ZiweiChartError);
    expect((error as ZiweiChartError).code).toBe("ZIWEI_INPUT_INVALID");
  });

  test("the rule is registered as unresolved, with AstroZi's FLYING_PALACE_SIHUA as its lineage", () => {
    const ref = ZIWEI_TABLE_SOURCES.palaceStemSihua;
    expect(ref.status).toBe("unresolved");
    expect(ref.upstream).toMatchObject({ kind: "counterpart", symbol: "constants/master-stars.ts#FLYING_PALACE_SIHUA" });
  });
});
