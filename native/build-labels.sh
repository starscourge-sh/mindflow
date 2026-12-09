#!/bin/sh
# Builds resources/labels from native/labels.swift, for Apple silicon and Intel at once.
# Vision's text recognition asks no permission, so it needs no Info.plist of its own.
# Needs Xcode's command line tools.
#   sh native/build-labels.sh
set -e
cd "$(dirname "$0")/.."
work=$(mktemp -d)
# Intel from macOS 13: the command line tools now carry the Swift back-deploy libraries older Intel Macs need for
# Apple silicon only, so an Intel build for 11 or 12 cannot be linked ("swiftCompatibility56" not found, 9 Dec 2026).
swiftc -O -target arm64-apple-macos11.0 native/labels.swift -o "$work/arm64"
swiftc -O -target x86_64-apple-macos13.0 native/labels.swift -o "$work/x86_64"
lipo -create "$work/arm64" "$work/x86_64" -output resources/labels
rm -rf "$work"
codesign --force -s - --identifier com.starskourge.haligtree.labels resources/labels
echo "built resources/labels"
