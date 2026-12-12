#!/usr/bin/env node
'use strict'
// Weekly index: scan the latest published version of the most downloaded
// Capacitor plugins on npm with the same rules as the CLI.
//
//   node index/build.js [--max 300] [--out data/index.json] [--cache .cache]
//
// Only package names, versions, peer ranges, weekly downloads and findings are
// stored. The npm search API also returns maintainer e-mails: they are dropped.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const { scanPackage } = require('../src/scan')

const REGISTRY = 'https://registry.npmjs.org'
const CORE = new Set(['@capacitor/core', '@capacitor/cli', '@capacitor/android', '@capacitor/ios', '@capacitor/docgen', '@capacitor/create-app', '@capacitor/assets', '@capacitor/synapse'])
const QUERIES = [
  { text: 'keywords:capacitor-plugin', limit: 1000 },
  { text: 'keywords:capacitor', limit: 1000 }
]

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function getJson (url, { accept = 'application/json', tries = 5 } = {}) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { accept, 'user-agent': 'capacitor9-check-index' } })
    if (res.ok) return res.json()
    if (res.status === 404) return null
    await sleep(res.status === 429 ? 15000 * (i + 1) : 2000 * (i + 1))
  }
  throw new Error('GET failed ' + url)
}

async function getBuffer (url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url)
    if (res.ok) return Buffer.from(await res.arrayBuffer())
    await sleep(3000 * (i + 1))
  }
  throw new Error('download failed ' + url)
}

// Candidate list from the npm search API (paged, slow on purpose: it rate-limits).
async function candidates () {
  const byName = new Map()
  for (const q of QUERIES) {
    for (let from = 0; from < q.limit; from += 250) {
      const d = await getJson(`${REGISTRY}/-/v1/search?text=${encodeURIComponent(q.text)}&size=250&from=${from}`)
      const objs = (d && d.objects) || []
      for (const o of objs) {
        const name = o.package.name
        if (CORE.has(name)) continue
        const weekly = (o.downloads && o.downloads.weekly) || 0
        const prev = byName.get(name)
        if (!prev || weekly > prev.weekly) byName.set(name, { name, weekly })
      }
      if (objs.length < 250 || from + 250 >= d.total) break
      await sleep(4000)
    }
    await sleep(4000)
  }
  return [...byName.values()].sort((a, b) => b.weekly - a.weekly || a.name.localeCompare(b.name))
}

function isPluginManifest (pkg) {
  if (pkg.capacitor && (pkg.capacitor.android || pkg.capacitor.ios)) return true
  const deps = Object.assign({}, pkg.dependencies, pkg.peerDependencies)
  return Boolean(deps['@capacitor/core'])
}

function extract (tgz, dir) {
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, '..', path.basename(dir) + '.tgz')
  fs.writeFileSync(file, tgz)
  // --no-same-owner/permissions: the tarball is untrusted data, we only read text from it.
  execFileSync('tar', ['-xzf', file, '-C', dir, '--no-same-owner', '--no-same-permissions'], { stdio: 'ignore' })
  fs.rmSync(file)
  // npm tarballs normally have a single top folder ("package/"), but not always.
  const tops = fs.readdirSync(dir)
  return tops.length === 1 && fs.statSync(path.join(dir, tops[0])).isDirectory() ? path.join(dir, tops[0]) : dir
}

// Scan one package from npm. Returns null if it is not a native Capacitor plugin.
async function scanFromNpm (name, work) {
  const doc = await getJson(`${REGISTRY}/${name.replace('/', '%2F')}`, { accept: 'application/vnd.npm.install-v1+json' })
  if (!doc || !doc['dist-tags'] || !doc['dist-tags'].latest) return { skip: 'not found' }
  const tags = doc['dist-tags']
  const meta = doc.versions[tags.latest]
  if (!meta || !meta.dist) return { skip: 'no dist' }
  if (meta.deprecated) return { skip: 'deprecated' }
  if (!isPluginManifest(meta)) return { skip: 'not a plugin' }
  const dir = path.join(work, name.replace('/', '__'))
  fs.rmSync(dir, { recursive: true, force: true })
  const root = extract(await getBuffer(meta.dist.tarball), dir)
  if (!fs.existsSync(path.join(root, 'package.json'))) return { skip: 'no package.json' }
  if (!fs.existsSync(path.join(root, 'android')) && !fs.existsSync(path.join(root, 'ios'))) {
    fs.rmSync(dir, { recursive: true, force: true })
    return { skip: 'web only' }
  }
  const r = scanPackage(root)
  fs.rmSync(dir, { recursive: true, force: true })
  const next = tags.next && tags.next !== tags.latest ? tags.next : null
  return {
    result: {
      name: r.name,
      version: r.version,
      next,
      published: (doc.time && doc.time[tags.latest]) || null,
      peerRange: r.peerRange,
      peer: r.peer,
      android: r.android,
      ios: r.ios,
      verdict: r.verdict,
      errors: r.errors,
      warnings: r.warnings,
      findings: r.findings.map(f => ({ rule: f.rule, severity: f.severity, file: f.file, line: f.line, count: f.count, message: f.message, fix: f.fix }))
    }
  }
}

function summarize (plugins) {
  const s = { plugins: plugins.length, weekly: 0, byVerdict: {} }
  for (const p of plugins) {
    s.weekly += p.weekly
    const v = s.byVerdict[p.verdict] || (s.byVerdict[p.verdict] = { count: 0, weekly: 0 })
    v.count++
    v.weekly += p.weekly
  }
  return s
}

function parseArgs (argv) {
  const o = { max: 300, out: 'data/index.json' }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--max') o.max = Number(argv[++i])
    else if (argv[i] === '--out') o.out = argv[++i]
  }
  return o
}

async function main () {
  const o = parseArgs(process.argv.slice(2))
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cap9-index-'))
  const list = await candidates()
  console.error(`candidates: ${list.length}`)
  const plugins = []
  const skipped = {}
  for (const c of list) {
    if (plugins.length >= o.max) break
    let r
    try { r = await scanFromNpm(c.name, work) } catch (e) { r = { skip: 'error: ' + e.message.slice(0, 80) } }
    if (r.skip) { skipped[r.skip] = (skipped[r.skip] || 0) + 1; continue }
    plugins.push(Object.assign({ weekly: c.weekly }, r.result))
    if (plugins.length % 25 === 0) console.error(`scanned ${plugins.length}`)
    await sleep(300)
  }
  fs.rmSync(work, { recursive: true, force: true })
  const out = {
    generated: new Date().toISOString(),
    target: '9.0.0',
    source: 'npm search (keywords capacitor-plugin and capacitor), sorted by weekly downloads; latest version of each package',
    summary: summarize(plugins),
    skipped,
    plugins
  }
  fs.mkdirSync(path.dirname(o.out), { recursive: true })
  fs.writeFileSync(o.out, JSON.stringify(out, null, 1) + '\n')
  console.error(JSON.stringify(out.summary), JSON.stringify(skipped))
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1) })

module.exports = { isPluginManifest, summarize, parseArgs, extract }
