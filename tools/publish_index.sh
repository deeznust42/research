#!/usr/bin/env bash
# Put a fresh summary on the `index` branch, which the website reads. Run by GitHub Actions.
set -euo pipefail
out=$(mktemp -d); python3 tools/build_index.py "$out"; cp -r papers "$out/papers"
cd "$out"; git init -q -b index
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A; git commit -qm "Papers and reports for the website"
git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64 -w0)" push -qf "https://github.com/$GITHUB_REPOSITORY.git" index
