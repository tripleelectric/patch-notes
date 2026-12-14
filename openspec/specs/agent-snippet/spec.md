# agent-snippet Specification

## Purpose

Gives coding agents accurate, project-specific instructions for writing patch note entries, so entries are created consistently right when work ships.

## Requirements

### Requirement: Print instructions
`patchnotes agent-snippet` SHALL print a markdown block delimited by `<!-- patchnotes:start -->` and `<!-- patchnotes:end -->` that tells agents to add an entry for every user-visible change, shows the `patchnotes new` command with all entry types, names the body sections `## What changed`, `## Why` and `## Decisions`, and requires `patchnotes check` to pass.

#### Scenario: Default directory
- **WHEN** the project has no `patchnotes.yaml`
- **THEN** the block mentions `.patchnotes/media/` and the types `feature`, `fix` and `change`

#### Scenario: Configured directory
- **WHEN** `patchnotes.yaml` sets `dir: docs/notes`
- **THEN** the block mentions `docs/notes/media/`

### Requirement: Media and limits in instructions
The block SHALL explain media references with the supported extensions, SHALL state that the entry is committed with the change and gets its version when the branch is merged, without a release step, and SHALL forbid a `status` field and editing entries in version directories. It SHALL NOT mention publishing.

#### Scenario: Rules present
- **WHEN** the snippet is printed
- **THEN** it lists `.png` and `.webm`, mentions `status`, and mentions neither `patchnotes release`, `patchnotes publish` nor `unreleased`

### Requirement: Write into an instructions file
`patchnotes agent-snippet --write <file>` SHALL replace the existing block between the markers in the file, or append the block separated by a blank line when the file has none, or create the file. Content outside the block SHALL stay byte-for-byte unchanged. The command SHALL print whether the block was created, added or updated.

#### Scenario: Append to existing AGENTS.md
- **WHEN** `AGENTS.md` exists without markers
- **THEN** its previous content is kept and the block follows it

#### Scenario: Update in place
- **WHEN** the command runs twice on the same file
- **THEN** the file contains exactly one block and the second run leaves the file unchanged

#### Scenario: Broken markers
- **WHEN** the file contains a start marker without an end marker
- **THEN** the file is not changed and the command exits with code 1

### Requirement: Content language
The snippet SHALL tell agents to write titles and bodies in the configured language and SHALL name the body headings in that language.

#### Scenario: German project
- **WHEN** `patchnotes.yaml` sets `language: de`
- **THEN** the snippet says to write entries in German and lists `## Was hat sich geändert`
