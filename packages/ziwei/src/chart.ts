import { calculateFiveElementsBureauDetail } from "./calculations/bureau-calculations.ts";
import { calculateMasters } from "./calculations/masters.ts";
import { calculateBodyPalace, calculateLifePalace, getInnateDauPalaceIndex, getPalaceName } from "./calculations/palace-calculations.ts";
import { calculateMajorPeriods, calculateMajorPeriodStartAge } from "./calculations/period-calculations.ts";
import {
  calculateMinorStarPlacementEntries,
  type MinorStarPlacement,
} from "./calculations/minor-star-placements.ts";
import {
  calculateAuxiliaryStarPositions,
  calculateMainStarPositions,
  calculateMaleficStarPositions,
  calculateRomanceStarPositions,
  calculateTianfuPosition,
  calculateZiweiPosition,
} from "./calculations/star-placements.ts";
import { BRANCHES, STEMS, stemYinYang, type StemName } from "@iching/core";
import { assertGregorianClock, hourBranchOf, lunarDateOf } from "@iching/core/calendar";
import {
  unsupportedZiweiConventions,
  ziweiChartConventionsSchema,
  type ZiweiChartConventions,
  type ZiweiChartConventionsInput,
} from "./conventions.ts";
import { wallClockSchema, ziweiChartSnapshotSchema, type WallClock, type ZiweiChartSnapshot } from "./snapshot.ts";
import { supportStarLandings } from "./support-stars.ts";
import { brightnessOf, ZIWEI_SIHUA_TABLES, type SihuaTable } from "./tables.ts";

/**
 * 紫微排盘入口的输入。时间一律由宿主解析好再交进来：本包不读时区、不做真太阳时、不收农历日期。
 *
 * - `localClock`：读农历日、时辰和生年干支的钟面。宿主按真太阳时口径给出生地标准时间或太阳钟面。
 * - `conventions`：`yearBoundary` 可省，省略按春节。
 */
export type ZiweiChartInput = {
  readonly localClock: WallClock;
  readonly gender: "male" | "female";
  readonly conventions: ZiweiChartConventionsInput;
};

export type ZiweiChartErrorCode =
  | "ZIWEI_INPUT_INVALID"
  | "ZIWEI_CONVENTION_UNSUPPORTED"
  | "ZIWEI_CALENDAR_OUT_OF_RANGE";

/** 本包唯一的拒绝方式：带名字的错误，宿主据此给出拒绝码。 */
export class ZiweiChartError extends Error {
  readonly code: ZiweiChartErrorCode;
  readonly details: Record<string, unknown>;
  constructor(code: ZiweiChartErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = "ZiweiChartError";
    this.code = code;
    this.details = details;
  }
}

type SihuaLanding = { sihua: "禄" | "权" | "科" | "忌"; star: string; palaceIndex: number };

type LunarFacts = ZiweiChartSnapshot["lunar"] & { hourIndex: number };

const SIHUA_BY_LETTER = { A: "禄", B: "权", C: "科", D: "忌" } as const;

