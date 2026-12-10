import MarkdownIt from "markdown-it";
import { parseDocument } from "yaml";
import type { Theme } from "./models.ts";

const markdown = new MarkdownIt({ html: true });
const notesMarker = "<!-- speaker-notes -->";
type Range = { start: number; end: number };
type Field = Range & { value: string; prefix: string; suffix: string };
export interface EditableSlide {
  title?: Field;
  body: Field;
  notes?: Field;
  layout?: Field;
}

/** Source offsets refer to the original document, including its line endings. */
export function openDeck(source: string) {
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.split(/\r?\n/);
  const offsets = [0];
  for (const match of source.matchAll(/\n/g)) offsets.push(match.index + 1);
  const offset = (line: number) => offsets[line] ?? source.length;
  const field = (
    start: number,
    end: number,
    prefix = "",
    suffix = "",
  ): Field => ({
    start,
    end,
    value: source.slice(start, end).replaceAll("\r\n", "\n"),
    prefix,
    suffix,
  });
  const content = (first: number, end: number) => {
    while (first < end && !lines[first]?.trim()) first++;
    while (end > first && !lines[end - 1]?.trim()) end--;
    if (first === end)
      return field(offset(first), offset(first), "", newline + newline);
    return field(offset(first), offset(end - 1) + lines[end - 1]!.length);
  };
  const frontEnd =
    lines[0]?.trim() === "---"
      ? lines.findIndex((line, i) => i > 0 && line.trim() === "---")
      : -1;
  const marp =
    frontEnd > 0 &&
    parseDocument(lines.slice(1, frontEnd).join("\n")).get("marp") === true;
  const first = frontEnd > 0 ? frontEnd + 1 : 0;
  const blocks = markdown
    .parse(lines.slice(first).join("\n"), {})
    .filter((t) => t.level === 0 && t.map)
    .map((t) => ({
      type: t.type,
      from: t.map![0] + first,
      to: t.map![1] + first,
      markup: t.markup,
    }));
  const headings = blocks.filter((b) => b.type === "heading_open");
  const presentation = headings.find((b) =>
    /^## Presentation\s*$/.test(lines[b.from]!),
  );
  const studio = !marp && presentation !== undefined;
  const slides: EditableSlide[] = [];
  const theme: Partial<Theme> = {};
  if (studio) {
    const config = blocks.find(
      (b) => b.type === "fence" && b.from > presentation.from,
    );
    if (config) {
      const doc = parseDocument(
        lines.slice(config.from + 1, config.to - 1).join("\n"),
      );
      for (const key of [
        "background",
        "text",
        "muted",
        "accent",
        "headingFont",
        "bodyFont",
        "codeFont",
      ] as const) {
        const value: unknown = doc.getIn(["theme", key]);
        if (typeof value === "string") theme[key] = value;
      }
      for (const key of ["headerRule", "footerRule"] as const) {
        const value: unknown = doc.getIn(["theme", key]);
        if (typeof value === "boolean") theme[key] = value;
      }
    }
  }
  const starts = studio
    ? headings
        .filter((b) => /^## Slide:\s*/i.test(lines[b.from]!))
        .map((b) => b.from)
    : [
        first,
        ...(marp
          ? blocks
              .filter((b) => b.type === "hr" && lines[b.from]?.trim() === "---")
              .map((b) => b.to)
          : []),
      ];
  starts.forEach((start, index) => {
    const end = studio
      ? (headings.find((h) => h.from > start && h.markup === "##")?.from ??
        lines.length)
      : starts[index + 1] === undefined
        ? lines.length
        : starts[index + 1]! - (marp ? 1 : 0);
    const heading = headings.find(
      (b) => b.from >= start && b.from < end && (studio || b.markup === "#"),
    );
    let bodyStart = start;
    const slide: EditableSlide = { body: field(0, 0) };
    if (
      heading &&
      (studio ||
        !lines
          .slice(start, heading.from)
          .some((l) => l.trim() && !/^<!--.*-->$/.test(l.trim())))
    ) {
      const line = lines[heading.from]!;
      const prefix = line.match(studio ? /^## Slide:[ \t]*/i : /^#\s+/);
      if (prefix) {
        slide.title = field(
          offset(heading.from) + prefix[0].length,
          offset(heading.from) + line.length,
        );
        bodyStart = heading.to;
      }
    }
    if (studio) {
      const meta = blocks.find((b) => b.from >= bodyStart && b.from < end);
      if (meta?.type !== "fence" || !/^```ya?ml\s*$/.test(lines[meta.from]!))
        throw new Error(
          "Cannot safely edit a Studio slide without its YAML block.",
        );
      const layoutLine = lines.findIndex(
        (l, i) => i > meta.from && i < meta.to - 1 && /^layout:/.test(l),
      );
      if (layoutLine < 0)
        slide.layout = field(
          offset(meta.to - 1),
          offset(meta.to - 1),
          "layout: ",
          newline,
        );
      else if (
        /^layout: (image-only|split-title)\s*$/.test(lines[layoutLine]!)
      ) {
        slide.layout = field(
          offset(layoutLine),
          offset(layoutLine + 1),
          "layout: ",
          newline,
        );
        slide.layout.value = lines[layoutLine]!.slice(8).trim();
      }
      bodyStart = meta.to;
    }
    const marker = blocks.find(
      (b) =>
        b.type === "html_block" &&
        b.from >= bodyStart &&
        b.from < end &&
        lines[b.from]?.trim() === notesMarker,
    );
    slide.body = content(bodyStart, marker?.from ?? end);
    if (marker) slide.notes = content(marker.from + 1, end);
    else if (studio)
      slide.notes = field(
        offset(end),
        offset(end),
        newline + notesMarker + newline + newline,
        newline + newline,
      );
    slides.push(slide);
  });
  if (!slides.length) throw new Error("No editable slides found.");
  return {
    slides,
    theme,
    format: studio ? "Studio" : marp ? "Marp" : "Markdown",
    source,
    newline,
  };
}

export type Deck = ReturnType<typeof openDeck>;
export function saveDeck(deck: Deck, changes: ReadonlyMap<Field, string>) {
  let result = deck.source;
  // Walk fields in reverse document order even when two empty fields share
  // an insertion point (a new body followed by new private notes).
  const fields = deck.slides
    .flatMap((s) => [s.title, s.layout, s.body, s.notes])
    .reverse();
  for (const part of fields) {
    if (!part || !changes.has(part)) continue;
    const value = changes.get(part)!;
    const replacement = value
      ? part.prefix + value.replaceAll("\n", deck.newline) + part.suffix
      : "";
    result = result.slice(0, part.start) + replacement + result.slice(part.end);
  }
  return result;
}
