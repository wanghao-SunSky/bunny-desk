#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
fail() { printf '%s\n' "$*" >&2; exit 1; }
[[ "$(uname -s)" == Darwin ]] || fail "需要 macOS 14 或更高版本。"
[[ -n "${HOME:-}" && "$HOME" == /* && "$HOME" != / ]] || fail "请使用本机用户账户安装。"
[[ $# -le 1 ]] || fail "仅支持 --from-dist 或 --rollback。"
mode=${1:-build}
case "$mode" in
  build|--from-dist|--rollback) ;;
  *) fail "仅支持 --from-dist 或 --rollback。" ;;
esac
mkdir -p "$HOME/Applications"
apps=$(cd "$HOME/Applications" && pwd -P)
target="$apps/Bunny Desk.app"
backups="$apps/.BunnyDesk-previous"
previous="$backups/Bunny Desk.app"
check_target() {
  [[ ! -L "$target" && ! -L "$backups" && ! -L "$previous" ]] || fail "目标或备份是符号链接，未做替换。"
  if [[ -e "$previous" ]]; then
    [[ "$(plutil -extract CFBundleIdentifier raw "$previous/Contents/Info.plist")" == local.bunny.desk ]] || fail "上一个备份标识不匹配。"
  fi
  if [[ -e "$target" ]]; then
    [[ "$(plutil -extract CFBundleIdentifier raw "$target/Contents/Info.plist")" == local.bunny.desk ]] || fail "同名应用的标识不匹配，已保留原文件。"
    if ps -A -o comm= | grep -Fx "$target/Contents/MacOS/BunnyDesk" >/dev/null ||
       /usr/sbin/lsof -t "$target/Contents/MacOS/BunnyDesk" >/dev/null 2>&1; then
      fail "Bunny Desk 正在运行，请完成当前工作并退出后再安装。"
    fi
  fi
}
check_target
source="$PWD/dist/Bunny Desk.app"
case "$mode" in
  build) bash scripts/package.sh ;;
  --rollback) source="$previous" ;;
esac
[[ -d "$source" && ! -L "$source" ]] || fail "找不到待安装的 Bunny Desk 版本。"
[[ "$(plutil -extract CFBundleIdentifier raw "$source/Contents/Info.plist")" == local.bunny.desk ]] || fail "应用标识不匹配。"
codesign --verify --deep --strict "$source"
mkdir -p "$backups"
stage=$(mktemp -d "$apps/.BunnyDesk-install.XXXXXX")
cleanup() {
  # Never discard the old application if a rename or a restore failed.
  if [[ -d "$stage/old.app" ]]; then
    if [[ ! -e "$target" ]]; then mv "$stage/old.app" "$target" || return
    else echo "上一个版本保留在 $stage/old.app" >&2; return; fi
  fi
  if [[ -d "$stage/previous.app" && ! -e "$previous" ]]; then
    mv "$stage/previous.app" "$previous" || return
  fi
  rm -rf "$stage"
}
trap cleanup EXIT
ditto "$source" "$stage/new.app"
codesign --verify --deep --strict "$stage/new.app"
check_target
if [[ -d "$target" ]]; then mv "$target" "$stage/old.app"; fi
mv "$stage/new.app" "$target"
if ! codesign --verify --deep --strict "$target"; then
  mv "$target" "$stage/failed.app"
  fail "签名检查失败，将恢复原版本。"
fi
if [[ -d "$stage/old.app" ]]; then
  if [[ -e "$previous" ]]; then
    mv "$previous" "$stage/previous.app"
  fi
  mv "$stage/old.app" "$previous"
  echo "可以用 npm run install:mac -- --rollback 回退应用版本。"
fi
echo "已安装  $target"
