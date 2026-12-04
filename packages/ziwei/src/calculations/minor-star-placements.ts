import { BRANCHES, branchYinYang, STEMS, type BranchName, type StemName } from "@iching/core";
import { PALACE_NAMES } from "../constants/basic-elements.ts";

type Gender = "male" | "female";

export interface MinorStarPlacementInput {
  yearStem: string;
  yearBranch: string;
  lunarMonth: number;
  lunarDay: number;
  timeZhiIndex: number;
  gender: Gender;
  lifePalaceIndex: number;
  bodyPalaceIndex: number;
  fiveElementsBureauNumber: number;
  isLeapMonth?: boolean;
}

export type MinorStarSeries =
  | "malefic"
  | "romance"
  | "adjective"
  | "lifecycle"
  | "boshi"
  | "suiqian"
  | "jiangqian";

export interface MinorStarPlacement {
  name: string;
  index: number;
  series: MinorStarSeries;
}

const LONG_LIFE_12 = [
  "长生",
  "沐浴",
  "冠带",
  "临官",
  "帝旺",
  "衰",
  "病",
  "死",
  "墓",
  "绝",
  "胎",
  "养",
] as const;

const BOSHI_12 = [
  "博士",
  "力士",
  "青龙",
  "小耗",
  "将军",
  "奏书",
  "飞廉",
  "喜神",
  "病符",
  "大耗",
  "伏兵",
  "官府",
] as const;

const SUIQIAN_12 = [
  "岁建",
  "晦气",
  "丧门",
  "贯索",
  "官符",
  "小耗",
  "大耗",
  "龙德",
  "白虎",
  "天德",
  "吊客",
  "病符",
] as const;

const JIANGQIAN_12 = [
  "将星",
  "攀鞍",
  "岁驿",
  "息神",
  "华盖",
  "劫煞",
  "灾煞",
  "天煞",
  "指背",
  "咸池",
  "月煞",
  "亡神",
] as const;

export function calculateMinorStarPositions(input: MinorStarPlacementInput): Map<string, number[]> {
  return placementsToPositionMap(calculateMinorStarPlacementEntries(input));
}

export function calculateMinorStarPlacementEntries(input: MinorStarPlacementInput): MinorStarPlacement[] {
  validateInput(input);
  const positions: MinorStarPlacement[] = [];
  addYearlyMinorStars(positions, input);
  addMonthlyMinorStars(positions, input);
  addDailyMinorStars(positions, input);
  addTimelyMinorStars(positions, input);
  addTwelveGodSeries(positions, input);
  return positions;
}

function addYearlyMinorStars(positions: MinorStarPlacement[], input: MinorStarPlacementInput): void {
  const yearIndex = branchIndex(input.yearBranch);
  const stemIndex = stemIndexOf(input.yearStem);
  add(positions, "天才", input.lifePalaceIndex + yearIndex, "adjective");
  add(positions, "天寿", input.bodyPalaceIndex + yearIndex, "adjective");
  addYearStemStars(positions, stemIndex);
  addYearBranchStars(positions, yearIndex, stemIndex);
  addTianshiTianshang(positions, input.lifePalaceIndex);
}

function addYearStemStars(positions: MinorStarPlacement[], stemIndex: number): void {
  addFromTable(positions, "天厨", ["巳", "午", "子", "巳", "午", "申", "寅", "午", "酉", "亥"], stemIndex, "adjective");
  addFromTable(positions, "天官", ["未", "辰", "巳", "寅", "卯", "酉", "亥", "酉", "戌", "午"], stemIndex, "adjective");
  addFromTable(positions, "天福", ["酉", "申", "子", "亥", "卯", "寅", "午", "巳", "午", "巳"], stemIndex, "adjective");
  add(positions, "截路", branchIndex(["申", "午", "辰", "寅", "子"][stemIndex % 5] ?? "子"), "adjective");
  add(positions, "空亡", branchIndex(["酉", "未", "巳", "卯", "丑"][stemIndex % 5] ?? "丑"), "adjective");
}

