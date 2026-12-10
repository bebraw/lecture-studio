import MarkdownIt from "markdown-it";
import {
  openDeck,
  saveDeck,
  type Deck,
  type EditableSlide,
} from "../shared/editable-deck.ts";
import { renderSlidePreview } from "./slide-preview.ts";
import {
  attachVisualEditing,
  formatSelection,
  visualBody,
} from "./visual-editing.ts";
import type { EditorView } from "prosemirror-view";

type WritableFile = FileSystemFileHandle & {
  createWritable(options: {
    mode: "exclusive";
  }): Promise<FileSystemWritableFileStream>;
};
type Folder = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemHandle>;
};
const picker = window as Window & {
  showDirectoryPicker?: () => Promise<Folder>;
};
const find = <T extends HTMLElement>(id: string) =>
  document.querySelector<T>("#" + id)!;
const folderButton = find<HTMLButtonElement>("folder");
const workspace = find<HTMLFieldSetElement>("workspace");
const fileInput = find<HTMLInputElement>("file");
const decks = find<HTMLSelectElement>("deck");
const list = find<HTMLSelectElement>("slides");
const title = find<HTMLInputElement>("title");
const body = find<HTMLTextAreaElement>("body");
const layout = find<HTMLSelectElement>("layout");
const notes = find<HTMLTextAreaElement>("notes");
const status = find("status");
const save = find<HTMLButtonElement>("save-file");
const download = find<HTMLButtonElement>("download");
const formatting = find<HTMLFieldSetElement>("formatting");
let activeView: EditorView | undefined;
for (const format of ["strong", "em", "link"] as const) {
  const button = find<HTMLButtonElement>("format-" + format);
  button.onmousedown = (e) => e.preventDefault();
  button.onclick = () => {
    if (activeView) formatSelection(activeView, format, markdown);
  };
}
let folder: Folder | undefined;
let fileHandle: WritableFile | undefined;
let deck: Deck | undefined;
let filename = "";
let selected = 0;
const changes = new Map<EditableSlide["body"], string>();
const images = new Map<string, string>();
const markdown = new MarkdownIt({ html: false });
markdown.renderer.rules.image = (tokens, i) => {
  const token = tokens[i]!;
  const src = images.get(String(token.attrGet("src") || ""));
  const alt = markdown.utils.escapeHtml(token.content);
  return src
    ? `<img src="${src}" alt="${alt}">`
    : `<span>[Image: ${alt}]</span>`;
};
// Links are visible for proofreading; following one would replace the preview.
markdown.renderer.rules.link_open = () => "<u>";
markdown.renderer.rules.link_close = () => "</u>";

async function loadImages(source: string, dir?: Folder) {
  images.clear();
  if (!dir) return;
  for (const match of source.matchAll(/!\[[^\]]*\]\(([^()\s]+)\)/g)) {
    const path = match[1]!;
    const parts = path.replace(/^\.\//, "").split("/");
    if (
      images.has(path) ||
      parts.some((p) => !p || p === "..") ||
      !/\.(svg|png|jpe?g|gif|webp)$/i.test(path)
    )
      continue;
    try {
      let parent: FileSystemDirectoryHandle = dir;
      for (const name of parts.slice(0, -1))
        parent = await parent.getDirectoryHandle(name);
      const handle = await parent.getFileHandle(parts.at(-1)!);
      const file = await handle.getFile();
      const reader = new FileReader();
      const url = await new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          if (typeof reader.result === "string") resolve(reader.result);
          else reject(new Error("Could not read the image as a data URL."));
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      images.set(path, url);
    } catch {
      /* Missing images retain their alt text. */
    }
  }
}
const discard = () =>
  !changes.size || window.confirm("Discard your unsaved edits?");
