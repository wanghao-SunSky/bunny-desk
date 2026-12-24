#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .build
sources=()
for path in Sources/BunnyDesk/*.swift; do
  [[ "$path" == */App.swift ]] || sources+=("$path")
done
swiftc -O -whole-module-optimization -parse-as-library "${sources[@]}" Tests/Panels.swift -o .build/DeskPanelProbe
profile=$(mktemp -d /tmp/bunny-panels-XXXXXX)
trap 'rm -rf "$profile"' EXIT
BUNNY_SKIP_PREWARM=1 BUNNY_CODEX_PATH=/usr/bin/false BUNNY_DESK_PROFILE="$profile" .build/DeskPanelProbe
