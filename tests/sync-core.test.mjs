import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  STATE_PATH,
  loadState,
  makeIdeaTitle,
  syncExportToVault,
} from "../scripts/lib/sync-core.mjs";

function makeTempVault() {
  return mkdtempSync(path.join(tmpdir(), "readwise-vault-"));
}

function sampleSource(overrides = {}) {
  return {
    user_book_id: 123,
    readable_title: "Deep Work",
    title: "Deep Work",
    author: "Cal Newport",
    category: "books",
    source_url: "https://example.com/deep-work",
    unique_url: "https://example.com/deep-work",
    readwise_url: "https://readwise.io/bookreview/123",
    highlights: [],
    ...overrides,
  };
}

function sampleHighlight(overrides = {}) {
  return {
    id: 456,
    text: "Clarity about what matters provides clarity about what does not.",
    note: "Useful for prioritization.",
    highlighted_at: "2024-05-01T12:00:00.000Z",
    created_at: "2024-05-01T12:00:00.000Z",
    updated_at: "2024-05-01T12:00:00.000Z",
    color: "yellow",
    location: 42,
    location_type: "page",
    readwise_url: "https://readwise.io/open/456",
    tags: [{ name: "focus" }],
    is_deleted: false,
    is_favorite: false,
    is_discard: false,
    ...overrides,
  };
}

test("makeIdeaTitle keeps idea titles concise", () => {
  assert.equal(
    makeIdeaTitle("Clarity about what matters provides clarity about what does not."),
    "Clarity about what matters provides clarity about what does not.",
  );
});

test("full sync writes idea note, source note, and state", async () => {
  const vaultRoot = makeTempVault();
  const exportResults = [
    sampleSource({
      highlights: [sampleHighlight()],
    }),
  ];

  const summary = await syncExportToVault({
    vaultRoot,
    exportResults,
    syncStartedAt: "2026-04-04T20:30:00.000Z",
    fullSync: true,
  });

  assert.equal(summary.activeNotesWritten, 1);
  assert.equal(summary.sourceNotesWritten, 1);

  const state = await loadState(vaultRoot);
  const note = state.notesByHighlightId["456"];
  assert.ok(note.path.startsWith("Ideas/2024/"));
  assert.ok(existsSync(path.join(vaultRoot, note.path)));
  assert.ok(existsSync(path.join(vaultRoot, state.sourcesById["123"].path)));
  assert.ok(existsSync(path.join(vaultRoot, STATE_PATH)));

  const noteContent = readFileSync(path.join(vaultRoot, note.path), "utf8");
  assert.match(noteContent, /kind: "idea"/);
  assert.match(noteContent, /## Readwise Note/);
  assert.match(noteContent, /\[\[Sources\/deep-work--rw-source-123\|Deep Work\]\]/);
});

test("later sync keeps file identity and marks deleted notes", async () => {
  const vaultRoot = makeTempVault();

  await syncExportToVault({
    vaultRoot,
    exportResults: [
      sampleSource({
        highlights: [sampleHighlight()],
      }),
    ],
    syncStartedAt: "2026-04-04T20:30:00.000Z",
    fullSync: true,
  });

  const initialState = await loadState(vaultRoot);
  const initialPath = initialState.notesByHighlightId["456"].path;

  await syncExportToVault({
    vaultRoot,
    exportResults: [
      sampleSource({
        highlights: [
          sampleHighlight({
            text: "Clarity makes tradeoffs visible.",
            updated_at: "2026-04-04T20:31:00.000Z",
          }),
        ],
      }),
    ],
    syncStartedAt: "2026-04-04T20:31:00.000Z",
  });

  const updatedState = await loadState(vaultRoot);
  assert.equal(updatedState.notesByHighlightId["456"].path, initialPath);

  await syncExportToVault({
    vaultRoot,
    exportResults: [
      sampleSource({
        highlights: [
          sampleHighlight({
            is_deleted: true,
            updated_at: "2026-04-04T20:32:00.000Z",
          }),
        ],
      }),
    ],
    syncStartedAt: "2026-04-04T20:32:00.000Z",
  });

  const deletedState = await loadState(vaultRoot);
  assert.equal(deletedState.notesByHighlightId["456"].deleted, true);

  const noteContent = readFileSync(path.join(vaultRoot, initialPath), "utf8");
  assert.match(noteContent, /> \[!warning\] Deleted in Readwise/);
  assert.equal(existsSync(path.join(vaultRoot, deletedState.sourcesById["123"].path)), false);
});
