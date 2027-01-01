#!/usr/bin/env node
/**
 * 回归基线脚本（无第三方测试框架版本）。
 *
 * 用法：
 * - node scripts/regression.mjs           // 对比基线
 * - node scripts/regression.mjs --update  // 更新基线
 *
 * 思路：
 * 1) 先用 TypeScript 编译核心模块到临时 CJS 目录；
 * 2) 直接 require 编译产物执行 plain / markdown 排版；
 * 3) 与 tests/baseline 下快照文件做对比。
 */

import fs from "node:fs";
import path from "node:path";
import { loadSources } from "./compile.mjs";

const root = process.cwd();
const update = process.argv.includes("--update");

const fixtures = [
  {
    name: "plain",
    input: "tests/case/test-text-plain-regression.txt",
    expected: "tests/baseline/plain.output.txt",
    run: (mods, text) => mods.typeset(text, mods.defaultSettings),
  },
  {
    name: "markdown",
    input: "tests/case/test-text-markdown-regression.md",
    expected: "tests/baseline/markdown.output.md",
    run: (mods, text) => mods.typesetMarkdown(text, mods.defaultSettings, false),
    assertIdempotent: true,
  },
];

main();

function main() {
  const { core: mods } = loadSources({ core: "src/core/index" });

  let hasDiff = false;
  for (const f of fixtures) {
    const inputText = readText(path.join(root, f.input));
    const outputText = normalizeLf(f.run(mods, inputText));
    const expectedPath = path.join(root, f.expected);

    if (update) {
      ensureDir(path.dirname(expectedPath));
      fs.writeFileSync(expectedPath, outputText, "utf8");
      console.log(`[update] ${f.name}: ${f.expected}`);
      continue;
    }

    if (!fs.existsSync(expectedPath)) {
      console.error(`[missing] ${f.name}: ${f.expected}`);
      hasDiff = true;
      continue;
    }

    const expectedText = readText(expectedPath);
    if (expectedText !== outputText) {
      hasDiff = true;
      const msg = firstDiff(expectedText, outputText);
      console.error(`[diff] ${f.name}: ${msg}`);
    } else {
      console.log(`[ok] ${f.name}`);
    }

    if (f.assertIdempotent) {
      const secondPass = normalizeLf(f.run(mods, outputText));
      if (secondPass !== outputText) {
        hasDiff = true;
        const msg = firstDiff(outputText, secondPass);
        console.error(`[non-idempotent] ${f.name}: ${msg}`);
      } else {
        console.log(`[ok] ${f.name} idempotent`);
      }
    }
  }

  if (!update && hasDiff) {
    process.exitCode = 1;
  }
}

function readText(filePath) {
  return normalizeLf(fs.readFileSync(filePath, "utf8"));
}

function normalizeLf(text) {
  return text.replace(/\r\n/g, "\n");
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

/** 返回第一处差异，便于快速定位。 */
function firstDiff(a, b) {
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i += 1) {
    if (a[i] !== b[i]) {
      const line = a.slice(0, i).split("\n").length;
      return `line ${line}, index ${i}`;
    }
  }
  return "unknown diff";
}
