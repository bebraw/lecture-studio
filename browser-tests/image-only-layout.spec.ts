import { test, expect, type Locator } from "@playwright/test";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { fixture } from "../tests/fixture.ts";
import { sections } from "../lib/material.ts";
import { authoringMarkdown, parsePresentation } from "../lib/presentation.ts";
import { loadPresentationImages } from "../lib/presentation-images.ts";
import { pdfSlides, publicationDeck } from "../lib/pdf-plan.ts";

const image = (width: number, height: number) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#142d40"/><rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="none" stroke="#e59b38" stroke-width="2"/></svg>`,
  );
const assets = {
  "wide.svg": image(2400, 600),
  "tall.svg": image(600, 1200),
  "small.svg": image(120, 120),
};
const readImage = async (path: string) => {
  const asset = Object.entries(assets).find(([name]) => path.endsWith(name));
  if (!asset) throw new Error("Unknown test image " + path);
  return asset[1];
};
const markdown = `## Presentation
\`\`\`yaml
version: 1
title: Image-only layout
identity:
  logo: ./small.svg
  logoPosition: top-right
  logoScale: 2
  presenter: Example presenter
\`\`\`

## Slide: Ordinary opening
\`\`\`yaml
id: opening
type: title
source: Ordinary source
\`\`\`
Ordinary content.

${["wide", "tall", "small"]
  .map(
    (name) => `## Slide: ${name} screenshot
\`\`\`yaml
id: ${name}
layout: image-only
chapter: Context
source: Screenshot source
\`\`\`
![${name} image](./${name}.svg)

<!-- speaker-notes -->
Private ${name} speaking notes.
`,
  )
  .join("\n")}

## Slide: Ordinary image
\`\`\`yaml
id: ordinary
\`\`\`
![Ordinary image](./wide.svg)
`;

async function expectFullCanvas(root: Locator, width: number, height: number) {
  const main = root.locator("main");
  await expect(main).toHaveAttribute("aria-label", /screenshot/);
  await expect(root.locator("h1")).toHaveCount(0);
  for (const selector of ["header", "footer", "aside", "#slide-progress"])
    for (const element of await root.locator(selector).all())
      await expect(element).toBeHidden();
  await expect(main.locator("img")).toHaveCount(1);
  const geometry = await main.evaluate(async (element) => {
    const image = element.querySelector("img")!;
    await image.decode();
    const canvas = element.parentElement!.getBoundingClientRect();
    const main = element.getBoundingClientRect();
    const picture = image.getBoundingClientRect();
    return {
      main: [main.x - canvas.x, main.y - canvas.y, main.width, main.height],
      image: [
        picture.x - canvas.x,
        picture.y - canvas.y,
        picture.width,
        picture.height,
      ],
      fit: getComputedStyle(image).objectFit,
      natural: [image.naturalWidth, image.naturalHeight],
    };
  });
  expect(geometry.main).toEqual([0, 0, width, height]);
  expect(geometry.image).toEqual([0, 0, width, height]);
  expect(geometry.fit).toBe("contain");
  expect(geometry.natural.every((dimension) => dimension > 0)).toBe(true);
}

