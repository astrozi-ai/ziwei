import type { TableSourceRef } from "@iching/core";

/**
 * 紫微各张安星表的出处登记。
 *
 * 现状：这些表全部抽自 AstroZi，AstroZi 只是实现血缘，不是原书出处；古籍原文尚未入库核对，所以
 * 每一张都是 `unresolved`。流派之间已知有分歧的标 `contested`，并在 `note` 写清分歧点。两种状态都不等于
 * “已确认”，任何一张都不能被当成默认真值引用。原文钉住后逐张改成带 locator 的出处。
 *
 * 公开包里的作者裁定一律署名 AstroZi 并写日期；裁定原话、上游提交与抽取哈希只留在 fortune-algo 的
 * 私有核对里，不随包发布。
 */
export type ZiweiTableSourceRef = TableSourceRef & {
	readonly status: "unresolved" | "contested";
};

const UNSOURCED = "尚无原文出处（实现血缘：AstroZi packages/ziwei-core）" as const;
const UPSTREAM_NOTE = "抽取自 AstroZi，表值未改。";

function ref(
	status: ZiweiTableSourceRef["status"],
	symbol: string,
	note: string,
): ZiweiTableSourceRef {
	return Object.freeze({
		document: UNSOURCED,
		locator: "未定位",
		note,
		status,
		upstream: Object.freeze({ kind: "counterpart", symbol, note: UPSTREAM_NOTE }),
	});
}

