'use strict'
// Rules taken from the official guides:
//   https://capacitorjs.com/docs/updating/plugins/9-0  (plugin authors)
//   https://capacitorjs.com/docs/updating/9-0          (apps)
// severity:
//   error   = the guide removes this API or says the change is required; expect a build failure
//   warning = may break at build time or at runtime depending on the app (R8, Cordova, Gradle 10)
// files: which files of the package the rule looks at (by kind, see scan.js `kindOf`).

const GUIDE = 'https://capacitorjs.com/docs/updating/plugins/9-0'
const APP_GUIDE = 'https://capacitorjs.com/docs/updating/9-0'

// Not preceded by a dot or an identifier char: an unqualified call inside the plugin class.
const U = '(?<![.\\w])'

const rules = [
  // ---------- Android sources (.java / .kt) ----------
  { id: 'android-native-plugin', files: ['android-src'], severity: 'error', re: /@NativePlugin\b/, message: '@NativePlugin was removed', fix: 'Use @CapacitorPlugin' },
  { id: 'android-save-call', files: ['android-src'], severity: 'error', re: new RegExp(`(?:${U}|\\bthis\\.)saveCall\\s*\\(`), message: 'Plugin.saveCall(PluginCall) was removed', fix: 'bridge.saveCall(call) or call.setKeepAlive(true)' },
  { id: 'android-get-saved-call', files: ['android-src'], severity: 'error', re: new RegExp(`(?:${U}|\\bthis\\.)getSavedCall\\s*\\(\\s*\\)|\\bsavedLastCall\\b`), message: 'Plugin.getSavedCall() / savedLastCall were removed', fix: 'bridge.getSavedCall(callbackId)' },
  { id: 'android-free-saved-call', files: ['android-src'], severity: 'error', re: /\bfreeSavedCall\s*\(/, message: 'Plugin.freeSavedCall() was removed', fix: 'call.release(bridge)' },
  { id: 'android-has-defined-permissions', files: ['android-src'], severity: 'error', re: /\bhasDefinedPermissions\s*\(/, message: 'Plugin.hasDefinedPermissions(String[]) was removed', fix: 'isPermissionDeclared(alias)' },
  { id: 'android-has-permission', files: ['android-src'], severity: 'error', re: new RegExp(`(?:${U}|\\bthis\\.)hasPermission\\s*\\(`), message: 'Plugin.hasPermission(String) was removed', fix: 'getPermissionState(alias) or ActivityCompat.checkSelfPermission(...)' },
  { id: 'android-plugin-request-permission', files: ['android-src'], severity: 'error', re: /\bpluginRequest(?:Permission|Permissions|AllPermissions)\s*\(/, message: 'pluginRequestPermission(s) / pluginRequestAllPermissions were removed', fix: 'requestPermissionForAlias(es)(...) with @PermissionCallback' },
  { id: 'android-activity-result-int', files: ['android-src'], severity: 'error', re: /\bstartActivityForResult\s*\(\s*\w+\s*,\s*[^,()]+(?:\([^()]*\))?\s*,\s*(?:\d+|(?:\w+\.)*[A-Z][A-Z0-9_]*|\w*(?:[Rr]equest|[Cc]ode)\w*)\s*\)/, message: 'startActivityForResult(PluginCall, Intent, int) was removed', fix: 'startActivityForResult(call, intent, "callbackName") with @ActivityCallback' },
  { id: 'android-activity-for-plugin', files: ['android-src'], severity: 'error', re: /\bstartActivityForPluginWithResult\s*\(/, message: 'Bridge.startActivityForPluginWithResult was removed', fix: 'startActivityForResult(call, intent, "callbackName") with @ActivityCallback' },
  { id: 'android-capconfig-ctor', files: ['android-src'], severity: 'error', re: /\bnew\s+CapConfig\s*\(\s*\w/, message: 'CapConfig(AssetManager, JSONObject) was removed', fix: 'CapConfig.loadDefault(context) or CapConfig.Builder' },
  { id: 'android-capconfig-getters', files: ['android-src'], severity: 'error', re: /\b(?:bridge|getBridge\(\))\.getConfig\(\)\.get(?:Object|String|Boolean|Int|Array)\s*\(/, message: 'CapConfig.getObject/getString/getBoolean/getInt/getArray were removed', fix: 'Typed CapConfig getters, or getConfig() (PluginConfig) for plugin values' },
  { id: 'android-call-save', files: ['android-src'], severity: 'error', re: /\b\w*[cC]all\.(?:save|isSaved|isReleased)\s*\(\s*\)/, message: 'PluginCall.save() / isSaved() / isReleased() were removed', fix: 'setKeepAlive(true) / isKeptAlive()' },
  { id: 'call-has-option', files: ['android-src', 'ios-src'], severity: 'error', re: /\b\w*[cC]all\??\.hasOption\s*\(/, message: 'PluginCall.hasOption was removed (Android and iOS)', fix: 'Typed accessors: getString(...), getInt(...)…' },
  { id: 'android-https-interceptor', files: ['android-src'], severity: 'error', re: /\bCAPACITOR_HTTPS_INTERCEPTOR_START\b/, message: 'Bridge.CAPACITOR_HTTPS_INTERCEPTOR_START was removed', fix: 'CAPACITOR_HTTP_INTERCEPTOR_START' },
  { id: 'get-config-value', files: ['android-src', 'ios-src'], severity: 'error', re: /\bgetConfigValue\s*\(/, message: 'getConfigValue(...) was removed (Android and iOS)', fix: 'getConfig() and the typed PluginConfig accessors' },
  { id: 'android-message-handler-ctor', files: ['android-src'], severity: 'error', re: /\bnew\s+MessageHandler\s*\([^,()]+,[^,()]+,[^,()]+\)/, message: 'MessageHandler(Bridge, WebView, Object) was removed', fix: 'MessageHandler(bridge, webView)' },
  { id: 'android-cordova', files: ['android-src'], severity: 'warning', re: /\bcom\.getcapacitor\.cordova\b|\bCordovaPlugin\b/, message: 'References the Cordova compatibility layer, which Capacitor 9 only includes when the app has a Cordova plugin', fix: 'Drop the dependency, or tell users to set forceCordovaInclusion: true', guide: APP_GUIDE },

  // ---------- iOS sources (.swift / .m / .h) ----------
  { id: 'ios-capbridge', files: ['ios-src'], severity: 'error', re: /\bCAPBridge\s*\.|\[\s*CAPBridge\s/, message: 'The CAPBridge compatibility class was removed', fix: 'Notification.Name.capacitorStatusBarTapped, ApplicationDelegateProxy.shared…' },
  { id: 'ios-bridge-methods', files: ['ios-src'], severity: 'error', re: /\bbridge\s*[?!]?\s*\.\s*(?:getWebView|isSimulator|isDevMode|getStatusBarVisible|setStatusBarVisible|getStatusBarStyle|setStatusBarStyle|setStatusBarAnimation|getUserInterfaceStyle|getLocalUrl|getSavedCall|presentVC|dismissVC|modulePrint)\s*\(|\breleaseCall\s*\(\s*callbackId\s*:/, message: 'CAPBridgeProtocol method removed', fix: 'Use the property (webView, isSimEnvironment, statusBarStyle…) or savedCall(withID:) / releaseCall(withID:)' },
  { id: 'ios-cap-notifications', files: ['ios-src'], severity: 'error', re: /\bCAPNotifications\b/, message: 'The CAPNotifications enum was removed', fix: 'Notification.Name.capacitor* constants' },
  { id: 'ios-result-typealiases', files: ['ios-src'], severity: 'error', re: /\b(?:PluginCallErrorData|PluginResultData|JSResultBody)\b/, message: 'PluginCallErrorData / PluginResultData / JSResultBody typealiases were removed', fix: 'PluginCallResultData' },
  { id: 'ios-jsdate-tostring', files: ['ios-src'], severity: 'error', re: /\bJSDate\.toString\s*\(/, message: 'JSDate.toString(_:) was removed', fix: 'Remove the call' },
  { id: 'ios-plugin-config-value', files: ['ios-src'], severity: 'error', re: /\bgetPluginConfigValue\s*\(/, message: 'InstanceConfiguration.getPluginConfigValue was removed', fix: 'getPluginConfig(_:)' },
  { id: 'ios-portable-path', files: ['ios-src'], severity: 'error', re: /\bgetPortablePath\s*\(/, message: 'CAPFileManager.getPortablePath(host:uri:) was removed', fix: 'bridge.portablePath(fromLocalURL:)' },
  { id: 'ios-cordova-configuration', files: ['ios-src'], severity: 'error', re: /\bcordovaConfiguration\s*:/, message: 'The CapacitorBridge initializer with cordovaConfiguration was removed', fix: 'Use the initializer without that parameter' },
  { id: 'ios-https-interceptor', files: ['ios-src'], severity: 'error', re: /\bhttpsInterceptorStartIdentifier\b/, message: 'CapacitorBridge.httpsInterceptorStartIdentifier was removed', fix: 'httpInterceptorStartIdentifier' },

  // ---------- Build files ----------
  { id: 'gradle-jcenter', files: ['gradle'], severity: 'error', re: /\bjcenter\s*\(\s*\)/, message: 'jcenter() is gone in Gradle 9', fix: 'mavenCentral()' },
  { id: 'gradle-proguard-android-txt', files: ['gradle'], severity: 'error', re: /proguard-android\.txt/, message: 'AGP 9 removed proguard-android.txt', fix: "getDefaultProguardFile('proguard-android-optimize.txt')" },
  { id: 'gradle-kotlin-android-plugin', files: ['gradle'], severity: 'error', re: /['"](?:kotlin-android|org\.jetbrains\.kotlin\.android)['"]|\bkotlin-gradle-plugin\b|\bkotlin\s*\(\s*["']android["']\s*\)/, message: 'Standalone Kotlin plugin applied; AGP 9 bundles Kotlin and the guide says to remove it', fix: 'Remove kotlin-android, kotlin_version, kotlin-stdlib and kotlin-gradle-plugin' },
  { id: 'gradle-core-ktx', files: ['gradle'], severity: 'warning', re: /androidx\.core:core-ktx/, message: 'core-ktx is now a compatibility stub', fix: 'androidx.core:core' },
  { id: 'gradle-scaffold-namespace', files: ['gradle'], severity: 'error', re: /namespace\s*=?\s*["']com\.mycompany\.plugins\.example["']/, message: 'Scaffold namespace com.mycompany.plugins.example; AGP 9 fails the build when two modules share a namespace', fix: 'Give the module a unique namespace' },
  { id: 'gradle-project-has-property', files: ['gradle'], severity: 'warning', re: /(?<![.\w])(?:project\.)?hasProperty\s*\(/, message: 'hasProperty() on project; Gradle 10 will make this an error', fix: 'rootProject.hasProperty(...)' },
  { id: 'gradle-properties-agp-flags', files: ['gradle-properties'], severity: 'error', re: /^\s*android\.(?:builtInKotlin|sdk\.defaultTargetSdkToCompileSdkIfUnset)\s*=\s*false/m, message: 'AGP 9 opt-out flag that Capacitor 9 builds reject', fix: 'Remove the line' },
  { id: 'spm-capacitor-swift-pm', files: ['spm'], severity: 'error', re: /capacitor-swift-pm/, message: 'Package.swift still depends on capacitor-swift-pm (breaks iOS apps that use Swift Package Manager)', fix: 'Depend on https://github.com/ionic-team/capacitor.git from: "9.0.0", product package "capacitor"' },
  { id: 'spm-cordova-product', files: ['spm'], severity: 'warning', re: /\.product\s*\(\s*name\s*:\s*"Cordova"/, message: 'Unconditional Cordova product in Package.swift', fix: 'Remove it' }
]

for (const r of rules) r.guide = r.guide || GUIDE

module.exports = { rules, GUIDE, APP_GUIDE }
