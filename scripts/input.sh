#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p .build
swiftc -parse-as-library Sources/BunnyDesk/{Models,Store,GlobalSearch,Composer,VoiceInput,Markdown,UIWorkbench}.swift Tests/Input.swift -o .build/DeskInputProbe
BUNNY_SKIP_PREWARM=1 BUNNY_DESK_PROFILE="$(mktemp -d /tmp/bunny-input.XXXXXX)" .build/DeskInputProbe
