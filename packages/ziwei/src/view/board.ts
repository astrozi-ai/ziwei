import { BRANCHES, type BranchName } from "@iching/core";
import { ZiweiChartError } from "../chart.ts";
import { PALACE_NAMES } from "../constants/basic-elements.ts";
import {
	ziweiChartSnapshotSchema,
	type ZiweiChartSnapshot,
	type ZiweiPalace,
} from "../snapshot.ts";
import type {
	ZiweiBoardAuxiliaryStar,
	ZiweiBoardCell,
	ZiweiBoardCellPosition,
	ZiweiBoardCenterBounds,
	ZiweiBoardCenterView,
	ZiweiBoardMainStar,
	ZiweiBoardMajorPeriodSummary,
	ZiweiBoardMinorStar,
	ZiweiBoardMinorStarGroups,
	ZiweiBoardSide,
	ZiweiBoardTwelveGods,
	ZiweiBoardView,
	ZiweiMinorStarSeries,
	ZiweiSelfSihuaMark,
} from "./types.ts";

const EMPTY_SELF_SIHUA: readonly ZiweiSelfSihuaMark[] = Object.freeze([]);

/** 内部工具：取 0..11 地支下标对应的地支名，越界直接拒绝。 */
export function branchAt(index: number): BranchName {
	const branch = BRANCHES[index];
	if (branch === undefined) {
		throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "宫位须为 0..11 的地支下标", {
			palaceIndex: index,
		});
	}
	return branch;
}

function at(row: number, col: number, side: ZiweiBoardSide): ZiweiBoardCellPosition {
	return Object.freeze({ row, col, side });
}

/**
 * 4×4 盘面上各地支宫的格子（0 起，row 从上往下，col 从左往右）：巳午未申在上排，寅丑子亥在下排，
 * 辰卯在左列，酉戌在右列。
 */
export const ZIWEI_BOARD_GRID: Readonly<Record<BranchName, ZiweiBoardCellPosition>> = Object.freeze(
	{
		巳: at(0, 0, "top"),
		午: at(0, 1, "top"),
		未: at(0, 2, "top"),
		申: at(0, 3, "top"),
		辰: at(1, 0, "left"),
		酉: at(1, 3, "right"),
		卯: at(2, 0, "left"),
		戌: at(2, 3, "right"),
		寅: at(3, 0, "bottom"),
		丑: at(3, 1, "bottom"),
		子: at(3, 2, "bottom"),
		亥: at(3, 3, "bottom"),
	},
);

/** 盘心：占第 1、2 行与第 1、2 列。 */
export const ZIWEI_BOARD_CENTER: ZiweiBoardCenterBounds = Object.freeze({
	row: 1,
	col: 1,
	rowSpan: 2,
	colSpan: 2,
});

/** 沿盘边顺时针走一圈的地支序，从左上角巳起；相隔 6 位即对宫。 */
export const ZIWEI_BOARD_RING: readonly BranchName[] = Object.freeze([
	"巳",
	"午",
	"未",
	"申",
	"酉",
	"戌",
	"亥",
	"子",
	"丑",
	"寅",
	"卯",
	"辰",
]);

/** 本命宫名，0 命宫 … 11 父母，从命宫起逆数。 */
export const ZIWEI_NATAL_PALACE_LABELS = PALACE_NAMES;

/** 大限十二宫名，从所行大限宫起逆数。 */
export const ZIWEI_MAJOR_PERIOD_PALACE_LABELS = Object.freeze([
	"大命",
	"大兄",
	"大妻",
	"大子",
	"大财",
	"大疾",
	"大迁",
	"大友",
	"大官",
	"大田",
	"大福",
	"大父",
] as const);

/** 流年十二宫名，从流年命宫（流年地支所在宫）起逆数。 */
export const ZIWEI_YEARLY_PALACE_LABELS = Object.freeze([
	"年命",
	"年兄",
	"年妻",
	"年子",
	"年财",
	"年疾",
	"年迁",
	"年友",
	"年官",
	"年田",
	"年福",
	"年父",
] as const);

