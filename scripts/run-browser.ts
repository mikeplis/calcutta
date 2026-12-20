import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { cp, mkdtemp, realpath, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { freePort, repoRoot } from './firestoreEmulator.ts'

const host = process.env.FIRESTORE_EMULATOR_HOST
if (!host || !/^127\.0\.0\.1:\d+$/.test(host) || host !== process.env.VITE_FIRESTORE_EMULATOR_HOST) {
  throw new Error('The browser build requires the local Firestore emulator.')
}

process.chdir(repoRoot)
const root = await mkdtemp(join(await realpath(tmpdir()), 'calcutta-browser-'))
const outDir = join(root, 'dist')
try {
  await symlink(join(repoRoot, 'node_modules'), join(root, 'node_modules'), 'dir')
  await cp('index.html', join(root, 'index.html'))
  await cp('src', join(root, 'src'), {
    recursive: true,
    filter: path => !path.startsWith('src/bracket/years/') || path === 'src/bracket/years/2026.json',
  })
  await build({ root, configFile: join(repoRoot, 'vite.config.ts'), logLevel: 'error' })
  const port = await freePort()
  const server = await preview({
    configFile: false,
    build: { outDir },
    preview: { host: '127.0.0.1', port, strictPort: true, open: false },
  })
  try {
    const args: string[] = JSON.parse(process.env.BROWSER_TEST_ARGS ?? '[]')
    const tests = spawn(join(repoRoot, 'node_modules/.bin/playwright'), ['test', ...args], {
      stdio: 'inherit',
      env: { ...process.env, BROWSER_TEST_URL: `http://127.0.0.1:${port}` },
    })
    const [code] = await once(tests, 'exit')
    process.exitCode = code ?? 1
  } finally {
    await server.close()
  }
} finally {
  await rm(root, { recursive: true, force: true })
}
