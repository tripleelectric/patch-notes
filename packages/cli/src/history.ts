import { execFile } from 'node:child_process'
import { splitFrontmatter } from '@patch-notes/schema'
import type { Project } from './project.js'

export type History =
  | {
      ok: true
      /** Entry id -> version of the merge that first added it, or of its version directory. */
      versions: Map<string, string>
      /** Derived releases with their ship date, oldest first. */
      releases: Array<{ version: string; date: string }>
      /** Highest version, derived or from a version directory; undefined without any release. */
      latest: string | undefined
    }
  | { ok: false; message: string }

class HistoryError extends Error {}

type Version = [number, number, number]

const parseVersion = (text: string) => text.split('.').map(Number) as Version
const compare = (a: Version, b: Version) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

function git(cwd: string, args: string[], input?: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = execFile('git', args, { cwd, encoding: 'buffer', maxBuffer: 1024 ** 3 }, (error, stdout) =>
      error ? reject(error) : resolve(stdout),
    )
    child.stdin?.on('error', () => {}) // git may exit before reading; the exit code decides
    child.stdin?.end(input)
  })
}

const text = async (cwd: string, args: string[]) => (await git(cwd, args)).toString('utf8').trim()
const tryText = (cwd: string, args: string[]) => text(cwd, args).catch(() => undefined)

/** Fails unless the working tree is exactly the tip of the release branch, with its full history. */
async function requireReleaseTip({ dir, config }: Project): Promise<string> {
  const shallow = await text(dir, ['rev-parse', '--is-shallow-repository']).catch((error: NodeJS.ErrnoException) => {
    const reason = error.code === 'ENOENT' ? 'git not found' : /not a git repository/i.test(error.message) ? 'not a git repository' : undefined
    throw reason ? new HistoryError(`${reason}: publishing reads versions from the git history`) : error
  })
  if (shallow === 'true') throw new HistoryError('shallow clone: publishing needs the full git history, run "git fetch --unshallow" (in CI: fetch-depth 0)')

  const remoteDefault = async () => (await tryText(dir, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']))?.replace(/^origin\//, '')
  const branch = config.branch ?? (await remoteDefault()) ?? 'main'
  let name = `origin/${branch}`
  let tip = await tryText(dir, ['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branch}^{commit}`])
  if (!tip) {
    name = branch
    tip = await tryText(dir, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}^{commit}`])
  }
  if (!tip) throw new HistoryError(`release branch "${branch}" not found: set "branch" in patchnotes.yaml`)
  if ((await tryText(dir, ['rev-parse', 'HEAD'])) !== tip) {
    throw new HistoryError(`publish only from the release branch: check out the latest ${name} first`)
  }

  const changes = (await git(dir, ['status', '--porcelain', '--untracked-files=all', '--', '.'])).toString('utf8').trimEnd()
  if (changes) throw new HistoryError(`uncommitted patch notes, commit and merge them first:\n${changes}`)
  return tip
}

interface Addition {
  id: string
  /** `<commit>:<path>` of the file as it was added. */
  object: string
}

/** Contents of git objects, in order; undefined for missing ones. */
async function readObjects(cwd: string, objects: string[]): Promise<Array<string | undefined>> {
  if (objects.length === 0) return []
  const out = await git(cwd, ['cat-file', '--batch'], `${objects.join('\n')}\n`)
  let offset = 0
  return objects.map(() => {
    const lineEnd = out.indexOf(0x0a, offset)
    const size = / blob (\d+)$/.exec(out.toString('utf8', offset, lineEnd))?.[1]
    offset = lineEnd + 1
    if (size === undefined) return undefined
    const content = out.toString('utf8', offset, offset + Number(size))
    offset += Number(size) + 1
    return content
  })
}

function isFeature(content: string | undefined): boolean {
  const split = content === undefined ? undefined : splitFrontmatter(content, '')
  return split?.ok === true && (split.value.data as { type?: unknown } | null)?.type === 'feature'
}

/** Every first-parent commit on the release branch that adds new entries is one release. */
export async function deriveReleases(project: Project): Promise<History> {
  const { dir } = project
  try {
    const tip = await requireReleaseTip(project)
    const prefix = await text(dir, ['rev-parse', '--show-prefix'])
    const log = await text(dir, [
      ...['-c', 'core.quotePath=false', '-c', 'log.showRoot=true', '-c', 'log.showSignature=false'],
      ...['log', tip, '--first-parent', '--reverse', '--diff-merges=first-parent', '--no-renames', '--diff-filter=A'],
      ...['--name-only', '--relative', '--format=commit %H %cs', '--', '.'],
    ])

    const commits: Array<{ date: string; added: Addition[] }> = []
    const seen = new Set<string>()
    /** Ids that were ever in a version directory, released by hand, with that version. */
    const handCut = new Map<string, string>()
    let version: Version = [0, 0, 0]
    let hash = ''
    for (const line of log.split('\n')) {
      const commit = /^commit ([0-9a-f]+) (\S+)$/.exec(line)
      if (commit) {
        hash = commit[1]!
        commits.push({ date: commit[2]!, added: [] })
        continue
      }
      const dirVersion = /^v(\d+\.\d+\.\d+)\//.exec(line)?.[1]
      if (dirVersion && compare(parseVersion(dirVersion), version) > 0) version = parseVersion(dirVersion)
      const id = /^(?:unreleased\/|v\d+\.\d+\.\d+\/)?([^/]+)\.md$/.exec(line)?.[1]
      if (id === undefined) continue
      if (dirVersion) handCut.set(id, dirVersion)
      if (seen.has(id)) continue
      seen.add(id)
      commits.at(-1)!.added.push({ id, object: `${hash}:${prefix}${line}` })
    }

    const merges = commits
      .map(({ date, added }) => ({ date, added: added.filter(({ id }) => !handCut.has(id)) }))
      .filter(({ added }) => added.length > 0)
    const contents = await readObjects(dir, merges.flatMap(({ added }) => added.map(({ object }) => object)))

    const versions = new Map(handCut)
    const releases: Array<{ version: string; date: string }> = []
    let next = 0
    for (const { date, added } of merges) {
      const feature = contents.slice(next, next + added.length).some(isFeature)
      next += added.length
      version = feature ? [version[0], version[1] + 1, 0] : [version[0], version[1], version[2] + 1]
      releases.push({ version: version.join('.'), date })
      for (const { id } of added) versions.set(id, version.join('.'))
    }
    return { ok: true, versions, releases, latest: version.some((n) => n > 0) ? version.join('.') : undefined }
  } catch (error) {
    if (error instanceof HistoryError) return { ok: false, message: error.message }
    throw error
  }
}
