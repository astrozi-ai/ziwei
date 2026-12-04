import { BIRTH_YEAR_SIHUA } from "./constants/master-stars.ts";

/**
 * 可选的流派表：十干四化与星曜亮度。表名由口径 `sihuaTable`、`brightnessTable` 选，缺省值见 `conventions.ts`。
 * 每张表的流派归属与出处见 `ZIWEI_TABLE_SOURCES` 的 birthYearSihua、starBrightness；古籍原文尚未入库核对，
 * 所以仍是 contested。
 */

export type SihuaRow = { readonly A: string; readonly B: string; readonly C: string; readonly D: string };
export type SihuaTable = Readonly<Record<string, SihuaRow>>;

function withStems(base: SihuaTable, overrides: Record<string, SihuaRow>): SihuaTable {
  return Object.freeze({ ...base, ...overrides });
}

/**
 * 十干四化预设（A 禄、B 权、C 科、D 忌）。甲乙丙丁己辛癸各派相同，只有戊、庚、壬有异说：
 * - `quanji`：全集版，即 AstroZi 现表。戊贪阴右机、庚阳武阴同、壬梁紫左武。
 * - `quanshu`：全书版。庚阳武同阴、壬梁紫府武。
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

export type BrightnessLabel = "庙" | "旺" | "得" | "利" | "平" | "不" | "陷";

/**
 * iztro 2.6.5 `data/stars.ts` 的亮度表（MIT），按子丑寅卯辰巳午未申酉戌亥重排（iztro 以寅为第 0 宫）。
 * 只覆盖十四主星与昌曲火铃羊陀；`null` 是 iztro 留空的格（擎羊、陀罗落不到的宫）。
 */
const IZTRO_BRIGHTNESS: Readonly<Record<string, readonly (BrightnessLabel | null)[]>> = Object.freeze({
  紫微: ["平", "庙", "旺", "旺", "得", "旺", "庙", "庙", "旺", "旺", "得", "旺"],
  天机: ["庙", "陷", "得", "旺", "利", "平", "庙", "陷", "得", "旺", "利", "平"],
  太阳: ["陷", "不", "旺", "庙", "旺", "旺", "旺", "得", "得", "平", "不", "陷"],
  武曲: ["旺", "庙", "得", "利", "庙", "平", "旺", "庙", "得", "利", "庙", "平"],
  天同: ["旺", "不", "利", "平", "平", "庙", "陷", "不", "旺", "平", "平", "庙"],
  廉贞: ["平", "利", "庙", "平", "利", "陷", "平", "利", "庙", "平", "利", "陷"],
  天府: ["庙", "庙", "庙", "得", "庙", "得", "旺", "庙", "得", "旺", "庙", "得"],
  太阴: ["庙", "庙", "旺", "陷", "陷", "陷", "不", "不", "利", "旺", "旺", "庙"],
  贪狼: ["旺", "庙", "平", "利", "庙", "陷", "旺", "庙", "平", "利", "庙", "陷"],
  巨门: ["旺", "不", "庙", "庙", "陷", "旺", "旺", "不", "庙", "庙", "陷", "旺"],
  天相: ["庙", "庙", "庙", "陷", "得", "得", "庙", "得", "庙", "陷", "得", "得"],
  天梁: ["庙", "旺", "庙", "庙", "庙", "陷", "庙", "旺", "陷", "得", "庙", "陷"],
  七杀: ["旺", "庙", "庙", "旺", "庙", "平", "旺", "庙", "庙", "旺", "庙", "平"],
  破军: ["庙", "旺", "得", "陷", "旺", "平", "庙", "旺", "得", "陷", "旺", "平"],
  文昌: ["得", "庙", "陷", "利", "得", "庙", "陷", "利", "得", "庙", "陷", "利"],
  文曲: ["得", "庙", "平", "旺", "得", "庙", "陷", "旺", "得", "庙", "陷", "旺"],
  火星: ["陷", "得", "庙", "利", "陷", "得", "庙", "利", "陷", "得", "庙", "利"],
  铃星: ["陷", "得", "庙", "利", "陷", "得", "庙", "利", "陷", "得", "庙", "利"],
  擎羊: ["陷", "庙", null, "陷", "庙", null, "陷", "庙", null, "陷", "庙", null],
  陀罗: [null, "庙", "陷", null, "庙", "陷", null, "庙", "陷", null, "庙", "陷"],
});

/**
 * 亮度表。只有 `iztro`：七级庙旺得利平不陷，与 iztro、紫微家的表一致（后者称按全书〈命宫〉校对）。表外的星
 * （左辅右弼、魁钺、禄存、天马与杂曜）没有亮度，给 `null`。
 */
export const ZIWEI_BRIGHTNESS_TABLE_NAMES = ["iztro"] as const;
export type ZiweiBrightnessTableName = (typeof ZIWEI_BRIGHTNESS_TABLE_NAMES)[number];

/** 某颗星在某宫的亮度；表里没有这颗星或这一格留空时返回 `null`。 */
export function brightnessOf(table: ZiweiBrightnessTableName, star: string, palaceIndex: number): BrightnessLabel | null {
  return IZTRO_BRIGHTNESS[star]?.[palaceIndex] ?? null;
}
