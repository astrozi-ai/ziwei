import { BRANCHES, STEMS, type BranchName, type StemName } from "@iching/core";
import {
  calculateAuxiliaryStarPositions,
  calculateMaleficStarPositions,
  calculateRomanceStarPositions,
} from "./calculations/star-placements.ts";

/**
 * 运曜：按大限宫或流年的干支再安一次的十颗星，前缀「大」或「年」，如大昌、年羊。只给落宫，不给亮度与解读。
 *
 * 禄存、擎羊、陀罗、天魁、天钺按干，天马、红鸾按支，天喜在红鸾对宫：这八颗直接调用生年安星的同一组函数
 * （`calculations/star-placements.ts`），把运限干支当作年干支传进去，所以与生年辅星永远同表，不另抄一份。
 * 文昌、文曲生年按时辰安，运限改按天干安，是这里唯一一张自有的表（`SUPPORT_CHANG_QU_BY_STEM`）。
 * 出处见 `ZIWEI_TABLE_SOURCES.supportStars`（八颗同生年表）与 `supportChangQu`（运限昌曲，流曲仅中州派用，contested）。
 */

export const ZIWEI_SUPPORT_STARS = ["擎羊", "陀罗", "禄存", "红鸾", "天喜", "文昌", "文曲", "天魁", "天钺", "天马"] as const;
export type ZiweiSupportStar = (typeof ZIWEI_SUPPORT_STARS)[number];

/** 「大」= 大限运曜，「年」= 流年运曜。 */
export type ZiweiSupportStarPrefix = "大" | "年";

const LABEL_SUFFIX: Readonly<Record<ZiweiSupportStar, string>> = Object.freeze({
  擎羊: "羊",
  陀罗: "陀",
  禄存: "禄",
  红鸾: "鸾",
  天喜: "喜",
  文昌: "昌",
  文曲: "曲",
  天魁: "魁",
  天钺: "钺",
  天马: "马",
});

/** 运限文昌、文曲按天干：[文昌, 文曲]。出处见 `ZIWEI_TABLE_SOURCES.supportChangQu`。 */
const SUPPORT_CHANG_QU_BY_STEM: Readonly<Record<StemName, readonly [BranchName, BranchName]>> = Object.freeze({
  甲: ["巳", "酉"],
  乙: ["午", "申"],
  丙: ["申", "午"],
  丁: ["酉", "巳"],
  戊: ["申", "午"],
  己: ["酉", "巳"],
  庚: ["亥", "卯"],
  辛: ["子", "寅"],
  壬: ["寅", "子"],
  癸: ["卯", "亥"],
});

export type ZiweiSupportStarLanding = { name: string; star: ZiweiSupportStar; palaceIndex: number };

function only(positions: Map<string, number[]>, star: string): number {
  const at = positions.get(star);
  if (at?.length !== 1) throw new Error(`运曜 ${star} 应恰有一个落宫`);
  return at[0]!;
}

/**
 * 某一组运限干支的十颗运曜，按擎羊、陀罗、禄存、红鸾、天喜、文昌、文曲、天魁、天钺、天马排。
 * 干支须是本包的天干、地支字面；不合法时抛错，不猜。
 */
export function supportStarLandings(prefix: ZiweiSupportStarPrefix, stem: string, branch: string): ZiweiSupportStarLanding[] {
  if (!(STEMS as readonly string[]).includes(stem)) throw new Error(`运曜天干不合法：${stem}`);
  if (!(BRANCHES as readonly string[]).includes(branch)) throw new Error(`运曜地支不合法：${branch}`);
  // 生年函数里读月份、时辰的星（左辅右弼、昌曲、火铃空劫刑姚）这里不取，月、时随便给一个合法值。
  const auxiliary = calculateAuxiliaryStarPositions(1, 1, 0, stem, branch);
  const malefic = calculateMaleficStarPositions(1, 0, stem, branch);
  const romance = calculateRomanceStarPositions(branch, 1);
  const [chang, qu] = SUPPORT_CHANG_QU_BY_STEM[stem as StemName];
  const palaceOf: Record<ZiweiSupportStar, number> = {
    擎羊: only(malefic, "擎羊"),
    陀罗: only(malefic, "陀罗"),
    禄存: only(auxiliary, "禄存"),
    红鸾: only(romance, "红鸾"),
    天喜: only(romance, "天喜"),
    文昌: BRANCHES.indexOf(chang),
    文曲: BRANCHES.indexOf(qu),
    天魁: only(auxiliary, "天魁"),
    天钺: only(auxiliary, "天钺"),
    天马: only(auxiliary, "天马"),
  };
  return ZIWEI_SUPPORT_STARS.map((star) => ({ name: `${prefix}${LABEL_SUFFIX[star]}`, star, palaceIndex: palaceOf[star] }));
}
