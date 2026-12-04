import { describe, expect, test } from "vitest";
import { calculateZiweiChart } from "../chart.ts";
import { BRANCHES, STEMS } from "@iching/core";
import { calculateZiweiYearlyFortune } from "../fortune.ts";
import type { ZiweiChartSnapshot } from "../snapshot.ts";
import { ZIWEI_TABLE_SOURCES } from "../source-refs.ts";
import { supportStarLandings, ZIWEI_SUPPORT_STARS } from "../support-stars.ts";

/** 本文件里的出生时刻都是按日历特征（年干、晚子时、闰月、春节前后等）挑的合成输入，不是任何人的生辰。 */

/** 运曜表本身的性质，以及它在本命盘、大限、流年里的位置。与 AstroZi 的逐项比对在 fortune-algo 私有测试里。 */

function chartAt(year: number, month: number, day: number, hour: number, gender: "male" | "female") {
  const clock = { year, month, day, hour, minute: 0, second: 0 };
  return calculateZiweiChart({
    localClock: clock,
    gender,
    conventions: { dayBoundaryRule: "late-zi-same-day", yearBoundary: "lunar-new-year", leapMonthRule: "as-current-month" },
  });
}

const CHARTS: ZiweiChartSnapshot[] = [
  chartAt(2010, 7, 1, 12, "male"),
  chartAt(2005, 11, 1, 2, "female"),
  chartAt(2024, 1, 20, 23, "male"),
  chartAt(1960, 3, 1, 16, "female"),
  chartAt(2000, 9, 1, 8, "male"),
];

/** 本命盘上某颗星所在宫：辅星或煞曜、桃花。 */
function natalPalaceOf(chart: ZiweiChartSnapshot, star: string): number {
  const found = chart.palaces.filter((p) =>
    [...p.auxiliaryStars, ...p.minorStars.filter((m) => m.series === "malefic" || m.series === "romance")].some((s) => s.name === star),
  );
  expect(found.length).toBe(1);
  return found[0]!.branchIndex;
}

