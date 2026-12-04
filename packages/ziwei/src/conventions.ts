import { dayBoundaryRuleSchema } from "@iching/core";
import { z } from "zod";
import { ZIWEI_BRIGHTNESS_TABLE_NAMES } from "./tables.ts";

/**
 * 紫微排盘口径。晚子时与闰月由调用方声明，本包不给默认值；年界、四化表、亮度表可省，缺省值见下方三个
 * `DEFAULT_*` 常量。
 * 没有实现的口径由宿主拒绝，不会换成另一种口径算。
 *
 * 时区、夏令时、真太阳时与农历换算不在这里：宿主先用 `@iching/bazi` 的同一条时间解析路径得到两只钟
 * （见 `ZiweiChartInput`），本包只读钟面。
 */

/**
 * 年干支在哪里换年。只有 `lunar-new-year`：正月初一换年。紫微按农历定盘，生年干支、五虎遁宫干、小限、
 * 大限公历年都从这个年份来。立春换年（八字年柱的分界）不实现。
 */
export const ziweiYearBoundarySchema = z.enum(["lunar-new-year"]);

/**
 * 年界缺省值：春节（也是唯一的年界）。
 *
 * author_guidance: AstroZi, 2026-12-02
 */
export const DEFAULT_ZIWEI_YEAR_BOUNDARY = "lunar-new-year" as const satisfies z.infer<typeof ziweiYearBoundarySchema>;

/**
 * 闰月怎么安星（命宫、身宫、左辅右弼、天刑天姚、月系杂曜都读同一个月份）：
 * - `as-current-month`：闰月按本月
 * - `split-at-day-15`：十五日及以前按本月，十六日起按下月
 * - `as-next-month`：整月按下月
 *
 * 月序数落盘本身会产生重盘（不同出生时刻排出同一张盘），三种口径只是决定闰月归哪一个月。
 */
export const ziweiLeapMonthRuleSchema = z.enum(["as-current-month", "split-at-day-15", "as-next-month"]);

/**
 * 十干四化表（戊、庚、壬三干有异说，见 `tables.ts#ZIWEI_SIHUA_TABLES`）。生年四化、自化、大限四化、流年四化
 * 都查同一张表。
 */
export const ziweiSihuaTableSchema = z.enum(["quanji", "quanshu", "zhongzhou-wangtingzhi", "beipai-heluo"]);

/** 星曜亮度表（见 `tables.ts#ZIWEI_BRIGHTNESS_TABLE_NAMES`）。 */
export const ziweiBrightnessTableSchema = z.enum(ZIWEI_BRIGHTNESS_TABLE_NAMES);

/**
 * 四化表缺省值：全集版（与 iztro、钦天门、多数飞星派一致）。
 *
 * author_guidance: AstroZi, 2026-12-02
 */
export const DEFAULT_ZIWEI_SIHUA_TABLE = "quanji" as const satisfies z.infer<typeof ziweiSihuaTableSchema>;

/**
 * 亮度表缺省值：iztro 的七级表。
 *
 * author_guidance: AstroZi, 2026-12-02
 */
export const DEFAULT_ZIWEI_BRIGHTNESS_TABLE = "iztro" as const satisfies z.infer<typeof ziweiBrightnessTableSchema>;

const conventionFields = {
  /**
   * 晚子时（23:00–24:00）读当日还是次日的农历日。紫微只读时辰地支、不读时干，所以 `midnight-00`（子正换日）
   * 与 `late-zi-same-day` 排出的盘相同：两者都把 23 点读成当日子时；快照回显调用方声明的那一个。
   */
  dayBoundaryRule: dayBoundaryRuleSchema,
  yearBoundary: ziweiYearBoundarySchema,
  leapMonthRule: ziweiLeapMonthRuleSchema,
  sihuaTable: ziweiSihuaTableSchema,
  brightnessTable: ziweiBrightnessTableSchema,
};

