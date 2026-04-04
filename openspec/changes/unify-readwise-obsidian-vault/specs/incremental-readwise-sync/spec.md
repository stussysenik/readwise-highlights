## ADDED Requirements

### Requirement: Full and incremental export sync

The vault importer SHALL fetch highlight data from the official Readwise export API and SHALL support both initial full import and subsequent incremental syncs.

#### Scenario: First sync imports the full library

- **WHEN** the importer runs without a recorded successful sync timestamp
- **THEN** it SHALL request the export API without `updatedAfter`
- **AND** it SHALL continue following `nextPageCursor` until no more pages remain

#### Scenario: Later sync imports only changed data

- **WHEN** the importer runs with a recorded successful sync timestamp
- **THEN** it SHALL request the export API with `updatedAfter` set to that timestamp
- **AND** it SHALL apply returned additions, updates, and deletions to the vault

### Requirement: CLI-backed authentication

The importer SHALL use a valid Readwise access token and MUST support both an explicit `READWISE_TOKEN` override and token reuse from the official Readwise CLI session.

#### Scenario: Explicit token override is present

- **WHEN** `READWISE_TOKEN` is set in the environment
- **THEN** the importer SHALL use that token for API requests

#### Scenario: CLI session is present

- **WHEN** `READWISE_TOKEN` is not set and the operator has authenticated with the official Readwise CLI
- **THEN** the importer SHALL reuse the CLI-managed token
- **AND** it SHALL support refreshed OAuth tokens when the CLI session uses OAuth

### Requirement: Deletion-safe synchronization

The importer SHALL request deleted highlights during sync and SHALL preserve previously imported local notes when a highlight is deleted in Readwise.

#### Scenario: Imported highlight is later deleted upstream

- **WHEN** the export API returns a deleted highlight that already has a local note
- **THEN** the importer SHALL update that note to a deleted state instead of removing the file

#### Scenario: Deleted highlight was never imported locally

- **WHEN** the export API returns a deleted highlight that has no local note record
- **THEN** the importer SHALL skip note creation for that highlight

### Requirement: Persistent sync state

The importer SHALL store machine-readable sync state inside the vault so later runs can reuse prior note paths and sync cursors.

#### Scenario: Successful sync completes

- **WHEN** a sync run finishes without errors
- **THEN** the importer SHALL save the last successful sync timestamp and highlight-to-note mappings in `.readwise/state.json`

#### Scenario: Sync fails mid-run

- **WHEN** a sync run exits with an error before completion
- **THEN** the importer SHALL NOT advance the recorded successful sync timestamp
