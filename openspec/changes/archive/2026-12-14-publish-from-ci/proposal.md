# Proposal

## Why

Versions follow from merges, but someone still has to run `patchnotes publish` after each one. Agents were told to, which is one more step to remember. CI can do it after every merge.

## What Changes

- The bundled CLI is attached to GitHub releases of this repo (`scripts/release-cli.sh`), so CI can download a fixed, checksummed version.
- The README documents a GitHub Actions workflow that publishes after every merge that touches patch notes.
- The agent snippet no longer mentions `patchnotes publish`. `publish` itself already refuses to run outside the release branch.

## Capabilities

### Modified Capabilities

- `agent-snippet`: no rule about publishing.

## Impact

- `packages/cli`: snippet text, version `0.2.0`. README, new release script.
- Consuming projects: add the workflow and the `PATCHNOTES_TOKEN` secret, refresh the snippet.
