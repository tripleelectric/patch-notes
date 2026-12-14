# Spec Delta

## MODIFIED Requirements

### Requirement: Config fields and defaults
The config SHALL support `dir` (relative path, default `.patchnotes`), `branch` (optional git branch whose merges are releases), `server` (optional absolute `http`/`https` URL of the patch-notes server), `appUrl` (optional absolute `http`/`https` URL used to resolve path `try` links) and `language` (`en` or `de`, default `en`, the language entries are written in). An empty file SHALL yield all defaults.

#### Scenario: Empty file
- **WHEN** `patchnotes.yaml` is empty
- **THEN** parsing returns `dir: .patchnotes`, `language: en` and no `branch`, `server` or `appUrl`

#### Scenario: Invalid server URL
- **WHEN** `server` is `patchnotes.example.com`
- **THEN** parsing fails with an error naming the field `server`

#### Scenario: Directory escapes project
- **WHEN** `dir` is `../notes` or an absolute path
- **THEN** parsing fails with an error naming the field `dir`

#### Scenario: Unsupported language
- **WHEN** `language` is `fr`
- **THEN** parsing fails with an error naming the field `language`

#### Scenario: Custom branch
- **WHEN** `branch` is `production`
- **THEN** parsing returns `branch: production`

#### Scenario: Invalid branch
- **WHEN** `branch` is empty, starts with `-` or contains a space
- **THEN** parsing fails with an error naming the field `branch`
