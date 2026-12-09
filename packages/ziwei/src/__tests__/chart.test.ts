import { monthsOf, toGregorianBirth } from "@iching/core/calendar";
import { describe, expect, test } from "vitest";
import { QUANSHU_BRIGHTNESS, ZHONGZHOU_BRIGHTNESS } from "../brightness-tables.ts";
import { calculateBirthYearSihua } from "../calculations/transformations.ts";
import { calculateZiweiChart, ZiweiChartError, type ZiweiChartInput } from "../chart.ts";
import { unsupportedZiweiConventions, type ZiweiChartConventions } from "../conventions.ts";
import { ziweiChartSnapshotSchema } from "../snapshot.ts";
import { ZIWEI_TABLE_SOURCES } from "../source-refs.ts";
import { brightnessOf } from "../tables.ts";

/** 本文件里的出生时刻都是按日历特征（年干、晚子时、闰月、春节前后等）挑的合成输入，不是任何人的生辰。 */

const CONVENTIONS: ZiweiChartConventions = {
	dayBoundaryRule: "late-zi-same-day",
	yearBoundary: "lunar-new-year",
	leapMonthRule: "as-current-month",
	sihuaTable: "quanji",
	brightnessTable: "quanshu",
};

function clock(year: number, month: number, day: number, hour: number, minute = 0) {
	return { year, month, day, hour, minute, second: 0 };
}

/** 2020 起第一个有闰月的农历年，与它闰的月份。 */
function firstLeapYear(): { leapYear: number; leapMonth: number } {
	for (let y = 2020; y < 2040; y++) {
		const leap = monthsOf("chinese-lunar", y).find((m) => m.isLeap);
		if (leap) return { leapYear: y, leapMonth: leap.month };
	}
	throw new Error("2020-2039 没有闰月");
}

/** 农历某日（闰或不闰）早上 8 点的公历钟面。 */
function lunarClock(year: number, month: number, day: number, isLeapMonth: boolean) {
	const g = toGregorianBirth({
		calendar: "chinese-lunar",
		year,
		month,
		day,
		isLeapMonth,
		hour: 8,
		minute: 0,
		second: 0,
		gender: "male",
	});
	return clock(g.year, g.month, g.day, 8);
}

function chart(overrides: Partial<ZiweiChartInput> & { at?: ReturnType<typeof clock> } = {}) {
	const at = overrides.at ?? clock(2010, 7, 1, 12);
	return calculateZiweiChart({
		localClock: overrides.localClock ?? at,
		gender: overrides.gender ?? "male",
		conventions: overrides.conventions ?? CONVENTIONS,
	});
}

function refusal(run: () => unknown): ZiweiChartError {
	try {
		run();
	} catch (error) {
		if (error instanceof ZiweiChartError) return error;
		throw error;
	}
	throw new Error("expected a ZiweiChartError");
}

