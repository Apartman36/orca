// usage: spec.ts <supervisor binary>: this checkout's launcher starts another version's supervisor.
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
const { supervisedPosixLaunch } = await import(resolve('src/main/provider-process/provider-process-supervisor.ts'))
const bin = resolve(process.argv[2])
const cases = {
  echo: { cmd: ['/bin/echo', 'hi'] }, exit3: { cmd: ['/bin/sh', '-c', 'echo e >&2; exit 3'] }, missing: { cmd: ['/nope/x'] },
  cat: { cmd: ['/bin/cat'], stdin: 'hello' }, env: { cmd: ['/bin/sh', '-c', 'echo "$FOO|$NODE_OPTIONS|$BUN_OPTIONS|$ELECTRON_RUN_AS_NODE|$ORCA_PROVIDER_SUPERVISOR_SPEC|$PWD"'] },
  term: { cmd: ['/bin/sleep', '30'], kill: 'SIGTERM' }, stubborn: { cmd: ['/bin/sh', '-c', 'trap "" TERM; while :; do sleep 0.1; done'], kill: 'SIGTERM' }, ownerPipe: { cmd: ['/bin/sleep', '30'], drop: true }
}
// quick: providers that exit at once, many times, one line per distinct outcome.
const quick = process.argv[3] === 'quick'
const runs: [string, any][] = quick ? [...Array(150).fill(['true', { cmd: ['true'] }]), ...Array(80).fill(['exit3', { cmd: ['/bin/sh', '-c', 'exit 3'] }]), ...Array(20).fill(['missing', { cmd: ['/nope/x'] }])] : Object.entries(cases)
const tally: Record<string, number> = {}
for (const [name, k] of runs) {
  const l = supervisedPosixLaunch({ command: k.cmd[0], args: k.cmd.slice(1), cwd: '/tmp' }, { PATH: process.env.PATH, HOME: process.env.HOME, FOO: 'f', NODE_OPTIONS: '--no-warnings', BUN_OPTIONS: '--silent' }, { ownerDeathFd: 4 })
  const args = ['provider-supervisor', ...l.args.slice(l.args.indexOf('--'))]; delete l.env.BUN_BE_BUN; delete l.env.ELECTRON_RUN_AS_NODE
  const c = spawn(bin, args, { env: l.env, cwd: '/tmp', detached: true, stdio: ['pipe', 'pipe', 'pipe', 'ipc', 'pipe'] })
  let out = '', err = '', pg = 0; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (err += d)); c.on('message', (m) => (pg = m.pgid)); c.stdin.on('error', () => {})
  if (k.stdin) c.stdin.end(k.stdin)
  if (k.kill) setTimeout(() => c.kill(k.kill), 400)
  if (k.drop) setTimeout(() => c.stdio[4].destroy(), 400)
  let hung = false; const t = setTimeout(() => { hung = true; if (pg) try { process.kill(-pg, 'SIGKILL') } catch {}; c.kill('SIGKILL') }, 12000)
  const [code, sig] = await new Promise((r) => c.on('close', (a, b) => r([a, b]))); clearTimeout(t)
  let leak = false; if (pg) try { process.kill(-pg, 0); leak = true } catch {}
  if (quick) { const key = `${name} ${JSON.stringify({ code, sig, hung, leak })}`; tally[key] = (tally[key] ?? 0) + 1; continue }
  console.log(`SPEC ${name} ${JSON.stringify({ code, sig, out, err, pg: !!pg, hung, leak })}`)
}
for (const [k, n] of Object.entries(tally)) console.log(`QUICK ${n} ${k}`)
process.exit(0)
