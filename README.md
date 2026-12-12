# capacitor9-check

Capacitor 9 (released 2026-11-30) removed a long list of Android and iOS APIs that plugins use, moved to AGP 9 and Gradle 9, switched the Swift package from `capacitor-swift-pm` to `capacitor`, made the Cordova layer optional and turned R8 on for release builds.

Plenty of plugins declare `@capacitor/core >=8.0.0`, so npm installs them on Capacitor 9 without a word, and then the Android or iOS build fails. This tool reads the native code and build files that ship inside each plugin's npm package and tells you which plugins still use something Capacitor 9 removed.

```
npx github:jesusborobia3/capacitor9-check            # in your app, after npm ci
npx github:jesusborobia3/capacitor9-check --format json
```

Sample output (real packages, 2026-12-12, trimmed):

```
OK     @capacitor-community/admob@9.0.0  (peer >=9.0.0 admits target; 0 errors, 0 warnings)
BREAKS @capacitor-community/barcode-scanner@4.0.1  (peer ^5.0.0 excludes target; 7 errors, 2 warnings)
       x node_modules/@capacitor-community/barcode-scanner/android/build.gradle:11  jcenter() is gone in Gradle 9. Fix: mavenCentral()
       x node_modules/@capacitor-community/barcode-scanner/android/build.gradle:33  AGP 9 removed proguard-android.txt. Fix: getDefaultProguardFile('proguard-android-optimize.txt')
       ...
BREAKS @capacitor-community/sqlite@8.1.1  (peer >=8.0.0 admits target; 1 errors, 3 warnings)
       x node_modules/@capacitor-community/sqlite/Package.swift:13 (+2 more)  Package.swift still depends on capacitor-swift-pm (breaks iOS apps that use Swift Package Manager). Fix: ...
```

## GitHub Action

```yaml
- run: npm ci
- uses: jesusborobia3/capacitor9-check@v0
  with:
    fail-on: error   # error | warning | none (default)
```

Each finding becomes an annotation on the file inside `node_modules`.

## What it checks

All rules come from the official guides: [plugins 9.0](https://capacitorjs.com/docs/updating/plugins/9-0) and [apps 9.0](https://capacitorjs.com/docs/updating/9-0). The list is in [`src/rules.js`](src/rules.js).

- **error**: the guide removes the API or says the change is required.
  - Android: `@NativePlugin`, `saveCall`, `getSavedCall()`, `freeSavedCall`, `hasPermission`, `pluginRequestPermission(s)`, `startActivityForResult(call, intent, int)`, `CapConfig` constructor and getters, `PluginCall.save/isSaved/isReleased/hasOption`, `getConfigValue`, `CAPACITOR_HTTPS_INTERCEPTOR_START`, the 3-argument `MessageHandler`.
  - iOS: `CAPBridge`, the removed `CAPBridgeProtocol` methods (`getWebView()`, `isSimulator()`, `presentVC`…), `CAPNotifications`, `PluginResultData`/`PluginCallErrorData`/`JSResultBody`, `hasOption`, `getConfigValue`, `getPluginConfigValue`, `getPortablePath`, `cordovaConfiguration:`, `httpsInterceptorStartIdentifier`.
  - Build: `jcenter()`, `proguard-android.txt`, the standalone Kotlin plugin, the scaffold namespace `com.mycompany.plugins.example`, AGP 9 opt-out flags in `gradle.properties`, `capacitor-swift-pm` in `Package.swift`.
- **warning**: may break depending on the app. References to the Cordova layer, the unconditional `Cordova` SPM product, `core-ktx`, `project.hasProperty` (an error in Gradle 10), and no `consumerProguardFiles` (R8 now runs in release).
- **peer**: `peerDependencies["@capacitor/core"]` excludes 9.0.0, so `npm install` fails with ERESOLVE.

## Limits

It is a text search over the plugin's own files, with comments and string contents stripped. It does not compile anything, so "uses a removed API" means the build will very likely fail, not that it was observed failing. A plugin marked OK can still break for reasons the guides don't list. Test folders and examples are skipped.

## License

MIT
