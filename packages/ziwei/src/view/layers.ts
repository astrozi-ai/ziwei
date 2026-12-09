import { BRANCHES, type BranchName } from "@iching/core";
import { ZiweiChartError } from "../chart.ts";
import {
	calculateZiweiEmptyPalaceBorrowing,
	ziweiPalaceNetwork,
	type ZiweiPalaceNetwork,
} from "../palace-relations.ts";
import { calculateZiweiPalaceStemSihua } from "../palace-stem-sihua.ts";
import type { ZiweiChartSnapshot, ZiweiPalace } from "../snapshot.ts";
import { branchAt, ZIWEI_BOARD_RING } from "./board.ts";
import type {
	ZiweiEmptyPalaceBorrowingView,
	ZiweiFlyingSihuaEntry,
	ZiweiPalaceNetworkView,
	ZiweiSanheLayerView,
	ZiweiSanheSelection,
	ZiweiSelfSihuaMarker,
	ZiweiSihuaLayerView,
	ZiweiSihuaPalaceView,
	ZiweiSihuaSelection,
} from "./types.ts";

function projectPalaceNetwork(network: ZiweiPalaceNetwork): ZiweiPalaceNetworkView {
	return Object.freeze({
		palaceIndex: network.palaceIndex,
		branch: branchAt(network.palaceIndex),
		wealthPalaceIndex: network.wealthPalaceIndex,
		wealthBranch: branchAt(network.wealthPalaceIndex),
		careerPalaceIndex: network.careerPalaceIndex,
		careerBranch: branchAt(network.careerPalaceIndex),
		oppositePalaceIndex: network.oppositePalaceIndex,
		oppositeBranch: branchAt(network.oppositePalaceIndex),
		trinePalaceIndexes: Object.freeze([...network.trinePalaceIndexes] as [number, number, number]),
		trineBranches: Object.freeze([
			branchAt(network.trinePalaceIndexes[0]),
			branchAt(network.trinePalaceIndexes[1]),
			branchAt(network.trinePalaceIndexes[2]),
		] as [BranchName, BranchName, BranchName]),
		squarePalaceIndexes: Object.freeze([...network.squarePalaceIndexes] as [
			number,
			number,
			number,
			number,
		]),
		squareBranches: Object.freeze([
			branchAt(network.squarePalaceIndexes[0]),
			branchAt(network.squarePalaceIndexes[1]),
			branchAt(network.squarePalaceIndexes[2]),
			branchAt(network.squarePalaceIndexes[3]),
		] as [BranchName, BranchName, BranchName, BranchName]),
		flankingPalaceIndexes: Object.freeze([...network.flankingPalaceIndexes] as [number, number]),
		flankingBranches: Object.freeze([
			branchAt(network.flankingPalaceIndexes[0]),
			branchAt(network.flankingPalaceIndexes[1]),
		] as [BranchName, BranchName]),
	});
}

function selfSihuaMarkersOf(palace: ZiweiPalace): readonly ZiweiSelfSihuaMarker[] {
	const oppositeIndex = ziweiPalaceNetwork(palace.branchIndex).oppositePalaceIndex;
	const markers: ZiweiSelfSihuaMarker[] = [];
	for (const star of [...palace.mainStars, ...palace.auxiliaryStars]) {
		for (const mark of star.selfSihua) {
			const sourcePalaceIndex = mark.direction === "outward" ? palace.branchIndex : oppositeIndex;
			markers.push(
				Object.freeze({
					palaceIndex: palace.branchIndex,
					branch: palace.branch,
					star: star.name,
					direction: mark.direction,
					sihua: mark.sihua,
					sourcePalaceIndex,
					sourceBranch: branchAt(sourcePalaceIndex),
				}),
			);
		}
	}
	return Object.freeze(markers);
}

/**
 * 四化盘面层：拷贝 `calculateZiweiPalaceStemSihua` 的十二宫宫干飞化与各宫自化标记。
 * 显式传入 `selection.palaceIndex` 时附带该宫的飞化列表与三方四正，不设默认选中宫。
 */
