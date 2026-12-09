import type { BranchName, StemName } from "@iching/core";
import type { PALACE_NAMES } from "../constants/basic-elements.ts";
import type { ZiweiLunarMonth } from "../monthly-fortune.ts";
import type { WallClock, ZiweiChartSnapshot, ZiweiPalace } from "../snapshot.ts";
import type { ZiweiSupportStar } from "../support-stars.ts";
import type { BrightnessLabel } from "../tables.ts";

export type {
	BranchName,
	BrightnessLabel,
	StemName,
	WallClock,
	ZiweiChartSnapshot,
	ZiweiLunarMonth,
	ZiweiSupportStar,
};

/** 宫格所在的盘边：上排、下排，或左右两列；中间 2×2 留给盘心。 */
export type ZiweiBoardSide = "top" | "bottom" | "left" | "right";

export type ZiweiBoardCellPosition = {
	readonly row: number;
	readonly col: number;
	readonly side: ZiweiBoardSide;
};

export type ZiweiPalaceName = (typeof PALACE_NAMES)[number];

/** 四化名：禄、权、科、忌。 */
export type ZiweiSihua = "禄" | "权" | "科" | "忌";

/** 自化方向：`outward` 离心（本宫宫干所化），`inward` 向心（对宫宫干所化）。 */
export type ZiweiSelfSihuaDirection = "outward" | "inward";

export type ZiweiSelfSihuaMark = {
	readonly direction: ZiweiSelfSihuaDirection;
	readonly sihua: ZiweiSihua;
};

export type ZiweiMinorStarSeries = ZiweiPalace["minorStars"][number]["series"];

/** 盘面宫格里的星曜公共形状。 */
export type ZiweiBoardStar = {
	readonly name: string;
	readonly brightness: BrightnessLabel | null;
	readonly birthSihua: ZiweiSihua | null;
	readonly selfSihua: readonly ZiweiSelfSihuaMark[];
};

/** 主星：快照保证亮度必有。 */
export type ZiweiBoardMainStar = ZiweiBoardStar & {
	readonly brightness: BrightnessLabel;
};

/** 辅星：所选亮度表无记录时亮度为 `null`。 */
export type ZiweiBoardAuxiliaryStar = ZiweiBoardStar;

/** 杂曜：保留根包 `series` 分组；根包不在杂曜上算四化，故 `birthSihua` 恒为 `null`、`selfSihua` 恒为空。 */
export type ZiweiBoardMinorStar = ZiweiBoardStar & {
	readonly series: ZiweiMinorStarSeries;
	readonly birthSihua: null;
};

/** 按根包七个杂曜分组归类的杂曜。 */
export type ZiweiBoardMinorStarGroups = {
	readonly malefic: readonly ZiweiBoardMinorStar[];
	readonly romance: readonly ZiweiBoardMinorStar[];
	readonly adjective: readonly ZiweiBoardMinorStar[];
	readonly lifecycle: readonly ZiweiBoardMinorStar[];
	readonly boshi: readonly ZiweiBoardMinorStar[];
	readonly suiqian: readonly ZiweiBoardMinorStar[];
	readonly jiangqian: readonly ZiweiBoardMinorStar[];
};

/** 本宫星曜，按主星、辅星、杂曜三层分组。 */
export type ZiweiBoardPalaceStars = {
	readonly main: readonly ZiweiBoardMainStar[];
	readonly auxiliary: readonly ZiweiBoardAuxiliaryStar[];
	readonly minor: ZiweiBoardMinorStarGroups;
};

/** 本宫四组十二神行的值（长生、博士、岁前、将前），直接取自本宫杂曜的对应分组。 */
export type ZiweiBoardTwelveGods = {
	readonly lifecycle: string | null;
	readonly boshi: string | null;
	readonly suiqian: string | null;
	readonly jiangqian: string | null;
};

export type ZiweiBoardMajorPeriod = {
	readonly period: number;
	readonly startAge: number;
	readonly endAge: number;
	readonly startYear: number;
	readonly endYear: number;
};

