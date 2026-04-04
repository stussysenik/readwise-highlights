## ADDED Requirements

### Requirement: One note per highlight

The importer SHALL create exactly one Obsidian idea note for each active Readwise highlight and SHALL keep that note's file identity stable across later syncs.

#### Scenario: New active highlight arrives

- **WHEN** the importer encounters an active highlight with no existing note mapping
- **THEN** it SHALL create one new markdown note for that highlight

#### Scenario: Existing highlight changes

- **WHEN** the importer encounters an active highlight with an existing note mapping
- **THEN** it SHALL update the existing markdown note instead of creating a second note

### Requirement: Obsidian-friendly note format

Each idea note SHALL contain frontmatter with highlight and source metadata and SHALL contain readable markdown body content for use inside Obsidian.

#### Scenario: Highlight includes note and tags

- **WHEN** a highlight has annotation text or tags in Readwise
- **THEN** the generated note SHALL include those values in the note content or frontmatter

#### Scenario: Highlight includes source metadata

- **WHEN** a highlight belongs to a source document
- **THEN** the generated note SHALL include links or references back to that source and the original Readwise URL

### Requirement: Source note maintenance

The importer SHALL maintain a source note for each Readwise source that has at least one active idea note in the vault.

#### Scenario: Source has active idea notes

- **WHEN** one or more active highlights belong to the same source
- **THEN** the importer SHALL generate or refresh a source note linking to those idea notes

#### Scenario: Source no longer has active idea notes

- **WHEN** a source has no remaining active idea notes after synchronization
- **THEN** the importer SHALL stop generating a source note for that source

### Requirement: Deleted note visibility

When a previously imported highlight is deleted in Readwise, the local note SHALL remain understandable to the vault operator.

#### Scenario: Deleted note is opened in Obsidian

- **WHEN** the operator opens a note whose Readwise highlight was deleted upstream
- **THEN** the note SHALL clearly indicate that it has been deleted in Readwise
- **AND** the original highlight text SHALL remain accessible in the note
