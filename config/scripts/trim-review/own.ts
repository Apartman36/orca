// usage: own.ts write|recover <dir>: one version writes an ownership record for a live provider group, another recovers it.
import { spawn } from 'node:child_process'
import { chmodSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const J = await import(resolve('src/main/provider-process/provider-ownership-journal.ts'))
const { profileStateAccessBootIdentity } = await import(resolve('src/main/persistence/profile-state/access/profile-state-access-identity.ts'))
const [mode, dir] = process.argv.slice(2); const boot = profileStateAccessBootIdentity(); const alive = (p) => { try { process.kill(-p, 0); return true } catch { return false } }
if (mode === 'write') {
  mkdirSync(dir, { recursive: true, mode: 0o700 }); chmodSync(dir, 0o700)
  const quiet = { detached: true, stdio: 'ignore' }
  // The watcher is the leader's child in its own group, as the native owner sets it up.
  const leader = spawn('sh', ['-c', `${process.platform === 'darwin' ? "perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV'" : 'setsid'} sh -c 'while kill -0 '$$' 2>/dev/null; do sleep 0.05; done' >/dev/null 2>&1 & echo $! > "$1"; exec sleep 900`, 'sh', join(dir, 'watcher')], quiet)
  await new Promise((r) => setTimeout(r, 500))
  await J.publishProviderOwnership(dir, boot, leader.pid, Number(readFileSync(join(dir, 'watcher'), 'utf8')))
  // Must be left alone by any version: a broken record, and one with an impossible pid.
  const good = JSON.parse(readFileSync(join(dir, readdirSync(dir).find((f) => f.endsWith('.json'))), 'utf8'))
  writeFileSync(join(dir, 'broken.json'), '{"version":1', { mode: 0o600 })
  writeFileSync(join(dir, 'badpid.json'), JSON.stringify({ ...good, leader: { ...good.leader, pid: 1.5 } }), { mode: 0o600 })
  writeFileSync(join(dir, 'pid'), String(leader.pid)); console.log(`OWN wrote record ${Object.keys(good).join(',')} group alive ${alive(leader.pid)}`)
  process.exit(0)
}
const pid = Number(readFileSync(join(dir, 'pid'), 'utf8')); const before = alive(pid)
await J.recoverProviderOwnership(dir, boot)
const left = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().join(',')
const ok = before && !alive(pid) && left === 'badpid.json,broken.json'
console.log(`OWN recover ${ok ? 'OK' : 'FAIL'} alive before ${before} after ${alive(pid)} records left ${left}`)
if (alive(pid)) process.kill(-pid, 'SIGKILL')
process.exit(ok ? 0 : 1)
