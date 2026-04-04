import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const IDEA_ROOT = "Ideas";
export const SOURCE_ROOT = "Sources";
export const STATE_ROOT = ".readwise";
export const STATE_PATH = `${STATE_ROOT}/state.json`;
const STATE_VERSION = 1;

function toPosixPath(...segments) {
  return segments.join("/").replace(/\/+/g, "/");
}

function normalizeWhitespace(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function trimForDisplay(value, maxLength) {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

export function makeIdeaTitle(text, fallback = "Untitled Idea") {
  const normalized = normalizeWhitespace(text).replace(/^["'“”‘’]+|["'“”‘’]+$/g, "");
  if (!normalized) {
    return fallback;
  }

  const sentenceMatch = normalized.match(/^(.{1,88}?[.!?])(?:\s|$)/);
  if (sentenceMatch) {
    return trimForDisplay(sentenceMatch[1], 88);
  }

  const words = normalized.split(" ").slice(0, 12).join(" ");
  return trimForDisplay(words || normalized, 88);
}

export function slugify(value, fallback = "note") {
  const normalized = normalizeWhitespace(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  return normalized || fallback;
}

function withoutExtension(relativePath) {
  return relativePath.replace(/\.md$/i, "");
}

export function obsidianLink(relativePath, label) {
  return `[[${withoutExtension(relativePath)}|${label}]]`;
}

function yamlScalar(value) {
  if (value === null || value === undefined) {
    return "null";
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(String(value));
}

export function toFrontmatter(data) {
  const lines = ["---"];

  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) {
      continue;
    }

    if (Array.isArray(value)) {
      if (value.length === 0) {
        lines.push(`${key}: []`);
        continue;
      }
      lines.push(`${key}:`);
      for (const item of value) {
        lines.push(`  - ${yamlScalar(item)}`);
      }
      continue;
    }

    lines.push(`${key}: ${yamlScalar(value)}`);
  }

  lines.push("---", "");
  return lines.join("\n");
}

export function defaultState() {
  return {
    version: STATE_VERSION,
    lastSuccessfulSyncAt: null,
    notesByHighlightId: {},
    sourcesById: {},
  };
}

export async function ensureVaultScaffold(vaultRoot) {
  await mkdir(path.join(vaultRoot, IDEA_ROOT), { recursive: true });
  await mkdir(path.join(vaultRoot, SOURCE_ROOT), { recursive: true });
  await mkdir(path.join(vaultRoot, STATE_ROOT), { recursive: true });
}

export async function loadState(vaultRoot) {
  try {
    const raw = await readFile(path.join(vaultRoot, STATE_PATH), "utf8");
    const parsed = JSON.parse(raw);
    return {
      ...defaultState(),
      ...parsed,
      notesByHighlightId: parsed.notesByHighlightId ?? {},
      sourcesById: parsed.sourcesById ?? {},
    };
  } catch {
    return defaultState();
  }
}

export async function saveState(vaultRoot, state) {
  await ensureVaultScaffold(vaultRoot);
  const serialized = JSON.stringify(
    {
      version: STATE_VERSION,
      lastSuccessfulSyncAt: state.lastSuccessfulSyncAt,
      notesByHighlightId: state.notesByHighlightId,
      sourcesById: state.sourcesById,
    },
    null,
    2,
  );
  await writeFile(path.join(vaultRoot, STATE_PATH), `${serialized}\n`, "utf8");
}

async function writeVaultFile(vaultRoot, relativePath, content) {
  const absolutePath = path.join(vaultRoot, relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, content, "utf8");
}

async function removeVaultFile(vaultRoot, relativePath) {
  if (!relativePath) {
    return;
  }
  await rm(path.join(vaultRoot, relativePath), { force: true });
}

function yearSegment(isoDate) {
  if (!isoDate) {
    return "Undated";
  }
  const year = String(isoDate).slice(0, 4);
  return /^\d{4}$/.test(year) ? year : "Undated";
}

function getHighlightTimestamp(highlight) {
  return highlight.highlighted_at || highlight.created_at || highlight.updated_at || null;
}

function getHighlightUpdatedAt(highlight) {
  return highlight.updated_at || highlight.created_at || highlight.highlighted_at || null;
}

function getSourcePath(source, existingPath) {
  if (existingPath) {
    return existingPath;
  }

  const sourceTitle = source.readable_title || source.title || `Source ${source.user_book_id}`;
  return toPosixPath(
    SOURCE_ROOT,
    `${slugify(sourceTitle, "source")}--rw-source-${source.user_book_id}.md`,
  );
}

function getIdeaPath({ highlight, source, existingPath }) {
  if (existingPath) {
    return existingPath;
  }

  const title = makeIdeaTitle(highlight.text, `Idea ${highlight.id}`);
  return toPosixPath(
    IDEA_ROOT,
    yearSegment(getHighlightTimestamp(highlight)),
    `${slugify(title, "idea")}--rw-${highlight.id}.md`,
  );
}

function sourceFrontmatter(source, activeIdeaCount) {
  return {
    kind: "source",
    status: "active",
    readwise_source_id: source.user_book_id,
    title: source.readable_title || source.title || `Source ${source.user_book_id}`,
    author: source.author || null,
    category: source.category || null,
    source_url: source.source_url || source.unique_url || null,
    readwise_url: source.readwise_url || null,
    idea_count: activeIdeaCount,
  };
}

function renderSourceNote(source, noteRecords) {
  const title = source.readable_title || source.title || `Source ${source.user_book_id}`;
  const frontmatter = toFrontmatter(sourceFrontmatter(source, noteRecords.length));
  const lines = [
    frontmatter,
    `# ${title}`,
    "",
  ];

  if (source.author) {
    lines.push(`Author: ${source.author}`);
  }
  if (source.category) {
    lines.push(`Category: ${source.category}`);
  }
  if (source.readwise_url) {
    lines.push(`Readwise: [Open source](${source.readwise_url})`);
  }
  if (source.source_url || source.unique_url) {
    lines.push(`Original: [Open original](${source.source_url || source.unique_url})`);
  }

  lines.push("", "## Ideas", "");

  for (const note of noteRecords) {
    lines.push(`- ${obsidianLink(note.path, note.ideaTitle)}`);
  }

  lines.push("");
  return lines.join("\n");
}

function buildIdeaFrontmatter({ highlight, source, ideaTitle, sourcePath, deleted }) {
  const sourceTags = (highlight.tags ?? [])
    .map((tag) => tag?.name || tag)
    .filter(Boolean);
  const tags = [...new Set([`readwise/${source.category || "uncategorized"}`, ...sourceTags])];

  return {
    kind: "idea",
    status: deleted ? "deleted" : "active",
    readwise_highlight_id: highlight.id,
    readwise_source_id: source.user_book_id,
    title: ideaTitle,
    source_title: source.readable_title || source.title || null,
    author: source.author || null,
    category: source.category || null,
    highlighted_at: highlight.highlighted_at || null,
    updated_at: getHighlightUpdatedAt(highlight),
    readwise_url: highlight.readwise_url || null,
    source_url: source.source_url || source.unique_url || null,
    color: highlight.color || null,
    favorite: Boolean(highlight.is_favorite),
    discarded: Boolean(highlight.is_discard),
    source_note_path: sourcePath,
    tags,
  };
}

export function renderIdeaNote({ highlight, source, sourcePath, deleted = false }) {
  const ideaTitle = makeIdeaTitle(highlight.text, `Idea ${highlight.id}`);
  const frontmatter = toFrontmatter(
    buildIdeaFrontmatter({ highlight, source, ideaTitle, sourcePath, deleted }),
  );
  const sourceLink = obsidianLink(
    sourcePath,
    source.readable_title || source.title || `Source ${source.user_book_id}`,
  );
  const lines = [
    frontmatter,
    `# ${ideaTitle}`,
    "",
  ];

  if (deleted) {
    lines.push("> [!warning] Deleted in Readwise");
    lines.push("> This highlight was deleted upstream. The local note is preserved on purpose.");
    lines.push("");
  }

  lines.push(`> ${normalizeWhitespace(highlight.text)}`, "");

  if (highlight.note) {
    lines.push("## Readwise Note", "", highlight.note.trim(), "");
  }

  lines.push("## Source", "");
  lines.push(`- ${sourceLink}`);
  if (highlight.readwise_url) {
    lines.push(`- [Open in Readwise](${highlight.readwise_url})`);
  }
  if (source.source_url || source.unique_url) {
    lines.push(`- [Open original](${source.source_url || source.unique_url})`);
  }
  if (highlight.location !== null && highlight.location !== undefined) {
    const type = highlight.location_type || "location";
    lines.push(`- ${type}: ${highlight.location}`);
  }
  lines.push("");

  return {
    ideaTitle,
    content: lines.join("\n"),
  };
}

function sourceRecordFromExport(source, sourcePath) {
  return {
    id: source.user_book_id,
    path: sourcePath,
    title: source.readable_title || source.title || `Source ${source.user_book_id}`,
    author: source.author || null,
    category: source.category || null,
    sourceUrl: source.source_url || source.unique_url || null,
    readwiseUrl: source.readwise_url || null,
  };
}

export async function syncExportToVault({
  vaultRoot,
  exportResults,
  syncStartedAt,
  fullSync = false,
  dryRun = false,
}) {
  const state = await loadState(vaultRoot);
  await ensureVaultScaffold(vaultRoot);

  const summary = {
    sourcesSeen: 0,
    activeNotesWritten: 0,
    deletedNotesMarked: 0,
    sourceNotesWritten: 0,
    sourceNotesRemoved: 0,
    skippedDeletedHighlights: 0,
    syncMode: fullSync || !state.lastSuccessfulSyncAt ? "full" : "incremental",
  };

  const affectedSourceIds = new Set();

  for (const source of exportResults) {
    summary.sourcesSeen += 1;
    const sourceId = String(source.user_book_id);
    const existingSource = state.sourcesById[sourceId];
    const sourcePath = getSourcePath(source, existingSource?.path);
    state.sourcesById[sourceId] = sourceRecordFromExport(source, sourcePath);
    affectedSourceIds.add(sourceId);

    for (const highlight of source.highlights ?? []) {
      const highlightId = String(highlight.id);
      const existingNote = state.notesByHighlightId[highlightId];
      const previousSourceId = existingNote?.sourceId ? String(existingNote.sourceId) : null;
      if (previousSourceId && previousSourceId !== sourceId) {
        affectedSourceIds.add(previousSourceId);
      }

      if (highlight.is_deleted) {
        if (!existingNote?.path) {
          summary.skippedDeletedHighlights += 1;
          continue;
        }

        const rendered = renderIdeaNote({
          highlight,
          source,
          sourcePath,
          deleted: true,
        });

        state.notesByHighlightId[highlightId] = {
          ...existingNote,
          path: existingNote.path,
          sourceId: source.user_book_id,
          sourcePath,
          ideaTitle: rendered.ideaTitle,
          deleted: true,
          updatedAt: getHighlightUpdatedAt(highlight),
          highlightedAt: getHighlightTimestamp(highlight),
        };

        if (!dryRun) {
          await writeVaultFile(vaultRoot, existingNote.path, rendered.content);
        }
        summary.deletedNotesMarked += 1;
        continue;
      }

      const ideaPath = getIdeaPath({
        highlight,
        source,
        existingPath: existingNote?.path,
      });
      const rendered = renderIdeaNote({
        highlight,
        source,
        sourcePath,
      });

      state.notesByHighlightId[highlightId] = {
        path: ideaPath,
        sourceId: source.user_book_id,
        sourcePath,
        ideaTitle: rendered.ideaTitle,
        deleted: false,
        updatedAt: getHighlightUpdatedAt(highlight),
        highlightedAt: getHighlightTimestamp(highlight),
      };

      if (!dryRun) {
        await writeVaultFile(vaultRoot, ideaPath, rendered.content);
      }
      summary.activeNotesWritten += 1;
    }
  }

  const activeNotesBySource = new Map();
  for (const [highlightId, note] of Object.entries(state.notesByHighlightId)) {
    if (note.deleted) {
      continue;
    }

    const sourceId = String(note.sourceId);
    if (!activeNotesBySource.has(sourceId)) {
      activeNotesBySource.set(sourceId, []);
    }
    activeNotesBySource.get(sourceId).push({
      highlightId,
      ...note,
    });
  }

  for (const [sourceId, sourceRecord] of Object.entries(state.sourcesById)) {
    if (!affectedSourceIds.has(sourceId) && state.lastSuccessfulSyncAt) {
      continue;
    }

    const notes = activeNotesBySource.get(sourceId) ?? [];
    notes.sort((left, right) => {
      const leftDate = left.highlightedAt || left.updatedAt || "";
      const rightDate = right.highlightedAt || right.updatedAt || "";
      return rightDate.localeCompare(leftDate);
    });

    if (notes.length === 0) {
      if (!dryRun) {
        await removeVaultFile(vaultRoot, sourceRecord.path);
      }
      summary.sourceNotesRemoved += 1;
      continue;
    }

    const exportSource = exportResults.find(
      (candidate) => String(candidate.user_book_id) === sourceId,
    ) ?? {
      user_book_id: Number(sourceId),
      readable_title: sourceRecord.title,
      title: sourceRecord.title,
      author: sourceRecord.author,
      category: sourceRecord.category,
      source_url: sourceRecord.sourceUrl,
      unique_url: sourceRecord.sourceUrl,
      readwise_url: sourceRecord.readwiseUrl,
    };

    const content = renderSourceNote(exportSource, notes);
    if (!dryRun) {
      await writeVaultFile(vaultRoot, sourceRecord.path, content);
    }
    summary.sourceNotesWritten += 1;
  }

  state.lastSuccessfulSyncAt = syncStartedAt;
  if (!dryRun) {
    await saveState(vaultRoot, state);
  }

  return summary;
}