export type ZiweiBoardCell = {
	readonly branchIndex: number;
	readonly branch: BranchName;
	readonly stem: StemName;
	readonly position: ZiweiBoardCellPosition;
	readonly palaceName: ZiweiPalaceName;
	readonly isLifePalace: boolean;
	readonly isBodyPalace: boolean;
	readonly isLaiyinPalace: boolean;
	/** 本宫大限的虚岁区间，如 3–12。 */
	readonly majorPeriodAges: { readonly startAge: number; readonly endAge: number };
	/** 本宫大限完整摘要（步序、虚岁、公历年起止）。 */
	readonly majorPeriod: ZiweiBoardMajorPeriod;
	/** 小限落在本宫的虚岁。 */
	readonly minorPeriodAges: readonly number[];
	/** 流年太岁落在本宫的虚岁。 */
	readonly yearlyAges: readonly number[];
	/** 本宫主星、辅星与按七组归类的杂曜。 */
	readonly stars: ZiweiBoardPalaceStars;
	/** 本宫长生、博士、岁前、将前十二神。 */
	readonly twelveGods: ZiweiBoardTwelveGods;
};

export type ZiweiBoardCenterBounds = {
	readonly row: 1;
	readonly col: 1;
	readonly rowSpan: 2;
	readonly colSpan: 2;
};

export type ZiweiBoardView = {
	/** 按 `ZIWEI_BOARD_RING` 顺时针排的 12 格。 */
	readonly cells: readonly ZiweiBoardCell[];
	readonly center: ZiweiBoardCenterBounds;
};

export type ZiweiBoardMajorPeriodSummary = {
	readonly period: number;
	readonly palaceIndex: number;
	readonly branch: BranchName;
	readonly stem: StemName;
	readonly palaceName: ZiweiPalaceName;
	readonly startAge: number;
	readonly endAge: number;
	readonly startYear: number;
	readonly endYear: number;
};

/** 盘心中宫事实视图：完全拷贝快照字段，不含格局判断或文案。 */
export type ZiweiBoardCenterView = {
	readonly gender: ZiweiChartSnapshot["gender"];
	readonly localClock: WallClock;
	readonly lunar: ZiweiChartSnapshot["lunar"];
	readonly bureau: ZiweiChartSnapshot["bureau"];
	readonly lifeMaster: string;
	readonly bodyMaster: string;
	readonly lifePalaceIndex: number;
	readonly bodyPalaceIndex: number;
	readonly laiyinPalaceIndex: number;
	readonly ziYearDouJunIndex: number;
	readonly ziYearDouJunBranch: BranchName;
	readonly birthYearSihua: ZiweiChartSnapshot["birthYearSihua"];
	readonly majorPeriodDirection: ZiweiChartSnapshot["majorPeriodDirection"];
	/** 按第 1..12 步大限排序的大限序列。 */
	readonly majorPeriods: readonly ZiweiBoardMajorPeriodSummary[];
};

/** 三方四正与夹宫视图：保留 `ziweiPalaceNetwork` 全部下标并附带地支名。 */
export type ZiweiPalaceNetworkView = {
	readonly palaceIndex: number;
	readonly branch: BranchName;
	readonly wealthPalaceIndex: number;
	readonly wealthBranch: BranchName;
	readonly careerPalaceIndex: number;
	readonly careerBranch: BranchName;
	readonly oppositePalaceIndex: number;
	readonly oppositeBranch: BranchName;
	readonly trinePalaceIndexes: readonly [number, number, number];
	readonly trineBranches: readonly [BranchName, BranchName, BranchName];
	readonly squarePalaceIndexes: readonly [number, number, number, number];
	readonly squareBranches: readonly [BranchName, BranchName, BranchName, BranchName];
	readonly flankingPalaceIndexes: readonly [number, number];
	readonly flankingBranches: readonly [BranchName, BranchName];
};

