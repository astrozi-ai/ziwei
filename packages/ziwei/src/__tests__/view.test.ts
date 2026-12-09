import { BRANCHES, STEMS } from "@iching/core";
import { describe, expect, test, vi } from "vitest";
import { calculateZiweiChart, ZiweiChartError } from "../chart.ts";
import type { ZiweiChartConventions } from "../conventions.ts";
import { calculateZiweiYearlyFortune } from "../fortune.ts";
import { calculateZiweiMonthlyFortune, calculateZiweiMonthlyFortunes } from "../monthly-fortune.ts";
import { calculateZiweiEmptyPalaceBorrowing, ziweiPalaceNetwork } from "../palace-relations.ts";
import { calculateZiweiPalaceStemSihua } from "../palace-stem-sihua.ts";
import {
	branchSchema,
	stemSchema,
	type ZiweiChartSnapshot,
	ziweiChartSnapshotSchema,
} from "../snapshot.ts";
import {
	palaceLabelsFrom,
	ZIWEI_BOARD_CENTER,
	ZIWEI_BOARD_GRID,
	ZIWEI_BOARD_RING,
	ZIWEI_MAJOR_PERIOD_PALACE_LABELS,
	ZIWEI_MINOR_PERIOD_PALACE_LABELS,
	ZIWEI_MONTHLY_LABELS,
	ZIWEI_NATAL_PALACE_LABELS,
	ZIWEI_YEARLY_PALACE_LABELS,
	type ZiweiMinorStarSeries,
	ziweiBoardCenterView,
	ziweiBoardView,
	ziweiSanheLayerView,
	ziweiSihuaLayerView,
	ziweiTimingLayerView,
} from "../view/index.ts";
import {
	PUBLIC_GOLDEN_FORTUNE_AGE,
	publicGoldenChart,
	publicGoldenInputs,
} from "./public-golden.ts";

/** 本文件里的出生时刻都是按日历特征（年干、晚子时、闰月、春节前后等）挑的合成输入，不是任何人的生辰。 */

const CONVENTIONS: ZiweiChartConventions = {
	dayBoundaryRule: "late-zi-same-day",
	yearBoundary: "lunar-new-year",
	leapMonthRule: "as-current-month",
	sihuaTable: "quanji",
	brightnessTable: "quanshu",
};

const MINOR_SERIES: readonly ZiweiMinorStarSeries[] = [
	"malefic",
	"romance",
	"adjective",
	"lifecycle",
	"boshi",
	"suiqian",
	"jiangqian",
];

const GOLDEN_CHARTS: readonly ZiweiChartSnapshot[] = publicGoldenInputs().map(publicGoldenChart);

function chartAt(year: number, month: number, day: number, hour: number) {
	const at = { year, month, day, hour, minute: 0, second: 0 };
	return calculateZiweiChart({ localClock: at, gender: "female", conventions: CONVENTIONS });
}

function refusalOf(run: () => unknown): ZiweiChartError {
	try {
		run();
	} catch (caught) {
		expect(caught).toBeInstanceOf(ZiweiChartError);
		return caught as ZiweiChartError;
	}
	throw new Error("expected a ZiweiChartError");
}

function expectedMinorGroups(palace: ZiweiChartSnapshot["palaces"][number]) {
	const group = (series: ZiweiMinorStarSeries) =>
		palace.minorStars
			.filter((star) => star.series === series)
			.map((star) => ({
				name: star.name,
				series: star.series,
				brightness: star.brightness,
				birthSihua: null,
				selfSihua: [],
			}));
	return {
		malefic: group("malefic"),
		romance: group("romance"),
		adjective: group("adjective"),
		lifecycle: group("lifecycle"),
		boshi: group("boshi"),
		suiqian: group("suiqian"),
		jiangqian: group("jiangqian"),
	};
}

describe("snapshot enums — Given @iching/core 天干地支", () => {
	test("When the snapshot schema lists stems and branches, Then it uses core's order", () => {
		expect([...stemSchema.options]).toEqual([...STEMS]);
		expect([...branchSchema.options]).toEqual([...BRANCHES]);
	});
});

describe("board geometry — Given the 4×4 ziwei board", () => {
	test("When every branch is placed, Then the twelve cells are distinct and avoid the 2×2 center", () => {
		const cells = BRANCHES.map((branch) => ZIWEI_BOARD_GRID[branch]);
		expect(new Set(cells.map((cell) => `${cell.row},${cell.col}`)).size).toBe(12);
		for (const cell of cells) {
			const inCenterRows =
				cell.row >= ZIWEI_BOARD_CENTER.row &&
				cell.row < ZIWEI_BOARD_CENTER.row + ZIWEI_BOARD_CENTER.rowSpan;
			const inCenterCols =
				cell.col >= ZIWEI_BOARD_CENTER.col &&
				cell.col < ZIWEI_BOARD_CENTER.col + ZIWEI_BOARD_CENTER.colSpan;
			expect(inCenterRows && inCenterCols).toBe(false);
		}
	});

	test("When walking the ring, Then each step moves to an adjacent edge cell and wraps back to 巳", () => {
		expect([...ZIWEI_BOARD_RING].sort()).toEqual([...BRANCHES].sort());
		for (let i = 0; i < 12; i++) {
			const here = ZIWEI_BOARD_GRID[ZIWEI_BOARD_RING[i]!];
			const next = ZIWEI_BOARD_GRID[ZIWEI_BOARD_RING[(i + 1) % 12]!];
			expect(Math.abs(here.row - next.row) + Math.abs(here.col - next.col)).toBe(1);
		}
	});

	test("When the ring goes clockwise, Then branch order runs forward and the opposite palace is six steps away", () => {
		for (let i = 0; i < 12; i++) {
			const branchIndex = BRANCHES.indexOf(ZIWEI_BOARD_RING[i]!);
			const nextIndex = BRANCHES.indexOf(ZIWEI_BOARD_RING[(i + 1) % 12]!);
			const oppositeIndex = BRANCHES.indexOf(ZIWEI_BOARD_RING[(i + 6) % 12]!);
			expect((branchIndex + 1) % 12).toBe(nextIndex);
			expect((branchIndex + 6) % 12).toBe(oppositeIndex);
		}
	});

	test("When a cell sits on an edge, Then its side matches its row and column", () => {
		for (const branch of BRANCHES) {
			const cell = ZIWEI_BOARD_GRID[branch];
			const expected =
				cell.row === 0 ? "top" : cell.row === 3 ? "bottom" : cell.col === 0 ? "left" : "right";
			expect({ branch, side: cell.side }).toEqual({ branch, side: expected });
		}
	});
});

