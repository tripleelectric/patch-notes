import { mkdir, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { deriveReleases } from './history.js'
import { loadProject } from './project.js'
import { commit, entry, git, tmpProject, writeFiles } from './test-utils.js'

const feature = (id: string) => entry(id)
const fix = (id: string) => entry(id).replace('type: feature', 'type: fix')

async function repo(config = ''): Promise<string> {
  const root = await tmpProject({ 'patchnotes.yaml': config, '.patchnotes/media/.gitkeep': '' })
  git(root, ['init', '-q', '-b', 'main'])
  await commit(root, {})
  return root
}

/** Commits the steps on a branch and merges it into main with a merge commit. */
async function merge(root: string, steps: Array<Record<string, string | null>>, date?: string) {
  git(root, ['checkout', '-qb', 'topic'])
  for (const files of steps) await commit(root, files, '2026-01-02T00:00:00Z')
  git(root, ['checkout', '-q', 'main'])
  git(root, ['merge', '-q', '--no-ff', '-m', 'Merge topic', 'topic'], date)
  git(root, ['branch', '-qD', 'topic'])
}

async function derive(root: string) {
  const project = await loadProject(root)
  if (!project.ok) throw new Error('invalid config')
  return deriveReleases(project.value)
}

async function versions(root: string) {
  const history = await derive(root)
  if (!history.ok) throw new Error(history.message)
  return Object.fromEntries(history.versions)
}

describe('releases from merges', () => {
  it('makes one release per merge that adds entries, dated by the merge', async () => {
    const root = await repo()
    await merge(root, [{ '.patchnotes/a.md': fix('a') }, { '.patchnotes/unreleased/b.md': feature('b') }], '2026-11-18T23:30:00+01:00')
    await merge(root, [{ 'code.ts': '1' }])
    await commit(root, { '.patchnotes/c.md': fix('c') }, '2026-11-20T10:00:00+01:00')
    expect(await derive(root)).toEqual({
      ok: true,
      versions: new Map([['a', '0.1.0'], ['b', '0.1.0'], ['c', '0.1.1']]),
      releases: [{ version: '0.1.0', date: '2026-11-18' }, { version: '0.1.1', date: '2026-11-20' }],
      latest: '0.1.1',
    })
  })

  it('has no releases without entries', async () => {
    expect(await derive(await repo())).toEqual({ ok: true, versions: new Map(), releases: [], latest: undefined })
  })

  it('keeps versions when entries are edited, moved, retyped, deleted or added again', async () => {
    const root = await repo()
    await commit(root, { '.patchnotes/unreleased/a.md': feature('a') })
    await commit(root, { '.patchnotes/b.md': fix('b') })
    await commit(root, { '.patchnotes/c.md': fix('c') })
    const before = { a: '0.1.0', b: '0.1.1', c: '0.1.2' }
    expect(await versions(root)).toEqual(before)

    await rename(join(root, '.patchnotes/unreleased/a.md'), join(root, '.patchnotes/a.md'))
    await commit(root, { '.patchnotes/a.md': `${fix('a')}Edited\n` })
    await commit(root, { '.patchnotes/b.md': null })
    expect(await versions(root)).toEqual(before)
    await commit(root, { '.patchnotes/b.md': feature('b') })
    expect(await versions(root)).toEqual(before)
  })

  it('continues after version directories, which keep their version', async () => {
    const root = await repo()
    await commit(root, { '.patchnotes/unreleased/a.md': feature('a'), '.patchnotes/unreleased/b.md': fix('b') })
    await mkdir(join(root, '.patchnotes/v0.3.16'))
    await rename(join(root, '.patchnotes/unreleased/a.md'), join(root, '.patchnotes/v0.3.16/a.md'))
    await commit(root, { '.patchnotes/v0.3.2/old.md': fix('old'), '.patchnotes/v0.3.16/release.yaml': 'date: 2026-11-14\n' })
    await commit(root, { '.patchnotes/c.md': feature('c') })
    const expected = { a: '0.3.16', old: '0.3.2', b: '0.3.17', c: '0.4.0' }
    expect(await versions(root)).toEqual(expected)

    await commit(root, { '.patchnotes/v0.3.16/a.md': null, '.patchnotes/v0.3.16/release.yaml': null })
    expect(await versions(root)).toEqual(expected)
  })

  it('counts an entry that was unreadable when it was merged as a patch', async () => {
    const root = await repo()
    await commit(root, { '.patchnotes/a.md': 'no frontmatter' })
    await commit(root, { '.patchnotes/a.md': feature('a') })
    expect(await versions(root)).toEqual({ a: '0.0.1' })
  })

  it('ignores media and works in a subdirectory of the repository', async () => {
    const root = await repo()
    await commit(root, { 'app/patchnotes.yaml': 'dir: notes\n', 'app/notes/a.md': feature('a'), 'app/notes/media/x.md': 'x', 'other/notes/b.md': feature('b') })
    expect(await versions(join(root, 'app'))).toEqual({ a: '0.1.0' })
  })
})

describe('publish guards', () => {
  const failure = async (root: string) => {
    const history = await derive(root)
    if (history.ok) throw new Error('expected failure')
    return history.message
  }

  it('fails outside a git repository', async () => {
    expect(await failure(await tmpProject({ '.patchnotes/a.md': entry('a') }))).toContain('not a git repository')
  })

  it('fails on a feature branch', async () => {
    const root = await repo()
    git(root, ['checkout', '-qb', 'feature/x'])
    await commit(root, { '.patchnotes/a.md': entry('a') })
    expect(await failure(root)).toContain('check out the latest main')
  })

  it('names a missing release branch', async () => {
    expect(await failure(await repo('branch: production\n'))).toMatch(/"production".*patchnotes\.yaml/)
  })

  it('names modified and untracked files', async () => {
    const root = await repo()
    await commit(root, { '.patchnotes/a.md': entry('a') })
    await writeFiles(root, { '.patchnotes/a.md': `${entry('a')}x`, '.patchnotes/b.md': entry('b'), 'code.ts': 'x' })
    const message = await failure(root)
    expect(message).toContain('.patchnotes/a.md')
    expect(message).toContain('.patchnotes/b.md')
    expect(message).not.toContain('code.ts')
  })

  it('uses the remote default branch and rejects an outdated or unpushed checkout', async () => {
    const remote = await repo()
    git(remote, ['branch', '-qm', 'master'])
    await commit(remote, { '.patchnotes/a.md': entry('a') })
    const root = join(await tmpProject(), 'clone')
    git(remote, ['clone', '-q', remote, root])
    expect(await versions(root)).toEqual({ a: '0.1.0' })

    await commit(remote, { '.patchnotes/b.md': entry('b') })
    git(root, ['fetch', '-q'])
    expect(await failure(root)).toContain('check out the latest origin/master')
    git(root, ['checkout', '-q', '--detach', 'origin/master'])
    expect(await versions(root)).toEqual({ a: '0.1.0', b: '0.2.0' })

    await commit(root, { '.patchnotes/c.md': entry('c') })
    expect(await failure(root)).toContain('check out the latest origin/master')
  })

  it('fails in a shallow clone', async () => {
    const remote = await repo()
    await commit(remote, { '.patchnotes/a.md': entry('a') })
    const root = join(await tmpProject(), 'clone')
    git(remote, ['clone', '-q', '--depth', '1', `file://${remote}`, root])
    expect(await failure(root)).toContain('full git history')
  })
})