/** 宫干飞出的一条四化落宫记录（来自 `calculateZiweiPalaceStemSihua`）。 */
export type ZiweiFlyingSihuaEntry = {
	readonly sourcePalaceIndex: number;
	readonly sourceBranch: BranchName;
	readonly sourceStem: StemName;
	readonly targetPalaceIndex: number;
	readonly targetBranch: BranchName;
	readonly star: string;
	readonly sihua: ZiweiSihua;
};

/** 落在某宫某星上的自化标记（离心取本宫宫干，向心取对宫宫干）。 */
export type ZiweiSelfSihuaMarker = {
	readonly palaceIndex: number;
	readonly branch: BranchName;
	readonly star: string;
	readonly direction: ZiweiSelfSihuaDirection;
	readonly sihua: ZiweiSihua;
	readonly sourcePalaceIndex: number;
	readonly sourceBranch: BranchName;
};

export type ZiweiSihuaPalaceView = {
	readonly branchIndex: number;
	readonly branch: BranchName;
	readonly stem: StemName;
	readonly palaceName: ZiweiPalaceName;
	readonly flyingSihua: readonly [
		ZiweiFlyingSihuaEntry,
		ZiweiFlyingSihuaEntry,
		ZiweiFlyingSihuaEntry,
		ZiweiFlyingSihuaEntry,
	];
	readonly selfSihua: readonly ZiweiSelfSihuaMarker[];
};

export type ZiweiSihuaSelection = {
	/** 显式选中的宫位地支下标（0=子 … 11=亥）；不选时传 `null` 或省略。 */
	readonly palaceIndex?: number | null;
};

export type ZiweiSihuaLayerView = {
	/** 按 `ZIWEI_BOARD_RING` 顺时针排的 12 宫四化层数据。 */
	readonly palaces: readonly ZiweiSihuaPalaceView[];
	/** 全盘自化标记汇总，按 `ZIWEI_BOARD_RING` 宫序排。 */
	readonly selfSihuaMarkers: readonly ZiweiSelfSihuaMarker[];
	readonly selectedPalaceIndex: number | null;
	readonly selectedFlyingSihua: readonly ZiweiFlyingSihuaEntry[];
	readonly selectedNetwork: ZiweiPalaceNetworkView | null;
};

/** 空宫借星视图（来自 `calculateZiweiEmptyPalaceBorrowing`）。 */
export type ZiweiEmptyPalaceBorrowingView = {
	readonly palaceIndex: number;
	readonly branch: BranchName;
	readonly borrowedFromPalaceIndex: number;
	readonly borrowedFromBranch: BranchName;
	readonly borrowedMainStars: readonly string[];
};

export type ZiweiSanheSelection = {
	/** 显式选中的宫位地支下标（0=子 … 11=亥）。 */
	readonly palaceIndex: number;
};

export type ZiweiSanheLayerView = {
	readonly selectedPalaceIndex: number;
	readonly selectedBranch: BranchName;
	readonly network: ZiweiPalaceNetworkView;
	readonly emptyPalaceBorrowing: readonly ZiweiEmptyPalaceBorrowingView[];
	readonly selectedPalaceBorrowing: ZiweiEmptyPalaceBorrowingView | null;
};

export type ZiweiMajorPeriodPalaceLabel =
	| "大命"
	| "大兄"
	| "大妻"
	| "大子"
	| "大财"
	| "大疾"
	| "大迁"
	| "大友"
	| "大官"
	| "大田"
	| "大福"
	| "大父";

export type ZiweiYearlyPalaceLabel =
	| "年命"
	| "年兄"
	| "年妻"
	| "年子"
	| "年财"
	| "年疾"
	| "年迁"
	| "年友"
	| "年官"
	| "年田"
	| "年福"
	| "年父";

export type ZiweiMinorPeriodPalaceLabel =
	| "小限"
	| "小兄"
	| "小妻"
	| "小子"
	| "小财"
	| "小疾"
	| "小迁"
	| "小友"
	| "小官"
	| "小田"
	| "小福"
	| "小父";

