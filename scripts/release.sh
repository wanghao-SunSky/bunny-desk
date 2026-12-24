#!/bin/bash
# Produce local install media. Publishing to GitHub is a separate operation.
set -euo pipefail
cd "$(dirname "$0")/.."
BUNNY_REQUIRE_PORTABLE=1 bash scripts/package.sh

app="$PWD/dist/Bunny Desk.app"
version=$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")
arch=$(lipo -archs "$app/Contents/MacOS/BunnyDesk")
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && "$arch" =~ ^(arm64|x86_64)$ ]]
base="Bunny-Desk-$version-$arch"
work=$(mktemp -d "$PWD/dist/.release-XXXXXX")
cleanup() {
  if [[ -n "${mounted:-}" ]]; then hdiutil detach -quiet "$work/mount" || return; fi
  rm -rf "$work"
}
trap cleanup EXIT

check_app() {
  codesign --verify --deep --strict "$1"
  cmp "$app/Contents/Info.plist" "$1/Contents/Info.plist"
  cmp "$app/Contents/MacOS/BunnyDesk" "$1/Contents/MacOS/BunnyDesk"
  cmp "$app/Contents/Resources/Runtime/main.mjs" "$1/Contents/Resources/Runtime/main.mjs"
  test -x "$1/Contents/Helpers/node"
  node scripts/prepare-runtime.mjs --verify "$1/Contents/Resources/Runtime" "$1/Contents/Helpers/node"
}
mkdir "$work/stage" "$work/mount"
ditto "$app" "$work/stage/Bunny Desk.app"
ln -s /Applications "$work/stage/Applications"
ditto -c -k --sequesterRsrc --keepParent "$app" "$work/$base.zip"
ditto -x -k "$work/$base.zip" "$work/extract"
check_app "$work/extract/Bunny Desk.app"
hdiutil create -quiet -format UDZO -volname "Bunny Desk" -srcfolder "$work/stage" "$work/$base.dmg"
hdiutil verify -quiet "$work/$base.dmg"
hdiutil attach -quiet -readonly -nobrowse -mountpoint "$work/mount" "$work/$base.dmg"
mounted=1
test "$(readlink "$work/mount/Applications")" = /Applications
check_app "$work/mount/Bunny Desk.app"
hdiutil detach -quiet "$work/mount"
unset mounted
(
  cd "$work"
  shasum -a 256 "$base.dmg" "$base.zip" > SHA256SUMS
  shasum -a 256 -c SHA256SUMS
  mv "$base.dmg" "$base.zip" SHA256SUMS ..
)
