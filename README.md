# patch-notes

Patch notes as the review surface for shipped work. Tool-agnostic: works with any planning workflow (openspec, plain PRs, manual) and any ticket tracker (Asana, Linear, GitHub Issues, none).

## Problem

Work ships ticket by ticket, but gets planned and reviewed as patches. Ticket trackers have no notion of a patch, so reviewers (PM/PO) hunt through tickets, read comments, open the app and write feedback elsewhere.

## Idea

- **Entry**: one shipped change. Markdown file with frontmatter: what changed, why (link to the original request), decisions, media (before/after, video), deep link to try it.
- **Release**: a merge to the release branch that adds entries. Its SemVer version and ship date come from the git history, so there is no release step.
- **Source of truth**: files in the project repo. The viewer and integrations only read them.

## Entry format

`.patchnotes/<id>.md`

```md
---
id: invoice-export
title: Invoice export as CSV
type: feature            # feature | fix | change
date: 2026-11-14
requests:
  - https://app.asana.com/0/.../123
media:
  - before: media/invoice-before.png
    after: media/invoice-after.png
  - video: media/invoice-flow.webm
try: /invoices?export=1
---
## What changed
Short, non-technical summary.

## Decisions
- CSV only, no XLSX
```

Review status is not part of the file; the server owns it. Full reference: [docs/entry-format.md](docs/entry-format.md).

## Architecture

One deployment = one project (single-tenant).

```
project repo                              patch-notes server (Docker, 1 volume)
.patchnotes/*.md  --patchnotes publish-->  API  >  SQLite + media
patchnotes.yaml       (bearer token)       UI   <  reviewers (login)
```

- The project repo is the source of truth for entries. The server is a published mirror.
- `publish` sends a full snapshot and is idempotent (upsert by entry id).
- Versions are derived from git at publish time: no release commit, no version conflicts between parallel branches.
- The server owns users and, later, review status and feedback.

## Configuration

`patchnotes.yaml` in the consuming project:

```yaml
dir: .patchnotes                          # default
branch: main                              # optional, release branch; default: the default branch of origin
server: https://patchnotes.example.com    # optional
appUrl: https://app.example.com           # optional, base for path try links
language: de                              # en (default) or de: headings of new entries, agent instructions
```

The publish token comes from env `PATCHNOTES_TOKEN`, never from the file.

## CLI

Build the CLI and install it into a consuming project (not on npm yet):

```sh
pnpm install && pnpm build                                # in this repo
pnpm add -D file:../patch-notes/packages/cli              # in the consuming project
```

Commands, run anywhere inside the project:

```sh
patchnotes new "Invoice export as CSV" --type feature \
  --request https://app.asana.com/0/1/2 --try '/invoices?export=1'
patchnotes check                 # validate entries, ids, media files; use in CI
PATCHNOTES_TOKEN=... patchnotes publish   # mirror entries and media to the server, see Publish from CI
patchnotes agent-snippet --write AGENTS.md   # teach coding agents to write entries (also CLAUDE.md)
```

- `new` writes `.patchnotes/<id>.md` (id from the title, or `--id`) and prints its path. A path `--try` needs `appUrl` in `patchnotes.yaml`.
- `check` reports every problem at once as `path: field: message`.
- `publish` runs the check, derives the versions, uploads media the server does not have yet and publishes all entries as one snapshot to `server` from `patchnotes.yaml`. Entries deleted from the repo disappear from the viewer; review status is kept unless an entry's content changed.
- `publish` only runs at the tip of the release branch (`origin/<branch>` as last fetched), with full git history and no uncommitted patch notes. A missed publish is caught up by the next one.
- `agent-snippet` prints instructions for coding agents; `--write <file>` keeps them up to date between `<!-- patchnotes:start/end -->` markers without touching the rest of the file.
- Media: `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` images and `.mp4`, `.webm` videos, up to 200 MB each.
- Exit codes: `0` success, `1` validation or operation failed, `2` invalid usage.

## Publish from CI

Let CI publish after every merge, so writing the entry is the only thing left to do in a PR. Store the publish token as the Actions secret `PATCHNOTES_TOKEN` and add a workflow:

