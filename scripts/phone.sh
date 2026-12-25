#!/bin/bash
# Builds a Release app with a new 7-day profile, and installs it on an iPhone.
# `expo run:ios` can't do the build, because it does not let Xcode request a profile when the project has a team ID.
set -euo pipefail
cd "$(dirname "$0")/.."

npx expo prebuild --platform ios

# Xcode reuses a profile until it expires, so remove this app's profile first.
for profile in ~/Library/Developer/Xcode/UserData/Provisioning\ Profiles/*.mobileprovision; do
  if grep -qa 'com.normanbui.shouldiclimb<' "$profile"; then rm "$profile"; fi
done

xcodebuild -quiet -workspace ios/ShouldIClimb.xcworkspace -scheme ShouldIClimb -configuration Release \
  -destination generic/platform=iOS -derivedDataPath ios/build/phone -allowProvisioningUpdates build

npx expo run:ios --configuration Release --no-bundler --binary ios/build/phone/Build/Products/Release-iphoneos/ShouldIClimb.app --device "$@"
