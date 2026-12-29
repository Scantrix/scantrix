import { describe, it, expect, afterEach } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { loadBaseline } from "../src/diffTracker";
import { scanRepo } from "../src/scanner";
import { writeReportArtifacts } from "../src/report";

const finding = { findingId: "PW-FLAKE-001", severity: "high", title: "Hard waits", description: "", recommendation: "", evidence: [] };

let tmp: string | undefined;
async function tmpDir() {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "scantrix-diff-"));
  return tmp;
}
afterEach(async () => {
  if (tmp) await fs.rm(tmp, { recursive: true, force: true });
  tmp = undefined;
});

async function writeJson(value: unknown) {
  const file = path.join(await tmpDir(), "findings.json");
  await fs.writeFile(file, JSON.stringify(value), "utf8");
  return file;
}

describe("loadBaseline", () => {
  it("reads the report's findings.json ({ repoName, findings })", async () => {
    const file = await writeJson({ repoName: "demo", findings: [finding] });
    expect(await loadBaseline(file)).toEqual([finding]);
  });

  it("reads a snapshot's findings.json (plain array)", async () => {
    expect(await loadBaseline(await writeJson([finding]))).toEqual([finding]);
  });

  it("returns no findings for JSON of any other shape", async () => {
    expect(await loadBaseline(await writeJson({ hello: "world" }))).toEqual([]);
    expect(await loadBaseline(await writeJson(null))).toEqual([]);
  });
});

describe("writeReportArtifacts with a baseline in the output folder", () => {
  it("compares against the baseline as it was before this run overwrote it", async () => {
    const outDir = await tmpDir();
    const baselinePath = path.join(outDir, "findings.json");
    const gone = { ...finding, findingId: "OLD-001" };
    await fs.writeFile(baselinePath, JSON.stringify({ repoName: "demo", findings: [gone] }), "utf8");

    const results = await scanRepo(path.join(__dirname, "fixtures", "deprecated-repo"));
    await writeReportArtifacts(outDir, results, { baselinePath });

    const diff = JSON.parse(await fs.readFile(path.join(outDir, "audit_diff.json"), "utf8"));
    expect(diff.resolvedFindings.map((f: { findingId: string }) => f.findingId)).toEqual(["OLD-001"]);
  });
});
