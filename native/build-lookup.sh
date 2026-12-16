#!/bin/sh
# Builds resources/lookup.node (Apple's Look Up on pictures in notes, Mac only) from native/lookup.swift and native/lookup.m,
# for Apple silicon and Intel at once. Aimed at macOS 14, where Visual Look Up's overlay came: main/look-up.ts never
# loads it on an older Mac.
# Needs Xcode's command line tools and Node's headers (any Node: N-API is the same in all).
#   sh native/build-lookup.sh
set -e
cd "$(dirname "$0")/.."
VERSION=$(node -p process.versions.node)
HEADERS="$HOME/Library/Caches/node-gyp/$VERSION/include/node"
[ -f "$HEADERS/node_api.h" ] || npx node-gyp install "$VERSION"
work=$(mktemp -d)
for arch in arm64 x86_64; do
  target=$arch-apple-macos14.0
  swiftc -O -swift-version 5 -parse-as-library -module-name LookUp -target $target -c native/lookup.swift -o "$work/swift-$arch.o"
  clang -x objective-c -O2 -fobjc-arc -target $target -I"$HEADERS" -c native/lookup.m -o "$work/glue-$arch.o"
  swiftc -emit-library -target $target "$work/swift-$arch.o" "$work/glue-$arch.o" -framework AppKit -framework VisionKit \
    -Xlinker -undefined -Xlinker dynamic_lookup -o "$work/$arch.node"
done
lipo -create "$work/arm64.node" "$work/x86_64.node" -output resources/lookup.node
rm -rf "$work"
echo "built resources/lookup.node"