export function ziweiSihuaLayerView(
	chart: ZiweiChartSnapshot,
	selection?: ZiweiSihuaSelection,
): ZiweiSihuaLayerView {
	const stemSihuaList = calculateZiweiPalaceStemSihua(chart);
	const flyingByBranchIndex: readonly (readonly [
		ZiweiFlyingSihuaEntry,
		ZiweiFlyingSihuaEntry,
		ZiweiFlyingSihuaEntry,
		ZiweiFlyingSihuaEntry,
	])[] = stemSihuaList.map((entry) => {
		const projected = entry.sihua.map((landing) =>
			Object.freeze({
				sourcePalaceIndex: entry.palaceIndex,
				sourceBranch: entry.branch,
				sourceStem: entry.stem,
				targetPalaceIndex: landing.palaceIndex,
				targetBranch: branchAt(landing.palaceIndex),
				star: landing.star,
				sihua: landing.sihua,
			}),
		);
		return Object.freeze(projected) as readonly [
			ZiweiFlyingSihuaEntry,
			ZiweiFlyingSihuaEntry,
			ZiweiFlyingSihuaEntry,
			ZiweiFlyingSihuaEntry,
		];
	});

	const palaces: ZiweiSihuaPalaceView[] = [];
	const allMarkers: ZiweiSelfSihuaMarker[] = [];
	for (const branch of ZIWEI_BOARD_RING) {
		const branchIndex = BRANCHES.indexOf(branch);
		const palace = chart.palaces[branchIndex];
		const flyingSihua = flyingByBranchIndex[branchIndex];
		if (palace === undefined || flyingSihua === undefined) {
			throw new ZiweiChartError("ZIWEI_INPUT_INVALID", "chart 缺少十二宫", { branchIndex });
		}
		const selfSihua = selfSihuaMarkersOf(palace);
		allMarkers.push(...selfSihua);
		palaces.push(
			Object.freeze({
				branchIndex,
				branch,
				stem: palace.stem,
				palaceName: palace.name,
				flyingSihua,
				selfSihua,
			}),
		);
	}

	const rawSelected = selection?.palaceIndex ?? null;
	if (rawSelected === null) {
		return Object.freeze({
			palaces: Object.freeze(palaces),
			selfSihuaMarkers: Object.freeze(allMarkers),
			selectedPalaceIndex: null,
			selectedFlyingSihua: Object.freeze([]),
			selectedNetwork: null,
		});
	}

	const network = ziweiPalaceNetwork(rawSelected);
	const selectedFlyingSihua = flyingByBranchIndex[network.palaceIndex] ?? Object.freeze([]);
	return Object.freeze({
		palaces: Object.freeze(palaces),
		selfSihuaMarkers: Object.freeze(allMarkers),
		selectedPalaceIndex: network.palaceIndex,
		selectedFlyingSihua,
		selectedNetwork: projectPalaceNetwork(network),
	});
}

/**
 * 三合盘面层：拷贝选中宫的 `ziweiPalaceNetwork`（三方四正与夹宫）与全盘 `calculateZiweiEmptyPalaceBorrowing`（空宫借星）。
 */
export function ziweiSanheLayerView(
	chart: ZiweiChartSnapshot,
	selection: ZiweiSanheSelection,
): ZiweiSanheLayerView {
	const borrowingList: ZiweiEmptyPalaceBorrowingView[] = calculateZiweiEmptyPalaceBorrowing(
		chart,
	).map((item) =>
		Object.freeze({
			palaceIndex: item.palaceIndex,
			branch: branchAt(item.palaceIndex),
			borrowedFromPalaceIndex: item.borrowedFromPalaceIndex,
			borrowedFromBranch: branchAt(item.borrowedFromPalaceIndex),
			borrowedMainStars: Object.freeze([...item.borrowedMainStars]),
		}),
	);
	const network = projectPalaceNetwork(ziweiPalaceNetwork(selection.palaceIndex));
	const selectedPalaceBorrowing =
		borrowingList.find((item) => item.palaceIndex === network.palaceIndex) ?? null;

	return Object.freeze({
		selectedPalaceIndex: network.palaceIndex,
		selectedBranch: network.branch,
		network,
		emptyPalaceBorrowing: Object.freeze(borrowingList),
		selectedPalaceBorrowing,
	});
}
