import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'

function gitRevision() {
  const git = args => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  if (resolve(git(['rev-parse', '--show-toplevel'])).toLowerCase() !== resolve(process.cwd()).toLowerCase()) return null
  if (git(['status', '--porcelain'])) return null
  return git(['rev-parse', 'HEAD'])
}

export function sourceRevision(env = process.env, git = gitRevision) {
  const supplied = env.STRR_SOURCE_COMMIT || env.WORKERS_CI_COMMIT_SHA || env.GITHUB_SHA || env.CF_PAGES_COMMIT_SHA
  let value = supplied
  if (!value) { try { value = git() } catch { return null } }
  if (!value) return null
  if (!/^[a-f0-9]{40}$/i.test(value)) throw new Error('Invalid source commit: expected a complete SHA-1 revision')
  return value.toLowerCase()
}

export function sourceFingerprint(files) {
  const hash = createHash('sha256')
  for (const [path, bytes] of [...files].sort(([a], [b]) => a.localeCompare(b, 'en'))) hash.update(`${path}\0${bytes.length}\0`).update(bytes)
  return hash.digest('hex')
}

export async function releaseIdentity() {
  const paths = ['package.json', 'package-lock.json', '.node-version', 'eslint.config.js', 'vite.config.js', 'wrangler.json', 'index.html', 'project.html', 'privacy.html', 'terms.html', '404.html']
  for (const directory of ['src', 'public', 'scripts']) {
    for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) paths.push(`${entry.parentPath}/${entry.name}`.replaceAll('\\', '/'))
    }
  }
  // Recursive Dirent parentPath may be absolute; fingerprints use repository paths.
  const files = await Promise.all(paths.map(async path => {
    const relative = path.startsWith(process.cwd().replaceAll('\\', '/') + '/') ? path.slice(process.cwd().length + 1) : path
    return [relative, await readFile(path)]
  }))
  const { version } = JSON.parse(await readFile('package.json', 'utf8'))
  return { version, sourceRevision: sourceRevision(), sourceFingerprint: sourceFingerprint(files) }
}

export async function writeReleaseIdentity(identity) {
  const html = await readFile('dist/index.html', 'utf8')
  const metadata = `<meta name="source-fingerprint" content="${identity.sourceFingerprint}">\n${identity.sourceRevision ? `<meta name="source-revision" content="${identity.sourceRevision}">\n` : ''}`
  await writeFile('dist/index.html', html.replace('</head>', metadata + '</head>'))
  await writeFile('dist/release.json', JSON.stringify(identity, null, 2) + '\n')
  if (!identity.sourceRevision) console.log('Build identity: source fingerprint recorded; source commit unavailable (no Git/CI revision).')
}
