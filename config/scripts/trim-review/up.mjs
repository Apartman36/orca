// usage: up.mjs <label> <orcad A> <orcad B> [...]: one data folder through several orcad versions; a terminal must live through each switch.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
const [label, ...bins] = process.argv.slice(2)
const win = process.platform === 'win32'
const T = realpathSync(mkdtempSync(join(tmpdir(), 'up-'))), data = join(T, 'd'), home = join(T, 'h'), proj = join(T, 'my proj')
for (const d of [data, home, join(proj, 'src')]) mkdirSync(d, { recursive: true })
writeFileSync(join(T, 'up.cjs'), "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>process.stdout.write(s.toUpperCase()))")
writeFileSync(join(proj, 'src', 'a.ts'), 'x')
const keep = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'SystemDrive', 'ComSpec', 'PATHEXT', 'WINDIR', 'ProgramData', 'ProgramFiles', 'TEMP', 'TMP', 'TMPDIR', 'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE']
const env = { ...Object.fromEntries(keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]])), HOME: home, USERPROFILE: home, APPDATA: join(home, 'r'), LOCALAPPDATA: join(home, 'l'), SHELL: '/bin/bash', TERM: 'xterm-256color', ORCA_USER_DATA: data, ORCA_USER_DATA_PATH: data, ORCA_BACKGROUND_LAUNCH: '1' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failed = 0, err = ''
const check = (what, ok, detail = '') => { if (!ok) failed++; console.log(`UP ${label} ${what} ${ok ? 'OK' : 'FAIL'} ${ok ? '' : String(detail).slice(0, 700)}`) }
async function start(bin) {
  err = ''; let out = ''
  const srv = spawn(resolve(bin), ['--port', '0', '--json', '--no-pairing'], { cwd: T, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  srv.stdout.on('data', (d) => (out += d)); srv.stderr.on('data', (d) => (err += d))
  for (let i = 0; i < 900 && !out.includes('orca_server_ready'); i++) { if (srv.exitCode !== null) throw new Error(`orcad exited ${srv.exitCode}`); await sleep(100) }
  if (!out.includes('orca_server_ready')) throw new Error('orcad never got ready')
  return srv
}
async function stop(srv) {
  srv.kill('SIGTERM'); for (let i = 0; i < 200 && srv.exitCode === null && srv.signalCode === null; i++) await sleep(100)
  if (srv.exitCode === null && srv.signalCode === null) { srv.kill('SIGKILL'); return 'needed SIGKILL' }
  await sleep(500); return srv.exitCode ?? srv.signalCode
}
let n = 0
const rpc = (method, params) => new Promise((ok, no) => {
  const meta = JSON.parse(readFileSync(join(data, 'orca-runtime.json'), 'utf8'))
  const t = (meta.transports ?? [meta.transport]).find((x) => x.kind === 'unix' || x.kind === 'named-pipe')
  const id = `q${n++}`, s = connect(t.endpoint); let b = ''
  const timer = setTimeout(() => { s.destroy(); no(new Error(`${method} timed out`)) }, 60000)
  s.on('connect', () => s.write(`${JSON.stringify({ id, authToken: meta.authToken, method, params })}\n`)); s.on('error', no)
  s.on('data', (d) => { b += d; for (const l of b.split('\n').slice(0, -1)) { const m = JSON.parse(l); if (m.id === id && 'ok' in m) { clearTimeout(timer); s.destroy(); m.ok ? ok(m.result) : no(new Error(`${method}: ${JSON.stringify(m.error).slice(0, 500)}`)) } } })
})
const text = async (h) => JSON.stringify(await rpc('terminal.read', { terminal: h }))
async function say(h, mark, value = win ? '$(40+2)' : '$((40+2))') {
  await rpc('terminal.send', { terminal: h, text: `echo ${mark}-${value}`, enter: true })
  for (let i = 0; i < 100; i++) { if ((await text(h)).includes(`${mark}-42`)) return true; await sleep(200) }
  return false
}
let srv, shellPid = null, firstSaid = ''
try {
  for (const [i, bin] of bins.entries()) {
    const step = `step${i + 1}`
    srv = await start(bin); check(`${step} starts`, true)
    if (i === 0) {
      const { repo } = await rpc('repo.add', { path: proj, kind: 'folder' })
      const node = process.execPath.replaceAll('\\', '/'), up = join(T, 'up.cjs').replaceAll('\\', '/')
      await rpc('repo.update', { repo: `id:${repo.id}`, updates: { editorFormatter: { command: `"${node}" "${up}"`, include: ['**/*.ts'] } } })
    }
    const repos = (await rpc('repo.list', null)).repos
    check(`${step} project and formatter kept`, repos.length === 1 && repos[0].editorFormatter?.include?.[0] === '**/*.ts', JSON.stringify(repos))
    const wt = (await rpc('worktree.list', { repo: `id:${repos[0].id}` })).worktrees[0]
    const f = await rpc('files.formatText', { worktree: `id:${wt.id}`, relativePath: 'src/a.ts', content: 'hello', expectedExecutionHostId: 'local' })
    check(`${step} format-on-save`, f.kind === 'formatted' && f.text === 'HELLO', JSON.stringify(f))
    if (i === 0) {
      const c = await rpc('terminal.create', { worktree: `id:${wt.id}`, title: 'up' }); if (process.env.DEBUG) console.log(JSON.stringify(c))
      check(`${step} terminal answers`, await say(c.terminal.handle, 'FIRST'), await text(c.terminal.handle))
      await rpc('terminal.send', { terminal: c.terminal.handle, text: win ? '$UPV=42' : 'UPV=42', enter: true }); await sleep(1000)
    } else {
      let ts = []
      for (let k = 0; k < 100 && !ts.some((t) => t.connected !== false); k++) { ts = (await rpc('terminal.list', { worktree: `id:${wt.id}` })).terminals; await sleep(200) }
      if (process.env.DEBUG) console.log(JSON.stringify(ts))
      const h = ts[0]?.handle; check(`${step} terminal still listed`, ts.length >= 1, JSON.stringify(ts))
      if (h) {
        check(`${step} old output kept`, (await text(h)).includes('FIRST-42'), await text(h))
        check(`${step} same shell still answers`, await say(h, `NEXT${i}`, '$UPV'), await text(h))
      }
      const c = await rpc('terminal.create', { worktree: `id:${wt.id}`, title: `new${i}` }); check(`${step} new terminal answers`, await say(c.terminal.handle, `FRESH${i}`), await text(c.terminal.handle)); await rpc('terminal.close', { terminal: c.terminal.handle })
    }
    if (i === bins.length - 1) for (const t of (await rpc('terminal.list', { worktree: `id:${wt.id}` })).terminals) await rpc('terminal.close', { terminal: t.handle }).catch(() => {})
    // UPCLI: name=path of each version's CLI; a runtime binary carries it as an internal child.
    for (const c of (process.env.UPCLI ?? '').split('|').filter(Boolean)) {
      const [name, path] = c.split('=')
      const o = spawnSync(resolve(path), [...(/orca-runtime/.test(path) ? ['--orca-internal-child', 'cli'] : []), 'repo', 'list', '--json'], { env, cwd: T, encoding: 'utf8', timeout: 60000, windowsHide: true })
      check(`${step} ${name} CLI lists the project`, o.status === 0 && o.stdout.includes('my proj'), `${o.status} ${o.stdout} ${o.stderr}`)
    }
    if (process.platform === 'linux') for (const p of readdirSync('/proc').filter((x) => /^\d+$/.test(x))) try { if (readFileSync(`/proc/${p}/environ`, 'utf8').includes(data)) console.log(`UP ${label} ${step} process ${readFileSync(`/proc/${p}/cmdline`, 'utf8').split('\0').join(' ').slice(0, 160)}`) } catch {}
    const code = await stop(srv); srv = null; check(`${step} stops`, code !== 'needed SIGKILL', code)
  }
} catch (e) { check('run', false, `${e.message} ${err.slice(-1200)}`) }
if (srv) await stop(srv)
if (process.platform === 'linux') for (const p of readdirSync('/proc').filter((x) => /^\d+$/.test(x) && Number(x) !== process.pid)) try { if (readFileSync(`/proc/${p}/environ`, 'utf8').includes(`ORCA_USER_DATA=${data}`)) process.kill(Number(p), 'SIGKILL') } catch {}
if (process.platform === 'darwin') spawnSync('pkill', ['-KILL', '-f', data])
console.log(`UP ${label} end failed=${failed} dir=${T}`)
process.exit(failed ? 1 : 0)
