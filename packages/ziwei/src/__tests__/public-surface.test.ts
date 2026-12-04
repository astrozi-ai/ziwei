import { describe, expect, test } from "vitest";
import { hits, publicTestFiles, publishedFiles } from "./public-files.ts";

/**
 * `@iching/ziwei` 要随 `@iching/core` 一起公开发布，源码另放公开仓。对外的文件里裁定只署名 AstroZi 加日期；
 * 上游提交哈希、文件哈希、私有 issue 编号、私有文档路径留在 fortune-algo 的 `__tests__/private/`，由本测试守住。
 * 个人署名的检查在 `private/` 里做，免得公开测试自己写出署名。
 */
const PUBLISHED = publishedFiles();
const PUBLIC_TESTS = publicTestFiles();

const FORBIDDEN: readonly { name: string; pattern: RegExp }[] = [
  { name: "hash-shaped hex", pattern: /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,}\b/ },
  { name: "private issue number", pattern: /(?:^|[^\w&])#\d+\b/ },
  { name: "absolute path", pattern: /\/Users\/|\/home\/|\/root\/|[A-Z]:\\/ },
  { name: "private repository path", pattern: /docs\/researches|_ops\/|_ref\/|vault\// },
  // `[:]` 让这一行本身不被自己匹配到。
  { name: "author_guidance not in the public form", pattern: /author_guidance[:](?! AstroZi, \d{4}-\d{2}-\d{2})/ },
];

describe("Given the files @iching/ziwei publishes to npm", () => {
  test("When listed, Then they are the package sources plus README, package.json and tsconfig.build.json, without tests", () => {
    const paths = PUBLISHED.map((file) => file.path);
    expect(paths).toContain("src/index.ts");
    expect(paths).toContain("README.md");
    expect(paths.some((path) => path.includes("__tests__") || path.endsWith(".test.ts"))).toBe(false);
  });

  for (const { name, pattern } of FORBIDDEN) {
    test(`When scanned for ${name}, Then no published file matches`, () => {
      expect(hits(PUBLISHED, pattern)).toEqual([]);
    });
  }
});

describe("Given the tests the public source repository carries", () => {
  test("When listed, Then they leave out everything under __tests__/private", () => {
    const paths = PUBLIC_TESTS.map((file) => file.path);
    expect(paths).toContain("src/__tests__/chart.test.ts");
    expect(paths).toContain("src/__tests__/public-surface.test.ts");
    expect(paths.some((path) => path.includes("/private/"))).toBe(false);
  });

  test("When their imports are read, Then none reaches into __tests__/private", () => {
    expect(hits(PUBLIC_TESTS, /from\s+["']\.\/private\/|["']\.\.\/private\//)).toEqual([]);
  });

  for (const { name, pattern } of FORBIDDEN) {
    test(`When scanned for ${name}, Then no public test matches`, () => {
      expect(hits(PUBLIC_TESTS, pattern)).toEqual([]);
    });
  }
});
