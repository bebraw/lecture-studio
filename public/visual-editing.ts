import type MarkdownIt from "markdown-it";
import { baseKeymap, toggleMark } from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import {
  defaultMarkdownParser,
  defaultMarkdownSerializer,
  schema,
} from "prosemirror-markdown";
import { splitListItem } from "prosemirror-schema-list";
import { EditorState, TextSelection } from "prosemirror-state";
import { EditorView } from "prosemirror-view";

type Block = {
  start: number;
  end: number;
  value: string;
  doc: ReturnType<typeof defaultMarkdownParser.parse>;
};

type Renderer = InstanceType<typeof MarkdownIt>;
/** Render normally; attach source ranges only to blocks the rich editor can round-trip. */
export function visualBody(md: Renderer, source: string) {
  const env = {};
  const visible = source.replace(/<!--[\s\S]*?(?:-->|$)/g, (m) =>
    m.replace(/[^\n]/g, ""),
  );
  const tokens = md.parse(visible, env);
  const lines = visible.split("\n");
  const offsets = [0];
  for (const match of source.matchAll(/\n/g)) offsets.push(match.index + 1);
  const blocks: Block[] = [];
  for (const [i, token] of tokens.entries()) {
    if (
      token.level !== 0 ||
      !token.map ||
      ![
        "paragraph_open",
        "heading_open",
        "bullet_list_open",
        "ordered_list_open",
      ].includes(token.type)
    )
      continue;
    const start = offsets[token.map[0]]!;
    let last = token.map[1];
    while (last > token.map[0] && !lines[last - 1]?.trim()) last--;
    let end = offsets[last] ?? source.length;
    while (end > start && source[end - 1] === "\n") end--;
    const value = source.slice(start, end);
    // Keep directives, embedded assets, comments and reference definitions in source mode.
    if (/<!--|!\[|\{\{|^\s*\[[^\]]+\]:/m.test(value)) continue;
    const close = tokens.findIndex((t, j) => j > i && t.level === 0);
    const rendered = md.renderer.render(
      tokens.slice(i, close + 1),
      md.options,
      env,
    );
    if (rendered !== md.render(value)) continue;
    const doc = defaultMarkdownParser.parse(value);
    // Reject dialect differences rather than silently dropping unsupported markup.
    if (
      doc.childCount !== 1 ||
      md
        .render(defaultMarkdownSerializer.serialize(doc))
        .replace(/\s+/g, " ")
        .trim() !== rendered.replace(/\s+/g, " ").trim()
    )
      continue;
    token.attrSet("data-visual-block", String(blocks.length));
    blocks.push({ start, end, value, doc });
  }
  return {
    html: md.renderer.render(tokens, md.options, env),
    blocks,
    text() {
      let output = "",
        cursor = 0;
      for (const block of blocks) {
        output += source.slice(cursor, block.start) + block.value;
        cursor = block.end;
      }
      return output + source.slice(cursor);
    },
  };
}

const shortcuts = keymap({
  "Mod-b": toggleMark(schema.marks.strong!),
  "Mod-i": toggleMark(schema.marks.em!),
  "Mod-z": undo,
  "Mod-Shift-z": redo,
  "Mod-y": redo,
  Enter: splitListItem(schema.nodes.list_item!),
});

export function attachVisualEditing(
  host: HTMLElement,
  body: ReturnType<typeof visualBody>,
  options: {
    title: boolean;
    changeTitle: (text: string) => void;
    changeBody: (text: string) => void;
    focus: (view: EditorView | undefined) => void;
  },
) {
  const cleanups: (() => void)[] = [];
  const heading = host.querySelector<HTMLElement>(":scope > h1");
  if (heading && options.title) {
    const originalTitle = heading.textContent;
    heading.contentEditable = "plaintext-only";
    heading.setAttribute("aria-label", "Edit slide title");
    heading.onfocus = () => options.focus(undefined);
    heading.onbeforeinput = (e) => {
      if (["insertParagraph", "insertLineBreak"].includes(e.inputType))
        e.preventDefault();
    };
    heading.oninput = () => {
      const text = heading.innerText.replace(/[\r\n]+/g, " ");
      if (text !== heading.innerText) heading.textContent = text;
      options.changeTitle(text);
    };
    cleanups.push(() => {
      heading.removeAttribute("contenteditable");
      heading.removeAttribute("aria-label");
      heading.oninput = heading.onfocus = heading.onbeforeinput = null;
      heading.textContent = originalTitle;
    });
  }
  for (const element of host.querySelectorAll<HTMLElement>(
    "[data-visual-block]",
  )) {
    const block = body.blocks[Number(element.dataset.visualBlock)]!;
    element.tabIndex = 0;
    element.title = "Click or press Enter to edit";
    function activate(event: MouseEvent | KeyboardEvent) {
      if ("key" in event && event.key !== "Enter") return;
      event.preventDefault();
      const parent = element.parentNode!;
      const wrapper = host.ownerDocument.createElement("div");
      parent.replaceChild(wrapper, element);
      const view: EditorView = new EditorView(
        { mount: wrapper },
        {
          state: EditorState.create({
            doc: block.doc,
            plugins: [history(), shortcuts, keymap(baseKeymap)],
          }),
          attributes: {
            "aria-label": "Edit slide content",
            role: "textbox",
            "aria-multiline": "true",
          },
          handleDOMEvents: {
            paste: (editor, event) => {
              event.preventDefault();
              const text = event.clipboardData?.getData("text/plain");
              if (text) editor.pasteText(text);
              return true;
            },
            focus: () => {
              options.focus(view);
              return false;
            },
            click: (_view, e) => {
              e.preventDefault();
              return false;
            },
          },
          dispatchTransaction(tr) {
            const state = view.state.apply(tr);
            view.updateState(state);
            if (tr.selectionSet) options.focus(view);
            if (tr.docChanged) {
              block.value = state.doc.eq(block.doc)
                ? original
                : defaultMarkdownSerializer.serialize(state.doc);
              options.changeBody(body.text());
            }
          },
        },
      );
      const original = block.value;
      view.focus();
      if ("clientX" in event) {
        const pos = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        if (pos)
          view.dispatch(
            view.state.tr.setSelection(
              TextSelection.near(view.state.doc.resolve(pos.pos)),
            ),
          );
      }
      cleanups.push(() => {
        view.destroy();
        wrapper.replaceWith(element);
      });
    }
    element.onclick = activate;
    element.onkeydown = activate;
  }
  return () => {
    for (const cleanup of cleanups) cleanup();
    options.focus(undefined);
  };
}

export function formatSelection(
  view: EditorView,
  format: "strong" | "em" | "link",
  md: Renderer,
) {
  const { state } = view;
  if (format === "link") {
    const { from, to, empty } = state.selection;
    if (empty) return;
    const mark = schema.marks.link!;
    const current: unknown = mark.isInSet(
      state.doc.resolve(from).marksAcross(state.doc.resolve(to)) ?? [],
    )?.attrs.href;
    const url = window
      .prompt(
        "Link URL (leave empty to remove)",
        typeof current === "string" ? current : "https://",
      )
      ?.trim();
    if (url === undefined || (url && !md.validateLink(url))) return;
    const tr = state.tr.removeMark(from, to, mark);
    if (url) tr.addMark(from, to, mark.create({ href: url }));
    view.dispatch(tr);
  } else toggleMark(schema.marks[format]!)(state, view.dispatch);
  view.focus();
}
