#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

VER="$(node -p "require('./package.json').version")"
OUT_DIR="$HOME/Documents/b3ll-releases"
mkdir -p "$OUT_DIR"

echo "==> [1/6] Installing dependencies..."
npm install

echo "==> [2/6] Running verification tests & standalone HTML build..."
node tests/check.cjs
if [ -f scripts/build-standalone.cjs ]; then
  node scripts/build-standalone.cjs
fi

echo "==> [3/6] Building macOS zips (Apple Silicon arm64 + Intel x64, no DMG lock)..."
rm -rf release
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac zip --arm64 --x64

echo "==> [4/6] Building Windows x64 zip (no Wine required)..."
npx electron-builder --win zip --x64 -c.win.signAndEditExecutable=false

echo "==> [5/6] Building Linux x64 zip and AppImage..."
npx electron-builder --linux zip AppImage --x64

echo "==> [6/6] Packaging itch.io HTML5 web zip & copying all releases to $OUT_DIR..."
rm -f "$OUT_DIR/b3ll-v${VER}-itch-web.zip"
(cd src && zip -qr "$OUT_DIR/b3ll-v${VER}-itch-web.zip" .)

for f in release/*.zip release/*.AppImage release/*.deb; do
  [ -e "$f" ] && cp -f "$f" "$OUT_DIR/"
done

for f in dist/*.html; do
  [ -e "$f" ] && cp -f "$f" "$OUT_DIR/"
done

echo ""
echo "All B3LL v${VER} release files deposited in: $OUT_DIR"
/bin/ls -lh "$OUT_DIR"
if command -v open >/dev/null 2>&1; then
  open "$OUT_DIR"
fi
