# project-config Specification

## Purpose

Defines the per-project `patchnotes.yaml` file that tells the tooling where entries live, which server to publish to and how to build links into the app, without holding any secrets.

## Requirements

### Requirement: Config file
Project configuration SHALL be read from a YAML file named `patchnotes.yaml` at the project root.

#### Scenario: Valid config
- **WHEN** `patchnotes.yaml` holds valid fields
- **THEN** parsing returns the typed config

#### Scenario: Malformed YAML
- **WHEN** `patchnotes.yaml` is not valid YAML
- **THEN** parsing fails with an error that includes the YAML error message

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

### Requirement: Unknown config fields rejected
Fields not defined by this spec SHALL be rejected.

#### Scenario: Typo
- **WHEN** the config has `sever` instead of `server`
- **THEN** parsing fails with an error naming `sever` as unknown

### Requirement: No secrets in config
The config SHALL NOT accept a publish token. Tokens are supplied through the environment only.

#### Scenario: Token in file
- **WHEN** the config has a `token` field
- **THEN** parsing fails with an error stating tokens belong in the `PATCHNOTES_TOKEN` environment variable