describe("palace label sets — Given an anchor palace", () => {
	test("When the label sets are read, Then each has twelve names in natal order", () => {
		for (const labels of [
			ZIWEI_MAJOR_PERIOD_PALACE_LABELS,
			ZIWEI_YEARLY_PALACE_LABELS,
			ZIWEI_MINOR_PERIOD_PALACE_LABELS,
		]) {
			expect(labels).toHaveLength(12);
		}
		expect(ZIWEI_NATAL_PALACE_LABELS[0]).toBe("命宫");
		expect(ZIWEI_MAJOR_PERIOD_PALACE_LABELS[0]).toBe("大命");
		expect(ZIWEI_YEARLY_PALACE_LABELS[11]).toBe("年父");
	});

	test("When natal labels are laid from the 命宫, Then they match the chart's palace names", () => {
		for (const snapshot of [
			chartAt(2010, 7, 1, 12),
			chartAt(2024, 2, 10, 23),
			chartAt(2015, 12, 1, 4),
		]) {
			expect(palaceLabelsFrom(ZIWEI_NATAL_PALACE_LABELS, snapshot.lifePalaceIndex)).toEqual(
				snapshot.palaces.map((palace) => palace.name),
			);
		}
	});

	test("When the anchor or the label set is out of range, Then it throws", () => {
		expect(() => palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS, 12)).toThrow(RangeError);
		expect(() => palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS, 1.5)).toThrow(RangeError);
		expect(() => palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS.slice(0, 11), 0)).toThrow(RangeError);
	});
});

describe("ziweiBoardView — Given a natal chart", () => {
	test("When the board view is built, Then it carries only the snapshot's facts in ring order", () => {
		const snapshot = chartAt(2010, 7, 1, 12);
		const view = ziweiBoardView(snapshot);
		expect(view.cells.map((cell) => cell.branch)).toEqual([...ZIWEI_BOARD_RING]);
		expect(view.center).toBe(ZIWEI_BOARD_CENTER);
		for (const cell of view.cells) {
			const palace = snapshot.palaces[cell.branchIndex]!;
			const minor = expectedMinorGroups(palace);
			expect(cell).toEqual({
				branchIndex: palace.branchIndex,
				branch: palace.branch,
				stem: palace.stem,
				position: ZIWEI_BOARD_GRID[palace.branch],
				palaceName: palace.name,
				isLifePalace: palace.branchIndex === snapshot.lifePalaceIndex,
				isBodyPalace: palace.isBodyPalace,
				isLaiyinPalace: palace.branchIndex === snapshot.laiyinPalaceIndex,
				majorPeriodAges: {
					startAge: palace.majorPeriod.startAge,
					endAge: palace.majorPeriod.endAge,
				},
				majorPeriod: {
					period: palace.majorPeriod.period,
					startAge: palace.majorPeriod.startAge,
					endAge: palace.majorPeriod.endAge,
					startYear: palace.majorPeriod.startYear,
					endYear: palace.majorPeriod.endYear,
				},
				minorPeriodAges: palace.minorPeriodAges,
				yearlyAges: palace.yearlyAges,
				stars: {
					main: palace.mainStars,
					auxiliary: palace.auxiliaryStars,
					minor,
				},
				twelveGods: {
					lifecycle: minor.lifecycle[0]?.name ?? null,
					boshi: minor.boshi[0]?.name ?? null,
					suiqian: minor.suiqian[0]?.name ?? null,
					jiangqian: minor.jiangqian[0]?.name ?? null,
				},
			});
		}
		expect(view.cells.filter((cell) => cell.isLifePalace)).toHaveLength(1);
		expect(Object.isFrozen(view.cells)).toBe(true);
	});

	test("When built for golden fixtures, Then every star, brightness, sihua, minor group and twelve-god equals the snapshot", () => {
		for (const snapshot of GOLDEN_CHARTS) {
			const view = ziweiBoardView(snapshot);
			for (const cell of view.cells) {
				const palace = snapshot.palaces[cell.branchIndex]!;
				expect(cell.stars.main).toEqual(palace.mainStars);
				expect(cell.stars.auxiliary).toEqual(palace.auxiliaryStars);
				const projectedMinorCount = MINOR_SERIES.reduce(
					(total, series) => total + cell.stars.minor[series].length,
					0,
				);
				expect(projectedMinorCount).toBe(palace.minorStars.length);
				expect(cell.stars.minor).toEqual(expectedMinorGroups(palace));
				expect(cell.twelveGods).toEqual({
					lifecycle: palace.minorStars.find((star) => star.series === "lifecycle")?.name ?? null,
					boshi: palace.minorStars.find((star) => star.series === "boshi")?.name ?? null,
					suiqian: palace.minorStars.find((star) => star.series === "suiqian")?.name ?? null,
					jiangqian: palace.minorStars.find((star) => star.series === "jiangqian")?.name ?? null,
				});
				expect(cell.twelveGods.lifecycle).not.toBeNull();
				expect(cell.twelveGods.boshi).not.toBeNull();
				expect(cell.twelveGods.suiqian).not.toBeNull();
				expect(cell.twelveGods.jiangqian).not.toBeNull();
			}
		}
	});

	test("When the chart uses the zhongzhou brightness table, Then brightness labels including 闲 copy verbatim", () => {
		const snapshot = calculateZiweiChart({
			localClock: { year: 2010, month: 7, day: 1, hour: 12, minute: 0, second: 0 },
			gender: "male",
			conventions: { ...CONVENTIONS, brightnessTable: "zhongzhou" },
		});
		const view = ziweiBoardView(snapshot);
		const snapshotBrightness = snapshot.palaces.flatMap((palace) => [
			...palace.mainStars.map((star) => `${palace.branch}:${star.name}:${star.brightness}`),
			...palace.auxiliaryStars.map((star) => `${palace.branch}:${star.name}:${star.brightness}`),
		]);
		const viewBrightness = BRANCHES.flatMap((_, branchIndex) => {
			const cell = view.cells.find((item) => item.branchIndex === branchIndex)!;
			return [
				...cell.stars.main.map((star) => `${cell.branch}:${star.name}:${star.brightness}`),
				...cell.stars.auxiliary.map((star) => `${cell.branch}:${star.name}:${star.brightness}`),
			];
		});
		expect(viewBrightness).toEqual(snapshotBrightness);
	});

	test("When the input breaks the snapshot contract, Then it throws instead of guessing", () => {
		const snapshot = chartAt(2010, 7, 1, 12);
		expect(() => ziweiBoardView({ ...snapshot, palaces: snapshot.palaces.slice(0, 11) })).toThrow();
	});
});

