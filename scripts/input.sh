#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p .build
sources=()
for path in Sources/BunnyDesk/*.swift;do
  [[ "$path" == "Sources/BunnyDesk/App.swift" ]] || sources+=("$path")
done
swiftc -whole-module-optimization -Onone -parse-as-library "${sources[@]}" Tests/Input.swift -o .build/DeskInputProbe
profile=$(mktemp -d /tmp/bunny-input.XXXXXX)
trap 'rm -rf "$profile"' EXIT
BUNNY_SKIP_PREWARM=1 BUNNY_CODEX_PATH="$PWD/Tests/local-planner.mjs" BUNNY_DESK_PROFILE="$profile" .build/DeskInputProbe
