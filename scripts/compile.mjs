import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);

// 从调用方的入口编译，依赖由 TypeScript 解析。每次运行独占临时目录。
export function loadSources(entries, lib = "ES2022") {
  const outDir = mkdtempSync(join(tmpdir(), "typeseter-"));
  try {
    execFileSync(process.execPath, [
      require.resolve("typescript/bin/tsc"),
      "--strict", "--target", "es2022", "--lib", lib,
      "--module", "commonjs", "--moduleResolution", "node",
      "--rootDir", ".", "--outDir", outDir,
      ...Object.values(entries).map((entry) => entry + ".ts"),
    ], { stdio: "inherit" });

    return Object.fromEntries(
      Object.entries(entries).map(([name, entry]) => [name, require(join(outDir, entry + ".js"))])
    );
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}
