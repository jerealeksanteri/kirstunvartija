#!/usr/bin/env bash
# Self-check for wiki-links.sh. Run: bash scripts/wiki-links.test.sh (the wiki workflow runs it before publishing).
set -euo pipefail
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cat > "$tmp/T.md" <<'MD'
[a](Settings.md)
[b](Settings.md#defaults)
[c](https://x/y.md)
![i](images/x.png)
[d](Glossary.md#tilitys)
[e](#local) [f](mailto:a@b.c)
MD
cat > "$tmp/expected" <<'MD'
[a](Settings)
[b](Settings#defaults)
[c](https://x/y.md)
![i](images/x.png)
[d](Glossary#tilitys)
[e](#local) [f](mailto:a@b.c)
MD
bash "$(dirname "$0")/wiki-links.sh" "$tmp"
diff -u "$tmp/expected" "$tmp/T.md"
echo "wiki-links: ok"
