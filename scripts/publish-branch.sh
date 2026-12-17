#!/usr/bin/env bash
# Publish only the tested static tree. Keep source history and the user's index separate.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
test -s dist/index.html
test -s dist/data/catalog.js
touch dist/.nojekyll

target=refs/heads/gh-pages
source=$(git rev-parse HEAD)
work=$(mktemp -d)
trap 'rm -f "$work/index" "$work/index.lock"; rmdir "$work"' EXIT
export GIT_INDEX_FILE="$work/index"
git read-tree --empty
git add --force -- dist/
tree=$(git write-tree --prefix=dist/)

# Create an independent root commit on first deployment, then only fast-forward.
parents=()
previous=$(git ls-remote --heads origin "$target")
if [[ -n "$previous" ]]; then
  git fetch --no-tags --depth=1 origin "$target"
  tip=$(git rev-parse FETCH_HEAD)
  if [[ "$(git rev-parse "$tip^{tree}")" == "$tree" ]]; then
    echo 'gh-pages already matches the build.'
    exit 0
  fi
  parents=(-p "$tip")
fi

commit=$(git -c user.name='github-actions[bot]' \
  -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  commit-tree "$tree" "${parents[@]}" -m "Publish EH Atlas from $source")
git push origin "$commit:$target"
