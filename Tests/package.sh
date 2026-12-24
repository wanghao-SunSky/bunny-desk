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
tar --exclude node_modules -cf - Runtime Sources Package.swift Info.plist LICENSE NOTICE package.json scripts \
  Tests/{bridge,harness,synthetic-model}.mjs | tar -C "$src" -xf -
cd "$src"
echo private > Runtime/private.local
echo private > Runtime/upstream/bunny/assets/ignored.private
asset="Runtime/upstream/bunny/assets/agents/bunny/system-prompt.md"
cp "$asset" "$work/official.md"
echo changed >> "$asset"
if node scripts/doctor.mjs --stage-engine "$work/tampered" >"$work/bad.log" 2>&1; then exit 1; fi
grep -q "Bunny 文件校验失败" "$work/bad.log"
mv "$work/official.md" "$asset"
npm run doctor
npm run install:mac
app="$HOME/Applications/Bunny Desk.app"
test -x "$app/Contents/Helpers/node"
test -s "$app/Contents/Resources/node-LICENSE"
test -s "$app/Contents/Resources/npm-THIRD-PARTY-NOTICES.txt"
resources="$app/Contents/Resources"
runtime="$resources/Runtime"
bundle="$runtime/upstream/bunny"
nodeBin="$app/Contents/Helpers/node"
addon="$runtime/node_modules/better-sqlite3/build/Release/better_sqlite3.node"
test -s "$resources/BunnyDesk-LICENSE"
cmp NOTICE "$resources/BunnyDesk-NOTICE"
test ! -e "$runtime/private.local"
test ! -e "$bundle/assets/ignored.private"
test ! -e "$bundle/assets/skills/xlsx"
test -s "$bundle/assets/skills/bunny-task/SKILL.md"
test -s "$bundle/assets/agents/bunny/system-prompt.md"
test -s "$bundle/third_party/sandbox-runtime/LICENSE"
test -s "$bundle/third_party/pi-mono/LICENSE"
test -s "$bundle/NOTICE"
test -s "$bundle/engine.mjs.LEGAL.txt"
grep -q 'better-sqlite3@12.11.1' "$resources/npm-THIRD-PARTY-NOTICES.txt"
grep -q 'SQLite 3\.' "$resources/npm-THIRD-PARTY-NOTICES.txt"
grep -q 'drizzle-orm@0.45.2' "$resources/npm-THIRD-PARTY-NOTICES.txt"
for file in Runtime/*.mjs Runtime/*.json; do cmp "$file" "$runtime/${file##*/}"; done
test "$(find "$runtime" -name '*.node' | wc -l | tr -d ' ')" = 1
test ! -e "$runtime/node_modules/better-sqlite3/build/config.gypi"
test ! -e "$runtime/node_modules/better-sqlite3/deps"
arch=x86_64
if [[ "$(/usr/sbin/sysctl -n hw.optional.arm64 2>/dev/null || true)" == 1 ]]; then arch=arm64; fi
for bin in "$nodeBin" "$addon" "$app/Contents/MacOS/BunnyDesk"; do
  codesign --verify --strict "$bin"
  lipo -verify_arch "$arch" "$bin"
done
node scripts/prepare-runtime.mjs --verify "$runtime" "$nodeBin"
mkdir "$work/isolated"
env -i HOME="$work/isolated" TMPDIR="$work/isolated" PATH=/usr/bin:/bin __MAVIS_RUNTIME_DISABLE_GIT_AUTO_CONFIG=1 \
  "$nodeBin" --no-warnings scripts/doctor.mjs --probe-engine "$runtime" > "$work/engine.out"
test ! -s "$work/engine.out"
test -s "$work/isolated/verify-v2/bunny-v2/v2/sqlite/runtime-state.sqlite"
echo "PASS signed native Node, SQLite write/reopen, official Bunny V2 host, assets and notices"
env -i HOME="$work/isolated" TMPDIR="$work/isolated" LANG=en_US.UTF-8 \
  PATH="$app/Contents/Helpers:/usr/bin:/bin" DESK_TEST_NODE="$nodeBin" DESK_TEST_ENTRY="$runtime/main.mjs" \
  "$nodeBin" Tests/bridge.mjs
codesign --verify --deep --strict "$app"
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
node scripts/prepare-runtime.mjs --verify "$work/mount/Bunny Desk.app/Contents/Resources/Runtime" "$work/mount/Bunny Desk.app/Contents/Helpers/node"
echo "PASS strict code signature verification after ZIP and DMG"
