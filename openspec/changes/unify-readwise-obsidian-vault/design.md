## Context

The directory started empty. The user wants it to become the Obsidian vault itself, with every Readwise highlight represented as one idea note and with a long-term import path for future highlights. The official Readwise CLI is available as `@readwise/cli`, but its exported commands depend on authentication and remote-discovered tools, so the implementation needs a deterministic way to fetch highlights while still using the CLI for authentication.

The official Readwise API exposes `GET /api/v2/export/`, which supports `updatedAfter`, `pageCursor`, and `includeDeleted=true`. That endpoint is a better foundation for long-term vault sync than scraping CLI output because it is stable, paginated, and explicitly designed for backups and note-taking integrations.

## Goals / Non-Goals

**Goals:**

- Make this folder immediately usable as an Obsidian vault.
- Use official Readwise CLI authentication so the operator logs in once.
- Import one note per highlight with stable identity across future syncs.
- Support initial full sync plus incremental syncs for new, edited, and deleted highlights.
- Keep the output plain markdown and frontmatter so Obsidian works without plugins.

**Non-Goals:**

- Automatic semantic clustering or merging of similar ideas across different highlights.
- Editing Readwise content from the vault.
- Dependence on Obsidian community plugins, databases, or a running Obsidian instance.
- Perfect bidirectional sync between local note edits and Readwise.

## Decisions

### Use the official Readwise export API for highlight data

The sync engine will call `https://readwise.io/api/v2/export/` because it is the official endpoint built for exporting highlights. It supports cursor-based pagination, incremental sync via `updatedAfter`, and deletion propagation via `includeDeleted=true`.

Alternatives considered:

- Dynamic Readwise CLI export commands: rejected because the available commands are discovered remotely after authentication and are less deterministic for a local note sync workflow.
- `GET /api/v2/highlights/`: rejected as the primary source because it is highlight-centric, rate-limited differently, and lacks the source-grouped export structure that fits vault generation.

### Reuse Readwise CLI authentication instead of storing separate credentials

The project will depend on `@readwise/cli` and import its `ensureValidToken` helper directly so sync runs can reuse CLI login state, including OAuth refresh behavior. `READWISE_TOKEN` will remain a supported override for non-interactive environments.

Alternatives considered:

- Ask the user to maintain a second `.env` token: rejected because it duplicates credentials and adds friction.
- Reimplement OAuth locally: rejected because the official CLI already handles login and refresh.

### Keep stable note identity with a local state file

The vault will store sync metadata in `.readwise/state.json`. Each highlight entry records the chosen note path and source path so later syncs update the same files even when highlight text changes. The sync cursor will be the start time of the last successful run to avoid missing updates made during a long import.

Alternatives considered:

- Recompute file names from current highlight text on every sync: rejected because renames would cause link churn.
- Infer state only from the existing vault contents: rejected because it complicates incremental sync and deletion handling.

### Represent deleted highlights as soft-deleted local notes

When a highlight already imported into the vault is later deleted in Readwise, the local note will be preserved and marked as deleted in frontmatter and note body. This protects local links and any user-added context inside the note.

Alternatives considered:

- Delete local notes immediately: rejected because it risks destroying local writing and breaking backlinks.
- Ignore deletions entirely: rejected because the vault would drift from Readwise.

### Maintain lightweight source notes alongside idea notes

The importer will generate one source note per Readwise source document under `Sources/` and link all active idea notes back to it. This gives the vault a usable top-down structure without changing the rule that each highlight becomes one idea note.

Alternatives considered:

- Idea notes only, no source notes: rejected because the vault would be flat and harder to browse.
- Complex many-layer knowledge graph scaffolding: rejected because it adds ceremony before the core import works.

## Risks / Trade-offs

- `@readwise/cli` deep import could change in a future release -> Pin the dependency and keep the sync wrapper isolated in one file so upgrades are easy to inspect.
- Sync cannot be fully integration-tested here without the user's Readwise account -> Add local fixture-based tests for note rendering and state transitions, then leave the live import as an operator step.
- Very large libraries will generate many markdown files -> Keep notes lightweight and use incremental sync after the initial import.
- Source notes may become long for heavily highlighted books -> Accept that trade-off for now and revisit pagination or sectional indexes later if needed.

## Migration Plan

1. Install project dependencies in this folder.
2. Authenticate once with `readwise login` or `readwise login-with-token`.
3. Run a full sync to materialize the initial vault.
4. Run incremental syncs later with the default command.
5. If the workflow needs to be reset, remove `.readwise/state.json` and rerun a full sync.

## Open Questions

- Whether similar ideas from different sources should eventually be clustered into curated evergreen notes remains open. This change deliberately stops at one highlight = one idea note.
