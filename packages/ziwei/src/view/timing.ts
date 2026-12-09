import { BRANCHES } from "@iching/core";
import { ZiweiChartError } from "../chart.ts";
import { calculateZiweiYearlyFortune, type ZiweiYearlyFortune } from "../fortune.ts";
import {
	calculateZiweiMonthlyFortunes,
	type ZiweiLunarMonth,
	type ZiweiMonthlyFortune,
} from "../monthly-fortune.ts";
import { starPalaceOf } from "../palace-stem-sihua.ts";
import {
	ziweiChartSnapshotSchema,
	type ZiweiChartSnapshot,
	type ZiweiPalace,
} from "../snapshot.ts";
import {
	branchAt,
	palaceLabelsFrom,
	ZIWEI_BOARD_RING,
	ZIWEI_MAJOR_PERIOD_PALACE_LABELS,
	ZIWEI_MINOR_PERIOD_PALACE_LABELS,
	ZIWEI_YEARLY_PALACE_LABELS,
} from "./board.ts";
import type {
	ZiweiMonthlyLabel,
	ZiweiSihua,
	ZiweiTimingLayerView,
	ZiweiTimingMajorPeriodView,
	ZiweiTimingMonthlyView,
	ZiweiTimingPalaceView,
	ZiweiTimingSelection,
	ZiweiTimingSihuaBadge,
	ZiweiTimingSihuaBySource,
	ZiweiTimingSihuaSource,
	ZiweiTimingSupportStarView,
	ZiweiTimingYearlyView,
} from "./types.ts";

function parseChartSnapshot(chart: ZiweiChartSnapshot): ZiweiChartSnapshot {
	const parsed = ziweiChartSnapshotSchema.safeParse(chart);
	if (!parsed.success) {
		throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "chart 不合快照契约", {
			issues: parsed.error.issues,
		});
	}
	return parsed.data;
}

function assertPalaceIndex(palaceIndex: number, label: string): number {
	if (!Number.isInteger(palaceIndex) || palaceIndex < 0 || palaceIndex > 11) {
		throw new ZiweiChartError("ZIWEI_INPUT_INVALID", `${label}须为 0..11 的地支下标`, {
			palaceIndex,
		});
	}
	return palaceIndex;
}

function assertValidLunarMonth(year: number, lunarMonth: ZiweiLunarMonth): ZiweiLunarMonth {
	const { month, isLeapMonth } = lunarMonth;
	if (!Number.isInteger(month) || month < 1 || month > 12) {
		throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "流月须为 1..12 的整数月序", { month });
	}
	if (typeof isLeapMonth !== "boolean") {
		throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "流月须声明是否闰月", { isLeapMonth });
	}
	if (isLeapMonth) {
		throw new ZiweiChartError("ZIWEI_CONVENTION_UNSUPPORTED", "闰月的流月排法尚未裁定，暂不支持", {
			year,
			month,
			isLeapMonth,
		});
	}
	return lunarMonth;
}

function selectMonthlyFromYear(
	months: readonly ZiweiMonthlyFortune[],
	year: number,
	lunarMonth: ZiweiLunarMonth,
): ZiweiMonthlyFortune {
	const validated = assertValidLunarMonth(year, lunarMonth);
	const found = months.find((item) => item.month === validated.month);
	if (found === undefined) {
		throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "流月月序越界", { month: validated.month });
	}
	return found;
}

function birthSihuaBadgesOf(chart: ZiweiChartSnapshot): readonly ZiweiTimingSihuaBadge[] {
	const starPalace = starPalaceOf(chart);
	const pairs: readonly (readonly [ZiweiSihua, string])[] = [
		["禄", chart.birthYearSihua.lu],
		["权", chart.birthYearSihua.quan],
		["科", chart.birthYearSihua.ke],
		["忌", chart.birthYearSihua.ji],
	];
	return Object.freeze(
		pairs.map(([sihua, star]) => {
			const palaceIndex = starPalace.get(star);
			if (palaceIndex === undefined) {
				throw new ZiweiChartError("ZIWEI_INPUT_INVALID", `生年化${sihua}的星（${star}）不在盘上`, {
					sihua,
					star,
				});
			}
			return Object.freeze({
				source: "birth" as const,
				sihua,
				star,
				palaceIndex,
				branch: branchAt(palaceIndex),
			});
		}),
	);
}

function projectSihuaBadges(
	source: ZiweiTimingSihuaSource,
	landings: readonly {
		readonly sihua: ZiweiSihua;
		readonly star: string;
		readonly palaceIndex: number;
	}[],
): readonly ZiweiTimingSihuaBadge[] {
	return Object.freeze(
		landings.map((landing) =>
			Object.freeze({
				source,
				sihua: landing.sihua,
				star: landing.star,
				palaceIndex: landing.palaceIndex,
				branch: branchAt(landing.palaceIndex),
			}),
		),
	);
}