describe("ziweiBoardCenterView — Given golden charts", () => {
	test("When the center view is projected, Then every field and major-period sequence equals the snapshot without mutating it", () => {
		const snapshot = GOLDEN_CHARTS[0]!;
		const originalPalaceOrder = snapshot.palaces.map((palace) => palace.branchIndex);
		const center = ziweiBoardCenterView(snapshot);

		expect(snapshot.palaces.map((palace) => palace.branchIndex)).toEqual(originalPalaceOrder);
		expect(center).toEqual({
			gender: snapshot.gender,
			localClock: snapshot.clocks.local,
			lunar: snapshot.lunar,
			bureau: snapshot.bureau,
			lifeMaster: snapshot.lifeMaster,
			bodyMaster: snapshot.bodyMaster,
			lifePalaceIndex: snapshot.lifePalaceIndex,
			bodyPalaceIndex: snapshot.bodyPalaceIndex,
			laiyinPalaceIndex: snapshot.laiyinPalaceIndex,
			ziYearDouJunIndex: snapshot.ziYearDouJunIndex,
			ziYearDouJunBranch: BRANCHES[snapshot.ziYearDouJunIndex],
			birthYearSihua: snapshot.birthYearSihua,
			majorPeriodDirection: snapshot.majorPeriodDirection,
			majorPeriods: [...snapshot.palaces]
				.sort((left, right) => left.majorPeriod.period - right.majorPeriod.period)
				.map((palace) => ({
					period: palace.majorPeriod.period,
					palaceIndex: palace.branchIndex,
					branch: palace.branch,
					stem: palace.stem,
					palaceName: palace.name,
					startAge: palace.majorPeriod.startAge,
					endAge: palace.majorPeriod.endAge,
					startYear: palace.majorPeriod.startYear,
					endYear: palace.majorPeriod.endYear,
				})),
		});
		expect(center.majorPeriods.map((item) => item.period)).toEqual([
			1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
		]);
		expect(Object.isFrozen(center)).toBe(true);
		expect(Object.isFrozen(center.majorPeriods)).toBe(true);
	});
});

