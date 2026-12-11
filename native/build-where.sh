#!/bin/sh
# Builds resources/where (the town a Journal entry was written in) from native/where.swift, for Apple silicon and Intel at once.
# Its Info.plist is sewn into the program, so macOS finds the reason it gives for asking where this Mac is.
# Needs Xcode's command line tools.
#   sh native/build-where.sh
set -e
cd "$(dirname "$0")/.."
work=$(mktemp -d)
for arch in arm64 x86_64; do
  swiftc -O -target $arch-apple-macos13.0 native/where.swift -o "$work/$arch" \
    -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist -Xlinker native/where-Info.plist
done
lipo -create "$work/arm64" "$work/x86_64" -output resources/where
rm -rf "$work"
codesign --force -s - --identifier com.starskourge.haligtree.where resources/where
echo "built resources/where"
