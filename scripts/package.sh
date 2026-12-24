#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
arch=x86_64
if [[ "$(/usr/sbin/sysctl -n hw.optional.arm64 2>/dev/null || true)" == 1 ]]; then arch=arm64; fi
nodeRoot=$(node scripts/doctor.mjs --build "$arch")
mkdir -p dist
work=$(mktemp -d "$PWD/dist/.pack-XXXXXX")
output="$PWD/dist/Bunny Desk.app"
cleanup() {
  if [[ -e "$work/previous.app" && ! -e "$output" ]]; then mv "$work/previous.app" "$output" || return; fi
  rm -rf "$work"
}
trap cleanup EXIT
app="$work/Bunny Desk.app"
resources="$app/Contents/Resources"
runtime="$resources/Runtime"
mkdir -p "$runtime/upstream" "$app/Contents/MacOS" "$work/Icon.iconset"

# Only declared runtime assets enter the bundle, never the developer's npm
# tree, local settings, test profiles, logs or build intermediates.
cp Runtime/{main,acceptance,agent,assignment-ports,context,coordinator,plan}.mjs "$runtime/"
cp Runtime/{package.json,package-lock.json,route.json} "$runtime/"
cp Runtime/upstream/{assignments.js,context.js,coordinator.txt,LICENSE,LICENSE-STATUS.md,NOTICE,SOURCE,THIRD_PARTY_NOTICES.md} "$runtime/upstream/"
if [[ -f LICENSE ]]; then cp LICENSE "$resources/BunnyDesk-LICENSE"; fi
npm ci --prefix "$runtime" --omit=dev --ignore-scripts --no-audit --no-fund --no-bin-links --prefer-offline
node scripts/doctor.mjs --notices "$runtime"

buildFlags=(-c release --arch "$arch" -Xswiftc -file-prefix-map -Xswiftc "$PWD=." -Xswiftc -debug-prefix-map -Xswiftc "$PWD=.")
swift build "${buildFlags[@]}"
cp "$(swift build "${buildFlags[@]}" --show-bin-path)/BunnyDesk" "$app/Contents/MacOS/"
strip -S "$app/Contents/MacOS/BunnyDesk"
cp Info.plist "$app/Contents/"
cat scripts/icon.swift > "$work/Render.swift"
sed -n '/^private struct BunnyAvatar: View {/,/^}/p' Sources/BunnyDesk/UIWorkbench.swift >> "$work/Render.swift"
swiftc -parse-as-library "$work/Render.swift" -o "$work/render"
"$work/render" "$work/Icon.iconset"
iconutil -c icns "$work/Icon.iconset" -o "$resources/BunnyDesk.icns"
engine=$(command -v node)
if [[ -n "$nodeRoot" ]]; then
  mkdir -p "$app/Contents/Helpers"
  engine="$app/Contents/Helpers/node"
  cp -L "$nodeRoot/bin/node" "$engine"
  cp "$nodeRoot/LICENSE" "$resources/node-LICENSE"
  if ! codesign --verify --strict "$engine" 2>/dev/null; then codesign --force --sign - "$engine"; fi
fi
# Exercise the staged scripts and dependencies using an empty, temporary
# profile. Do not start or authenticate an agent as part of packaging.
mkdir "$work/profile"
env -i HOME="$work/profile" PATH=/usr/bin:/bin BUNNY_SKIP_PREWARM=1 \
  "$engine" --no-warnings "$runtime/main.mjs" "$work/profile" </dev/null > "$work/ready.jsonl"
node -e 'const first=JSON.parse(require("node:fs").readFileSync(process.argv[1],"utf8").split("\n")[0]); if(!first.snapshot) process.exit(1)' "$work/ready.jsonl"
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
if [[ -e "$output" ]]; then mv "$output" "$work/previous.app"; fi
mv "$app" "$output"
echo "构建完成  $output"