describe("calculateZiweiChart — contract", () => {
	test("is deterministic and carries no clock reading or bazi strings", () => {
		const a = JSON.stringify(chart());
		const b = JSON.stringify(chart());
		expect(a).toBe(b);
		expect(a).not.toContain("generatedAt");
		expect(a).not.toContain("bazi");
		expect(ziweiChartSnapshotSchema.safeParse(JSON.parse(a)).success).toBe(true);
	});

	test("lists twelve palaces from 子, exactly one 命宫 and one 身宫", () => {
		const snapshot = chart();
		expect(snapshot.palaces.map((p) => p.branchIndex)).toEqual([
			0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
		]);
		expect(snapshot.palaces.filter((p) => p.name === "命宫").map((p) => p.branchIndex)).toEqual([
			snapshot.lifePalaceIndex,
		]);
		expect(snapshot.palaces.filter((p) => p.isBodyPalace).map((p) => p.branchIndex)).toEqual([
			snapshot.bodyPalaceIndex,
		]);
		expect(snapshot.palaces.flatMap((p) => p.mainStars).length).toBe(14);
	});

	test("every declarable convention is implemented, and an undeclared value is refused as invalid input", () => {
		for (const dayBoundaryRule of ["zi-hour-23", "midnight-00", "late-zi-same-day"] as const) {
			for (const yearBoundary of ["lunar-new-year"] as const) {
				for (const leapMonthRule of [
					"as-current-month",
					"split-at-day-15",
					"as-next-month",
				] as const) {
					for (const sihuaTable of [
						"quanji",
						"quanshu",
						"zhongzhou-wangtingzhi",
						"beipai-heluo",
					] as const) {
						for (const brightnessTable of ["quanshu", "zhongzhou"] as const) {
							const conventions = {
								dayBoundaryRule,
								yearBoundary,
								leapMonthRule,
								sihuaTable,
								brightnessTable,
							};
							expect(unsupportedZiweiConventions(conventions)).toEqual([]);
							expect(chart({ conventions }).conventions).toEqual(conventions);
						}
					}
				}
			}
		}
		expect(
			refusal(() => chart({ conventions: { ...CONVENTIONS, yearBoundary: "solstice" } as never }))
				.code,
		).toBe("ZIWEI_INPUT_INVALID");
		// 立春换年和 AstroZi 旧亮度表已删，声明它们按非法输入拒绝，不会换成别的口径算。
		expect(
			refusal(() => chart({ conventions: { ...CONVENTIONS, yearBoundary: "lichun" } as never }))
				.code,
		).toBe("ZIWEI_INPUT_INVALID");
		expect(
			refusal(() =>
				chart({ conventions: { ...CONVENTIONS, brightnessTable: "astrozi-legacy" } as never }),
			).code,
		).toBe("ZIWEI_INPUT_INVALID");
		// iztro 只是开源实现，不作亮度表的名字（作者 2026-12-06）；同一份数据现在叫 quanshu。
		expect(
			refusal(() => chart({ conventions: { ...CONVENTIONS, brightnessTable: "iztro" } as never }))
				.code,
		).toBe("ZIWEI_INPUT_INVALID");
	});

	test("an omitted yearBoundary defaults to 春节换年: 紫微按农历定，不看节气", () => {
		const between = clock(2024, 2, 6, 10); // 立春 2024-02-04 之后、正月初一 2024-02-10 之前
		const omitted = chart({
			at: between,
			conventions: { dayBoundaryRule: "late-zi-same-day", leapMonthRule: "as-current-month" },
		});
		expect(omitted.conventions).toEqual(CONVENTIONS);
		expect(omitted).toEqual(chart({ at: between }));
		expect([omitted.lunar.year, omitted.lunar.yearStem + omitted.lunar.yearBranch]).toEqual([
			2023,
			"癸卯",
		]);
	});

	test("refuses a missing convention, an invalid clock and an unknown gender", () => {
		expect(
			refusal(() =>
				chart({
					conventions: { dayBoundaryRule: "zi-hour-23", yearBoundary: "lunar-new-year" } as never,
				}),
			).code,
		).toBe("ZIWEI_INPUT_INVALID");
		expect(refusal(() => chart({ at: clock(2010, 7, 1, 24) })).code).toBe("ZIWEI_INPUT_INVALID");
		expect(refusal(() => chart({ gender: "other" as never })).code).toBe("ZIWEI_INPUT_INVALID");
	});

	test("refuses a clock that is not a calendar date", () => {
		expect(refusal(() => chart({ at: clock(2010, 2, 30, 12) })).code).toBe(
			"ZIWEI_CALENDAR_OUT_OF_RANGE",
		);
	});
});

