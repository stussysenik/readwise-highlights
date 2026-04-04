## 1. Vault Bootstrap

- [ ] 1.1 Add the project manifest, dependency, and root documentation for operating the vault from this folder.
- [ ] 1.2 Create the initial vault folders and hidden sync-state directory conventions.

## 2. Readwise Sync Engine

- [ ] 2.1 Implement CLI-backed authentication that prefers `READWISE_TOKEN` and otherwise reuses `@readwise/cli` login state.
- [ ] 2.2 Implement export API pagination, incremental `updatedAfter` sync, and deleted highlight handling.
- [ ] 2.3 Persist sync state in `.readwise/state.json` with stable note and source paths.

## 3. Vault Materialization

- [ ] 3.1 Generate one idea note per active highlight with frontmatter, body content, and stable file identity.
- [ ] 3.2 Generate and refresh source notes that link to active idea notes.
- [ ] 3.3 Add operator commands for full and incremental sync from the vault root.

## 4. Validation

- [ ] 4.1 Add fixture-based tests for note rendering, source note generation, and deletion behavior.
- [ ] 4.2 Validate the OpenSpec change and run the local test suite.
