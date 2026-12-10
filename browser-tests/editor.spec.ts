import { expect, test } from "@playwright/test";
import { fixture } from "../tests/fixture.ts";

test("editing a list and a link on the slide leaves neighboring source blocks intact", async ({
  page,
}) => {
  const { address, stop } = await fixture();
  const before = "Keep _these exact delimiters_.\n\n";
  const after =
    "\n\n<!-- private marker -->\n\n| key | value |\n| --- | --- |\n| x | 1 |";
  try {
    await page.goto(address.origin + "/editor");
    await page.locator("#file").setInputFiles({
      name: "guide.md",
      mimeType: "text/markdown",
      buffer: Buffer.from(
        "# Guide\n\n" + before + "- One\n- Two" + after + "\n",
      ),
    });
    const projection = page.frameLocator("iframe");
    await projection.getByText("Two", { exact: true }).click();
    const rich = projection.getByRole("textbox", {
      name: "Edit slide content",
    });
    await rich.press("End");
    await rich.press("Enter");
    await page.keyboard.type("Three");
    await rich.getByText("Three", { exact: true }).dblclick();
    page.once("dialog", (dialog) => {
      void dialog.accept("https://example.org/three");
    });
    await page.getByRole("button", { name: "Link", exact: true }).click();
    await expect(rich.locator("li").last().getByRole("link")).toHaveAttribute(
      "href",
      "https://example.org/three",
    );
    const value = await page.getByLabel("Slide Markdown").inputValue();
    expect(value.startsWith(before)).toBe(true);
    expect(value.endsWith(after)).toBe(true);
    expect(value).toContain("[Three](https://example.org/three)");
    await expect(projection.getByRole("table")).toBeVisible();
  } finally {
    await stop();
  }
});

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
    const slideTitle = projection.getByLabel("Edit slide title");
    await slideTitle.fill("Edited on slide");
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
      "Edited on slide",
    );
    await projection.locator("p").click();
    const rich = projection.getByRole("textbox", {
      name: "Edit slide content",
    });
    await rich.press("End");
    // At the end of the bold run, explicitly return to plain text.
    await rich.press("ControlOrMeta+b");
    await rich.press("Space");
    await page.keyboard.type("today");
    for (const _ of "today") await rich.press("Shift+ArrowLeft");
    await page.getByRole("button", { name: "Italic" }).click();
    await expect(rich.locator("em")).toHaveText("today");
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
        .replace("Slide: One", "Slide: Edited on slide")
        .replace("First body", "Revised **body** *today*"),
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
