#!/usr/bin/env bash
# Refreshes the parts of docs/ (the website) that come from the extension.
# Run after ./build.sh, then deploy the docs/ folder.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf docs/engine docs/vendor docs/models
cp -r extension/engine extension/vendor extension/models docs/
cp extension/icons/icon48.png extension/icons/icon128.png docs/img/
cp tests/scene.js docs/js/scene.js
cp main-character-mode.zip docs/download/
echo "docs/ is ready: $(du -sh docs | cut -f1)"