```yaml
name: patchnotes
on:
  push:
    branches: [main]
    paths: [".patchnotes/**", patchnotes.yaml]
  workflow_dispatch:
permissions:
  contents: read
concurrency:
  group: patchnotes
  cancel-in-progress: false
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: main          # the newest state, also when runs had to wait
          fetch-depth: 0     # versions come from the full history
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Download the CLI
        run: |
          curl -fsSL -o "$RUNNER_TEMP/patchnotes.js" https://github.com/tripleelectric/patch-notes/releases/download/cli-v0.2.0/patchnotes.js
          echo "<sha256 from the release notes>  $RUNNER_TEMP/patchnotes.js" | sha256sum --check
      - run: node "$RUNNER_TEMP/patchnotes.js" publish
        env:
          PATCHNOTES_TOKEN: ${{ secrets.PATCHNOTES_TOKEN }}
```

If the release branch is not `main`, change it in the workflow and set `branch` in `patchnotes.yaml`: `actions/checkout` does not record the default branch of `origin`. A merge done with the workflow token `GITHUB_TOKEN` does not trigger other workflows; start this one with `gh workflow run` in that case.

`scripts/release-cli.sh` builds the CLI and attaches it to a GitHub release `cli-v<version>` of this repo, with the version from `packages/cli/package.json`.

## Versions

Every commit on the release branch itself (a merged PR or a direct commit) that adds new entries is one release:

- A release with a `feature` entry bumps the minor version, any other the patch version.
- An entry belongs to the merge that first added it. Editing, moving or deleting it later changes no version.
- `vX.Y.Z/` directories from releases cut by hand with earlier CLI versions keep their version and date; derived versions continue after the highest one. Do not add new ones: that renumbers the derived releases.
- Entries in `unreleased/` from earlier CLI versions are handled like entries directly in `.patchnotes/`. Nothing needs to be moved.

## Demo

`pnpm demo` builds the image, starts a fresh container on `http://localhost:3000` (`DEMO_PORT` to change; `DEMO_HOST=<ip>` to open it from another machine; German by default, `DEMO_LANGUAGE=en` for English), publishes `examples/demo-project` and seeds two reviewers with review history. Logins are printed at the end. Needs Docker.

## Server

One container per project. Build and run:

```sh
docker build -t patch-notes .
docker run -p 3000:3000 -v patchnotes-data:/data \
  -e BASE_URL=https://patchnotes.example.com \
  -e ADMIN_EMAIL=lead@example.com -e ADMIN_PASSWORD='change-me-please' \
  patch-notes
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `BASE_URL` | yes | public URL of the server, used for links and the request origin check |
| `DATA_DIR` | no | data directory, default `/data` in the image (`./data` otherwise): SQLite database, media, generated auth secret |
| `PORT`, `HOST` | no | listen address, default `0.0.0.0:3000` |
| `LANGUAGE` | no | interface language, `en` (default) or `de` |
| `AUTH_SECRET` | no | session signing secret (32+ characters); generated once into `DATA_DIR` when missing |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | no | creates the first admin when the database has no users; ignored afterwards |
| `PUBLISH_TOKEN` | no | bearer token (32+ characters) the CLI sends as `PATCHNOTES_TOKEN`; publishing is disabled without it |

Reading first: every patch is one page with numbered entries. Reviewers comment or request changes on an entry; a change request is cleared by publishing a changed entry or with "Mark as resolved". There is no approval step.

Users: the first admin comes from `ADMIN_*`. Everyone else gets an invite link from an admin (`Users` page); links work once and expire after 7 days. Roles: `admin` manages users, `reviewer` reviews. There is no password reset by email: an admin removes the user and sends a new invite.

## Stack

- `packages/schema`: zod schemas for entry, config and publish payload (shared)
- `packages/cli`: `new`, `check`, `publish`, `agent-snippet`
- `apps/server`: Fastify, Prisma (SQLite), Better Auth (invite-only, roles `admin` and `reviewer`), server-rendered TSX via `@kitajs/html`, htmx, Tailwind

## Roadmap

1. `entry-schema-and-config`
2. `cli-new-check-release`
3. `server-foundation`
4. `auth`
5. `publish-api` and `cli-publish`
6. `viewer-ui`
7. `agent-snippet`
