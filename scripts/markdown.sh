#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .build
swiftc -O -parse-as-library Sources/BunnyDesk/{Markdown,RetainedLayers}.swift Tests/MarkdownProbe.swift -o .build/MarkdownProbe
.build/MarkdownProbe "$@"