describe("supportStarLandings — tables", () => {
  test("the eight stars that the natal chart also places by year 干支 land where the natal chart puts them for that chart's own 干支", () => {
    const shared = ["擎羊", "陀罗", "禄存", "红鸾", "天喜", "天魁", "天钺", "天马"] as const;
    for (const chart of CHARTS) {
      const landings = supportStarLandings("年", chart.lunar.yearStem, chart.lunar.yearBranch);
      for (const star of shared) {
        expect({ star, at: landings.find((l) => l.star === star)!.palaceIndex }).toEqual({ star, at: natalPalaceOf(chart, star) });
      }
    }
  });

  test("文昌、文曲 follow the 天干, not the birth hour: two charts with the same year but different hours share them", () => {
    const early = chartAt(2010, 7, 1, 1, "male");
    const late = chartAt(2010, 7, 1, 21, "male");
    expect(natalPalaceOf(early, "文昌")).not.toBe(natalPalaceOf(late, "文昌"));
    expect(calculateZiweiYearlyFortune(early, 2026).supportStars).toEqual(calculateZiweiYearlyFortune(late, 2026).supportStars);
  });

  test("天喜 is opposite 红鸾, and 擎羊 / 陀罗 sit one palace after / before 禄存, for every 干支", () => {
    for (let n = 0; n < 60; n += 1) {
      const [stem, branch] = [STEMS[n % 10]!, BRANCHES[n % 12]!];
      const at = Object.fromEntries(supportStarLandings("大", stem, branch).map((l) => [l.star, l.palaceIndex]));
      expect((at["红鸾"]! + 6) % 12).toBe(at["天喜"]!);
      expect((at["禄存"]! + 1) % 12).toBe(at["擎羊"]!);
      expect((at["禄存"]! + 11) % 12).toBe(at["陀罗"]!);
    }
  });

  test("names carry the prefix and the stars come in the fixed order", () => {
    const landings = supportStarLandings("年", "丙", "午");
    expect(landings.map((l) => l.star)).toEqual([...ZIWEI_SUPPORT_STARS]);
    expect(landings.map((l) => l.name)).toEqual(["年羊", "年陀", "年禄", "年鸾", "年喜", "年昌", "年曲", "年魁", "年钺", "年马"]);
  });

  test("an unknown 天干 or 地支 is refused", () => {
    expect(() => supportStarLandings("年", "X", "子")).toThrow("运曜天干不合法");
    expect(() => supportStarLandings("大", "甲", "X")).toThrow("运曜地支不合法");
  });

  test("the tables carry a source ref and stay unresolved until a book source is pinned", () => {
    expect(ZIWEI_TABLE_SOURCES.supportStars.status).toBe("unresolved");
    const upstream = ZIWEI_TABLE_SOURCES.supportStars.upstream;
    expect(upstream?.kind).toBe("counterpart");
    if (upstream?.kind === "counterpart") expect(upstream.symbol).toContain("calculateTimingSupportStarPlacements");
  });

  test("运限昌曲 cites 王亭之讲义 §42 and stays contested, because only 中州派 uses 流曲", () => {
    const ref = ZIWEI_TABLE_SOURCES.supportChangQu;
    expect(ref.status).toBe("contested");
    expect(ref.document).toContain("紫微斗数初级讲义");
    expect(ref.locator).toContain("§42");
    expect(ref.note).toContain("中州派");
    // 出处说明里写的十干与实际安星表一致。
    // 「丙戊申午」「丁己酉巳」按戊、己各匹配一次，所以是 8 组。
    const rows = [...ref.note.matchAll(/([甲乙丙丁戊己庚辛壬癸])([子丑寅卯辰巳午未申酉戌亥])([子丑寅卯辰巳午未申酉戌亥])/gu)].map((m) => [m[1]!, m[2]!, m[3]!]);
    expect(rows.map((r) => r[0]).join("")).toBe("甲乙戊己庚辛壬癸");
    for (const [stem, chang, qu] of rows) {
      const at: Record<string, string | undefined> = Object.fromEntries(supportStarLandings("年", stem, "子").map((l) => [l.star, BRANCHES[l.palaceIndex]]));
      expect({ stem, chang: at["文昌"], qu: at["文曲"] }).toEqual({ stem, chang, qu });
    }
  });
});

describe("运曜 in the chart and the yearly fortune", () => {
  test("each 大限 carries the 大 stars of its own palace's 宫干 and 地支", () => {
    for (const chart of CHARTS) {
      for (const palace of chart.palaces) {
        expect(palace.majorPeriod.supportStars).toEqual(supportStarLandings("大", palace.stem, palace.branch));
      }
    }
  });

  test("each 流年 carries the 年 stars of that year's 干支, and its 大限's 大 stars are found on the 大限 palace", () => {
    for (const chart of CHARTS) {
      for (const year of [chart.lunar.year, chart.lunar.year + 30, chart.lunar.year + 59]) {
        const fortune = calculateZiweiYearlyFortune(chart, year);
        expect(fortune.supportStars).toEqual(supportStarLandings("年", fortune.stem, fortune.branch));
        if (fortune.majorPeriodPalaceIndex === null) continue;
        const palace = chart.palaces[fortune.majorPeriodPalaceIndex]!;
        expect(palace.majorPeriod.supportStars.every((l) => l.name.startsWith("大"))).toBe(true);
      }
    }
  });

  test("2026 丙午 for a 2010 male chart: 年禄巳、年羊午、年陀辰、年昌申、年曲午、年魁亥、年钺酉、年鸾酉、年喜卯、年马申", () => {
    const fortune = calculateZiweiYearlyFortune(CHARTS[0]!, 2026);
    expect(Object.fromEntries(fortune.supportStars.map((l) => [l.name, BRANCHES[l.palaceIndex]]))).toEqual({
      年羊: "午",
      年陀: "辰",
      年禄: "巳",
      年鸾: "酉",
      年喜: "卯",
      年昌: "申",
      年曲: "午",
      年魁: "亥",
      年钺: "酉",
      年马: "申",
    });
  });
});
