# release-history Specification

## Purpose

Derives each release, its version and its ship date from the git history of the release branch, so a merge is a release without a manual step or extra commit.

## Requirements

### Requirement: One release per merge
Every commit in the first-parent history of the release branch that adds an entry whose id never existed before in that history SHALL be one release containing the entries it added first. Entries that were ever in a version directory SHALL NOT create a release.

#### Scenario: Merge with two entries
- **WHEN** a merge commit adds entries `a` and `b`
- **THEN** both belong to the same release

#### Scenario: Merge without entries
- **WHEN** a merge commit changes only code
- **THEN** it is no release

#### Scenario: Direct commit
- **WHEN** a commit made directly on the release branch adds entry `c`
- **THEN** that commit is a release containing `c`

#### Scenario: Commits inside a merged branch
- **WHEN** a branch adds two entries in two commits and is merged with a merge commit
- **THEN** only the merge commit is a release

### Requirement: First appearance wins
An entry SHALL keep the release of the first commit that added its id when it is later edited, moved between the patch notes directory and `unreleased/`, or deleted and added again.

#### Scenario: Edited entry
- **WHEN** a later merge changes the body of entry `a`
- **THEN** `a` keeps its release and the later merge is no release

#### Scenario: Moved entry
- **WHEN** a commit moves `unreleased/a.md` to `a.md`
- **THEN** `a` keeps its release

### Requirement: Version numbers
Derived releases SHALL be numbered in history order, starting after the highest version directory that ever existed on the branch, or after `0.0.0`. A release with at least one `feature` entry SHALL bump the minor version, any other the patch version. The type SHALL be read as it was in the releasing commit; an unreadable entry counts as a patch.

#### Scenario: Feature then fix
- **WHEN** there is no version directory, the first release adds a feature and the second only a fix
- **THEN** they are `0.1.0` and `0.1.1`

#### Scenario: After hand-cut releases
- **WHEN** `v0.3.16/` is the highest version directory and a merge adds a fix
- **THEN** that release is `0.3.17`, and entries in `v0.3.16/` keep `0.3.16`

#### Scenario: Type changed later
- **WHEN** an entry added as `feature` is later changed to `fix`
- **THEN** no version changes

### Requirement: Stable numbers
The same history SHALL always yield the same versions, and deleting an entry later SHALL NOT renumber any release.

#### Scenario: Deleted entry
- **WHEN** the only entry of a release is deleted in a later commit
- **THEN** every other release keeps its version

### Requirement: Ship date
The ship date of a derived release SHALL be the committer date of its commit, as `YYYY-MM-DD` in the commit's time zone.

#### Scenario: Merge date
- **WHEN** the release commit was committed on `2026-11-18T23:30:00+01:00`
- **THEN** the ship date is `2026-11-18`
