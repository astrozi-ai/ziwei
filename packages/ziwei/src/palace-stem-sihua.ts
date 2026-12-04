import { z } from "zod";
import { sihuaLandings, ZiweiChartError } from "./chart.ts";
import { branchSchema, sihuaLandingsSchema, stemSchema, ziweiChartSnapshotSchema, type ZiweiChartSnapshot } from "./snapshot.ts";

/**
 * 宫干飞化：十二宫各自宫干的禄权科忌落本命盘哪一宫。四化表取盘上声明的 `sihuaTable`，与生年四化同表。
 * 只出落宫事实，不判断「飞入、冲、忌转忌」，那些交给解读层。出处见 `ZIWEI_TABLE_SOURCES.palaceStemSihua`。
 */
export const ziweiPalaceStemSihuaSchema = z
  .array(
    z
      .object({
        /** 飞出的宫（宫干所在宫），0=子 … 11=亥。 */
        palaceIndex: z.number().int().min(0).max(11),
        branch: branchSchema,
        stem: stemSchema,
        /** 该宫宫干的禄权科忌各落本命盘哪一宫。 */
        sihua: sihuaLandingsSchema,
      })
      .strict(),
  )
  .length(12)
  .refine((items) => items.every((item, index) => item.palaceIndex === index), "按子起十二宫排");

export type ZiweiPalaceStemSihua = z.infer<typeof ziweiPalaceStemSihuaSchema>;

/** 本命盘上主星、辅星所在宫，四化落宫都按它查。 */
export function starPalaceOf(snapshot: ZiweiChartSnapshot): Map<string, number> {
  const starPalace = new Map<string, number>();
  for (const palace of snapshot.palaces) {
    for (const star of [...palace.mainStars, ...palace.auxiliaryStars]) starPalace.set(star.name, palace.branchIndex);
  }
  return starPalace;
}

/**
 * 某张盘十二宫的宫干飞化，按子起排 12 项；要某一宫就取 `[palaceIndex]`。纯函数，读快照、不改快照，
 * 快照哈希与公开 golden 不受影响。
 */
export function calculateZiweiPalaceStemSihua(chart: ZiweiChartSnapshot): ZiweiPalaceStemSihua {
  const parsed = ziweiChartSnapshotSchema.safeParse(chart);
  if (!parsed.success) {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "chart 不合快照契约", { issues: parsed.error.issues });
  }
  const snapshot = parsed.data;
  const starPalace = starPalaceOf(snapshot);
  return ziweiPalaceStemSihuaSchema.parse(
    snapshot.palaces.map((palace) => ({
      palaceIndex: palace.branchIndex,
      branch: palace.branch,
      stem: palace.stem,
      sihua: sihuaLandings(palace.stem, starPalace, snapshot.conventions.sihuaTable),
    })),
  );
}
