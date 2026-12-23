#!/usr/bin/env bash
# Self-check for draft-release.sh with a stand-in for gh. Run: bash scripts/draft-release.test.sh (CI runs it).
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/draft-release.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/bin"
# Answers a GET with the lines in $tmp/releases ("id draft tag"), and a POST or PATCH with an id. Logs its arguments.
cat > "$tmp/bin/gh" <<'GH'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$STUB/log"
case "$*" in
  *'-X POST'*) echo 900 ;;
  *'-X PATCH'*) echo 'patched' ;;
  *) cat "$STUB/releases" ;;
esac
GH
chmod +x "$tmp/bin/gh"
echo 'notes' > "$tmp/notes.md"

run() { # <releases> <tag>: prints the script's output, and its error output to $tmp/err
  printf '%s' "$1" > "$tmp/releases"
  : > "$tmp/log"
  STUB="$tmp" PATH="$tmp/bin:$PATH" bash "$script" owner/repo "$2" abc123 'Name v2.0.0' "$tmp/notes.md" 2> "$tmp/err"
}
fail() { echo "draft-release: $1" >&2; cat "$tmp/log" "$tmp/err" >&2; exit 1; }

# No release has the tag: one draft is created, for the right commit, and only its id is printed.
[ "$(run $'1 false v1.3.0\n' test-v2.0.0)" = 900 ] || fail 'did not print the id of the new draft'
grep -q -- '-X POST repos/owner/repo/releases .*tag_name=test-v2.0.0.*target_commitish=abc123.*draft=true' "$tmp/log" || fail 'did not create a draft'

# A draft with the tag is used again, with the new commit and notes, and stays a draft.
[ "$(run $'7 true test-v2.0.0\n1 false v1.3.0\n' test-v2.0.0)" = 7 ] || fail 'did not reuse the draft'
grep -q -- '-X PATCH repos/owner/repo/releases/7 .*target_commitish=abc123' "$tmp/log" || fail 'did not update the draft'
! grep -q -- '-X POST' "$tmp/log" || fail 'created a second draft'

# A tag that only begins the same is another release.
[ "$(run $'7 true v2.0.0-beta\n8 true test-v2.0.0\n' v2.0.0)" = 900 ] || fail 'mixed up two tags'

# A published release is never touched.
if run $'1 false v1.3.0\n' v1.3.0 > "$tmp/out"; then fail 'accepted a published release'; fi
[ ! -s "$tmp/out" ] || fail 'printed an id for a published release'
grep -q 'already published' "$tmp/err" || fail 'did not say why it stopped'
! grep -qE -- '-X (POST|PATCH)' "$tmp/log" || fail 'changed something although the release is published'

# Two drafts with the tag: files would be split again, so it stops.
if run $'7 true v2.0.0\n8 true v2.0.0\n' v2.0.0 > "$tmp/out"; then fail 'accepted two drafts'; fi
grep -q 'several drafts' "$tmp/err" || fail 'did not say that there are two drafts'
echo 'draft-release: ok'
