/**
 * 紫微斗数宫名。天干地支由 @iching/core 提供（STEMS、BRANCHES、StemName、BranchName）。
 */

/** 本命十二宫名，下标为从命宫起逆数的相对位置：0 命宫、1 兄弟 … 11 父母。 */
export const PALACE_NAMES = [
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
] as const;

export type PalaceName = (typeof PALACE_NAMES)[number];
