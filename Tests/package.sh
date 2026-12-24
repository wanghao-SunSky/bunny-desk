#!/bin/bash
# On macOS, exercise a clean source install and both distribution transports.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d "${TMPDIR:-/tmp}/bunny-build-XXXXXX")
cleanup() {
  if [[ -n "${holder:-}" ]]; then kill "$holder" 2>/dev/null || true; fi
  if [[ -n "${mounted:-}" ]]; then hdiutil detach -quiet "$work/mount" || return; fi
  rm -rf "$work"
}
trap cleanup EXIT
# Preserve only the toolchain and dependency cache. All install targets,
# Swift build products, profiles and release artifacts stay in this sandbox.
export npm_config_cache="${npm_config_cache:-$HOME/.npm}"
if [[ -z "${NODE_RUNTIME_ROOT:-}" && -z "${NODE_ARM64_ROOT:-}" && -x "$HOME/.local/share/node-arm64/bin/node" ]]; then
  export NODE_RUNTIME_ROOT="$HOME/.local/share/node-arm64"
fi
export BUNNY_REQUIRE_PORTABLE=1
export HOME="$work/fake home"
src="$work/clean checkout"
mkdir -p "$src" "$HOME/Library/Application Support/BunnyDesk"
marker="$HOME/Library/Application Support/BunnyDesk/marker"
echo retained > "$marker"
tar --exclude node_modules -cf - Runtime Sources Package.swift Info.plist package.json scripts | tar -C "$src" -xf -
cd "$src"
echo private > Runtime/private.local
npm run doctor
npm run install:mac
app="$HOME/Applications/Bunny Desk.app"
test -x "$app/Contents/Helpers/node"
test -s "$app/Contents/Resources/node-LICENSE"
test -s "$app/Contents/Resources/npm-THIRD-PARTY-NOTICES.txt"
test ! -e "$app/Contents/Resources/Runtime/private.local"
# Give the installed copy a distinguishable version, then verify rollback.
plutil -replace CFBundleShortVersionString -string 0.0.0-test "$app/Contents/Info.plist"
codesign -f -s - "$app"
npm run install:mac -- --from-dist
cmp "$app/Contents/Info.plist" Info.plist
npm run install:mac -- --rollback
test "$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")" = 0.0.0-test
test "$(cat "$marker")" = retained
tail -f "$app/Contents/MacOS/BunnyDesk" >/dev/null &
holder=$!
if npm run install:mac -- --from-dist >"$work/check.log" 2>&1; then exit 1; fi
grep -q '正在运行' "$work/check.log"
kill "$holder"
wait "$holder" 2>/dev/null || true
unset holder
echo "PASS isolated clean install, profile retention, rollback, in-use guard"
ditto -c -k --keepParent "dist/Bunny Desk.app" "$work/app.zip"
ditto -x -k "$work/app.zip" "$work/restored"
codesign --verify --deep --strict "$work/restored/Bunny Desk.app"
hdiutil create -quiet -volname "Bunny Test" -srcfolder "$work/restored" -format UDZO "$work/app.dmg"
mkdir "$work/mount"
hdiutil attach -quiet -readonly -nobrowse -mountpoint "$work/mount" "$work/app.dmg"
mounted=1
codesign --verify --deep --strict "$work/mount/Bunny Desk.app"
echo "PASS strict code signature verification after ZIP and DMG"
