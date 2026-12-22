#!/usr/bin/env bash
# Rebuilds extension/vendor, extension/models, the icons and both zips.
# Needs: node + npm, curl, python3 with Pillow, zip.
set -euo pipefail
cd "$(dirname "$0")"

# 0.10.35 is pinned on purpose: MediaPipe 1.x sends usage logs to Google.
MEDIAPIPE=0.10.35
ESBUILD=0.25.12
work=.build
mkdir -p "$work" extension/vendor extension/models

[ -f "$work/package.json" ] || echo '{"name":"mcm-build","private":true}' > "$work/package.json"
(cd "$work" && npm install --silent --no-audit --no-fund "@mediapipe/tasks-vision@$MEDIAPIPE" "esbuild@$ESBUILD")
mp="$work/node_modules/@mediapipe/tasks-vision"

"$work/node_modules/.bin/esbuild" "$mp/vision_bundle.mjs" --format=iife --global-name=__MCM_VISION \
  --legal-comments=none --log-level=error --outfile=extension/vendor/mediapipe_vision.js
{ cat "$mp/wasm/vision_wasm_internal.js"; echo; echo 'globalThis.__MCM_ModuleFactory = ModuleFactory;'; } \
  > extension/vendor/vision_wasm_loader.js
cp "$mp/wasm/vision_wasm_internal.wasm" extension/vendor/
cp tools/Apache-2.0.txt extension/vendor/LICENSE-mediapipe.txt

base=https://storage.googleapis.com/mediapipe-models
fetch() { [ -s "extension/models/$1" ] || curl -sSfL -o "extension/models/$1" "$base/$2"; }
fetch hand_landmarker.task hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
fetch face_landmarker.task face_landmarker/face_landmarker/float16/1/face_landmarker.task
fetch selfie_segmenter.tflite image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite
(cd extension/models && sha256sum -c ../../models.sha256 --quiet)

python3 tools/make_icons.py extension/icons

rm -f main-character-mode.zip
rm -rf "$work/pack"
mkdir -p "$work/pack"
cp -r extension "$work/pack/main-character-mode"
(cd "$work/pack" && zip -qr ../../main-character-mode.zip main-character-mode -x '*.DS_Store')
# The Chrome Web Store wants manifest.json at the top of the zip, not inside a folder.
rm -f main-character-mode-store.zip
(cd extension && zip -qr ../main-character-mode-store.zip . -x '*.DS_Store' README.md)
ls -lh main-character-mode.zip main-character-mode-store.zip
