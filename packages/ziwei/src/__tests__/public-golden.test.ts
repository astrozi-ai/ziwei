import { describe, expect, test } from "vitest";
import { ziweiChartSnapshotSchema } from "../snapshot.ts";
import golden from "./public-golden.json";
import {
	PUBLIC_GOLDEN_EDGES,
	PUBLIC_GOLDEN_FORTUNE_AGE,
	PUBLIC_GOLDEN_SEED,
	PUBLIC_GOLDEN_SIZE,
	publicGoldenChart,
	publicGoldenInputs,
	publicGoldenRecord,
} from "./public-golden.ts";

const inputs = publicGoldenInputs();
/** JSON 里的字面量只推成 string，按 unknown 比较。 */
const frozen: readonly unknown[] = golden.records;

describe("Given the frozen public golden", () => {
	test("When its header is read, Then it names the seed, the fortune age and one record per input", () => {
		expect([golden.seed, golden.fortuneAge, golden.records.length]).toEqual([
			PUBLIC_GOLDEN_SEED,
			PUBLIC_GOLDEN_FORTUNE_AGE,
			PUBLIC_GOLDEN_SIZE + PUBLIC_GOLDEN_EDGES.length,
		]);
		expect(golden.records.map((record): unknown => record.input)).toEqual(inputs);
	});

	test("When every input is charted again under the default conventions, Then each record is unchanged", () => {
		for (const [index, input] of inputs.entries()) {
			expect<unknown>({ index, record: publicGoldenRecord(input) }).toEqual({
				index,
				record: frozen[index],
			});
		}
	});

	test("When every chart is parsed, Then it is a valid snapshot that declares the default conventions", () => {
		for (const input of inputs) {
			const chart = ziweiChartSnapshotSchema.parse(publicGoldenChart(input));
			expect([
				chart.conventions.yearBoundary,
				chart.conventions.sihuaTable,
				chart.conventions.brightnessTable,
			]).toEqual(["lunar-new-year", "quanji", "quanshu"]);
		}
	});
});

describe("Given the inputs the golden covers", () => {
	const records = golden.records;

	test("When grouped, Then both genders, all five 五行局 and both 大限 directions appear", () => {
		expect(new Set(records.map((r) => r.input.gender))).toEqual(new Set(["male", "female"]));
		expect(new Set(records.map((r) => r.bureau)).size).toBe(5);
		expect(new Set(records.map((r) => r.direction))).toEqual(
			new Set(["clockwise", "counterclockwise"]),
		);
	});

	test("When the edges are read, Then a leap month, 晚子时, 早子时 and a date between 立春 and 春节 are all there", () => {
		expect(records.some((r) => r.lunar.includes("闰"))).toBe(true);
		expect(records.some((r) => r.input.hour === 23)).toBe(true);
		expect(records.some((r) => r.input.hour === 0)).toBe(true);
		const between = records.find(
			(r) => r.input.year === 2024 && r.input.month === 2 && r.input.day === 6,
		)!;
		expect(between.lunar.startsWith("2023 癸卯")).toBe(true);
	});
});
