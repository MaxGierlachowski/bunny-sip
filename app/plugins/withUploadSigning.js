const { withAppBuildGradle } = require('expo/config-plugins')

// Release builds are signed with a stable key so a newer APK installs over the old one.
// CI passes BUNNY_STORE_FILE, BUNNY_STORE_PASSWORD, BUNNY_KEY_ALIAS and BUNNY_KEY_PASSWORD from repository secrets;
// without them the debug key is used. The shared upload key is a PKCS12 keystore with alias "upload".
const UPLOAD = `
        upload {
            storeFile file(System.getenv('BUNNY_STORE_FILE') ?: 'debug.keystore')
            storePassword System.getenv('BUNNY_STORE_PASSWORD')
            keyAlias System.getenv('BUNNY_KEY_ALIAS') ?: 'upload'
            keyPassword System.getenv('BUNNY_KEY_PASSWORD')
        }`

const RELEASE_BLOCK = /(release \{[^}]*?)signingConfig signingConfigs\.debug/

module.exports = function withUploadSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    const gradle = mod.modResults.contents
    if (gradle.includes('BUNNY_STORE_FILE')) return mod
    if (!gradle.includes('    signingConfigs {') || !RELEASE_BLOCK.test(gradle)) {
      throw new Error('withUploadSigning: signing config of the template not found')
    }
    mod.modResults.contents = gradle
      .replace('    signingConfigs {', '    signingConfigs {' + UPLOAD)
      .replace(RELEASE_BLOCK, "$1signingConfig System.getenv('BUNNY_STORE_FILE') ? signingConfigs.upload : signingConfigs.debug")
    return mod
  })
}
