#!/bin/sh
# Builds resources/unlock (Touch ID, or the Mac's password, before a private note opens) from native/unlock.swift, for
# Apple silicon and Intel at once. Mac only. Its Info.plist is sewn into the program, so the Mac's box says "Haligtree".
# Needs Xcode's command line tools.
#   sh native/build-unlock.sh
set -e
cd "$(dirname "$0")/.."
work=$(mktemp -d)
for arch in arm64 x86_64; do
  swiftc -O -target $arch-apple-macos13.0 native/unlock.swift -o "$work/$arch" \
    -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist -Xlinker native/unlock-Info.plist
done
lipo -create "$work/arm64" "$work/x86_64" -output resources/unlock
rm -rf "$work"
codesign --force -s - --identifier com.starskourge.haligtree.unlock resources/unlock
echo "built resources/unlock"
