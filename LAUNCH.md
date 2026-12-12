# Launch log

- 2026-12-12: public repo, Pages (workflow build), tag `v0`. First index (300 plugins, npm, 2026-12-12): OK 145, WARN 16, SPM 53, BREAKS 83, PEER 3. 63 of the 83 BREAKS admit Capacitor 9 through their peer range.
- Good first issues:
  1. SARIF output (`--format sarif`) for GitHub code scanning.
  2. Yarn PnP support (no `node_modules`; read `.pnp.cjs` or the zip cache).
  3. `--app`: also check the app's own `android/` and `ios/` folders (`jcenter()`, `proguard-android.txt`, `capacitor-swift-pm`).
  4. Ignore list (`.capacitor9-check.json` or `--ignore <pkg>`) for plugins you already patched.
  5. README section: patching a broken plugin with `patch-package` until upstream ships a fix.
