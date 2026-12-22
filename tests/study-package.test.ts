import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("packed CLI and API export the same course without Studio dependencies", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "study-consumer-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const config = resolve("examples/self-study/course.json");
  execFileSync(process.execPath, [
    "--import",
    "tsx",
    "scripts/package-study.ts",
    join(cwd, "package"),
  ]);
  const archive = execFileSync(
    "npm",
    ["pack", "./package", "--silent", "--ignore-scripts"],
    { cwd, encoding: "utf8" },
  ).trim();
  execFileSync(
    "npm",
    [
      "install",
      "--offline",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "./" + archive,
    ],
    { cwd },
  );
  await rm(join(cwd, "package"), { recursive: true });
  const manifest = await readFile(
    join(cwd, "node_modules/@bebraw/study-exporter/package.json"),
    "utf8",
  );
  assert.equal(JSON.parse(manifest).private, true);
  execFileSync(
    process.execPath,
    ["node_modules/.bin/export-study", config, "cli"],
    { cwd },
  );
  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import { exportStudy } from "@bebraw/study-exporter";
    import assert from "node:assert/strict";
    await exportStudy(process.argv[1], "api");
    await assert.rejects(exportStudy(process.argv[1], "api"), /already exists/);
  `,
      config,
    ],
    { cwd },
  );
  for (const file of [
    "course.json",
    "scalability/module.json",
    "assets/study.mjs",
    "assets/study.css",
    "scalability/demos/amdahl.html",
  ]) {
    const cli = await readFile(join(cwd, "cli", file), "utf8");
    assert.ok(cli.length > 0);
    assert.equal(cli, await readFile(join(cwd, "api", file), "utf8"));
    assert.ok(!cli.includes("PRIVATE_"));
  }
});