describe("calculateZiweiChart — conventions", () => {
	test("晚子时: zi-hour-23 reads the next day's lunar date, late-zi-same-day keeps the calendar day", () => {
		const at = clock(2010, 7, 1, 23, 30);
		const sameDay = chart({ at });
		const nextDay = chart({ at, conventions: { ...CONVENTIONS, dayBoundaryRule: "zi-hour-23" } });
		// 2010-07-01 是农历五月二十。
		expect([sameDay.lunar.month, sameDay.lunar.day]).toEqual([5, 20]);
		expect(nextDay.lunar.day).toBe(sameDay.lunar.day + 1);
		expect(sameDay.lunar.hourBranch).toBe("子");
		expect(nextDay.lunar.hourBranch).toBe("子");
	});

	test("before 23:00 both day boundaries give the same chart", () => {
		const at = clock(2010, 7, 1, 22, 59);
		const a = chart({ at });
		const b = chart({ at, conventions: { ...CONVENTIONS, dayBoundaryRule: "zi-hour-23" } });
		expect(b.palaces).toEqual(a.palaces);
	});

	test("子正换日 (midnight-00) gives the same chart as late-zi-same-day: ziwei reads the hour branch, not the hour stem", () => {
		for (const at of [clock(2010, 7, 1, 23, 30), clock(2010, 7, 2, 0, 30), clock(2010, 7, 1, 12)]) {
			const midnight = chart({
				at,
				conventions: { ...CONVENTIONS, dayBoundaryRule: "midnight-00" },
			});
			const sameDay = chart({ at });
			expect(midnight.conventions.dayBoundaryRule).toBe("midnight-00");
			expect({ ...midnight, conventions: sameDay.conventions }).toEqual(sameDay);
		}
	});

	test("春节换年: between 立春 and 正月初一 the year follows the lunar calendar, not the solar term", () => {
		const between = clock(2024, 2, 6, 10); // 立春 2024-02-04，正月初一 2024-02-10
		const lunarNewYear = chart({ at: between });
		expect([
			lunarNewYear.lunar.year,
			lunarNewYear.lunar.yearStem + lunarNewYear.lunar.yearBranch,
		]).toEqual([2023, "癸卯"]);
		// 五虎遁：癸卯年寅宫起甲。
		expect(lunarNewYear.palaces[2]!.stem).toBe("甲");
	});

	test("春节换年 at 除夕 23:30: zi-hour-23 reads 正月初一 and so the new year; late-zi-same-day stays in the old year", () => {
		const eve = clock(2024, 2, 9, 23, 30);
		const base = { ...CONVENTIONS, yearBoundary: "lunar-new-year" } as const;
		const nextDay = chart({ at: eve, conventions: { ...base, dayBoundaryRule: "zi-hour-23" } });
		const sameDay = chart({ at: eve, conventions: base });
		expect([
			nextDay.lunar.month,
			nextDay.lunar.day,
			nextDay.lunar.yearStem + nextDay.lunar.yearBranch,
		]).toEqual([1, 1, "甲辰"]);
		expect([
			sameDay.lunar.month,
			sameDay.lunar.day,
			sameDay.lunar.yearStem + sameDay.lunar.yearBranch,
		]).toEqual([12, 30, "癸卯"]);
	});

	test("the birth year is numbered by the 干支 year it starts: before 正月初一 it is the previous year", () => {
		expect(chart({ at: clock(2024, 1, 20, 10) }).lunar.year).toBe(2023);
		expect(chart({ at: clock(2024, 2, 6, 10) }).lunar.year).toBe(2023);
		expect(chart({ at: clock(2024, 2, 10, 10) }).lunar.year).toBe(2024);
	});

	test("闰月: split-at-day-15 moves day 16+ to the next month for every star; day 15 and earlier stay", () => {
		const { leapYear, leapMonth } = firstLeapYear();
		const at = (d: number) => lunarClock(leapYear, leapMonth, d, true);
		const split = { ...CONVENTIONS, leapMonthRule: "split-at-day-15" } as const;

		const late = chart({ at: at(20), conventions: split });
		expect(late.lunar.isLeapMonth).toBe(true);
		expect(late.lunar.placementMonth).toBe((leapMonth % 12) + 1);
		expect(chart({ at: at(20) }).lunar.placementMonth).toBe(leapMonth);
		expect(chart({ at: at(15), conventions: split }).lunar.placementMonth).toBe(leapMonth);

		// 下月口径下，命宫与杂曜读同一个月份：与非闰的下月同日同时辰排出的命宫一致。
		const plain = chart({ at: lunarClock(leapYear, (leapMonth % 12) + 1, 20, false) });
		expect(late.lifePalaceIndex).toBe(plain.lifePalaceIndex);
		const placed = (s: typeof late, name: string) =>
			s.palaces.findIndex((p) => p.minorStars.some((m) => m.name === name));
		for (const name of ["天月", "阴煞", "三台"])
			expect(placed(late, name)).toBe(placed(plain, name));
	});

	test("闰月: as-next-month moves the whole leap month, day 15 and earlier included, to the next month", () => {
		const { leapYear, leapMonth } = firstLeapYear();
		const next = { ...CONVENTIONS, leapMonthRule: "as-next-month" } as const;
		const early = chart({ at: lunarClock(leapYear, leapMonth, 10, true), conventions: next });
		expect([early.lunar.isLeapMonth, early.lunar.month, early.lunar.placementMonth]).toEqual([
			true,
			leapMonth,
			(leapMonth % 12) + 1,
		]);
		const plain = chart({ at: lunarClock(leapYear, (leapMonth % 12) + 1, 10, false) });
		expect(early.lifePalaceIndex).toBe(plain.lifePalaceIndex);
		expect(early.bodyPalaceIndex).toBe(plain.bodyPalaceIndex);
	});
});

