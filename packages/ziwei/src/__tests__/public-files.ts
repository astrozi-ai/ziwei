import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * 哪些文件对外：npm 包发布 `package.json` `files` 列出的文件（src 去掉测试，加 README 与 package.json）；
 * 公开源码仓另带 `src/__tests__` 里除 `private/` 以外的测试。`private/` 只留在 fortune-algo：
 * 里面是上游提交与文件哈希、与 AstroZi 的逐项比对夹具和私有出处记录。
 */
export const PACKAGE_ROOT = resolve(import.meta.dirname, "../..");

export type PublicFile = { path: string; text: string };

function walk(dir: string, keep: (path: string, isDir: boolean) => boolean): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (!keep(path, entry.isDirectory())) return [];
		return entry.isDirectory() ? walk(path, keep) : [path];
	});
}

function read(paths: string[]): PublicFile[] {
	return paths.map((path) => ({
		path: relative(PACKAGE_ROOT, path),
		text: readFileSync(path, "utf8"),
	}));
}

const isTest = (path: string, isDir: boolean) =>
	isDir ? path.endsWith("__tests__") : path.endsWith(".test.ts");

/** npm 包里的文件。 */
export function publishedFiles(): PublicFile[] {
	const sources = walk(join(PACKAGE_ROOT, "src"), (path, isDir) => !isTest(path, isDir));
	return read([
		...sources,
		join(PACKAGE_ROOT, "README.md"),
		join(PACKAGE_ROOT, "package.json"),
		join(PACKAGE_ROOT, "tsconfig.build.json"),
	]);
}

/** 公开源码仓额外带的测试：`src/__tests__` 去掉 `private/`。 */
export function publicTestFiles(): PublicFile[] {
	return read(
		walk(
			join(PACKAGE_ROOT, "src", "__tests__"),
			(path, isDir) => !(isDir && path.endsWith("private")),
		),
	);
}

/** 每个匹配行，写成 `路径:行号`。 */
export function hits(files: PublicFile[], pattern: RegExp): string[] {
	return files.flatMap((file) =>
		file.text
			.split("\n")
			.flatMap((line, index) => (pattern.test(line) ? [`${file.path}:${index + 1}`] : [])),
	);
}
