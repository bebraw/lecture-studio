import { copyFile } from "node:fs/promises";
import { join } from "node:path";
import { build } from "esbuild";

export async function writeStudyAssets(root: string, outdir: string) {
  await build({
    entryPoints: [join(root, "public/study.ts")],
    outdir,
    bundle: true,
    splitting: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    minify: true,
    outExtension: { ".js": ".mjs" },
  });
  for (const file of ["study.css", "identity.css", "reveals.css"])
    await copyFile(join(root, "public", file), join(outdir, file));
}
