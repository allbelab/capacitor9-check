'use strict'
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const { isPluginManifest, summarize, parseArgs, extract } = require('../index/build')

test('isPluginManifest', () => {
  assert.ok(isPluginManifest({ capacitor: { ios: { src: 'ios' } } }))
  assert.ok(isPluginManifest({ peerDependencies: { '@capacitor/core': '>=8' } }))
  assert.ok(isPluginManifest({ dependencies: { '@capacitor/core': '^5' } }))
  assert.ok(!isPluginManifest({ dependencies: { react: '18' } }))
})

test('summarize counts plugins and downloads per verdict', () => {
  const s = summarize([{ verdict: 'ok', weekly: 10 }, { verdict: 'ok', weekly: 5 }, { verdict: 'breaks', weekly: 1 }])
  assert.deepStrictEqual(s, { plugins: 3, weekly: 16, byVerdict: { ok: { count: 2, weekly: 15 }, breaks: { count: 1, weekly: 1 } } })
})

test('parseArgs', () => {
  assert.deepStrictEqual(parseArgs([]), { max: 300, out: 'data/index.json' })
  assert.deepStrictEqual(parseArgs(['--max', '5', '--out', 'x.json']), { max: 5, out: 'x.json' })
})

test('extract unpacks an npm-style tarball and returns the package folder', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cap9-tgz-'))
  fs.mkdirSync(path.join(tmp, 'src/package'), { recursive: true })
  fs.writeFileSync(path.join(tmp, 'src/package/package.json'), '{"name":"x","version":"1.0.0"}')
  execFileSync('tar', ['-czf', path.join(tmp, 'x.tgz'), '-C', path.join(tmp, 'src'), 'package'])
  const root = extract(fs.readFileSync(path.join(tmp, 'x.tgz')), path.join(tmp, 'out'))
  assert.strictEqual(path.basename(root), 'package')
  assert.ok(fs.existsSync(path.join(root, 'package.json')))
  assert.ok(!fs.existsSync(path.join(tmp, 'out.tgz')))
})

test('the committed index has the expected shape', () => {
  const file = path.join(__dirname, '..', 'data', 'index.json')
  if (!fs.existsSync(file)) return
  const d = JSON.parse(fs.readFileSync(file, 'utf8'))
  assert.strictEqual(d.target, '9.0.0')
  assert.strictEqual(d.summary.plugins, d.plugins.length)
  const verdicts = new Set(['ok', 'warnings', 'breaks', 'breaks-spm', 'peer-only'])
  for (const p of d.plugins) {
    assert.ok(verdicts.has(p.verdict), p.name + ' ' + p.verdict)
    assert.ok(!('maintainers' in p) && !('publisher' in p), 'no maintainer data in ' + p.name)
  }
  for (let i = 1; i < d.plugins.length; i++) assert.ok(d.plugins[i - 1].weekly >= d.plugins[i].weekly)
})
