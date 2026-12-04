import { BRANCHES } from "@iching/core";
import { yearGanZhiOf } from "@iching/core/calendar";
import { z } from "zod";
import { sihuaLandings, ZiweiChartError } from "./chart.ts";
import {
  branchSchema,
  sihuaLandingsSchema,
  stemSchema,
  supportStarLandingsSchema,
  ziweiChartSnapshotSchema,
  type ZiweiChartSnapshot,
} from "./snapshot.ts";
import { supportStarLandings } from "./support-stars.ts";

/**
 * 流年的确定性事实：流年干支、虚岁、流年命宫（太岁宫）、当年所行小限与大限、流年四化落宫、流年运曜落宫。
 * 不含吉凶、不判断四化引动了什么，那些交给解读层。
 */
export const ziweiYearlyFortuneSchema = z
  .object({
    /** 流年：干支年开始的公历年（2026 即丙午年）。 */
    year: z.number().int(),
    stem: stemSchema,
    branch: branchSchema,
    /** 虚岁，1..120；由生年 `lunar.year` 推，与 `yearlyAges`、`minorPeriodAges` 同一套岁数。 */
    age: z.number().int().min(1).max(120),
    /** 流年命宫：流年地支所在宫。 */
    palaceIndex: z.number().int().min(0).max(11),
    minorPeriodPalaceIndex: z.number().int().min(0).max(11),
    /** 当年所行大限的宫；虚岁小于第一步大限起限岁数（童限）时为 null。 */
    majorPeriodPalaceIndex: z.number().int().min(0).max(11).nullable(),
    /**
     * 流年斗君：从流年太岁宫起正月，逆数到生月，再从该宫起子时顺数到生时，即子年斗君顺移流年地支序。
     * 也是这一年流月正月所在的宫。
     */
    douJunPalaceIndex: z.number().int().min(0).max(11),
    /** 流年天干的禄权科忌各落本命盘哪一宫（四化表取盘上声明的 `sihuaTable`）。 */
    sihua: sihuaLandingsSchema,
    /** 流年运曜：以流年干支安的十颗「年」字星。当年大限的「大」字星见所行大限宫的 `majorPeriod.supportStars`。 */
    supportStars: supportStarLandingsSchema,
  })
  .strict();

export type ZiweiYearlyFortune = z.infer<typeof ziweiYearlyFortuneSchema>;

/** 某一年的流年事实。纯函数；年份落在虚岁 1..120 之外时拒绝，不外推。 */
export function calculateZiweiYearlyFortune(chart: ZiweiChartSnapshot, year: number): ZiweiYearlyFortune {
  const parsed = ziweiChartSnapshotSchema.safeParse(chart);
  if (!parsed.success) {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "chart 不合快照契约", { issues: parsed.error.issues });
  }
  const snapshot = parsed.data;
  if (!Number.isInteger(year)) throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "流年必须是整数年份", { year });
  const age = year - snapshot.lunar.year + 1;
  if (age < 1 || age > 120) {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "流年须在虚岁 1..120 之内", { year, birthYear: snapshot.lunar.year, age });
  }

  const { stem, branch } = yearGanZhiOf(year);
  const palaceIndex = BRANCHES.indexOf(branch);
  const minorPeriodPalaceIndex = snapshot.palaces.findIndex((p) => p.minorPeriodAges.includes(age));
  const major = snapshot.palaces.find((p) => p.majorPeriod.startAge <= age && age <= p.majorPeriod.endAge);

  const starPalace = new Map<string, number>();
  for (const palace of snapshot.palaces) {
    for (const star of [...palace.mainStars, ...palace.auxiliaryStars]) starPalace.set(star.name, palace.branchIndex);
  }

  return ziweiYearlyFortuneSchema.parse({
    year,
    stem,
    branch,
    age,
    palaceIndex,
    minorPeriodPalaceIndex,
    majorPeriodPalaceIndex: major?.branchIndex ?? null,
    douJunPalaceIndex: (snapshot.ziYearDouJunIndex + palaceIndex) % 12,
    sihua: sihuaLandings(stem, starPalace, snapshot.conventions.sihuaTable),
    supportStars: supportStarLandings("年", stem, branch),
  });
}
