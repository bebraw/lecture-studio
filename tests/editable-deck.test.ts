import { test } from "node:test";
import assert from "node:assert/strict";
import { openDeck, saveDeck } from "../shared/editable-deck.ts";
test("Marp separators inside examples stay in the edited slide", () => {
  const source =
    "---\nmarp: true\n---\n\n# First\n\n```txt\n---\n```\n\n---\n\n<!-- in-class-only -->\n\n# Second\n\nBody\n\n<!-- [Sources] reference -->\n";
  const deck = openDeck(source);
  assert.equal(deck.slides.length, 2);
  assert.equal(
    saveDeck(deck, new Map([[deck.slides[1]!.title!, "Edited"]])),
    source.replace("# Second", "# Edited"),
  );
});
test("editing a plain Markdown guide preserves its heading and final newline", () => {
  const source = "# Breakout rooms\n\nDiscuss the measurements.\n";
  const deck = openDeck(source);
  assert.equal(
    saveDeck(deck, new Map([[deck.slides[0]!.body, "Share the trace."]])),
    source.replace("Discuss the measurements.", "Share the trace."),
  );
});
