import { QUANSHU_BRIGHTNESS, ZHONGZHOU_BRIGHTNESS } from "./brightness-tables.ts";
import { BIRTH_YEAR_SIHUA } from "./constants/master-stars.ts";

/**
 * 可选的流派表：十干四化与星曜亮度。表名由口径 `sihuaTable`、`brightnessTable` 选，缺省值见 `conventions.ts`。
 * 每张表的流派归属与出处见 `ZIWEI_TABLE_SOURCES` 的 birthYearSihua、starBrightness。
 */

export type SihuaRow = {
	readonly A: string;
	readonly B: string;
	readonly C: string;
	readonly D: string;
};
export type SihuaTable = Readonly<Record<string, SihuaRow>>;

function withStems(base: SihuaTable, overrides: Record<string, SihuaRow>): SihuaTable {
	return Object.freeze({ ...base, ...overrides });
}

/**
 * 十干四化预设（A 禄、B 权、C 科、D 忌）。甲乙丙丁己辛癸各派相同，只有戊、庚、壬有异说：
 * - `quanji`：全集版，即 AstroZi 现表。戊贪阴右机、庚阳武阴同、壬梁紫左武。
 * - `quanshu`：沿用的「全书版」名。庚阳武同阴、壬梁紫府武。庚干这一说王亭之《紫微斗数讲义补注》上册 p83 注归为
 *   闽派；维基文库《全书》卷二作「庚日武阴同」（同 `quanji`）。
 * - `zhongzhou-wangtingzhi`：王亭之中州派讲义。戊贪阴阳机、庚阳武府同、壬梁紫府武。
 * - `beipai-heluo`：北派河洛。庚阳武同相。
 */
export const ZIWEI_SIHUA_TABLES = Object.freeze({
	quanji: Object.freeze({ ...BIRTH_YEAR_SIHUA }) as SihuaTable,
	quanshu: withStems(BIRTH_YEAR_SIHUA, {
		庚: { A: "太阳", B: "武曲", C: "天同", D: "太阴" },
		壬: { A: "天梁", B: "紫微", C: "天府", D: "武曲" },
	}),
	"zhongzhou-wangtingzhi": withStems(BIRTH_YEAR_SIHUA, {
		戊: { A: "贪狼", B: "太阴", C: "太阳", D: "天机" },
		庚: { A: "太阳", B: "武曲", C: "天府", D: "天同" },
		壬: { A: "天梁", B: "紫微", C: "天府", D: "武曲" },
	}),
	"beipai-heluo": withStems(BIRTH_YEAR_SIHUA, {
		庚: { A: "太阳", B: "武曲", C: "天同", D: "天相" },
	}),
});

export type ZiweiSihuaTableName = keyof typeof ZIWEI_SIHUA_TABLES;

/** 快照里的亮度：《全书》七级加中州派的「闲」。 */
export type BrightnessLabel = "庙" | "旺" | "得" | "利" | "平" | "不" | "闲" | "陷";

/**
 * 亮度表，按书命名（见 `brightness-tables.ts`）：
 * - `quanshu`：《全书》卷二庙旺七级表，缺省。十四主星与昌曲、禄存、火铃、羊陀；其余星给 `null`。
 * - `zhongzhou`：王亭之《深造讲义》p327–p332 的中州派庙陷表，五级加「闲」；书里的「地」记「得」。
 */
export const ZIWEI_BRIGHTNESS_TABLE_NAMES = ["quanshu", "zhongzhou"] as const;
export type ZiweiBrightnessTableName = (typeof ZIWEI_BRIGHTNESS_TABLE_NAMES)[number];

const BRIGHTNESS_TABLES: Readonly<
	Record<ZiweiBrightnessTableName, Readonly<Record<string, readonly (string | null)[]>>>
> = Object.freeze({ quanshu: QUANSHU_BRIGHTNESS, zhongzhou: ZHONGZHOU_BRIGHTNESS });

/** 某颗星在某宫的亮度；表里没有这颗星或这一格留空时返回 `null`。 */
export function brightnessOf(
	table: ZiweiBrightnessTableName,
	star: string,
	palaceIndex: number,
): BrightnessLabel | null {
	const cell = BRIGHTNESS_TABLES[table][star]?.[palaceIndex] ?? null;
	return cell === "地" ? "得" : (cell as BrightnessLabel | null);
}
