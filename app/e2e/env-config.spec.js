import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { test, expect } from './helpers/lang.js'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const redactionMarker = '\u2592'

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

function spawnCaptured(command, args, { cwd, env } = {}) {
  const child = spawn(command, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  })

  let output = ''
  let settled = false
  child.stdout.on('data', (chunk) => {
    output += chunk.toString()
  })
  child.stderr.on('data', (chunk) => {
    output += chunk.toString()
  })
  child.on('error', (error) => {
    output += `\n${error.message}`
    settled = true
  })

  return {
    child,
    getOutput: () => output,
    stop() {
      if (child.exitCode !== null || child.pid === undefined) return
      try {
        if (process.platform === 'win32') child.kill('SIGTERM')
        else process.kill(-child.pid, 'SIGTERM')
      } catch {
        // process group already gone
      }
    },
    async waitForExit(timeoutMs = 30_000) {
      if (child.exitCode !== null) return child.exitCode
      if (settled) return null
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(null), timeoutMs)
        child.once('exit', (code) => {
          clearTimeout(timer)
          resolve(code)
        })
      })
    },
  }
}

async function waitForHealth(port, processHandle, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (processHandle.child.exitCode !== null) return null
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`)
      if (response.ok) return await response.json()
    } catch {
      // server not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  return null
}

function varlockServerArgs(port) {
  return [
    'run',
    '--',
    'uv',
    'run',
    '--project',
    'server',
    'uvicorn',
    'server.api:create_app',
    '--factory',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
  ]
}

test.describe('varlock-konfigurierter Server', () => {
  // Echte Server-/Python-Prozesse: seriell im selben Worker starten, damit sie
  // sich nicht gegenseitig die CPU für die Health-/Timeout-Prüfungen nehmen.
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(60_000)

  test('startet mit varlock, Health-Check grün und Secret redigiert', async () => {
    const port = await freePort()
    const secret = `e2e-${randomUUID()}`
    const env = {
      ...process.env,
      WEDGE_HOST: '127.0.0.1',
      WEDGE_PORT: String(port),
      WEDGE_SYNC_SECRET: secret,
    }
    delete env.__VARLOCK_ENV

    const server = spawnCaptured('varlock', varlockServerArgs(port), { cwd: repoRoot, env })
    try {
      const health = await waitForHealth(port, server)
      expect(health, `Server-Ausgabe:\n${server.getOutput()}`).toEqual({ status: 'ok' })
      expect(server.getOutput()).not.toContain(secret)
    } finally {
      server.stop()
      await server.waitForExit(10_000)
    }

    const probe = spawnCaptured(
      'varlock',
      [
        'run',
        '--',
        'uv',
        'run',
        '--project',
        'server',
        'python',
        '-c',
        'import os; print(os.environ["WEDGE_SYNC_SECRET"])',
      ],
      { cwd: repoRoot, env },
    )
    const probeCode = await probe.waitForExit(30_000)
    const probeOutput = probe.getOutput()

    expect(probeCode, `Probe-Ausgabe:\n${probeOutput}`).toBe(0)
    expect(probeOutput).not.toContain(secret)
    expect(probeOutput).toContain(redactionMarker)
  })

  test('bricht mit ungültigem WEDGE_PORT benannt ab', async () => {
    const port = await freePort()
    const env = {
      ...process.env,
      WEDGE_PORT: 'kein-port',
    }
    delete env.__VARLOCK_ENV

    const server = spawnCaptured('varlock', varlockServerArgs(port), { cwd: repoRoot, env })
    try {
      const code = await server.waitForExit(30_000)
      const output = server.getOutput()

      expect(code, `Server-Ausgabe:\n${output}`).not.toBe(0)
      expect(output).toContain('WEDGE_PORT')
      expect(output.toLowerCase()).toContain('number')
    } finally {
      server.stop()
    }
  })

  test('scheitert ohne varlock-Präfix mit klarer Meldung', async () => {
    const port = await freePort()
    const env = { ...process.env }
    delete env.__VARLOCK_ENV

    const server = spawnCaptured(
      'uv',
      [
        'run',
        '--project',
        'server',
        'uvicorn',
        'server.api:create_app',
        '--factory',
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
      ],
      { cwd: repoRoot, env },
    )
    try {
      const code = await server.waitForExit(30_000)
      const output = server.getOutput()

      expect(code, `Server-Ausgabe:\n${output}`).not.toBe(0)
      expect(output).toContain('varlock run')
    } finally {
      server.stop()
    }
  })
})
