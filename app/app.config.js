// app.json holds the configuration; this adds what depends on the build.
// EXPO_PUBLIC_RELEASE is the release number CI builds (001, 002, ...). It becomes the Android versionCode,
// so every GitHub release installs over the previous one.
// EXPO_PUBLIC_STORE=play builds the Google Play version: Play updates the app itself, so the own updater and the
// permission to install APKs are left out (Play does not allow apps to update themselves).
// Home screen widgets: the react-native-android-widget plugin writes each widget's picker description as one
// untranslatable string, so the descriptions in app.json carry German and English ("Deutsch · English").
const INSTALL_PACKAGES = 'android.permission.REQUEST_INSTALL_PACKAGES'

module.exports = ({ config }) => {
  const release = Number(process.env.EXPO_PUBLIC_RELEASE)
  const android = { ...config.android }
  if (release > 0) android.versionCode = release
  if (process.env.EXPO_PUBLIC_STORE === 'play') {
    android.permissions = android.permissions.filter((p) => p !== INSTALL_PACKAGES)
    android.blockedPermissions = [...android.blockedPermissions, INSTALL_PACKAGES]
  }
  return { ...config, android, plugins: [...config.plugins, './plugins/withUploadSigning'] }
}