describe("ziweiSihuaLayerView — Given a golden chart with both inward and outward self-sihua", () => {
	const chart = GOLDEN_CHARTS.find((candidate) => {
		const directions = new Set(
			candidate.palaces.flatMap((palace) =>
				[...palace.mainStars, ...palace.auxiliaryStars].flatMap((star) =>
					star.selfSihua.map((mark) => mark.direction),
				),
			),
		);
		return directions.has("inward") && directions.has("outward");
	})!;

	test("When built without selection, Then flying sihua and self-sihua markers match calculateZiweiPalaceStemSihua and snapshot", () => {
		expect(chart).toBeDefined();
		const rootFlying = calculateZiweiPalaceStemSihua(chart);
		const layer = ziweiSihuaLayerView(chart);

		expect(layer.selectedPalaceIndex).toBeNull();
		expect(layer.selectedFlyingSihua).toEqual([]);
		expect(layer.selectedNetwork).toBeNull();
		expect(layer.palaces.map((palace) => palace.branch)).toEqual([...ZIWEI_BOARD_RING]);

		for (const palaceView of layer.palaces) {
			const rootEntry = rootFlying[palaceView.branchIndex]!;
			const snapshotPalace = chart.palaces[palaceView.branchIndex]!;
			expect(palaceView.stem).toBe(rootEntry.stem);
			expect(palaceView.palaceName).toBe(snapshotPalace.name);
			expect(palaceView.flyingSihua).toEqual(
				rootEntry.sihua.map((landing) => ({
					sourcePalaceIndex: rootEntry.palaceIndex,
					sourceBranch: rootEntry.branch,
					sourceStem: rootEntry.stem,
					targetPalaceIndex: landing.palaceIndex,
					targetBranch: BRANCHES[landing.palaceIndex],
					star: landing.star,
					sihua: landing.sihua,
				})),
			);

			const oppositeIndex = ziweiPalaceNetwork(palaceView.branchIndex).oppositePalaceIndex;
			const expectedFromRootFlying = [
				...rootEntry.sihua
					.filter((landing) => landing.palaceIndex === palaceView.branchIndex)
					.map((landing) => ({
						palaceIndex: palaceView.branchIndex,
						branch: palaceView.branch,
						star: landing.star,
						direction: "outward" as const,
						sihua: landing.sihua,
						sourcePalaceIndex: palaceView.branchIndex,
						sourceBranch: palaceView.branch,
					})),
				...rootFlying[oppositeIndex]!.sihua.filter(
					(landing) =>
						landing.palaceIndex === palaceView.branchIndex &&
						rootFlying[oppositeIndex]!.stem !== rootEntry.stem,
				).map((landing) => ({
					palaceIndex: palaceView.branchIndex,
					branch: palaceView.branch,
					star: landing.star,
					direction: "inward" as const,
					sihua: landing.sihua,
					sourcePalaceIndex: oppositeIndex,
					sourceBranch: BRANCHES[oppositeIndex]!,
				})),
			];
			const sortKey = (item: { direction: string; sihua: string; star: string }) =>
				`${item.direction}:${item.sihua}:${item.star}`;
			expect(
				[...palaceView.selfSihua].sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
			).toEqual(expectedFromRootFlying.sort((a, b) => sortKey(a).localeCompare(sortKey(b))));
		}
		expect(layer.selfSihuaMarkers).toEqual(layer.palaces.flatMap((palace) => palace.selfSihua));
		expect(layer.selfSihuaMarkers.some((marker) => marker.direction === "outward")).toBe(true);
		expect(layer.selfSihuaMarkers.some((marker) => marker.direction === "inward")).toBe(true);
	});

	test("When a palace is explicitly selected, Then selectedFlyingSihua and selectedNetwork match the root functions", () => {
		const selected = chart.lifePalaceIndex;
		const layer = ziweiSihuaLayerView(chart, { palaceIndex: selected });
		const rootFlying = calculateZiweiPalaceStemSihua(chart)[selected]!;
		const rootNetwork = ziweiPalaceNetwork(selected);

		expect(layer.selectedPalaceIndex).toBe(selected);
		expect(layer.selectedFlyingSihua).toEqual(
			rootFlying.sihua.map((landing) => ({
				sourcePalaceIndex: rootFlying.palaceIndex,
				sourceBranch: rootFlying.branch,
				sourceStem: rootFlying.stem,
				targetPalaceIndex: landing.palaceIndex,
				targetBranch: BRANCHES[landing.palaceIndex],
				star: landing.star,
				sihua: landing.sihua,
			})),
		);
		expect(layer.selectedNetwork).toEqual({
			...rootNetwork,
			branch: BRANCHES[rootNetwork.palaceIndex],
			wealthBranch: BRANCHES[rootNetwork.wealthPalaceIndex],
			careerBranch: BRANCHES[rootNetwork.careerPalaceIndex],
			oppositeBranch: BRANCHES[rootNetwork.oppositePalaceIndex],
			trineBranches: rootNetwork.trinePalaceIndexes.map((index) => BRANCHES[index]),
			squareBranches: rootNetwork.squarePalaceIndexes.map((index) => BRANCHES[index]),
			flankingBranches: rootNetwork.flankingPalaceIndexes.map((index) => BRANCHES[index]),
		});
	});

	test("When selected palaceIndex is out of range, Then it fails closed with ZIWEI_INPUT_INVALID", () => {
		for (const bad of [-1, 12, 1.5]) {
			expect(refusalOf(() => ziweiSihuaLayerView(chart, { palaceIndex: bad })).code).toBe(
				"ZIWEI_INPUT_INVALID",
			);
		}
	});
});