/** 小限十二宫名，从当年小限宫起逆数。 */
export const ZIWEI_MINOR_PERIOD_PALACE_LABELS = Object.freeze([
	"小限",
	"小兄",
	"小妻",
	"小子",
	"小财",
	"小疾",
	"小迁",
	"小友",
	"小官",
	"小田",
	"小福",
	"小父",
] as const);

/**
 * 把一套十二宫名按锚宫排到十二地支宫上：锚宫得第 0 个名字，其余逆数（与本命宫名同一走法）。
 * 返回按地支下标（0=子 … 11=亥）排的 12 个名字。
 */
export function palaceLabelsFrom<T extends string>(
	labels: readonly T[],
	anchorBranchIndex: number,
): T[] {
	if (labels.length !== 12) throw new RangeError(`宫名表须有 12 项，收到 ${labels.length}`);
	if (!Number.isInteger(anchorBranchIndex) || anchorBranchIndex < 0 || anchorBranchIndex > 11) {
		throw new RangeError(`锚宫下标须为 0..11 的整数，收到 ${anchorBranchIndex}`);
	}
	return BRANCHES.map((_, branchIndex) => {
		const label = labels[(anchorBranchIndex - branchIndex + 12) % 12];
		if (label === undefined) throw new RangeError("宫名表缺项");
		return label;
	});
}

function freezeSelfSihua(
	items: readonly {
		readonly direction: "outward" | "inward";
		readonly sihua: "禄" | "权" | "科" | "忌";
	}[],
): readonly ZiweiSelfSihuaMark[] {
	if (items.length === 0) return EMPTY_SELF_SIHUA;
	return Object.freeze(
		items.map((item) => Object.freeze({ direction: item.direction, sihua: item.sihua })),
	);
}

function projectMainStar(star: ZiweiPalace["mainStars"][number]): ZiweiBoardMainStar {
	return Object.freeze({
		name: star.name,
		brightness: star.brightness,
		birthSihua: star.birthSihua,
		selfSihua: freezeSelfSihua(star.selfSihua),
	});
}

function projectAuxiliaryStar(
	star: ZiweiPalace["auxiliaryStars"][number],
): ZiweiBoardAuxiliaryStar {
	return Object.freeze({
		name: star.name,
		brightness: star.brightness,
		birthSihua: star.birthSihua,
		selfSihua: freezeSelfSihua(star.selfSihua),
	});
}

function projectMinorStarGroups(
	stars: readonly ZiweiPalace["minorStars"][number][],
): ZiweiBoardMinorStarGroups {
	const buckets: Record<ZiweiMinorStarSeries, ZiweiBoardMinorStar[]> = {
		malefic: [],
		romance: [],
		adjective: [],
		lifecycle: [],
		boshi: [],
		suiqian: [],
		jiangqian: [],
	};
	for (const star of stars) {
		buckets[star.series].push(
			Object.freeze({
				name: star.name,
				series: star.series,
				brightness: star.brightness,
				birthSihua: null,
				selfSihua: EMPTY_SELF_SIHUA,
			}),
		);
	}
	return Object.freeze({
		malefic: Object.freeze(buckets.malefic),
		romance: Object.freeze(buckets.romance),
		adjective: Object.freeze(buckets.adjective),
		lifecycle: Object.freeze(buckets.lifecycle),
		boshi: Object.freeze(buckets.boshi),
		suiqian: Object.freeze(buckets.suiqian),
		jiangqian: Object.freeze(buckets.jiangqian),
	});
}

function projectTwelveGods(minor: ZiweiBoardMinorStarGroups): ZiweiBoardTwelveGods {
	return Object.freeze({
		lifecycle: minor.lifecycle[0]?.name ?? null,
		boshi: minor.boshi[0]?.name ?? null,
		suiqian: minor.suiqian[0]?.name ?? null,
		jiangqian: minor.jiangqian[0]?.name ?? null,
	});
}

