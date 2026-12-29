// node judge.mjs <dir...>: applies RULE.md
import * as fs from 'node:fs'
import { join } from 'node:path'
const all = process.argv.slice(2).flatMap((d) =>
  fs
    .readdirSync(d, { recursive: true })
    .filter((f) => /(^|[\\/])[1-9]\d*-(control|upgrade|reverse)\.json$/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(join(d, f), 'utf8')))
)
for (const os of [...new Set(all.map((r) => r.os))].sort()) {
  const of = (k) => all.filter((r) => r.os === os && r.kind === k).sort((a, b) => a.round - b.round)
  console.log(`\n== ${os}`)
  const failed = (s) => new Set(s.flatMap((r) => r.steps.filter((x) => !x.ok).map((x) => x.name.replace(/1\.4\.\S+/, 'V'))))
  const today = failed(of('control')),
    left = new Set(of('control').flatMap((r) => r.notes.left ?? []))
  const block = []
  const hashes = {}
  for (const k of ['control', 'upgrade', 'reverse']) {
    const s = of(k),
      st = s.flatMap((r) => r.steps)
    console.log(`${k}: ${s.length} sessions, steps passed ${st.filter((x) => x.ok).length} of ${st.length}, stopped ${s.filter((r) => r.stopped).length}`)
    for (const r of s) {
      for (const x of r.steps.filter((y) => !y.ok)) {
        console.log(`  FAIL round ${r.round} ${x.name}: ${x.error.slice(0, 500)}`)
      }
      const n = r.notes
      for (const i of [n.install1, n.switch?.i].filter(Boolean)) {
        ;(hashes[i.v] ??= new Set()).add(i.runtime)
      }
      console.log(
        `  round ${r.round}: agent ${JSON.stringify(n.agent?.states)} steps ${n.agent?.stepsAtQuit}/${n.agent?.stepsAtOpen}/${n.agent?.steps} ${n.agent?.outcome}; lines missing/repeated ${Object.entries(n.lines ?? {}).map(([w, l]) => `${w} ${l.missing}/${l.repeated}`).join(', ')}; service ${JSON.stringify(n.daemons1?.map((d) => `${d.kind} ${d.app} ${d.pid}`))} -> ${JSON.stringify(n.switch?.daemons.map((d) => `${d.kind} ${d.app} ${d.pid}`))}; plugin ${n.plugin1?.exe} ${n.plugin1?.bun} -> ${n['plugin-after']?.exe} ${n['plugin-after']?.bun}`
      )
      console.log(`    orca-runtime before ${JSON.stringify(n.bun1)}\n    after ${JSON.stringify(n.switch?.bun)}`)
      if (k !== 'control') {
        const more = (n.left ?? []).filter((x) => !left.has(x))
        if (more.length) {
          block.push(`${k} ${r.round} leaves ${JSON.stringify(more)}`)
        }
      }
    }
    if (k !== 'control') {
      block.push(...[...failed(s)].filter((x) => !today.has(x)).map((x) => `${k}: ${x}`))
    }
    if (s.length !== 3) {
      block.push(`${k} has ${s.length} of 3 rounds`)
    }
  }
  // Every answer a worker gave on Bun, in any session and version, must be the same.
  const answers = {}
  for (const r of all.filter((x) => x.os === os)) {
    for (const p of [r.notes.plugin1, r.notes['plugin-after'], r.notes['plugin-again']].filter((x) => x?.bun)) {
      for (const [api, v] of Object.entries(p.apis)) {
        ;((answers[api] ??= {})[v.replace(/bp-\w+/g, 'bp')] ??= []).push(`${r.kind} ${r.round}`)
      }
    }
  }
  console.log(`plugin on Bun: ${Object.keys(answers).length} APIs, throwing ${JSON.stringify(Object.entries(answers).filter(([, v]) => Object.keys(v).some((x) => /^THROW|^TIMEOUT/.test(x))).map(([k]) => k))}`)
  for (const [api, v] of Object.entries(answers).filter(([, x]) => Object.keys(x).length > 1)) {
    block.push(`plugin answers differ for ${api}: ${JSON.stringify(v).slice(0, 400)}`)
  }
  console.log(`left after control: ${JSON.stringify([...left])}`)
  console.log(`runtime hashes: ${JSON.stringify(Object.fromEntries(Object.entries(hashes).map(([k, v]) => [k, [...v]])))}`)
  const h = Object.values(hashes).map((x) => [...x])
  if (h.some((x) => x.length !== 1) || new Set(h.flat()).size !== h.length || h.length !== 2) {
    block.push('the runtime hashes do not prove which build ran')
  }
  console.log(`VERDICT ${os}: ${block.length ? `NOT PASSED\n  ${block.join('\n  ')}` : 'PASS'}`)
}
