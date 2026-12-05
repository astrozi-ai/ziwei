// Source check for packages exported from the private source repository.
//
// Every packages/<dir>/source.json names the commit a package was exported from and a sha256
// digest over the package files. This script recomputes that digest and fails when a file was
// added, removed or edited by hand: fix the package at its source and export it again.
//
// Files: what `git add -A` would track under packages/<dir>/ (tracked plus untracked files that
// .gitignore does not exclude, so build output never counts), except source.json itself.
// Digest: sha256 over those files sorted by the UTF-8 bytes of their package-relative POSIX
// path; for each file it hashes the path, NUL, the decimal byte length, NUL, then the bytes.
//
// No npm dependencies on purpose: it runs before `bun install` and is copied verbatim into
// public repositories. Usage: bun scripts/check-source.ts [repo-root]
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

export const SOURCE_FILE = "source.json";

export interface SourceRecord {
	schemaVersion: 1;
	package: string;
	version: string;
	source: { repository: string; commit: string; path: string; dirty: boolean };
	tree: { algorithm: "sha256"; digest: string };
}

function gitFiles(root: string, prefix: string): string[] {
	const args = [
		"git",
		"ls-files",
		"-z",
		"--cached",
		"--others",
		"--exclude-standard",
		"--",
		prefix,
	];
	const out = Bun.spawnSync(args, { cwd: root, stdout: "pipe", stderr: "pipe" });
	if (out.exitCode !== 0)
		throw new Error(`git ls-files failed in ${root}: ${out.stderr.toString().trim()}`);
	return [...new Set(out.stdout.toString().split("\0").filter(Boolean))];
}

/** Package-relative POSIX paths the digest covers. */
export function packageFiles(root: string, dir: string): string[] {
	const prefix = `packages/${dir}/`;
	return gitFiles(root, prefix)
		.filter((path) => existsSync(join(root, path)))
		.map((path) => path.slice(prefix.length))
		.filter((path) => path !== SOURCE_FILE);
}

/** sha256 over sorted (path, bytes) pairs; each pair is framed by its path and byte length. */
export function treeDigest(files: Iterable<readonly [string, Uint8Array]>): string {
	const hash = createHash("sha256");
	const sorted = [...files].sort(([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
	for (const [path, bytes] of sorted) {
		hash.update(`${path}\0${bytes.byteLength}\0`);
		hash.update(bytes);
	}
	return hash.digest("hex");
}

export function digestPackage(root: string, dir: string): string {
	const packageDir = join(root, "packages", dir);
	return treeDigest(
		packageFiles(root, dir).map((path) => [path, readFileSync(join(packageDir, path))] as const),
	);
}

function readJson<T>(path: string): T {
	return JSON.parse(readFileSync(path, "utf8")) as T;
}

/** Problems with one exported package; empty when it matches its source.json. */
export function checkPackage(root: string, dir: string): string[] {
	const packageDir = join(root, "packages", dir);
	const record = readJson<SourceRecord>(join(packageDir, SOURCE_FILE));
	const manifest = readJson<{ name?: string; version?: string }>(join(packageDir, "package.json"));
	const problems: string[] = [];
	if (manifest.name !== record.package || manifest.version !== record.version) {
		problems.push(
			`package.json is ${manifest.name}@${manifest.version}, ${SOURCE_FILE} says ${record.package}@${record.version}`,
		);
	}
	const actual = digestPackage(root, dir);
	if (record.tree.algorithm !== "sha256" || actual !== record.tree.digest) {
		problems.push(
			`tree digest ${actual} differs from ${SOURCE_FILE}; change the source and export again`,
		);
	}
	return problems;
}

/** Every packages/<dir> with a source.json; a package without one was not exported. */
export function checkRepository(root: string): string[] {
	const packagesDir = join(root, "packages");
	if (!existsSync(packagesDir)) return [];
	return readdirSync(packagesDir, { withFileTypes: true })
		.filter(
			(entry) => entry.isDirectory() && existsSync(join(packagesDir, entry.name, SOURCE_FILE)),
		)
		.flatMap((entry) =>
			checkPackage(root, entry.name).map((problem) => `packages/${entry.name}: ${problem}`),
		);
}

if (import.meta.main) {
	const problems = checkRepository(resolve(process.argv[2] ?? "."));
	for (const problem of problems) console.error(problem);
	if (problems.length > 0) process.exit(1);
	console.log("source check: every exported package matches its source.json");
}
