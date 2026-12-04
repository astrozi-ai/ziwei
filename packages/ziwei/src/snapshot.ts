import { z } from "zod";
import { ziweiResolvedConventionsSchema } from "./conventions.ts";
import { ZIWEI_SUPPORT_STARS } from "./support-stars.ts";

/**
 * 紫微排盘快照（schemaVersion 1）：只有确定性的盘面事实，不含格局判断、吉凶或任何解读文字。
 *
 * 下标约定：宫位与地支下标一律从子起，0=子 … 11=亥；`palaces` 按这个顺序排 12 项。
 */

const branchIndexSchema = z.number().int().min(0).max(11);
/** 天干、地支的 zod 枚举。值与 @iching/core 的 STEMS、BRANCHES 同序，由 snapshot.test 核对。 */
export const stemSchema = z.enum(["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]);
export const branchSchema = z.enum(["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]);
const palaceNameSchema = z.enum([
  "命宫",
  "兄弟",
  "夫妻",
  "子女",
  "财帛",
  "疾厄",
  "迁移",
  "交友",
  "官禄",
  "田宅",
  "福德",
  "父母",
]);
const brightnessSchema = z.enum(["庙", "旺", "得", "利", "平", "不", "陷"]);
const sihuaSchema = z.enum(["禄", "权", "科", "忌"]);

export const wallClockSchema = z
  .object({
    year: z.number().int(),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
    hour: z.number().int().min(0).max(23),
    minute: z.number().int().min(0).max(59),
    second: z.number().int().min(0).max(59),
  })
  .strict();

export type WallClock = z.infer<typeof wallClockSchema>;

const selfSihuaSchema = z
  .object({
    /** `outward` 离心自化（本宫宫干所化），`inward` 向心自化（对宫宫干所化）。 */
    direction: z.enum(["outward", "inward"]),
    sihua: sihuaSchema,
  })
  .strict();

/** 主星：亮度必有；生年四化、自化在主星和辅星上计算。 */
const ratedStarSchema = z
  .object({
    name: z.string().min(1),
    brightness: brightnessSchema,
    birthSihua: sihuaSchema.nullable(),
    selfSihua: z.array(selfSihuaSchema),
  })
  .strict();

/** 辅星：所选亮度表没有这颗星时亮度给 `null`（iztro 表不含左辅右弼、魁钺、禄存、天马），不伪造。 */
const auxiliaryStarSchema = ratedStarSchema.extend({ brightness: brightnessSchema.nullable() }).strict();

/** 杂曜：亮度表只覆盖其中一部分，没有表的星曜给 `null`，不伪造“平”。 */
const minorStarSchema = z
  .object({
    name: z.string().min(1),
    series: z.enum(["malefic", "romance", "adjective", "lifecycle", "boshi", "suiqian", "jiangqian"]),
    brightness: brightnessSchema.nullable(),
  })
  .strict();

const sihuaLandingSchema = z
  .object({ sihua: sihuaSchema, star: z.string().min(1), palaceIndex: branchIndexSchema })
  .strict();

/** 一个天干的四化，按禄、权、科、忌排 4 项。 */
export const sihuaLandingsSchema = z
  .tuple([sihuaLandingSchema, sihuaLandingSchema, sihuaLandingSchema, sihuaLandingSchema])
  .refine((items) => items.map((item) => item.sihua).join("") === "禄权科忌", "四化按禄、权、科、忌排");

const supportStarLandingSchema = z
  .object({
    /** 带前缀的名字：「大」+ 简称（大昌、大羊……）或「年」+ 简称。 */
    name: z.string().min(1),
    star: z.enum(ZIWEI_SUPPORT_STARS),
    palaceIndex: branchIndexSchema,
  })
  .strict();

/** 一组运限干支的十颗运曜，按 `ZIWEI_SUPPORT_STARS` 的次序排（擎羊、陀罗、禄存、红鸾、天喜、文昌、文曲、天魁、天钺、天马）。 */
export const supportStarLandingsSchema = z
  .array(supportStarLandingSchema)
  .refine(
    (items) => items.map((item) => item.star).join() === ZIWEI_SUPPORT_STARS.join(),
    "运曜按擎羊、陀罗、禄存、红鸾、天喜、文昌、文曲、天魁、天钺、天马排",
  );

const majorPeriodSchema = z
  .object({
    /** 第几步大限，1 起。 */
    period: z.number().int().min(1).max(12),
    /** 虚岁。 */
    startAge: z.number().int(),
    endAge: z.number().int(),
    /**
     * 公历年：生年干支年（`lunar.year`）+ 虚岁 - 1，与流年虚岁同一套年份。AstroZi 用出生公历年，年界前出生的人
     * 会晚一年，本包不复刻。
     */
    startYear: z.number().int(),
    endYear: z.number().int(),
    /** 大限四化：大限宫干的禄权科忌各落本命盘哪一宫。 */
    sihua: sihuaLandingsSchema,
    /** 大限运曜：以大限宫的宫干、地支安的十颗「大」字星。 */
    supportStars: supportStarLandingsSchema,
  })
  .strict();

const palaceSchema = z
  .object({
    branchIndex: branchIndexSchema,
    branch: branchSchema,
    stem: stemSchema,
    name: palaceNameSchema,
    isBodyPalace: z.boolean(),
    mainStars: z.array(ratedStarSchema),
    auxiliaryStars: z.array(auxiliaryStarSchema),
    minorStars: z.array(minorStarSchema),
    majorPeriod: majorPeriodSchema,
    /** 小限落在本宫的虚岁（1..120）。 */
    minorPeriodAges: z.array(z.number().int().min(1).max(120)),
    /** 流年太岁落在本宫的虚岁（1..120）。 */
    yearlyAges: z.array(z.number().int().min(1).max(120)),
  })
  .strict();

export const ziweiChartSnapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    conventions: ziweiResolvedConventionsSchema,
    gender: z.enum(["male", "female"]),
    /** 宿主交来的钟，原样回显。 */
    clocks: z
      .object({
        /** 读农历日与时辰的钟：出生地标准时间或真太阳时（由宿主的真太阳时口径决定）。 */
        local: wallClockSchema,
      })
      .strict(),
    lunar: z
      .object({
        /** 生年干支年开始的公历年（甲辰年为 2024），按春节换年定；流年虚岁由它推。 */
        year: z.number().int(),
        yearStem: stemSchema,
        yearBranch: branchSchema,
        month: z.number().int().min(1).max(12),
        isLeapMonth: z.boolean(),
        day: z.number().int().min(1).max(30),
        /** 按闰月口径换算后安星实际读的月份。 */
        placementMonth: z.number().int().min(1).max(12),
        hourBranch: branchSchema,
      })
      .strict(),
    lifePalaceIndex: branchIndexSchema,
    bodyPalaceIndex: branchIndexSchema,
    bureau: z
      .object({
        name: z.enum(["水二局", "木三局", "金四局", "土五局", "火六局"]),
        element: z.enum(["水", "木", "金", "土", "火"]),
        number: z.number().int().min(2).max(6),
      })
      .strict(),
    /**
     * 主星排布由紫微所在宫与命宫两项决定，只有 12×12=144 种；`id = ziweiIndex × 12 + lifePalaceIndex`。
     */
    mainStarLayout: z
      .object({
        ziweiIndex: branchIndexSchema,
        lifePalaceIndex: branchIndexSchema,
        id: z.number().int().min(0).max(143),
      })
      .strict(),
    birthYearSihua: z
      .object({ stem: stemSchema, lu: z.string(), quan: z.string(), ke: z.string(), ji: z.string() })
      .strict(),
    lifeMaster: z.string().min(1),
    bodyMaster: z.string().min(1),
    /** 来因宫：宫干与生年天干相同的宫。 */
    laiyinPalaceIndex: branchIndexSchema,
    /**
     * 子年斗君：从子宫起正月，逆数到安星月份（闰月按 `leapMonthRule`），再从该宫起子时顺数到生时。
     * 即太岁在子那一年的流年斗君；某一年的流年斗君见 `calculateZiweiYearlyFortune` 的 `douJunPalaceIndex`。
     */
    ziYearDouJunIndex: branchIndexSchema,
    majorPeriodDirection: z.enum(["clockwise", "counterclockwise"]),
    palaces: z.array(palaceSchema).length(12),
  })
  .strict();

export type ZiweiChartSnapshot = z.infer<typeof ziweiChartSnapshotSchema>;
export type ZiweiPalace = ZiweiChartSnapshot["palaces"][number];