function assertClock(clock: WallClock): void {
  try {
    assertGregorianClock(clock);
  } catch (error) {
    throw new ZiweiChartError("ZIWEI_CALENDAR_OUT_OF_RANGE", "钟面不是 tyme4ts 能读的公历时刻", {
      clock,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * 农历事实，历法全部取自 `@iching/core/calendar`。时辰地支按 23 点起子时；农历日按 `dayBoundaryRule` 取当日或次日
 * （只有 `zi-hour-23` 的晚子时才读次日）；年干支取农历日所在的农历年（春节换年）；闰月按 `leapMonthRule`
 * 换成安星月份。
 */
function lunarFactsOf(input: Omit<ZiweiChartInput, "conventions"> & { conventions: ZiweiChartConventions }): LunarFacts {
  const { localClock, conventions } = input;
  assertClock(localClock);
  const hourBranch = hourBranchOf(localClock.hour);
  const lunar = lunarDateOf(localClock, conventions.dayBoundaryRule);
  const { year, month, isLeapMonth, day } = lunar;
  const toNextMonth =
    isLeapMonth &&
    (conventions.leapMonthRule === "as-next-month" || (conventions.leapMonthRule === "split-at-day-15" && day > 15));
  const placementMonth = toNextMonth ? lunar.nextMonth : month;
  const { stem: yearStem, branch: yearBranch } = lunar.yearGanZhi;
  return { year, yearStem, yearBranch, month, isLeapMonth, day, placementMonth, hourBranch, hourIndex: BRANCHES.indexOf(hourBranch) };
}

/** 五虎遁：年干定寅宫天干，其余宫依次顺推。流月干支同用此法（正月建寅）。 */
export function palaceStemOf(yearStem: string, palaceIndex: number): StemName {
  const yinStemByYearStem: Record<string, number> = { 甲: 2, 己: 2, 乙: 4, 庚: 4, 丙: 6, 辛: 6, 丁: 8, 壬: 8, 戊: 0, 癸: 0 };
  const start = yinStemByYearStem[yearStem];
  const stem = start === undefined ? undefined : STEMS[(start + ((palaceIndex - 2 + 12) % 12)) % 10];
  if (stem === undefined) throw new ZiweiChartError("ZIWEI_INPUT_INVALID", `无法识别的年干：${yearStem}`);
  return stem;
}

function starsAt(positions: Map<string, number[]>, palaceIndex: number): string[] {
  const out: string[] = [];
  positions.forEach((indexes, name) => {
    if (indexes.includes(palaceIndex)) out.push(name);
  });
  return out;
}

function requiredBrightness(table: ZiweiChartConventions["brightnessTable"], name: string, palaceIndex: number) {
  const brightness = brightnessOf(table, name, palaceIndex);
  if (brightness === null) {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", `亮度表 ${table} 缺少 ${name} 在第 ${palaceIndex} 宫的亮度`);
  }
  return brightness;
}

function sihuaRowOf(table: SihuaTable, stem: string) {
  const row = table[stem];
  if (row === undefined) throw new ZiweiChartError("ZIWEI_INPUT_INVALID", `四化表没有${stem}干`);
  return row;
}

/** 自化：本宫宫干化本宫星为离心（outward），对宫宫干化本宫星为向心（inward）；两宫同干时只算离心。 */
function selfSihuaOf(table: SihuaTable, stem: string, oppositeStem: string, star: string) {
  const out: { direction: "outward" | "inward"; sihua: "禄" | "权" | "科" | "忌" }[] = [];
  const check = (source: string, direction: "outward" | "inward") => {
    const row = sihuaRowOf(table, source);
    for (const letter of ["A", "B", "C", "D"] as const) if (row[letter] === star) out.push({ direction, sihua: SIHUA_BY_LETTER[letter] });
  };
  check(stem, "outward");
  if (oppositeStem !== stem) check(oppositeStem, "inward");
  return out;
}

/**
 * 某个天干的四化落在本命盘哪一宫（按禄权科忌排）。大限用大限宫干，流年用流年天干，四化表取盘上声明的
 * `sihuaTable`；四化星都是主星或辅星，盘上一定有，找不到说明表有缺口，直接报错。
 */
export function sihuaLandings(
  stem: string,
  starPalace: ReadonlyMap<string, number>,
  sihuaTable: ZiweiChartConventions["sihuaTable"],
) {
  const table = sihuaRowOf(ZIWEI_SIHUA_TABLES[sihuaTable], stem);
  const landing = (letter: keyof typeof SIHUA_BY_LETTER) => {
    const star = table[letter];
    const palaceIndex = starPalace.get(star);
    if (star === "" || palaceIndex === undefined) {
      throw new ZiweiChartError("ZIWEI_INPUT_INVALID", `${stem}干化${SIHUA_BY_LETTER[letter]}的星（${star || "无"}）不在盘上`);
    }
    return { sihua: SIHUA_BY_LETTER[letter], star, palaceIndex };
  };
  const landings: [SihuaLanding, SihuaLanding, SihuaLanding, SihuaLanding] = [
    landing("A"),
    landing("B"),
    landing("C"),
    landing("D"),
  ];
  return landings;
}

function parseOrThrow<T>(schema: { safeParse(value: unknown): { success: true; data: T } | { success: false; error: { issues: unknown } } }, value: unknown, what: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", `${what} 不合契约`, { issues: parsed.error.issues });
  }
  return parsed.data;
}

/**
 * 排一张紫微盘。纯函数：没有缓存、单例、时钟读取或随机数，同样输入得到逐字节相同的快照。
 * 声明了未实现的口径时抛 `ZIWEI_CONVENTION_UNSUPPORTED`，不会换口径算。
 */
export function calculateZiweiChart(input: ZiweiChartInput): ZiweiChartSnapshot {
  const conventions = parseOrThrow(ziweiChartConventionsSchema, input.conventions, "conventions");
  const unsupported = unsupportedZiweiConventions(conventions);
  if (unsupported.length > 0) {
    throw new ZiweiChartError("ZIWEI_CONVENTION_UNSUPPORTED", "本包没有实现声明的口径", { unsupported });
  }
  const localClock = parseOrThrow(wallClockSchema, input.localClock, "localClock");
  if (input.gender !== "male" && input.gender !== "female") {
    throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "gender 必须是 male 或 female", { gender: input.gender });
  }
  const gender = input.gender;

  const lunar = lunarFactsOf({ localClock, gender, conventions });
  const { yearStem, yearBranch, placementMonth: month, day, hourIndex } = lunar;

  const lifePalaceIndex = calculateLifePalace(month, hourIndex);
  const bodyPalaceIndex = calculateBodyPalace(month, hourIndex);
  const bureau = calculateFiveElementsBureauDetail(yearStem, yearBranch, month, hourIndex);

  const ziweiIndex = calculateZiweiPosition(bureau.code, day);
  const mainPositions = calculateMainStarPositions(ziweiIndex, calculateTianfuPosition(ziweiIndex));
  const auxPositions = calculateAuxiliaryStarPositions(month, day, hourIndex, yearStem, yearBranch);
  const maleficPositions = calculateMaleficStarPositions(month, hourIndex, yearStem, yearBranch);
  const romancePositions = calculateRomanceStarPositions(yearBranch, month);
  const minorPlacements: MinorStarPlacement[] = calculateMinorStarPlacementEntries({
    yearStem,
    yearBranch,
    lunarMonth: month,
    lunarDay: day,
    timeZhiIndex: hourIndex,
    gender,
    lifePalaceIndex,
    bodyPalaceIndex,
    fiveElementsBureauNumber: bureau.局数,
    // 闰月已经换成安星月份，这里不再让杂曜自己按十五日分界。
    isLeapMonth: false,
  });

  const sihuaTable = ZIWEI_SIHUA_TABLES[conventions.sihuaTable];
  const birthSihua = sihuaRowOf(sihuaTable, yearStem);
  const birthSihuaOf = (name: string) => {
    for (const letter of ["A", "B", "C", "D"] as const) if (birthSihua[letter] === name) return SIHUA_BY_LETTER[letter];
    return null;
  };

  const isYangYear = stemYinYang(yearStem) === "阳";
  const clockwise = isYangYear === (gender === "male");
  const startAge = calculateMajorPeriodStartAge(bureau.code, yearStem, gender);
  const majorPeriods = calculateMajorPeriods(startAge, lunar.year, lifePalaceIndex, clockwise);

  // 小限：年支定起宫（寅午戌起辰、申子辰起戌、巳酉丑起未、亥卯未起丑），男顺女逆。
  const minorStartByYearBranch = [10, 7, 4, 1];
  const yearBranchIndex = BRANCHES.indexOf(yearBranch);
  const minorStart = minorStartByYearBranch[yearBranchIndex % 4]!;

  const palaces: ZiweiChartSnapshot["palaces"] = [];
  const starPalace = new Map<string, number>();
  for (let index = 0; index < 12; index++) {
    for (const name of [...starsAt(mainPositions, index), ...starsAt(auxPositions, index)]) starPalace.set(name, index);
  }
  for (let index = 0; index < 12; index++) {
    const stem = palaceStemOf(yearStem, index);
    const oppositeStem = palaceStemOf(yearStem, (index + 6) % 12);
    const mainNames = starsAt(mainPositions, index);
    const auxNames = starsAt(auxPositions, index);
    const sihuaFacts = (name: string) => ({
      birthSihua: birthSihuaOf(name),
      selfSihua: selfSihuaOf(sihuaTable, stem, oppositeStem, name),
    });
    const main = (name: string) => ({ name, brightness: requiredBrightness(conventions.brightnessTable, name, index), ...sihuaFacts(name) });
    const auxiliary = (name: string) => ({ name, brightness: brightnessOf(conventions.brightnessTable, name, index), ...sihuaFacts(name) });

    const minorSeen = new Set<string>();
    const minorStars: ZiweiChartSnapshot["palaces"][number]["minorStars"] = [];
    const pushMinor = (name: string, series: ZiweiChartSnapshot["palaces"][number]["minorStars"][number]["series"]) => {
      const key = `${series}:${name}`;
      if (minorSeen.has(key)) return;
      minorSeen.add(key);
      minorStars.push({ name, series, brightness: brightnessOf(conventions.brightnessTable, name, index) });
    };
    for (const name of starsAt(maleficPositions, index)) pushMinor(name, "malefic");
    for (const name of starsAt(romancePositions, index)) pushMinor(name, "romance");
    for (const placement of minorPlacements) if (placement.index === index) pushMinor(placement.name, placement.series);

    const period = majorPeriods.find((p) => p.palaceIndex === index);
    if (period === undefined) throw new ZiweiChartError("ZIWEI_INPUT_INVALID", `第 ${index} 宫没有大限`);

    const minorPeriodAges: number[] = [];
    const yearlyAges: number[] = [];
    for (let age = 1; age <= 120; age++) {
      const minorIndex = gender === "male" ? (minorStart + age - 1) % 12 : (((minorStart - age + 1) % 12) + 12) % 12;
      if (minorIndex === index) minorPeriodAges.push(age);
      if ((yearBranchIndex + age - 1) % 12 === index) yearlyAges.push(age);
    }

    palaces.push({
      branchIndex: index,
      branch: BRANCHES[index]!,
      stem,
      name: getPalaceName(index, lifePalaceIndex) as ZiweiChartSnapshot["palaces"][number]["name"],
      isBodyPalace: index === bodyPalaceIndex,
      mainStars: mainNames.map(main),
      auxiliaryStars: auxNames.map(auxiliary),
      minorStars,
      majorPeriod: {
        period: period.period,
        startAge: period.startAge,
        endAge: period.endAge,
        startYear: period.startYear,
        endYear: period.endYear,
        sihua: sihuaLandings(stem, starPalace, conventions.sihuaTable),
        supportStars: supportStarLandings("大", stem, BRANCHES[index]!),
      },
      minorPeriodAges,
      yearlyAges,
    });
  }

  const masters = calculateMasters(yearBranch, BRANCHES[lifePalaceIndex]);
  // 来因宫只在寅到亥十宫里找：子、丑两宫的宫干与寅、卯重复，不作来因。
  const laiyinPalaceIndex = palaces.findIndex((palace) => palace.branchIndex >= 2 && palace.stem === yearStem);
  const { hourIndex: _hourIndex, ...lunarFacts } = lunar;

  return ziweiChartSnapshotSchema.parse({
    schemaVersion: 1,
    conventions,
    gender,
    clocks: { local: localClock },
    lunar: lunarFacts,
    lifePalaceIndex,
    bodyPalaceIndex,
    bureau: { name: bureau.name, element: bureau.element, number: bureau.局数 },
    mainStarLayout: { ziweiIndex, lifePalaceIndex, id: ziweiIndex * 12 + lifePalaceIndex },
    birthYearSihua: { stem: yearStem, lu: birthSihua.A, quan: birthSihua.B, ke: birthSihua.C, ji: birthSihua.D },
    lifeMaster: masters.lifeMaster,
    bodyMaster: masters.bodyMaster,
    laiyinPalaceIndex,
    ziYearDouJunIndex: getInnateDauPalaceIndex(lunar.placementMonth, hourIndex),
    majorPeriodDirection: clockwise ? "clockwise" : "counterclockwise",
    palaces,
  });
}