export type ZiweiMonthlyLabel =
	| "正月"
	| "二月"
	| "三月"
	| "四月"
	| "五月"
	| "六月"
	| "七月"
	| "八月"
	| "九月"
	| "十月"
	| "冬月"
	| "腊月";

export type ZiweiTimingSupportStarSource = "major" | "yearly";

export type ZiweiTimingSupportStarView = {
	readonly source: ZiweiTimingSupportStarSource;
	readonly name: string;
	readonly star: ZiweiSupportStar;
	readonly palaceIndex: number;
	readonly branch: BranchName;
};

export type ZiweiTimingSihuaSource = "birth" | "major" | "yearly" | "monthly";

export type ZiweiTimingSihuaBadge = {
	readonly source: ZiweiTimingSihuaSource;
	readonly sihua: ZiweiSihua;
	readonly star: string;
	readonly palaceIndex: number;
	readonly branch: BranchName;
};

export type ZiweiTimingSihuaBySource = {
	readonly birth: readonly ZiweiTimingSihuaBadge[];
	readonly major: readonly ZiweiTimingSihuaBadge[];
	readonly yearly: readonly ZiweiTimingSihuaBadge[];
	readonly monthly: readonly ZiweiTimingSihuaBadge[];
};

export type ZiweiTimingMajorPeriodView = {
	readonly period: number;
	readonly palaceIndex: number;
	readonly branch: BranchName;
	readonly stem: StemName;
	readonly palaceName: ZiweiPalaceName;
	readonly startAge: number;
	readonly endAge: number;
	readonly startYear: number;
	readonly endYear: number;
};

export type ZiweiTimingYearlyView = {
	readonly year: number;
	readonly stem: StemName;
	readonly branch: BranchName;
	readonly age: number;
	readonly palaceIndex: number;
	readonly minorPeriodPalaceIndex: number;
	readonly minorPeriodBranch: BranchName;
	readonly majorPeriodPalaceIndex: number | null;
	readonly majorPeriodBranch: BranchName | null;
	readonly douJunPalaceIndex: number;
	readonly douJunBranch: BranchName;
};

export type ZiweiTimingMonthlyView = {
	readonly year: number;
	readonly month: number;
	readonly label: ZiweiMonthlyLabel;
	readonly stem: StemName;
	readonly branch: BranchName;
	readonly palaceIndex: number;
	readonly palaceBranch: BranchName;
};

export type ZiweiTimingPalaceView = {
	readonly branchIndex: number;
	readonly branch: BranchName;
	readonly majorLabel: ZiweiMajorPeriodPalaceLabel | null;
	readonly yearlyLabel: ZiweiYearlyPalaceLabel | null;
	readonly minorLabel: ZiweiMinorPeriodPalaceLabel | null;
	readonly monthlyLabel: ZiweiMonthlyLabel | null;
	readonly supportStars: readonly ZiweiTimingSupportStarView[];
	readonly sihuaBadges: readonly ZiweiTimingSihuaBadge[];
};

export type ZiweiTimingSelection = {
	/** 显式选中的大限宫地支下标（0=子 … 11=亥）；无大限（如童限）或未选时传 `null`。 */
	readonly majorPeriodPalaceIndex: number | null;
	/** 显式选中的流年（干支年开始的公历年，虚岁 1..120）；未选时传 `null`。 */
	readonly year: number | null;
	/** 可选：显式选中的流月（须同时提供 `year`；闰月按根包规则拒绝）。 */
	readonly month?: ZiweiLunarMonth | null;
};

export type ZiweiTimingLayerView = {
	readonly majorPeriod: ZiweiTimingMajorPeriodView | null;
	readonly yearly: ZiweiTimingYearlyView | null;
	readonly monthly: ZiweiTimingMonthlyView | null;
	readonly months: readonly ZiweiTimingMonthlyView[];
	readonly sihuaBySource: ZiweiTimingSihuaBySource;
	/** 按 `ZIWEI_BOARD_RING` 顺时针排的 12 宫运限叠加层。 */
	readonly palaces: readonly ZiweiTimingPalaceView[];
};
