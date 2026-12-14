# Spec Delta

## MODIFIED Requirements

### Requirement: Create an entry
`patchnotes new <title> --type <feature|fix|change>` SHALL create `<dir>/<id>.md` with frontmatter `id`, `title`, `type` and `date` set to today's local date, followed by a body with three headings in the configured language: `## What changed`, `## Why`, `## Decisions` for `en`, and `## Was hat sich geändert`, `## Warum`, `## Entscheidungen` for `de`. It SHALL print the created path, relative to the project root, to stdout.

#### Scenario: New feature entry
- **WHEN** the user runs `patchnotes new "Invoice export as CSV" --type feature` on 2026-11-14
- **THEN** `.patchnotes/invoice-export-as-csv.md` exists with `id: invoice-export-as-csv`, `title: Invoice export as CSV`, `type: feature`, `date: 2026-11-14` and stdout is `.patchnotes/invoice-export-as-csv.md`

#### Scenario: Missing directories
- **WHEN** the patch notes directory does not exist
- **THEN** the command creates it and the entry

#### Scenario: German headings
- **WHEN** `patchnotes.yaml` sets `language: de`
- **THEN** the new entry's body has the headings `## Was hat sich geändert`, `## Warum` and `## Entscheidungen`

### Requirement: Id derived from title
Without `--id`, the id SHALL be derived from the title: letters reduced to ASCII without accents, lowercased, every run of other characters replaced by one `-`, leading and trailing `-` removed, cut to at most 80 characters without a trailing `-`. `--id <id>` SHALL override the derived id.

#### Scenario: Accents and punctuation
- **WHEN** the title is `Übersicht: Rechnungen & Gutschriften!`
- **THEN** the id is `ubersicht-rechnungen-gutschriften`

#### Scenario: Explicit id
- **WHEN** the user passes `--id csv-export`
- **THEN** the file is `csv-export.md` with `id: csv-export`

#### Scenario: Title without usable characters
- **WHEN** the title is `!!!` and no `--id` is given
- **THEN** no file is written, the error asks for `--id` and the exit code is 1
