# Spec Delta

## MODIFIED Requirements

### Requirement: Publish command
`patchnotes publish` SHALL run the same validation as `patchnotes check`, derive versions and ship dates from the git history, upload media files the server is missing, then publish all entries, each with a version, as one snapshot together with `appUrl`, and print the counts of created, updated, unchanged and removed entries, the number of uploaded media files, the latest version and the server URL. It SHALL NOT create commits or change files.

#### Scenario: First publish
- **WHEN** a project with two entries and one image publishes to an empty server
- **THEN** stdout reports 2 created, 1 uploaded media file and the latest version, and the exit code is 0

#### Scenario: Republish without changes
- **WHEN** the same project publishes again
- **THEN** stdout reports 2 unchanged and 0 uploaded media files

#### Scenario: Missed publish
- **WHEN** two merges with entries happened since the last publish
- **THEN** one publish sends both as separate releases with their own versions and dates

### Requirement: Release dates sent
`patchnotes publish` SHALL send the ship date of every derived release and the date of every version directory that has a `release.yaml`.

#### Scenario: Dated release
- **WHEN** `v1.0.0/release.yaml` contains `date: 2026-10-15`
- **THEN** the server shows `1.0.0` as released on 2026-10-15

#### Scenario: Derived release
- **WHEN** a merge committed on 2026-12-14 is release `1.0.1`
- **THEN** the server shows `1.0.1` as released on 2026-12-14

## ADDED Requirements

### Requirement: Publish from the release branch only
`patchnotes publish` SHALL exit with code 1, name the failed condition and send nothing unless the project is in a git repository with full history, `HEAD` is the tip of the release branch and the patch notes directory has no uncommitted or untracked files. The release branch SHALL be `branch` from the config, else the default branch of the remote `origin`, else `main`. Its tip SHALL be taken from `origin` as last fetched when that branch exists there, else from the local branch.

#### Scenario: Feature branch
- **WHEN** `HEAD` is a commit on `feature/x` that is not the tip of `main`
- **THEN** the error names `main` and the exit code is 1

#### Scenario: Remote default branch
- **WHEN** the remote's default branch is `master` and the config has no `branch`
- **THEN** publishing works from the tip of `origin/master`

#### Scenario: Shallow clone
- **WHEN** the repository is a shallow clone
- **THEN** the error says that full history is needed and the exit code is 1

#### Scenario: Uncommitted entry
- **WHEN** an entry is modified or untracked
- **THEN** the error names the file and the exit code is 1

#### Scenario: Branch missing
- **WHEN** the configured branch does not exist
- **THEN** the error names the branch and `patchnotes.yaml` and the exit code is 1

#### Scenario: No git repository
- **WHEN** the project is not in a git repository
- **THEN** the error says so and the exit code is 1
