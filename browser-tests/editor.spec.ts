import { expect, test } from "@playwright/test";
import { fixture } from "../tests/fixture.ts";

test("editing a repository deck saves only the chosen fields and refuses a stale save", async ({
  page,
}) => {
  const { address, stop } = await fixture();
  const source =
    "# Deck\r\n\r\n## Presentation\r\n\r\n```yaml\r\nversion: 1\r\n```\r\n\r\n## Slide: One\r\n\r\n```yaml\r\nid: one\r\npublication:\r\n  explanation: Print only\r\n```\r\n\r\nFirst body\r\n\r\n<!-- speaker-notes -->\r\n\r\nPrivate note\r\n";
  const image = "![Cover](./assets/cover.svg)";
  const deckSource = source.replace("First body", image);
  try {
    await page.goto(address.origin + "/editor");
    await page.evaluate(async (source) => {
      const dir = await navigator.storage.getDirectory();
      const file = await dir.getFileHandle("example.md", { create: true });
      const stream = await file.createWritable();
      await stream.write(source);
      await stream.close();
      const assets = await dir.getDirectoryHandle("assets", { create: true });
      const cover = await assets.getFileHandle("cover.svg", { create: true });
      const graphic = await cover.createWritable();
      await graphic.write(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="teal"/></svg>',
      );
      await graphic.close();
      Object.defineProperty(window, "showDirectoryPicker", {
        value: async () => dir,
      });
    }, deckSource);
    await page.getByRole("button", { name: "Open slides folder" }).click();
    await expect(
      page.frameLocator("iframe").getByRole("img", { name: "Cover" }),
    ).toHaveJSProperty("naturalWidth", 1280);
    await page.getByLabel("Layout").selectOption("split-title");
    await page.getByLabel("Slide Markdown").fill("Revised **body**");
    const projection = page.frameLocator("iframe").locator("#stage-content");
    await expect(projection.locator("strong")).toHaveText("body");
    await expect(page.locator("iframe")).toHaveCSS("width", "1920px");
    await expect(projection).not.toContainText("Private note");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Saved example.md");
    expect(
      await page.evaluate(async () => {
        const dir = await navigator.storage.getDirectory();
        const file = await dir.getFileHandle("example.md");
        return (await file.getFile()).text();
      }),
    ).toBe(
      source
        .replace("Print only\r\n", "Print only\r\nlayout: split-title\r\n")
        .replace("First body", "Revised **body**"),
    );
    await page.getByLabel("Title", { exact: true }).fill("Renamed");
    await page.evaluate(async () => {
      const dir = await navigator.storage.getDirectory();
      const stream = await (
        await dir.getFileHandle("example.md")
      ).createWritable();
      await stream.write("external revision");
      await stream.close();
    });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status")).toContainText(
      "File changed on disk",
    );
  } finally {
    await stop();
  }
});