function addYearBranchStars(
  positions: MinorStarPlacement[],
  yearIndex: number,
  stemIndex: number,
): void {
  add(positions, "破碎", branchIndex(["巳", "丑", "酉"][yearIndex % 3] ?? "巳"), "adjective");
  addFromTable(positions, "蜚廉", ["申", "酉", "戌", "巳", "午", "未", "寅", "卯", "辰", "亥", "子", "丑"], yearIndex, "adjective");
  add(positions, "龙池", branchIndex("辰") + yearIndex, "adjective");
  add(positions, "凤阁", branchIndex("戌") - yearIndex, "adjective");
  add(positions, "天哭", branchIndex("午") - yearIndex, "adjective");
  add(positions, "天虚", branchIndex("午") + yearIndex, "adjective");
  add(positions, "天德", branchIndex("酉") + yearIndex, "adjective");
  add(positions, "月德", branchIndex("巳") + yearIndex, "adjective");
  add(positions, "天空", yearIndex + 1, "adjective");
  add(positions, "旬空", resolveXunkongIndex(yearIndex, stemIndex), "adjective");
  addFromTable(positions, "年解", ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"], yearIndex, "adjective");
  addGuGua(positions, yearIndex);
}

function addMonthlyMinorStars(positions: MinorStarPlacement[], input: MinorStarPlacementInput): void {
  const monthIndex = fixedMonthIndex(input);
  addFromTable(positions, "解神", ["申", "戌", "子", "寅", "辰", "午"], Math.floor(monthIndex / 2), "adjective");
  addFromTable(positions, "阴煞", ["寅", "子", "戌", "申", "午", "辰"], monthIndex % 6, "adjective");
  addFromTable(positions, "天月", ["戌", "巳", "辰", "寅", "未", "卯", "亥", "未", "寅", "午", "戌", "寅"], monthIndex, "adjective");
  addFromTable(positions, "天巫", ["巳", "申", "寅", "亥"], monthIndex % 4, "adjective");
}

function addDailyMinorStars(positions: MinorStarPlacement[], input: MinorStarPlacementInput): void {
  const monthIndex = fixedMonthIndex(input);
  const dayIndex = input.lunarDay - 1;
  const zuoIndex = branchIndex("辰") + monthIndex;
  const youIndex = branchIndex("戌") - monthIndex;
  const changIndex = branchIndex("戌") - input.timeZhiIndex;
  const quIndex = branchIndex("辰") + input.timeZhiIndex;
  add(positions, "三台", zuoIndex + dayIndex, "adjective");
  add(positions, "八座", youIndex - dayIndex, "adjective");
  add(positions, "恩光", changIndex + dayIndex - 1, "adjective");
  add(positions, "天贵", quIndex + dayIndex - 1, "adjective");
}

function addTimelyMinorStars(positions: MinorStarPlacement[], input: MinorStarPlacementInput): void {
  add(positions, "台辅", branchIndex("午") + input.timeZhiIndex, "adjective");
  add(positions, "封诰", branchIndex("寅") + input.timeZhiIndex, "adjective");
}

function addTwelveGodSeries(positions: MinorStarPlacement[], input: MinorStarPlacementInput): void {
  addOrderedSeries(positions, LONG_LIFE_12, longLifeStartIndex(input), isForward(input), "lifecycle");
  addOrderedSeries(positions, BOSHI_12, lucunIndex(input.yearStem), isForward(input), "boshi");
  addOrderedSeries(positions, SUIQIAN_12, branchIndex(input.yearBranch), true, "suiqian");
  addOrderedSeries(positions, JIANGQIAN_12, jiangqianStartIndex(input.yearBranch), true, "jiangqian");
}

function addGuGua(positions: MinorStarPlacement[], yearIndex: number): void {
  const index = Math.floor(((yearIndex - branchIndex("寅") + 12) % 12) / 3);
  add(positions, "孤辰", branchIndex(["巳", "申", "亥", "寅"][index] ?? "巳"), "adjective");
  add(positions, "寡宿", branchIndex(["丑", "辰", "未", "戌"][index] ?? "丑"), "adjective");
}

function addTianshiTianshang(positions: MinorStarPlacement[], lifePalaceIndex: number): void {
  add(positions, "天伤", lifePalaceIndex - PALACE_NAMES.indexOf("交友"), "adjective");
  add(positions, "天使", lifePalaceIndex - PALACE_NAMES.indexOf("疾厄"), "adjective");
}

function addOrderedSeries(
  positions: MinorStarPlacement[],
  names: readonly string[],
  startIndex: number,
  forward: boolean,
  series: MinorStarSeries,
): void {
  names.forEach((name, offset) => add(positions, name, forward ? startIndex + offset : startIndex - offset, series));
}

function addFromTable(
  positions: MinorStarPlacement[],
  name: string,
  table: readonly string[],
  index: number,
  series: MinorStarSeries,
): void {
  add(positions, name, branchIndex(table[index] ?? "子"), series);
}

function add(positions: MinorStarPlacement[], name: string, rawIndex: number, series: MinorStarSeries): void {
  const index = normalizeIndex(rawIndex);
  if (positions.some((item) => item.name === name && item.index === index && item.series === series)) return;
  positions.push({ name, index, series });
}

function placementsToPositionMap(placements: readonly MinorStarPlacement[]): Map<string, number[]> {
  const positions = new Map<string, number[]>();
  for (const placement of placements) {
    const existing = positions.get(placement.name) ?? [];
    if (!existing.includes(placement.index)) {
      positions.set(placement.name, [...existing, placement.index]);
    }
  }
  return positions;
}

function longLifeStartIndex(input: MinorStarPlacementInput): number {
  const starts: Record<number, string> = { 2: "申", 3: "亥", 4: "巳", 5: "申", 6: "寅" };
  return branchIndex(starts[input.fiveElementsBureauNumber] ?? "寅");
}

function lucunIndex(yearStem: string): number {
  const table = ["寅", "卯", "巳", "午", "巳", "午", "申", "酉", "亥", "子"];
  return branchIndex(table[stemIndexOf(yearStem)] ?? "子");
}

function jiangqianStartIndex(yearBranch: string): number {
  const index = branchIndex(yearBranch);
  if ([branchIndex("寅"), branchIndex("午"), branchIndex("戌")].includes(index)) return branchIndex("午");
  if ([branchIndex("申"), branchIndex("子"), branchIndex("辰")].includes(index)) return branchIndex("子");
  if ([branchIndex("巳"), branchIndex("酉"), branchIndex("丑")].includes(index)) return branchIndex("酉");
  return branchIndex("卯");
}

function resolveXunkongIndex(yearIndex: number, stemIndex: number): number {
  const initialIndex = normalizeIndex(yearIndex + STEMS.indexOf("癸") - stemIndex + 1);
  return yearIndex % 2 === initialIndex % 2 ? initialIndex : normalizeIndex(initialIndex + 1);
}

function isForward(input: MinorStarPlacementInput): boolean {
  const isYangBranch = branchYinYang(BRANCHES[branchIndex(input.yearBranch)]!) === "阳";
  return isYangBranch === (input.gender === "male");
}

function fixedMonthIndex(input: MinorStarPlacementInput): number {
  const leapOffset = input.isLeapMonth && input.lunarDay > 15 ? 1 : 0;
  return normalizeIndex(input.lunarMonth - 1 + leapOffset);
}

function stemIndexOf(stem: string): number {
  const index = STEMS.indexOf(stem as StemName);
  if (index < 0) throw new Error(`Invalid yearStem for minor stars: ${stem}`);
  return index;
}

function branchIndex(branch: string): number {
  const index = BRANCHES.indexOf(branch as BranchName);
  if (index < 0) throw new Error(`Invalid branch for minor stars: ${branch}`);
  return index;
}

function normalizeIndex(index: number): number {
  return ((index % 12) + 12) % 12;
}

function validateInput(input: MinorStarPlacementInput): void {
  stemIndexOf(input.yearStem);
  branchIndex(input.yearBranch);
  validateRange("lunarMonth", input.lunarMonth, 1, 12);
  validateRange("lunarDay", input.lunarDay, 1, 30);
  validateRange("timeZhiIndex", input.timeZhiIndex, 0, 11);
  validateRange("lifePalaceIndex", input.lifePalaceIndex, 0, 11);
  validateRange("bodyPalaceIndex", input.bodyPalaceIndex, 0, 11);
  validateRange("fiveElementsBureauNumber", input.fiveElementsBureauNumber, 2, 6);
}

function validateRange(name: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${name} for minor stars: ${value}`);
  }
}
