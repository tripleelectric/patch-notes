# Design

## Context

An entry's directory is its release today, written by `patchnotes release`. The first consumer merges PRs as merge commits through a queue, so every PR is one first-parent commit on `master`. Agents run `patchnotes publish` after each merge from a checkout at `origin/master`.

Derived for that consumer at `aa6d7f3dd` (2026-12-14): its unreleased entries become 132 releases, `0.3.16` continues to `0.43.1`.

## Goals / Non-Goals

**Goals:** a merge is a release; no extra commit, PR or command; no migration; a missed publish is healed by the next one.

**Non-Goals:** major bumps; CI workflow and CLI distribution (publishing stays where it runs today); removing the unreleased code path from the server; publishing to npm.

## Decisions

### Versions are derived at publish time, not stored
Writing the version into the repo needs a commit after the merge, and choosing it in the PR conflicts between parallel PRs. The branch history already orders the merges.

### One walk over first-parent history
`git log <HEAD> --first-parent --reverse --diff-merges=first-parent --no-renames --diff-filter=A --name-only -- <dir>`. The first commit that adds an id is its release. Keying by id makes later moves and edits irrelevant. Ids deleted later still count, so numbers stay stable.

### Version directories win
An id that ever appeared in a `vX.Y.Z/` directory on the branch is hand-released: it never creates a derived release, and at publish it keeps its directory's version and `release.yaml` date. Derived numbering starts after the highest version directory that ever existed. Both look at the whole history, so deleting an old entry or directory renumbers nothing.
- Alternative: renumber everything from `0.0.0`. Rejected by the user: breaks known version numbers, 16 open PRs, and needs a migration.

### Bump from the entry type at the release commit
User decision: `feature` bumps minor, everything else patch. The type is read from the blob at the release commit (`git cat-file --batch`), so editing `type` later does not renumber. An unreadable blob counts as patch.

### Publish guards
Requires: git repository, not shallow, `HEAD` equals the tip of the release branch (`origin/<branch>` when it exists, else local `<branch>`), clean patch notes directory. Comparing with `origin/<branch>` allows detached checkouts and catches an outdated or unpushed local branch.

### Release branch
`branch` from the config, else the target of `origin/HEAD`, else `main`. `git clone` sets `origin/HEAD`, so projects on `master` need no config.

### `unreleased/` stays readable, `new` writes flat
The name would keep telling people and agents that a release step is pending. Accepting both avoids a migration.

## Risks / Trade-offs

- [Rewritten branch history renumbers releases] → Rare on protected branches; the next publish is consistent again.
- [A PR with many entries is one release] → Accepted: it is what was merged.
- [Adding a higher `vX.Y.Z/` directory by hand later renumbers derived releases] → Documented as legacy; no command creates them any more.
- [`origin/<branch>` is only as fresh as the last fetch] → An outdated publish is corrected by the next one, as today.

## Migration Plan

None required. After updating the CLI, the next publish assigns all versions. Optional: refresh the agent snippet with `patchnotes agent-snippet --write <file>`. Rollback: use the previous CLI; entries show as unreleased again.