function projectBoardCell(snapshot: ZiweiChartSnapshot, branch: BranchName): ZiweiBoardCell {
	const branchIndex = BRANCHES.indexOf(branch);
	const palace = snapshot.palaces[branchIndex];
	if (palace === undefined) {
		throw new RangeError(`快照缺少地支 ${branch} 对应的宫`);
	}
	const minor = projectMinorStarGroups(palace.minorStars);
	return Object.freeze({
		branchIndex,
		branch,
		stem: palace.stem,
		position: ZIWEI_BOARD_GRID[branch],
		palaceName: palace.name,
		isLifePalace: branchIndex === snapshot.lifePalaceIndex,
		isBodyPalace: palace.isBodyPalace,
		isLaiyinPalace: branchIndex === snapshot.laiyinPalaceIndex,
		majorPeriodAges: Object.freeze({
			startAge: palace.majorPeriod.startAge,
			endAge: palace.majorPeriod.endAge,
		}),
		majorPeriod: Object.freeze({
			period: palace.majorPeriod.period,
			startAge: palace.majorPeriod.startAge,
			endAge: palace.majorPeriod.endAge,
			startYear: palace.majorPeriod.startYear,
			endYear: palace.majorPeriod.endYear,
		}),
		minorPeriodAges: Object.freeze([...palace.minorPeriodAges]),
		yearlyAges: Object.freeze([...palace.yearlyAges]),
		stars: Object.freeze({
			main: Object.freeze(palace.mainStars.map(projectMainStar)),
			auxiliary: Object.freeze(palace.auxiliaryStars.map(projectAuxiliaryStar)),
			minor,
		}),
		twelveGods: projectTwelveGods(minor),
	});
}

/** 由排盘快照得到盘面格子。纯函数，只搬快照里的事实，不新增判断；快照不合契约时抛错。 */
export function ziweiBoardView(chart: ZiweiChartSnapshot): ZiweiBoardView {
	const snapshot = ziweiChartSnapshotSchema.parse(chart);
	const cells = ZIWEI_BOARD_RING.map((branch) => projectBoardCell(snapshot, branch));
	return Object.freeze({ cells: Object.freeze(cells), center: ZIWEI_BOARD_CENTER });
}

/** 由排盘快照得到中宫面板事实（性别、钟面、农历、五行局、命主身主、子斗、大限方向与大限序列）；快照不合契约时抛错。 */
export function ziweiBoardCenterView(chart: ZiweiChartSnapshot): ZiweiBoardCenterView {
	const snapshot = ziweiChartSnapshotSchema.parse(chart);
	const ziYearDouJunBranch = branchAt(snapshot.ziYearDouJunIndex);
	const majorPeriods: ZiweiBoardMajorPeriodSummary[] = [...snapshot.palaces]
		.sort((left, right) => left.majorPeriod.period - right.majorPeriod.period)
		.map((palace) =>
			Object.freeze({
				period: palace.majorPeriod.period,
				palaceIndex: palace.branchIndex,
				branch: palace.branch,
				stem: palace.stem,
				palaceName: palace.name,
				startAge: palace.majorPeriod.startAge,
				endAge: palace.majorPeriod.endAge,
				startYear: palace.majorPeriod.startYear,
				endYear: palace.majorPeriod.endYear,
			}),
		);
	return Object.freeze({
		gender: snapshot.gender,
		localClock: Object.freeze({ ...snapshot.clocks.local }),
		lunar: Object.freeze({ ...snapshot.lunar }),
		bureau: Object.freeze({ ...snapshot.bureau }),
		lifeMaster: snapshot.lifeMaster,
		bodyMaster: snapshot.bodyMaster,
		lifePalaceIndex: snapshot.lifePalaceIndex,
		bodyPalaceIndex: snapshot.bodyPalaceIndex,
		laiyinPalaceIndex: snapshot.laiyinPalaceIndex,
		ziYearDouJunIndex: snapshot.ziYearDouJunIndex,
		ziYearDouJunBranch,
		birthYearSihua: Object.freeze({ ...snapshot.birthYearSihua }),
		majorPeriodDirection: snapshot.majorPeriodDirection,
		majorPeriods: Object.freeze(majorPeriods),
	});
}