function projectSupportStars(
	source: "major" | "yearly",
	landings: readonly {
		readonly name: string;
		readonly star: ZiweiTimingSupportStarView["star"];
		readonly palaceIndex: number;
	}[],
): readonly ZiweiTimingSupportStarView[] {
	return Object.freeze(
		landings.map((landing) =>
			Object.freeze({
				source,
				name: landing.name,
				star: landing.star,
				palaceIndex: landing.palaceIndex,
				branch: branchAt(landing.palaceIndex),
			}),
		),
	);
}

function monthlyLabelFor(
	month: number,
	monthlyLabels: readonly ZiweiMonthlyLabel[],
): ZiweiMonthlyLabel {
	const label = monthlyLabels[month - 1];
	if (label === undefined) {
		throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "流月月序越界", { month });
	}
	return label;
}

function projectMonthlyView(
	monthly: ZiweiMonthlyFortune,
	monthlyLabels: readonly ZiweiMonthlyLabel[],
): ZiweiTimingMonthlyView {
	return Object.freeze({
		year: monthly.year,
		month: monthly.month,
		label: monthlyLabelFor(monthly.month, monthlyLabels),
		stem: monthly.stem,
		branch: monthly.branch,
		palaceIndex: monthly.palaceIndex,
		palaceBranch: branchAt(monthly.palaceIndex),
	});
}

function monthlyLabelsByPalaceOf(
	months: readonly ZiweiMonthlyFortune[],
	monthlyLabels: readonly ZiweiMonthlyLabel[],
): ReadonlyMap<number, ZiweiMonthlyLabel> {
	const byPalace = new Map<number, ZiweiMonthlyLabel>();
	for (const item of months) {
		byPalace.set(item.palaceIndex, monthlyLabelFor(item.month, monthlyLabels));
	}
	return byPalace;
}

function resolveMajorPalace(
	chart: ZiweiChartSnapshot,
	majorPeriodPalaceIndex: number | null,
): ZiweiPalace | null {
	if (majorPeriodPalaceIndex === null) return null;
	const index = assertPalaceIndex(majorPeriodPalaceIndex, "大限宫位");
	const palace = chart.palaces[index];
	if (palace === undefined) {
		throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "chart 缺少所选大限宫", {
			majorPeriodPalaceIndex: index,
		});
	}
	return palace;
}

function projectMajorSummary(palace: ZiweiPalace | null): ZiweiTimingMajorPeriodView | null {
	if (palace === null) return null;
	return Object.freeze({
		period: palace.majorPeriod.period,
		palaceIndex: palace.branchIndex,
		branch: palace.branch,
		stem: palace.stem,
		palaceName: palace.name,
		startAge: palace.majorPeriod.startAge,
		endAge: palace.majorPeriod.endAge,
		startYear: palace.majorPeriod.startYear,
		endYear: palace.majorPeriod.endYear,
	});
}

function projectYearlySummary(yearly: ZiweiYearlyFortune | null): ZiweiTimingYearlyView | null {
	if (yearly === null) return null;
	return Object.freeze({
		year: yearly.year,
		stem: yearly.stem,
		branch: yearly.branch,
		age: yearly.age,
		palaceIndex: yearly.palaceIndex,
		minorPeriodPalaceIndex: yearly.minorPeriodPalaceIndex,
		minorPeriodBranch: branchAt(yearly.minorPeriodPalaceIndex),
		majorPeriodPalaceIndex: yearly.majorPeriodPalaceIndex,
		majorPeriodBranch:
			yearly.majorPeriodPalaceIndex === null ? null : branchAt(yearly.majorPeriodPalaceIndex),
		douJunPalaceIndex: yearly.douJunPalaceIndex,
		douJunBranch: branchAt(yearly.douJunPalaceIndex),
	});
}

function projectTimingSihuaBySource(
	chart: ZiweiChartSnapshot,
	majorPalace: ZiweiPalace | null,
	yearly: ZiweiYearlyFortune | null,
	monthly: ZiweiMonthlyFortune | null,
): ZiweiTimingSihuaBySource {
	return Object.freeze({
		birth: birthSihuaBadgesOf(chart),
		major:
			majorPalace === null
				? Object.freeze([])
				: projectSihuaBadges("major", majorPalace.majorPeriod.sihua),
		yearly: yearly === null ? Object.freeze([]) : projectSihuaBadges("yearly", yearly.sihua),
		monthly: monthly === null ? Object.freeze([]) : projectSihuaBadges("monthly", monthly.sihua),
	});
}

