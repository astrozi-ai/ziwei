import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { calculateZiweiChart } from "../chart.ts";
import { calculateZiweiYearlyFortune } from "../fortune.ts";
import type { ZiweiChartSnapshot, ZiweiPalace } from "../snapshot.ts";

/**
 * 公开 golden：`@iching/ziwei` 自己在默认口径（春节换年、全集四化、iztro 亮度）下排出的盘，冻结成
 * `public-golden.json`，任何人都能重跑核对。输入由固定种子的伪随机数生成，不是谁的生辰。
 * 改了排盘结果就要重新生成：`bun run src/__tests__/public-golden.ts --write`，并在提交里说明为什么变。
 */
export const PUBLIC_GOLDEN_SEED = 20261202;
export const PUBLIC_GOLDEN_SIZE = 48;
/** 每张盘排虚岁 31 那一年的流年。 */
export const PUBLIC_GOLDEN_FORTUNE_AGE = 31;

export type GoldenInput = { year: number; month: number; day: number; hour: number; minute: number; gender: "male" | "female" };

/** 按日历特征挑的边界输入，同样不是谁的生辰：立春与春节之间、晚子时与次日早子时、闰月。 */
export const PUBLIC_GOLDEN_EDGES: readonly GoldenInput[] = [
  { year: 2024, month: 2, day: 6, hour: 10, minute: 0, gender: "male" }, // 立春 2024-02-04 之后、春节 2024-02-10 之前
  { year: 2010, month: 7, day: 1, hour: 23, minute: 30, gender: "female" }, // 晚子时
  { year: 2010, month: 7, day: 2, hour: 0, minute: 30, gender: "female" }, // 次日早子时
  { year: 2023, month: 4, day: 10, hour: 12, minute: 0, gender: "male" }, // 2023 闰二月
];

/** 1930..2049 年、1..28 日、0..23 时的伪随机输入，分钟只取 0 或 30；后面接上边界输入。 */
export function publicGoldenInputs(): GoldenInput[] {
  let seed = PUBLIC_GOLDEN_SEED;
  const next = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor(seed / 65536) % n; // 取高位：这个线性同余的低位周期很短
  };
  const seeded = Array.from({ length: PUBLIC_GOLDEN_SIZE }, (): GoldenInput => ({
    year: 1930 + next(120),
    month: 1 + next(12),
    day: 1 + next(28),
    hour: next(24),
    minute: next(2) * 30,
    gender: next(2) === 0 ? "male" : "female",
  }));
  return [...seeded, ...PUBLIC_GOLDEN_EDGES];
}

export function publicGoldenChart(input: GoldenInput): ZiweiChartSnapshot {
  const { gender, ...rest } = input;
  const clock = { ...rest, second: 0 };
  return calculateZiweiChart({
    localClock: clock,
    gender,
    conventions: { dayBoundaryRule: "late-zi-same-day", leapMonthRule: "as-current-month" },
  });
}

const star = (s: { name: string; brightness: string | null; birthSihua?: string | null }) =>
  `${s.name}${s.brightness ?? ""}${s.birthSihua ? `[${s.birthSihua}]` : ""}`;

/** 一宫一行：宫位 地支宫干 主星 | 辅星 | 杂曜 | 大限起止。 */
function palaceLine(p: ZiweiPalace): string {
  const minor = p.minorStars.map((s) => `${s.name}${s.brightness ?? ""}`).join(",");
  const range = `${p.majorPeriod.startAge}-${p.majorPeriod.endAge}`;
  return `${p.name}${p.isBodyPalace ? "(身)" : ""} ${p.branch}${p.stem} ${p.mainStars.map(star).join(",")} | ${p.auxiliaryStars.map(star).join(",")} | ${minor} | ${range}`;
}

export function publicGoldenRecord(input: GoldenInput) {
  const chart = publicGoldenChart(input);
  const fortune = calculateZiweiYearlyFortune(chart, chart.lunar.year + PUBLIC_GOLDEN_FORTUNE_AGE - 1);
  const { lunar } = chart;
  return {
    input,
    lunar: `${lunar.year} ${lunar.yearStem}${lunar.yearBranch} ${lunar.isLeapMonth ? "闰" : ""}${lunar.month}月${lunar.day}日 ${lunar.hourBranch}时`,
    bureau: chart.bureau.name,
    masters: `${chart.lifeMaster}/${chart.bodyMaster}`,
    direction: chart.majorPeriodDirection,
    palaces: chart.palaces.map(palaceLine),
    fortune: `${fortune.year} ${fortune.stem}${fortune.branch} 虚岁${fortune.age} 流年命${fortune.palaceIndex} 小限${fortune.minorPeriodPalaceIndex} 大限${fortune.majorPeriodPalaceIndex} 斗君${fortune.douJunPalaceIndex} ${fortune.sihua.map((l) => `${l.star}${l.sihua}@${l.palaceIndex}`).join(",")}`,
  };
}

export const PUBLIC_GOLDEN_PATH = resolve(import.meta.dirname, "public-golden.json");

if (import.meta.main && process.argv.includes("--write")) {
  const records = publicGoldenInputs().map(publicGoldenRecord);
  writeFileSync(PUBLIC_GOLDEN_PATH, `${JSON.stringify({ seed: PUBLIC_GOLDEN_SEED, fortuneAge: PUBLIC_GOLDEN_FORTUNE_AGE, records }, null, 2)}\n`);
}
