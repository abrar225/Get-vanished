# Get-vanished

**Main Character Mode** is a Chrome extension for Google Meet. Make a hand gesture, put on a show and vanish
from your own camera feed. There are 24 powers in three segments: Heroes, Anime and Exits.

![Six of the powers](store/screenshot-2-powers.png)

**Website and live demo:** https://get-vanished.firehox.com (source in [`docs/`](docs/))

## What you need

- A computer (Windows, macOS, Linux or ChromeOS). It does not run on phones or tablets.
- Google Chrome 116 or newer, or another Chromium browser such as Edge. Not Firefox or Safari.
- A webcam, hardware acceleration switched on, and light on your face and hands.

## Install from this page

1. Click the green **Code** button above, then **Download ZIP**, and unzip it.
2. Open `chrome://extensions` and switch on **Developer mode** (top right).
3. Click **Load unpacked** and pick the **`extension`** folder inside what you unzipped.
4. Reload any Google Meet tab that was already open.

Keep that folder: Chrome runs the extension from it. To update, download again, replace the folder and press
the reload arrow on `chrome://extensions`.

## Use it

1. Click the extension's toolbar icon to open the **practice room** and allow the camera.
2. Press **Capture Background** (`Alt+Shift+C`) and step completely out of the picture for the countdown.
3. Come back and hold a gesture until the ring fills. Thumbs up brings you back.

All gestures and shortcuts: [extension/README.md](extension/README.md).

## Privacy

Your video is processed on your own computer and is never uploaded by the extension. See [PRIVACY.md](PRIVACY.md).

## For maintainers

- Publishing to the Chrome Web Store: [DEPLOY.md](DEPLOY.md).
- `./build.sh` makes both zips (needs Node, npm, curl, Python with Pillow, zip).
- Gesture logic tests: `node --test tests/gestures.test.js`.

Effects, names and shapes are original. Not affiliated with Google or with any film, comics or animation studio.
Hand, face and person tracking by MediaPipe (Apache 2.0, see `extension/vendor/LICENSE-mediapipe.txt`).
