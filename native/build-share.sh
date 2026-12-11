#!/bin/sh
# Builds build/share/HaligtreeShare.appex: "Haligtree" in the Share menu of Safari, Dia and most apps (item 69). Mac only.
# Apple silicon and Intel at once; signed by this Mac alone ('-'), as the app is. Packaging copies it into
# Haligtree.app/Contents/PlugIns (electron-builder.yml, mac.extraFiles), where electron-builder leaves its signature as it is.
# Needs Xcode's command line tools.
#   sh native/build-share.sh
set -e
cd "$(dirname "$0")/.."
SRC=native/share
OUT=build/share
APPEX=$OUT/HaligtreeShare.appex
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

for ARCH in arm64 x86_64; do
  swiftc -Osize -swift-version 5 -target $ARCH-apple-macos13.0 -module-name HaligtreeShare \
    -application-extension -parse-as-library \
    -Xlinker -e -Xlinker _NSExtensionMain \
    -framework Cocoa -framework UniformTypeIdentifiers \
    $SRC/ShareViewController.swift -o "$TMP/ext-$ARCH"
done

rm -rf "$APPEX"
mkdir -p "$APPEX/Contents/MacOS" "$APPEX/Contents/Resources"
lipo -create "$TMP/ext-arm64" "$TMP/ext-x86_64" -output "$APPEX/Contents/MacOS/HaligtreeShare"
cp $SRC/Info.plist "$APPEX/Contents/Info.plist"
VERSION=$(node -p "require('./package.json').version")
plutil -replace CFBundleShortVersionString -string "$VERSION" "$APPEX/Contents/Info.plist"
printf 'XPC!????' > "$APPEX/Contents/PkgInfo"
codesign --force --sign - --entitlements $SRC/entitlements.plist --options runtime --timestamp=none "$APPEX"
echo "built $APPEX"
