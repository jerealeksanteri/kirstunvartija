#!/usr/bin/env bash
# Rewrites links between wiki pages for the GitHub wiki: `](Page.md)` → `](Page)` and
# `](Page.md#anchor)` → `](Page#anchor)`. Absolute http(s) links, mailto:, images/ and
# in-page #anchors are left alone. Usage: scripts/wiki-links.sh <dir-with-md-files>
set -euo pipefail
dir="${1:?usage: wiki-links.sh <dir>}"
find "$dir" -maxdepth 1 -name '*.md' -print0 | while IFS= read -r -d '' f; do
  perl -pi -e 's/\]\((?!https?:|mailto:|images\/|#)([^)\s]+?)\.md(#[^)\s]*)?\)/]($1$2)/g' "$f"
done
