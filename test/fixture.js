'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')

function write (root, rel, text) {
  const f = path.join(root, rel)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, text)
}

function fixture () {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c9c-'))
  write(root, 'package.json', '{"name":"app","version":"1.0.0"}')
  // Old plugin: peer >=8 admits 9, but Package.swift is not migrated.
  write(root, 'node_modules/@acme/old/package.json', JSON.stringify({ name: '@acme/old', version: '8.1.0', peerDependencies: { '@capacitor/core': '>=8.0.0' }, capacitor: { ios: { src: 'ios' }, android: { src: 'android' } } }))
  write(root, 'node_modules/@acme/old/Package.swift', '.package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0")')
  write(root, 'node_modules/@acme/old/android/build.gradle', "android { namespace = 'io.acme.old' }\n")
  write(root, 'node_modules/@acme/old/android/src/main/java/Old.java', 'class Old {}')
  // Migrated plugin.
  write(root, 'node_modules/new-plugin/package.json', JSON.stringify({ name: 'new-plugin', version: '9.0.0', peerDependencies: { '@capacitor/core': '>=9.0.0' }, capacitor: { android: { src: 'android' } } }))
  write(root, 'node_modules/new-plugin/android/build.gradle', "android { defaultConfig { consumerProguardFiles 'proguard-rules.pro' } }\n")
  write(root, 'node_modules/new-plugin/android/src/main/java/New.java', 'class New { void a(PluginCall call) { call.setKeepAlive(true); } }')
  // Clean code, but the peer range excludes 9.
  write(root, 'node_modules/peer-only/package.json', JSON.stringify({ name: 'peer-only', version: '1.0.0', peerDependencies: { '@capacitor/core': '^8.0.0' }, capacitor: { ios: { src: 'ios' } } }))
  write(root, 'node_modules/peer-only/ios/P.swift', 'let x = 1')
  // Not a plugin, and core itself.
  write(root, 'node_modules/lodash/package.json', '{"name":"lodash","version":"4.17.21"}')
  write(root, 'node_modules/@capacitor/core/package.json', '{"name":"@capacitor/core","version":"9.2.0"}')
  // Nested copy and a test folder that must be skipped.
  write(root, 'node_modules/@acme/old/node_modules/nested-plugin/package.json', JSON.stringify({ name: 'nested-plugin', version: '0.1.0', dependencies: { '@capacitor/core': '^5.0.0' } }))
  write(root, 'node_modules/@acme/old/node_modules/nested-plugin/android/src/main/java/N.java', '@NativePlugin class N {}')
  write(root, 'node_modules/new-plugin/android/src/test/java/T.java', '@NativePlugin class T {}')
  return root
}

module.exports = { fixture, write }
