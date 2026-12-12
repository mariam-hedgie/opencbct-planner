#!/bin/sh
# Build the offline download for a GitHub Release: sh tools/make-release.sh v1.0.0  ->  OpenCBCT-Planner-v1.0.0.zip
# Unzip it anywhere and double-click index.html (works without internet; the demo/ folder holds the real sample scan).
set -e
V=${1:?usage: sh tools/make-release.sh <version>}
cd "$(dirname "$0")/.."
OUT="OpenCBCT-Planner-$V"; TMP=$(mktemp -d)
mkdir -p "$TMP/$OUT"
cp -R index.html demo manifest.webmanifest sw.js icons LICENSE README.md CREDITS.md VALIDATION.md "$TMP/$OUT/"
mkdir -p "$TMP/$OUT/vendor" && cp -R vendor/licenses "$TMP/$OUT/vendor/"
cat > "$TMP/$OUT/HOW-TO-OPEN.txt" <<TXT
OpenCBCT Planner $V - offline copy

1. Double-click index.html. It opens in your web browser (Chrome, Edge, Firefox or Safari) and works without internet.
2. It starts with a sample plan on a real public scan (from the demo folder). Click "Open folder..." to load your own scan.
Your scans never leave the computer: the page is blocked from making any network connection.

Not a medical device. Check every plan against the scan, and in cleared software, before surgery or making a surgical guide.
MIT License, (c) 2026 Mariam Husain. https://github.com/mariam-hedgie/opencbct-planner
TXT
rm -f "$OUT.zip"; (cd "$TMP" && zip -qr -X "$OLDPWD/$OUT.zip" "$OUT"); rm -rf "$TMP"
echo "$OUT.zip"; unzip -l "$OUT.zip" | tail -1