window.addEventListener("beforeunload", (e) => {
  if (changes.size) e.preventDefault();
});
async function busy(action: () => Promise<void>) {
  workspace.disabled = true;
  find("preview").inert = true;
  try {
    await action();
  } catch (e) {
    if (!(e instanceof DOMException && e.name === "AbortError"))
      status.textContent =
        e instanceof Error
          ? e.message
          : "Could not complete the file operation.";
  } finally {
    workspace.disabled = false;
    find("preview").inert = false;
  }
}
function preview() {
  if (!deck) return;
  const selectedLayout = layout.value;
  const visual = visualBody(markdown, body.value);
  renderSlidePreview(
    find("preview"),
    {
      title: title.value,
      html: visual.html,
      mode: "material",
      theme: deck.theme,
      ...(selectedLayout === "split-title" || selectedLayout === "image-only"
        ? { layout: selectedLayout }
        : {}),
    },
    (host) =>
      attachVisualEditing(host, visual, {
        title: !!deck?.slides[selected]?.title,
        changeTitle(value) {
          title.value = value;
          recordChange("title");
        },
        changeBody(value) {
          body.value = value;
          recordChange("body");
        },
        focus(view) {
          activeView = view;
          formatting.disabled = !view;
          find<HTMLButtonElement>("format-link").disabled =
            !view || view.state.selection.empty;
        },
      }),
  );
  save.disabled = !fileHandle || !changes.size;
}
const controls = { title, body, layout, notes };
function selectSlide(index: number) {
  selected = index;
  list.selectedIndex = index;
  const slide = deck!.slides[index]!;
  for (const name of Object.keys(controls) as (keyof EditableSlide)[]) {
    const part = slide[name];
    controls[name].closest("label")!.hidden = !part;
    controls[name].value = part ? (changes.get(part) ?? part.value) : "";
  }
  preview();
}
function recordChange(name: keyof EditableSlide) {
  const part = deck!.slides[selected]![name]!;
  const value = controls[name].value;
  if (value === part.value) changes.delete(part);
  else changes.set(part, value);
  if (name === "title")
    list.options[selected]!.text = `${selected + 1}. ${value}`;
  status.textContent = changes.size ? "Unsaved edits" : filename;
  save.disabled = !fileHandle || !changes.size;
}
for (const name of Object.keys(controls) as (keyof EditableSlide)[]) {
  controls[name].oninput = () => {
    recordChange(name);
    preview();
  };
}
list.onchange = () => selectSlide(list.selectedIndex);
async function load(
  file: File,
  handle?: WritableFile,
  dir?: Folder,
  index = 0,
) {
  const parsed = openDeck(await file.text());
  await loadImages(parsed.source, dir);
  deck = parsed;
  fileHandle = handle;
  filename = file.name;
  changes.clear();
  list.replaceChildren(
    ...deck.slides.map(
      (s, i) => new Option(`${i + 1}. ${s.title?.value || "Untitled section"}`),
    ),
  );
  find("editing").hidden = false;
  download.disabled = false;
  status.textContent = `${filename} · ${deck.format} · ${deck.slides.length} section(s)`;
  selectSlide(Math.min(index, list.length - 1));
}
folderButton.disabled = !picker.showDirectoryPicker;
folderButton.onclick = () =>
  void busy(async () => {
    if (!discard()) return;
    const dir = await picker.showDirectoryPicker!();
    const names: string[] = [];
    for await (const entry of dir.values())
      if (entry.kind === "file" && /\.md$/i.test(entry.name))
        names.push(entry.name);
    if (!names.length) throw new Error("No Markdown files in this folder.");
    names.sort(
      (a, b) =>
        Number(/^readme\.md$/i.test(a)) - Number(/^readme\.md$/i.test(b)) ||
        a.localeCompare(b),
    );
    const handle = (await dir.getFileHandle(names[0]!)) as WritableFile;
    await load(await handle.getFile(), handle, dir);
    folder = dir;
    decks.replaceChildren(...names.map((name) => new Option(name, name)));
    decks.disabled = false;
  });
decks.onchange = () =>
  void busy(async () => {
    const next = decks.value;
    decks.value = filename;
    if (!discard()) return;
    const handle = (await folder!.getFileHandle(next)) as WritableFile;
    await load(await handle.getFile(), handle, folder);
    decks.value = next;
  });
fileInput.onchange = () =>
  void busy(async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file || !discard()) return;
    await load(file);
    folder = undefined;
    decks.replaceChildren(new Option(file.name));
    decks.disabled = true;
  });
save.onclick = () =>
  void busy(async () => {
    const handle = fileHandle!;
    const stream = await handle.createWritable({ mode: "exclusive" });
    try {
      if ((await (await handle.getFile()).text()) !== deck!.source)
        throw new Error(
          "File changed on disk. Download your edits and reconcile them before reopening.",
        );
      await stream.write(saveDeck(deck!, changes));
    } catch (e) {
      await stream.abort();
      throw e;
    }
    await stream.close();
    await load(await handle.getFile(), handle, folder, selected);
    status.textContent = `Saved ${filename}`;
  });
download.onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([saveDeck(deck!, changes)], { type: "text/markdown" }),
  );
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