export const ZIWEI_TABLE_SOURCES = Object.freeze({
	lifeAndBodyPalace: ref(
		"unresolved",
		"calculations/palace-calculations.ts#calculateLifePalace / calculateBodyPalace",
		"寅宫起正月顺数至生月，再从该宫起子时逆数至生时为命宫、顺数为身宫。",
	),
	palaceNames: ref(
		"unresolved",
		"constants/basic-elements.ts#PALACE_NAMES",
		"十二宫名从命宫起逆排：命宫、兄弟、夫妻、子女、财帛、疾厄、迁移、交友、官禄、田宅、福德、父母。",
	),
	palaceStems: ref(
		"unresolved",
		"system/ZiweiCalculatorSingleton.ts（五虎遁内联表）",
		"五虎遁：年干定寅宫天干，其余宫依次顺推。",
	),
	fiveElementsBureau: ref(
		"unresolved",
		"constants/five-elements-bureau.ts#FIVE_ELEMENTS_BUREAU",
		"年干与命宫地支查纳音定五行局（水二、木三、金四、土五、火六）。",
	),
	ziweiPosition: ref(
		"unresolved",
		"constants/star-systems.ts#ZIWEI_POSITION_TABLE",
		"五行局与农历日查紫微所在宫。",
	),
	mainStarSeries: ref(
		"unresolved",
		"constants/star-systems.ts#TIANFU_OFFSET_FROM_ZIWEI / ZIWEI_SERIES_POSITIONS / TIANFU_SERIES_POSITIONS",
		"天府与紫微以寅申为轴对称；紫微系逆排、天府系顺排。主星排布只由紫微宫位决定，再与命宫组合成 144 种。",
	),
	monthAndHourStars: ref(
		"unresolved",
		"calculations/star-placements.ts#calculateAuxiliaryStarPositions",
		"左辅右弼按月，文昌文曲按时。",
	),
	kuiYue: ref(
		"contested",
		"calculations/star-placements.ts（天魁天钺表）",
		"甲戊庚丑未、乙己子申、丙丁亥酉、辛午寅、壬癸卯巳；庚、辛两干流派有异说（如庚午寅、辛寅午）。",
	),
	luCunYangTuo: ref(
		"unresolved",
		"calculations/star-placements.ts（禄存、擎羊、陀罗）",
		"禄存按年干，擎羊在禄存前一宫，陀罗在后一宫。",
	),
	tianMa: ref(
		"unresolved",
		"calculations/star-placements.ts（天马）",
		"天马按年支三合：申子辰寅、亥卯未巳、寅午戌申、巳酉丑亥。",
	),
	huoLing: ref(
		"contested",
		"constants/ziwei-constants.ts#HUOXING_BASE_MAP；calculations/star-placements.ts（铃星）",
		"火星、铃星按年支起宫、按时辰数；AstroZi 一律顺数。另有阳男阴女顺、阴男阳女逆的流派。",
	),
	kongJie: ref(
		"unresolved",
		"calculations/star-placements.ts（地空、地劫）",
		"亥宫起子时，地空逆数、地劫顺数至生时。",
	),
	xingYao: ref(
		"unresolved",
		"calculations/star-placements.ts（天刑、天姚）",
		"天刑酉宫起正月、天姚丑宫起正月，顺数至生月。",
	),
	romance: ref(
		"unresolved",
		"calculations/star-placements.ts#calculateRomanceStarPositions",
		"红鸾按年支，天喜在红鸾对宫，咸池按年支三合。",
	),
	minorStars: ref(
		"unresolved",
		"calculations/minor-star-placements.ts",
		"年系、月系、日系、时系杂曜，以及长生、博士、岁前、将前四组十二神。",
	),
	birthYearSihua: ref(
		"contested",
		"constants/master-stars.ts#BIRTH_YEAR_SIHUA",
		"十干四化。戊干（右机 / 阳机）、庚干（阳武阴同 / 阳武同阴 / 阳武府同 / 阳武同相）、壬干（左武 / 府武）流派有异说；本包做成四张预设（tables.ts#ZIWEI_SIHUA_TABLES），默认全集版即 AstroZi 现行表。author_guidance: AstroZi, 2026-12-02。`quanshu` 预设的庚干「阳武同阴」，王亭之《紫微斗数讲义补注》上册 p83 注归为闽派（陆斌兆原文与维基文库《全书》卷二作「武阴同」，中州派师说「阳武府同」，北派「阳武同相」），预设名沿用。",
	),
	selfSihua: ref(
		"unresolved",
		"calculations/transformations.ts#calculateSelfTransformationsDual",
		"本宫宫干化本宫星为离心自化，对宫宫干化本宫星为向心自化。",
	),
	starBrightness: ref(
		"contested",
		"brightness-tables.ts#QUANSHU_BRIGHTNESS / ZHONGZHOU_BRIGHTNESS",
		"亮度按书分两张预设：《全书》卷二庙旺七级表（缺省，维基文库 oldid 1963110）与王亭之《中州派紫微斗数深造讲义》p327–p332 中州派庙陷表（五级加「闲」，「地」记「得」）。真相源以主要门派的书为准，iztro 只是开源实现，不作出处。中州表的星名对照、「地」的读法 contested；书中生月、生时两表印误，月系、时系星在中州表下没有亮度（unresolved）。author_guidance: AstroZi, 2026-12-06。",
	),
	majorPeriod: ref(
		"unresolved",
		"calculations/period-calculations.ts#calculateMajorPeriodStartAge / calculateMajorPeriods",
		"局数为起限虚岁，阳男阴女顺行、阴男阳女逆行，每限十年；公历年按生年干支年加虚岁减一（AstroZi 用出生公历年，本包不复刻）。",
	),
	minorPeriod: ref(
		"unresolved",
		"system/ZiweiCalculatorSingleton.ts（小限内联表）",
		"寅午戌辰、申子辰戌、巳酉丑未、亥卯未丑起一岁，男顺女逆。",
	),
	yearlyAges: ref(
		"unresolved",
		"system/ZiweiCalculatorSingleton.ts（流年内联）",
		"出生年支为一岁，逐年顺推。",
	),
	masters: ref(
		"unresolved",
		"constants/master-stars.ts#LIFE_MASTER_STARS / BODY_MASTER_STARS",
		"命主按命宫地支，身主按年支。",
	),
	majorPeriodSihua: ref(
		"unresolved",
		"analysis/dayun.ts#buildSihuaSet（大限宫干）",
		"大限四化：大限宫干按十干四化表化星，落在本命盘该星所在宫；四化表与生年四化同表，异说见 birthYearSihua。",
	),
	palaceStemSihua: ref(
		"unresolved",
		"constants/master-stars.ts#FLYING_PALACE_SIHUA",
		"宫干飞化：十二宫各以宫干按十干四化表化星，落在本命盘该星所在宫。宫干飞化与生年四化同表是 AstroZi 现行做法，没有书证；表本身的异说见 birthYearSihua。",
	),
	yearlyFortune: ref(
		"unresolved",
		"time-calculations.ts#getFleetingYear；analysis/dayun.ts#buildSihuaSet",
		"流年干支取该公历年起始的干支年，流年命宫为流年地支所在宫，流年四化按流年天干，虚岁由生年推。",
	),
	supportStars: ref(
		"unresolved",
		"calculations/timing-support-stars.ts#calculateTimingSupportStarPlacements",
		"大限与流年运曜（大/年 昌曲禄羊陀鸾喜魁钺马）：以大限宫干支或流年干支代替生年干支安星。禄存、擎羊、陀罗、天魁、天钺、天马、红鸾、天喜与生年辅星同表（本包直接调用生年安星函数，魁钺的流派异说见 kuiYue）；文昌、文曲改按天干，出处单列在 supportChangQu。AstroZi 只有这十颗的计算函数，挂在网页与手机端的流年叠加层上；本包把它们写进大限与流年输出。",
	),
	supportChangQu: Object.freeze({
		document: "王亭之《紫微斗数初级讲义》（只读到网上转录本，版次、页码未钉）",
		locator:
			"第五章「安星口诀、图表及掌诀」§42「流昌流曲」口诀与按语；§43「流曜」。逐干表「图三十一」未见。",
		note: "运限文昌、文曲按天干：甲巳酉、乙午申、丙戊申午、丁己酉巳、庚亥卯、辛子寅、壬寅子、癸卯亥。口诀「流昌起巳位，甲乙顺流去，不用四墓宫……流曲起酉位，甲乙逆行踪，亦不用四墓」只写明甲、乙两干，其余八干按「不入辰戌丑未、丙戊丁己同宫」推得，与本表逐干相同。按语「坊本无『年解』及『流曲』。此为中州派传授」：流曲只有中州派用，所以整张表标 contested。流昌为现代通行（iLuck 教程流昌列、八字文昌贵人口诀同值）。《紫微斗数全书》卷一「问流年昌曲若何」只论含义，卷二安星诀无流昌曲安法，不作安法出处。iztro 2.6.5 `src/star/location.ts#getChangQuIndexByHeavenlyStem` 十干同值，只算交叉核对。author_guidance: AstroZi, 2026-12-02。",
		status: "contested",
		upstream: Object.freeze({
			kind: "counterpart",
			symbol: "calculations/timing-support-stars.ts#STEM_BASED_POSITIONS（文昌、文曲列）",
			note: "AstroZi 的实现血缘，表值与本包相同。",
		}),
	}),
	douJun: ref(
		"unresolved",
		"calculations/palace-calculations.ts#getInnateDauPalaceIndex",
		"斗君：子年斗君从子宫起正月逆数到生月，再从该宫起子时顺数到生时；流年斗君为子年斗君按流年地支顺移。本包的流月不从斗君起，见 monthlyFortune。王亭之《中州派紫微斗数讲义》同此算法（原文未入库核对）。AstroZi 有子年斗君函数但未输出，本包输出子年斗君并新增流年斗君。author_guidance: AstroZi, 2026-12-02。",
	),
	monthlyFortune: ref(
		"unresolved",
		"mobile components/ziwei/chart/ZiweiChart.tsx 与 webapp components/chart/ziwei/ziwei-chart-layout.ts（流月标签 rotateCounterClockwise）；shared domain/ziwei/selector-months.ts#getZiweiMonthGanzhi",
		"流月：正月落流年财帛宫（流年命宫逆数第五宫），二月起按地支逆排；流月干支为月建（正月寅）配流年天干五虎遁，同 palaceStems；流月四化按流月天干，四化表同生年四化。闰月的流月排法未裁定，本包拒绝闰月输入。起宫与排月方向尚无书源，书源对上后再改。author_guidance: AstroZi, 2026-12-03。",
	),
	palaceNetwork: ref(
		"unresolved",
		"sanhe/palace-network.ts#getSanhePalaceNetwork",
		"三方四正：以某宫为本宫，取本宫、财帛位（地支下标 +8）、官禄位（+4）为三方，加对宫迁移位（+6）为四正；夹宫取左右两邻（-1、+1）。AstroZi 现行做法，代码里没有书证。",
	),
	emptyPalaceBorrowing: ref(
		"unresolved",
		"sanhe/star-index.ts#findSanheEmptyPalaceBorrowing",
		"空宫借星：本宫无主星时借对宫主星；只借主星、不借辅星是 AstroZi 的取法，对宫也无主星时不借。AstroZi 现行做法，代码里没有书证。",
	),
	laiyinPalace: ref(
		"unresolved",
		"system/ZiweiCalculatorSingleton.ts（来因宫内联）",
		"寅到亥十宫中宫干与生年天干相同者。",
	),
} satisfies Record<string, ZiweiTableSourceRef>);
