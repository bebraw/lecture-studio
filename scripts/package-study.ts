import { cp, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { build } from "esbuild";
import { writeStudyAssets } from "../lib/study-assets.ts";

const destination = process.argv[2];
if (!destination) throw new Error("Specify a new package directory");
const output = resolve(destination);
await mkdir(output);
await writeStudyAssets(process.cwd(), join(output, "assets"));
await cp("public/lecture-assets", join(output, "public/lecture-assets"), {
  recursive: true,
  filter: (file) =>
    file.endsWith("lecture-assets") ||
    /(?:README\.md|\.(jpg|png|gif))$/.test(file),
});
await build({
  stdin: {
    contents: 'export { exportStudy } from "./lib/study-export.ts";',
    resolveDir: process.cwd(),
  },
  outfile: join(output, "lib/index.mjs"),
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  // YAML's CommonJS entry needs access to Node built-ins in the ESM bundle.
  banner: {
    js: 'import {createRequire} from "node:module"; const require = createRequire(import.meta.url);',
  },
  plugins: [
    {
      name: "prebuilt-study-assets",
      setup(builder) {
        builder.onLoad({ filter: /[/\\]lib[/\\]study-assets\.ts$/ }, () => ({
          contents: `import {cp} from "node:fs/promises";
          import {join} from "node:path";
          export const writeStudyAssets = (root, out) => cp(join(root, "assets"), out, {recursive:true});`,
        }));
      },
    },
  ],
});
await writeFile(
  join(output, "cli.mjs"),
  `#!/usr/bin/env node
import { exportStudy } from "./lib/index.mjs";
import { resolve } from "node:path";
const [config, output, ...extra] = process.argv.slice(2);
if (!config || !output || extra.length) throw new Error("Usage: export-study <course.json> <new-output-directory>");
const course = await exportStudy(resolve(config), resolve(output));
console.log("Exported " + course.modules.length + " modules to " + resolve(output));
`,
  { mode: 0o755 },
);
await writeFile(
  join(output, "package.json"),
  JSON.stringify(
    {
      name: "@bebraw/study-exporter",
      private: true,
      version: "0.1.0",
      type: "module",
      engines: { node: ">=24" },
      exports: "./lib/index.mjs",
      bin: { "export-study": "./cli.mjs" },
    },
    null,
    2,
  ) + "\n",
);