describe("calculateZiweiChart — derived facts", () => {
	test("小限 covers ages 1..120 once each, ten per palace, forward for men and backward for women", () => {
		for (const gender of ["male", "female"] as const) {
			const snapshot = chart({ gender });
			const ages = snapshot.palaces.flatMap((p) => p.minorPeriodAges).sort((a, b) => a - b);
			expect(ages).toEqual(Array.from({ length: 120 }, (_, i) => i + 1));
			expect(snapshot.palaces.every((p) => p.minorPeriodAges.length === 10)).toBe(true);
			const start = snapshot.palaces.findIndex((p) => p.minorPeriodAges.includes(1));
			const second = snapshot.palaces.findIndex((p) => p.minorPeriodAges.includes(2));
			expect(second).toBe((start + (gender === "male" ? 1 : 11)) % 12);
		}
	});

	test("主星排布只由紫微宫位与命宫决定：同一 layout id 的盘，按宫名看主星完全相同", () => {
		const byLayout = new Map<number, string>();
		for (let year = 1960; year < 2000; year += 3) {
			for (let month = 1; month <= 12; month += 2) {
				for (const hour of [1, 7, 13, 19]) {
					const snapshot = chart({ at: clock(year, month, 1 + ((year + month) % 28), hour) });
					const { ziweiIndex, lifePalaceIndex, id } = snapshot.mainStarLayout;
					expect(id).toBe(ziweiIndex * 12 + lifePalaceIndex);
					expect(
						snapshot.palaces.find((p) => p.mainStars.some((s) => s.name === "紫微"))!.branchIndex,
					).toBe(ziweiIndex);
					const layout = JSON.stringify(
						snapshot.palaces.map((p) => [p.name, p.mainStars.map((s) => s.name)]).sort(),
					);
					const seen = byLayout.get(id);
					if (seen !== undefined) expect(layout).toBe(seen);
					byLayout.set(id, layout);
				}
			}
		}
		expect(byLayout.size).toBeLessThanOrEqual(144);
	});

	test("大限四化: each palace's stem transforms four stars, listed 禄权科忌, each landing where that star sits", () => {
		const snapshot = chart();
		for (const palace of snapshot.palaces) {
			const table = calculateBirthYearSihua(palace.stem);
			expect(palace.majorPeriod.sihua.map((s) => [s.sihua, s.star])).toEqual([
				["禄", table.A],
				["权", table.B],
				["科", table.C],
				["忌", table.D],
			]);
			for (const landing of palace.majorPeriod.sihua) {
				const at = snapshot.palaces[landing.palaceIndex]!;
				expect([...at.mainStars, ...at.auxiliaryStars].map((s) => s.name)).toContain(landing.star);
			}
		}
		// 宫干与生年干相同的宫（来因宫），大限四化与生年四化同星。
		const laiyin = snapshot.palaces[snapshot.laiyinPalaceIndex]!;
		const birth = snapshot.birthYearSihua;
		expect(laiyin.majorPeriod.sihua.map((s) => s.star)).toEqual([
			birth.lu,
			birth.quan,
			birth.ke,
			birth.ji,
		]);
	});

	test("大限公历年 follow the birth 干支 year, so a birth before the year boundary is not pushed a year late", () => {
		// 2024-01-20 在立春和正月初一之前，2024-02-06 在立春之后、正月初一之前：春节换年都是癸卯（2023），
		// 正月初一以后才是甲辰（2024）。
		const cases = [
			{ snapshot: chart({ at: clock(2024, 1, 20, 10) }), birthYear: 2023 },
			{ snapshot: chart({ at: clock(2024, 2, 6, 10) }), birthYear: 2023 },
			{ snapshot: chart({ at: clock(2024, 2, 12, 10) }), birthYear: 2024 },
		];
		for (const { snapshot, birthYear } of cases) {
			expect(snapshot.lunar.year).toBe(birthYear);
			for (const palace of snapshot.palaces) {
				expect(palace.majorPeriod.startYear).toBe(birthYear + palace.majorPeriod.startAge - 1);
				expect(palace.majorPeriod.endYear).toBe(birthYear + palace.majorPeriod.endAge - 1);
			}
		}
	});

	test("子年斗君: 子宫起正月逆数到生月，再起子时顺数到生时（王亭之讲义例：五月卯时在亥）", () => {
		const snapshot = chart({ at: clock(2024, 6, 20, 6) }); // 农历五月十五，卯时
		expect([snapshot.lunar.placementMonth, snapshot.lunar.hourBranch]).toEqual([5, "卯"]);
		expect(snapshot.ziYearDouJunIndex).toBe(11);
	});

	test("子年斗君 reads the placement month, so a leap month follows leapMonthRule", () => {
		const { leapYear, leapMonth } = firstLeapYear();
		const at = lunarClock(leapYear, leapMonth, 20, true);
		const current = chart({ at });
		const next = chart({ at, conventions: { ...CONVENTIONS, leapMonthRule: "as-next-month" } });
		// 月份多一，逆数多一宫。
		expect(next.ziYearDouJunIndex).toBe((current.ziYearDouJunIndex + 11) % 12);
	});

	test("brightness reads the declared book table; stars a table does not rate get null", () => {
		const quanshu = chart();
		const zhongzhou = chart({ conventions: { ...CONVENTIONS, brightnessTable: "zhongzhou" } });
		for (const [snapshot, table] of [
			[quanshu, "quanshu"],
			[zhongzhou, "zhongzhou"],
		] as const) {
			for (const palace of snapshot.palaces) {
				for (const star of [...palace.mainStars, ...palace.auxiliaryStars, ...palace.minorStars])
					expect(star.brightness, `${table} ${star.name}`).toBe(
						brightnessOf(table, star.name, palace.branchIndex),
					);
				for (const star of palace.mainStars) expect(star.brightness).not.toBeNull();
			}
		}
		// 《全书》评禄存，不评辅弼魁钺天马；中州表评魁钺禄存天马，辅弼缺表。
		for (const palace of quanshu.palaces)
			for (const star of palace.auxiliaryStars) {
				if (star.name === "禄存") expect(star.brightness).toBe("庙");
				if (["左辅", "右弼", "天魁", "天钺", "天马"].includes(star.name))
					expect(star.brightness).toBeNull();
			}
		for (const palace of zhongzhou.palaces)
			for (const star of palace.auxiliaryStars) {
				if (["天魁", "天钺", "禄存", "天马"].includes(star.name))
					expect(star.brightness).not.toBeNull();
				if (["左辅", "右弼", "文昌", "文曲"].includes(star.name))
					expect(star.brightness).toBeNull();
			}
	});

	test("book tables: 全书 matches its excerpt cells; 中州 has 闲 and maps 地 to 得", () => {
		// 《全书》卷二：巨门辰戌落陷，紫微子平和。
		expect(brightnessOf("quanshu", "巨门", 4)).toBe("陷");
		expect(brightnessOf("quanshu", "紫微", 0)).toBe("平");
		// 中州派 p327：太阳申闲；贪狼卯、天梁酉印作「地」，记得地。
		expect(brightnessOf("zhongzhou", "太阳", 8)).toBe("闲");
		expect(ZHONGZHOU_BRIGHTNESS.贪狼?.[3]).toBe("地");
		expect(brightnessOf("zhongzhou", "贪狼", 3)).toBe("得");
		expect(brightnessOf("zhongzhou", "天梁", 9)).toBe("得");
		for (const name of Object.keys(ZHONGZHOU_BRIGHTNESS).concat(Object.keys(QUANSHU_BRIGHTNESS)))
			expect(name.startsWith("化")).toBe(false);
	});
	test("四化 presets differ only on 戊、庚、壬, and every 四化 fact reads the declared table", () => {
		const geng = (sihuaTable: ZiweiChartConventions["sihuaTable"]) =>
			chart({ conventions: { ...CONVENTIONS, sihuaTable } }); // 2010 庚寅
		const pick = (snapshot: ReturnType<typeof chart>) => [
			snapshot.birthYearSihua.lu,
			snapshot.birthYearSihua.quan,
			snapshot.birthYearSihua.ke,
			snapshot.birthYearSihua.ji,
		];
		expect(pick(geng("quanji"))).toEqual(["太阳", "武曲", "太阴", "天同"]);
		expect(pick(geng("quanshu"))).toEqual(["太阳", "武曲", "天同", "太阴"]);
		expect(pick(geng("zhongzhou-wangtingzhi"))).toEqual(["太阳", "武曲", "天府", "天同"]);
		expect(pick(geng("beipai-heluo"))).toEqual(["太阳", "武曲", "天同", "天相"]);
		const wu = chart({
			at: clock(2028, 8, 1, 12),
			conventions: { ...CONVENTIONS, sihuaTable: "zhongzhou-wangtingzhi" },
		});
		expect(wu.birthYearSihua.stem).toBe("戊");
		expect(wu.birthYearSihua.ke).toBe("太阳");
		const ren = chart({
			at: clock(2032, 7, 1, 12),
			conventions: { ...CONVENTIONS, sihuaTable: "quanshu" },
		});
		expect([ren.birthYearSihua.stem, ren.birthYearSihua.ke]).toEqual(["壬", "天府"]);
		// 来因宫的宫干就是生年干，大限四化与生年四化同表。
		const shu = geng("quanshu");
		const laiyin = shu.palaces[shu.laiyinPalaceIndex]!;
		expect(laiyin.majorPeriod.sihua.map((s) => s.star)).toEqual(pick(shu));
		// 星上的生年四化标记也跟着表走。
		const tianTong = shu.palaces.flatMap((p) => p.mainStars).find((s) => s.name === "天同")!;
		expect(tianTong.birthSihua).toBe("科");
	});

	test("来因宫 is the palace from 寅 to 亥 whose stem equals the year stem", () => {
		const snapshot = chart();
		const laiyin = snapshot.palaces[snapshot.laiyinPalaceIndex]!;
		expect(laiyin.stem).toBe(snapshot.lunar.yearStem);
		expect(snapshot.laiyinPalaceIndex).toBeGreaterThanOrEqual(2);
	});
});

describe("ZIWEI_TABLE_SOURCES", () => {
	test("every table is marked unresolved or contested and names its upstream counterpart", () => {
		for (const [name, ref] of Object.entries(ZIWEI_TABLE_SOURCES)) {
			expect({ name, status: ["unresolved", "contested"].includes(ref.status) }).toEqual({
				name,
				status: true,
			});
			expect(ref.upstream.kind).toBe("counterpart");
			expect(ref.note.length).toBeGreaterThan(0);
		}
	});
});
