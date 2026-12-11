#!/bin/sh
# Builds resources/thesaurus (the Mac's own Thesaurus, for a word's "Like:" line) from native/thesaurus.swift, for Apple
# silicon and Intel at once. Mac only. Needs Xcode's command line tools.
#   sh native/build-thesaurus.sh
set -e
cd "$(dirname "$0")/.."
work=$(mktemp -d)
for arch in arm64 x86_64; do
  swiftc -O -target $arch-apple-macos13.0 native/thesaurus.swift -o "$work/$arch"
done
lipo -create "$work/arm64" "$work/x86_64" -output resources/thesaurus
rm -rf "$work"
codesign --force -s - --identifier com.starskourge.haligtree.thesaurus resources/thesaurus
echo "built resources/thesaurus"
