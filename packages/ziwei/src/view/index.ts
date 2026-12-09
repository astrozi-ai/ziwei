/**
 * @iching/ziwei/view：紫微十二宫盘面的纯数据视图。只有排布、星曜、四化、三合、运限与中宫事实，没有颜色、像素、文案或解读。
 *
 * 需求来自 AstroZi 现有两处盘面渲染（webapp `components/chart/ziwei/*`、mobile `components/ziwei/chart/*`），
 * 两边各抄了一份宫格坐标、环序和大限/流年/小限宫名表，这里收成一份，渲染层只读不再自定义。
 */
import type { ZiweiChartSnapshot } from "../snapshot.ts";
import { buildTimingLayerView } from "./timing.ts";
import type { ZiweiTimingLayerView, ZiweiTimingSelection } from "./types.ts";

export {
	palaceLabelsFrom,
	ZIWEI_BOARD_CENTER,
	ZIWEI_BOARD_GRID,
	ZIWEI_BOARD_RING,
	ZIWEI_MAJOR_PERIOD_PALACE_LABELS,
	ZIWEI_MINOR_PERIOD_PALACE_LABELS,
	ZIWEI_NATAL_PALACE_LABELS,
	ZIWEI_YEARLY_PALACE_LABELS,
	ziweiBoardCenterView,
	ziweiBoardView,
} from "./board.ts";
export { ziweiSanheLayerView, ziweiSihuaLayerView } from "./layers.ts";
export type * from "./types.ts";

/**
 * 流月标签：正月 … 十月、冬月、腊月（第 11、12 月按 AstroZi 现行写法，author_guidance: AstroZi, 2026-12-04）。锚宫是流年财帛宫（正月所在宫），用 {@link palaceLabelsFrom} 排到十二宫上即按地支逆排；
 * 锚宫可取 `calculateZiweiMonthlyFortunes(chart, year)[0].palaceIndex`。
 */
export const ZIWEI_MONTHLY_LABELS = Object.freeze([
	"正月",
	"二月",
	"三月",
	"四月",
	"五月",
	"六月",
	"七月",
	"八月",
	"九月",
	"十月",
	"冬月",
	"腊月",
] as const);

/**
 * 运限盘面层：按显式选中的大限、流年与可选流月，投影宫名标签、大限/流年运曜及按来源分组的四化徽章（生年、大限、流年、流月）。
 */
export function ziweiTimingLayerView(
	chart: ZiweiChartSnapshot,
	selection: ZiweiTimingSelection,
): ZiweiTimingLayerView {
	return buildTimingLayerView(chart, selection, ZIWEI_MONTHLY_LABELS);
}