/** 排盘输入的口径：`yearBoundary`、`sihuaTable`、`brightnessTable` 可省，省略时取对应的 `DEFAULT_*`。 */
export const ziweiChartConventionsSchema = z
  .object({
    ...conventionFields,
    yearBoundary: ziweiYearBoundarySchema.default(DEFAULT_ZIWEI_YEAR_BOUNDARY),
    sihuaTable: ziweiSihuaTableSchema.default(DEFAULT_ZIWEI_SIHUA_TABLE),
    brightnessTable: ziweiBrightnessTableSchema.default(DEFAULT_ZIWEI_BRIGHTNESS_TABLE),
  })
  .strict();

/** 快照里回显的口径：全部已落定，每项必填。 */
export const ziweiResolvedConventionsSchema = z.object(conventionFields).strict();

export type ZiweiYearBoundary = z.infer<typeof ziweiYearBoundarySchema>;
export type ZiweiLeapMonthRule = z.infer<typeof ziweiLeapMonthRuleSchema>;
/** 落定后的口径（快照回显、宿主检查都用这个）。 */
export type ZiweiChartConventions = z.infer<typeof ziweiChartConventionsSchema>;
export type ZiweiSihuaTable = z.infer<typeof ziweiSihuaTableSchema>;
export type ZiweiBrightnessTable = z.infer<typeof ziweiBrightnessTableSchema>;
/** 调用方可以传的口径，`yearBoundary`、`sihuaTable`、`brightnessTable` 可省。 */
export type ZiweiChartConventionsInput = z.input<typeof ziweiChartConventionsSchema>;

/**
 * 本包实际实现的口径，宿主只从这里读。
 *
 * - `dayBoundaryRule`：三档都实现。`late-zi-same-day` 是 AstroZi 现行行为（农历日取公历当日）；`zi-hour-23` 让
 *   23 点起读次日农历日，与八字两档同源（`author_guidance: AstroZi, 2026-11-08`：子初是否换日由用户选）；
 *   `midnight-00` 对紫微与 `late-zi-same-day` 同盘（见上）。
 * - `yearBoundary`：只有 `lunar-new-year`，取农历日所在农历年的干支，正月初一换年，晚子时按 `dayBoundaryRule`
 *   先定农历日。
 * - `sihuaTable`、`brightnessTable`：每张预设表都实现（见 `tables.ts`）。
 * - `leapMonthRule`：三档都实现，每种口径对所有星曜一致。AstroZi 现行是混用（主星和辅星按本月，杂曜按十五日
 *   分界），本包不复刻混用。
 */
export const IMPLEMENTED_ZIWEI_CONVENTIONS = Object.freeze({
  dayBoundaryRule: Object.freeze(["zi-hour-23", "midnight-00", "late-zi-same-day"] as const),
  yearBoundary: Object.freeze(ziweiYearBoundarySchema.options),
  leapMonthRule: Object.freeze([
    "as-current-month",
    "split-at-day-15",
    "as-next-month",
  ] as const satisfies readonly ZiweiLeapMonthRule[]),
  sihuaTable: Object.freeze(ziweiSihuaTableSchema.options),
  brightnessTable: Object.freeze(ziweiBrightnessTableSchema.options),
});

export type UnsupportedZiweiConvention = {
  readonly field: keyof typeof IMPLEMENTED_ZIWEI_CONVENTIONS;
  readonly value: string;
  readonly implemented: readonly string[];
};

/** 列出声明了但本包没有实现的口径；空数组表示全部可算。 */
export function unsupportedZiweiConventions(conventions: ZiweiChartConventions): UnsupportedZiweiConvention[] {
  const out: UnsupportedZiweiConvention[] = [];
  for (const field of Object.keys(IMPLEMENTED_ZIWEI_CONVENTIONS) as (keyof typeof IMPLEMENTED_ZIWEI_CONVENTIONS)[]) {
    const implemented: readonly string[] = IMPLEMENTED_ZIWEI_CONVENTIONS[field];
    const value = conventions[field];
    if (!implemented.includes(value)) out.push({ field, value, implemented });
  }
  return out;
}