describe("ziweiSanheLayerView — Given a golden chart with empty palaces", () => {
	const chart = GOLDEN_CHARTS.find(
		(candidate) => calculateZiweiEmptyPalaceBorrowing(candidate).length > 0,
	)!;

	test("When an empty palace and a non-empty palace are selected, Then network and borrowing match the root functions", () => {
		expect(chart).toBeDefined();
		const rootBorrowing = calculateZiweiEmptyPalaceBorrowing(chart);
		const emptyPalaceIndex = rootBorrowing[0]!.palaceIndex;
		const occupiedPalaceIndex = chart.palaces.find(
			(palace) => palace.mainStars.length > 0,
		)!.branchIndex;

		const emptyLayer = ziweiSanheLayerView(chart, { palaceIndex: emptyPalaceIndex });
		const rootNetwork = ziweiPalaceNetwork(emptyPalaceIndex);
		expect(emptyLayer).toEqual({
			selectedPalaceIndex: emptyPalaceIndex,
			selectedBranch: BRANCHES[emptyPalaceIndex],
			network: {
				...rootNetwork,
				branch: BRANCHES[rootNetwork.palaceIndex],
				wealthBranch: BRANCHES[rootNetwork.wealthPalaceIndex],
				careerBranch: BRANCHES[rootNetwork.careerPalaceIndex],
				oppositeBranch: BRANCHES[rootNetwork.oppositePalaceIndex],
				trineBranches: rootNetwork.trinePalaceIndexes.map((index) => BRANCHES[index]),
				squareBranches: rootNetwork.squarePalaceIndexes.map((index) => BRANCHES[index]),
				flankingBranches: rootNetwork.flankingPalaceIndexes.map((index) => BRANCHES[index]),
			},
			emptyPalaceBorrowing: rootBorrowing.map((item) => ({
				palaceIndex: item.palaceIndex,
				branch: BRANCHES[item.palaceIndex],
				borrowedFromPalaceIndex: item.borrowedFromPalaceIndex,
				borrowedFromBranch: BRANCHES[item.borrowedFromPalaceIndex],
				borrowedMainStars: item.borrowedMainStars,
			})),
			selectedPalaceBorrowing: {
				palaceIndex: rootBorrowing[0]!.palaceIndex,
				branch: BRANCHES[rootBorrowing[0]!.palaceIndex],
				borrowedFromPalaceIndex: rootBorrowing[0]!.borrowedFromPalaceIndex,
				borrowedFromBranch: BRANCHES[rootBorrowing[0]!.borrowedFromPalaceIndex],
				borrowedMainStars: rootBorrowing[0]!.borrowedMainStars,
			},
		});

		const occupiedLayer = ziweiSanheLayerView(chart, { palaceIndex: occupiedPalaceIndex });
		expect(occupiedLayer.selectedPalaceBorrowing).toBeNull();
		expect(occupiedLayer.network.squarePalaceIndexes).toEqual(
			ziweiPalaceNetwork(occupiedPalaceIndex).squarePalaceIndexes,
		);
	});

	test("When palaceIndex is invalid, Then it fails closed with ZIWEI_INPUT_INVALID", () => {
		for (const bad of [-1, 12, 2.5, Number.NaN]) {
			expect(refusalOf(() => ziweiSanheLayerView(chart, { palaceIndex: bad })).code).toBe(
				"ZIWEI_INPUT_INVALID",
			);
		}
	});
});

