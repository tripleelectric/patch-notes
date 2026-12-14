# Proposal

## Why

Teams that deploy every merge see entries pile up under "Unreleased" although they are live, because a version only exists after someone runs `patchnotes release` and merges the moved files. In the first consumer 173 entries are waiting. Every merged PR already is a patch, so its version must follow from the merge itself, without a separate release PR or any extra commit.

## What Changes

- `patchnotes publish` derives versions from git: every first-parent commit on the release branch that adds new entries is one release, dated with its commit date. A release with a `feature` entry bumps the minor version, any other the patch version.
- Existing `vX.Y.Z/` directories keep their version and date. Derived versions continue after the highest of them. Nothing has to be migrated, and open branches that add files to `unreleased/` keep working.
- `patchnotes new` writes `<dir>/<id>.md`, so no folder suggests a pending release step. Entries in `unreleased/` stay valid and are treated the same.
- **BREAKING**: `patchnotes release` is removed.
- **BREAKING**: `patchnotes publish` needs a full git checkout at the tip of the release branch with a clean patch notes directory. Publishing from a feature branch, which removed other entries from the server, now fails.
- New optional config field `branch`, by default the remote's default branch.
- The agent snippet says that merging is the release.

## Capabilities

### New Capabilities

- `release-history`: how versions and ship dates are derived from the git history of the release branch.

### Modified Capabilities

- `entry-format`: entries directly in the patch notes directory.
- `entry-scaffolding`: `new` writes `<dir>/<id>.md`.
- `release-cut`: removed.
- `project-config`: new `branch` field.
- `cli-publish`: versions from git, publish guards.
- `cli-conventions`: help lists no `release` command.
- `agent-snippet`: release rules replaced.

## Impact

- `packages/schema`: entry path, config. `packages/cli`: new history module, `new`, `publish`, `agent-snippet`, help; `release` and version bump code removed. README, docs, demo.
- `apps/server`: no change. It keeps accepting entries without a version, so server and CLI can be updated in any order.
- The machine that publishes needs `git`.
- First publish in an existing project turns all unreleased entries into versions at once. Review status is kept.
