# Spec Delta

## MODIFIED Requirements

### Requirement: Directory layout
The patch notes directory SHALL contain entry files directly as `<id>.md` and media files in `media/`. The release of these entries comes from the git history. Entries in `unreleased/` SHALL be treated the same. A directory `v<MAJOR>.<MINOR>.<PATCH>` from a release cut by hand SHALL determine the release of the entries in it.

#### Scenario: Flat entry
- **WHEN** an entry lives at `invoice-export.md` in the patch notes directory
- **THEN** it is valid and has no version directory

#### Scenario: Unreleased entry
- **WHEN** an entry lives at `unreleased/invoice-export.md`
- **THEN** it is valid and has no version directory

#### Scenario: Released entry
- **WHEN** an entry lives at `v1.4.0/invoice-export.md`
- **THEN** its release is resolved as version `1.4.0`

#### Scenario: Unknown directory
- **WHEN** an entry lives at `next/invoice-export.md`
- **THEN** resolving its release fails with an error naming the directory
