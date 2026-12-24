#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .build
sources=()
for path in Sources/BunnyDesk/*.swift; do
  [[ "$path" == "Sources/BunnyDesk/App.swift" ]] || sources+=("$path")
done
swiftc -whole-module-optimization -Onone -parse-as-library "${sources[@]}" Tests/HistoryProbe.swift -o .build/HistoryProbe
.build/HistoryProbe
