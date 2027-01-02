#!/usr/bin/env bash
# Fetch the sibling platform repo, build it, then install this repo.
set -euo pipefail
cd "$(dirname "$0")/.."
PLATFORM_REF="${PLATFORM_REF:-7dc216c0e9d4b5861d8c7101f333f1bb89218051}"
if [ ! -d ../platform/.git ]; then
  git init -q ../platform
  git -C ../platform remote add origin https://github.com/NimasuAITech/platform.git
  git -C ../platform fetch -q --depth 1 origin "$PLATFORM_REF"
  git -C ../platform checkout -q FETCH_HEAD
fi
(cd ../platform && pnpm install --frozen-lockfile && pnpm build:shared)
pnpm install --frozen-lockfile
