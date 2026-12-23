#!/usr/bin/env bash
# Makes sure that exactly one draft release has the tag, and prints its id. The Release workflow runs this before the
# builds: builds that finish at the same moment would otherwise each create a draft of their own.
# Usage: draft-release.sh <owner/repo> <tag> <commit> <name> <notes file>
set -euo pipefail
repo="$1" tag="$2" commit="$3" name="$4" notes="$5"

# "id draft" of every release with this tag; drafts are listed too.
found="$(gh api --paginate "repos/$repo/releases?per_page=100" --jq '.[] | "\(.id) \(.draft) \(.tag_name)"' |
  awk -v tag="$tag" '$3 == tag { print $1, $2 }')"

if grep -q ' false$' <<< "$found"; then
  echo "Release $tag is already published. Its files are never replaced: raise the version instead." >&2
  exit 1
fi
if [ "$(grep -c . <<< "$found")" -gt 1 ]; then
  echo "There are several drafts with the tag $tag. Delete them and run this again." >&2
  exit 1
fi

fields=(-f "tag_name=$tag" -f "target_commitish=$commit" -f "name=$name" -F "body=@$notes" -F draft=true)
if [ -n "$found" ]; then
  id="${found%% *}"
  gh api -X PATCH "repos/$repo/releases/$id" "${fields[@]}" --silent >&2
  echo "$id"
else
  gh api -X POST "repos/$repo/releases" "${fields[@]}" --jq .id
fi
