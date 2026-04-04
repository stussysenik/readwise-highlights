## ADDED Requirements

### Requirement: Vault-local operator workflow

The project SHALL provide commands and documentation that let the operator authenticate and run syncs directly from the vault root.

#### Scenario: Operator sets up the vault

- **WHEN** the operator opens the repository documentation
- **THEN** it SHALL explain how to install dependencies, authenticate with Readwise, and run the first full sync

#### Scenario: Operator runs later syncs

- **WHEN** the operator wants to pull in new Readwise highlights after the initial import
- **THEN** the project SHALL provide a default incremental sync command

### Requirement: Obsidian-ready folder structure

The vault SHALL keep generated idea notes, generated source notes, and sync metadata in predictable locations.

#### Scenario: Initial scaffold exists before first sync

- **WHEN** the operator opens the folder in Obsidian before importing data
- **THEN** the vault SHALL already contain the documented folder structure needed by the sync workflow

#### Scenario: Sync writes new content

- **WHEN** the importer materializes notes
- **THEN** idea notes SHALL be written under `Ideas/`
- **AND** source notes SHALL be written under `Sources/`
- **AND** sync metadata SHALL be written under `.readwise/`
