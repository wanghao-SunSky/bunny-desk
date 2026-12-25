#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .build
swiftc -O -parse-as-library Sources/BunnyDesk/{Markdown,RetainedLayers}.swift Tests/Reader.swift -o .build/ReaderProbe
if [[ $# -gt 0 ]]; then
  .build/ReaderProbe "$@"
else
  for fixture in report table code long-text mixed; do .build/ReaderProbe "--$fixture" 430 50; done
fi
