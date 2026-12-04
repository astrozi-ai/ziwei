/**
 * 紫微斗数命主身主计算模块
 * Life & Body Masters Module for ZiWei DouShu
 *
 * @description
 * 提供命主、身主的计算功能
 * Provides calculation functions for life master and body master
 *
 * @module Masters
 * @version 2.0.0
 */

import { BRANCHES, type BranchName } from "@iching/core";
import { BODY_MASTER_STARS, LIFE_MASTER_STARS } from "../constants/master-stars.ts";

/**
 * 命主身主结果接口
 */
export interface Masters {
  lifeMaster: string; // 命主星
  bodyMaster: string; // 身主星
}

/**
 * 计算命主身主
 * Calculate life and body masters
 *
 * @param yearBranch 年支
 * @param lifePalaceBranch 命宫地支（可选，用于更精确的计算）
 * @returns 命主身主对象
 */
export function calculateMasters(
  yearBranch: string | BranchName,
  lifePalaceBranch?: string | BranchName
): Masters {
  const yearBranchIndex = BRANCHES.indexOf(yearBranch as BranchName);
  const lifeBranchIndex = lifePalaceBranch
    ? BRANCHES.indexOf(lifePalaceBranch as BranchName)
    : -1;

  // 约定：命主用命宫地支索引，身主用出生年支索引（参见 calculations.ts.backup 的实现说明）
  const lifeMasterIndex = lifeBranchIndex >= 0 ? lifeBranchIndex : yearBranchIndex;
  return {
    lifeMaster: (LIFE_MASTER_STARS[lifeMasterIndex] ||
      LIFE_MASTER_STARS[yearBranchIndex] ||
      "贪狼") as string,
    bodyMaster: (BODY_MASTER_STARS[yearBranchIndex] || "火星") as string,
  };
}
