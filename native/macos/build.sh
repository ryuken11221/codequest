#!/bin/bash
# Builds CodeQuest.app from the system Swift toolchain — no packages, no Xcode project.
#   ./native/macos/build.sh
# Output: dist-native/CodeQuest.app and dist-native/CodeQuest-macOS.zip
set -euo pipefail

cd "$(dirname "$0")"
ROOT="$(cd ../.. && pwd)"
OUT="$ROOT/dist-native"
APP="$OUT/CodeQuest.app"
BUILD="$OUT/macos-build"
WEB="$APP/Contents/Resources/web"

rm -rf "$APP" "$BUILD"
mkdir -p "$BUILD" "$APP/Contents/MacOS" "$APP/Contents/Resources" "$WEB/content"

echo "==> compiling the shell (arm64 + x86_64)"
swiftc -O -target arm64-apple-macosx13.0 -o "$BUILD/CodeQuest-arm64" CodeQuest.swift
swiftc -O -target x86_64-apple-macosx13.0 -o "$BUILD/CodeQuest-x86_64" CodeQuest.swift
lipo -create -output "$APP/Contents/MacOS/CodeQuest" \
  "$BUILD/CodeQuest-arm64" "$BUILD/CodeQuest-x86_64"
chmod +x "$APP/Contents/MacOS/CodeQuest"

echo "==> bundling the course"
cp "$ROOT/index.html" "$ROOT/app.js" "$ROOT/style.css" "$WEB/"
cp "$ROOT"/content/week1.js "$ROOT"/content/week2.js "$ROOT"/content/week3.js "$ROOT"/content/week4.js "$WEB/content/"
cp Info.plist "$APP/Contents/Info.plist"
printf 'APPL????' > "$APP/Contents/PkgInfo"

echo "==> icon"
if swiftc -O -o "$BUILD/make-icon" make-icon.swift 2>/dev/null; then
  if "$BUILD/make-icon" "$BUILD/icon-1024.png"; then
    ICONSET="$BUILD/AppIcon.iconset"
    mkdir -p "$ICONSET"
    sips -z 16 16 "$BUILD/icon-1024.png" --out "$ICONSET/icon_16x16.png" >/dev/null
    sips -z 32 32 "$BUILD/icon-1024.png" --out "$ICONSET/icon_16x16@2x.png" >/dev/null
    sips -z 32 32 "$BUILD/icon-1024.png" --out "$ICONSET/icon_32x32.png" >/dev/null
    sips -z 64 64 "$BUILD/icon-1024.png" --out "$ICONSET/icon_32x32@2x.png" >/dev/null
    sips -z 128 128 "$BUILD/icon-1024.png" --out "$ICONSET/icon_128x128.png" >/dev/null
    sips -z 256 256 "$BUILD/icon-1024.png" --out "$ICONSET/icon_128x128@2x.png" >/dev/null
    sips -z 256 256 "$BUILD/icon-1024.png" --out "$ICONSET/icon_256x256.png" >/dev/null
    sips -z 512 512 "$BUILD/icon-1024.png" --out "$ICONSET/icon_256x256@2x.png" >/dev/null
    sips -z 512 512 "$BUILD/icon-1024.png" --out "$ICONSET/icon_512x512.png" >/dev/null
    cp "$BUILD/icon-1024.png" "$ICONSET/icon_512x512@2x.png"
    iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"
  fi
else
  echo "    (icon renderer skipped — the app still builds)"
fi

echo "==> ad-hoc signing"
codesign --force --sign - --timestamp=none "$APP" >/dev/null
codesign --verify --deep --strict "$APP"

echo "==> zipping"
ditto -c -k --sequesterRsrc --keepParent "$APP" "$OUT/CodeQuest-macOS.zip" >/dev/null

echo "Built $APP"
echo "Built $OUT/CodeQuest-macOS.zip"
echo "Unsigned/notarised build: the first launch needs right-click → Open."
