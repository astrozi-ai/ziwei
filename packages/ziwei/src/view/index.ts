/**
 * @iching/ziwei/view：紫微十二宫盘面的纯数据视图。只有排布和标签，没有颜色、像素、文案或解读。
 *
 * 需求来自 AstroZi 现有两处盘面渲染（webapp `components/chart/ziwei/*`、mobile `components/ziwei/chart/*`），
 * 两边各抄了一份宫格坐标、环序和大限/流年/小限宫名表，这里收成一份，渲染层只读不再自定义。
 */
import { BRANCHES, type BranchName, type StemName } from "@iching/core";
import { PALACE_NAMES } from "../constants/basic-elements.ts";
import { ziweiChartSnapshotSchema, type ZiweiChartSnapshot } from "../snapshot.ts";

/** 宫格所在的盘边：上排、下排，或左右两列；中间 2×2 留给盘心。 */
export type ZiweiBoardSide = "top" | "bottom" | "left" | "right";

export type ZiweiBoardCellPosition = { readonly row: number; readonly col: number; readonly side: ZiweiBoardSide };

function at(row: number, col: number, side: ZiweiBoardSide): ZiweiBoardCellPosition {
  return Object.freeze({ row, col, side });
}

/**
 * 4×4 盘面上各地支宫的格子（0 起，row 从上往下，col 从左往右）：巳午未申在上排，寅丑子亥在下排，
 * 辰卯在左列，酉戌在右列。
 */
export const ZIWEI_BOARD_GRID: Readonly<Record<BranchName, ZiweiBoardCellPosition>> = Object.freeze({
  巳: at(0, 0, "top"),
  午: at(0, 1, "top"),
  未: at(0, 2, "top"),
  申: at(0, 3, "top"),
  辰: at(1, 0, "left"),
  酉: at(1, 3, "right"),
  卯: at(2, 0, "left"),
  戌: at(2, 3, "right"),
  寅: at(3, 0, "bottom"),
  丑: at(3, 1, "bottom"),
  子: at(3, 2, "bottom"),
  亥: at(3, 3, "bottom"),
});

/** 盘心：占第 1、2 行与第 1、2 列。 */
export const ZIWEI_BOARD_CENTER = Object.freeze({ row: 1, col: 1, rowSpan: 2, colSpan: 2 });

/** 沿盘边顺时针走一圈的地支序，从左上角巳起；相隔 6 位即对宫。 */
export const ZIWEI_BOARD_RING: readonly BranchName[] = Object.freeze([
  "巳",
  "午",
  "未",
  "申",
  "酉",
  "戌",
  "亥",
  "子",
  "丑",
  "寅",
  "卯",
  "辰",
]);

/** 本命宫名，0 命宫 … 11 父母，从命宫起逆数。 */
export const ZIWEI_NATAL_PALACE_LABELS = PALACE_NAMES;

/** 大限十二宫名，从所行大限宫起逆数。 */
export const ZIWEI_MAJOR_PERIOD_PALACE_LABELS = Object.freeze([
  "大命",
  "大兄",
  "大妻",
  "大子",
  "大财",
  "大疾",
  "大迁",
  "大友",
  "大官",
  "大田",
  "大福",
  "大父",
] as const);

/** 流年十二宫名，从流年命宫（流年地支所在宫）起逆数。 */
export const ZIWEI_YEARLY_PALACE_LABELS = Object.freeze([
  "年命",
  "年兄",
  "年妻",
  "年子",
  "年财",
  "年疾",
  "年迁",
  "年友",
  "年官",
  "年田",
  "年福",
  "年父",
] as const);

/** 小限十二宫名，从当年小限宫起逆数。 */
export const ZIWEI_MINOR_PERIOD_PALACE_LABELS = Object.freeze([
  "小限",
  "小兄",
  "小妻",
  "小子",
  "小财",
  "小疾",
  "小迁",
  "小友",
  "小官",
  "小田",
  "小福",
  "小父",
] as const);

/**
 * 流月标签：正月 … 十月、冬月、腊月（第 11、12 月按 AstroZi 现行写法，author_guidance: AstroZi, 2026-12-04）。锚宫是流年财帛宫（正月所在宫），用 {@link palaceLabelsFrom} 排到十二宫上即按地支逆排；
 * 锚宫可取 `calculateZiweiMonthlyFortunes(chart, year)[0].palaceIndex`。
 */
export const ZIWEI_MONTHLY_LABELS = Object.freeze([
  "正月",
  "二月",
  "三月",
  "四月",
  "五月",
  "六月",
  "七月",
  "八月",
  "九月",
  "十月",
  "冬月",
  "腊月",
] as const);

/**
 * 把一套十二宫名按锚宫排到十二地支宫上：锚宫得第 0 个名字，其余逆数（与本命宫名同一走法）。
 * 返回按地支下标（0=子 … 11=亥）排的 12 个名字。
 */
export function palaceLabelsFrom<T extends string>(labels: readonly T[], anchorBranchIndex: number): T[] {
  if (labels.length !== 12) throw new RangeError(`宫名表须有 12 项，收到 ${labels.length}`);
  if (!Number.isInteger(anchorBranchIndex) || anchorBranchIndex < 0 || anchorBranchIndex > 11) {
    throw new RangeError(`锚宫下标须为 0..11 的整数，收到 ${anchorBranchIndex}`);
  }
  return BRANCHES.map((_, branchIndex) => labels[(anchorBranchIndex - branchIndex + 12) % 12]!);
}

export type ZiweiBoardCell = {
  readonly branchIndex: number;
  readonly branch: BranchName;
  readonly stem: StemName;
  readonly position: ZiweiBoardCellPosition;
  readonly palaceName: (typeof PALACE_NAMES)[number];
  readonly isLifePalace: boolean;
  readonly isBodyPalace: boolean;
  readonly isLaiyinPalace: boolean;
  /** 本宫大限的虚岁区间，如 3–12。 */
  readonly majorPeriodAges: { readonly startAge: number; readonly endAge: number };
};

export type ZiweiBoardView = {
  /** 按 {@link ZIWEI_BOARD_RING} 顺时针排的 12 格。 */
  readonly cells: readonly ZiweiBoardCell[];
  readonly center: typeof ZIWEI_BOARD_CENTER;
};

/** 由排盘快照得到盘面格子。纯函数，只搬快照里的事实，不新增判断；快照不合契约时抛错。 */
export function ziweiBoardView(chart: ZiweiChartSnapshot): ZiweiBoardView {
  const snapshot = ziweiChartSnapshotSchema.parse(chart);
  const cells = ZIWEI_BOARD_RING.map((branch) => {
    const branchIndex = BRANCHES.indexOf(branch);
    const palace = snapshot.palaces[branchIndex]!;
    return Object.freeze({
      branchIndex,
      branch,
      stem: palace.stem,
      position: ZIWEI_BOARD_GRID[branch],
      palaceName: palace.name,
      isLifePalace: branchIndex === snapshot.lifePalaceIndex,
      isBodyPalace: palace.isBodyPalace,
      isLaiyinPalace: branchIndex === snapshot.laiyinPalaceIndex,
      majorPeriodAges: Object.freeze({ startAge: palace.majorPeriod.startAge, endAge: palace.majorPeriod.endAge }),
    });
  });
  return Object.freeze({ cells: Object.freeze(cells), center: ZIWEI_BOARD_CENTER });
}
