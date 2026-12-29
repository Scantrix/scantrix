import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "fs";
import { builtinModules } from "module";
import path from "path";
import ts from "typescript";

const ROOT = path.resolve(__dirname, "..");

describe("published package", () => {
  it("declares every package that src imports as a runtime dependency", () => {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const srcDir = path.join(ROOT, "src");

    const imported = new Set<string>();
    for (const file of readdirSync(srcDir, { recursive: true, encoding: "utf8" })) {
      if (!file.endsWith(".ts")) continue;
      const source = readFileSync(path.join(srcDir, file), "utf8");
      for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
        if (fileName.startsWith(".") || fileName.startsWith("node:")) continue;
        const parts = fileName.split("/");
        const name = fileName.startsWith("@") ? `${parts[0]}/${parts[1]}` : parts[0];
        if (!builtinModules.includes(name)) imported.add(name);
      }
    }

    expect([...imported].filter((name) => !pkg.dependencies[name])).toEqual([]);
  });
});
