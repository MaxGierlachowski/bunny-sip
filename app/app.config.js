// app.json holds the configuration; this adds what depends on the build.
// EXPO_PUBLIC_RELEASE is the release number CI builds (001, 002, ...). It becomes the Android versionCode,
// so every GitHub release installs over the previous one.
// EXPO_PUBLIC_STORE=play builds the Google Play version: Play updates the app itself, so the own updater and the
// permission to install APKs are left out (Play does not allow apps to update themselves).
// Home screen widgets: the react-native-android-widget plugin writes each widget's picker description as one
// untranslatable string, so the descriptions in app.json carry German and English ("Deutsch · English").
// EXPO_PUBLIC_PURCHASES=on builds a version that sells (src/lib/flags.ts). Without it the Play Billing permission of the
// purchases SDK is left out and the quick add widget is not called Plus.
const BILLING = 'com.android.vending.BILLING'
const INSTALL_PACKAGES = 'android.permission.REQUEST_INSTALL_PACKAGES'

module.exports = ({ config }) => {
  const release = Number(process.env.EXPO_PUBLIC_RELEASE)
  const android = { ...config.android }
  if (release > 0) android.versionCode = release
  if (process.env.EXPO_PUBLIC_STORE === 'play') {
    android.permissions = android.permissions.filter((p) => p !== INSTALL_PACKAGES)
    android.blockedPermissions = [...android.blockedPermissions, INSTALL_PACKAGES]
  }
  let plugins = config.plugins
  if (process.env.EXPO_PUBLIC_PURCHASES !== 'on') {
    android.blockedPermissions = [...android.blockedPermissions, BILLING]
    plugins = JSON.parse(JSON.stringify(plugins).replaceAll('Bunny Sip Plus', 'Bunny Sip Quick').replaceAll(' (Plus)', ''))
  }
  // The same as App Privacy in App Store Connect (store/app-store.md). app.json adds purchases, which analytics uses too.
  const privacy = { analytics: 'linked', linked: ['EmailAddress', 'Name', 'Health', 'PurchaseHistory', 'UserID', 'CustomerSupport'] }
  return { ...config, android, plugins: [...plugins, ['@mxgi/app-kit/app.plugin.js', { androidSigning: true, privacy }]] }
}
