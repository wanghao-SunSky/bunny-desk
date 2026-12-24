#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .build
swiftc -O -parse-as-library Sources/BunnyDesk/{Models,SpaceLibrary}.swift Tests/SpaceLibraryProbe.swift -o .build/SpaceLibraryProbe
.build/SpaceLibraryProbe
