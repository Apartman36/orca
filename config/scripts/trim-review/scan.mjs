// usage: scan.mjs <label> <runtime A> <runtime B> [...]: one session-search index opened by several versions in turn.
import { spawn } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
const [label, ...bins] = process.argv.slice(2)
const T = realpathSync(mkdtempSync(join(tmpdir(), 'sc-'))), dir = join(T, 'claude-projects', '-w-demo'); mkdirSync(dir, { recursive: true })
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const line = (n, k, word) => `${JSON.stringify({ type: k % 2 ? 'assistant' : 'user', sessionId: id(n), uuid: `${id(n).slice(0, -3)}${String(k).padStart(3, '0')}`, cwd: join(T, 'demo'), timestamp: new Date(Date.now() - 6e5 + n * 1000 + k).toISOString(), message: { role: k % 2 ? 'assistant' : 'user', content: k % 2 ? [{ type: 'text', text: `reply ${word}` }] : `please ${word} now` } })}\n`
const add = (n, word) => writeFileSync(join(dir, `${id(n)}.jsonl`), [0, 1, 2, 3].map((k) => line(n, k, word)).join(''))
const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP, ORCA_BACKGROUND_LAUNCH: '1', HOME: T, USERPROFILE: T, XDG_DATA_HOME: join(T, 'x'), XDG_CONFIG_HOME: join(T, 'c'), APPDATA: join(T, 'a'), LOCALAPPDATA: join(T, 'l') }
const roots = { claudeProjectsDir: join(T, 'claude-projects'), claudeProfileProjectsDirs: [], codexSessionsDir: join(T, 'none'), wslHomeDirs: [] }
let failed = 0
const session = (bin, queries) => new Promise((ok, no) => {
  const c = spawn(resolve(bin), ['--orca-internal-child', 'session-scanner-service-entry'], { cwd: T, env, stdio: ['ignore', 'ignore', 'pipe', 'ipc'], windowsHide: true })
  let err = '', status = null, asked = false; const got = {}; c.stderr.on('data', (d) => (err += d))
  const t = setTimeout(() => { c.kill('SIGKILL'); no(new Error(`timed out status=${JSON.stringify(status)} ${err.slice(-500)}`)) }, 90000)
  c.on('error', no); c.on('exit', (code) => { clearTimeout(t); Object.keys(got).length === queries.length ? ok({ got, status }) : no(new Error(`exited ${code} ${err.slice(-500)}`)) })
  c.on('message', (m) => {
    if (m.type === 'sessionSearchRoots' && typeof m.id === 'number') c.send({ type: 'sessionSearchRoots', id: m.id, roots })
    if (m.status) status = m.status
    if (m.type === 'searchState' && m.idle && m.status?.phase === 'current' && !asked) { asked = true; queries.forEach((q, i) => c.send({ type: 'request', id: i + 1, operation: 'searchSessions', request: { query: q, limit: 20 } })) }
    if (m.type === 'result') { got[queries[m.id - 1]] = m.value.hits?.length ?? JSON.stringify(m.value); if (Object.keys(got).length === queries.length) c.send({ type: 'shutdown' }) }
    if (m.type === 'error') { c.kill('SIGKILL'); no(new Error(JSON.stringify(m))) }
  })
  c.send({ type: 'init', protocol: 2, sessionParseCache: null, sessionSearch: { databasePath: join(T, 'search.db'), settings: { enabled: true, historyDays: null }, roots } })
})
const words = []
try {
  for (const [i, bin] of bins.entries()) {
    const w = ['walrus', 'pelican', 'gazelle'][i]; words.push(w); add(i + 1, w)
    if (i) { words.push(`late${w}`); appendFileSync(join(dir, `${id(1)}.jsonl`), line(1, 3 + i, `late${w}`)) }
    const r = await session(bin, [...words, 'nosuchwordhere'])
    const good = words.every((x) => r.got[x] >= 1) && r.got.nosuchwordhere === 0 && r.status.filesFailed === 0 && r.status.filesIndexed === i + 1
    if (!good) failed++; console.log(`SCAN ${label} step${i + 1} ${good ? 'OK' : 'FAIL'} ${JSON.stringify(r.got)} ${JSON.stringify(r.status).slice(0, 300)}`)
  }
} catch (e) { failed++; console.log(`SCAN ${label} FAIL ${e.message}`) }
try { rmSync(T, { recursive: true, force: true }) } catch {}
console.log(`SCAN ${label} end failed=${failed}`); process.exit(failed ? 1 : 0)
