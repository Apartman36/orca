import { createRequire } from 'node:module'
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'
const req = createRequire(import.meta.url), B = globalThis.Bun
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-')); fs.writeFileSync(path.join(d, 'a.ts'), 'export const a: number = 1')
const T = {
  semver: () => B.semver.satisfies('1.2.3', '^1.0.0'), YAML: () => JSON.stringify(B.YAML.parse('a: 1')), YAMLs: () => B.YAML.stringify({ a: 1 }),
  TOML: () => JSON.stringify(B.TOML.parse('a = 1')), JSON5: () => JSON.stringify(B.JSON5.parse('{a:1}')), JSONC: () => JSON.stringify(B.JSONC.parse('{"a":1}')),
  JSONL: () => JSON.stringify(B.JSONL.parse('{"a":1}\n')), XML: () => JSON.stringify(B.XML.parse('<a>1</a>')), markdown: () => B.markdown.html('# a'),
  shell: async () => (await B.$`echo hi`.text()).trim(), Glob: () => new B.Glob('*.ts').match('a.ts'), GlobScan: () => [...new B.Glob('*').scanSync(d)].length,
  password: async () => B.password.verify('a', await B.password.hash('a', { algorithm: 'bcrypt', cost: 4 })), argon: async () => B.password.verify('a', await B.password.hash('a')),
  HTMLRewriter: async () => await new HTMLRewriter().on('a', { element(e) { e.setInnerContent('x') } }).transform(new Response('<a></a>')).text(),
  build: async () => (await B.build({ entrypoints: [path.join(d, 'a.ts')] })).success, Transpiler: () => new B.Transpiler({ loader: 'ts' }).transformSync('let a: number = 1').trim(),
  hash: () => String(B.hash('a')), CryptoHasher: () => new B.CryptoHasher('sha256').update('a').digest('hex').slice(0, 8), color: () => B.color('red', 'hex'),
  CSRF: () => B.CSRF.verify(B.CSRF.generate('s'), { secret: 's' }), URLPattern: () => new URLPattern({ pathname: '/a/:b' }).test('http://x/a/1'), Temporal: () => String(Temporal.PlainDate.from('2020-01-01')),
  matchesGlob: () => path.matchesGlob('/a/b.ts', '/a/*.ts'), router: () => { fs.writeFileSync(path.join(d, 'index.tsx'), ''); return new B.FileSystemRouter({ style: 'nextjs', dir: d }).match('/')?.name },
  sqlType: () => typeof new B.SQL('postgres://u:p@127.0.0.1:1/x'), sqlSqlite: async () => JSON.stringify(await new B.SQL('sqlite://:memory:')`select 1 a`), redis: () => typeof new B.RedisClient('redis://127.0.0.1:1').connected,
  s3: () => new B.S3Client({ accessKeyId: 'a', secretAccessKey: 'b', bucket: 'c' }).presign('k').startsWith('http'), Archive: async () => (await new B.Archive({ 'a.txt': 'x' }).bytes()).length > 0,
  Image: () => typeof B.Image, diff: () => typeof B.diff, cron: () => B.cron?.parse ? String(B.cron.parse('0 0 * * *', new Date(0)) instanceof Date) : typeof B.cron, secrets: () => typeof B.secrets?.get, Terminal: () => typeof new B.Terminal({}).write, WebView: () => typeof B.WebView,
  ShadowRealm: () => typeof ShadowRealm === 'undefined' ? 'none' : new ShadowRealm().evaluate('1+1'), sqlite: () => { const { Database } = req('bun:sqlite'); return JSON.stringify(new Database(':memory:').query('select 1 a').get()) },
  ffi: () => typeof req('bun:ffi').dlopen + req('bun:ffi').suffix, ffiPtr: () => typeof req('bun:ffi').ptr(new Uint8Array(8)), jsc: () => typeof req('bun:jsc').heapStats().heapSize,
  spawn: async () => (await new Response(B.spawn([process.execPath, '--version']).stdout).text()).length > 0, serve: async () => { const s = B.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('ok') }); const r = await (await fetch(s.url)).text(); s.stop(true); return r },
  file: async () => await B.file(path.join(d, 'a.ts')).text(), write: () => B.write(path.join(d, 'w'), 'abc'), gzip: () => B.gunzipSync(B.gzipSync(Buffer.from('a'))).length, zstd: () => B.zstdDecompressSync(B.zstdCompressSync('a')).length,
  stringWidth: () => B.stringWidth('漢a'), wrapAnsi: () => typeof B.wrapAnsi, escapeHTML: () => B.escapeHTML('<'), inspect: () => B.inspect({ a: 1 }), deepEquals: () => B.deepEquals({ a: 1 }, { a: 1 }), which: () => typeof B.which('git'), resolveSync: () => B.resolveSync('./a.ts', d).endsWith('a.ts'),
  mmap: () => typeof B.mmap, uuid7: () => B.randomUUIDv7().length, Cookie: () => new B.Cookie('a', 'b').toString().slice(0, 3), version: () => B.version, openInEditor: () => typeof B.openInEditor, generateHeapSnapshot: () => typeof B.generateHeapSnapshot(),
  eval: () => (0, eval)('1+1'), fn: () => new Function('return 2')(), vm: () => req('node:vm').runInNewContext('1+1'), wasm: () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])), intl: () => new Intl.NumberFormat('de').format(1234.5), seg: () => [...new Intl.Segmenter('en').segment('ab')].length, lc: () => 'a'.localeCompare('b'),
  nodesqlite: () => { const { DatabaseSync } = req('node:sqlite'); return JSON.stringify(new DatabaseSync(':memory:').prepare('select 1 a').get()) }, profiler: () => new Promise((r) => { const s = new (req('node:inspector').Session)(); s.connect(); s.post('Profiler.enable', () => s.post('Profiler.start', () => s.post('Profiler.stop', (e, p) => r(e?.message ?? typeof p.profile)))) }), http2: () => typeof req('node:http2').connect, dgram: () => { const s = req('node:dgram').createSocket('udp4'); s.close(); return 1 }, ws: () => typeof WebSocket, alert: () => typeof alert, test: () => { try { return typeof req('bun:test').expect } catch (e) { return e.code ?? e.message.slice(0, 40) } }, bunTypes: () => Object.keys(B).sort().join().length + ':' + Object.getOwnPropertyNames(globalThis).length
}

export default async function activate(orca) {
  orca.commands.register('all', async () => {
    const apis = {}
    for (const [k, f] of Object.entries(T)) {
      try {
        apis[k] = String(await Promise.race([f(), new Promise((r) => setTimeout(r, 8000, 'TIMEOUT'))]))
      } catch (e) {
        apis[k] = `THROW ${e?.code ?? ''} ${String(e?.message).slice(0, 80)}`
      }
    }
    return { apis, exe: process.execPath, bun: globalThis.Bun?.version ?? null }
  })
}
