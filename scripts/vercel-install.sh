#!/usr/bin/env bash
# Fetch the sibling platform repo, build it, then install this repo.
set -euo pipefail
cd "$(dirname "$0")/.."
PLATFORM_REF="${PLATFORM_REF:-79612031369b1970c0425ae69b8541d235b7af97}"
if [ ! -d ../platform/.git ]; then
  git init -q ../platform
  git -C ../platform remote add origin https://github.com/NimasuAITech/platform.git
  git -C ../platform fetch -q --depth 1 origin "$PLATFORM_REF"
  git -C ../platform checkout -q FETCH_HEAD
fi
(cd ../platform && pnpm install --frozen-lockfile && pnpm build:shared)
pnpm install --frozen-lockfile