test("image-only stage and preview fill the canvas, retain titles and notes, and restore ordinary slides", async ({
  browser,
}, testInfo) => {
  const path = "Lectures/Test/Presentations/Image-only.md";
  const local = await fixture({
    library: {
      status: "Connected",
      list: async () => [{ path, label: "Image-only" }],
      read: async () => sections(markdown),
      readImage,
      close: async () => {},
    },
  });
  const desk = await browser.newPage();
  const stage = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  try {
    await desk.goto(local.address.deskUrl);
    await desk.locator("#presentation-name").click();
    await desk.locator("#presentation-load").click();
    await desk.locator("#live-toggle").click();
    await stage.goto(local.address.stageUrl);
    await stage.addStyleTag({
      content: await readFile("audience/audience.css", "utf8"),
    });
    const preview = desk.frameLocator("#current-stage > iframe");
    const deck = parsePresentation(sections(markdown));
    for (const step of deck.steps) {
      await expect(desk.locator(`[data-step-id="${step.id}"]`)).toHaveAttribute(
        "aria-current",
        "step",
      );
      if (step.layout) {
        await expect(
          stage.getByRole("main", { name: step.title }),
        ).toBeVisible();
        await expect(
          preview.getByRole("main", { name: step.title }),
        ).toBeVisible();
        await expect(desk.locator("#graph-notes")).toHaveText(step.notes!);
        await expectFullCanvas(preview.locator(".stage"), 1920, 1080);
        for (const audience of [false, true]) {
          await stage
            .locator("body")
            .evaluate(
              (body, audience) => body.classList.toggle("audience", audience),
              audience,
            );
          for (const size of [
            { width: 1920, height: 1080 },
            { width: 1280, height: 720 },
            { width: 1440, height: 1080 },
          ]) {
            await stage.setViewportSize(size);
            await expectFullCanvas(
              stage.locator(".stage"),
              size.width,
              size.height,
            );
          }
        }
        await stage.screenshot({ path: testInfo.outputPath(step.id + ".png") });
      } else {
        for (const surface of [stage, preview]) {
          await expect(
            surface.getByRole("heading", { name: step.title }),
          ).toBeVisible();
          await expect(surface.locator("header")).toBeVisible();
          await expect(surface.locator("footer")).toBeVisible();
          await expect(surface.locator(".identity-top-logo")).toBeVisible();
          await expect(surface.locator(".presentation-identity")).toBeVisible();
          await expect(surface.locator("#slide-number")).toBeVisible();
          await expect(surface.locator("main")).not.toHaveAttribute(
            "aria-label",
          );
        }
      }
      if (step.next) await desk.locator("#graph-next").click();
    }
  } finally {
    await desk.close();
    await stage.close();
    await local.stop();
  }
});

test("both PDF renderers give wide, tall and small images the full 16:9 and 4:3 canvas", async ({
  page,
}) => {
  const deck = parsePresentation(sections(markdown));
  // Authoring round-trips preserve opt-in metadata and private notes.
  expect(parsePresentation(sections(authoringMarkdown(deck)))).toEqual(deck);
  const css = (await readFile("public/style.css", "utf8"))
    .replace(/^@import[^;]+;/gm, "")
    .replaceAll("#stage-content", ".pdf-content");
  const identityCss = await readFile("public/identity.css", "utf8");
  const pdfCss = await readFile("public/pdf.css", "utf8");
  const bundle = await build({
    entryPoints: ["public/pdf-renderer.ts"],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    external: ["/vendor/*"],
  });
  for (const height of [1080, 1440]) {
    await page.setViewportSize({ width: 1920, height });
    for (const mode of ["presentation", "publication"] as const) {
      await page.setContent("<body></body>");
      await page.addStyleTag({
        content:
          css +
          identityCss +
          pdfCss +
          `:root{--pdf-width:1920px;--pdf-height:${height}px}`,
      });
      await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
      const exported = mode === "publication" ? publicationDeck(deck) : deck;
      await loadPresentationImages(exported, readImage);
      const slides = pdfSlides(exported, {}, mode);
      expect(JSON.stringify(slides)).not.toContain("Private");
      await page.evaluate((slides) => window.renderPdf(slides), slides);
      for (const slide of slides) {
        const root = page.locator(`[data-slide="${slide.id}"]`);
        if (slide.stage.layout) await expectFullCanvas(root, 1920, height);
        else {
          await expect(root.locator("h1")).toHaveText(slide.stage.title!);
          await expect(root.locator("header")).toBeVisible();
          await expect(root.locator(".identity-top-logo")).toBeVisible();
          await expect(root.locator("footer")).toContainText(slide.label);
        }
      }
    }
  }
});