function projectTimingPalaces(input: {
	majorPalace: ZiweiPalace | null;
	yearly: ZiweiYearlyFortune | null;
	monthlyRawList: readonly ZiweiMonthlyFortune[];
	monthlyLabelTable: readonly ZiweiMonthlyLabel[];
	sihuaBySource: ZiweiTimingSihuaBySource;
}): readonly ZiweiTimingPalaceView[] {
	const majorLabels =
		input.majorPalace === null
			? null
			: palaceLabelsFrom(ZIWEI_MAJOR_PERIOD_PALACE_LABELS, input.majorPalace.branchIndex);
	const yearlyLabels =
		input.yearly === null
			? null
			: palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS, input.yearly.palaceIndex);
	const minorLabels =
		input.yearly === null
			? null
			: palaceLabelsFrom(ZIWEI_MINOR_PERIOD_PALACE_LABELS, input.yearly.minorPeriodPalaceIndex);
	const monthlyLabelsByPalace = monthlyLabelsByPalaceOf(
		input.monthlyRawList,
		input.monthlyLabelTable,
	);

	const allSupport = [
		...(input.majorPalace === null
			? []
			: projectSupportStars("major", input.majorPalace.majorPeriod.supportStars)),
		...(input.yearly === null ? [] : projectSupportStars("yearly", input.yearly.supportStars)),
	];
	const allBadges = [
		...input.sihuaBySource.birth,
		...input.sihuaBySource.major,
		...input.sihuaBySource.yearly,
		...input.sihuaBySource.monthly,
	];

	return Object.freeze(
		ZIWEI_BOARD_RING.map((branch) => {
			const branchIndex = BRANCHES.indexOf(branch);
			return Object.freeze({
				branchIndex,
				branch,
				majorLabel: majorLabels?.[branchIndex] ?? null,
				yearlyLabel: yearlyLabels?.[branchIndex] ?? null,
				minorLabel: minorLabels?.[branchIndex] ?? null,
				monthlyLabel: monthlyLabelsByPalace.get(branchIndex) ?? null,
				supportStars: Object.freeze(allSupport.filter((item) => item.palaceIndex === branchIndex)),
				sihuaBadges: Object.freeze(allBadges.filter((item) => item.palaceIndex === branchIndex)),
			});
		}),
	);
}

function assembleTimingLayer(input: {
	chart: ZiweiChartSnapshot;
	majorPalace: ZiweiPalace | null;
	yearlyRaw: ZiweiYearlyFortune | null;
	monthlyRawList: readonly ZiweiMonthlyFortune[];
	selectedMonthlyRaw: ZiweiMonthlyFortune | null;
	monthlyLabelTable: readonly ZiweiMonthlyLabel[];
}): ZiweiTimingLayerView {
	const sihuaBySource = projectTimingSihuaBySource(
		input.chart,
		input.majorPalace,
		input.yearlyRaw,
		input.selectedMonthlyRaw,
	);
	const palaces = projectTimingPalaces({
		majorPalace: input.majorPalace,
		yearly: input.yearlyRaw,
		monthlyRawList: input.monthlyRawList,
		monthlyLabelTable: input.monthlyLabelTable,
		sihuaBySource,
	});
	return Object.freeze({
		majorPeriod: projectMajorSummary(input.majorPalace),
		yearly: projectYearlySummary(input.yearlyRaw),
		monthly:
			input.selectedMonthlyRaw === null
				? null
				: projectMonthlyView(input.selectedMonthlyRaw, input.monthlyLabelTable),
		months: Object.freeze(
			input.monthlyRawList.map((item) => projectMonthlyView(item, input.monthlyLabelTable)),
		),
		sihuaBySource,
		palaces,
	});
}

/** 内部实现：`index.ts` 将 `ZIWEI_MONTHLY_LABELS` 注入后以 `ziweiTimingLayerView` 对外导出。 */
export function buildTimingLayerView(
	chart: ZiweiChartSnapshot,
	selection: ZiweiTimingSelection,
	monthlyLabelTable: readonly ZiweiMonthlyLabel[],
): ZiweiTimingLayerView {
	const rawMonth = selection.month ?? null;
	if (selection.year === null) {
		const snapshot = parseChartSnapshot(chart);
		if (rawMonth !== null) {
			throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "选择流月时须同时提供流年 year", {
				month: rawMonth,
			});
		}
		const majorPalace = resolveMajorPalace(snapshot, selection.majorPeriodPalaceIndex);
		return assembleTimingLayer({
			chart: snapshot,
			majorPalace,
			yearlyRaw: null,
			monthlyRawList: [],
			selectedMonthlyRaw: null,
			monthlyLabelTable,
		});
	}

	const yearlyRaw = calculateZiweiYearlyFortune(chart, selection.year);
	const majorPalace = resolveMajorPalace(chart, selection.majorPeriodPalaceIndex);
	if (rawMonth !== null) assertValidLunarMonth(selection.year, rawMonth);
	const monthlyRawList = calculateZiweiMonthlyFortunes(chart, selection.year);
	const selectedMonthlyRaw =
		rawMonth === null ? null : selectMonthlyFromYear(monthlyRawList, selection.year, rawMonth);
	return assembleTimingLayer({
		chart,
		majorPalace,
		yearlyRaw,
		monthlyRawList,
		selectedMonthlyRaw,
		monthlyLabelTable,
	});
}
