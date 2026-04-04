## Why

This folder needs to become a durable Obsidian vault, not a one-off export dump. The missing piece is a repeatable sync flow that turns every Readwise highlight into a single idea note and can keep up with new, edited, or deleted highlights over time.

## What Changes

- Bootstrap this directory as an Obsidian-friendly vault with clear folders, setup docs, and runnable commands.
- Add a local sync tool that reuses official Readwise CLI authentication and imports highlights through the Readwise export API.
- Materialize one markdown note per Readwise highlight, with stable identity, source metadata, and Obsidian-friendly links.
- Maintain source index notes so idea notes remain connected back to their originating books, articles, or documents.
- Persist sync state so later runs can import only newly changed Readwise items and safely handle deletions.

## Capabilities

### New Capabilities

- `incremental-readwise-sync`: Import Readwise highlights with repeatable full and incremental syncs backed by official CLI authentication and export API pagination.
- `idea-note-materialization`: Convert each highlight into one stable Obsidian idea note with metadata, body content, and source links.
- `vault-bootstrap`: Ship the vault scaffold, commands, and operator documentation needed to run the workflow from this folder.

### Modified Capabilities

- None.

## Impact

This adds a small Node-based automation layer, depends on `@readwise/cli`, reads authentication from `~/.readwise-cli.json` or `READWISE_TOKEN`, writes markdown files directly into the vault, and stores sync state in `.readwise/state.json`.
