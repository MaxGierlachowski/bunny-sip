#!/usr/bin/env bash
# Builds the iPhone app from app/ios (run `npx expo prebuild --platform ios` first).
#
#   ios-build.sh check    unsigned Release build, only checks that the app compiles
#   ios-build.sh upload   signed archive, uploaded to App Store Connect for TestFlight
#
# upload needs APPLE_TEAM_ID, ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 (content of the .p8 file of the shared
# App Store Connect team key with the Admin role, so Xcode may create the App Store profile itself), plus
# IOS_DIST_P12 (base64) and IOS_DIST_PASSWORD, the shared Apple Distribution certificate.
# BUILD_NUMBER becomes CFBundleVersion and has to grow with every upload.
set -euo pipefail
cd "$(dirname "$0")/../../app/ios"

workspace=$(ls -d *.xcworkspace | head -1)
scheme=${workspace%.xcworkspace}
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion ${BUILD_NUMBER:-1}" "$scheme/Info.plist"
build=(-workspace "$workspace" -scheme "$scheme" -configuration Release -destination generic/platform=iOS -quiet)

if [ "${1:-check}" = check ]; then
  xcodebuild "${build[@]}" CODE_SIGNING_ALLOWED=NO build
  exit
fi

# Import the shared distribution certificate into a throwaway keychain, so the export signs with it.
keychain="$RUNNER_TEMP/signing.keychain-db"
security create-keychain -p "" "$keychain"
security set-keychain-settings -lut 3600 "$keychain"
security unlock-keychain -p "" "$keychain"
printf '%s' "$IOS_DIST_P12" | base64 --decode > "$RUNNER_TEMP/shared.p12"
# macOS `security` only reads the legacy PKCS12 format, OpenSSL 3 exports AES/SHA-256 by default. Repack it.
openssl=$(brew --prefix openssl@3)/bin/openssl
if ! "$openssl" pkcs12 -in "$RUNNER_TEMP/shared.p12" -passin env:IOS_DIST_PASSWORD -nodes -out "$RUNNER_TEMP/dist.pem"; then
  echo "::error::IOS_DIST_P12 cannot be opened with IOS_DIST_PASSWORD"
  exit 1
fi
"$openssl" pkcs12 -export -legacy -in "$RUNNER_TEMP/dist.pem" -passout env:IOS_DIST_PASSWORD -out "$RUNNER_TEMP/dist.p12"
rm "$RUNNER_TEMP/shared.p12" "$RUNNER_TEMP/dist.pem"
security import "$RUNNER_TEMP/dist.p12" -k "$keychain" -P "$IOS_DIST_PASSWORD" -T /usr/bin/codesign -T /usr/bin/security
security set-key-partition-list -S apple-tool:,apple: -s -k "" "$keychain" > /dev/null
security list-keychains -d user -s "$keychain" $(security list-keychains -d user | tr -d '"')
rm "$RUNNER_TEMP/dist.p12"

key="$RUNNER_TEMP/AuthKey_$ASC_KEY_ID.p8"
printf '%s\n' "$ASC_KEY_P8" > "$key"
auth=(-allowProvisioningUpdates -authenticationKeyPath "$key" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID")
archive="$RUNNER_TEMP/$scheme.xcarchive"

# Archive unsigned: automatic signing would want a development profile, which needs a registered device.
# The export below signs for App Store Connect with a distribution profile.
xcodebuild "${build[@]}" -archivePath "$archive" DEVELOPMENT_TEAM="$APPLE_TEAM_ID" CODE_SIGNING_ALLOWED=NO archive

cat > "$RUNNER_TEMP/export.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$APPLE_TEAM_ID</string>
  <key>signingStyle</key><string>automatic</string>
  <key>signingCertificate</key><string>Apple Distribution</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict>
</plist>
EOF

xcodebuild -exportArchive "${auth[@]}" -archivePath "$archive" -exportOptionsPlist "$RUNNER_TEMP/export.plist" -exportPath "$RUNNER_TEMP/export"
echo "Build $BUILD_NUMBER uploaded. It shows up in TestFlight once App Store Connect has processed it."
