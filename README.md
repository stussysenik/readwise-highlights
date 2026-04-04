# Readwise Highlights Vault

This folder is the Obsidian vault.

The workflow is intentionally simple:

- Every Readwise highlight becomes one idea note under `Ideas/`.
- Every Readwise source gets one generated index note under `Sources/`.
- Sync state lives in `.readwise/state.json`.
- The importer uses the official Readwise CLI session so you only authenticate once.

## Setup

```bash
npm install
npm run readwise:login
npm run sync:full
```

If you prefer a token instead of browser login:

```bash
echo "$READWISE_TOKEN" | npm run readwise:login:token
```

## Daily Use

Pull in only new or changed Readwise items:

```bash
npm run sync
```

Preview what a sync would do without writing files:

```bash
node scripts/sync-readwise.mjs --dry-run
```

## Folder Layout

- `Ideas/`: generated idea notes, one highlight per note
- `Sources/`: generated source notes that link to active idea notes
- `.readwise/`: local sync state
- `scripts/`: importer code
- `openspec/`: change proposal, specs, design, and task artifacts

## Notes About Deletions

If a highlight is deleted in Readwise after being imported, its local note is kept and marked as deleted. That preserves local links and any notes you added inside Obsidian.
