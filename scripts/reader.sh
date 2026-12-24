#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .build
swiftc -O -parse-as-library Sources/BunnyDesk/Markdown.swift Tests/Reader.swift -o .build/ReaderProbe
.build/ReaderProbe "$@"
