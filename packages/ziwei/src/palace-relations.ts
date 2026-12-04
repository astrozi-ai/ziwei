import { z } from "zod";
import { ZiweiChartError } from "./chart.ts";
import { ziweiChartSnapshotSchema, type ZiweiChartSnapshot } from "./snapshot.ts";

/**
 * 宫位之间的确定性关系：三方四正、夹宫、空宫借对宫主星。只出结构事实，不判断吉凶，
 * 也不挑哪些星高亮、怎么连线（那是渲染层的事）。出处见 `ZIWEI_TABLE_SOURCES.palaceNetwork`、`emptyPalaceBorrowing`。
 *
 * 宫位按地支下标记（0=子 … 11=亥）。十二宫从命宫起逆排，所以以某宫为本宫时：
 * 财帛位在它逆数第五宫（下标 +8），官禄位在逆数第九宫（+4），迁移位是对宫（+6），夹宫是左右两邻（-1、+1）。
 */
const palaceIndexSchema = z.number().int().min(0).max(11);

export const ziweiPalaceNetworkSchema = z
  .object({
    /** 本宫。 */
    palaceIndex: palaceIndexSchema,
    /** 三合中的财帛位（本宫 +8）。 */
    wealthPalaceIndex: palaceIndexSchema,
    /** 三合中的官禄位（本宫 +4）。 */
    careerPalaceIndex: palaceIndexSchema,
    /** 对宫，即迁移位（本宫 +6）。 */
    oppositePalaceIndex: palaceIndexSchema,
    /** 三方：本宫、财帛位、官禄位。 */
    trinePalaceIndexes: z.tuple([palaceIndexSchema, palaceIndexSchema, palaceIndexSchema]),
    /** 三方四正：三方加对宫。 */
    squarePalaceIndexes: z.tuple([palaceIndexSchema, palaceIndexSchema, palaceIndexSchema, palaceIndexSchema]),
    /** 夹宫：前一宫（-1）与后一宫（+1）。 */
    flankingPalaceIndexes: z.tuple([palaceIndexSchema, palaceIndexSchema]),
  })
  .strict();

export type ZiweiPalaceNetwork = z.infer<typeof ziweiPalaceNetworkSchema>;

const WEALTH_OFFSET = 8;
const CAREER_OFFSET = 4;
const OPPOSITE_OFFSET = 6;

const shift = (palaceIndex: number, offset: number) => (palaceIndex + offset + 12) % 12;

/** 以 `palaceIndex` 为本宫的三方四正与夹宫。纯函数，不需要盘。 */
export function ziweiPalaceNetwork(palaceIndex: number): ZiweiPalaceNetwork {
  if (!Number.isInteger(palaceIndex) || palaceIndex < 0 || palaceIndex > 11) {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "宫位须为 0..11 的地支下标", { palaceIndex });
  }
  const wealth = shift(palaceIndex, WEALTH_OFFSET);
  const career = shift(palaceIndex, CAREER_OFFSET);
  const opposite = shift(palaceIndex, OPPOSITE_OFFSET);
  return {
    palaceIndex,
    wealthPalaceIndex: wealth,
    careerPalaceIndex: career,
    oppositePalaceIndex: opposite,
    trinePalaceIndexes: [palaceIndex, wealth, career],
    squarePalaceIndexes: [palaceIndex, wealth, career, opposite],
    flankingPalaceIndexes: [shift(palaceIndex, -1), shift(palaceIndex, 1)],
  };
}

export const ziweiEmptyPalaceBorrowingSchema = z
  .array(
    z
      .object({
        /** 没有主星的宫。 */
        palaceIndex: palaceIndexSchema,
        /** 借星来源：对宫。 */
        borrowedFromPalaceIndex: palaceIndexSchema,
        /** 借来的对宫主星名，按对宫 `mainStars` 的顺序；只借主星，不借辅星。 */
        borrowedMainStars: z.array(z.string().min(1)).min(1),
      })
      .strict(),
  )
  .refine((items) => items.every((item, i) => i === 0 || items[i - 1]!.palaceIndex < item.palaceIndex), "按子起排");

export type ZiweiEmptyPalaceBorrowing = z.infer<typeof ziweiEmptyPalaceBorrowingSchema>;

/**
 * 某张盘的空宫借星：本宫没有主星时借对宫主星。按子起列出每个借到星的空宫；对宫也没有主星的空宫没有可借的星，不列。
 * 纯函数，读快照、不改快照。
 */
export function calculateZiweiEmptyPalaceBorrowing(chart: ZiweiChartSnapshot): ZiweiEmptyPalaceBorrowing {
  const parsed = ziweiChartSnapshotSchema.safeParse(chart);
  if (!parsed.success) {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "chart 不合快照契约", { issues: parsed.error.issues });
  }
  const { palaces } = parsed.data;
  const borrowing = palaces
    .filter((palace) => palace.mainStars.length === 0)
    .map((palace) => {
      const from = shift(palace.branchIndex, OPPOSITE_OFFSET);
      return { palaceIndex: palace.branchIndex, borrowedFromPalaceIndex: from, borrowedMainStars: palaces[from]!.mainStars.map((s) => s.name) };
    })
    .filter((item) => item.borrowedMainStars.length > 0);
  return ziweiEmptyPalaceBorrowingSchema.parse(borrowing);
}
