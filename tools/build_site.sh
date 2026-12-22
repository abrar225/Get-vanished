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
# One file to upload to a host: the site with index.html at the top, hidden files included.
# A host that deploys from Git uses the `site` branch:
#   git subtree split --prefix docs -b site && git push origin site
rm -f get-vanished-website.zip
(cd docs && zip -qr ../get-vanished-website.zip .)
echo "docs/ is ready: $(du -sh docs | cut -f1)"
