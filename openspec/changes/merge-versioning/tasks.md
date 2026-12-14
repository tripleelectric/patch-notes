# Tasks

## 1. Schema

- [ ] 1.1 `entry.ts`: accept `<id>.md` directly in the patch notes directory as an entry without a version directory; update `entry.test.ts`
- [ ] 1.2 `config.ts`: optional `branch`; cover valid, empty and whitespace values in `config.test.ts`

## 2. CLI

- [ ] 2.1 `history.ts`: publish guards and derived releases; tests with temporary git repositories for every scenario in `release-history` and `cli-publish`
- [ ] 2.2 `commands/publish.ts`: send derived versions and dates, print the number of releases; server `cli-publish.test.ts` publishes from a git repository
- [ ] 2.3 `commands/new.ts`: write `<dir>/<id>.md`; update tests
- [ ] 2.4 Remove `commands/release.ts`, `version.ts` and their tests; update help
- [ ] 2.5 `commands/agent-snippet.ts`: merging is the release; update tests

## 3. Docs and demo

- [ ] 3.1 README and `docs/entry-format.md`
- [ ] 3.2 Demo publishes from a throwaway git repository with several merges

## 4. Verification

- [ ] 4.1 Build, tests, typecheck and `openspec validate merge-versioning --strict` pass
- [ ] 4.2 Derive versions for a real project without publishing and compare with the simulation (`0.3.17` or `0.4.0` first, `0.42.1` at `aa6d7f3dd`)
