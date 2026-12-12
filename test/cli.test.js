'use strict'
const test = require('node:test')
const assert = require('node:assert')
const { execFileSync, spawnSync } = require('child_process')
const path = require('path')
const fs = require('fs')
const { fixture } = require('./fixture')
const { parseArgs, exitCode } = require('../bin/capacitor9-check')

const BIN = path.join(__dirname, '..', 'bin', 'capacitor9-check.js')

test('parseArgs', () => {
  assert.deepStrictEqual(parseArgs(['app', '--format', 'json', '--fail-on', 'error']), { dir: 'app', target: '9.0.0', format: 'json', failOn: 'error' })
  assert.throws(() => parseArgs(['--format', 'xml']))
  assert.throws(() => parseArgs(['--nope']))
})

test('exitCode', () => {
  const r = [{ verdict: 'warnings' }]
  assert.strictEqual(exitCode(r, 'none'), 0)
  assert.strictEqual(exitCode(r, 'error'), 0)
  assert.strictEqual(exitCode(r, 'warning'), 1)
  assert.strictEqual(exitCode([{ verdict: 'peer-only' }], 'error'), 1)
  assert.strictEqual(exitCode([{ verdict: 'breaks-spm' }], 'error'), 1)
  assert.strictEqual(exitCode([{ verdict: 'breaks-spm' }], 'none'), 0)
})

test('text output and --fail-on', () => {
  const root = fixture()
  const out = execFileSync('node', [BIN, root], { encoding: 'utf8' })
  assert.match(out, /SPM    @acme\/old@8\.1\.0/)
  assert.match(out, /PEER {3}peer-only@1\.0\.0/)
  assert.match(out, /4 plugins: 1 use removed APIs or settings, 1 break only iOS apps that use Swift Package Manager/)
  const fail = spawnSync('node', [BIN, root, '--fail-on', 'error'], { encoding: 'utf8' })
  assert.strictEqual(fail.status, 1)
})

test('github annotations point at node_modules files', () => {
  const root = fixture()
  const out = execFileSync('node', [BIN, root, '--format', 'github'], { encoding: 'utf8' })
  assert.match(out, /^::error file=node_modules\/@acme\/old\/Package\.swift,line=1,title=@acme\/old: spm-capacitor-swift-pm::/m)
  assert.match(out, /^::warning title=peer-only::peer-only@1\.0\.0 declares @capacitor\/core \^8\.0\.0, which excludes 9\.0\.0/m)
})

test('json and markdown', () => {
  const root = fixture()
  const j = JSON.parse(execFileSync('node', [BIN, root, '--format', 'json'], { encoding: 'utf8' }))
  assert.strictEqual(j.target, '9.0.0')
  assert.strictEqual(j.plugins.length, 4)
  const md = execFileSync('node', [BIN, root, '--format', 'markdown'], { encoding: 'utf8' })
  assert.match(md, /\| @acme\/old \| 8\.1\.0 \| >=8\.0\.0 \| SPM \|/)
})

test('empty project says so', () => {
  const root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'c9c-empty-'))
  const out = execFileSync('node', [BIN, root], { encoding: 'utf8' })
  assert.match(out, /No Capacitor plugins found/)
})
