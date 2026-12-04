import { describe, expect, test } from "vitest";
import { ZiweiChartError } from "../chart.ts";
import { calculateZiweiEmptyPalaceBorrowing, ziweiPalaceNetwork } from "../palace-relations.ts";
import type { ZiweiChartSnapshot } from "../snapshot.ts";
import { ZIWEI_TABLE_SOURCES } from "../source-refs.ts";
import { publicGoldenChart, publicGoldenInputs } from "./public-golden.ts";

/** 盘全部来自公开 golden 的合成输入，不是任何人的生辰。 */
const CHARTS: ZiweiChartSnapshot[] = publicGoldenInputs().map(publicGoldenChart);

function errorOf(run: () => unknown): ZiweiChartError {
  try {
    run();
  } catch (caught) {
    expect(caught).toBeInstanceOf(ZiweiChartError);
    return caught as ZiweiChartError;
  }
  throw new Error("expected a ZiweiChartError");
}

describe("ziweiPalaceNetwork", () => {
  test("for 命宫 the trine is 财帛 and 官禄, the fourth corner is 迁移, on every golden chart", () => {
    for (const chart of CHARTS) {
      const network = ziweiPalaceNetwork(chart.lifePalaceIndex);
      const nameAt = (i: number) => chart.palaces[i]!.name;
      expect(nameAt(network.palaceIndex)).toBe("命宫");
      expect(nameAt(network.wealthPalaceIndex)).toBe("财帛");
      expect(nameAt(network.careerPalaceIndex)).toBe("官禄");
      expect(nameAt(network.oppositePalaceIndex)).toBe("迁移");
    }
  });

  test("gives the twelve palaces' trine, square and flanks by branch offset (子 → 子辰申, 午, 亥丑)", () => {
    expect(ziweiPalaceNetwork(0)).toEqual({
      palaceIndex: 0,
      wealthPalaceIndex: 8,
      careerPalaceIndex: 4,
      oppositePalaceIndex: 6,
      trinePalaceIndexes: [0, 8, 4],
      squarePalaceIndexes: [0, 8, 4, 6],
      flankingPalaceIndexes: [11, 1],
    });
    for (let i = 0; i < 12; i += 1) {
      const network = ziweiPalaceNetwork(i);
      expect(network.trinePalaceIndexes.map((p) => p % 4)).toEqual([i % 4, i % 4, i % 4]);
      expect(new Set(network.squarePalaceIndexes).size).toBe(4);
      expect(ziweiPalaceNetwork(network.oppositePalaceIndex).oppositePalaceIndex).toBe(i);
      expect(network.flankingPalaceIndexes).toEqual([(i + 11) % 12, (i + 1) % 12]);
    }
  });

  test("refuses an index outside 0..11", () => {
    for (const bad of [-1, 12, 1.5, Number.NaN]) expect(errorOf(() => ziweiPalaceNetwork(bad)).code).toBe("ZIWEI_INPUT_INVALID");
  });
});

describe("calculateZiweiEmptyPalaceBorrowing", () => {
  test("lists exactly the palaces with no main star, each borrowing the opposite palace's main stars in order", () => {
    for (const chart of CHARTS) {
      const borrowing = calculateZiweiEmptyPalaceBorrowing(chart);
      const empty = chart.palaces.filter((p) => p.mainStars.length === 0).map((p) => p.branchIndex);
      expect(borrowing.map((b) => b.palaceIndex)).toEqual(empty);
      for (const item of borrowing) {
        expect(item.borrowedFromPalaceIndex).toBe((item.palaceIndex + 6) % 12);
        expect(item.borrowedMainStars).toEqual(chart.palaces[item.borrowedFromPalaceIndex]!.mainStars.map((s) => s.name));
      }
    }
  });

  test("an empty palace never faces another empty palace, so no golden chart has an empty palace left out", () => {
    for (const chart of CHARTS) {
      const empty = chart.palaces.filter((p) => p.mainStars.length === 0).length;
      expect(calculateZiweiEmptyPalaceBorrowing(chart)).toHaveLength(empty);
    }
  });

  test("borrows main stars only, never auxiliary stars", () => {
    const chart = CHARTS.find((c) => calculateZiweiEmptyPalaceBorrowing(c).some((b) => c.palaces[b.borrowedFromPalaceIndex]!.auxiliaryStars.length > 0));
    expect(chart).toBeDefined();
    for (const item of calculateZiweiEmptyPalaceBorrowing(chart!)) {
      const aux = chart!.palaces[item.borrowedFromPalaceIndex]!.auxiliaryStars.map((s) => s.name);
      for (const name of aux) expect(item.borrowedMainStars).not.toContain(name);
    }
  });

  test("refuses a value that is not a chart snapshot", () => {
    expect(errorOf(() => calculateZiweiEmptyPalaceBorrowing({ schemaVersion: 1 } as unknown as ZiweiChartSnapshot)).code).toBe("ZIWEI_INPUT_INVALID");
  });
});

test("both relations are registered as unresolved, with the AstroZi counterpart named", () => {
  expect(ZIWEI_TABLE_SOURCES.palaceNetwork.status).toBe("unresolved");
  expect(ZIWEI_TABLE_SOURCES.palaceNetwork.upstream).toMatchObject({ kind: "counterpart", symbol: expect.stringContaining("getSanhePalaceNetwork") });
  expect(ZIWEI_TABLE_SOURCES.emptyPalaceBorrowing.status).toBe("unresolved");
  expect(ZIWEI_TABLE_SOURCES.emptyPalaceBorrowing.note).toContain("只借主星");
});
