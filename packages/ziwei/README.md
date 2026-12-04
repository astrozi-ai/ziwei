# @iching/ziwei

紫微斗数的确定性排盘：给定出生时刻、性别和口径，算出一张盘面事实快照。只有排盘与基础算法，不含格局判断、吉凶或解读文字。

## 包含什么

- 命宫、身宫、十二宫干支、五行局、命主身主、来因宫
- 十四主星、辅星、杂曜与十二神的安星，星曜亮度
- 生年四化、宫干自化（离心与向心）
- 大限、小限、流年虚岁，子年斗君与流年斗君
- 流月：十二个流月的落宫、干支与四化（正月起流年财帛宫，逆排；闰月暂不支持）
- 大限四化、流年四化，大限与流年运曜（昌曲禄羊陀魁钺马鸾喜）
- 宫干飞化：十二宫宫干的禄权科忌落宫
- 宫位关系：三方四正、夹宫，空宫借对宫主星

## 用法

```ts
import {
  calculateZiweiChart,
  calculateZiweiEmptyPalaceBorrowing,
  calculateZiweiMonthlyFortunes,
  calculateZiweiPalaceStemSihua,
  calculateZiweiYearlyFortune,
  ziweiPalaceNetwork,
} from "@iching/ziwei";

const birth = { year: 2010, month: 7, day: 1, hour: 12, minute: 0, second: 0 }; // 示例时刻，不是谁的生辰

const chart = calculateZiweiChart({
  localClock: birth, // 当地钟面时间，用来定农历日、时辰和生年干支
  gender: "female",
  conventions: { dayBoundaryRule: "late-zi-same-day", leapMonthRule: "as-current-month" },
});

const fortune = calculateZiweiYearlyFortune(chart, 2027);
const months = calculateZiweiMonthlyFortunes(chart, 2027); // 正月 … 十二月，各带落宫、干支、四化
const flying = calculateZiweiPalaceStemSihua(chart); // 按子起 12 项，每项是该宫宫干的禄权科忌落宫
const network = ziweiPalaceNetwork(chart.lifePalaceIndex); // 命宫的三方四正与夹宫（地支下标）
const borrowing = calculateZiweiEmptyPalaceBorrowing(chart); // 每个空宫借到的对宫主星
```

输入不合法或声明了未实现的口径时，抛出带 `code` 的 `ZiweiChartError`，不会静默改用别的口径。

## 盘面视图

`@iching/ziwei/view` 给渲染层用，只有排布和标签，没有颜色、尺寸或文案：4×4 宫格坐标、顺时针环序、本命与大限、流年、小限十二宫名，流月月名（正月 … 十月、冬月、腊月），以及由快照得到盘面格子的 `ziweiBoardView(chart)`。

```ts
import { palaceLabelsFrom, ZIWEI_MONTHLY_LABELS, ZIWEI_YEARLY_PALACE_LABELS, ziweiBoardView } from "@iching/ziwei/view";

const board = ziweiBoardView(chart); // 12 格，按环序排，每格带坐标、干支、宫名
const yearly = palaceLabelsFrom(ZIWEI_YEARLY_PALACE_LABELS, fortune.palaceIndex); // 按地支下标排的流年宫名
const monthLabels = palaceLabelsFrom(ZIWEI_MONTHLY_LABELS, months[0]!.palaceIndex); // 正月在年财，逆排
```

## 口径

每张盘都在快照里回显落定的口径。缺省值：

| 口径 | 缺省 | 可选 |
| --- | --- | --- |
| `yearBoundary` 年界 | `lunar-new-year` 春节换年 | 无 |
| `sihuaTable` 四化表 | `quanji` 全集版 | `quanshu`、`zhongzhou-wangtingzhi`、`beipai-heluo` |
| `brightnessTable` 亮度表 | `iztro` | 无 |

`dayBoundaryRule`（晚子时换日）与 `leapMonthRule`（闰月归哪个月）没有缺省，必须显式声明。

## 出处

每张安星、四化、亮度表的出处登记在 `ZIWEI_TABLE_SOURCES`，状态只有 `unresolved`（尚未对到原文）和 `contested`（流派有异说）两种。两种都不等于已确认，请不要把任何一张表当成唯一正确的答案。
