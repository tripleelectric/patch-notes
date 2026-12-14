#!/usr/bin/env bash
# Attaches the bundled CLI to the GitHub release cli-v<version>, so CI can download a fixed version.
# Run at the tip of main after raising the version in packages/cli/package.json.
set -euo pipefail
cd "$(dirname "$0")/.."

git fetch -q origin main
[[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] || { echo "check out the latest origin/main first" >&2; exit 1; }
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || { echo "uncommitted changes" >&2; exit 1; }

pnpm install --frozen-lockfile >/dev/null
pnpm --filter @patch-notes/cli build >/dev/null
file=packages/cli/dist/patchnotes.js
tag="cli-v$(node "$file" --version)"
sha=$(sha256sum "$file" | cut -d' ' -f1)
gh release create "$tag" "$file" --target "$(git rev-parse HEAD)" --title "$tag" --notes "SHA-256 of patchnotes.js: \`$sha\`"
echo "$sha"