describe("ziweiTimingLayerView — Given a golden chart and explicit timing selections", () => {
	const chart = GOLDEN_CHARTS[0]!;
	const adultYear = chart.lunar.year + PUBLIC_GOLDEN_FORTUNE_AGE - 1;
	const adultYearly = calculateZiweiYearlyFortune(chart, adultYear);
	const adultMajorIndex = adultYearly.majorPeriodPalaceIndex!;

	test("When major period, year and month are selected, Then labels, support stars and sihua badges match root functions", () => {
		const monthSelection = { month: 5, isLeapMonth: false } as const;
		const layer = ziweiTimingLayerView(chart, {
			majorPeriodPalaceIndex: adultMajorIndex,
			year: adultYear,
			month: monthSelection,
		});
		const rootMonths = calculateZiweiMonthlyFortunes(chart, adultYear);
		const rootMonth = calculateZiweiMonthlyFortune(chart, adultYear, monthSelection);
		const majorPalace = chart.palaces[adultMajorIndex]!;

		expect(layer.majorPeriod).toEqual({
			period: majorPalace.majorPeriod.period,
			palaceIndex: majorPalace.branchIndex,
			branch: majorPalace.branch,
			stem: majorPalace.stem,
			palaceName: majorPalace.name,
			startAge: majorPalace.majorPeriod.startAge,
			endAge: majorPalace.majorPeriod.endAge,
			startYear: majorPalace.majorPeriod.startYear,
			endYear: majorPalace.majorPeriod.endYear,
		});
		expect(layer.yearly).toEqual({
			year: adultYearly.year,
			stem: adultYearly.stem,
			branch: adultYearly.branch,
			age: adultYearly.age,
			palaceIndex: adultYearly.palaceIndex,
			minorPeriodPalaceIndex: adultYearly.minorPeriodPalaceIndex,
			minorPeriodBranch: BRANCHES[adultYearly.minorPeriodPalaceIndex],
			majorPeriodPalaceIndex: adultYearly.majorPeriodPalaceIndex,
			majorPeriodBranch: BRANCHES[adultMajorIndex],
			douJunPalaceIndex: adultYearly.douJunPalaceIndex,
			douJunBranch: BRANCHES[adultYearly.douJunPalaceIndex],
		});
		expect(layer.monthly).toEqual({
			year: rootMonth.year,
			month: rootMonth.month,
			label: ZIWEI_MONTHLY_LABELS[rootMonth.month - 1],
			stem: rootMonth.stem,
			branch: rootMonth.branch,
			palaceIndex: rootMonth.palaceIndex,
			palaceBranch: BRANCHES[rootMonth.palaceIndex],
		});
		expect(layer.months).toEqual(
			rootMonths.map((item) => ({
				year: item.year,
				month: item.month,
				label: ZIWEI_MONTHLY_LABELS[item.month - 1],
				stem: item.stem,
				branch: item.branch,
				palaceIndex: item.palaceIndex,
				palaceBranch: BRANCHES[item.palaceIndex],
			})),
		);

		const expectedMajorLabels = palaceLabelsFrom(ZIWEI_MAJOR_PERIOD_PALACE_LABELS, adultMajorIndex);
		const expectedYearlyLabels = palaceLabelsFrom(
			ZIWEI_YEARLY_PALACE_LABELS,
			adultYearly.palaceIndex,
		);
		const expectedMinorLabels = palaceLabelsFrom(
			ZIWEI_MINOR_PERIOD_PALACE_LABELS,
			adultYearly.minorPeriodPalaceIndex,
		);
		const expectedMonthlyLabels = new Map(
			rootMonths.map((item) => [item.palaceIndex, ZIWEI_MONTHLY_LABELS[item.month - 1]]),
		);

		const birthStarPalace = new Map<string, number>();
		for (const palace of chart.palaces) {
			for (const star of [...palace.mainStars, ...palace.auxiliaryStars]) {
				birthStarPalace.set(star.name, palace.branchIndex);
			}
		}
		expect(layer.sihuaBySource.birth).toEqual([
			{
				source: "birth",
				sihua: "禄",
				star: chart.birthYearSihua.lu,
				palaceIndex: birthStarPalace.get(chart.birthYearSihua.lu),
				branch: BRANCHES[birthStarPalace.get(chart.birthYearSihua.lu)!],
			},
			{
				source: "birth",
				sihua: "权",
				star: chart.birthYearSihua.quan,
				palaceIndex: birthStarPalace.get(chart.birthYearSihua.quan),
				branch: BRANCHES[birthStarPalace.get(chart.birthYearSihua.quan)!],
			},
			{
				source: "birth",
				sihua: "科",
				star: chart.birthYearSihua.ke,
				palaceIndex: birthStarPalace.get(chart.birthYearSihua.ke),
				branch: BRANCHES[birthStarPalace.get(chart.birthYearSihua.ke)!],
			},
			{
				source: "birth",
				sihua: "忌",
				star: chart.birthYearSihua.ji,
				palaceIndex: birthStarPalace.get(chart.birthYearSihua.ji),
				branch: BRANCHES[birthStarPalace.get(chart.birthYearSihua.ji)!],
			},
		]);
		expect(layer.sihuaBySource.major).toEqual(
			majorPalace.majorPeriod.sihua.map((landing) => ({
				source: "major",
				sihua: landing.sihua,
				star: landing.star,
				palaceIndex: landing.palaceIndex,
				branch: BRANCHES[landing.palaceIndex],
			})),
		);
		expect(layer.sihuaBySource.yearly).toEqual(
			adultYearly.sihua.map((landing) => ({
				source: "yearly",
				sihua: landing.sihua,
				star: landing.star,
				palaceIndex: landing.palaceIndex,
				branch: BRANCHES[landing.palaceIndex],
			})),
		);
		expect(layer.sihuaBySource.monthly).toEqual(
			rootMonth.sihua.map((landing) => ({
				source: "monthly",
				sihua: landing.sihua,
				star: landing.star,
				palaceIndex: landing.palaceIndex,
				branch: BRANCHES[landing.palaceIndex],
			})),
		);

		expect(layer.palaces.map((palace) => palace.branch)).toEqual([...ZIWEI_BOARD_RING]);
		for (const palaceView of layer.palaces) {
			const idx = palaceView.branchIndex;
			expect(palaceView.majorLabel).toBe(expectedMajorLabels[idx]);
			expect(palaceView.yearlyLabel).toBe(expectedYearlyLabels[idx]);
			expect(palaceView.minorLabel).toBe(expectedMinorLabels[idx]);
			expect(palaceView.monthlyLabel).toBe(expectedMonthlyLabels.get(idx));
			expect(palaceView.supportStars).toEqual([
				...majorPalace.majorPeriod.supportStars
					.filter((item) => item.palaceIndex === idx)
					.map((item) => ({ ...item, source: "major", branch: BRANCHES[idx] })),
				...adultYearly.supportStars
					.filter((item) => item.palaceIndex === idx)
					.map((item) => ({ ...item, source: "yearly", branch: BRANCHES[idx] })),
			]);
			expect(palaceView.sihuaBadges).toEqual(
				[
					...layer.sihuaBySource.birth,
					...layer.sihuaBySource.major,
					...layer.sihuaBySource.yearly,
					...layer.sihuaBySource.monthly,
				].filter((badge) => badge.palaceIndex === idx),
			);
		}
	});

	test("When month is omitted, Then monthly selection is null while yearly monthly labels still project", () => {
		const layer = ziweiTimingLayerView(chart, {
			majorPeriodPalaceIndex: adultMajorIndex,
			year: adultYear,
		});
		expect(layer.monthly).toBeNull();
		expect(layer.sihuaBySource.monthly).toEqual([]);
		expect(layer.months).toHaveLength(12);
		expect(layer.palaces.every((palace) => palace.monthlyLabel !== null)).toBe(true);
		expect(
			layer.palaces.every((palace) =>
				palace.sihuaBadges.every((badge) => badge.source !== "monthly"),
			),
		).toBe(true);
	});

	test("When a childhood year has no major period, Then major fields stay null without inventing a default", () => {
		const birthYear = chart.lunar.year;
		const layer = ziweiTimingLayerView(chart, { majorPeriodPalaceIndex: null, year: birthYear });
		expect(layer.majorPeriod).toBeNull();
		expect(layer.yearly?.age).toBe(1);
		expect(layer.yearly?.majorPeriodPalaceIndex).toBeNull();
		expect(layer.yearly?.majorPeriodBranch).toBeNull();
		expect(layer.sihuaBySource.major).toEqual([]);
		expect(layer.palaces.every((palace) => palace.majorLabel === null)).toBe(true);
		expect(
			layer.palaces.every((palace) =>
				palace.supportStars.every((star) => star.source === "yearly"),
			),
		).toBe(true);
	});

	test("When only a major period is selected, Then yearly and monthly fields stay null", () => {
		const layer = ziweiTimingLayerView(chart, {
			majorPeriodPalaceIndex: adultMajorIndex,
			year: null,
		});
		expect(layer.majorPeriod?.palaceIndex).toBe(adultMajorIndex);
		expect(layer.yearly).toBeNull();
		expect(layer.monthly).toBeNull();
		expect(layer.months).toEqual([]);
		expect(layer.sihuaBySource.yearly).toEqual([]);
		expect(layer.sihuaBySource.monthly).toEqual([]);
		expect(
			layer.palaces.every(
				(palace) =>
					palace.majorLabel !== null &&
					palace.yearlyLabel === null &&
					palace.minorLabel === null &&
					palace.monthlyLabel === null &&
					palace.supportStars.every((star) => star.source === "major"),
			),
		).toBe(true);
	});

	test("When the explicitly selected major palace differs from the yearly major palace, Then major outputs follow the explicit palace while yearly outputs keep the yearly major palace", () => {
		const explicitMajorIndex = (adultMajorIndex + 1) % 12;
		expect(explicitMajorIndex).not.toBe(adultYearly.majorPeriodPalaceIndex);
		const explicitMajorPalace = chart.palaces[explicitMajorIndex]!;
		const rootMonths = calculateZiweiMonthlyFortunes(chart, adultYear);
		const expectedMonthlyLabels = new Map(
			rootMonths.map((item) => [item.palaceIndex, ZIWEI_MONTHLY_LABELS[item.month - 1]]),
		);
		const expectedMajorLabels = palaceLabelsFrom(
			ZIWEI_MAJOR_PERIOD_PALACE_LABELS,
			explicitMajorIndex,
		);

		const layer = ziweiTimingLayerView(chart, {
			majorPeriodPalaceIndex: explicitMajorIndex,
			year: adultYear,
		});

		expect(layer.majorPeriod).toEqual({
			period: explicitMajorPalace.majorPeriod.period,
			palaceIndex: explicitMajorIndex,
			branch: explicitMajorPalace.branch,
			stem: explicitMajorPalace.stem,
			palaceName: explicitMajorPalace.name,
			startAge: explicitMajorPalace.majorPeriod.startAge,
			endAge: explicitMajorPalace.majorPeriod.endAge,
			startYear: explicitMajorPalace.majorPeriod.startYear,
			endYear: explicitMajorPalace.majorPeriod.endYear,
		});
		expect(layer.yearly?.majorPeriodPalaceIndex).toBe(adultYearly.majorPeriodPalaceIndex);
		expect(layer.yearly?.majorPeriodBranch).toBe(BRANCHES[adultMajorIndex]);
		expect(layer.sihuaBySource.major).toEqual(
			explicitMajorPalace.majorPeriod.sihua.map((landing) => ({
				source: "major",
				sihua: landing.sihua,
				star: landing.star,
				palaceIndex: landing.palaceIndex,
				branch: BRANCHES[landing.palaceIndex],
			})),
		);
		for (const palaceView of layer.palaces) {
			const idx = palaceView.branchIndex;
			expect(palaceView.majorLabel).toBe(expectedMajorLabels[idx]);
			expect(palaceView.monthlyLabel).toBe(expectedMonthlyLabels.get(idx));
			expect(palaceView.supportStars.filter((star) => star.source === "major")).toEqual(
				explicitMajorPalace.majorPeriod.supportStars
					.filter((item) => item.palaceIndex === idx)
					.map((item) => ({ ...item, source: "major", branch: BRANCHES[idx] })),
			);
		}
	});

	test("When selection is invalid or passes a leap month, Then it fails closed with ZiweiChartError", () => {
		expect(
			refusalOf(() => ziweiTimingLayerView(chart, { majorPeriodPalaceIndex: 12, year: adultYear }))
				.code,
		).toBe("ZIWEI_INPUT_INVALID");
		expect(
			refusalOf(() =>
				ziweiTimingLayerView(chart, {
					majorPeriodPalaceIndex: adultMajorIndex,
					year: null,
					month: { month: 1, isLeapMonth: false },
				}),
			).code,
		).toBe("ZIWEI_INPUT_INVALID");
		expect(
			refusalOf(() =>
				ziweiTimingLayerView(chart, {
					majorPeriodPalaceIndex: adultMajorIndex,
					year: chart.lunar.year - 1,
				}),
			).code,
		).toBe("ZIWEI_INPUT_INVALID");
		expect(
			refusalOf(() =>
				ziweiTimingLayerView(chart, {
					majorPeriodPalaceIndex: adultMajorIndex,
					year: adultYear,
					month: { month: 0, isLeapMonth: false },
				}),
			).code,
		).toBe("ZIWEI_INPUT_INVALID");
		expect(
			refusalOf(() =>
				ziweiTimingLayerView(chart, {
					majorPeriodPalaceIndex: adultMajorIndex,
					year: adultYear,
					month: { month: 13, isLeapMonth: false },
				}),
			).code,
		).toBe("ZIWEI_INPUT_INVALID");
		expect(
			refusalOf(() =>
				ziweiTimingLayerView(chart, {
					majorPeriodPalaceIndex: adultMajorIndex,
					year: adultYear,
					month: { month: 5, isLeapMonth: "no" as unknown as boolean },
				}),
			).code,
		).toBe("ZIWEI_INPUT_INVALID");
		expect(
			refusalOf(() =>
				ziweiTimingLayerView(chart, {
					majorPeriodPalaceIndex: adultMajorIndex,
					year: adultYear,
					month: { month: 5, isLeapMonth: true },
				}),
			).code,
		).toBe("ZIWEI_CONVENTION_UNSUPPORTED");
	});
});

