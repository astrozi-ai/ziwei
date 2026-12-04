import { describe, expect, test } from "vitest";
import { BRANCHES, STEMS } from "@iching/core";
import { calculateZiweiChart } from "../chart.ts";
import type { ZiweiChartConventions } from "../conventions.ts";
import { branchSchema, stemSchema } from "../snapshot.ts";
import {
  palaceLabelsFrom,
  ZIWEI_BOARD_CENTER,
  ZIWEI_BOARD_GRID,
  ZIWEI_BOARD_RING,
  ZIWEI_MAJOR_PERIOD_PALACE_LABELS,
  ZIWEI_MINOR_PERIOD_PALACE_LABELS,
  ZIWEI_NATAL_PALACE_LABELS,
  ZIWEI_YEARLY_PALACE_LABELS,
  ziweiBoardView,
} from "../view/index.ts";

/** 本文件里的出生时刻都是按日历特征（年干、晚子时、闰月、春节前后等）挑的合成输入，不是任何人的生辰。 */

const CONVENTIONS: ZiweiChartConventions = {
  dayBoundaryRule: "late-zi-same-day",
  yearBoundary: "lunar-new-year",
  leapMonthRule: "as-current-month",
  sihuaTable: "quanji",
  brightnessTable: "iztro",
};

function chartAt(year: number, month: number, day: number, hour: number) {
  const at = { year, month, day, hour, minute: 0, second: 0 };
  return calculateZiweiChart({ localClock: at, gender: "female", conventions: CONVENTIONS });
}

describe("snapshot enums — Given @iching/core 天干地支", () => {
  test("When the snapshot schema lists stems and branches, Then it uses core's order", () => {
    expect([...stemSchema.options]).toEqual([...STEMS]);
    expect([...branchSchema.options]).toEqual([...BRANCHES]);
  });
});

describe("board geometry — Given the 4×4 ziwei board", () => {
  test("When every branch is placed, Then the twelve cells are distinct and avoid the 2×2 center", () => {
    const cells = BRANCHES.map((branch) => ZIWEI_BOARD_GRID[branch]);
    expect(new Set(cells.map((cell) => `${cell.row},${cell.col}`)).size).toBe(12);
    for (const cell of cells) {
      const inCenterRows = cell.row >= ZIWEI_BOARD_CENTER.row && cell.row < ZIWEI_BOARD_CENTER.row + ZIWEI_BOARD_CENTER.rowSpan;
      const inCenterCols = cell.col >= ZIWEI_BOARD_CENTER.col && cell.col < ZIWEI_BOARD_CENTER.col + ZIWEI_BOARD_CENTER.colSpan;
      expect(inCenterRows && inCenterCols).toBe(false);
    }
  });

  test("When walking the ring, Then each step moves to an adjacent edge cell and wraps back to 巳", () => {
    expect([...ZIWEI_BOARD_RING].sort()).toEqual([...BRANCHES].sort());
    for (let i = 0; i < 12; i++) {
      const here = ZIWEI_BOARD_GRID[ZIWEI_BOARD_RING[i]!];
      const next = ZIWEI_BOARD_GRID[ZIWEI_BOARD_RING[(i + 1) % 12]!];
      expect(Math.abs(here.row - next.row) + Math.abs(here.col - next.col)).toBe(1);
    }
  });

  test("When the ring goes clockwise, Then branch order runs forward and the opposite palace is six steps away", () => {
    for (let i = 0; i < 12; i++) {
      const branchIndex = BRANCHES.indexOf(ZIWEI_BOARD_RING[i]!);
      const nextIndex = BRANCHES.indexOf(ZIWEI_BOARD_RING[(i + 1) % 12]!);
      const oppositeIndex = BRANCHES.indexOf(ZIWEI_BOARD_RING[(i + 6) % 12]!);
      expect((branchIndex + 1) % 12).toBe(nextIndex);
      expect((branchIndex + 6) % 12).toBe(oppositeIndex);
    }
  });

  test("When a cell sits on an edge, Then its side matches its row and column", () => {
    for (const branch of BRANCHES) {
      const cell = ZIWEI_BOARD_GRID[branch];
      const expected = cell.row === 0 ? "top" : cell.row === 3 ? "bottom" : cell.col === 0 ? "left" : "right";
      expect({ branch, side: cell.side }).toEqual({ branch, side: expected });
    }
  });
});

describe("palace label sets — Given an anchor palace", () => {
  test("When the label sets are read, Then each has twelve names in natal order", () => {
    for (const labels of [ZIWEI_MAJOR_PERIOD_PALACE_LABELS, ZIWEI_YEARLY_PALACE_LABELS, ZIWEI_MINOR_PERIOD_PALACE_LABELS]) {
      expect(labels).toHaveLength(12);
    }
    expect(ZIWEI_NATAL_PALACE_LABELS[0]).toBe("命宫");
    expect(ZIWEI_MAJOR_PERIOD_PALACE_LABELS[0]).toBe("大命");
    expect(ZIWEI_YEARLY_PALACE_LABELS[11]).toBe("年父");
  });

  test("When natal labels are laid from the 命宫, Then they match the chart's palace names", () => {
    for (const snapshot of [chartAt(2010, 7, 1, 12), chartAt(2024, 2, 10, 23), chartAt(2015, 12, 1, 4)]) {
      expect(palaceLabelsFrom(ZIWEI_NATAL_PALACE_LABELS, snapshot.lifePalaceIndex)).toEqual(
        snapshot.palaces.map((palace) => palace.name),
      );
    }
  });

  test("When the anchor or the label set is out of range, Then it throws", () => {
    expect(() => palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS, 12)).toThrow(RangeError);
    expect(() => palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS, 1.5)).toThrow(RangeError);
    expect(() => palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS.slice(0, 11), 0)).toThrow(RangeError);
  });
});

describe("ziweiBoardView — Given a natal chart", () => {
  test("When the board view is built, Then it carries only the snapshot's facts in ring order", () => {
    const snapshot = chartAt(2010, 7, 1, 12);
    const view = ziweiBoardView(snapshot);
    expect(view.cells.map((cell) => cell.branch)).toEqual([...ZIWEI_BOARD_RING]);
    expect(view.center).toBe(ZIWEI_BOARD_CENTER);
    for (const cell of view.cells) {
      const palace = snapshot.palaces[cell.branchIndex]!;
      expect(cell).toEqual({
        branchIndex: palace.branchIndex,
        branch: palace.branch,
        stem: palace.stem,
        position: ZIWEI_BOARD_GRID[palace.branch],
        palaceName: palace.name,
        isLifePalace: palace.branchIndex === snapshot.lifePalaceIndex,
        isBodyPalace: palace.isBodyPalace,
        isLaiyinPalace: palace.branchIndex === snapshot.laiyinPalaceIndex,
        majorPeriodAges: { startAge: palace.majorPeriod.startAge, endAge: palace.majorPeriod.endAge },
      });
    }
    expect(view.cells.filter((cell) => cell.isLifePalace)).toHaveLength(1);
    expect(Object.isFrozen(view.cells)).toBe(true);
  });

  test("When the input breaks the snapshot contract, Then it throws instead of guessing", () => {
    const snapshot = chartAt(2010, 7, 1, 12);
    expect(() => ziweiBoardView({ ...snapshot, palaces: snapshot.palaces.slice(0, 11) })).toThrow();
  });
});