describe("snapshot validation boundaries — Given every public view entrypoint", () => {
	const chart = GOLDEN_CHARTS[0]!;
	const year = chart.lunar.year + PUBLIC_GOLDEN_FORTUNE_AGE - 1;
	const majorIndex = calculateZiweiYearlyFortune(chart, year).majorPeriodPalaceIndex!;
	const malformed = { ...chart, palaces: chart.palaces.slice(0, 11) } as ZiweiChartSnapshot;

	test.each([
		{ name: "ziweiBoardView", expectedParses: 1, run: () => ziweiBoardView(chart) },
		{ name: "ziweiBoardCenterView", expectedParses: 1, run: () => ziweiBoardCenterView(chart) },
		{
			name: "ziweiSihuaLayerView",
			expectedParses: 1,
			run: () => ziweiSihuaLayerView(chart, { palaceIndex: chart.lifePalaceIndex }),
		},
		{
			name: "ziweiSanheLayerView",
			expectedParses: 1,
			run: () => ziweiSanheLayerView(chart, { palaceIndex: chart.lifePalaceIndex }),
		},
		{
			name: "ziweiTimingLayerView (major only)",
			expectedParses: 1,
			run: () => ziweiTimingLayerView(chart, { majorPeriodPalaceIndex: majorIndex, year: null }),
		},
		{
			name: "ziweiTimingLayerView (year without month)",
			expectedParses: 2,
			run: () => ziweiTimingLayerView(chart, { majorPeriodPalaceIndex: majorIndex, year }),
		},
		{
			name: "ziweiTimingLayerView (year with month)",
			expectedParses: 2,
			run: () =>
				ziweiTimingLayerView(chart, {
					majorPeriodPalaceIndex: majorIndex,
					year,
					month: { month: 5, isLeapMonth: false },
				}),
		},
	])(
		"When $name runs on a valid golden chart, Then schema validation runs $expectedParses time(s) with no redundant view parse",
		({ expectedParses, run }) => {
			const parseSpy = vi.spyOn(ziweiChartSnapshotSchema, "parse");
			const safeParseSpy = vi.spyOn(ziweiChartSnapshotSchema, "safeParse");
			try {
				run();
				expect(parseSpy.mock.calls.length + safeParseSpy.mock.calls.length).toBe(expectedParses);
			} finally {
				parseSpy.mockRestore();
				safeParseSpy.mockRestore();
			}
		},
	);

	test.each([
		{ name: "ziweiBoardView", run: () => ziweiBoardView(malformed) },
		{ name: "ziweiBoardCenterView", run: () => ziweiBoardCenterView(malformed) },
		{ name: "ziweiSihuaLayerView", run: () => ziweiSihuaLayerView(malformed) },
		{
			name: "ziweiSanheLayerView",
			run: () => ziweiSanheLayerView(malformed, { palaceIndex: 0 }),
		},
		{
			name: "ziweiTimingLayerView (major only)",
			run: () => ziweiTimingLayerView(malformed, { majorPeriodPalaceIndex: 0, year: null }),
		},
		{
			name: "ziweiTimingLayerView (natal only)",
			run: () => ziweiTimingLayerView(malformed, { majorPeriodPalaceIndex: null, year: null }),
		},
		{
			name: "ziweiTimingLayerView (with year)",
			run: () => ziweiTimingLayerView(malformed, { majorPeriodPalaceIndex: 0, year }),
		},
	])(
		"When $name receives a malformed snapshot, Then it throws instead of accepting it",
		({ run }) => {
			expect(run).toThrow();
		},
	);
});

describe("pure JSON serialization — Given all view outputs", () => {
	test("When serialized and parsed back, Then board, center, sihua, sanhe and timing views round-trip identically", () => {
		const chart = GOLDEN_CHARTS[0]!;
		const year = chart.lunar.year + PUBLIC_GOLDEN_FORTUNE_AGE - 1;
		const majorIndex = calculateZiweiYearlyFortune(chart, year).majorPeriodPalaceIndex!;
		const bundle = {
			board: ziweiBoardView(chart),
			center: ziweiBoardCenterView(chart),
			sihua: ziweiSihuaLayerView(chart, { palaceIndex: chart.lifePalaceIndex }),
			sanhe: ziweiSanheLayerView(chart, { palaceIndex: chart.lifePalaceIndex }),
			timing: ziweiTimingLayerView(chart, {
				majorPeriodPalaceIndex: majorIndex,
				year,
				month: { month: 3, isLeapMonth: false },
			}),
		};
		expect(JSON.parse(JSON.stringify(bundle))).toEqual(bundle);
	});
});
